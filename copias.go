package main

// Cópias de segurança cifradas (AES-256-GCM), restauro validado em área
// temporária e importação protegida da base inicial (relatórios: R1, R5, R6).

import (
	"archive/zip"
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"io/fs"
	"net/http"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"
)

func copiasDir() string { return filepath.Join(dataDir, "copias") }

const limiteCopia = 1 << 30 // 1 GB descompactado

// gerarZipDados cria o ZIP (em memória) com a lista explícita de ficheiros.
func gerarZipDados(comAnexos bool, motivo string) ([]byte, error) {
	var buf bytes.Buffer
	zw := zip.NewWriter(&buf)
	store.mu.RLock()
	nomes := []string{"configuracao.json", "auditoria.jsonl", "eliminados.jsonl", "biblioteca-extra.json"}
	for c := range colecoes {
		nomes = append(nomes, c+".json")
	}
	sort.Strings(nomes)
	for _, n := range nomes {
		b, err := os.ReadFile(filepath.Join(dataDir, n))
		if err != nil {
			continue
		}
		wr, err := zw.Create(n)
		if err != nil {
			store.mu.RUnlock()
			return nil, err
		}
		if _, err := wr.Write(b); err != nil {
			store.mu.RUnlock()
			return nil, err
		}
	}
	store.mu.RUnlock()
	pastas := []string{"mapas", "fotos-utilizadores"}
	if comAnexos {
		pastas = append(pastas, "anexos")
	}
	// documentos acrescentados pelos utilizadores à Biblioteca (o resto do acervo vem com o programa)
	if ents, err := os.ReadDir(filepath.Join(bibDir, pastaAdicionados)); err == nil {
		for _, e := range ents {
			if e.IsDir() {
				continue
			}
			if b, err := os.ReadFile(filepath.Join(bibDir, pastaAdicionados, e.Name())); err == nil {
				if wr, err := zw.Create("biblioteca-adicionados/" + e.Name()); err == nil {
					wr.Write(b)
				}
			}
		}
	}
	for _, pasta := range pastas {
		root := filepath.Join(dataDir, pasta)
		_ = filepath.WalkDir(root, func(p string, de fs.DirEntry, err error) error {
			if err != nil || de.IsDir() {
				return nil
			}
			rel, _ := filepath.Rel(dataDir, p)
			rel = filepath.ToSlash(rel)
			if !ficheiroPermitidoNaCopia(rel) {
				return nil
			}
			b, err := os.ReadFile(p)
			if err != nil {
				return nil
			}
			wr, _ := zw.Create(rel)
			wr.Write(b)
			return nil
		})
	}
	meta, _ := json.Marshal(map[string]any{"sistema": appName, "versao": appVersion, "esquema": dataSchema, "data": nowISO(), "motivo": motivo, "anexos": comAnexos})
	wr, _ := zw.Create("_copia.json")
	wr.Write(meta)
	if err := zw.Close(); err != nil {
		return nil, err
	}
	return buf.Bytes(), nil
}

func criarCopia(motivo string, comAnexos bool) (string, error) {
	_ = os.MkdirAll(copiasDir(), permDir)
	z, err := gerarZipDados(comAnexos, motivo)
	if err != nil {
		return "", err
	}
	k, err := chaveCopias()
	if err != nil {
		return "", err
	}
	c, err := cifrar(k, z)
	if err != nil {
		return "", err
	}
	nome := "RRH-copia-" + time.Now().Format("20060102-150405") + "-" + motivo + ".sgrhbak"
	if err := writeAtomic(filepath.Join(copiasDir(), nome), c); err != nil {
		return "", err
	}
	_ = os.Remove(filepath.Join(copiasDir(), nome+".bak"))
	limparCopiasAntigas()
	return nome, nil
}

func limparCopiasAntigas() {
	files, _ := filepath.Glob(filepath.Join(copiasDir(), "RRH-copia-*-automatica.*"))
	sort.Strings(files)
	for len(files) > 30 {
		os.Remove(files[0])
		files = files[1:]
	}
}

func copiaAutomatica() {
	files, _ := filepath.Glob(filepath.Join(copiasDir(), "RRH-copia-*-automatica.*"))
	sort.Strings(files)
	if len(files) > 0 {
		if st, err := os.Stat(files[len(files)-1]); err == nil && time.Since(st.ModTime()) < 20*time.Hour {
			return
		}
	}
	store.mu.RLock()
	vazio := len(store.cols["funcionarios"]) == 0
	store.mu.RUnlock()
	if vazio {
		return
	}
	if n, err := criarCopia("automatica", true); err == nil {
		logger.Println("cópia automática:", n)
	} else {
		logger.Println("ERRO na cópia automática:", err)
	}
}

func hCopias(w http.ResponseWriter, r *http.Request, s *Session) {
	if s.Perfil == "Consulta" {
		errOut(w, 403, "Sem permissão")
		return
	}
	if r.Method == http.MethodPost {
		com := r.URL.Query().Get("anexos") == "1"
		n, err := criarCopia("manual", com)
		if err != nil {
			errOut(w, 500, "A cópia NÃO foi criada: "+err.Error())
			return
		}
		audit(s.User, "cópia de segurança", "sistema", "", n, nil)
		jsonOut(w, 200, map[string]any{"ficheiro": n})
		return
	}
	files, _ := filepath.Glob(filepath.Join(copiasDir(), "*"))
	var out []Doc
	for _, f := range files {
		if !(strings.HasSuffix(f, ".sgrhbak") || strings.HasSuffix(f, ".zip")) {
			continue
		}
		st, err := os.Stat(f)
		if err != nil {
			continue
		}
		out = append(out, Doc{"ficheiro": filepath.Base(f), "tamanho": st.Size(), "data": st.ModTime().Format("2006-01-02T15:04:05"), "cifrada": strings.HasSuffix(f, ".sgrhbak")})
	}
	sort.Slice(out, func(i, j int) bool { return fmt.Sprint(out[i]["data"]) > fmt.Sprint(out[j]["data"]) })
	jsonOut(w, 200, map[string]any{"pasta": copiasDir(), "copias": out})
}

func hCopiaDownload(w http.ResponseWriter, r *http.Request) {
	s := getSession(r)
	if s == nil || s.Perfil == "Consulta" {
		http.Error(w, "Sem permissão", 403)
		return
	}
	nome := filepath.Base(r.PathValue("nome"))
	p := filepath.Join(copiasDir(), nome)
	if !dentroDe(copiasDir(), p) {
		http.Error(w, "Proibido", 403)
		return
	}
	audit(s.User, "transferir cópia", "sistema", "", nome, nil)
	w.Header().Set("Content-Disposition", "attachment; filename=\""+nome+"\"")
	http.ServeFile(w, r, p)
}

// A chave de recuperação permite restaurar as cópias noutro computador.
func hChaveCopias(w http.ResponseWriter, r *http.Request, s *Session) {
	k, err := chaveCopias()
	if err != nil {
		errOut(w, 500, err.Error())
		return
	}
	audit(s.User, "exportar chave", "sistema", "", "Exportou a chave de recuperação das cópias", nil)
	w.Header().Set("Content-Type", "application/octet-stream")
	w.Header().Set("Content-Disposition", "attachment; filename=\"SGRH-chave-de-recuperacao.key\"")
	w.Write([]byte("SGRH-CHAVE-1\n" + b64(k) + "\n"))
}

func lerChaveFicheiro(b []byte) ([]byte, error) {
	t := strings.TrimPrefix(strings.ReplaceAll(string(b), "\r", ""), "\ufeff")
	linhas := strings.Split(strings.TrimSpace(t), "\n")
	if len(linhas) != 2 || strings.TrimSpace(linhas[0]) != "SGRH-CHAVE-1" {
		return nil, fmt.Errorf("chave de recuperação inválida: deve ter duas linhas, a primeira «SGRH-CHAVE-1»")
	}
	k, err := base64Decode(strings.TrimSpace(linhas[1]))
	if err != nil || len(k) != 32 {
		return nil, fmt.Errorf("ficheiro de chave inválido")
	}
	return k, nil
}

// abrirCopia devolve o ZIP em claro (decifrando se necessário).
func abrirCopia(dados []byte, chaveExterna []byte) ([]byte, error) {
	if bytes.HasPrefix(dados, magicCopia) {
		k := chaveExterna
		if k == nil {
			var err error
			k, err = chaveCopias()
			if err != nil {
				return nil, err
			}
		}
		z, err := decifrar(k, dados)
		if err != nil {
			return nil, fmt.Errorf("não foi possível decifrar a cópia (chave errada ou ficheiro danificado)")
		}
		return z, nil
	}
	if bytes.HasPrefix(dados, []byte("PK")) {
		return dados, nil // cópia da versão 1 (não cifrada)
	}
	return nil, fmt.Errorf("o ficheiro não é uma cópia de segurança do SGRH")
}

// validarEExtrair: valida cada entrada e extrai para uma pasta temporária.
func validarEExtrair(z []byte) (string, error) {
	zr, err := zip.NewReader(bytes.NewReader(z), int64(len(z)))
	if err != nil {
		return "", fmt.Errorf("arquivo ZIP inválido")
	}
	if len(zr.File) > 50000 {
		return "", fmt.Errorf("a cópia tem demasiados ficheiros")
	}
	temFunc := false
	vistos := map[string]bool{}
	var total uint64
	tmp, err := os.MkdirTemp(dataDir, ".restauro-")
	if err != nil {
		return "", err
	}
	falha := func(e error) (string, error) { os.RemoveAll(tmp); return "", e }
	for _, zf := range zr.File {
		nome := zf.Name
		if nome == "_copia.json" || strings.HasSuffix(nome, "/") {
			continue
		}
		if strings.Contains(nome, "\\") || strings.HasPrefix(nome, "/") || strings.Contains(nome, "..") || !ficheiroPermitidoNaCopia(nome) {
			return falha(fmt.Errorf("entrada não permitida na cópia: %s", nome))
		}
		if vistos[nome] {
			return falha(fmt.Errorf("entrada duplicada na cópia: %s", nome))
		}
		vistos[nome] = true
		total += zf.UncompressedSize64
		if total > limiteCopia {
			return falha(fmt.Errorf("a cópia excede o tamanho máximo permitido"))
		}
		dst := filepath.Join(tmp, filepath.FromSlash(nome))
		if !dentroDe(tmp, dst) {
			return falha(fmt.Errorf("caminho inválido: %s", nome))
		}
		rc, err := zf.Open()
		if err != nil {
			return falha(err)
		}
		b, err := io.ReadAll(io.LimitReader(rc, limiteCopia))
		rc.Close()
		if err != nil {
			return falha(err)
		}
		if strings.HasSuffix(nome, ".json") {
			var v any
			if json.Unmarshal(b, &v) != nil {
				return falha(fmt.Errorf("ficheiro danificado na cópia: %s", nome))
			}
			if nome != "configuracao.json" && nome != "biblioteca-extra.json" {
				if _, ok := v.([]any); !ok {
					return falha(fmt.Errorf("formato inesperado em %s", nome))
				}
			}
			if nome == "funcionarios.json" {
				temFunc = true
			}
		}
		_ = os.MkdirAll(filepath.Dir(dst), permDir)
		if err := os.WriteFile(dst, b, permFile); err != nil {
			return falha(err)
		}
	}
	if !temFunc {
		return falha(fmt.Errorf("a cópia não contém a colecção de funcionários"))
	}
	return tmp, nil
}

func hRestaurar(w http.ResponseWriter, r *http.Request, s *Session) {
	var dados, chave []byte
	nome := r.URL.Query().Get("ficheiro")
	if nome != "" {
		p := filepath.Join(copiasDir(), filepath.Base(nome))
		b, err := os.ReadFile(p)
		if err != nil {
			errOut(w, 404, "Cópia não encontrada")
			return
		}
		dados = b
	} else {
		r.Body = http.MaxBytesReader(w, r.Body, 1<<30)
		if err := r.ParseMultipartForm(64 << 20); err != nil {
			errOut(w, 400, "Ficheiro inválido")
			return
		}
		f, _, err := r.FormFile("ficheiro")
		if err != nil {
			errOut(w, 400, "Nenhum ficheiro")
			return
		}
		dados, _ = io.ReadAll(io.LimitReader(f, 1<<30))
		f.Close()
		if kf, _, err := r.FormFile("chave"); err == nil {
			kb, _ := io.ReadAll(io.LimitReader(kf, 4096))
			kf.Close()
			chave, err = lerChaveFicheiro(kb)
			if err != nil {
				errOut(w, 400, err.Error())
				return
			}
		}
	}
	z, err := abrirCopia(dados, chave)
	if err != nil {
		errOut(w, 400, err.Error())
		return
	}
	tmp, err := validarEExtrair(z)
	if err != nil {
		errOut(w, 400, "Cópia rejeitada: "+err.Error())
		return
	}
	defer os.RemoveAll(tmp)
	seg, err := criarCopia("antes-de-restaurar", true)
	if err != nil {
		errOut(w, 500, "Não foi possível criar a cópia prévia; restauro cancelado: "+err.Error())
		return
	}
	store.mu.Lock()
	var erroCopia error
	_ = filepath.WalkDir(tmp, func(p string, de fs.DirEntry, err error) error {
		if err != nil || de.IsDir() || erroCopia != nil {
			return nil
		}
		rel, _ := filepath.Rel(tmp, p)
		dst := filepath.Join(dataDir, rel)
		if strings.HasPrefix(filepath.ToSlash(rel), "biblioteca-adicionados/") {
			dst = filepath.Join(bibDir, pastaAdicionados, filepath.Base(rel))
			if !dentroDe(bibDir, dst) {
				return nil
			}
		} else if !dentroDe(dataDir, dst) {
			return nil
		}
		b, err := os.ReadFile(p)
		if err != nil {
			erroCopia = err
			return nil
		}
		_ = os.MkdirAll(filepath.Dir(dst), permDir)
		if err := writeAtomic(dst, b); err != nil {
			erroCopia = err
		}
		return nil
	})
	ns, err := newStore()
	if err == nil {
		store.cols, store.cfg = ns.cols, ns.cfg
	}
	store.mu.Unlock()
	if erroCopia != nil || err != nil {
		errOut(w, 500, fmt.Sprintf("Erro durante o restauro. A cópia prévia %s permite repor o estado anterior. (%v %v)", seg, erroCopia, err))
		return
	}
	audit(s.User, "restaurar", "sistema", "", "Restaurada cópia de segurança (cópia prévia: "+seg+")", nil)
	jsonOut(w, 200, map[string]any{"ok": true, "copiaPrevia": seg})
}

// hBaseInicial importa um ficheiro JSON da base institucional (gerado por
// ferramentas/build_seed.py), fornecido separadamente e nunca embutido no programa.
func hBaseInicial(w http.ResponseWriter, r *http.Request, s *Session) {
	var bruto map[string]json.RawMessage
	if err := readJSON(r, &bruto, 64<<20); err != nil {
		errOut(w, 400, "Ficheiro inválido: "+err.Error())
		return
	}
	seed := map[string][]Doc{}
	for _, c := range []string{"unidades", "funcionarios", "movimentos"} {
		if raw, ok := bruto[c]; ok {
			var l []Doc
			if err := json.Unmarshal(raw, &l); err != nil {
				errOut(w, 400, "Ficheiro inválido na lista «"+c+"»: "+err.Error())
				return
			}
			seed[c] = l
		}
	}
	if len(seed["funcionarios"]) == 0 {
		errOut(w, 400, "O ficheiro não contém funcionários.")
		return
	}
	if _, err := criarCopia("antes-da-base-inicial", false); err != nil {
		logger.Println("cópia prévia:", err)
	}
	store.mu.Lock()
	n, duplicados := 0, 0
	var rejeitados []string
	for _, c := range []string{"unidades", "funcionarios", "movimentos"} {
		for _, d := range seed[c] {
			id, _ := d["id"].(string)
			if !idRe.MatchString(id) {
				continue
			}
			if _, existe := store.cols[c][id]; existe {
				continue
			}
			d["criadoPor"] = s.User
			if err := store.validar(c, d, nil); err != nil {
				// números repetidos na base antiga entram na mesma e ficam assinalados
				// em «Qualidade dos Dados»; outros erros são comunicados.
				if !strings.HasPrefix(err.Error(), "já existe outro funcionário") {
					if len(rejeitados) < 50 {
						rejeitados = append(rejeitados, fmt.Sprintf("%s %v: %v", c, d["nome"], err))
					}
					continue
				}
				duplicados++
			}
			store.cols[c][id] = d
			if c == "funcionarios" {
				n++
			}
		}
		if err := store.persist(c); err != nil {
			store.mu.Unlock()
			errOut(w, 500, err.Error())
			return
		}
	}
	store.mu.Unlock()
	audit(s.User, "importar", "funcionarios", "", fmt.Sprintf("Importada base inicial (%d novos funcionários)", n), nil)
	jsonOut(w, 200, map[string]any{"novos": n, "comNumerosRepetidos": duplicados, "rejeitados": rejeitados})
}

// hValidarCopia – 2.7: «Validar Cópia» abre e confere uma cópia de segurança (teste de restauro) sem mexer nos dados
func hValidarCopia(w http.ResponseWriter, r *http.Request, s *Session) {
	if s.Perfil != "Administrador" {
		errOut(w, 403, "Só os Administradores validam cópias.")
		return
	}
	nome := filepath.Base(r.PathValue("nome"))
	b, err := os.ReadFile(filepath.Join(copiasDir(), nome))
	if err != nil {
		errOut(w, 404, "Cópia inexistente.")
		return
	}
	z, err := abrirCopia(b, nil)
	if err != nil {
		jsonOut(w, 200, map[string]any{"ok": false, "erro": err.Error()})
		return
	}
	tmp, err := validarEExtrair(z)
	if err != nil {
		jsonOut(w, 200, map[string]any{"ok": false, "erro": err.Error()})
		return
	}
	defer os.RemoveAll(tmp)
	cont := map[string]int{}
	ficheiros := 0
	_ = filepath.WalkDir(tmp, func(p string, de fs.DirEntry, err error) error {
		if err != nil || de.IsDir() {
			return nil
		}
		ficheiros++
		if rel, _ := filepath.Rel(tmp, p); !strings.Contains(rel, string(filepath.Separator)) && strings.HasSuffix(rel, ".json") {
			var v []any
			if bb, err := os.ReadFile(p); err == nil && json.Unmarshal(bb, &v) == nil {
				cont[strings.TrimSuffix(rel, ".json")] = len(v)
			}
		}
		return nil
	})
	audit(s.User, "validar cópia", "sistema", nome, "Teste de restauro sem alterar os dados", nil)
	jsonOut(w, 200, map[string]any{"ok": true, "ficheiros": ficheiros, "colecoes": cont, "tamanho": len(b)})
}
