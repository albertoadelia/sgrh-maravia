package main

// Sincronização bidireccional com a nuvem (repositório privado servido por um script publicado pelo
// próprio serviço). O programa trabalha sempre sobre a cópia local; a sincronização corre em segundo
// plano quando há Internet e:
//   • compara o estado local com o estado da última sincronização (base) e com o manifesto remoto;
//   • funde as colecções registo a registo (fusão a três vias: base, local, remoto), conservando as
//     versões em conflito para decisão do Administrador;
//   • envia e recebe os ficheiros (Biblioteca, anexos, fotografias, mapas) como objectos individuais;
//   • cifra TUDO com AES-256-GCM antes de enviar (manifesto incluído) e usa nomes aleatórios.
// O que não foi enviado por falta de Internet fica pendente e segue na sincronização seguinte.

import (
	"bytes"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"html"
	"io"
	"io/fs"
	"log"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

const parteMax = 18 << 20 // bytes por parte enviada (o script aceita pedidos de ~50 MB em base64)

type entradaManifesto struct {
	Sha     string `json:"sha"`               // SHA-256 do conteúdo em claro
	Obj     string `json:"obj"`               // nome do objecto remoto (aleatório)
	Partes  int    `json:"partes"`            // n.º de partes
	Tam     int64  `json:"tam"`               // tamanho em claro
	Mod     string `json:"mod"`               // data da alteração
	Disp    string `json:"disp"`              // dispositivo que enviou
	Apagado bool   `json:"apagado,omitempty"` // eliminado (marca)
}

type manifesto struct {
	Esquema  int                         `json:"esquema"`
	Sistema  string                      `json:"sistema"`
	Revisao  int                         `json:"revisao"`
	Data     string                      `json:"data"`
	Entradas map[string]entradaManifesto `json:"entradas"`
}

type estadoSync struct {
	Dispositivo  string            `json:"dispositivo"`
	NomeDisp     string            `json:"nomeDispositivo"`
	Base         map[string]string `json:"base"` // caminho → sha na última sincronização
	Revisao      int               `json:"revisao"`
	UltimaSync   string            `json:"ultimaSync"`
	UltimoErro   string            `json:"ultimoErro"`
	UltimaTentat string            `json:"ultimaTentativa"`
}

var (
	syncMu      sync.Mutex // uma sincronização de cada vez
	syncEstMu   sync.Mutex
	syncAndamen = map[string]any{"activa": false}
)

func syncDir() string { return filepath.Join(dataDir, ".sync") }

func lerEstadoSync() *estadoSync {
	e := &estadoSync{Base: map[string]string{}}
	if b, err := os.ReadFile(filepath.Join(syncDir(), "estado.json")); err == nil {
		_ = json.Unmarshal(b, e)
	}
	if e.Base == nil {
		e.Base = map[string]string{}
	}
	if e.Dispositivo == "" {
		e.Dispositivo = aleatorio(6)
		h, _ := os.Hostname()
		e.NomeDisp = h
		gravarEstadoSync(e)
	}
	return e
}

func gravarEstadoSync(e *estadoSync) {
	_ = os.MkdirAll(syncDir(), permDir)
	b, _ := json.MarshalIndent(e, "", " ")
	_ = writeAtomic(filepath.Join(syncDir(), "estado.json"), b)
}

func progresso(k string, v any) {
	syncEstMu.Lock()
	syncAndamen[k] = v
	syncEstMu.Unlock()
}

// ---------------------------------------------------------------- comunicação com o script

type cfgSync struct {
	URL, Segredo, Pasta string
	Activo, Auto        bool
}

var reImpl = regexp.MustCompile(`^[A-Za-z0-9_\-]{20,120}$`)

// urlDoScript aceita o ID de implementação (recomendado) ou um URL completo antigo.
func urlDoScript(v string) string {
	v = strings.TrimSpace(v)
	if v == "" {
		return ""
	}
	if strings.HasPrefix(v, "https://script.google.com/") {
		return v
	}
	if m := regexp.MustCompile(`/macros/s/([A-Za-z0-9_\-]+)`).FindStringSubmatch(v); m != nil {
		v = m[1]
	}
	if !reImpl.MatchString(v) {
		return ""
	}
	return "https://script.google.com/macros/s/" + v + "/exec"
}

func lerCfgSync() cfgSync {
	c := lerCfgInteg()
	store.mu.RLock()
	defer store.mu.RUnlock()
	s := cfgSync{URL: c.URL, Segredo: c.Token, Activo: c.Activo}
	if u := os.Getenv("SGRH_URL_TESTE"); u != "" { // apenas para testes automáticos
		s.URL = u
	}
	if m, ok := store.cfg["integracao"].(map[string]any); ok {
		s.Pasta, _ = m["pastaId"].(string)
		s.Auto, _ = m["sincronizar"].(bool)
	}
	// ligação embutida no programa (pacote de instalação): usada quando a configuração não tem os códigos
	if l := ligacaoEmbutida; l != nil {
		if s.URL == "" {
			s.URL = urlDoScript(l.ImplID)
			if u := os.Getenv("SGRH_URL_TESTE"); u != "" {
				s.URL = u
			}
		}
		if s.Pasta == "" {
			s.Pasta = l.PastaID
		}
		if s.Segredo == "" {
			s.Segredo = l.Segredo
		}
	}
	return s
}

// erroDeRede traduz as falhas de ligação numa mensagem simples, sem endereços nem identificadores
// (o utilizador não deve ver onde os dados estão guardados).
func erroDeRede(err error) error {
	t := strings.ToLower(err.Error())
	switch {
	case strings.Contains(t, "no such host"), strings.Contains(t, "lookup"), strings.Contains(t, "network is unreachable"),
		strings.Contains(t, "no route to host"), strings.Contains(t, "connectex"), strings.Contains(t, "dial tcp"):
		return errors.New("sem ligação à Internet – a sincronização é retomada automaticamente quando houver ligação")
	case strings.Contains(t, "timeout"), strings.Contains(t, "deadline exceeded"):
		return errors.New("a ligação à Internet está demasiado lenta – a sincronização volta a ser tentada mais tarde")
	case strings.Contains(t, "certificate"), strings.Contains(t, "x509"), strings.Contains(t, "tls"):
		return errors.New("não foi possível estabelecer uma ligação segura – verifique a data e a hora do computador")
	}
	return errors.New("não foi possível contactar o serviço de sincronização – tente mais tarde")
}

var reEndereco = regexp.MustCompile(`https?://\S+|AKfycb[\w-]+|\b[01][\w-]{24,}\b`)

// limparMensagem retira endereços e identificadores longos (ID de implementação, ID da pasta) de um texto.
func limparMensagem(t string) string { return reEndereco.ReplaceAllString(t, "[…]") }

// assinatura HMAC-SHA256 (o segredo nunca viaja pela rede)
func assinar(segredo string, partes ...string) string {
	m := hmac.New(sha256.New, []byte(segredo))
	m.Write([]byte(strings.Join(partes, "|")))
	return hex.EncodeToString(m.Sum(nil))
}

func pedidoNuvem(c cfgSync, corpo map[string]any, timeout time.Duration) (map[string]any, error) {
	if c.URL == "" {
		return nil, errors.New("a sincronização não está configurada (ID de implementação em falta ou inválido)")
	}
	ts := strconv.FormatInt(time.Now().Unix(), 10)
	accao, _ := corpo["accao"].(string)
	nome, _ := corpo["nome"].(string)
	sha, _ := corpo["sha"].(string)
	corpo["ts"] = ts
	corpo["pasta"] = c.Pasta
	corpo["assinatura"] = assinar(c.Segredo, accao, nome, sha, ts)
	corpo["sistema"] = appName
	corpo["versaoSistema"] = appVersion
	b, _ := json.Marshal(corpo)
	cl := &http.Client{Timeout: timeout}
	// 2.8 – respostas que não são JSON (página de erro do serviço) mostram a causa real e são repetidas
	// com espera crescente quando a causa é passageira (limite de utilização, serviço ocupado)
	var ultimo error
	for tent := 0; tent < 3; tent++ {
		if tent > 0 {
			time.Sleep(time.Duration(tent*tent*3) * time.Second)
		}
		resp, err := cl.Post(c.URL, "application/json", bytes.NewReader(b))
		if err != nil {
			return nil, erroDeRede(err)
		}
		rb, _ := io.ReadAll(io.LimitReader(resp.Body, 80<<20))
		resp.Body.Close()
		bytesNuvem.Add(int64(len(rb) + len(b)))
		var out map[string]any
		if err := json.Unmarshal(rb, &out); err != nil {
			causa := causaPaginaErro(rb)
			if passageiro(causa) || resp.StatusCode >= 500 || resp.StatusCode == 429 {
				marcarNuvemOcupada()
				ultimo = fmt.Errorf("o serviço da nuvem está ocupado ou atingiu o limite diário de utilização (%s) – o programa tenta de novo sozinho", causa)
				continue
			}
			return nil, fmt.Errorf("o serviço da nuvem respondeu com uma página de erro (código %d): %s", resp.StatusCode, causa)
		}
		if ok, _ := out["ok"].(bool); !ok {
			return out, fmt.Errorf("pedido recusado pelo serviço de sincronização: %s", limparMensagem(fmt.Sprint(out["erro"])))
		}
		return out, nil
	}
	return nil, ultimo
}

var reEtiquetas = regexp.MustCompile(`(?s)<script.*?</script>|<style.*?</style>|<[^>]+>`)
var reEspacos = regexp.MustCompile(`\s+`)

// causaPaginaErro tira o texto útil de uma página de erro (HTML) devolvida pelo serviço
func causaPaginaErro(rb []byte) string {
	t := string(rb)
	if len(t) > 200000 {
		t = t[:200000]
	}
	t = reEspacos.ReplaceAllString(html.UnescapeString(reEtiquetas.ReplaceAllString(t, " ")), " ")
	t = strings.TrimSpace(t)
	for _, chave := range []string{"Exception:", "Exceeded", "Service invoked", "too many", "Limit Exceeded", "Script function not found", "Authorization is required", "TypeError", "ReferenceError", "SyntaxError", "Erro", "Error"} {
		if i := strings.Index(t, chave); i >= 0 {
			t = t[i:]
			break
		}
	}
	if r := []rune(t); len(r) > 180 {
		t = string(r[:180]) + "…"
	}
	if t == "" {
		t = "resposta vazia"
	}
	return t
}

func passageiro(causa string) bool {
	c := strings.ToLower(causa)
	for _, x := range []string{"too many", "exceeded", "limit", "quota", "ocupado", "try again", "tente novamente", "temporarily", "timed out", "resposta vazia", "simultaneous"} {
		if strings.Contains(c, x) {
			return true
		}
	}
	return false
}

// nuvem ocupada: os pedidos não essenciais (caixa de correio, presença, pedidos de acesso) param 10 minutos
var nuvemOcupadaAte atomic.Int64

// bytesNuvem: total trocado com a nuvem (para a velocidade e o tempo previsto)
var bytesNuvem atomic.Int64

func marcarNuvemOcupada() { nuvemOcupadaAte.Store(time.Now().Add(10 * time.Minute).Unix()) }
func nuvemOcupada() bool  { return time.Now().Unix() < nuvemOcupadaAte.Load() }

func obterObjecto(c cfgSync, chave []byte, nome string, partes int) ([]byte, error) {
	return obterObjectoCom(c, chave, nome, partes, nil)
}

// obterObjectoCom – 2.8: igual, mas diz quanto já chegou (barra de progresso das actualizações)
func obterObjectoCom(c cfgSync, chave []byte, nome string, partes int, aoReceber func(parte, total int, bytes int64)) ([]byte, error) {
	var cif []byte
	if partes < 1 {
		partes = 1
	}
	for i := 0; i < partes; i++ {
		n := nome
		if partes > 1 {
			n = fmt.Sprintf("%s.%d", nome, i)
		}
		out, err := pedidoNuvem(c, map[string]any{"accao": "obter", "nome": n}, 4*time.Minute)
		if err != nil {
			return nil, err
		}
		s, _ := out["conteudo"].(string)
		if s == "" {
			return nil, fmt.Errorf("objecto %s inexistente na nuvem", n)
		}
		b, err := base64Decode(s)
		if err != nil {
			return nil, err
		}
		cif = append(cif, b...)
		if aoReceber != nil {
			aoReceber(i+1, partes, int64(len(cif)))
		}
	}
	return decifrar(chave, cif)
}

func guardarObjecto(c cfgSync, chave []byte, nome string, claro []byte) (int, error) {
	cif, err := cifrar(chave, claro)
	if err != nil {
		return 0, err
	}
	partes := (len(cif) + parteMax - 1) / parteMax
	if partes < 1 {
		partes = 1
	}
	for i := 0; i < partes; i++ {
		ini, fim := i*parteMax, (i+1)*parteMax
		if fim > len(cif) {
			fim = len(cif)
		}
		n := nome
		if partes > 1 {
			n = fmt.Sprintf("%s.%d", nome, i)
		}
		pedaco := cif[ini:fim]
		if _, err := pedidoNuvem(c, map[string]any{"accao": "guardar", "nome": n, "sha": sha256hex(pedaco), "conteudo": b64(pedaco)}, 5*time.Minute); err != nil {
			return 0, err
		}
	}
	return partes, nil
}

func obterManifesto(c cfgSync, chave []byte) (*manifesto, int, error) {
	out, err := pedidoNuvem(c, map[string]any{"accao": "manifesto"}, 90*time.Second)
	if err != nil {
		return nil, 0, err
	}
	rev := 0
	if v, ok := out["revisao"].(float64); ok {
		rev = int(v)
	}
	m := &manifesto{Esquema: 1, Sistema: appName, Entradas: map[string]entradaManifesto{}}
	s, _ := out["conteudo"].(string)
	if s == "" {
		return m, rev, nil
	}
	b, err := base64Decode(s)
	if err != nil {
		return nil, 0, err
	}
	claro, err := decifrar(chave, b)
	if err != nil {
		return nil, 0, errors.New("os dados da nuvem estão trancados com outra chave, diferente da chave deste computador. Termine a sessão e volte a entrar com a sua conta da instituição: o programa recebe a chave pela conta e passa a usar os dados da nuvem (os dados deste computador ficam guardados numa pasta «dados-anteriores»)")
	}
	if err := json.Unmarshal(claro, m); err != nil {
		return nil, 0, err
	}
	if m.Entradas == nil {
		m.Entradas = map[string]entradaManifesto{}
	}
	return m, rev, nil
}

func guardarManifesto(c cfgSync, chave []byte, m *manifesto, revBase int) (int, error) {
	m.Data = nowISO()
	b, _ := json.Marshal(m)
	cif, err := cifrar(chave, b)
	if err != nil {
		return 0, err
	}
	out, err := pedidoNuvem(c, map[string]any{"accao": "manifesto_guardar", "nome": "manifesto", "sha": sha256hex(cif), "conteudo": b64(cif), "revisaoBase": revBase}, 2*time.Minute)
	if err != nil {
		return 0, err
	}
	v, _ := out["revisao"].(float64)
	return int(v), nil
}

// ---------------------------------------------------------------- inventário local

var colecoesSync = func() []string {
	l := []string{"utilizadores"}
	for c := range colecoes {
		l = append(l, c)
	}
	sort.Strings(l)
	return l
}()

// ficheirosLocais devolve caminho lógico → caminho no disco dos ficheiros sincronizados.
func ficheirosLocais() map[string]string {
	out := map[string]string{}
	add := func(raiz, prefixo string) {
		_ = filepath.WalkDir(raiz, func(p string, de fs.DirEntry, err error) error {
			if err == nil && de.IsDir() && de.Name() == "mosaicos" {
				return filepath.SkipDir // 2.8 – a cópia local do fundo de mapa não vai para a nuvem
			}
			if err != nil || de.IsDir() {
				return nil
			}
			n := de.Name()
			if strings.HasPrefix(n, ".") || strings.HasSuffix(n, ".tmp") || strings.HasSuffix(n, ".bak") || strings.HasPrefix(n, "~$") || n == "Thumbs.db" || n == "desktop.ini" {
				return nil
			}
			rel, _ := filepath.Rel(raiz, p)
			out[prefixo+filepath.ToSlash(rel)] = p
			return nil
		})
	}
	add(filepath.Join(dataDir, "anexos"), "anexos/")
	add(filepath.Join(dataDir, "fotos-utilizadores"), "fotos-utilizadores/")
	add(filepath.Join(dataDir, "mapas"), "mapas/")
	add(bibDir, "biblioteca/")
	for _, n := range []string{"biblioteca-extra.json"} {
		if _, err := os.Stat(filepath.Join(dataDir, n)); err == nil {
			out[n] = filepath.Join(dataDir, n)
		}
	}
	return out
}

func caminhoLocal(logico string) (string, bool) {
	var raiz, rel string
	switch {
	case strings.HasPrefix(logico, "anexos/"):
		raiz, rel = filepath.Join(dataDir, "anexos"), strings.TrimPrefix(logico, "anexos/")
	case strings.HasPrefix(logico, "fotos-utilizadores/"):
		raiz, rel = filepath.Join(dataDir, "fotos-utilizadores"), strings.TrimPrefix(logico, "fotos-utilizadores/")
	case strings.HasPrefix(logico, "mapas/"):
		raiz, rel = filepath.Join(dataDir, "mapas"), strings.TrimPrefix(logico, "mapas/")
	case strings.HasPrefix(logico, "biblioteca/"):
		raiz, rel = bibDir, strings.TrimPrefix(logico, "biblioteca/")
	case logico == "biblioteca-extra.json":
		return filepath.Join(dataDir, logico), true
	default:
		return "", false
	}
	if rel == "" || strings.Contains(rel, "..") {
		return "", false
	}
	p := filepath.Join(raiz, filepath.FromSlash(rel))
	return p, dentroDe(raiz, p)
}

func shaFicheiro(p string) (string, int64, error) {
	f, err := os.Open(p)
	if err != nil {
		return "", 0, err
	}
	defer f.Close()
	h := sha256.New()
	n, err := io.Copy(h, f)
	return hex.EncodeToString(h.Sum(nil)), n, err
}

// cache de SHA por ficheiro (evita reler a Biblioteca inteira em cada ciclo)
type cacheSha struct {
	Tam int64  `json:"t"`
	Mod int64  `json:"m"`
	Sha string `json:"s"`
}

func shaComCache(cache map[string]cacheSha, logico, p string) (string, int64, error) {
	st, err := os.Stat(p)
	if err != nil {
		return "", 0, err
	}
	if c, ok := cache[logico]; ok && c.Tam == st.Size() && c.Mod == st.ModTime().UnixNano() {
		return c.Sha, c.Tam, nil
	}
	s, n, err := shaFicheiro(p)
	if err == nil {
		cache[logico] = cacheSha{Tam: st.Size(), Mod: st.ModTime().UnixNano(), Sha: s}
	}
	return s, n, err
}

// ---------------------------------------------------------------- fusão de colecções

func canon(d Doc) string { b, _ := json.Marshal(d); return string(b) } // json.Marshal ordena as chaves

func carregarBase(col string) map[string]Doc {
	out := map[string]Doc{}
	arr, err := lerColecao(filepath.Join(syncDir(), "base", col+".json"))
	if err == nil {
		for _, d := range arr {
			out[fmt.Sprint(d["id"])] = d
		}
	}
	return out
}

func gravarBase(col string, m map[string]Doc) error {
	_ = os.MkdirAll(filepath.Join(syncDir(), "base"), permDir)
	arr := make([]Doc, 0, len(m))
	for _, k := range chavesOrdenadas(m) {
		arr = append(arr, m[k])
	}
	b, _ := json.Marshal(arr)
	return writeAtomic(filepath.Join(syncDir(), "base", col+".json"), b)
}

func serializar(m map[string]Doc) []byte {
	arr := make([]Doc, 0, len(m))
	for _, k := range chavesOrdenadas(m) {
		arr = append(arr, m[k])
	}
	b, _ := json.Marshal(arr)
	return b
}

type conflito struct {
	ID        string `json:"id"`
	Colecao   string `json:"colecao"`
	Registo   string `json:"registo"`
	Data      string `json:"data"`
	Escolhida string `json:"escolhida"`
	Motivo    string `json:"motivo"`
	Local     Doc    `json:"local"`
	Remota    Doc    `json:"remota"`
}

// fundir aplica a fusão a três vias. Devolve o resultado e os conflitos (a versão mais recente fica
// em vigor; a outra é guardada para revisão).
func fundir(col string, base, local, remoto map[string]Doc) (map[string]Doc, []conflito) {
	res := map[string]Doc{}
	var cf []conflito
	ids := map[string]bool{}
	for k := range base {
		ids[k] = true
	}
	for k := range local {
		ids[k] = true
	}
	for k := range remoto {
		ids[k] = true
	}
	quando := func(d Doc) string {
		if d == nil {
			return ""
		}
		if v, ok := d["actualizadoEm"].(string); ok && v != "" {
			return v
		}
		v, _ := d["criadoEm"].(string)
		return v
	}
	for id := range ids {
		b, l, r := base[id], local[id], remoto[id]
		cb, cl, cr := "", "", ""
		if b != nil {
			cb = canon(b)
		}
		if l != nil {
			cl = canon(l)
		}
		if r != nil {
			cr = canon(r)
		}
		switch {
		case cl == cr:
			if l != nil {
				res[id] = l
			}
		case cl == cb: // só mudou na nuvem (alterado ou eliminado)
			if r != nil {
				res[id] = r
			}
		case cr == cb: // só mudou localmente
			if l != nil {
				res[id] = l
			}
		default: // mudou dos dois lados
			escolha, outra, qual := l, r, "local"
			if l == nil || (r != nil && quando(r) > quando(l)) {
				escolha, outra, qual = r, l, "nuvem"
			}
			if escolha == nil { // eliminado de um lado e alterado do outro: manter a versão alterada
				escolha, outra = outra, escolha
				if qual == "local" {
					qual = "nuvem"
				} else {
					qual = "local"
				}
			}
			res[id] = escolha
			if col != "utilizadores" || (l != nil && r != nil) {
				motivo := "alterado nos dois computadores"
				if l == nil || r == nil {
					motivo = "eliminado num computador e alterado noutro"
				}
				cf = append(cf, conflito{ID: newID("CF"), Colecao: col, Registo: id, Data: nowISO(), Escolhida: qual, Motivo: motivo, Local: l, Remota: r})
			}
		}
	}
	return res, cf
}

func registarConflitos(cf []conflito) {
	if len(cf) == 0 {
		return
	}
	f, err := os.OpenFile(filepath.Join(dataDir, "conflitos.jsonl"), os.O_CREATE|os.O_APPEND|os.O_WRONLY, permFile)
	if err != nil {
		return
	}
	defer f.Close()
	for _, c := range cf {
		b, _ := json.Marshal(c)
		f.Write(append(b, '\n'))
	}
}

// ---------------------------------------------------------------- ciclo de sincronização

func nomeObjecto() string { return aleatorio(16) }

// sincronizar executa um ciclo completo. Devolve um resumo.
func sincronizar(motivo string) (map[string]any, error) {
	if exp, v := actualizacaoObrigatoriaExpirada(); exp {
		return nil, fmt.Errorf("é obrigatório instalar a versão %s antes de voltar a sincronizar (Ajuda › Actualizações)", v)
	}
	if !syncMu.TryLock() {
		return nil, errors.New("já está a decorrer uma sincronização")
	}
	defer syncMu.Unlock()
	c := lerCfgSync()
	est := lerEstadoSync()
	est.UltimaTentat = nowISO()
	resumo := map[string]any{"enviados": 0, "recebidos": 0, "colecoes": 0, "conflitos": 0, "motivo": motivo}
	syncEstMu.Lock()
	syncAndamen = map[string]any{"activa": true, "inicio": nowISO(), "fase": "a ligar"}
	syncEstMu.Unlock()
	defer progresso("activa", false)
	falhar := func(err error) (map[string]any, error) {
		est.UltimoErro = err.Error()
		gravarEstadoSync(est)
		logger.Println("sincronização:", err)
		return resumo, err
	}
	if !c.Activo || c.URL == "" || c.Segredo == "" || c.Pasta == "" {
		return falhar(errors.New("a sincronização não está configurada (ID de implementação, ID da pasta e segredo)"))
	}
	chave, err := chaveCopias()
	if err != nil {
		return falhar(err)
	}
	// 2.7 – a instituição mudou de conta? (aviso cifrado deixado pelo Administrador máximo na conta antiga)
	if !strings.Contains(motivo, "conta nova") && !strings.Contains(motivo, "mudar de conta") {
		if nc, ok := verificarMigracao(c); ok {
			c = nc
			est = lerEstadoSync()
			est.UltimaTentat = nowISO()
			resumo["mudouDeConta"] = true
		}
	}
	for tentativa := 0; tentativa < 3; tentativa++ {
		progresso("fase", "a ler o estado remoto")
		progresso("pct", 4)
		man, rev, err := obterManifesto(c, chave)
		if err != nil {
			return falhar(err)
		}
		mudou := false
		// 2.9 – quanto há para receber (para a estimativa de megabytes e de tempo)
		adiar := documentosAdiados() && !strings.Contains(motivo, "receber documentos")
		{
			var tDados, tDocs int64
			nDocs := 0
			store.mu.RLock()
			for _, col := range colecoesSync {
				if ent, ok := man.Entradas["dados/"+col+".json"]; ok && !ent.Apagado && ent.Sha != sha256hex(serializar(store.cols[col])) {
					tDados += ent.Tam
				}
			}
			store.mu.RUnlock()
			for k, e := range man.Entradas {
				if e.Apagado || strings.HasPrefix(k, "dados/") || k == "configuracao.json" || strings.HasPrefix(k, "auditoria/") || est.Base[k] == e.Sha {
					continue
				}
				if p, ok := caminhoLocal(k); ok {
					if st, err := os.Stat(p); err == nil && st.Size() == e.Tam {
						continue
					}
				}
				tDocs += e.Tam
				nDocs++
			}
			progresso("aReceberDados", tDados)
			progresso("aReceberDocs", tDocs)
			progresso("docsAReceber", nDocs)
			progresso("docsAdiados", adiar)
			progresso("recebido", int64(0))
			progresso("essencial", false)
		}
		var recebido int64
		// 1) colecções (fusão registo a registo)
		for ic, col := range colecoesSync {
			progresso("fase", "dados: "+nomeColecao(col))
			progresso("pct", 6+40*ic/len(colecoesSync))
			logico := "dados/" + col + ".json"
			ent, existeRemoto := man.Entradas[logico]
			base := carregarBase(col)
			store.mu.RLock()
			localSha := sha256hex(serializar(store.cols[col]))
			store.mu.RUnlock()
			baseSha := sha256hex(serializar(base))
			if existeRemoto && ent.Sha == localSha {
				if baseSha != localSha {
					store.mu.RLock()
					_ = gravarBase(col, store.cols[col])
					store.mu.RUnlock()
				}
				continue
			}
			remoto := map[string]Doc{}
			if existeRemoto && !ent.Apagado && ent.Sha != baseSha {
				b, err := obterObjecto(c, chave, ent.Obj, ent.Partes)
				if err != nil {
					return falhar(err)
				}
				var arr []Doc
				if err := json.Unmarshal(b, &arr); err != nil {
					return falhar(fmt.Errorf("dados remotos inválidos em %s", col))
				}
				for _, d := range arr {
					remoto[fmt.Sprint(d["id"])] = d
				}
				recebido += ent.Tam
				progresso("recebido", recebido)
				resumo["recebidos"] = resumo["recebidos"].(int) + 1
			} else {
				remoto = base // nuvem sem alterações desde a última sincronização (ou ainda sem esta colecção)
			}
			if !existeRemoto && len(base) == 0 && localSha == sha256hex(serializar(map[string]Doc{})) {
				continue
			}
			store.mu.Lock()
			local := store.cols[col]
			fundido, cf := fundir(col, base, local, remoto)
			if col == "utilizadores" {
				cf = append(cf, deduplicarUtilizadores(fundido, remoto)...)
			}
			if serializarDocs(fundido) != serializarDocs(local) {
				store.cols[col] = fundido
				if err := store.persist(col); err != nil {
					store.cols[col] = local
					store.mu.Unlock()
					return falhar(err)
				}
			}
			claro := serializar(fundido)
			store.mu.Unlock()
			registarConflitos(cf)
			resumo["conflitos"] = resumo["conflitos"].(int) + len(cf)
			novoSha := sha256hex(claro)
			if !existeRemoto || ent.Sha != novoSha {
				progresso("fase", "a enviar dados: "+nomeColecao(col))
				obj := ent.Obj
				if obj == "" {
					obj = nomeObjecto()
				}
				partes, err := guardarObjecto(c, chave, obj, claro)
				if err != nil {
					return falhar(err)
				}
				man.Entradas[logico] = entradaManifesto{Sha: novoSha, Obj: obj, Partes: partes, Tam: int64(len(claro)), Mod: nowISO(), Disp: est.Dispositivo}
				mudou = true
				resumo["enviados"] = resumo["enviados"].(int) + 1
			}
			_ = gravarBase(col, fundido)
			resumo["colecoes"] = resumo["colecoes"].(int) + 1
		}
		// 2) configuração geral (sem os dados de ligação, que são de cada computador)
		progresso("fase", "configuração")
		progresso("pct", 47)
		if err := syncConfig(c, chave, man, est, resumo, &mudou); err != nil {
			return falhar(err)
		}
		progresso("essencial", true) // contas, funcionários e configuração já chegaram: o programa pode abrir
		// 3) ficheiros
		cache := map[string]cacheSha{}
		if b, err := os.ReadFile(filepath.Join(syncDir(), "cache-sha.json")); err == nil {
			_ = json.Unmarshal(b, &cache)
		}
		locais := ficheirosLocais()
		caminhos := map[string]bool{}
		for k := range locais {
			caminhos[k] = true
		}
		for k, e := range man.Entradas {
			if !strings.HasPrefix(k, "dados/") && k != "configuracao.json" && !strings.HasPrefix(k, "auditoria/") && !e.Apagado {
				caminhos[k] = true
			} else if e.Apagado && est.Base[k] != "" {
				caminhos[k] = true
			}
		}
		for k := range est.Base {
			if !strings.HasPrefix(k, "dados/") && k != "configuracao.json" {
				caminhos[k] = true
			}
		}
		lista := make([]string, 0, len(caminhos))
		for k := range caminhos {
			lista = append(lista, k)
		}
		sort.Strings(lista)
		for i, k := range lista {
			progresso("fase", fmt.Sprintf("ficheiros (%d de %d)", i+1, len(lista)))
			progresso("pct", 50+45*(i+1)/max(1, len(lista)))
			p, ok := caminhoLocal(k)
			if !ok {
				continue
			}
			ls := ""
			var tam int64
			if _, existe := locais[k]; existe {
				if s, n, err := shaComCache(cache, k, p); err == nil {
					ls, tam = s, n
				}
			}
			bs := est.Base[k]
			ent, temR := man.Entradas[k]
			rs := ""
			if temR && !ent.Apagado {
				rs = ent.Sha
			}
			switch {
			case ls == rs:
				if ls == "" {
					delete(est.Base, k)
				} else {
					est.Base[k] = ls
				}
			case ls == bs && rs != "": // novo ou alterado na nuvem → receber
				if adiar {
					continue // «receber os documentos mais tarde» (poupar dados móveis)
				}
				b, err := obterObjecto(c, chave, ent.Obj, ent.Partes)
				if err != nil {
					return falhar(err)
				}
				if sha256hex(b) != ent.Sha {
					return falhar(fmt.Errorf("ficheiro %s chegou incompleto", k))
				}
				_ = os.MkdirAll(filepath.Dir(p), permDir)
				if err := writeAtomic(p, b); err != nil {
					return falhar(err)
				}
				est.Base[k] = rs
				recebido += ent.Tam
				progresso("recebido", recebido)
				resumo["recebidos"] = resumo["recebidos"].(int) + 1
			case ls == bs && rs == "" && temR && ent.Apagado: // eliminado noutro computador
				_ = os.Remove(p)
				delete(est.Base, k)
			case ls != "" && (rs == bs || rs == ""): // novo ou alterado localmente → enviar
				b, err := os.ReadFile(p)
				if err != nil {
					continue
				}
				obj := ent.Obj
				if obj == "" {
					obj = nomeObjecto()
				}
				partes, err := guardarObjecto(c, chave, obj, b)
				if err != nil {
					return falhar(err)
				}
				man.Entradas[k] = entradaManifesto{Sha: ls, Obj: obj, Partes: partes, Tam: tam, Mod: nowISO(), Disp: est.Dispositivo}
				est.Base[k] = ls
				mudou = true
				resumo["enviados"] = resumo["enviados"].(int) + 1
			case ls == "" && bs != "" && rs == bs: // eliminado localmente → marcar na nuvem
				e := man.Entradas[k]
				e.Apagado, e.Mod, e.Disp = true, nowISO(), est.Dispositivo
				man.Entradas[k] = e
				delete(est.Base, k)
				mudou = true
			default: // alterado dos dois lados: fica a versão da nuvem; a local é guardada ao lado
				if ls != "" {
					ext := filepath.Ext(p)
					_ = os.Rename(p, strings.TrimSuffix(p, ext)+" (conflito "+time.Now().Format("2006-01-02 1504")+")"+ext)
				}
				b, err := obterObjecto(c, chave, ent.Obj, ent.Partes)
				if err != nil {
					return falhar(err)
				}
				_ = os.MkdirAll(filepath.Dir(p), permDir)
				_ = writeAtomic(p, b)
				est.Base[k] = rs
				resumo["conflitos"] = resumo["conflitos"].(int) + 1
			}
		}
		cb, _ := json.Marshal(cache)
		_ = writeAtomic(filepath.Join(syncDir(), "cache-sha.json"), cb)
		// 4) registo de actividades deste computador (só envio)
		if b, err := os.ReadFile(filepath.Join(dataDir, "auditoria.jsonl")); err == nil {
			k := "auditoria/" + est.Dispositivo + ".jsonl"
			s := sha256hex(b)
			if man.Entradas[k].Sha != s {
				obj := man.Entradas[k].Obj
				if obj == "" {
					obj = nomeObjecto()
				}
				if partes, err := guardarObjecto(c, chave, obj, b); err == nil {
					man.Entradas[k] = entradaManifesto{Sha: s, Obj: obj, Partes: partes, Tam: int64(len(b)), Mod: nowISO(), Disp: est.Dispositivo}
					mudou = true
				}
			}
		}
		if mudou || rev == 0 {
			progresso("fase", "a confirmar")
			progresso("pct", 97)
			man.Esquema, man.Sistema = 1, appName
			nr, err := guardarManifesto(c, chave, man, rev)
			if err != nil {
				if strings.Contains(err.Error(), "revisão") && tentativa < 2 {
					continue // outro computador sincronizou entretanto: repetir
				}
				return falhar(err)
			}
			rev = nr
		}
		est.Revisao = rev
		est.UltimaSync = nowISO()
		est.UltimoErro = ""
		gravarEstadoSync(est)
		resumo["revisao"] = rev
		if err := sincronizarEnvelopes(c); err != nil {
			log.Printf("envelopes: %v", err)
		}
		if err := sincronizarAcessoWeb(c); err != nil {
			log.Printf("acesso web: %v", err)
		}
		resumo["fim"] = nowISO()
		progresso("ultimo", resumo)
		logger.Printf("sincronização (%s): %v enviados, %v recebidos, %v conflitos", motivo, resumo["enviados"], resumo["recebidos"], resumo["conflitos"])
		return resumo, nil
	}
	return falhar(errors.New("a nuvem foi alterada por outro computador durante a sincronização; tente novamente"))
}

func serializarDocs(m map[string]Doc) string { return string(serializar(m)) }

// syncConfig sincroniza a configuração geral (instituição, parâmetros, tabela salarial…), excluindo a
// ligação à nuvem, que é própria de cada computador. Em caso de alteração dos dois lados vence a local.
func syncConfig(c cfgSync, chave []byte, man *manifesto, est *estadoSync, resumo map[string]any, mudou *bool) error {
	const k = "configuracao.json"
	store.mu.RLock()
	cfg := copiaDoc(store.cfg)
	store.mu.RUnlock()
	delete(cfg, "integracao")
	claro, _ := json.Marshal(cfg)
	ls := sha256hex(claro)
	bs := est.Base[k]
	ent, temR := man.Entradas[k]
	switch {
	case temR && ent.Sha == ls:
		est.Base[k] = ls
	case temR && ls == bs: // alterada só na nuvem
		b, err := obterObjecto(c, chave, ent.Obj, ent.Partes)
		if err != nil {
			return err
		}
		var rem Doc
		if json.Unmarshal(b, &rem) == nil {
			store.mu.Lock()
			integ := store.cfg["integracao"]
			rem["integracao"] = integ
			store.cfg = rem
			_ = store.persistCfg()
			store.mu.Unlock()
			est.Base[k] = ent.Sha
			resumo["recebidos"] = resumo["recebidos"].(int) + 1
		}
	default:
		obj := ent.Obj
		if obj == "" {
			obj = nomeObjecto()
		}
		partes, err := guardarObjecto(c, chave, obj, claro)
		if err != nil {
			return err
		}
		man.Entradas[k] = entradaManifesto{Sha: ls, Obj: obj, Partes: partes, Tam: int64(len(claro)), Mod: nowISO(), Disp: est.Dispositivo}
		est.Base[k] = ls
		*mudou = true
		resumo["enviados"] = resumo["enviados"].(int) + 1
	}
	return nil
}

// pendentesLocais conta o que mudou localmente desde a última sincronização (sem rede).
func pendentesLocais() int { return len(pendentesDetalhe()) }

// pendentesDetalhe – 2.7: diz o que está por enviar (o «2 por enviar» passa a explicar-se). Um ficheiro só conta
// se o conteúdo mudou mesmo (a data de modificação sozinha já não conta).
func pendentesDetalhe() []string {
	est := lerEstadoSync()
	var out []string
	for _, col := range colecoesSync {
		base := carregarBase(col)
		store.mu.RLock()
		l := sha256hex(serializar(store.cols[col]))
		store.mu.RUnlock()
		if l != sha256hex(serializar(base)) && (len(base) > 0 || l != sha256hex(serializar(map[string]Doc{}))) {
			out = append(out, "dados: "+col)
		}
	}
	cache := map[string]cacheSha{}
	if b, err := os.ReadFile(filepath.Join(syncDir(), "cache-sha.json")); err == nil {
		_ = json.Unmarshal(b, &cache)
	}
	for k, p := range ficheirosLocais() {
		st, err := os.Stat(p)
		if err != nil {
			continue
		}
		c, ok := cache[k]
		if ok && c.Tam == st.Size() && c.Mod == st.ModTime().UnixNano() && est.Base[k] == c.Sha {
			continue
		}
		if est.Base[k] != "" && st.Size() < 30<<20 {
			if b, err := os.ReadFile(p); err == nil && sha256hex(b) == est.Base[k] {
				continue
			}
		}
		out = append(out, "ficheiro: "+k)
	}
	sort.Strings(out)
	return out
}

var syncPedido atomic.Bool

// modoSync: «automatico» (por omissão) ou «perguntar» (o programa pergunta antes de sincronizar).
func modoSync() string {
	store.mu.RLock()
	defer store.mu.RUnlock()
	if m, ok := store.cfg["integracao"].(map[string]any); ok {
		if v, _ := m["modoSync"].(string); v == "perguntar" {
			return v
		}
	}
	return "automatico"
}

func ultimaSyncHora() time.Time {
	t, _ := time.ParseInLocation("2006-01-02T15:04:05", lerEstadoSync().UltimaSync, time.Local)
	return t
}

// 2.5 – sincronização automática quando é preciso: pouco depois de cada alteração (2 minutos sem
// novas alterações), logo que a Internet volta depois de uma falha, e de 15 em 15 minutos.
var ultimaAlteracaoLocal atomic.Int64

func marcarAlteracaoLocal() { ultimaAlteracaoLocal.Store(time.Now().Unix()) }

func internetDisponivel() bool {
	c, err := net.DialTimeout("tcp", "script.google.com:443", 4*time.Second)
	if err != nil {
		return false
	}
	c.Close()
	return true
}

func cicloSincronizacao() {
	time.Sleep(45 * time.Second)
	var ultimaVez time.Time
	falhouSemRede := false
	for {
		c := lerCfgSync()
		if c.Activo && c.Auto && c.Pasta != "" {
			agora := time.Now()
			alt := time.Unix(ultimaAlteracaoLocal.Load(), 0)
			porAlteracao := ultimaAlteracaoLocal.Load() > 0 && alt.After(ultimaVez) && agora.Sub(alt) >= 2*time.Minute && pendentesLocais() > 0
			porTempo := agora.Sub(ultimaVez) >= 15*time.Minute
			voltouRede := falhouSemRede && internetDisponivel()
			if porAlteracao || porTempo || voltouRede {
				if modoSync() == "perguntar" {
					if pendentesLocais() > 0 || time.Since(ultimaSyncHora()) > 6*time.Hour {
						syncPedido.Store(true)
					}
					ultimaVez = agora
				} else {
					motivo := "automática"
					if porAlteracao {
						motivo = "automática (alterações)"
					} else if voltouRede {
						motivo = "automática (Internet de volta)"
					}
					_, err := sincronizar(motivo)
					falhouSemRede = err != nil && strings.Contains(err.Error(), "Internet")
					ultimaVez = agora
				}
			}
		}
		time.Sleep(time.Minute)
	}
}

// ---------------------------------------------------------------- API

func hSyncEstado(w http.ResponseWriter, r *http.Request, s *Session) {
	est := lerEstadoSync()
	c := lerCfgSync()
	syncEstMu.Lock()
	and := map[string]any{}
	for k, v := range syncAndamen {
		and[k] = v
	}
	syncEstMu.Unlock()
	nConf := 0
	if b, err := os.ReadFile(filepath.Join(dataDir, "conflitos.jsonl")); err == nil {
		nConf = bytes.Count(b, []byte("\n"))
	}
	pend := pendentesDetalhe()
	jsonOut(w, 200, map[string]any{"documentosAdiados": documentosAdiados(), "configurada": c.Activo && c.URL != "" && c.Pasta != "", "automatica": c.Auto, "ultimaSync": est.UltimaSync, "ultimaTentativa": est.UltimaTentat,
		"ultimoErro": limparMensagem(est.UltimoErro), "revisao": est.Revisao, "dispositivo": est.NomeDisp, "pendentes": len(pend), "pendentesLista": pend, "conflitos": nConf, "andamento": and, "bytes": bytesNuvem.Load(),
		"modo": modoSync(), "pedido": syncPedido.Load()})
}

func hSyncAgora(w http.ResponseWriter, r *http.Request, s *Session) {
	syncPedido.Store(false)
	if r.URL.Query().Get("adiar") == "1" {
		jsonOut(w, 200, map[string]any{"ok": true})
		return
	}
	if s.Perfil == "Consulta" {
		errOut(w, 403, "Sem permissão")
		return
	}
	go func() { _, _ = sincronizar("manual (" + s.User + ")") }()
	audit(s.User, "sincronizar", "sistema", "", "Sincronização pedida manualmente", nil)
	jsonOut(w, 202, map[string]any{"ok": true})
}

func hSyncConflitos(w http.ResponseWriter, r *http.Request, s *Session) {
	var out []map[string]any
	if b, err := os.ReadFile(filepath.Join(dataDir, "conflitos.jsonl")); err == nil {
		for _, l := range bytes.Split(b, []byte("\n")) {
			var m map[string]any
			if json.Unmarshal(l, &m) == nil {
				if m["colecao"] == "utilizadores" {
					for _, k := range []string{"local", "remota"} {
						if d, ok := m[k].(map[string]any); ok {
							m[k] = redigir("utilizadores", Doc(d), "")
						}
					}
				}
				out = append(out, m)
			}
		}
	}
	if r.Method == http.MethodDelete {
		_ = os.Remove(filepath.Join(dataDir, "conflitos.jsonl"))
		audit(s.User, "limpar conflitos", "sistema", "", "Lista de conflitos de sincronização revista e limpa", nil)
		jsonOut(w, 200, map[string]any{"ok": true})
		return
	}
	jsonOut(w, 200, out)
}

// hSyncChave importa a chave de recuperação (necessária para abrir os dados da nuvem noutro computador).
func hSyncChave(w http.ResponseWriter, r *http.Request, s *Session) {
	var b []byte
	if strings.HasPrefix(r.Header.Get("Content-Type"), "application/json") {
		var req struct {
			Texto string `json:"texto"`
		}
		if json.NewDecoder(io.LimitReader(r.Body, 8192)).Decode(&req) != nil {
			errOut(w, 400, "Pedido inválido")
			return
		}
		b = []byte(req.Texto)
	} else {
		if err := r.ParseMultipartForm(1 << 20); err != nil {
			errOut(w, 400, "Pedido inválido")
			return
		}
		f, _, err := r.FormFile("chave")
		if err != nil {
			errOut(w, 400, "Escolha o ficheiro da chave")
			return
		}
		b, _ = io.ReadAll(io.LimitReader(f, 4096))
		f.Close()
	}
	k, err := lerChaveFicheiro(b)
	if err != nil {
		errOut(w, 400, err.Error())
		return
	}
	actual, _ := chaveCopias()
	if bytes.Equal(actual, k) {
		jsonOut(w, 200, map[string]any{"ok": true, "igual": true})
		return
	}
	dir := filepath.Join(dataDir, ".chave")
	_ = os.MkdirAll(dir, permDir)
	if actual != nil {
		_ = os.WriteFile(filepath.Join(dir, "copias-anterior-"+time.Now().Format("20060102-150405")+".key"), actual, permFile)
	}
	if err := os.WriteFile(filepath.Join(dir, "copias.key"), k, permFile); err != nil {
		errOut(w, 500, err.Error())
		return
	}
	// a base da sincronização deixa de ser válida: a próxima sincronização volta a comparar tudo
	_ = os.RemoveAll(syncDir())
	audit(s.User, "importar chave", "sistema", "", "Chave de recuperação importada", nil)
	jsonOut(w, 200, map[string]any{"ok": true})
}

// deduplicarUtilizadores: o mesmo nome de utilizador pode existir em dois registos (por exemplo, a conta
// «admin» criada na configuração inicial de cada computador). Se for a mesma pessoa (mesmo nome completo),
// fica a conta que já estava na nuvem. Se forem pessoas diferentes, as DUAS contas ficam: a deste computador
// recebe um nome de utilizador novo (ex.: admin-2), para que ninguém entre com o nome e a fotografia de outra
// pessoa. A alteração fica no registo de conflitos e no registo de actividades.
func deduplicarUtilizadores(m map[string]Doc, remoto map[string]Doc) []conflito {
	var cf []conflito
	porLogin := map[string]string{}
	usados := map[string]bool{}
	for _, d := range m {
		usados[strings.ToLower(fmt.Sprint(d["utilizador"]))] = true
	}
	mesmaPessoa := func(a, b Doc) bool {
		na, nb := chaveNome(fmt.Sprint(a["nome"])), chaveNome(fmt.Sprint(b["nome"]))
		return na == nb || na == "" || nb == ""
	}
	for _, id := range chavesOrdenadas(m) {
		l := strings.ToLower(fmt.Sprint(m[id]["utilizador"]))
		outro, ok := porLogin[l]
		if !ok {
			porLogin[l] = id
			continue
		}
		manter, tirar := outro, id
		if _, r := remoto[id]; r {
			if _, r2 := remoto[outro]; !r2 {
				manter, tirar = id, outro
			}
		}
		if mesmaPessoa(m[manter], m[tirar]) {
			delete(m, tirar)
			porLogin[l] = manter
			continue
		}
		novo := ""
		for n := 2; ; n++ {
			novo = fmt.Sprintf("%s-%d", l, n)
			if !usados[novo] {
				break
			}
		}
		usados[novo] = true
		d := m[tirar]
		d["utilizador"] = novo
		d["actualizadoEm"] = nowISO()
		d["loginAlterado"] = l
		cf = append(cf, conflito{ID: newID("CF"), Colecao: "utilizadores", Registo: tirar, Data: nowISO(), Escolhida: "ambas",
			Motivo: fmt.Sprintf("O utilizador «%s» existia em dois computadores para pessoas diferentes (%s e %s). A conta de %s passou a entrar como «%s».", l, m[manter]["nome"], d["nome"], d["nome"], novo),
			Local:  redigir("utilizadores", d, ""), Remota: redigir("utilizadores", m[manter], "")})
		audit("sistema", "renomear utilizador", "utilizadores", tirar, fmt.Sprintf("Utilizador «%s» de %v passou a «%s» (nome repetido noutro computador)", l, d["nome"], novo), nil)
		porLogin[l] = manter
		porLogin[novo] = tirar
	}
	return cf
}

func chaveNome(s string) string {
	s = strings.ToLower(strings.TrimSpace(s))
	r := strings.NewReplacer("á", "a", "à", "a", "â", "a", "ã", "a", "é", "e", "ê", "e", "í", "i", "ó", "o", "ô", "o", "õ", "o", "ú", "u", "ç", "c")
	return strings.Join(strings.Fields(r.Replace(s)), " ")
}

// hSyncInicial: num computador novo (sem contas), liga à nuvem e transfere tudo antes de entrar.
func hSyncInicial(w http.ResponseWriter, r *http.Request) {
	if o := origem(r); o != "127.0.0.1" && o != "::1" {
		errOut(w, 403, "Só é possível no computador onde o programa está instalado.")
		return
	}
	store.mu.RLock()
	n := len(store.cols["utilizadores"])
	store.mu.RUnlock()
	if n > 0 {
		errOut(w, 409, "Este computador já tem contas. Use Configuração › Sincronização.")
		return
	}
	if err := r.ParseMultipartForm(1 << 20); err != nil {
		errOut(w, 400, "Pedido inválido")
		return
	}
	impl, pasta, seg := r.FormValue("implId"), r.FormValue("pastaId"), r.FormValue("segredo")
	if urlDoScript(impl) == "" || strings.TrimSpace(pasta) == "" || len(seg) < 8 {
		errOut(w, 400, "Indique o ID de implementação, o ID da pasta e o segredo (mín. 8 caracteres).")
		return
	}
	kb := []byte(r.FormValue("chaveTexto"))
	if len(strings.TrimSpace(string(kb))) == 0 {
		f, _, err := r.FormFile("chave")
		if err != nil {
			errOut(w, 400, "Indique a chave de recuperação (escolha o ficheiro .key ou cole o seu conteúdo).")
			return
		}
		kb, _ = io.ReadAll(io.LimitReader(f, 4096))
		f.Close()
	}
	k, err := lerChaveFicheiro(kb)
	if err != nil {
		errOut(w, 400, err.Error())
		return
	}
	dir := filepath.Join(dataDir, ".chave")
	_ = os.MkdirAll(dir, permDir)
	if err := os.WriteFile(filepath.Join(dir, "copias.key"), k, permFile); err != nil {
		errOut(w, 500, err.Error())
		return
	}
	_ = os.RemoveAll(syncDir())
	store.mu.Lock()
	store.cfg["integracao"] = map[string]any{"implId": strings.TrimSpace(impl), "pastaId": strings.TrimSpace(pasta), "token": seg, "activo": true, "sincronizar": true}
	_ = store.persistCfg()
	store.mu.Unlock()
	res, err := sincronizar("recuperação inicial")
	if err != nil {
		errOut(w, 502, "Não foi possível transferir os dados: "+err.Error())
		return
	}
	store.mu.RLock()
	nu, nf := len(store.cols["utilizadores"]), len(store.cols["funcionarios"])
	store.mu.RUnlock()
	audit("sistema", "recuperar da nuvem", "sistema", "", fmt.Sprintf("Recuperação inicial: %d utilizadores, %d funcionários", nu, nf), nil)
	jsonOut(w, 200, map[string]any{"ok": true, "utilizadores": nu, "funcionarios": nf, "resumo": res})
}

func nomeColecao(c string) string {
	m := map[string]string{"utilizadores": "contas", "funcionarios": "funcionários", "unidades": "escolas e sectores", "movimentos": "movimentos", "documentos": "documentos", "anexos": "anexos", "avaliacoes": "avaliações", "formacoes": "formações", "relatorios": "relatórios", "mensagens": "mensagens", "ausencias": "ausências"}
	if v, ok := m[c]; ok {
		return v
	}
	return c
}

// 2.9 – «receber os documentos mais tarde»: os dados chegam sempre; os documentos (fotos, digitalizações,
// anexos) ficam na nuvem até a pessoa pedir (Sincronização › Receber os Documentos Agora)
func documentosAdiados() bool {
	_, err := os.Stat(filepath.Join(syncDir(), "adiar-documentos"))
	return err == nil
}

func adiarDocumentos(sim bool) {
	p := filepath.Join(syncDir(), "adiar-documentos")
	if sim {
		_ = os.MkdirAll(syncDir(), permDir)
		_ = os.WriteFile(p, []byte(nowISO()), permFile)
	} else {
		_ = os.Remove(p)
	}
}

// POST /api/sync/documentos {adiar:bool} – adiar ou receber agora os documentos
func hSyncDocumentos(w http.ResponseWriter, r *http.Request, s *Session) {
	var q struct{ Adiar bool }
	_ = readJSON(r, &q, 1024)
	adiarDocumentos(q.Adiar)
	if !q.Adiar {
		go func() { _, _ = sincronizar("receber documentos") }()
	}
	jsonOut(w, 200, map[string]any{"ok": true, "adiados": q.Adiar})
}
