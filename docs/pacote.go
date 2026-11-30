package main

// SGRH-Marávia 2.4 – Pacote de dados selado (.sgrhdados) para passar os dados por pen. Autor: Alberto Adélia Manhice
//
// Quando não há Internet durante dias, o Administrador grava num computador um pacote com todos os dados
// (fichas, anexos, fotografias, mapas e documentos acrescentados à Biblioteca), leva-o por pen e abre-o
// noutro computador. O pacote vai cifrado (AES-256-GCM, com a chave dos dados da Repartição) e cada
// ficheiro é conferido por SHA-256. Ao abrir, os dados são FUNDIDOS registo a registo, como na
// sincronização: nada se perde, fica a versão mais recente de cada ficha e as diferenças vão para
// «Conflitos». Antes de fundir é feita uma cópia de segurança.

import (
	"archive/zip"
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"
)

var magicPacote = []byte("SGRHDADOS1")

type entradaPacote struct {
	Sha string `json:"sha"`
	Tam int64  `json:"tam"`
	Mod string `json:"mod,omitempty"`
}

type manifestoPacote struct {
	Formato     string                   `json:"formato"`
	Sistema     string                   `json:"sistema"`
	Versao      string                   `json:"versao"`
	Criado      string                   `json:"criado"`
	CriadoPor   string                   `json:"criadoPor"`
	Dispositivo string                   `json:"dispositivo"`
	NomeDisp    string                   `json:"nomeDispositivo"`
	Ficheiros   map[string]entradaPacote `json:"ficheiros"`
	Contagens   map[string]int           `json:"contagens"`
}

// gerarPacoteDados devolve o pacote cifrado e o manifesto.
func gerarPacoteDados(user string) ([]byte, *manifestoPacote, error) {
	chave, err := chaveCopias()
	if err != nil {
		return nil, nil, err
	}
	est := lerEstadoSync()
	man := &manifestoPacote{Formato: "SGRH-DADOS-1", Sistema: appName, Versao: appVersion, Criado: nowISO(), CriadoPor: user,
		Dispositivo: est.Dispositivo, NomeDisp: est.NomeDisp, Ficheiros: map[string]entradaPacote{}, Contagens: map[string]int{}}
	var buf bytes.Buffer
	zw := zip.NewWriter(&buf)
	escrever := func(nome string, b []byte, mod time.Time) error {
		h := &zip.FileHeader{Name: nome, Method: zip.Deflate, Modified: mod}
		w, err := zw.CreateHeader(h)
		if err != nil {
			return err
		}
		if _, err := w.Write(b); err != nil {
			return err
		}
		e := entradaPacote{Sha: sha256hex(b), Tam: int64(len(b))}
		if !mod.IsZero() {
			e.Mod = mod.Format("2006-01-02T15:04:05")
		}
		man.Ficheiros[nome] = e
		return nil
	}
	// colecções (instantâneo consistente)
	store.mu.RLock()
	cols := make([]string, 0, len(colecoesSync))
	cols = append(cols, colecoesSync...)
	dadosCols := map[string][]byte{}
	for _, c := range cols {
		dadosCols[c] = serializar(store.cols[c])
		man.Contagens[c] = len(store.cols[c])
	}
	store.mu.RUnlock()
	for _, c := range cols {
		if err := escrever("dados/"+c+".json", dadosCols[c], time.Now()); err != nil {
			return nil, nil, err
		}
	}
	// ficheiros: anexos, fotografias, mapas, documentos acrescentados à Biblioteca
	locais := ficheirosLocais()
	nomes := make([]string, 0, len(locais))
	for k := range locais {
		if strings.HasPrefix(k, "biblioteca/") && !strings.HasPrefix(k, "biblioteca/"+pastaAdicionados+"/") {
			continue // o resto da Biblioteca vem com o programa
		}
		nomes = append(nomes, k)
	}
	sort.Strings(nomes)
	var total int64
	for _, k := range nomes {
		p := locais[k]
		st, err := os.Stat(p)
		if err != nil {
			continue
		}
		total += st.Size()
		if total > limiteCopia {
			return nil, nil, errors.New("os dados ultrapassam 1 GB: use a sincronização ou divida os anexos")
		}
		b, err := os.ReadFile(p)
		if err != nil {
			continue
		}
		if err := escrever("ficheiros/"+k, b, st.ModTime()); err != nil {
			return nil, nil, err
		}
	}
	mb, _ := json.MarshalIndent(man, "", " ")
	w, err := zw.Create("pacote.json")
	if err != nil {
		return nil, nil, err
	}
	w.Write(mb)
	if err := zw.Close(); err != nil {
		return nil, nil, err
	}
	cif, err := cifrar(chave, buf.Bytes())
	if err != nil {
		return nil, nil, err
	}
	// o pacote tem uma assinatura própria à frente da cópia cifrada
	return append(append([]byte{}, magicPacote...), cif...), man, nil
}

// abrirPacoteDados decifra, valida e devolve o conteúdo do pacote (nome → bytes).
func abrirPacoteDados(b []byte) (*manifestoPacote, map[string][]byte, error) {
	if !bytes.HasPrefix(b, magicPacote) {
		return nil, nil, errors.New("o ficheiro escolhido não é um pacote de dados do SGRH-Marávia (.sgrhdados)")
	}
	chave, err := chaveCopias()
	if err != nil {
		return nil, nil, err
	}
	claro, err := decifrar(chave, b[len(magicPacote):])
	if err != nil {
		return nil, nil, errors.New("este pacote foi criado com outra chave dos dados: importe primeiro a chave de recuperação do computador de origem (Sincronização › Chave de recuperação)")
	}
	zr, err := zip.NewReader(bytes.NewReader(claro), int64(len(claro)))
	if err != nil {
		return nil, nil, errors.New("o pacote está danificado")
	}
	conteudo := map[string][]byte{}
	var total int64
	for _, f := range zr.File {
		if f.FileInfo().IsDir() {
			continue
		}
		if strings.Contains(f.Name, "..") || strings.Contains(f.Name, "\\") || strings.HasPrefix(f.Name, "/") {
			return nil, nil, errors.New("o pacote contém caminhos inválidos")
		}
		total += int64(f.UncompressedSize64)
		if total > limiteCopia {
			return nil, nil, errors.New("o pacote é demasiado grande")
		}
		rc, err := f.Open()
		if err != nil {
			return nil, nil, errors.New("o pacote está danificado")
		}
		d, err := io.ReadAll(io.LimitReader(rc, limiteCopia))
		rc.Close()
		if err != nil {
			return nil, nil, errors.New("o pacote está danificado")
		}
		conteudo[f.Name] = d
	}
	var man manifestoPacote
	if err := json.Unmarshal(conteudo["pacote.json"], &man); err != nil || man.Formato != "SGRH-DADOS-1" {
		return nil, nil, errors.New("o pacote não tem a ficha de conteúdo (pacote.json)")
	}
	delete(conteudo, "pacote.json")
	// conferência SHA-256 de cada ficheiro, nos dois sentidos
	for n, e := range man.Ficheiros {
		d, ok := conteudo[n]
		if !ok {
			return nil, nil, fmt.Errorf("falta no pacote o ficheiro «%s»", n)
		}
		if sha256hex(d) != e.Sha || int64(len(d)) != e.Tam {
			return nil, nil, fmt.Errorf("o ficheiro «%s» não confere (SHA-256): o pacote foi alterado ou danificado", n)
		}
	}
	for n := range conteudo {
		if _, ok := man.Ficheiros[n]; !ok {
			return nil, nil, fmt.Errorf("o pacote contém um ficheiro não registado («%s»)", n)
		}
	}
	return &man, conteudo, nil
}

// fundirPacote junta o conteúdo do pacote aos dados deste computador.
func fundirPacote(man *manifestoPacote, conteudo map[string][]byte) (map[string]any, error) {
	res := map[string]any{"novos": 0, "actualizados": 0, "conflitos": 0, "ficheiros": 0, "ficheirosMantidos": 0, "colecoes": 0}
	conhecidas := map[string]bool{}
	for _, c := range colecoesSync {
		conhecidas[c] = true
	}
	// validar todas as colecções antes de mexer em alguma
	remotas := map[string]map[string]Doc{}
	for n, d := range conteudo {
		if !strings.HasPrefix(n, "dados/") {
			continue
		}
		col := strings.TrimSuffix(strings.TrimPrefix(n, "dados/"), ".json")
		if !conhecidas[col] {
			continue
		}
		var arr []Doc
		if err := json.Unmarshal(d, &arr); err != nil {
			return res, fmt.Errorf("dados inválidos no pacote (%s)", col)
		}
		m := map[string]Doc{}
		for _, x := range arr {
			if id := fmt.Sprint(x["id"]); id != "" && id != "<nil>" {
				m[id] = x
			}
		}
		remotas[col] = m
	}
	var todos []conflito
	store.mu.Lock()
	for _, col := range colecoesSync {
		remoto, ok := remotas[col]
		if !ok {
			continue
		}
		local := store.cols[col]
		if local == nil {
			local = map[string]Doc{}
		}
		// sem base comum: o que só existe de um lado entra; o que difere fica com a versão mais recente
		fundido, cf := fundir(col, map[string]Doc{}, local, remoto)
		if col == "utilizadores" {
			cf = append(cf, deduplicarUtilizadores(fundido, remoto)...)
		}
		for id, d := range fundido {
			if l, ex := local[id]; !ex {
				res["novos"] = res["novos"].(int) + 1
			} else if canon(l) != canon(d) {
				res["actualizados"] = res["actualizados"].(int) + 1
			}
		}
		if serializarDocs(fundido) != serializarDocs(local) {
			store.cols[col] = fundido
			if err := store.persist(col); err != nil {
				store.cols[col] = local
				store.mu.Unlock()
				return res, err
			}
		}
		// Sem base comum não se sabe quem alterou primeiro: quando a versão deste computador é mais recente,
		// a do pacote é apenas mais antiga e é ignorada. Fica registado em «Conflitos» só o caso em que a
		// versão do pacote substituiu uma versão diferente deste computador (para poder ser revista).
		for _, c := range cf {
			if c.Local != nil && c.Remota != nil && c.Escolhida == "nuvem" {
				todos = append(todos, c)
			}
		}
		res["colecoes"] = res["colecoes"].(int) + 1
	}
	store.mu.Unlock()
	registarConflitos(todos)
	res["conflitos"] = len(todos)
	// ficheiros: acrescentar os que faltam; substituir só quando o do pacote é mais recente
	for n, d := range conteudo {
		if !strings.HasPrefix(n, "ficheiros/") {
			continue
		}
		logico := strings.TrimPrefix(n, "ficheiros/")
		p, ok := caminhoLocal(logico)
		if !ok {
			continue
		}
		if st, err := os.Stat(p); err == nil {
			if sha, _, _ := shaFicheiro(p); sha == man.Ficheiros[n].Sha {
				continue
			}
			mod, _ := time.ParseInLocation("2006-01-02T15:04:05", man.Ficheiros[n].Mod, time.Local)
			if mod.IsZero() || !mod.After(st.ModTime()) {
				res["ficheirosMantidos"] = res["ficheirosMantidos"].(int) + 1
				continue
			}
		}
		_ = os.MkdirAll(filepath.Dir(p), permDir)
		if err := writeAtomic(p, d); err != nil {
			return res, fmt.Errorf("não foi possível gravar «%s»: %v", filepath.Base(p), err)
		}
		if mod, err := time.ParseInLocation("2006-01-02T15:04:05", man.Ficheiros[n].Mod, time.Local); err == nil {
			_ = os.Chtimes(p, mod, mod)
		}
		res["ficheiros"] = res["ficheiros"].(int) + 1
	}
	return res, nil
}

// GET /api/pacote-dados: grava o pacote (Administrador).
func hPacoteDadosGerar(w http.ResponseWriter, r *http.Request, s *Session) {
	b, man, err := gerarPacoteDados(s.User)
	if err != nil {
		errOut(w, 500, "Não foi possível criar o pacote: "+err.Error())
		return
	}
	nome := "SGRH-Maravia-Dados-" + time.Now().Format("2006-01-02-1504") + ".sgrhdados"
	audit(s.User, "pacote de dados", "sistema", "", fmt.Sprintf("Criou o pacote de dados %s (%d funcionários, %d ficheiros)", nome, man.Contagens["funcionarios"], len(man.Ficheiros)), nil)
	w.Header().Set("Content-Type", "application/octet-stream")
	w.Header().Set("Content-Disposition", `attachment; filename="`+nome+`"`)
	w.Header().Set("Cache-Control", "no-store")
	w.Write(b)
}

// POST /api/pacote-dados (ficheiro .sgrhdados; ?verificar=1 só confere e mostra o conteúdo)
func hPacoteDadosAbrir(w http.ResponseWriter, r *http.Request, s *Session) {
	r.Body = http.MaxBytesReader(w, r.Body, limiteCopia+1<<20)
	var b []byte
	if strings.HasPrefix(r.Header.Get("Content-Type"), "multipart/") {
		if err := r.ParseMultipartForm(64 << 20); err != nil {
			errOut(w, 400, "Pacote demasiado grande ou pedido inválido.")
			return
		}
		f, _, err := r.FormFile("pacote")
		if err != nil {
			errOut(w, 400, "Escolha o ficheiro .sgrhdados.")
			return
		}
		b, _ = io.ReadAll(f)
		f.Close()
	} else {
		b, _ = io.ReadAll(r.Body)
	}
	man, conteudo, err := abrirPacoteDados(b)
	if err != nil {
		errOut(w, 400, err.Error())
		return
	}
	info := map[string]any{"criado": man.Criado, "criadoPor": man.CriadoPor, "computador": man.NomeDisp, "versao": man.Versao,
		"funcionarios": man.Contagens["funcionarios"], "ficheiros": len(man.Ficheiros), "mesmoComputador": man.Dispositivo != "" && man.Dispositivo == lerEstadoSync().Dispositivo}
	if r.URL.Query().Get("verificar") == "1" {
		jsonOut(w, 200, map[string]any{"ok": true, "pacote": info})
		return
	}
	if _, err := criarCopia("antes-do-pacote-de-dados", true); err != nil {
		logger.Println("cópia antes do pacote:", err)
	}
	res, err := fundirPacote(man, conteudo)
	if err != nil {
		errOut(w, 500, "A fusão não terminou: "+err.Error()+". Foi feita uma cópia de segurança antes de começar.")
		return
	}
	audit(s.User, "pacote de dados", "sistema", "", fmt.Sprintf("Abriu o pacote de %s (%s): %d novos, %d actualizados, %d conflitos, %d ficheiros",
		man.NomeDisp, man.Criado, res["novos"], res["actualizados"], res["conflitos"], res["ficheiros"]), nil)
	jsonOut(w, 200, map[string]any{"ok": true, "pacote": info, "resultado": res})
}
