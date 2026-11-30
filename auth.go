package main

// Utilizadores, sessões, limitação persistente de tentativas e perfil próprio.

import (
	"crypto/pbkdf2"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"image"
	"image/jpeg"
	_ "image/png"
	"io"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

type Session struct {
	Token     string
	UserID    string
	User      string
	Nome      string
	Perfil    string
	Acessos   []string
	Maximo    bool
	Bloqueada bool
	Expires   time.Time
	MsgPriv   []byte // chave privada das mensagens (só em memória, aberta com a palavra-passe)
	Visto     time.Time
}

var (
	sessions = map[string]*Session{}
	sessMu   sync.Mutex
	// tentativas falhadas por utilizador e por endereço de origem (persistidas)
	segMu      sync.Mutex
	tentativas = map[string][]time.Time{}
)

func hashSenha(senha string, salt []byte) string {
	k, _ := pbkdf2.Key(sha256.New, senha, salt, 210000, 32)
	return hex.EncodeToString(k)
}

func hashSenhaIter(senha string, salt []byte, iter int) string {
	k, _ := pbkdf2.Key(sha256.New, senha, salt, iter, 32)
	return hex.EncodeToString(k)
}

func novaSenhaHash(senha string) (string, string) {
	salt := make([]byte, 16)
	_, _ = randRead(salt)
	return hashSenha(senha, salt), hex.EncodeToString(salt)
}

// verificaSenha aceita hashes da versão 1 (120 000 iterações) e da versão 2 (210 000).
func verificaSenha(u Doc, senha string) (ok bool, antigo bool) {
	salt, err := hex.DecodeString(fmt.Sprint(u["salt"]))
	if err != nil {
		return false, false
	}
	alvo := []byte(fmt.Sprint(u["hash"]))
	iter := 210000
	if v, ok := u["iteracoes"].(float64); ok && v > 0 {
		iter = int(v)
	} else if u["iteracoes"] == nil {
		iter = 120000 // registos criados na versão 1
	}
	h := hashSenhaIter(senha, salt, iter)
	return subtle.ConstantTimeCompare([]byte(h), alvo) == 1, iter < 210000
}

func publicUser(u Doc) Doc {
	pu := redigir("utilizadores", u, "")
	// 2.7 – pedir nova palavra-passe só se a actual foi definida por outra pessoa (primeiro acesso ou reposta pelo Administrador)
	// 2.8 – só quando o Administrador repôs a palavra-passe (2.7+); contas antigas e entradas num computador
	// novo nunca obrigam a mudar
	if pu["mudarSenha"] == true && pu["senhaDefinidaPor"] != "administrador" {
		pu["mudarSenha"] = false
	}
	return pu
}

func getSession(r *http.Request) *Session {
	c, err := r.Cookie("sgrh_sessao")
	if err != nil {
		return nil
	}
	sessMu.Lock()
	defer sessMu.Unlock()
	s := sessions[c.Value]
	if s == nil || time.Now().After(s.Expires) {
		delete(sessions, c.Value)
		return nil
	}
	s.Expires = time.Now().Add(8 * time.Hour)
	return s
}

func podeEscrever(s *Session, col string) bool {
	if s == nil {
		return false
	}
	if col == "mensagens" {
		return false // escritas só por /api/mensagens
	}
	switch s.Perfil {
	case "Administrador":
		return col != "utilizadores" || s.Maximo
	case "Técnico de RH":
		return col != "utilizadores"
	case "Consulta":
		return col == "sugestoes"
	}
	return false
}

func requireAuth(h func(http.ResponseWriter, *http.Request, *Session)) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		s := getSession(r)
		if s == nil {
			errOut(w, 401, "Sessão expirada. Entre novamente.")
			return
		}
		if s.Bloqueada && !strings.HasPrefix(r.URL.Path, "/api/desbloquear") && r.URL.Path != "/api/sair" && r.URL.Path != "/api/eu" {
			errOut(w, 423, "Sessão bloqueada. Introduza a palavra-passe para continuar.")
			return
		}
		if !s.Bloqueada {
			sessMu.Lock()
			s.Visto = time.Now()
			sessMu.Unlock()
		}
		h(w, r, s)
	}
}

func listaTexto(v any) []string {
	var out []string
	if l, ok := v.([]any); ok {
		for _, x := range l {
			out = append(out, fmt.Sprint(x))
		}
	}
	return out
}

// hBloquear bloqueia a sessão (pelo utilizador ou após inactividade); só a palavra-passe a desbloqueia.
func hBloquear(w http.ResponseWriter, r *http.Request, s *Session) {
	sessMu.Lock()
	s.Bloqueada = true
	sessMu.Unlock()
	audit(s.User, "bloquear", "sessao", "", "Sessão bloqueada", nil)
	jsonOut(w, 200, map[string]any{"ok": true})
}

func hDesbloquear(w http.ResponseWriter, r *http.Request, s *Session) {
	var req struct {
		Senha string `json:"senha"`
	}
	if err := readJSON(r, &req, 4096); err != nil {
		errOut(w, 400, "Pedido inválido")
		return
	}
	segMu.Lock()
	n := len(recentes("u:"+s.User, 15*time.Minute))
	segMu.Unlock()
	if n >= 6 {
		errOut(w, 429, "Demasiadas tentativas falhadas. Aguarde 15 minutos.")
		return
	}
	store.mu.RLock()
	var u Doc
	for _, x := range store.cols["utilizadores"] {
		if fmt.Sprint(x["id"]) == s.UserID {
			u = x
		}
	}
	store.mu.RUnlock()
	if u == nil {
		errOut(w, 401, "Conta inexistente")
		return
	}
	ok, _ := verificaSenha(u, req.Senha)
	if !ok {
		segMu.Lock()
		tentativas["u:"+s.User] = append(tentativas["u:"+s.User], time.Now())
		gravarSeguranca()
		segMu.Unlock()
		audit(s.User, "falha de desbloqueio", "sessao", "", "Palavra-passe errada ao desbloquear", nil)
		errOut(w, 403, "Palavra-passe incorrecta.")
		return
	}
	sessMu.Lock()
	s.Bloqueada = false
	sessMu.Unlock()
	jsonOut(w, 200, map[string]any{"ok": true})
}

// Administrador máximo: o Administrador com a marca «maximo» (o Chefe da Repartição de RH). Só ele gere as
// contas, os códigos de ligação, a chave de recuperação, os restauros e a publicação de actualizações.
func ehMaximo(s *Session) bool { return s != nil && s.Perfil == "Administrador" && s.Maximo }

func requireMaximo(h func(http.ResponseWriter, *http.Request, *Session)) http.HandlerFunc {
	return requireAuth(func(w http.ResponseWriter, r *http.Request, s *Session) {
		if !ehMaximo(s) {
			errOut(w, 403, "Apenas o Administrador máximo (Chefe da Repartição de RH) pode executar esta operação.")
			return
		}
		h(w, r, s)
	})
}

// garantirMaximo: na primeira abertura da 2.3, se nenhuma conta for «máximo», todos os Administradores
// passam a sê-lo (mantêm os poderes que tinham). Depois, o máximo decide quem fica como Administrador médio.
func garantirMaximo() {
	store.mu.Lock()
	defer store.mu.Unlock()
	for _, u := range store.cols["utilizadores"] {
		if u["maximo"] == true && u["perfil"] == "Administrador" {
			return
		}
	}
	mudou := false
	for _, u := range store.cols["utilizadores"] {
		if u["perfil"] == "Administrador" {
			u["maximo"] = true
			mudou = true
		}
	}
	if mudou {
		_ = store.persist("utilizadores")
	}
}

func requireAdmin(h func(http.ResponseWriter, *http.Request, *Session)) http.HandlerFunc {
	return requireAuth(func(w http.ResponseWriter, r *http.Request, s *Session) {
		if s.Perfil != "Administrador" {
			errOut(w, 403, "Apenas o Administrador pode executar esta operação.")
			return
		}
		h(w, r, s)
	})
}

func origem(r *http.Request) string {
	h, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return h
}

func carregarSeguranca() {
	segMu.Lock()
	defer segMu.Unlock()
	b, err := os.ReadFile(filepath.Join(dataDir, "seguranca.json"))
	if err != nil {
		return
	}
	var m map[string][]time.Time
	if json.Unmarshal(b, &m) == nil {
		tentativas = m
	}
}

func gravarSeguranca() {
	b, _ := json.Marshal(tentativas)
	_ = writeAtomic(filepath.Join(dataDir, "seguranca.json"), b)
}

func recentes(chave string, janela time.Duration) []time.Time {
	var out []time.Time
	for _, t := range tentativas[chave] {
		if time.Since(t) < janela {
			out = append(out, t)
		}
	}
	tentativas[chave] = out
	return out
}

// ---------------------------------------------------------------- handlers

func hStatus(w http.ResponseWriter, r *http.Request) {
	store.mu.RLock()
	n := len(store.cols["utilizadores"])
	nf := len(store.cols["funcionarios"])
	inst := store.cfg["instituicao"]
	tema := store.cfg["temaPadrao"]
	store.mu.RUnlock()
	s := getSession(r)
	var me any
	if s != nil {
		store.mu.RLock()
		if u, ok := store.cols["utilizadores"][s.UserID]; ok {
			me = publicUser(u)
		}
		store.mu.RUnlock()
	}
	out := map[string]any{"assinatura": appSig, "versao": appVersion, "configurado": n > 0, "eu": me, "instituicao": inst, "temaPadrao": tema, "https": r.TLS != nil, "pastaEmUso": pastaEmUsoPor()}
	if s != nil {
		out["funcionarios"] = nf
		out["pastaDados"] = dataDir
		out["modoRede"] = modoRede
		out["bloqueada"] = s.Bloqueada
	}
	jsonOut(w, 200, out)
}

func hSetup(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Utilizador  string `json:"utilizador"`
		Nome        string `json:"nome"`
		Senha       string `json:"senha"`
		Instituicao Doc    `json:"instituicao"`
	}
	if err := readJSON(r, &req, 1<<20); err != nil {
		errOut(w, 400, "Pedido inválido")
		return
	}
	// a configuração inicial só é aceite a partir do próprio computador
	if o := origem(r); o != "127.0.0.1" && o != "::1" {
		errOut(w, 403, "A configuração inicial só pode ser feita no computador onde o programa está instalado.")
		return
	}
	store.mu.Lock()
	defer store.mu.Unlock()
	if len(store.cols["utilizadores"]) > 0 {
		errOut(w, 409, "O sistema já foi configurado.")
		return
	}
	if len(strings.TrimSpace(req.Utilizador)) < 3 || len(req.Senha) < 8 {
		errOut(w, 400, "O utilizador deve ter pelo menos 3 caracteres e a palavra-passe pelo menos 8.")
		return
	}
	h, salt := novaSenhaHash(req.Senha)
	id := newID("UT")
	store.cols["utilizadores"][id] = Doc{"id": id, "utilizador": strings.ToLower(strings.TrimSpace(req.Utilizador)), "nome": req.Nome,
		"perfil": "Administrador", "maximo": true, "activo": true, "hash": h, "salt": salt, "iteracoes": 210000, "criadoEm": nowISO()}
	if err := store.persist("utilizadores"); err != nil {
		delete(store.cols["utilizadores"], id)
		errOut(w, 500, "Erro ao gravar: "+err.Error())
		return
	}
	if req.Instituicao != nil {
		store.cfg["instituicao"] = req.Instituicao
		_ = store.persistCfg()
	}
	audit(req.Utilizador, "configurar", "sistema", "", "Configuração inicial do sistema", nil)
	jsonOut(w, 200, map[string]any{"ok": true})
}

func hLogin(w http.ResponseWriter, r *http.Request) {
	var req struct{ Utilizador, Senha string }
	if err := readJSON(r, &req, 4096); err != nil {
		errOut(w, 400, "Pedido inválido")
		return
	}
	entrarCom(w, r, req.Utilizador, req.Senha, true)
}

// existeContaValida: a conta existe neste computador e a palavra-passe confere
func existeContaValida(login, senha string) bool {
	store.mu.RLock()
	defer store.mu.RUnlock()
	for _, u := range store.cols["utilizadores"] {
		if fmt.Sprint(u["utilizador"]) == login {
			ok, _ := verificaSenha(u, senha)
			return ok && u["activo"] != false
		}
	}
	return false
}

func contaLocal(login string) bool {
	store.mu.RLock()
	defer store.mu.RUnlock()
	for _, u := range store.cols["utilizadores"] {
		if fmt.Sprint(u["utilizador"]) == login {
			return true
		}
	}
	return false
}

func entrarCom(w http.ResponseWriter, r *http.Request, utilizador, senha string, tentarNuvem bool) {
	req := struct{ Utilizador, Senha string }{utilizador, senha}
	login := strings.ToLower(strings.TrimSpace(req.Utilizador))
	ip := "ip:" + origem(r)
	segMu.Lock()
	nU, nIP := len(recentes("u:"+login, 15*time.Minute)), len(recentes(ip, 15*time.Minute))
	segMu.Unlock()
	if nU >= 6 || nIP >= 20 {
		errOut(w, 429, "Demasiadas tentativas falhadas. Aguarde 15 minutos.")
		return
	}
	// 2.6 – a conta é a chave: se a conta ainda não chegou a este computador, ou se os dados da nuvem
	// estão trancados com outra chave, a própria conta traz a chave e os dados (sem Administrador).
	if tentarNuvem && (!existeContaValida(login, req.Senha) || problemaDeChave()) {
		if mudou, err := contaDaNuvem(login, req.Senha); mudou {
			entrarCom(w, r, utilizador, senha, false)
			return
		} else if err != nil && !contaLocal(login) {
			errOut(w, 502, "Não foi possível confirmar a sua conta na nuvem ("+limparMensagem(err.Error())+"). Verifique a Internet e tente de novo.")
			return
		}
	}
	store.mu.Lock()
	var user Doc
	for _, u := range store.cols["utilizadores"] {
		if fmt.Sprint(u["utilizador"]) == login {
			user = u
			break
		}
	}
	ok, antigo := false, false
	if user != nil {
		ok, antigo = verificaSenha(user, req.Senha)
	} else {
		hashSenha(req.Senha, []byte("0123456789abcdef")) // tempo constante aproximado
	}
	if !ok || user["activo"] == false {
		store.mu.Unlock()
		segMu.Lock()
		tentativas["u:"+login] = append(tentativas["u:"+login], time.Now())
		tentativas[ip] = append(tentativas[ip], time.Now())
		gravarSeguranca()
		segMu.Unlock()
		audit(login, "falha de acesso", "sessao", "", "Tentativa de entrada falhada a partir de "+origem(r), nil)
		errOut(w, 401, "Utilizador ou palavra-passe incorrectos.")
		return
	}
	if antigo { // actualizar o hash para o número de iterações actual
		user["hash"], user["salt"] = novaSenhaHash(req.Senha)
		user["iteracoes"] = 210000
	}
	user["ultimoAcesso"] = nowISO()
	_ = store.persist("utilizadores")
	go actualizarEnvelope(login, req.Senha)
	pu := publicUser(user)
	store.mu.Unlock()
	tok := aleatorio(32)
	s := &Session{Token: tok, UserID: fmt.Sprint(user["id"]), User: login, Nome: fmt.Sprint(user["nome"]), Perfil: fmt.Sprint(user["perfil"]), Acessos: listaTexto(user["acessos"]), Maximo: user["maximo"] == true, Expires: time.Now().Add(8 * time.Hour)}
	s.MsgPriv = chaveMensagensAoEntrar(fmt.Sprint(user["id"]), req.Senha)
	s.Visto = time.Now()
	sessMu.Lock()
	sessions[tok] = s
	sessMu.Unlock()
	segMu.Lock()
	delete(tentativas, "u:"+login)
	gravarSeguranca()
	segMu.Unlock()
	http.SetCookie(w, &http.Cookie{Name: "sgrh_sessao", Value: tok, Path: "/", HttpOnly: true, SameSite: http.SameSiteStrictMode, Secure: r.TLS != nil})
	audit(login, "entrar", "sessao", "", "Entrada no sistema a partir de "+origem(r), nil)
	jsonOut(w, 200, map[string]any{"ok": true, "eu": pu})
}

func hLogout(w http.ResponseWriter, r *http.Request) {
	if c, err := r.Cookie("sgrh_sessao"); err == nil {
		sessMu.Lock()
		if s := sessions[c.Value]; s != nil {
			audit(s.User, "sair", "sessao", "", "Saída do sistema", nil)
		}
		delete(sessions, c.Value)
		sessMu.Unlock()
	}
	http.SetCookie(w, &http.Cookie{Name: "sgrh_sessao", Value: "", Path: "/", MaxAge: -1, HttpOnly: true, SameSite: http.SameSiteStrictMode, Secure: r.TLS != nil})
	jsonOut(w, 200, map[string]any{"ok": true})
}

func hSenha(w http.ResponseWriter, r *http.Request, s *Session) {
	var req struct{ Actual, Nova string }
	if err := readJSON(r, &req, 4096); err != nil {
		errOut(w, 400, "Pedido inválido")
		return
	}
	if len(req.Nova) < 8 {
		errOut(w, 400, "A nova palavra-passe deve ter pelo menos 8 caracteres.")
		return
	}
	store.mu.Lock()
	defer store.mu.Unlock()
	u := store.cols["utilizadores"][s.UserID]
	if u == nil {
		errOut(w, 400, "Utilizador inexistente.")
		return
	}
	if ok, _ := verificaSenha(u, req.Actual); !ok {
		errOut(w, 400, "A palavra-passe actual está incorrecta.")
		return
	}
	antes := copiaDoc(u)
	u["hash"], u["salt"] = novaSenhaHash(req.Nova)
	u["iteracoes"] = 210000
	u["mudarSenha"] = false
	u["senhaDefinidaPor"] = s.UserID
	u["actualizadoEm"] = nowISO()
	defer marcarAlteracaoLocal()
	if err := store.persist("utilizadores"); err != nil {
		store.cols["utilizadores"][s.UserID] = antes
		errOut(w, 500, "Erro ao gravar: "+err.Error())
		return
	}
	trancarChaveMensagens(u, s.MsgPriv, req.Nova)
	_ = store.persist("utilizadores")
	audit(s.User, "alterar senha", "utilizadores", s.UserID, "Alterou a própria palavra-passe", nil)
	go actualizarEnvelope(s.User, req.Nova)
	jsonOut(w, 200, map[string]any{"ok": true})
}

// Cada utilizador pode actualizar o seu nome, contacto, tema e associação a um funcionário.
func hPerfilProprio(w http.ResponseWriter, r *http.Request, s *Session) {
	var req map[string]any
	if err := readJSON(r, &req, 64<<10); err != nil {
		errOut(w, 400, "Pedido inválido")
		return
	}
	store.mu.Lock()
	defer store.mu.Unlock()
	u := store.cols["utilizadores"][s.UserID]
	if u == nil {
		errOut(w, 404, "Utilizador inexistente")
		return
	}
	antes := copiaDoc(u)
	for _, k := range []string{"nome", "email", "cargo", "tema", "funcionarioId", "telefone"} {
		if v, ok := req[k]; ok {
			sv := strings.TrimSpace(fmt.Sprint(v))
			if len(sv) > 200 {
				errOut(w, 400, "Valor demasiado longo em "+k)
				return
			}
			if k == "funcionarioId" && sv != "" {
				if _, ok := store.cols["funcionarios"][sv]; !ok {
					errOut(w, 400, "Funcionário inexistente")
					return
				}
			}
			u[k] = sv
		}
	}
	u["actualizadoEm"] = nowISO()
	if err := store.persist("utilizadores"); err != nil {
		store.cols["utilizadores"][s.UserID] = antes
		errOut(w, 500, "Erro ao gravar: "+err.Error())
		return
	}
	audit(s.User, "actualizar", "utilizadores", s.UserID, "Actualizou o próprio perfil", diff(antes, u))
	jsonOut(w, 200, publicUser(u))
}

// Fotografia do utilizador: reduzida para JPEG 400×400 e guardada com nome aleatório.
func hFotoUtilizador(w http.ResponseWriter, r *http.Request, s *Session) {
	r.Body = http.MaxBytesReader(w, r.Body, 8<<20)
	if err := r.ParseMultipartForm(8 << 20); err != nil {
		errOut(w, 400, "Imagem demasiado grande (máximo 8 MB).")
		return
	}
	f, _, err := r.FormFile("ficheiro")
	if err != nil {
		errOut(w, 400, "Nenhuma imagem recebida")
		return
	}
	defer f.Close()
	img, _, err := image.Decode(io.LimitReader(f, 8<<20))
	if err != nil {
		errOut(w, 400, "Formato de imagem não suportado (use JPG ou PNG).")
		return
	}
	dir := filepath.Join(dataDir, "fotos-utilizadores")
	_ = os.MkdirAll(dir, permDir)
	nome := aleatorio(12) + ".jpg"
	out, err := os.OpenFile(filepath.Join(dir, nome), os.O_CREATE|os.O_WRONLY|os.O_TRUNC, permFile)
	if err != nil {
		errOut(w, 500, err.Error())
		return
	}
	if err := jpeg.Encode(out, reduzir(img, 400), &jpeg.Options{Quality: 85}); err != nil {
		out.Close()
		errOut(w, 500, err.Error())
		return
	}
	out.Close()
	store.mu.Lock()
	u := store.cols["utilizadores"][s.UserID]
	if u != nil {
		if antiga, ok := u["foto"].(string); ok && antiga != "" {
			_ = os.Remove(filepath.Join(dir, filepath.Base(antiga)))
		}
		u["foto"] = nome
		_ = store.persist("utilizadores")
	}
	store.mu.Unlock()
	audit(s.User, "actualizar", "utilizadores", s.UserID, "Alterou a fotografia de perfil", nil)
	jsonOut(w, 200, map[string]any{"foto": nome})
}

func hVerFotoUtilizador(w http.ResponseWriter, r *http.Request) {
	if getSession(r) == nil {
		http.Error(w, "Sessão expirada", 401)
		return
	}
	dir := filepath.Join(dataDir, "fotos-utilizadores")
	p := filepath.Join(dir, filepath.Base(r.PathValue("id")))
	if !dentroDe(dir, p) {
		http.Error(w, "Proibido", 403)
		return
	}
	http.ServeFile(w, r, p)
}

// reduzir: redimensiona e recorta ao centro para um quadrado lado×lado (vizinho mais próximo com média 2×2).
func reduzir(src image.Image, lado int) image.Image {
	b := src.Bounds()
	w, h := b.Dx(), b.Dy()
	m := w
	if h < m {
		m = h
	}
	x0, y0 := b.Min.X+(w-m)/2, b.Min.Y+(h-m)/2
	if m < lado {
		lado = m
	}
	dst := image.NewRGBA(image.Rect(0, 0, lado, lado))
	escala := float64(m) / float64(lado)
	for y := 0; y < lado; y++ {
		for x := 0; x < lado; x++ {
			var rs, gs, bs, n uint32
			for dy := 0.25; dy < 1; dy += 0.5 {
				for dx := 0.25; dx < 1; dx += 0.5 {
					sx := x0 + int((float64(x)+dx)*escala)
					sy := y0 + int((float64(y)+dy)*escala)
					r, g, bb, _ := src.At(sx, sy).RGBA()
					rs, gs, bs, n = rs+r, gs+g, bs+bb, n+1
				}
			}
			o := dst.PixOffset(x, y)
			dst.Pix[o], dst.Pix[o+1], dst.Pix[o+2], dst.Pix[o+3] = uint8(rs/n>>8), uint8(gs/n>>8), uint8(bs/n>>8), 255
		}
	}
	return dst
}

func copiaDoc(d Doc) Doc {
	b, _ := json.Marshal(d)
	var o Doc
	_ = json.Unmarshal(b, &o)
	return o
}

// hPreferenciasEu – 2.7: preferências pessoais guardadas na conta (seguem a pessoa para qualquer computador):
// visita guiada já feita, tema, tamanho da letra, densidade, página inicial, som das mensagens…
func hPreferenciasEu(w http.ResponseWriter, r *http.Request, s *Session) {
	var q map[string]any
	if err := readJSON(r, &q, 32<<10); err != nil {
		errOut(w, 400, "Pedido inválido.")
		return
	}
	permitidas := map[string]bool{"visita": true, "tema": true, "letra": true, "densidade": true, "animacoes": true, "inicio": true, "som": true, "destaque": true, "formatoData": true, "formacao": true, "novidadesVistas": true, "notifLidas": true}
	store.mu.Lock()
	u := store.cols["utilizadores"][s.UserID]
	if u == nil {
		store.mu.Unlock()
		errOut(w, 400, "Utilizador inexistente.")
		return
	}
	p, _ := u["prefs"].(map[string]any)
	if p == nil {
		p = map[string]any{}
	}
	for k, v := range q {
		if permitidas[k] {
			p[k] = v
		}
	}
	u["prefs"] = p
	u["actualizadoEm"] = nowISO()
	err := store.persist("utilizadores")
	store.mu.Unlock()
	if err != nil {
		errOut(w, 500, "Erro ao gravar: "+err.Error())
		return
	}
	marcarAlteracaoLocal()
	jsonOut(w, 200, map[string]any{"ok": true, "prefs": p})
}
