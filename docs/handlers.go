package main

import (
	"bufio"
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"io/fs"
	"mime"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"reflect"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
)

// ---------------------------------------------------------------- auditoria

type Alteracao struct {
	Campo string `json:"campo"`
	De    any    `json:"de"`
	Para  any    `json:"para"`
}

var auditMu sync.Mutex

func audit(user, accao, col, id, resumo string, alt []Alteracao) {
	auditMu.Lock()
	defer auditMu.Unlock()
	rec := map[string]any{"data": nowISO(), "utilizador": user, "accao": accao, "colecao": col, "id": id, "resumo": resumo, "computador": nomeComputador()}
	if len(alt) > 0 {
		rec["alteracoes"] = alt
	}
	b, _ := json.Marshal(rec)
	f, err := os.OpenFile(filepath.Join(dataDir, "auditoria.jsonl"), os.O_CREATE|os.O_APPEND|os.O_WRONLY, permFile)
	if err != nil {
		logger.Println("auditoria:", err)
		return
	}
	defer f.Close()
	if _, err := f.Write(append(b, '\n')); err != nil {
		logger.Println("auditoria:", err)
	}
}

func diff(old, nw Doc) []Alteracao {
	var out []Alteracao
	keys := map[string]bool{}
	for k := range old {
		keys[k] = true
	}
	for k := range nw {
		keys[k] = true
	}
	for k := range keys {
		switch k {
		case "actualizadoEm", "actualizadoPor", "criadoEm", "criadoPor", "hash", "salt":
			continue
		}
		a, b := old[k], nw[k]
		if !reflect.DeepEqual(norm(a), norm(b)) {
			if isEmpty(a) && isEmpty(b) {
				continue
			}
			out = append(out, Alteracao{k, short(a), short(b)})
		}
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Campo < out[j].Campo })
	return out
}

func norm(v any) any {
	b, _ := json.Marshal(v)
	var o any
	_ = json.Unmarshal(b, &o)
	return o
}

func isEmpty(v any) bool {
	switch x := v.(type) {
	case nil:
		return true
	case string:
		return x == ""
	case bool:
		return !x
	case []any:
		return len(x) == 0
	}
	return false
}

func short(v any) any {
	switch x := v.(type) {
	case string:
		if len(x) > 160 {
			return x[:160] + "…"
		}
		return x
	case []any, map[string]any:
		b, _ := json.Marshal(x)
		if len(b) > 160 {
			return string(b[:160]) + "…"
		}
		return string(b)
	}
	return v
}

func resumoDoc(col string, d Doc) string {
	for _, k := range []string{"nome", "titulo", "tipo", "especie", "utilizador", "funcionarioNome"} {
		if v, ok := d[k].(string); ok && v != "" {
			return v
		}
	}
	return col
}

// ---------------------------------------------------------------- colecções

func hTudo(w http.ResponseWriter, r *http.Request, s *Session) {
	store.mu.RLock()
	defer store.mu.RUnlock()
	out := map[string]any{}
	for c := range colecoes {
		if !colecaoVisivel(c, s.Perfil) || !colecaoVisivelSessao(c, s) {
			out[c] = []Doc{}
			continue
		}
		arr := make([]Doc, 0, len(store.cols[c]))
		for _, d := range store.cols[c] {
			if c == "anexos" && s.Perfil == "Consulta" && d["categoria"] != "Fotografia" {
				continue
			}
			if !visivelParaSessao(c, d, s) {
				continue
			}
			arr = append(arr, redigirSessao(c, d, s))
		}
		out[c] = arr
	}
	out["configuracao"] = cfgParaSessao(s)
	out["perfil"] = s.Perfil
	jsonOut(w, 200, out)
}

func hCol(w http.ResponseWriter, r *http.Request, s *Session) {
	col := r.PathValue("col")
	pfx, ok := colecoes[col]
	if !ok {
		errOut(w, 404, "Colecção desconhecida")
		return
	}
	switch r.Method {
	case http.MethodGet:
		if !colecaoVisivel(col, s.Perfil) || !colecaoVisivelSessao(col, s) {
			errOut(w, 403, "Sem permissão")
			return
		}
		store.mu.RLock()
		arr := make([]Doc, 0)
		for _, d := range store.cols[col] {
			if !visivelParaSessao(col, d, s) {
				continue
			}
			arr = append(arr, redigirSessao(col, d, s))
		}
		store.mu.RUnlock()
		ordenarPorID(arr)
		jsonOut(w, 200, arr)
	case http.MethodPost:
		if !podeEscrever(s, col) {
			errOut(w, 403, "O seu perfil não permite alterar estes dados.")
			return
		}
		defer marcarAlteracaoLocal()
		var body any
		if err := readJSON(r, &body, 64<<20); err != nil {
			errOut(w, 400, "Dados inválidos: "+err.Error())
			return
		}
		var docs []Doc
		switch b := body.(type) {
		case map[string]any:
			docs = []Doc{b}
		case []any:
			for _, x := range b {
				if m, ok := x.(map[string]any); ok {
					docs = append(docs, m)
				}
			}
		default:
			errOut(w, 400, "Formato inválido")
			return
		}
		for _, d := range docs {
			if !podeEscreverDoc(s, col, d) {
				errOut(w, 403, "Não tem acesso a esta informação reservada (Previdência Social).")
				return
			}
		}
		if len(docs) > 5000 {
			errOut(w, 400, "Demasiados registos num só pedido (máximo 5000).")
			return
		}
		store.mu.Lock()
		// cópia do estado anterior para reversão em caso de erro
		anteriores := map[string]Doc{}
		novos := map[string]bool{}
		saved := make([]Doc, 0, len(docs))
		type reg struct {
			accao string
			id    string
			d     Doc
			alt   []Alteracao
		}
		var regs []reg
		reverter := func() {
			for id := range novos {
				delete(store.cols[col], id)
			}
			for id, d := range anteriores {
				store.cols[col][id] = d
			}
		}
		for i, d := range docs {
			id, _ := d["id"].(string)
			if id != "" && !idRe.MatchString(id) {
				reverter()
				store.mu.Unlock()
				errOut(w, 400, fmt.Sprintf("Registo %d: identificador inválido", i+1))
				return
			}
			old, exists := store.cols[col][id]
			if col == "utilizadores" {
				if !ehMaximo(s) {
					reverter()
					store.mu.Unlock()
					errOut(w, 403, "Só o Administrador máximo gere as contas de utilizador.")
					return
				}
				if old != nil && old["maximo"] == true && d["maximo"] != true && contarMaximos() <= 1 {
					reverter()
					store.mu.Unlock()
					errOut(w, 400, "Tem de existir pelo menos um Administrador máximo.")
					return
				}
				if err := prepararUtilizador(d, old); err != nil {
					reverter()
					store.mu.Unlock()
					errOut(w, 400, err.Error())
					return
				}
			}
			if col == "sugestoes" && s.Perfil == "Consulta" && exists && old["criadoPor"] != s.User {
				reverter()
				store.mu.Unlock()
				errOut(w, 403, "Só pode alterar as suas próprias sugestões.")
				return
			}
			if id == "" {
				id = newID(pfx)
				d["id"] = id
			}
			if exists {
				for _, k := range []string{"criadoEm", "criadoPor"} {
					if v, ok := old[k]; ok {
						d[k] = v
					}
				}
			} else {
				d["criadoEm"] = nowISO()
				d["criadoPor"] = s.User
			}
			d["actualizadoEm"] = nowISO()
			d["actualizadoPor"] = s.User
			if err := store.validar(col, d, old); err != nil {
				reverter()
				store.mu.Unlock()
				msg := err.Error()
				if len(docs) > 1 {
					msg = fmt.Sprintf("Registo %d (%s): %s", i+1, resumoDoc(col, d), msg)
				}
				errOut(w, 400, msg)
				return
			}
			if exists {
				if _, ja := anteriores[id]; !ja {
					anteriores[id] = old
				}
				regs = append(regs, reg{"actualizar", id, d, diff(old, d)})
			} else {
				novos[id] = true
				regs = append(regs, reg{"criar", id, d, nil})
			}
			store.cols[col][id] = d
			saved = append(saved, redigir(col, d, s.Perfil))
		}
		if err := store.persist(col); err != nil {
			reverter()
			store.mu.Unlock()
			errOut(w, 500, "Os dados NÃO foram gravados (erro no disco): "+err.Error())
			return
		}
		store.mu.Unlock()
		if len(regs) <= 5 {
			for _, g := range regs {
				if g.accao == "criar" || len(g.alt) > 0 {
					audit(s.User, g.accao, col, g.id, resumoDoc(col, g.d), g.alt)
				}
			}
		} else {
			audit(s.User, "gravar em lote", col, "", fmt.Sprintf("%d registos gravados", len(regs)), nil)
		}
		if col == "sugestoes" {
			go enviarPendentes()
		}
		if _, isArr := body.([]any); isArr {
			jsonOut(w, 200, saved)
		} else {
			jsonOut(w, 200, saved[0])
		}
	default:
		errOut(w, 405, "Método não permitido")
	}
}

func prepararUtilizador(d, old Doc) error {
	if v, ok := d["utilizador"].(string); ok {
		d["utilizador"] = strings.ToLower(strings.TrimSpace(v))
	}
	delete(d, "hash")
	delete(d, "salt")
	delete(d, "iteracoes")
	if senha, ok := d["senha"].(string); ok && senha != "" {
		if len(senha) < 8 {
			return fmt.Errorf("a palavra-passe deve ter pelo menos 8 caracteres")
		}
		go actualizarEnvelope(fmt.Sprint(d["utilizador"]), senha)
		d["hash"], d["salt"] = novaSenhaHash(senha)
		d["iteracoes"] = float64(210000)
		d["mudarSenha"] = true
		d["senhaDefinidaPor"] = "administrador"
	} else if old != nil {
		d["hash"], d["salt"], d["iteracoes"] = old["hash"], old["salt"], old["iteracoes"]
		d["mudarSenha"], d["senhaDefinidaPor"] = old["mudarSenha"], old["senhaDefinidaPor"]
		if _, ok := d["prefs"]; !ok && old["prefs"] != nil {
			d["prefs"] = old["prefs"]
		}
		d["chavePrivCif"], d["salMsg"] = old["chavePrivCif"], old["salMsg"]
		if _, ok := d["foto"]; !ok {
			d["foto"] = old["foto"]
		}
	} else {
		return fmt.Errorf("defina uma palavra-passe inicial")
	}
	delete(d, "senha")
	if d["activo"] == false {
		go retirarEnvelope(fmt.Sprint(d["utilizador"]))
	}
	return nil
}

func hColDelete(w http.ResponseWriter, r *http.Request, s *Session) {
	defer marcarAlteracaoLocal()
	col, id := r.PathValue("col"), r.PathValue("id")
	if _, ok := colecoes[col]; !ok {
		errOut(w, 404, "Colecção desconhecida")
		return
	}
	if !podeEscrever(s, col) {
		errOut(w, 403, "O seu perfil não permite eliminar dados.")
		return
	}
	if (col == "funcionarios" || col == "unidades" || col == "utilizadores") && s.Perfil != "Administrador" {
		errOut(w, 403, "Só o Administrador pode eliminar este tipo de registo.")
		return
	}
	if col == "utilizadores" && !ehMaximo(s) {
		errOut(w, 403, "Só o Administrador máximo gere as contas de utilizador.")
		return
	}
	if col == "utilizadores" {
		store.mu.RLock()
		u := store.cols["utilizadores"][id]
		ultimo := u != nil && u["maximo"] == true && contarMaximos() <= 1
		store.mu.RUnlock()
		if ultimo {
			errOut(w, 400, "Não pode eliminar o único Administrador máximo.")
			return
		}
	}
	store.mu.Lock()
	old, ok := store.cols[col][id]
	if !ok {
		store.mu.Unlock()
		errOut(w, 404, "Registo não encontrado")
		return
	}
	if col == "sugestoes" && s.Perfil == "Consulta" && old["criadoPor"] != s.User {
		store.mu.Unlock()
		errOut(w, 403, "Só pode eliminar as suas próprias sugestões.")
		return
	}
	if col == "utilizadores" && id == s.UserID {
		store.mu.Unlock()
		errOut(w, 400, "Não pode eliminar o seu próprio utilizador.")
		return
	}
	if col == "sugestoes" && s.Perfil == "Consulta" && old["criadoPor"] != s.User {
		store.mu.Unlock()
		errOut(w, 403, "Só pode eliminar as suas próprias sugestões.")
		return
	}
	if col == "funcionarios" {
		for _, c := range []string{"movimentos", "avaliacoes", "ausencias", "formacoes"} {
			for _, d := range store.cols[c] {
				if d["funcionarioId"] == id {
					store.mu.Unlock()
					errOut(w, 409, "Este funcionário tem registos associados ("+c+"). Registe a saída como movimento em vez de eliminar a ficha.")
					return
				}
			}
		}
	}
	delete(store.cols[col], id)
	if err := store.persist(col); err != nil {
		store.cols[col][id] = old
		store.mu.Unlock()
		errOut(w, 500, "Não foi possível eliminar (erro no disco): "+err.Error())
		return
	}
	if col == "utilizadores" {
		go retirarEnvelope(fmt.Sprint(old["utilizador"]))
	}
	lix, _ := json.Marshal(map[string]any{"data": nowISO(), "utilizador": s.User, "colecao": col, "registo": redigir(col, old, "")})
	if f, err := os.OpenFile(filepath.Join(dataDir, "eliminados.jsonl"), os.O_CREATE|os.O_APPEND|os.O_WRONLY, permFile); err == nil {
		f.Write(append(lix, '\n'))
		f.Close()
	}
	store.mu.Unlock()
	audit(s.User, "eliminar", col, id, resumoDoc(col, old), nil)
	jsonOut(w, 200, map[string]any{"ok": true})
}

func hConfig(w http.ResponseWriter, r *http.Request, s *Session) {
	if r.Method == http.MethodGet {
		store.mu.RLock()
		defer store.mu.RUnlock()
		jsonOut(w, 200, cfgParaSessao(s))
		return
	}
	if s.Perfil != "Administrador" {
		errOut(w, 403, "Apenas o Administrador pode alterar a configuração.")
		return
	}
	var d Doc
	if err := readJSON(r, &d, 8<<20); err != nil {
		errOut(w, 400, "Dados inválidos")
		return
	}
	store.mu.Lock()
	antes := store.cfg
	// só o Administrador máximo altera os códigos de ligação; o médio só liga/desliga a sincronização
	if !ehMaximo(s) {
		ai, _ := antes["integracao"].(map[string]any)
		ni := map[string]any{}
		for k, v := range ai {
			ni[k] = v
		}
		if integ, ok := d["integracao"].(map[string]any); ok {
			for _, k := range []string{"activo", "sincronizar", "modoSync", "copiaAutomatica"} {
				if v, ok := integ[k]; ok {
					ni[k] = v
				}
			}
		}
		d["integracao"] = ni
	}
	// o segredo da integração não é devolvido ao cliente; mantém-se se vier vazio
	if integ, ok := d["integracao"].(map[string]any); ok {
		if tok, _ := integ["token"].(string); tok == "" {
			if ai, ok := antes["integracao"].(map[string]any); ok {
				integ["token"] = ai["token"]
			}
		}
	}
	alt := diff(antes, d)
	store.cfg = d
	if err := store.persistCfg(); err != nil {
		store.cfg = antes
		store.mu.Unlock()
		errOut(w, 500, "A configuração NÃO foi gravada: "+err.Error())
		return
	}
	store.mu.Unlock()
	for i := range alt {
		if alt[i].Campo == "integracao" {
			alt[i].De, alt[i].Para = "(oculto)", "(alterado)"
		}
	}
	audit(s.User, "actualizar", "configuracao", "", "Configuração do sistema", alt)
	store.mu.RLock()
	out := cfgParaSessao(s)
	store.mu.RUnlock()
	jsonOut(w, 200, out)
}

// cfgParaSessao: só o Administrador vê os dados da integração (URL, correio); o segredo nunca sai.
func cfgParaSessao(s *Session) Doc {
	cfg := cfgPublica(store.cfg)
	if !ehMaximo(s) {
		m, _ := cfg["integracao"].(map[string]any)
		o := map[string]any{"embutida": ligacaoEmbutida != nil}
		for _, k := range []string{"activo", "sincronizar", "modoSync", "copiaAutomatica"} {
			if v, ok := m[k]; ok && v != nil {
				o[k] = v
			}
		}
		cfg["integracao"] = o
	} else if m, ok := cfg["integracao"].(map[string]any); ok {
		m["embutida"] = ligacaoEmbutida != nil
	}
	return cfg
}

func contarMaximos() int {
	n := 0
	for _, u := range store.cols["utilizadores"] {
		if u["maximo"] == true && u["perfil"] == "Administrador" && u["activo"] != false {
			n++
		}
	}
	return n
}

func cfgPublica(d Doc) Doc {
	o := Doc{}
	for k, v := range d {
		o[k] = v
	}
	if integ, ok := d["integracao"].(map[string]any); ok {
		c := map[string]any{}
		for k, v := range integ {
			if k == "token" {
				if fmt.Sprint(v) != "" {
					c["temToken"] = true
				}
				continue
			}
			c[k] = v
		}
		o["integracao"] = c
	}
	return o
}

// POST /api/auditoria {accao, resumo}: a interface regista a emissão de documentos e exportações
// (fichas individuais, certidões, bases exportadas) para a trilha de auditoria.
func hAuditoriaRegistar(w http.ResponseWriter, r *http.Request, s *Session) {
	var q struct{ Accao, Resumo string }
	if err := readJSON(r, &q, 1<<14); err != nil {
		errOut(w, 400, "Pedido inválido.")
		return
	}
	permitidas := map[string]bool{"emitir": true, "exportar": true, "imprimir": true, "ficha": true, "importar": true}
	if !permitidas[q.Accao] {
		errOut(w, 400, "Acção inválida.")
		return
	}
	resumo := q.Resumo
	if len([]rune(resumo)) > 300 {
		resumo = string([]rune(resumo)[:300])
	}
	audit(s.User, q.Accao, "documentos", "", resumo, nil)
	jsonOut(w, 200, map[string]any{"ok": true})
}

// auditoriaDosOutros transfere os registos de actividade dos outros computadores (cifrados na nuvem)
func auditoriaDosOutros() [][]byte {
	c := lerCfgSync()
	if !c.Activo || c.URL == "" || c.Pasta == "" {
		return nil
	}
	chave, err := chaveCopias()
	if err != nil {
		return nil
	}
	man, _, err := obterManifesto(c, chave)
	if err != nil || man == nil {
		return nil
	}
	est := lerEstadoSync()
	var out [][]byte
	for k, e := range man.Entradas {
		if !strings.HasPrefix(k, "auditoria/") || e.Apagado || k == "auditoria/"+est.Dispositivo+".jsonl" {
			continue
		}
		if b, err := obterObjecto(c, chave, e.Obj, e.Partes); err == nil {
			out = append(out, b)
		}
	}
	return out
}

func hAuditoria(w http.ResponseWriter, r *http.Request, s *Session) {
	limit, _ := strconv.Atoi(r.URL.Query().Get("limite"))
	if limit <= 0 || limit > 20000 {
		limit = 2000
	}
	fcol, fid := r.URL.Query().Get("colecao"), r.URL.Query().Get("id")
	if s.Perfil == "Consulta" {
		errOut(w, 403, "Sem permissão")
		return
	}
	// 2.6 – «todos=1»: junta os registos dos outros computadores (enviados na sincronização) – só Administradores
	var fontes [][]byte
	if b, err := os.ReadFile(filepath.Join(dataDir, "auditoria.jsonl")); err == nil {
		fontes = append(fontes, b)
	}
	if r.URL.Query().Get("todos") == "1" && s.Perfil == "Administrador" {
		fontes = append(fontes, auditoriaDosOutros()...)
	}
	// 2.7 – só registos válidos (as linhas vazias davam entradas nulas), sem repetidos e por ordem de data entre computadores
	type linhaAud struct {
		data string
		raw  json.RawMessage
	}
	var all []linhaAud
	vistos := map[string]bool{}
	for _, fonte := range fontes {
		sc := bufio.NewScanner(bytes.NewReader(fonte))
		sc.Buffer(make([]byte, 1024*1024), 8*1024*1024)
		for sc.Scan() {
			line := bytes.TrimSpace(sc.Bytes())
			if len(line) < 2 || line[0] != '{' {
				continue
			}
			var m map[string]any
			if json.Unmarshal(line, &m) != nil || m == nil {
				continue
			}
			d, _ := m["data"].(string)
			if d == "" {
				continue
			}
			if fcol != "" && m["colecao"] != fcol {
				continue
			}
			if fid != "" && m["id"] != fid {
				continue
			}
			k := string(line)
			if vistos[k] {
				continue
			}
			vistos[k] = true
			all = append(all, linhaAud{d, json.RawMessage(append([]byte(nil), line...))})
		}
	}
	sort.SliceStable(all, func(i, j int) bool { return all[i].data < all[j].data })
	out := make([]json.RawMessage, 0, limit)
	for i := len(all) - 1; i >= 0 && len(out) < limit; i-- {
		out = append(out, all[i].raw)
	}
	jsonOut(w, 200, out)
}

// ---------------------------------------------------------------- anexos

var extensoesPermitidas = map[string]bool{".pdf": true, ".jpg": true, ".jpeg": true, ".png": true, ".webp": true, ".gif": true,
	".doc": true, ".docx": true, ".xls": true, ".xlsx": true, ".odt": true, ".ods": true, ".txt": true, ".rtf": true}

var nomeSeguro = regexp.MustCompile(`[^A-Za-z0-9À-ÿ._\- ()]+`)

func hUpload(w http.ResponseWriter, r *http.Request, s *Session) {
	if !podeEscrever(s, "anexos") {
		errOut(w, 403, "O seu perfil não permite anexar documentos.")
		return
	}
	fid := r.PathValue("fid")
	if !idRe.MatchString(fid) {
		errOut(w, 400, "Identificador inválido")
		return
	}
	store.mu.RLock()
	_, existe := store.cols["funcionarios"][fid]
	store.mu.RUnlock()
	if !existe {
		errOut(w, 404, "Funcionário inexistente")
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, 40<<20)
	if err := r.ParseMultipartForm(40 << 20); err != nil {
		errOut(w, 400, "Ficheiro demasiado grande (máximo 40 MB).")
		return
	}
	file, hdr, err := r.FormFile("ficheiro")
	if err != nil {
		errOut(w, 400, "Nenhum ficheiro recebido")
		return
	}
	defer file.Close()
	ext := strings.ToLower(filepath.Ext(hdr.Filename))
	if !extensoesPermitidas[ext] {
		errOut(w, 400, "Tipo de ficheiro não permitido ("+ext+"). Use PDF, imagem, Word, Excel ou texto.")
		return
	}
	categoria := r.FormValue("categoria")
	if categoria == "Fotografia" && !(ext == ".jpg" || ext == ".jpeg" || ext == ".png" || ext == ".webp") {
		errOut(w, 400, "A fotografia deve ser JPG, PNG ou WEBP.")
		return
	}
	dir := filepath.Join(dataDir, "anexos", fid)
	_ = os.MkdirAll(dir, permDir)
	fisico := aleatorio(16) + ext // nome físico aleatório; o nome original fica nos metadados
	dst := filepath.Join(dir, fisico)
	if !dentroDe(filepath.Join(dataDir, "anexos"), dst) {
		errOut(w, 400, "Caminho inválido")
		return
	}
	out, err := os.OpenFile(dst, os.O_CREATE|os.O_WRONLY|os.O_EXCL, permFile)
	if err != nil {
		errOut(w, 500, err.Error())
		return
	}
	n, err := io.Copy(out, file)
	out.Close()
	if err != nil {
		os.Remove(dst)
		errOut(w, 500, err.Error())
		return
	}
	nomeOrig := nomeSeguro.ReplaceAllString(filepath.Base(hdr.Filename), "_")
	if a := categoriasReservadas[categoria]; a != "" && !temAcesso(s, a) {
		os.Remove(dst)
		errOut(w, 403, "Não tem acesso a esta categoria reservada.")
		return
	}
	shaAnexo, _, _ := shaFicheiro(dst)
	d := Doc{"id": newID("AX"), "funcionarioId": fid, "ficheiro": fid + "/" + fisico, "nomeOriginal": nomeOrig,
		"categoria": categoria, "descricao": r.FormValue("descricao"), "tamanho": n, "sha256": shaAnexo, "ano": r.FormValue("ano"),
		"criadoEm": nowISO(), "criadoPor": s.User}
	store.mu.Lock()
	store.cols["anexos"][d["id"].(string)] = d
	var fAntes Doc
	if categoria == "Fotografia" {
		if f := store.cols["funcionarios"][fid]; f != nil {
			fAntes = copiaDoc(f)
			f["foto"] = d["ficheiro"]
		}
	}
	err1 := store.persist("anexos")
	var err2 error
	if fAntes != nil {
		err2 = store.persist("funcionarios")
	}
	if err1 != nil || err2 != nil {
		delete(store.cols["anexos"], d["id"].(string))
		if fAntes != nil {
			store.cols["funcionarios"][fid] = fAntes
		}
		store.mu.Unlock()
		os.Remove(dst)
		errOut(w, 500, "O anexo NÃO foi gravado (erro no disco).")
		return
	}
	store.mu.Unlock()
	audit(s.User, "anexar", "anexos", d["id"].(string), nomeOrig+" → "+fid, nil)
	jsonOut(w, 200, d)
}

func hAnexo(w http.ResponseWriter, r *http.Request) {
	s := getSession(r)
	if s == nil {
		http.Error(w, "Sessão expirada", 401)
		return
	}
	rel := strings.TrimPrefix(r.URL.Path, "/anexos/")
	base := filepath.Join(dataDir, "anexos")
	p := filepath.Join(base, filepath.FromSlash(path.Clean("/"+rel)))
	if !dentroDe(base, p) {
		http.Error(w, "Proibido", 403)
		return
	}
	if s.Perfil == "Consulta" {
		permitido := false
		store.mu.RLock()
		for _, f := range store.cols["funcionarios"] {
			if f["foto"] == rel {
				permitido = true
				break
			}
		}
		store.mu.RUnlock()
		if !permitido {
			http.Error(w, "O perfil Consulta não pode abrir documentos anexados.", 403)
			return
		}
	}
	if s.Bloqueada {
		http.Error(w, "Sessão bloqueada", 423)
		return
	}
	store.mu.RLock()
	for _, a := range store.cols["anexos"] {
		if a["ficheiro"] == rel && !visivelParaSessao("anexos", a, s) {
			store.mu.RUnlock()
			http.Error(w, "Documento reservado (Previdência Social).", 403)
			return
		}
	}
	nome := ""
	for _, a := range store.cols["anexos"] {
		if a["ficheiro"] == rel {
			nome = fmt.Sprint(a["nomeOriginal"])
		}
	}
	store.mu.RUnlock()
	if nome != "" && r.URL.Query().Get("baixar") == "1" {
		w.Header().Set("Content-Disposition", "attachment; filename=\""+strings.ReplaceAll(nome, "\"", "")+"\"")
	}
	http.ServeFile(w, r, p)
}

// ---------------------------------------------------------------- biblioteca

func hBiblioteca(w http.ResponseWriter, r *http.Request, s *Session) {
	var cat []Doc
	_ = json.Unmarshal(catalogoJSON, &cat)
	extra := map[string]Doc{}
	// 2.5 – substituições e actualizações: {"substitui": ficheiro antigo, "ficheiro": novo (ou vazio = só os dados)}
	sub := map[string]Doc{}
	if b, err := os.ReadFile(filepath.Join(dataDir, "biblioteca-extra.json")); err == nil {
		var arr []Doc
		_ = json.Unmarshal(b, &arr)
		for _, d := range arr {
			if old, ok := d["substitui"].(string); ok && old != "" {
				m := Doc{}
				if prev, ok := sub[old]; ok {
					for k, v := range prev {
						m[k] = v
					}
				}
				for k, v := range d {
					if sv, ok := v.(string); ok && sv == "" {
						continue
					}
					m[k] = v
				}
				sub[old] = m
				if nf, _ := d["ficheiro"].(string); nf != "" {
					extra[nf] = m
				}
				continue
			}
			extra[fmt.Sprint(d["ficheiro"])] = d
		}
	}
	existe := func(rel string) bool {
		st, err := os.Stat(filepath.Join(bibDir, filepath.FromSlash(rel)))
		return rel != "" && err == nil && !st.IsDir()
	}
	aplicar := func(d, o Doc) {
		for _, k := range []string{"titulo", "categoria", "estado", "nota", "actualizadoPor", "actualizadoEm"} {
			if v, ok := o[k].(string); ok && v != "" {
				d[k] = v
			}
		}
	}
	conhecidos := map[string]bool{}
	apagados := lerApagadosBiblioteca()
	visiveis := cat[:0]
	for _, d := range cat {
		if apagados[strings.ToLower(fmt.Sprint(d["ficheiro"]))] && fmt.Sprint(d["ficheiro"]) != "" {
			conhecidos[strings.ToLower(fmt.Sprint(d["ficheiro"]))] = true
			continue
		}
		visiveis = append(visiveis, d)
	}
	cat = visiveis
	for _, d := range cat {
		f := fmt.Sprint(d["ficheiro"])
		conhecidos[strings.ToLower(f)] = true
		chave := f
		if f == "" {
			chave = "ref:" + fmt.Sprint(d["titulo"]) // leis só com a referência
		}
		d["original"] = chave
		d["existe"] = existe(f)
		if o, ok := sub[chave]; ok {
			aplicar(d, o)
			if nf, _ := o["ficheiro"].(string); nf != "" {
				conhecidos[strings.ToLower(nf)] = true
				d["ficheiro"] = nf
				d["existe"] = existe(nf)
				d["substituido"] = true
			}
		}
	}
	_ = filepath.WalkDir(bibDir, func(p string, de fs.DirEntry, err error) error {
		if err != nil || de.IsDir() {
			return nil
		}
		rel, _ := filepath.Rel(bibDir, p)
		rel = filepath.ToSlash(rel)
		if conhecidos[strings.ToLower(rel)] || ficheiroLixo(de.Name()) || strings.HasSuffix(rel, ".json") || apagados[strings.ToLower(rel)] {
			return nil
		}
		if o, ok := sub[rel]; ok {
			if nf, _ := o["ficheiro"].(string); nf != "" && nf != rel {
				return nil // versão antiga substituída
			}
		}
		d, ok := extra[rel]
		if !ok {
			d = Doc{"ficheiro": rel, "titulo": strings.TrimSuffix(de.Name(), filepath.Ext(de.Name())), "categoria": "Outros documentos", "estado": "Sem classificação", "nota": ""}
		}
		c := Doc{}
		for k, v := range d {
			c[k] = v
		}
		c["ficheiro"] = rel
		if o, ok := sub[rel]; ok {
			aplicar(c, o)
		}
		c["existe"] = true
		c["adicionado"] = true
		c["original"] = rel
		cat = append(cat, c)
		return nil
	})
	jsonOut(w, 200, cat)
}

// ficheiroLixo – 2.7: ficheiros temporários e de bloqueio do Word e do LibreOffice (lu….tmp, .~lock.…#, ~$…)
var reLixoLU = regexp.MustCompile(`(?i)^lu[0-9a-z]+\.tmp$`)

func ficheiroLixo(n string) bool {
	return strings.HasPrefix(n, ".") || strings.HasPrefix(n, "~$") || reLixoLU.MatchString(n) || strings.HasSuffix(strings.ToLower(n), ".tmp") || n == "Thumbs.db" || n == "desktop.ini"
}

// limparLixoBiblioteca apaga da pasta Biblioteca os temporários deixados pelo Word/LibreOffice
func limparLixoBiblioteca() int {
	n := 0
	_ = filepath.WalkDir(bibDir, func(p string, de fs.DirEntry, err error) error {
		if err != nil || de.IsDir() {
			return nil
		}
		nm := de.Name()
		if reLixoLU.MatchString(nm) || (strings.HasPrefix(nm, ".~lock.") && strings.HasSuffix(nm, "#")) || (strings.HasPrefix(nm, "~$") && strings.HasPrefix(strings.ToLower(filepath.Ext(nm)), ".do")) {
			if os.Remove(p) == nil {
				n++
			}
		}
		return nil
	})
	if n > 0 {
		logger.Printf("Biblioteca: %d ficheiro(s) temporário(s) apagado(s)", n)
	}
	return n
}

func lerApagadosBiblioteca() map[string]bool {
	out := map[string]bool{}
	if b, err := os.ReadFile(filepath.Join(dataDir, "biblioteca-extra.json")); err == nil {
		var arr []Doc
		_ = json.Unmarshal(b, &arr)
		for _, d := range arr {
			if a, _ := d["apagado"].(string); a != "" {
				out[strings.ToLower(a)] = true
			}
			if r, _ := d["reposto"].(string); r != "" {
				delete(out, strings.ToLower(r))
			}
		}
	}
	return out
}

// DELETE /api/biblioteca?ficheiro=… – só o Administrador; o ficheiro vai para dados/biblioteca-apagados (cópia) e
// fica marcado como apagado em todos os computadores
func hBibApagar(w http.ResponseWriter, r *http.Request, s *Session) {
	if s.Perfil != "Administrador" {
		errOut(w, 403, "Só o Administrador pode apagar documentos da Biblioteca.")
		return
	}
	rel := strings.TrimSpace(r.URL.Query().Get("ficheiro"))
	if rel == "" || strings.Contains(rel, "..") || strings.HasPrefix(rel, "/") {
		errOut(w, 400, "Documento inválido")
		return
	}
	orig := filepath.Join(bibDir, filepath.FromSlash(rel))
	if _, err := os.Stat(orig); err == nil {
		dest := filepath.Join(dataDir, "biblioteca-apagados", time.Now().Format("20060102-150405"), filepath.FromSlash(rel))
		_ = os.MkdirAll(filepath.Dir(dest), permDir)
		if err := os.Rename(orig, dest); err != nil {
			if b, err2 := os.ReadFile(orig); err2 == nil && os.WriteFile(dest, b, permFile) == nil {
				_ = os.Remove(orig)
			}
		}
	}
	if err := gravarExtraBiblioteca(Doc{"apagado": rel, "apagadoPor": s.User, "apagadoEm": nowISO()}); err != nil {
		errOut(w, 500, err.Error())
		return
	}
	audit(s.User, "eliminar", "biblioteca", rel, "Documento retirado da Biblioteca (cópia em dados\\biblioteca-apagados)", nil)
	marcarAlteracaoLocal()
	jsonOut(w, 200, map[string]any{"ok": true})
}

func gravarExtraBiblioteca(d Doc) error {
	var arr []Doc
	if b, err := os.ReadFile(filepath.Join(dataDir, "biblioteca-extra.json")); err == nil {
		_ = json.Unmarshal(b, &arr)
	}
	arr = append(arr, d)
	b, _ := json.MarshalIndent(arr, "", " ")
	return writeAtomic(filepath.Join(dataDir, "biblioteca-extra.json"), b)
}

func hBibUpload(w http.ResponseWriter, r *http.Request, s *Session) {
	if s.Perfil == "Consulta" {
		errOut(w, 403, "Sem permissão")
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, 80<<20)
	if err := r.ParseMultipartForm(80 << 20); err != nil {
		errOut(w, 400, "Ficheiro demasiado grande (máximo 80 MB).")
		return
	}
	substitui := strings.TrimSpace(r.FormValue("substitui"))
	if substitui != "" && (strings.Contains(substitui, "..") || strings.HasPrefix(substitui, "/")) {
		errOut(w, 400, "Documento inválido")
		return
	}
	file, hdr, err := r.FormFile("ficheiro")
	if err != nil {
		if substitui == "" {
			errOut(w, 400, "Nenhum ficheiro recebido")
			return
		}
		// só actualização dos dados (título, estado, nota) de um documento existente
		d := Doc{"substitui": substitui, "ficheiro": "", "titulo": r.FormValue("titulo"), "categoria": r.FormValue("categoria"), "estado": r.FormValue("estado"), "nota": r.FormValue("nota"), "actualizadoPor": s.User, "actualizadoEm": nowISO()}
		if err := gravarExtraBiblioteca(d); err != nil {
			errOut(w, 500, err.Error())
			return
		}
		audit(s.User, "editar", "biblioteca", "", substitui, nil)
		jsonOut(w, 200, d)
		return
	}
	defer file.Close()
	ext := strings.ToLower(filepath.Ext(hdr.Filename))
	if !extensoesPermitidas[ext] {
		errOut(w, 400, "Tipo de ficheiro não permitido.")
		return
	}
	dir := filepath.Join(bibDir, pastaAdicionados)
	_ = os.MkdirAll(dir, 0o755)
	nome := nomeSeguro.ReplaceAllString(filepath.Base(hdr.Filename), "_")
	dst := filepath.Join(dir, nome)
	if !dentroDe(bibDir, dst) {
		errOut(w, 400, "Caminho inválido")
		return
	}
	if _, err := os.Stat(dst); err == nil {
		nome = strings.TrimSuffix(nome, ext) + "-" + aleatorio(3) + ext
		dst = filepath.Join(dir, nome)
	}
	out, err := os.Create(dst)
	if err != nil {
		errOut(w, 500, err.Error())
		return
	}
	_, err = io.Copy(out, file)
	out.Close()
	if err != nil {
		os.Remove(dst)
		errOut(w, 500, err.Error())
		return
	}
	rel := pastaAdicionados + "/" + nome
	d := Doc{"ficheiro": rel, "titulo": r.FormValue("titulo"), "categoria": r.FormValue("categoria"), "estado": r.FormValue("estado"), "nota": r.FormValue("nota"), "criadoPor": s.User, "criadoEm": nowISO()}
	if substitui != "" {
		d["substitui"] = substitui
		d["actualizadoPor"] = s.User
		d["actualizadoEm"] = nowISO()
	} else if d["titulo"] == "" {
		d["titulo"] = nome
	}
	if err := gravarExtraBiblioteca(d); err != nil {
		errOut(w, 500, err.Error())
		return
	}
	if substitui != "" {
		audit(s.User, "substituir", "biblioteca", "", substitui+" → "+nome, nil)
	} else {
		audit(s.User, "anexar", "biblioteca", "", nome, nil)
	}
	jsonOut(w, 200, d)
}

func hBibFile(w http.ResponseWriter, r *http.Request) {
	if getSession(r) == nil {
		http.Error(w, "Sessão expirada", 401)
		return
	}
	rel := strings.TrimPrefix(r.URL.Path, "/biblioteca/")
	p := filepath.Join(bibDir, filepath.FromSlash(path.Clean("/"+rel)))
	if !dentroDe(bibDir, p) {
		http.Error(w, "Proibido", 403)
		return
	}
	if r.URL.Query().Get("baixar") == "1" {
		w.Header().Set("Content-Disposition", mime.FormatMediaType("attachment", map[string]string{"filename": filepath.Base(p)}))
	}
	http.ServeFile(w, r, p)
}
