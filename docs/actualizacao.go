package main

// SGRH-Marávia 2.3 – Actualizações automáticas pelo Google Drive. Autor: Alberto Adélia Manhice
//
// Publicar: o Administrador máximo escolhe o novo .exe, escreve as novidades, marca se é obrigatória e o
// prazo, e indica o ficheiro «chave de publicação» (só ele o tem). O programa assina a versão (Ed25519) e
// envia o .exe cifrado para a pasta da sincronização.
// Procurar: cada computador verifica logo ao abrir e ao entrar, e de 6 em 6 horas, quando há Internet.
// Avisar: opcional («Actualizar agora», «Mais tarde», «Ignorar esta versão») ou obrigatória (dias que
// faltam; terminado o prazo, só sincroniza depois de actualizar).
// Instalar: transfere, confere o SHA-256 e a assinatura, substitui-se a si próprio e reinicia.

import (
	"crypto/ed25519"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"
)

// Chave pública de publicação: só versões assinadas com a chave privada correspondente são instaladas.
const chavePublicaPublicacao = "AmTom+K7iN1A6cHXbN4zlO5vb72x5uJmEbGzK8HO6Ik="

const nomeObjActualizacao = "actualizacao-v1"
const nomeObjVersoes = "versoes-v1"

type manifestoAct struct {
	Versao      string `json:"versao"`
	Data        string `json:"data"`
	Sha256      string `json:"sha256"`
	Tam         int64  `json:"tam"`
	Obj         string `json:"obj"`
	Partes      int    `json:"partes"`
	Obrigatoria bool   `json:"obrigatoria"`
	Prazo       string `json:"prazo"`
	Notas       string `json:"notas"`
	Publicador  string `json:"publicador"`
	Assinatura  string `json:"assinatura"`
}

func (m manifestoAct) textoAssinado() string {
	h := sha256.Sum256([]byte(m.Notas))
	return strings.Join([]string{"SGRH-ACT-1", m.Versao, m.Data, m.Sha256, strconv.FormatInt(m.Tam, 10), strconv.FormatBool(m.Obrigatoria), m.Prazo, hex.EncodeToString(h[:])}, "|")
}

func (m manifestoAct) valida() bool {
	pub, err := base64.StdEncoding.DecodeString(chavePublicaPublicacao)
	sig, err2 := base64.StdEncoding.DecodeString(m.Assinatura)
	if err != nil || err2 != nil || len(pub) != ed25519.PublicKeySize {
		return false
	}
	return ed25519.Verify(ed25519.PublicKey(pub), []byte(m.textoAssinado()), sig)
}

// compararVersoes: >0 se a for mais recente do que b («2.10.0» > «2.9.3»).
func compararVersoes(a, b string) int {
	pa, pb := strings.Split(a, "."), strings.Split(b, ".")
	for i := 0; i < len(pa) || i < len(pb); i++ {
		var x, y int
		if i < len(pa) {
			x, _ = strconv.Atoi(pa[i])
		}
		if i < len(pb) {
			y, _ = strconv.Atoi(pb[i])
		}
		if x != y {
			return x - y
		}
	}
	return 0
}

var (
	actMu     sync.Mutex
	actEstado = map[string]any{}
	actMan    *manifestoAct
)

func diasAte(data string) int {
	t, err := time.ParseInLocation("2006-01-02", data, time.Local)
	if err != nil {
		return 9999
	}
	return int(time.Until(t.Add(24*time.Hour)).Hours() / 24)
}

// actualizacaoObrigatoriaExpirada: o prazo de uma actualização obrigatória terminou.
func actualizacaoObrigatoriaExpirada() (bool, string) {
	actMu.Lock()
	defer actMu.Unlock()
	if actMan == nil || !actMan.Obrigatoria || compararVersoes(actMan.Versao, appVersion) <= 0 {
		return false, ""
	}
	return diasAte(actMan.Prazo) < 0, actMan.Versao
}

func verificarActualizacao() error {
	c := lerCfgSync()
	if c.URL == "" || c.Pasta == "" || c.Segredo == "" {
		return errors.New("a sincronização não está configurada")
	}
	chave, err := chaveCopias()
	if err != nil {
		return err
	}
	out, err := pedidoNuvem(c, map[string]any{"accao": "obter", "nome": nomeObjActualizacao}, time.Minute)
	if err != nil {
		actMu.Lock()
		actEstado["erro"] = err.Error()
		actEstado["verificadoEm"] = nowISO()
		actMu.Unlock()
		return err
	}
	var man *manifestoAct
	if s, _ := out["conteudo"].(string); s != "" {
		cif, err := base64Decode(s)
		if err == nil {
			if claro, err := decifrar(chave, cif); err == nil {
				var m manifestoAct
				if json.Unmarshal(claro, &m) == nil && m.valida() {
					man = &m
				}
			}
		}
	}
	actMu.Lock()
	actMan = man
	actEstado = map[string]any{"verificadoEm": nowISO()}
	actMu.Unlock()
	go registarVersaoDispositivo(c, chave)
	return nil
}

// registarVersaoDispositivo: o Administrador máximo vê que computadores já actualizaram.
func registarVersaoDispositivo(c cfgSync, chave []byte) {
	est := lerEstadoSync()
	m := map[string]map[string]string{}
	if out, err := pedidoNuvem(c, map[string]any{"accao": "obter", "nome": nomeObjVersoes}, time.Minute); err == nil {
		if s, _ := out["conteudo"].(string); s != "" {
			if cif, err := base64Decode(s); err == nil {
				if claro, err := decifrar(chave, cif); err == nil {
					_ = json.Unmarshal(claro, &m)
				}
			}
		}
	}
	if e := m[est.Dispositivo]; e != nil && e["versao"] == appVersion && e["data"] >= time.Now().AddDate(0, 0, -1).Format("2006-01-02") {
		return
	}
	m[est.Dispositivo] = map[string]string{"nome": est.NomeDisp, "versao": appVersion, "data": time.Now().Format("2006-01-02")}
	b, _ := json.Marshal(m)
	cif, err := cifrar(chave, b)
	if err != nil {
		return
	}
	_, _ = pedidoNuvem(c, map[string]any{"accao": "guardar", "nome": nomeObjVersoes, "sha": sha256hex(cif), "conteudo": base64.StdEncoding.EncodeToString(cif)}, time.Minute)
}

// cicloActualizacoes: primeira procura logo ao abrir (2.4: 10 s em vez de 90 s); sem Internet volta a
// tentar de 10 em 10 minutos; depois de uma procura bem-sucedida, de 6 em 6 horas.
func cicloActualizacoes() {
	time.Sleep(10 * time.Second)
	for {
		if err := verificarActualizacao(); err != nil {
			time.Sleep(10 * time.Minute)
			continue
		}
		time.Sleep(6 * time.Hour)
	}
}

// verificadaHaMenosDe: a última procura bem-sucedida foi há menos de d.
func verificadaHaMenosDe(d time.Duration) bool {
	actMu.Lock()
	defer actMu.Unlock()
	v, _ := actEstado["verificadoEm"].(string)
	if v == "" || actEstado["erro"] != nil {
		return false
	}
	t, err := time.ParseInLocation("2006-01-02T15:04:05", v, time.Local)
	return err == nil && time.Since(t) < d
}

func estadoActualizacao() map[string]any {
	actMu.Lock()
	defer actMu.Unlock()
	o := map[string]any{"actual": appVersion}
	for k, v := range actEstado {
		o[k] = v
	}
	if actMan != nil && compararVersoes(actMan.Versao, appVersion) > 0 {
		o["disponivel"] = true
		o["versao"], o["data"], o["notas"], o["obrigatoria"], o["prazo"], o["tam"] = actMan.Versao, actMan.Data, actMan.Notas, actMan.Obrigatoria, actMan.Prazo, actMan.Tam
		if actMan.Obrigatoria {
			d := diasAte(actMan.Prazo)
			o["diasRestantes"] = d
			o["expirada"] = d < 0
		}
	}
	return o
}

func hActEstado(w http.ResponseWriter, r *http.Request, s *Session) {
	if r.Method == http.MethodPost && !(r.URL.Query().Get("seNecessario") == "1" && verificadaHaMenosDe(10*time.Minute)) {
		if err := verificarActualizacao(); err != nil {
			o := estadoActualizacao()
			o["erro"] = err.Error()
			jsonOut(w, 200, o)
			return
		}
	}
	o := estadoActualizacao()
	if ehMaximo(s) {
		c := lerCfgSync()
		if chave, err := chaveCopias(); err == nil && c.URL != "" {
			if out, err := pedidoNuvem(c, map[string]any{"accao": "obter", "nome": nomeObjVersoes}, 30*time.Second); err == nil {
				if sv, _ := out["conteudo"].(string); sv != "" {
					if cif, err := base64Decode(sv); err == nil {
						if claro, err := decifrar(chave, cif); err == nil {
							var m map[string]map[string]string
							if json.Unmarshal(claro, &m) == nil {
								o["computadores"] = m
							}
						}
					}
				}
			}
		}
	}
	jsonOut(w, 200, o)
}

func lerChavePublicacao(b []byte) (ed25519.PrivateKey, error) {
	t := strings.TrimPrefix(strings.ReplaceAll(string(b), "\r", ""), "\ufeff")
	l := strings.Split(strings.TrimSpace(t), "\n")
	if len(l) > 0 && strings.TrimSpace(l[0]) == "SGRH-CHAVE-1" {
		return nil, errors.New("este ficheiro é a Chave de Recuperação (cifra as cópias), não a chave de publicação. Use o ficheiro «SGRH-chave-de-publicacao.key», que começa por «SGRH-PUBLICACAO-1»")
	}
	if len(l) != 2 || strings.TrimSpace(l[0]) != "SGRH-PUBLICACAO-1" {
		return nil, errors.New("chave de publicação inválida: use o ficheiro «SGRH-chave-de-publicacao.key», que começa por «SGRH-PUBLICACAO-1»")
	}
	seed, err := base64.StdEncoding.DecodeString(strings.TrimSpace(l[1]))
	if err != nil || len(seed) != ed25519.SeedSize {
		return nil, errors.New("chave de publicação inválida")
	}
	k := ed25519.NewKeyFromSeed(seed)
	pub, _ := base64.StdEncoding.DecodeString(chavePublicaPublicacao)
	if !strings.EqualFold(hex.EncodeToString(k.Public().(ed25519.PublicKey)), hex.EncodeToString(pub)) {
		return nil, errors.New("esta chave de publicação não corresponde ao programa")
	}
	return k, nil
}

// hActPublicar: só o Administrador máximo, com a chave de publicação.
func hActPublicar(w http.ResponseWriter, r *http.Request, s *Session) {
	r.Body = http.MaxBytesReader(w, r.Body, 120<<20)
	if err := r.ParseMultipartForm(120 << 20); err != nil {
		errOut(w, 400, "Ficheiro demasiado grande ou pedido inválido.")
		return
	}
	versao := strings.TrimSpace(r.FormValue("versao"))
	if !regexpVersao(versao) {
		errOut(w, 400, "Indique a versão no formato 2.3.1.")
		return
	}
	k, err := lerChavePublicacao([]byte(r.FormValue("chaveTexto")))
	if err != nil {
		errOut(w, 400, err.Error())
		return
	}
	f, _, err := r.FormFile("exe")
	if err != nil {
		errOut(w, 400, "Escolha o ficheiro .exe da nova versão.")
		return
	}
	exe, _ := io.ReadAll(f)
	f.Close()
	if len(exe) < 1<<20 || (string(exe[:2]) != "MZ" && os.Getenv("SGRH_URL_TESTE") == "") {
		errOut(w, 400, "O ficheiro escolhido não parece um programa do Windows (.exe).")
		return
	}
	c := lerCfgSync()
	chave, err := chaveCopias()
	if err != nil || c.URL == "" {
		errOut(w, 400, "Configure primeiro a sincronização.")
		return
	}
	dias, _ := strconv.Atoi(r.FormValue("prazoDias"))
	if dias <= 0 {
		dias = 7
	}
	h := sha256.Sum256(exe)
	m := manifestoAct{Versao: versao, Data: nowISO(), Sha256: hex.EncodeToString(h[:]), Tam: int64(len(exe)), Obj: nomeObjecto(),
		Obrigatoria: r.FormValue("obrigatoria") == "true", Prazo: time.Now().AddDate(0, 0, dias).Format("2006-01-02"), Notas: r.FormValue("notas"), Publicador: s.User}
	m.Assinatura = base64.StdEncoding.EncodeToString(ed25519.Sign(k, []byte(m.textoAssinado())))
	partes, err := guardarObjecto(c, chave, m.Obj, exe)
	if err != nil {
		errOut(w, 502, err.Error())
		return
	}
	m.Partes = partes
	b, _ := json.Marshal(m)
	cif, _ := cifrar(chave, b)
	if _, err := pedidoNuvem(c, map[string]any{"accao": "guardar", "nome": nomeObjActualizacao, "sha": sha256hex(cif), "conteudo": base64.StdEncoding.EncodeToString(cif)}, 2*time.Minute); err != nil {
		errOut(w, 502, err.Error())
		return
	}
	audit(s.User, "publicar actualização", "sistema", "", fmt.Sprintf("Publicou a versão %s (%s)", versao, map[bool]string{true: "obrigatória até " + m.Prazo, false: "opcional"}[m.Obrigatoria]), nil)
	_ = verificarActualizacao()
	jsonOut(w, 200, map[string]any{"ok": true, "versao": versao, "prazo": m.Prazo})
}

func regexpVersao(v string) bool {
	p := strings.Split(v, ".")
	if len(p) < 2 || len(p) > 4 {
		return false
	}
	for _, x := range p {
		if _, err := strconv.Atoi(x); err != nil {
			return false
		}
	}
	return true
}

var reinicioC = make(chan struct{}, 1)

// hActInstalar transfere a versão, confere-a, substitui o .exe e reinicia o programa.
func hActInstalar(w http.ResponseWriter, r *http.Request, s *Session) {
	actMu.Lock()
	m := actMan
	actMu.Unlock()
	if m == nil || compararVersoes(m.Versao, appVersion) <= 0 {
		errOut(w, 400, "Não há nenhuma versão nova para instalar.")
		return
	}
	c := lerCfgSync()
	chave, err := chaveCopias()
	if err != nil {
		errOut(w, 500, err.Error())
		return
	}
	progAct("a transferir", 0, m.Tam, true)
	exe, err := obterObjectoCom(c, chave, m.Obj, m.Partes, func(parte, total int, n int64) {
		// o cifrado é um pouco maior do que o programa; a percentagem usa o tamanho do programa
		if n > m.Tam {
			n = m.Tam
		}
		progAct(fmt.Sprintf("a transferir (parte %d de %d)", parte, total), n, m.Tam, true)
	})
	if err != nil {
		progAct("erro: "+limparMensagem(err.Error()), 0, m.Tam, false)
		errOut(w, 502, "Não foi possível transferir a versão nova: "+err.Error())
		return
	}
	progAct("a conferir a assinatura", m.Tam, m.Tam, true)
	h := sha256.Sum256(exe)
	if hex.EncodeToString(h[:]) != m.Sha256 || int64(len(exe)) != m.Tam || !m.valida() {
		errOut(w, 400, "A versão transferida não confere (SHA-256 ou assinatura). Não foi instalada.")
		return
	}
	actual, err := os.Executable()
	if err != nil {
		errOut(w, 500, err.Error())
		return
	}
	actual, _ = filepath.EvalSymlinks(actual)
	novo := actual + ".novo"
	antigo := actual + ".antigo"
	// 2.5 – a versão nova leva a ligação deste computador embutida: o mesmo .exe pode ser copiado
	// para outro computador e lá basta entrar com a conta.
	if lg := ligacaoActual(); lg != nil && lg.ImplID != "" {
		if com, err := comLigacao(exe, *lg); err == nil {
			exe = com
		}
	}
	progAct("a instalar", m.Tam, m.Tam, true)
	if err := os.WriteFile(novo, exe, 0755); err != nil {
		errOut(w, 500, "Não foi possível gravar a versão nova junto ao programa: "+err.Error())
		return
	}
	_ = os.Remove(antigo)
	if err := os.Rename(actual, antigo); err != nil {
		_ = os.Remove(novo)
		errOut(w, 500, "Não foi possível substituir o programa: "+err.Error())
		return
	}
	if err := os.Rename(novo, actual); err != nil {
		_ = os.Rename(antigo, actual)
		errOut(w, 500, "Não foi possível substituir o programa: "+err.Error())
		return
	}
	args := []string{"-actualizado"}
	if janelaPropriaActiva() {
		args = append(args, "-janela-propria") // a versão nova abre a sua janela própria
	}
	for _, a := range os.Args[1:] {
		if a != "-actualizado" && a != "-janela-propria" {
			args = append(args, a)
		}
	}
	cmd := exec.Command(actual, args...)
	cmd.Dir = filepath.Dir(actual)
	if err := cmd.Start(); err != nil {
		_ = os.Rename(actual, novo)
		_ = os.Rename(antigo, actual)
		errOut(w, 500, "Não foi possível reiniciar o programa: "+err.Error())
		return
	}
	progAct("a reiniciar o programa", m.Tam, m.Tam, false)
	audit(s.User, "instalar actualização", "sistema", "", "Instalou a versão "+m.Versao+" (antes: "+appVersion+")", nil)
	jsonOut(w, 200, map[string]any{"ok": true, "versao": m.Versao})
	go func() {
		time.Sleep(1200 * time.Millisecond)
		select {
		case reinicioC <- struct{}{}:
		default:
		}
	}()
}

// limparActualizacaoAnterior apaga o .exe antigo deixado pela última actualização.
func limparActualizacaoAnterior() {
	if actual, err := os.Executable(); err == nil {
		_ = os.Remove(actual + ".antigo")
		_ = os.Remove(actual + ".novo")
	}
}

// ---------------- 2.8 – progresso da instalação de uma versão nova ----------------
var actProg = struct {
	sync.Mutex
	fase       string
	feito, tot int64
	inicio     time.Time
	activo     bool
}{}

func progAct(fase string, feito, tot int64, activo bool) {
	actProg.Lock()
	if activo && !actProg.activo {
		actProg.inicio = time.Now()
	}
	actProg.fase, actProg.feito, actProg.tot, actProg.activo = fase, feito, tot, activo
	actProg.Unlock()
}

// GET /api/actualizacao/progresso
func hActProgresso(w http.ResponseWriter, r *http.Request, s *Session) {
	actProg.Lock()
	defer actProg.Unlock()
	seg := 0.0
	if !actProg.inicio.IsZero() {
		seg = time.Since(actProg.inicio).Seconds()
	}
	jsonOut(w, 200, map[string]any{"fase": actProg.fase, "feito": actProg.feito, "total": actProg.tot, "segundos": seg, "activo": actProg.activo})
}
