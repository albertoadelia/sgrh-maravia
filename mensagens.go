package main

// SGRH-Marávia 2.5 – Mensagens privadas entre utilizadores e quem está ligado.
// Autor: Alberto Adélia Manhice
//
// Cada utilizador tem um par de chaves X25519. A chave pública fica na conta; a privada fica na conta
// trancada com a palavra-passe da pessoa (PBKDF2 + AES-GCM) e só é aberta, em memória, quando ela entra.
// Cada mensagem é cifrada com uma chave própria, trancada separadamente para o remetente e para cada
// destinatário. As mensagens viajam entre computadores na sincronização, sempre cifradas; nem o
// Administrador nem o serviço na nuvem as conseguem ler. Se a palavra-passe for redefinida pelo
// Administrador, as mensagens antigas dessa pessoa deixam de poder ser abertas (é o preço da privacidade).

import (
	"crypto/ecdh"
	"crypto/pbkdf2"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"sync"
	"time"
)

func chaveDeSenhaMsg(senha string, sal []byte) []byte {
	k, _ := pbkdf2.Key(sha256.New, senha, sal, 120000, 32)
	return k
}

// chaveMensagensAoEntrar abre (ou cria) a chave privada das mensagens do utilizador.
func chaveMensagensAoEntrar(uid, senha string) []byte {
	store.mu.RLock()
	u := store.cols["utilizadores"][uid]
	var pub, cif, sal string
	if u != nil {
		pub, _ = u["chavePub"].(string)
		cif, _ = u["chavePrivCif"].(string)
		sal, _ = u["salMsg"].(string)
	}
	store.mu.RUnlock()
	if u == nil {
		return nil
	}
	if pub != "" && cif != "" && sal != "" {
		sb, _ := base64.StdEncoding.DecodeString(sal)
		cb, _ := base64.StdEncoding.DecodeString(cif)
		if priv, err := decifrar(chaveDeSenhaMsg(senha, sb), cb); err == nil && len(priv) == 32 {
			return priv
		}
	}
	// primeira vez (ou palavra-passe redefinida): novo par de chaves
	k, err := ecdh.X25519().GenerateKey(rand.Reader)
	if err != nil {
		return nil
	}
	store.mu.Lock()
	if u := store.cols["utilizadores"][uid]; u != nil {
		u["chavePub"] = base64.StdEncoding.EncodeToString(k.PublicKey().Bytes())
		trancarChaveMensagens(u, k.Bytes(), senha)
		u["actualizadoEm"] = nowISO()
		_ = store.persist("utilizadores")
	}
	store.mu.Unlock()
	marcarAlteracaoLocal()
	return k.Bytes()
}

// trancarChaveMensagens grava a chave privada trancada com a palavra-passe (chamar com store.mu bloqueado)
func trancarChaveMensagens(u Doc, priv []byte, senha string) {
	if len(priv) != 32 || u == nil {
		return
	}
	sal := make([]byte, 16)
	_, _ = rand.Read(sal)
	cif, err := cifrar(chaveDeSenhaMsg(senha, sal), priv)
	if err != nil {
		return
	}
	u["chavePrivCif"] = base64.StdEncoding.EncodeToString(cif)
	u["salMsg"] = base64.StdEncoding.EncodeToString(sal)
}

func trancarPara(pubB64 string, chave []byte) (map[string]string, error) {
	pb, err := base64.StdEncoding.DecodeString(pubB64)
	if err != nil {
		return nil, err
	}
	pub, err := ecdh.X25519().NewPublicKey(pb)
	if err != nil {
		return nil, err
	}
	ef, _ := ecdh.X25519().GenerateKey(rand.Reader)
	seg, err := ef.ECDH(pub)
	if err != nil {
		return nil, err
	}
	k := sha256.Sum256(append(seg, []byte("|sgrh-mensagem|v1")...))
	c, err := cifrar(k[:], chave)
	if err != nil {
		return nil, err
	}
	return map[string]string{"e": base64.StdEncoding.EncodeToString(ef.PublicKey().Bytes()), "c": base64.StdEncoding.EncodeToString(c)}, nil
}

func abrirPara(priv []byte, t map[string]any) ([]byte, error) {
	k, err := ecdh.X25519().NewPrivateKey(priv)
	if err != nil {
		return nil, err
	}
	eb, _ := base64.StdEncoding.DecodeString(fmt.Sprint(t["e"]))
	cb, _ := base64.StdEncoding.DecodeString(fmt.Sprint(t["c"]))
	ef, err := ecdh.X25519().NewPublicKey(eb)
	if err != nil {
		return nil, err
	}
	seg, err := k.ECDH(ef)
	if err != nil {
		return nil, err
	}
	h := sha256.Sum256(append(seg, []byte("|sgrh-mensagem|v1")...))
	return decifrar(h[:], cb)
}

// POST /api/mensagens {para:[logins] | "todos", texto, assunto, orientacao}
func hMensagemEnviar(w http.ResponseWriter, r *http.Request, s *Session) {
	var q struct {
		Para       []string
		Todos      bool
		Texto      string
		Assunto    string
		Orientacao bool
		Resposta   string
		Anexos     []anexoMsgEntrada
	}
	if err := readJSON(r, &q, 180<<20); err != nil {
		errOut(w, 400, "Pedido inválido.")
		return
	}
	q.Texto = strings.TrimSpace(q.Texto)
	if q.Texto == "" && len(q.Anexos) > 0 {
		q.Texto = "📎"
	}
	if q.Texto == "" || len([]rune(q.Texto)) > 8000 {
		errOut(w, 400, "Escreva a mensagem (até 8000 caracteres).")
		return
	}
	if q.Todos && s.Perfil != "Administrador" {
		errOut(w, 403, "Só os Administradores enviam orientações a todos.")
		return
	}
	if len(s.MsgPriv) != 32 {
		errOut(w, 409, "Para usar as mensagens, termine a sessão e volte a entrar (é preciso a sua palavra-passe para abrir a sua chave).")
		return
	}
	store.mu.RLock()
	eu := store.cols["utilizadores"][s.UserID]
	pubs := map[string]string{}
	if eu != nil {
		if p, _ := eu["chavePub"].(string); p != "" {
			pubs[s.User] = p
		}
	}
	semChave := []string{}
	destinos := map[string]bool{}
	for _, l := range q.Para {
		destinos[strings.ToLower(strings.TrimSpace(l))] = true
	}
	for _, u := range store.cols["utilizadores"] {
		login := fmt.Sprint(u["utilizador"])
		if u["activo"] == false || login == s.User {
			continue
		}
		if q.Todos || destinos[login] {
			if p, _ := u["chavePub"].(string); p != "" {
				pubs[login] = p
			} else {
				semChave = append(semChave, fmt.Sprint(u["nome"]))
			}
		}
	}
	store.mu.RUnlock()
	if len(pubs) < 2 {
		errOut(w, 400, "O destinatário ainda não entrou na versão 2.5 do programa (a chave dele é criada na primeira entrada). Tente mais tarde.")
		return
	}
	chave := make([]byte, 32)
	_, _ = rand.Read(chave)
	id := newID("MS")
	anexos, err := prepararAnexosMsg(id, chave, q.Anexos)
	if err != nil {
		errOut(w, 400, err.Error())
		return
	}
	corpo, _ := json.Marshal(map[string]any{"texto": q.Texto, "assunto": strings.TrimSpace(q.Assunto)})
	cif, err := cifrar(chave, corpo)
	if err != nil {
		errOut(w, 500, err.Error())
		return
	}
	chaves := map[string]any{}
	para := []any{}
	for login, p := range pubs {
		t, err := trancarPara(p, chave)
		if err != nil {
			continue
		}
		chaves[login] = t
		if login != s.User {
			para = append(para, login)
		}
	}
	d := Doc{"id": id, "de": s.User, "deNome": s.Nome, "para": para, "todos": q.Todos, "orientacao": q.Orientacao && s.Perfil == "Administrador", "resposta": q.Resposta,
		"quando": nowISO(), "cif": base64.StdEncoding.EncodeToString(cif), "chaves": chaves, "lidas": map[string]any{s.User: nowISO()}, "criadoEm": nowISO(), "actualizadoEm": nowISO()}
	if len(anexos) > 0 {
		d["anexos"] = anexos
	}
	store.mu.Lock()
	store.cols["mensagens"][id] = d
	err = store.persist("mensagens")
	store.mu.Unlock()
	if err != nil {
		errOut(w, 500, err.Error())
		return
	}
	marcarAlteracaoLocal()
	// 2.7 – entrega rápida pela caixa de correio (com os anexos, depois de enviados)
	cp := copiaDoc(d)
	go func() {
		if len(anexos) > 0 {
			enviarAnexosMsgNuvem(id)
		} else {
			caixaEnviar(cp)
		}
	}()
	jsonOut(w, 200, map[string]any{"ok": true, "id": id, "semChave": semChave})
}

func destinatario(d Doc, login string) bool {
	if fmt.Sprint(d["de"]) == login {
		return true
	}
	if l, ok := d["para"].([]any); ok {
		for _, x := range l {
			if fmt.Sprint(x) == login {
				return true
			}
		}
	}
	return false
}

// GET /api/mensagens: as mensagens do utilizador, abertas com a chave da sessão
func hMensagensLista(w http.ResponseWriter, r *http.Request, s *Session) {
	store.mu.RLock()
	var minhas []Doc
	for _, d := range store.cols["mensagens"] {
		if destinatario(d, s.User) {
			minhas = append(minhas, copiaDoc(d))
		}
	}
	store.mu.RUnlock()
	sort.Slice(minhas, func(i, j int) bool { return fmt.Sprint(minhas[i]["quando"]) < fmt.Sprint(minhas[j]["quando"]) })
	out := make([]map[string]any, 0, len(minhas))
	naoLidas := 0
	for _, d := range minhas {
		m := map[string]any{"id": d["id"], "de": d["de"], "deNome": d["deNome"], "para": d["para"], "todos": d["todos"], "orientacao": d["orientacao"], "quando": d["quando"], "resposta": d["resposta"], "editadaEm": d["editadaEm"]}
		if d["apagada"] == true {
			m["apagada"], m["lida"], m["texto"] = true, true, ""
			out = append(out, m)
			continue
		}
		if lst, ok := d["anexos"].([]any); ok && len(lst) > 0 {
			ax := []map[string]any{}
			hoje := time.Now().Format("2006-01-02")
			for _, x := range lst {
				if a, _ := x.(map[string]any); a != nil {
					ax = append(ax, map[string]any{"nome": a["nome"], "tipo": a["tipo"], "tam": a["tam"], "expira": a["expira"], "expirado": a["expirado"] == true || fmt.Sprint(a["expira"]) < hoje})
				}
			}
			m["anexos"] = ax
		}
		lidas, _ := d["lidas"].(map[string]any)
		m["lida"] = lidas[s.User] != nil
		if fmt.Sprint(d["de"]) == s.User {
			m["lidaPor"] = lidas
		}
		if !m["lida"].(bool) {
			naoLidas++
		}
		ch, _ := d["chaves"].(map[string]any)
		t, _ := ch[s.User].(map[string]any)
		if t != nil && len(s.MsgPriv) == 32 {
			if k, err := abrirPara(s.MsgPriv, t); err == nil {
				cb, _ := base64.StdEncoding.DecodeString(fmt.Sprint(d["cif"]))
				if claro, err := decifrar(k, cb); err == nil {
					var c map[string]any
					if json.Unmarshal(claro, &c) == nil {
						m["texto"], m["assunto"] = c["texto"], c["assunto"]
					}
				}
			}
		}
		if m["texto"] == nil {
			m["fechada"] = true
		}
		out = append(out, m)
	}
	jsonOut(w, 200, map[string]any{"mensagens": out, "naoLidas": naoLidas, "chave": len(s.MsgPriv) == 32})
}

// POST /api/mensagens/lidas {ids}
func hMensagensLidas(w http.ResponseWriter, r *http.Request, s *Session) {
	var q struct{ IDs []string }
	if err := readJSON(r, &q, 64<<10); err != nil {
		errOut(w, 400, "Pedido inválido.")
		return
	}
	store.mu.Lock()
	n := 0
	for _, id := range q.IDs {
		d := store.cols["mensagens"][id]
		if d == nil || !destinatario(d, s.User) {
			continue
		}
		l, _ := d["lidas"].(map[string]any)
		if l == nil {
			l = map[string]any{}
		}
		if l[s.User] == nil {
			l[s.User] = nowISO()
			d["lidas"] = l
			d["actualizadoEm"] = nowISO()
			n++
		}
	}
	var mud []Doc
	if n > 0 {
		_ = store.persist("mensagens")
		for _, id := range q.IDs {
			if d := store.cols["mensagens"][id]; d != nil {
				mud = append(mud, copiaDoc(d))
			}
		}
	}
	store.mu.Unlock()
	if n > 0 {
		marcarAlteracaoLocal()
		go func() { // o remetente vê «lida» quase logo
			for _, d := range mud {
				caixaEnviar(d)
			}
		}()
	}
	jsonOut(w, 200, map[string]any{"ok": true})
}

// ---------------- Presença: quem está ligado ----------------

var (
	presMu     sync.Mutex
	presRemota = map[string]map[string]string{} // login -> {nome, computador, visto}
	presEnvio  time.Time
)

func sessoesActivas() map[string]map[string]string {
	host := nomeComputador()
	out := map[string]map[string]string{}
	sessMu.Lock()
	for _, s := range sessions {
		if time.Since(s.Visto) < 6*time.Minute && time.Now().Before(s.Expires) {
			out[s.User] = map[string]string{"nome": s.Nome, "computador": host, "visto": s.Visto.Format("2006-01-02T15:04:05")}
		}
	}
	sessMu.Unlock()
	return out
}

func nomeComputador() string {
	h, _ := os.Hostname()
	return h
}

// trocarPresenca: de 3 em 3 minutos, quando há sessões, junta as deste computador às dos outros (na nuvem, cifradas)
func trocarPresenca() {
	c := lerCfgSync()
	if !c.Activo || c.URL == "" || c.Pasta == "" {
		return
	}
	loc := sessoesActivas()
	presMu.Lock()
	if time.Since(presEnvio) < 3*time.Minute {
		presMu.Unlock()
		return
	}
	presEnvio = time.Now()
	presMu.Unlock()
	chave, err := chaveCopias()
	if err != nil {
		return
	}
	out, err := pedidoNuvem(c, map[string]any{"accao": "obter", "nome": "presenca.bin"}, 40*time.Second)
	rem := map[string]map[string]string{}
	if err == nil {
		if s, _ := out["conteudo"].(string); s != "" {
			if b, err := base64Decode(s); err == nil {
				if claro, err := decifrar(chave, b); err == nil {
					_ = json.Unmarshal(claro, &rem)
				}
			}
		}
	}
	lim := time.Now().Add(-10 * time.Minute).Format("2006-01-02T15:04:05")
	host := nomeComputador()
	for k, v := range rem {
		if v["visto"] < lim || v["computador"] == host {
			delete(rem, k)
		}
	}
	presMu.Lock()
	presRemota = map[string]map[string]string{}
	for k, v := range rem {
		presRemota[k] = v
	}
	presMu.Unlock()
	if len(loc) == 0 {
		return
	}
	for k, v := range loc {
		rem[k] = v
	}
	b, _ := json.Marshal(rem)
	cif, err := cifrar(chave, b)
	if err != nil {
		return
	}
	_, _ = pedidoNuvem(c, map[string]any{"accao": "guardar", "nome": "presenca.bin", "sha": sha256hex(cif), "conteudo": base64.StdEncoding.EncodeToString(cif)}, 40*time.Second)
}

func cicloPresenca() {
	time.Sleep(30 * time.Second)
	for {
		if len(sessoesActivas()) > 0 && !nuvemOcupada() {
			trocarPresenca()
		}
		time.Sleep(2 * time.Minute)
	}
}

// GET /api/presenca
func hPresenca(w http.ResponseWriter, r *http.Request, s *Session) {
	l := sessoesActivas()
	presMu.Lock()
	for k, v := range presRemota {
		if _, ok := l[k]; !ok {
			l[k] = v
		}
	}
	presMu.Unlock()
	out := []map[string]string{}
	for k, v := range l {
		out = append(out, map[string]string{"utilizador": k, "nome": v["nome"], "computador": v["computador"], "visto": v["visto"]})
	}
	sort.Slice(out, func(i, j int) bool { return out[i]["nome"] < out[j]["nome"] })
	jsonOut(w, 200, out)
}

// ---------------- Assistente (gratuito, opcional) ----------------

// A pergunta vai, assinada, para o serviço da instituição (Apps Script), que a passa ao Gemini com a
// chave gratuita guardada nas propriedades do script. Não se enviam nomes de funcionários: a interface
// retira-os antes. O histórico de cada utilizador fica só neste computador, cifrado com a chave dos dados.

type turnoAssistente struct {
	Quando string `json:"quando"`
	Papel  string `json:"papel"` // eu | assistente
	Texto  string `json:"texto"`
	Imagem bool   `json:"imagem,omitempty"`
}

var assistMu sync.Mutex

func ficheiroHistoricoAssistente(uid string) string {
	return filepath.Join(dataDir, ".assistente", nomeFicheiroWin(uid)+".bin")
}

func lerHistoricoAssistente(uid string) []turnoAssistente {
	var l []turnoAssistente
	b, err := os.ReadFile(ficheiroHistoricoAssistente(uid))
	if err != nil {
		return l
	}
	if k, err := chaveCopias(); err == nil {
		if c, err := decifrar(k, b); err == nil {
			b = c
		} else {
			return l
		}
	}
	_ = json.Unmarshal(b, &l)
	return l
}

func gravarHistoricoAssistente(uid string, l []turnoAssistente) {
	if len(l) > 300 {
		l = l[len(l)-300:]
	}
	b, _ := json.Marshal(l)
	if k, err := chaveCopias(); err == nil {
		if c, err := cifrar(k, b); err == nil {
			b = c
		}
	}
	_ = os.MkdirAll(filepath.Dir(ficheiroHistoricoAssistente(uid)), permDir)
	_ = os.WriteFile(ficheiroHistoricoAssistente(uid), b, permFile)
	go enviarHistoricoNuvem(uid, b) // 2.8 – o histórico segue a pessoa para qualquer computador
}

func nomeHistNuvem(uid string) string {
	return "assist-" + sha256hex([]byte("sgrh-assist|" + uid))[:24] + ".bin"
}

func enviarHistoricoNuvem(uid string, cif []byte) {
	c := lerCfgSync()
	if !c.Activo || c.URL == "" || c.Pasta == "" || nuvemOcupada() {
		return
	}
	_, _ = pedidoNuvem(c, map[string]any{"accao": "guardar", "nome": nomeHistNuvem(uid), "sha": sha256hex(cif), "conteudo": base64.StdEncoding.EncodeToString(cif)}, time.Minute)
}

// receberHistoricoNuvem junta ao histórico local o que foi perguntado noutros computadores
func receberHistoricoNuvem(uid string) {
	c := lerCfgSync()
	k, err := chaveCopias()
	if !c.Activo || c.URL == "" || c.Pasta == "" || err != nil || nuvemOcupada() {
		return
	}
	out, err := pedidoNuvem(c, map[string]any{"accao": "obter", "nome": nomeHistNuvem(uid)}, 30*time.Second)
	if err != nil {
		return
	}
	sc, _ := out["conteudo"].(string)
	b, err := base64Decode(sc)
	if sc == "" || err != nil {
		return
	}
	claro, err := decifrar(k, b)
	if err != nil {
		return
	}
	var remoto []turnoAssistente
	if json.Unmarshal(claro, &remoto) != nil {
		return
	}
	local := lerHistoricoAssistente(uid)
	visto := map[string]bool{}
	for _, t := range local {
		visto[t.Quando+t.Papel+t.Texto] = true
	}
	novos := 0
	for _, t := range remoto {
		if !visto[t.Quando+t.Papel+t.Texto] {
			local = append(local, t)
			novos++
		}
	}
	if novos == 0 {
		return
	}
	sort.SliceStable(local, func(i, j int) bool { return local[i].Quando < local[j].Quando })
	if len(local) > 300 {
		local = local[len(local)-300:]
	}
	bb, _ := json.Marshal(local)
	if cc, err := cifrar(k, bb); err == nil {
		_ = os.MkdirAll(filepath.Dir(ficheiroHistoricoAssistente(uid)), permDir)
		_ = os.WriteFile(ficheiroHistoricoAssistente(uid), cc, permFile)
	}
}

var histRecebido sync.Map // uid → hora da última recepção

// GET /api/assistente/historico ; DELETE /api/assistente/historico
func hAssistenteHistorico(w http.ResponseWriter, r *http.Request, s *Session) {
	assistMu.Lock()
	defer assistMu.Unlock()
	if r.Method == http.MethodDelete {
		_ = os.Remove(ficheiroHistoricoAssistente(s.UserID))
		if k, err := chaveCopias(); err == nil {
			if c, err := cifrar(k, []byte("[]")); err == nil {
				go enviarHistoricoNuvem(s.UserID, c)
			}
		}
		jsonOut(w, 200, map[string]any{"ok": true})
		return
	}
	if v, ok := histRecebido.Load(s.UserID); !ok || time.Since(v.(time.Time)) > 10*time.Minute {
		histRecebido.Store(s.UserID, time.Now())
		receberHistoricoNuvem(s.UserID)
	}
	jsonOut(w, 200, lerHistoricoAssistente(s.UserID))
}

// POST /api/assistente {pergunta, pagina, mapa, imagem (base64), mime}
func hAssistente(w http.ResponseWriter, r *http.Request, s *Session) {
	var q struct{ Pergunta, Pagina, Mapa, Imagem, Mime, Contexto, NomeDoc string }
	if err := readJSON(r, &q, 6<<20); err != nil {
		errOut(w, 400, "Pedido inválido (a imagem pode ser grande demais – máximo 4 MB).")
		return
	}
	q.Pergunta = strings.TrimSpace(q.Pergunta)
	if (q.Pergunta == "" && q.Imagem == "") || len([]rune(q.Pergunta)) > 3000 {
		errOut(w, 400, "Escreva a pergunta (até 3000 caracteres).")
		return
	}
	if q.Pergunta == "" {
		q.Pergunta = "Explique o que se vê nesta imagem do SGRH-Marávia e o que devo fazer."
	}
	if q.Imagem != "" && !strings.HasPrefix(q.Mime, "image/") {
		errOut(w, 400, "Só se podem anexar imagens.")
		return
	}
	c := lerCfgSync()
	if c.URL == "" {
		errOut(w, 400, "O assistente precisa da ligação à nuvem da instituição.")
		return
	}
	assistMu.Lock()
	hist := lerHistoricoAssistente(s.UserID)
	assistMu.Unlock()
	hoje := time.Now().Format("2006-01-02")
	primeira := true
	for _, t := range hist {
		if strings.HasPrefix(t.Quando, hoje) {
			primeira = false
			break
		}
	}
	// últimas 12 intervenções como contexto
	ctx := []map[string]string{}
	ini := len(hist) - 12
	if ini < 0 {
		ini = 0
	}
	for _, t := range hist[ini:] {
		papel := "user"
		if t.Papel == "assistente" {
			papel = "model"
		}
		ctx = append(ctx, map[string]string{"papel": papel, "texto": t.Texto})
	}
	nome := strings.Fields(s.Nome)
	primeiroNome := ""
	if len(nome) > 0 {
		primeiroNome = nome[0]
	}
	// 2.7 – documento aberto no editor ou ficheiro anexado: vai junto com a pergunta
	pergunta := q.Pergunta
	if ctxDoc := strings.TrimSpace(q.Contexto); ctxDoc != "" {
		rs := []rune(ctxDoc)
		if len(rs) > 6000 {
			rs = rs[:6000]
		}
		nd := q.NomeDoc
		if nd == "" {
			nd = "documento aberto"
		}
		pergunta = "Pedido: " + q.Pergunta + "\n\n[Texto do " + nd + " – usa-o para responder; se pedirem para redigir ou melhorar, devolve o texto pronto a colar]\n" + string(rs)
	}
	sauda := saudacaoAgora(time.Now())
	texto := pergunta + "\n" + q.Pagina
	out, err := pedidoNuvem(c, map[string]any{"accao": "assistente", "nome": "assistente", "sha": sha256hex([]byte(texto)), "pergunta": pergunta, "pagina": q.Pagina, "saudacao": sauda,
		"historico": ctx, "primeira": primeira, "tratamento": primeiroNome, "perfil": s.Perfil, "mapa": q.Mapa, "imagem": q.Imagem, "mime": q.Mime, "hora": time.Now().Format("15:04")}, 2*time.Minute)
	if err != nil {
		if strings.Contains(err.Error(), "desconhecida") {
			errOut(w, 400, "O serviço da instituição ainda não tem o assistente: o Administrador deve actualizar o código do serviço (ver LEIA-ME).")
			return
		}
		errOut(w, 502, err.Error())
		return
	}
	resp := corrigirSaudacao(fmt.Sprint(out["resposta"]), sauda)
	agora := time.Now().Format("2006-01-02T15:04:05")
	assistMu.Lock()
	hist = lerHistoricoAssistente(s.UserID)
	hist = append(hist, turnoAssistente{Quando: agora, Papel: "eu", Texto: q.Pergunta, Imagem: q.Imagem != ""}, turnoAssistente{Quando: agora, Papel: "assistente", Texto: resp})
	gravarHistoricoAssistente(s.UserID, hist)
	assistMu.Unlock()
	jsonOut(w, 200, map[string]any{"resposta": resp, "modelo": out["modelo"]})
}

// GET /api/mensagens/contactos: utilizadores activos (só login, nome e cargo) para escolher o destinatário
func hMensagensContactos(w http.ResponseWriter, r *http.Request, s *Session) {
	store.mu.RLock()
	out := []map[string]any{}
	for _, u := range store.cols["utilizadores"] {
		if u["activo"] == false {
			continue
		}
		out = append(out, map[string]any{"utilizador": u["utilizador"], "nome": u["nome"], "cargo": u["cargo"], "temChave": u["chavePub"] != nil && u["chavePub"] != ""})
	}
	store.mu.RUnlock()
	sort.Slice(out, func(i, j int) bool { return fmt.Sprint(out[i]["nome"]) < fmt.Sprint(out[j]["nome"]) })
	jsonOut(w, 200, out)
}

// saudacaoAgora – 2.7: a saudação é decidida pelo programa (o assistente dizia «Bom dia» à tarde)
func saudacaoAgora(t time.Time) string {
	h := t.Hour()
	switch {
	case h >= 5 && h < 12:
		return "Bom dia"
	case h >= 12 && h < 18:
		return "Boa tarde"
	default:
		return "Boa noite"
	}
}

var reSaudacao = regexp.MustCompile(`(?i)^\s*(bom dia|boa tarde|boa noite)`)

// corrigirSaudacao troca uma saudação errada no início da resposta pela certa
func corrigirSaudacao(resp, certa string) string {
	if m := reSaudacao.FindStringIndex(resp); m != nil {
		return certa + resp[m[1]:]
	}
	return resp
}
