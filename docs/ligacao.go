package main

// SGRH-Marávia 2.3 – Códigos de ligação embutidos no programa e entrada num computador novo só com a conta.
// Autor: Alberto Adélia Manhice
//
// O Administrador máximo gera um «pacote de instalação»: uma cópia do .exe com o ID de implementação, o ID da
// pasta e o segredo acrescentados no fim do ficheiro, cifrados (AES-256-GCM). Ninguém os vê no ecrã.
//
// A chave de cifra dos dados (a mesma das cópias) fica no Drive dentro de «envelopes»: um por utilizador,
// trancado com a palavra-passe dessa pessoa (PBKDF2-SHA256, 210 000 iterações). Num computador novo basta
// entrar com o utilizador e a palavra-passe: o programa abre o envelope, recupera a chave e transfere tudo.
// Quem não tem conta activa não consegue abrir nada, mesmo com o programa e os códigos.

import (
	"bytes"
	"crypto/aes"
	"crypto/cipher"
	"crypto/hmac"
	"crypto/pbkdf2"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base32"
	"encoding/base64"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

type ligacao struct {
	ImplID  string `json:"implId"`
	PastaID string `json:"pastaId"`
	Segredo string `json:"segredo"`
}

var (
	ligacaoEmbutida *ligacao
	magicLigacao    = []byte("SGRHLIG1")
)

func chaveLigacao() []byte {
	h := sha256.Sum256([]byte(appSig + "|ligacao-embutida|v1"))
	return h[:]
}

// lerLigacaoEmbutida lê os códigos acrescentados ao fim do próprio .exe (se existirem).
func lerLigacaoEmbutida() {
	exe, err := os.Executable()
	if err != nil {
		return
	}
	f, err := os.Open(exe)
	if err != nil {
		return
	}
	defer f.Close()
	st, err := f.Stat()
	if err != nil || st.Size() < 12 {
		return
	}
	tail := make([]byte, 12)
	if _, err := f.ReadAt(tail, st.Size()-12); err != nil || !bytes.Equal(tail[4:], magicLigacao) {
		return
	}
	n := int64(binary.LittleEndian.Uint32(tail[:4]))
	if n <= 0 || n > 64<<10 || n > st.Size()-12 {
		return
	}
	blob := make([]byte, n)
	if _, err := f.ReadAt(blob, st.Size()-12-n); err != nil {
		return
	}
	claro, err := decifrar(chaveLigacao(), blob)
	if err != nil {
		return
	}
	var l ligacao
	if json.Unmarshal(claro, &l) == nil && l.ImplID != "" && l.PastaID != "" && l.Segredo != "" {
		ligacaoEmbutida = &l
	}
}

// exeSemLigacao devolve o conteúdo do .exe sem códigos acrescentados.
func exeSemLigacao() ([]byte, error) {
	exe, err := os.Executable()
	if err != nil {
		return nil, err
	}
	b, err := os.ReadFile(exe)
	if err != nil {
		return nil, err
	}
	if len(b) > 12 && bytes.Equal(b[len(b)-8:], magicLigacao) {
		n := int(binary.LittleEndian.Uint32(b[len(b)-12 : len(b)-8]))
		if n > 0 && n < len(b)-12 {
			b = b[:len(b)-12-n]
		}
	}
	return b, nil
}

// comLigacao acrescenta ao .exe os códigos de ligação cifrados (substitui os que já lá estiverem).
func comLigacao(exe []byte, lg ligacao) ([]byte, error) {
	if len(exe) > 12 && bytes.Equal(exe[len(exe)-8:], magicLigacao) {
		n := int(binary.LittleEndian.Uint32(exe[len(exe)-12 : len(exe)-8]))
		if n > 0 && n < len(exe)-12 {
			exe = exe[:len(exe)-12-n]
		}
	}
	j, _ := json.Marshal(lg)
	blob, err := cifrar(chaveLigacao(), j)
	if err != nil {
		return nil, err
	}
	var buf bytes.Buffer
	buf.Write(exe)
	buf.Write(blob)
	t := make([]byte, 4)
	binary.LittleEndian.PutUint32(t, uint32(len(blob)))
	buf.Write(t)
	buf.Write(magicLigacao)
	return buf.Bytes(), nil
}

// ligacaoActual: os códigos em uso neste computador (configuração ou os embutidos no programa).
func ligacaoActual() *ligacao {
	c := lerCfgSync()
	store.mu.RLock()
	integ, _ := store.cfg["integracao"].(map[string]any)
	impl, _ := integ["implId"].(string)
	if impl == "" {
		impl, _ = integ["url"].(string)
	}
	store.mu.RUnlock()
	if impl == "" && ligacaoEmbutida != nil {
		impl = ligacaoEmbutida.ImplID
	}
	if impl == "" {
		impl = c.URL
	}
	if impl == "" || c.Pasta == "" || c.Segredo == "" {
		return ligacaoEmbutida
	}
	return &ligacao{ImplID: impl, PastaID: c.Pasta, Segredo: c.Segredo}
}

// hPacoteInstalacao: qualquer utilizador guarda uma cópia do programa com a ligação embutida (2.8 – antes só o
// Administrador máximo). A cópia não leva dados nem a chave: só funciona com uma conta da Repartição.
func hPacoteInstalacao(w http.ResponseWriter, r *http.Request, s *Session) {
	c := lerCfgSync()
	if c.URL == "" || c.Pasta == "" || c.Segredo == "" {
		errOut(w, 400, "Configure e teste primeiro a ligação (Sincronização › Ligação).")
		return
	}
	store.mu.RLock()
	integ, _ := store.cfg["integracao"].(map[string]any)
	impl := fmt.Sprint(integ["implId"])
	if impl == "" || impl == "<nil>" {
		impl = fmt.Sprint(integ["url"])
	}
	store.mu.RUnlock()
	if ligacaoEmbutida != nil && (impl == "" || impl == "<nil>") {
		impl = ligacaoEmbutida.ImplID
	}
	exe, err := exeSemLigacao()
	if err != nil {
		errOut(w, 500, "Não foi possível ler o programa: "+err.Error())
		return
	}
	out, err := comLigacao(exe, ligacao{ImplID: impl, PastaID: c.Pasta, Segredo: c.Segredo})
	if err != nil {
		errOut(w, 500, err.Error())
		return
	}
	buf := bytes.NewBuffer(out)
	audit(s.User, "gerar pacote", "sistema", "", "Guardou uma cópia do programa com a ligação embutida", nil)
	w.Header().Set("Content-Type", "application/vnd.microsoft.portable-executable")
	w.Header().Set("Content-Disposition", fmt.Sprintf(`attachment; filename="SGRH-Maravia-%s-instalacao.exe"`, appVersion))
	w.Write(buf.Bytes())
}

// ---------------- Envelopes da chave ----------------

type envelope struct {
	Sal    string `json:"s"`
	Nonce  string `json:"n"`
	Cif    string `json:"c"`
	Quando string `json:"t"`
	Apagar bool   `json:"x,omitempty"`
}

var envMu sync.Mutex

func ficheiroEnvelopes() string { return filepath.Join(dataDir, ".chave", "envelopes.json") }

func lerEnvelopes() map[string]envelope {
	m := map[string]envelope{}
	if b, err := os.ReadFile(ficheiroEnvelopes()); err == nil {
		_ = json.Unmarshal(b, &m)
	}
	return m
}

func gravarEnvelopes(m map[string]envelope) error {
	b, _ := json.Marshal(m)
	_ = os.MkdirAll(filepath.Dir(ficheiroEnvelopes()), permDir)
	return writeAtomic(ficheiroEnvelopes(), b)
}

// idEnvelope: o nome do utilizador não aparece no Drive (HMAC com o segredo da ligação).
func idEnvelope(segredo, login string) string {
	m := hmac.New(sha256.New, []byte("env|"+segredo))
	m.Write([]byte(strings.ToLower(strings.TrimSpace(login))))
	return hex.EncodeToString(m.Sum(nil))[:32]
}

func derivarEnvelope(senha string, sal []byte) []byte {
	k, _ := pbkdf2.Key(sha256.New, senha, sal, 210000, 32)
	return k
}

// actualizarEnvelope tranca a chave dos dados com a palavra-passe do utilizador (chamado quando a
// palavra-passe é definida, alterada ou usada para entrar).
func actualizarEnvelope(login, senha string) {
	c := lerCfgSync()
	if c.Segredo == "" || login == "" || senha == "" {
		return
	}
	chave, err := chaveCopias()
	if err != nil {
		return
	}
	sal := make([]byte, 16)
	rand.Read(sal)
	blk, _ := aes.NewCipher(derivarEnvelope(senha, sal))
	g, _ := cipher.NewGCM(blk)
	n := make([]byte, g.NonceSize())
	rand.Read(n)
	ct := g.Seal(nil, n, chave, nil)
	envMu.Lock()
	defer envMu.Unlock()
	m := lerEnvelopes()
	m[idEnvelope(c.Segredo, login)] = envelope{Sal: base64.StdEncoding.EncodeToString(sal), Nonce: base64.StdEncoding.EncodeToString(n), Cif: base64.StdEncoding.EncodeToString(ct), Quando: nowISO()}
	_ = gravarEnvelopes(m)
	envMu.Unlock()
	actualizarEnvelopeWeb(login, senha) // 2.10 – acesso à versão Web
	envMu.Lock()
}

// retirarEnvelope: conta eliminada ou desactivada deixa de poder recuperar os dados num computador novo.
func retirarEnvelope(login string) {
	c := lerCfgSync()
	if c.Segredo == "" || login == "" {
		return
	}
	envMu.Lock()
	defer envMu.Unlock()
	m := lerEnvelopes()
	m[idEnvelope(c.Segredo, login)] = envelope{Quando: nowISO(), Apagar: true}
	_ = gravarEnvelopes(m)
	envMu.Unlock()
	retirarEnvelopeWeb(login)
	envMu.Lock()
}

func abrirEnvelope(e envelope, senha string) ([]byte, error) {
	sal, e1 := base64.StdEncoding.DecodeString(e.Sal)
	n, e2 := base64.StdEncoding.DecodeString(e.Nonce)
	ct, e3 := base64.StdEncoding.DecodeString(e.Cif)
	if e1 != nil || e2 != nil || e3 != nil || e.Apagar {
		return nil, errors.New("envelope inválido")
	}
	blk, _ := aes.NewCipher(derivarEnvelope(senha, sal))
	g, _ := cipher.NewGCM(blk)
	if len(n) != g.NonceSize() {
		return nil, errors.New("envelope inválido")
	}
	return g.Open(nil, n, ct, nil)
}

const nomeObjEnvelopes = "envelopes-v1"

// sincronizarEnvelopes junta os envelopes locais com os do Drive (o mais recente de cada utilizador ganha).
func sincronizarEnvelopes(c cfgSync) error {
	out, err := pedidoNuvem(c, map[string]any{"accao": "obter", "nome": nomeObjEnvelopes}, 2*time.Minute)
	if err != nil {
		return err
	}
	remoto := map[string]envelope{}
	if s, _ := out["conteudo"].(string); s != "" {
		if b, err := base64Decode(s); err == nil {
			_ = json.Unmarshal(b, &remoto)
		}
	}
	envMu.Lock()
	local := lerEnvelopes()
	mudouLocal, mudouRemoto := false, false
	for k, r := range remoto {
		if l, ok := local[k]; !ok || r.Quando > l.Quando {
			local[k] = r
			mudouLocal = true
		}
	}
	for k, l := range local {
		if r, ok := remoto[k]; !ok || l.Quando > r.Quando {
			remoto[k] = l
			mudouRemoto = true
		}
	}
	if mudouLocal {
		_ = gravarEnvelopes(local)
	}
	envMu.Unlock()
	if !mudouRemoto {
		return nil
	}
	b, _ := json.Marshal(remoto)
	_, err = pedidoNuvem(c, map[string]any{"accao": "guardar", "nome": nomeObjEnvelopes, "sha": sha256hex(b), "conteudo": base64.StdEncoding.EncodeToString(b)}, 2*time.Minute)
	return err
}

// hEstadoNovo: o ecrã inicial pergunta se este programa já traz a ligação embutida.
func hEstadoNovo(w http.ResponseWriter, r *http.Request) {
	jsonOut(w, 200, map[string]any{"embutida": ligacaoEmbutida != nil})
}

// 2.8 – entrada num computador novo em segundo plano, com progresso (percentagem, etapa, velocidade) e
// retoma automática: se a primeira transferência parar a meio, entrar com a conta continua-a.
var novoJob struct {
	sync.Mutex
	activo      bool
	feito       bool
	erro        string
	inicio      time.Time
	utilizador  string
	nf, nu      int
	bytesInicio int64
}

// hEntrarNovoComputador: computador novo. Com a ligação embutida (ou o código de ligação), abre o envelope
// do utilizador com a palavra-passe, grava a chave e começa a transferir tudo da nuvem.
func hEntrarNovoComputador(w http.ResponseWriter, r *http.Request) {
	if o := origem(r); o != "127.0.0.1" && o != "::1" {
		errOut(w, 403, "Só é possível no computador onde o programa está instalado.")
		return
	}
	var req struct {
		Utilizador, Senha, ImplID, PastaID, Segredo, Codigo string
		AdiarDocumentos                                     bool
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 8192)).Decode(&req); err != nil {
		errOut(w, 400, "Pedido inválido")
		return
	}
	req.Utilizador = strings.ToLower(strings.TrimSpace(req.Utilizador))
	novoJob.Lock()
	emCurso := novoJob.activo
	novoJob.Unlock()
	if emCurso {
		jsonOut(w, 200, map[string]any{"ok": true, "emCurso": true})
		return
	}
	store.mu.RLock()
	n := len(store.cols["utilizadores"])
	store.mu.RUnlock()
	if n > 0 && existeContaValida(req.Utilizador, req.Senha) {
		// a conta já chegou (por exemplo, uma transferência anterior parou a meio): entrar normalmente e
		// continuar a receber em segundo plano
		go func() { _, _ = sincronizar("continuar a primeira transferência") }()
		jsonOut(w, 200, map[string]any{"ok": true, "jaTem": true})
		return
	}
	lg := ligacaoEmbutida
	if req.Codigo != "" {
		l, err := lerCodigoLigacao(req.Codigo)
		if err != nil {
			errOut(w, 400, "O código de ligação não é válido: "+err.Error()+". Peça um código novo ao Administrador (Sincronização › Código de Ligação) e cole-o completo, de preferência enviado como ficheiro .txt.")
			return
		}
		lg = l
	} else if req.ImplID != "" {
		lg = &ligacao{ImplID: strings.TrimSpace(req.ImplID), PastaID: strings.TrimSpace(req.PastaID), Segredo: req.Segredo}
	}
	if lg == nil {
		if c := lerCfgSync(); c.URL != "" && c.Pasta != "" && c.Segredo != "" {
			lg = &ligacao{ImplID: lgImpl(nil, c), PastaID: c.Pasta, Segredo: c.Segredo}
		}
	}
	if lg == nil || urlDoScript(lg.ImplID) == "" || lg.PastaID == "" || len(lg.Segredo) < 8 {
		jsonOut(w, 428, map[string]any{"erro": "Esta cópia do programa ainda não conhece a Repartição. Copie o programa de um computador da Repartição que já funcione (o ficheiro do programa leva a ligação e aqui basta o utilizador e a palavra-passe) ou use um código de ligação.", "precisaCodigo": true})
		return
	}
	c := cfgSync{URL: urlDoScript(lg.ImplID), Pasta: lg.PastaID, Segredo: lg.Segredo, Activo: true}
	if u := os.Getenv("SGRH_URL_TESTE"); u != "" {
		c.URL = u
	}
	out, err := pedidoNuvem(c, map[string]any{"accao": "obter", "nome": nomeObjEnvelopes}, 2*time.Minute)
	if err != nil {
		errOut(w, 502, "Não foi possível falar com a nuvem da Repartição: "+limparMensagem(err.Error()))
		return
	}
	envs := map[string]envelope{}
	if s, _ := out["conteudo"].(string); s != "" {
		if b, err := base64Decode(s); err == nil {
			_ = json.Unmarshal(b, &envs)
		}
	}
	e, ok := envs[idEnvelope(lg.Segredo, req.Utilizador)]
	if !ok || e.Apagar {
		time.Sleep(800 * time.Millisecond)
		errOut(w, 403, "Esta conta ainda não está na nuvem da Repartição. Confirme o utilizador; se a conta foi criada há pouco, a pessoa que a criou deve abrir o programa com Internet uma vez (a conta segue sozinha).")
		return
	}
	chave, err := abrirEnvelope(e, req.Senha)
	if err != nil || len(chave) != 32 {
		time.Sleep(800 * time.Millisecond)
		errOut(w, 403, "Utilizador ou palavra-passe incorrectos.")
		return
	}
	// chave diferente da que este computador tinha: os dados que lá estavam ficam guardados ao lado
	if actual, errK := chaveCopias(); errK == nil && !bytes.Equal(actual, chave) && n > 0 {
		if err := guardarDadosAnteriores(); err != nil {
			errOut(w, 500, err.Error())
			return
		}
	}
	dir := filepath.Join(dataDir, ".chave")
	_ = os.MkdirAll(dir, permDir)
	if err := os.WriteFile(filepath.Join(dir, "copias.key"), chave, permFile); err != nil {
		errOut(w, 500, err.Error())
		return
	}
	_ = os.RemoveAll(syncDir())
	store.mu.Lock()
	integ := map[string]any{"activo": true, "sincronizar": true}
	if ligacaoEmbutida == nil || req.ImplID != "" || req.Codigo != "" {
		integ["implId"], integ["pastaId"], integ["token"] = lg.ImplID, lg.PastaID, lg.Segredo
	}
	if store.cfg == nil {
		store.cfg = Doc{}
	}
	store.cfg["integracao"] = integ
	_ = store.persistCfg()
	store.mu.Unlock()
	adiarDocumentos(req.AdiarDocumentos)
	novoJob.Lock()
	novoJob.activo, novoJob.feito, novoJob.erro, novoJob.inicio, novoJob.utilizador = true, false, "", time.Now(), req.Utilizador
	novoJob.bytesInicio = bytesNuvem.Load()
	novoJob.Unlock()
	go func() {
		var err error
		for tent := 0; tent < 3; tent++ { // a primeira transferência tenta até 3 vezes antes de desistir
			if tent > 0 {
				time.Sleep(time.Duration(10*tent) * time.Second)
			}
			if _, err = sincronizar("computador novo (" + req.Utilizador + ")"); err == nil {
				break
			}
		}
		store.mu.RLock()
		nf, nu := len(store.cols["funcionarios"]), len(store.cols["utilizadores"])
		store.mu.RUnlock()
		novoJob.Lock()
		novoJob.activo, novoJob.feito, novoJob.nf, novoJob.nu = false, err == nil, nf, nu
		if err != nil {
			novoJob.erro = limparMensagem(err.Error())
		}
		novoJob.Unlock()
		if err == nil {
			audit(req.Utilizador, "computador novo", "sistema", "", "Dados recuperados da nuvem com a conta do utilizador", nil)
		}
	}()
	jsonOut(w, 200, map[string]any{"ok": true, "iniciado": true})
}

// GET /api/novo/progresso – andamento da primeira transferência (também serve à barra do Painel)
func hNovoProgresso(w http.ResponseWriter, r *http.Request) {
	syncEstMu.Lock()
	and := map[string]any{}
	for k, v := range syncAndamen {
		and[k] = v
	}
	syncEstMu.Unlock()
	novoJob.Lock()
	out := map[string]any{"activo": novoJob.activo, "feito": novoJob.feito, "erro": novoJob.erro, "funcionarios": novoJob.nf, "utilizadores": novoJob.nu, "andamento": and}
	if !novoJob.inicio.IsZero() {
		out["segundos"] = int(time.Since(novoJob.inicio).Seconds())
		out["bytes"] = bytesNuvem.Load() - novoJob.bytesInicio
	}
	novoJob.Unlock()
	store.mu.RLock()
	out["contas"] = len(store.cols["utilizadores"])
	out["funcionariosAgora"] = len(store.cols["funcionarios"])
	store.mu.RUnlock()
	jsonOut(w, 200, out)
}

// código de ligação: «SGRH1-» + base64url(json) – alternativa ao programa com a ligação embutida
func codigoLigacao(lg ligacao) string {
	// 2.8.1: alfabeto só com letras maiúsculas e algarismos (base32), em grupos de 5 – resiste ao WhatsApp,
	// ao e-mail e ao Word, que apagam «_» (itálico) ou trocam o hífen por travessão
	b, _ := json.Marshal(map[string]string{"i": lg.ImplID, "p": lg.PastaID, "s": lg.Segredo})
	t := base32.StdEncoding.WithPadding(base32.NoPadding).EncodeToString(b)
	var g []string
	for len(t) > 5 {
		g = append(g, t[:5])
		t = t[5:]
	}
	g = append(g, t)
	return "SGRH2-" + strings.Join(g, "-")
}

// limparCodigo tira espaços, quebras de linha, aspas, caracteres invisíveis e troca travessões por hífen
func limparCodigo(c string) string {
	var b strings.Builder
	for _, r := range c {
		switch {
		case r == '\u2010' || r == '\u2011' || r == '\u2012' || r == '\u2013' || r == '\u2014' || r == '\u2212':
			b.WriteRune('-')
		case r <= ' ', r == '"', r == '\'', r == '«', r == '»', r == '“', r == '”', r == '‘', r == '’', r == '`', r == '*', r == '\u200b', r == '\u200c', r == '\u200d', r == '\ufeff', r == '\u00a0':
		default:
			b.WriteRune(r)
		}
	}
	return b.String()
}

func lerCodigoLigacao(c string) (*ligacao, error) {
	c = limparCodigo(c)
	if i := strings.Index(strings.ToUpper(c), "SGRH"); i > 0 {
		c = c[i:]
	}
	var b []byte
	var err error
	switch {
	case len(c) > 6 && strings.EqualFold(c[:6], "SGRH2-"):
		t := strings.ToUpper(strings.ReplaceAll(c[6:], "-", ""))
		t = strings.TrimRight(t, "=")
		b, err = base32.StdEncoding.WithPadding(base32.NoPadding).DecodeString(t)
	case len(c) > 6 && strings.EqualFold(c[:6], "SGRH1-"):
		t := strings.TrimRight(c[6:], "=")
		b, err = base64.RawURLEncoding.DecodeString(t)
		if err != nil {
			b, err = base64.RawStdEncoding.DecodeString(t)
		}
	default:
		return nil, fmt.Errorf("o código deve começar por «SGRH2-»")
	}
	if err != nil {
		return nil, fmt.Errorf("o código está cortado ou foi alterado ao copiar")
	}
	var m map[string]string
	if json.Unmarshal(b, &m) != nil {
		return nil, fmt.Errorf("o código está cortado ou foi alterado ao copiar")
	}
	if m["i"] == "" || m["p"] == "" || len(m["s"]) < 8 {
		return nil, fmt.Errorf("o código foi gerado num computador sem a ligação completa")
	}
	return &ligacao{ImplID: m["i"], PastaID: m["p"], Segredo: m["s"]}, nil
}

// GET /api/ligacao/codigo – Administradores: o código de ligação para um computador com uma cópia sem ligação
func hCodigoLigacao(w http.ResponseWriter, r *http.Request, s *Session) {
	if s.Perfil != "Administrador" {
		errOut(w, 403, "Só os Administradores.")
		return
	}
	c := lerCfgSync()
	if c.URL == "" || c.Pasta == "" || c.Segredo == "" {
		errOut(w, 400, "Este computador ainda não está ligado à nuvem.")
		return
	}
	store.mu.RLock()
	integ, _ := store.cfg["integracao"].(map[string]any)
	impl, _ := integ["implId"].(string)
	store.mu.RUnlock()
	if impl == "" && ligacaoEmbutida != nil {
		impl = ligacaoEmbutida.ImplID
	}
	if impl == "" {
		impl = c.URL
	}
	audit(s.User, "código de ligação", "sistema", "", "Mostrou o código de ligação para outro computador", nil)
	jsonOut(w, 200, map[string]any{"codigo": codigoLigacao(ligacao{ImplID: impl, PastaID: c.Pasta, Segredo: c.Segredo})})
}

// ---------------- 2.9 – o próprio programa passa a levar a ligação ----------------
// Num computador já ligado, o .exe em uso é reescrito (uma vez) com a ligação embutida. Assim qualquer
// cópia do programa tirada de um computador da Repartição serve noutro computador só com o utilizador e
// a palavra-passe, sem códigos. Ao desligar o computador (emprestado), a ligação sai do programa.
func reescreverPrograma(lg *ligacao) error {
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	exe, _ = filepath.EvalSymlinks(exe)
	if !strings.EqualFold(filepath.Ext(exe), ".exe") || os.Getenv("SGRH_NAO_REESCREVER") != "" {
		return nil // só no programa instalado em Windows (não em testes nem em «go run»)
	}
	cru, err := exeSemLigacao()
	if err != nil {
		return err
	}
	out := cru
	if lg != nil {
		if out, err = comLigacao(cru, *lg); err != nil {
			return err
		}
	}
	novo, antigo := exe+".novo", exe+".antigo"
	if err := os.WriteFile(novo, out, 0755); err != nil {
		return err
	}
	_ = os.Remove(antigo)
	if err := os.Rename(exe, antigo); err != nil {
		_ = os.Remove(novo)
		return err
	}
	if err := os.Rename(novo, exe); err != nil {
		_ = os.Rename(antigo, exe)
		return err
	}
	return nil
}

func autoLigarPrograma() {
	time.Sleep(20 * time.Second)
	lg := ligacaoActual()
	if lg == nil || lg.ImplID == "" || lg.PastaID == "" || len(lg.Segredo) < 8 {
		return
	}
	if ligacaoEmbutida != nil && *ligacaoEmbutida == *lg {
		return
	}
	if err := reescreverPrograma(lg); err != nil {
		logger.Println("ligação no programa:", err)
		return
	}
	l := *lg
	ligacaoEmbutida = &l
	logger.Println("o programa passou a levar a ligação desta Repartição")
}
