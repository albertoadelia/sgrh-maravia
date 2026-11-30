package main

// SGRH-Marávia 2.5 – Fase 10: pedir acesso, chave de emergência e computador emprestado.
// Autor: Alberto Adélia Manhice
//
// Pedir acesso: num computador com o programa (que traz a ligação embutida) a pessoa preenche o pedido
// com o «código da instituição» (6 algarismos, mostrado aos Administradores). O programa cria um par de
// chaves X25519; a chave privada fica só neste computador. O pedido vai para a nuvem (cifrado com uma
// chave derivada do segredo) e o Administrador recebe um aviso por correio. Quando o Administrador
// aprova, o programa dele cria a conta com a palavra-passe que a pessoa escolheu (só o hash viaja) e
// tranca a chave dos dados para a chave pública do pedido. O computador do requerente abre-a com a
// chave privada, grava-a e sincroniza: a pessoa entra com a sua conta. Ninguém vê códigos técnicos.
//
// Chave de emergência: o Administrador máximo exporta um ficheiro .sgrhligacao (ou um código de texto)
// trancado com uma palavra-passe própria, com o ID de implementação, o ID da pasta, o segredo e a chave
// dos dados. Em caso de crise liga qualquer computador sem precisar de outro computador já ligado.
//
// Computador emprestado: «Desligar este computador» envia o que falta para a nuvem e apaga deste
// computador os dados, as chaves e a ligação.

import (
	"bytes"
	"crypto/ecdh"
	"crypto/hmac"
	"crypto/pbkdf2"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/binary"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"time"
)

const nomeObjPedidos = "pedidos-acesso.bin"

var (
	pedidosMu     sync.Mutex
	reEmail       = regexp.MustCompile(`^[^@\s]+@[^@\s]+\.[^@\s]+$`)
	magicEmerg    = []byte("SGRHEMERG1")
	tentEmergMu   sync.Mutex
	tentEmergList []time.Time
)

type pedidoAcesso struct {
	ID         string         `json:"id"`
	Nome       string         `json:"nome"`
	Utilizador string         `json:"utilizador"`
	Email      string         `json:"email"`
	Telefone   string         `json:"telefone"`
	Cargo      string         `json:"cargo"`
	Local      string         `json:"local"`
	Perfil     string         `json:"perfilPedido"`
	Motivo     string         `json:"motivo"`
	Hash       string         `json:"hash"`
	Sal        string         `json:"salt"`
	Pub        string         `json:"pub"`
	Criado     string         `json:"criado"`
	Computador string         `json:"computador"`
	Estado     string         `json:"estado"` // pendente | aprovado | recusado
	Resposta   map[string]any `json:"resposta,omitempty"`
}

// código da instituição: 6 algarismos derivados do segredo (iguais em todos os computadores ligados)
func codigoInstituicao(segredo string) string {
	m := hmac.New(sha256.New, []byte(segredo))
	m.Write([]byte("codigo-instituicao|v1"))
	s := m.Sum(nil)
	return fmt.Sprintf("%06d", binary.BigEndian.Uint32(s[:4])%1000000)
}

func chavePedidos(segredo string) []byte {
	h := sha256.Sum256([]byte(segredo + "|pedidos-acesso|v1"))
	return h[:]
}

func lerPedidosNuvem(c cfgSync) ([]pedidoAcesso, error) {
	out, err := pedidoNuvem(c, map[string]any{"accao": "obter", "nome": nomeObjPedidos}, 2*time.Minute)
	if err != nil {
		return nil, err
	}
	var l []pedidoAcesso
	if s, _ := out["conteudo"].(string); s != "" {
		b, err := base64Decode(s)
		if err != nil {
			return nil, err
		}
		claro, err := decifrar(chavePedidos(c.Segredo), b)
		if err != nil {
			return nil, errors.New("a lista de pedidos na nuvem não pôde ser aberta")
		}
		_ = json.Unmarshal(claro, &l)
	}
	return l, nil
}

func gravarPedidosNuvem(c cfgSync, l []pedidoAcesso) error {
	// guardar só os últimos 200 pedidos (os decididos há mais de 90 dias saem)
	lim := time.Now().AddDate(0, 0, -90).Format("2006-01-02")
	var k []pedidoAcesso
	for _, p := range l {
		if p.Estado != "pendente" && p.Criado < lim {
			continue
		}
		k = append(k, p)
	}
	if len(k) > 200 {
		k = k[len(k)-200:]
	}
	b, _ := json.Marshal(k)
	cif, err := cifrar(chavePedidos(c.Segredo), b)
	if err != nil {
		return err
	}
	_, err = pedidoNuvem(c, map[string]any{"accao": "guardar", "nome": nomeObjPedidos, "sha": sha256hex(cif), "conteudo": base64.StdEncoding.EncodeToString(cif)}, 2*time.Minute)
	return err
}

// aviso por correio (acção «aviso» do serviço; se o serviço ainda não a tiver, falha em silêncio)
func enviarAviso(c cfgSync, para, assunto, corpo string) {
	if c.URL == "" {
		return
	}
	sha := sha256hex([]byte(para + "\n" + assunto + "\n" + corpo))
	_, _ = pedidoNuvem(c, map[string]any{"accao": "aviso", "nome": "aviso", "sha": sha, "para": para, "assunto": assunto, "corpo": corpo}, time.Minute)
}

func ficheiroPedidoLocal() string { return filepath.Join(dataDir, ".chave", "pedido-acesso.json") }

type pedidoAcessoLocal struct {
	ID   string `json:"id"`
	Priv string `json:"priv"`
	User string `json:"utilizador"`
}

// GET /api/acesso/info (público, só no próprio computador): há ligação? há pedido em curso?
func hAcessoInfo(w http.ResponseWriter, r *http.Request) {
	c := lerCfgSync()
	var pl pedidoAcessoLocal
	temPedido := false
	if b, err := os.ReadFile(ficheiroPedidoLocal()); err == nil && json.Unmarshal(b, &pl) == nil && pl.ID != "" {
		temPedido = true
	}
	store.mu.RLock()
	n := len(store.cols["utilizadores"])
	store.mu.RUnlock()
	jsonOut(w, 200, map[string]any{"ligacao": c.URL != "" && c.Pasta != "" && c.Segredo != "", "pedido": temPedido, "utilizadorPedido": pl.User, "temContas": n > 0})
}

// POST /api/acesso/pedir (público, só no próprio computador)
func hAcessoPedir(w http.ResponseWriter, r *http.Request) {
	if o := origem(r); o != "127.0.0.1" && o != "::1" {
		errOut(w, 403, "O pedido de acesso só pode ser feito no computador onde o programa está instalado.")
		return
	}
	var q struct {
		Nome, Utilizador, Email, Telefone, Cargo, Local, Perfil, Motivo, Senha, Codigo string
	}
	if err := readJSON(r, &q, 1<<14); err != nil {
		errOut(w, 400, "Pedido inválido.")
		return
	}
	q.Utilizador = strings.ToLower(strings.TrimSpace(q.Utilizador))
	q.Nome, q.Email = strings.TrimSpace(q.Nome), strings.TrimSpace(q.Email)
	switch {
	case len([]rune(q.Nome)) < 5:
		errOut(w, 400, "Escreva o nome completo.")
		return
	case !regexp.MustCompile(`^[a-z0-9._-]{3,40}$`).MatchString(q.Utilizador):
		errOut(w, 400, "O utilizador deve ter 3 a 40 letras minúsculas, algarismos, ponto ou hífen (sem espaços nem acentos).")
		return
	case !reEmail.MatchString(q.Email):
		errOut(w, 400, "Indique um endereço de correio electrónico válido: é por lá que recebe a resposta.")
		return
	case len(strings.TrimSpace(q.Telefone)) < 8:
		errOut(w, 400, "Indique o seu número de telefone.")
		return
	case len([]rune(strings.TrimSpace(q.Motivo))) < 10:
		errOut(w, 400, "Explique o motivo do pedido (para que precisa do acesso).")
		return
	case len(q.Senha) < 8:
		errOut(w, 400, "A palavra-passe deve ter pelo menos 8 caracteres.")
		return
	}
	c := lerCfgSync()
	if c.URL == "" || c.Pasta == "" || c.Segredo == "" {
		errOut(w, 400, "Este programa ainda não está ligado à instituição. Peça ao Administrador o programa de instalação (ou a chave de emergência).")
		return
	}
	tentEmergMu.Lock()
	tentEmergList = recentesLista(tentEmergList, 15*time.Minute)
	if len(tentEmergList) >= 8 {
		tentEmergMu.Unlock()
		errOut(w, 429, "Demasiadas tentativas. Aguarde 15 minutos.")
		return
	}
	tentEmergList = append(tentEmergList, time.Now())
	tentEmergMu.Unlock()
	// 2.6 – sem código da instituição: limite de 3 pedidos por dia neste computador
	if n := pedidosHojeNesteComputador(); n >= 3 {
		errOut(w, 429, "Já foram feitos 3 pedidos de acesso hoje neste computador. Aguarde a resposta do Administrador.")
		return
	}
	store.mu.RLock()
	for _, u := range store.cols["utilizadores"] {
		if fmt.Sprint(u["utilizador"]) == q.Utilizador {
			store.mu.RUnlock()
			errOut(w, 409, "Já existe uma conta com esse utilizador. Se é sua, use «Entrar»; se esqueceu a palavra-passe, fale com o Administrador.")
			return
		}
	}
	store.mu.RUnlock()
	priv, err := ecdh.X25519().GenerateKey(rand.Reader)
	if err != nil {
		errOut(w, 500, err.Error())
		return
	}
	h, sal := novaSenhaHash(q.Senha)
	host, _ := os.Hostname()
	p := pedidoAcesso{ID: newID("PA"), Nome: q.Nome, Utilizador: q.Utilizador, Email: q.Email, Telefone: strings.TrimSpace(q.Telefone), Cargo: strings.TrimSpace(q.Cargo), Local: strings.TrimSpace(q.Local),
		Perfil: strings.TrimSpace(q.Perfil), Motivo: strings.TrimSpace(q.Motivo), Hash: h, Sal: sal, Pub: base64.StdEncoding.EncodeToString(priv.PublicKey().Bytes()), Criado: nowISO(), Computador: host, Estado: "pendente"}
	pedidosMu.Lock()
	defer pedidosMu.Unlock()
	l, err := lerPedidosNuvem(c)
	if err != nil {
		errOut(w, 502, err.Error())
		return
	}
	for _, x := range l {
		if x.Utilizador == p.Utilizador && x.Estado == "pendente" {
			errOut(w, 409, "Já há um pedido pendente para esse utilizador. Aguarde a resposta do Administrador.")
			return
		}
	}
	l = append(l, p)
	if err := gravarPedidosNuvem(c, l); err != nil {
		errOut(w, 502, err.Error())
		return
	}
	_ = os.MkdirAll(filepath.Dir(ficheiroPedidoLocal()), permDir)
	b, _ := json.Marshal(pedidoAcessoLocal{ID: p.ID, Priv: base64.StdEncoding.EncodeToString(priv.Bytes()), User: p.Utilizador})
	_ = os.WriteFile(ficheiroPedidoLocal(), b, permFile)
	registarPedidoHoje()
	inst := nomeInstituicao()
	go enviarAviso(c, "", "[SGRH-Marávia] Novo pedido de acesso: "+p.Nome,
		fmt.Sprintf("Novo pedido de acesso ao SGRH-Marávia (%s).\n\nNome: %s\nUtilizador pedido: %s\nCorreio: %s\nTelefone: %s\nCargo / função: %s\nLocal de trabalho: %s\nPerfil pedido: %s\nMotivo: %s\nComputador: %s\n\nPara aprovar ou recusar: entre no SGRH-Marávia como Administrador › Utilizadores › Pedidos de acesso.",
			inst, p.Nome, p.Utilizador, p.Email, p.Telefone, p.Cargo, p.Local, p.Perfil, p.Motivo, p.Computador))
	go enviarAviso(c, p.Email, "[SGRH-Marávia] Recebemos o seu pedido de acesso",
		fmt.Sprintf("Caro(a) %s,\n\nO seu pedido de acesso ao SGRH-Marávia (%s) foi recebido e aguarda a aprovação do Administrador.\n\nUtilizador pedido: %s\n\nQuando for aprovado, recebe outra mensagem. Depois basta abrir o programa no mesmo computador e entrar com o seu utilizador e a palavra-passe que escolheu.\n\nSe não fez este pedido, ignore esta mensagem.\n\nRepartição de Recursos Humanos", p.Nome, inst, p.Utilizador))
	audit(p.Utilizador, "pedir acesso", "sistema", "", "Pedido de acesso enviado ("+p.Nome+")", nil)
	jsonOut(w, 200, map[string]any{"ok": true, "id": p.ID})
}

func nomeInstituicao() string {
	store.mu.RLock()
	defer store.mu.RUnlock()
	if i, ok := store.cfg["instituicao"].(map[string]any); ok {
		if s, _ := i["sigla"].(string); s != "" {
			return s
		}
	}
	return "SDEJT de Marávia"
}

func recentesLista(l []time.Time, d time.Duration) []time.Time {
	var k []time.Time
	for _, t := range l {
		if time.Since(t) < d {
			k = append(k, t)
		}
	}
	return k
}

// POST /api/acesso/estado (público, próprio computador): consulta o pedido deste computador e, se foi
// aprovado, recebe a chave dos dados e sincroniza.
func hAcessoEstado(w http.ResponseWriter, r *http.Request) {
	if o := origem(r); o != "127.0.0.1" && o != "::1" {
		errOut(w, 403, "Só no computador onde o programa está instalado.")
		return
	}
	var pl pedidoAcessoLocal
	b, err := os.ReadFile(ficheiroPedidoLocal())
	if err != nil || json.Unmarshal(b, &pl) != nil || pl.ID == "" {
		jsonOut(w, 200, map[string]any{"estado": "nenhum"})
		return
	}
	c := lerCfgSync()
	l, err := lerPedidosNuvem(c)
	if err != nil {
		errOut(w, 502, err.Error())
		return
	}
	var p *pedidoAcesso
	for i := range l {
		if l[i].ID == pl.ID {
			p = &l[i]
		}
	}
	if p == nil {
		jsonOut(w, 200, map[string]any{"estado": "desconhecido"})
		return
	}
	switch p.Estado {
	case "recusado":
		_ = os.Remove(ficheiroPedidoLocal())
		jsonOut(w, 200, map[string]any{"estado": "recusado", "motivo": p.Resposta["motivo"]})
		return
	case "pendente":
		jsonOut(w, 200, map[string]any{"estado": "pendente", "criado": p.Criado})
		return
	}
	// aprovado: abrir a chave dos dados com a chave privada deste pedido
	privB, _ := base64.StdEncoding.DecodeString(pl.Priv)
	priv, err := ecdh.X25519().NewPrivateKey(privB)
	if err != nil {
		errOut(w, 500, "A chave do pedido neste computador está danificada. Faça um novo pedido.")
		return
	}
	efB, _ := base64.StdEncoding.DecodeString(fmt.Sprint(p.Resposta["efemera"]))
	cifB, _ := base64.StdEncoding.DecodeString(fmt.Sprint(p.Resposta["chave"]))
	ef, err := ecdh.X25519().NewPublicKey(efB)
	if err != nil {
		errOut(w, 500, "A resposta do Administrador está incompleta.")
		return
	}
	seg, err := priv.ECDH(ef)
	if err != nil {
		errOut(w, 500, err.Error())
		return
	}
	k := sha256.Sum256(append(seg, []byte("|sgrh-acesso|v1")...))
	chave, err := decifrar(k[:], cifB)
	if err != nil || len(chave) != 32 {
		errOut(w, 500, "Não foi possível abrir a chave enviada pelo Administrador.")
		return
	}
	if err := ligarComputador(lerLigacaoDe(c), chave); err != nil {
		errOut(w, 500, err.Error())
		return
	}
	res, err := sincronizar("acesso aprovado (" + pl.User + ")")
	if err != nil {
		errOut(w, 502, "O acesso foi aprovado, mas a primeira sincronização falhou: "+err.Error()+". Tente de novo daqui a pouco.")
		return
	}
	_ = os.Remove(ficheiroPedidoLocal())
	audit(pl.User, "acesso aprovado", "sistema", "", "Computador ligado após aprovação do pedido de acesso", nil)
	jsonOut(w, 200, map[string]any{"estado": "aprovado", "utilizador": pl.User, "resumo": res})
}

// lerLigacaoDe reconstrói a ligação a partir da configuração de sincronização em uso
func lerLigacaoDe(c cfgSync) ligacao {
	lg := ligacaoActual()
	if lg != nil {
		return *lg
	}
	return ligacao{ImplID: c.URL, PastaID: c.Pasta, Segredo: c.Segredo}
}

// ligarComputador grava a chave dos dados e a ligação na configuração (activa a sincronização)
func ligarComputador(lg ligacao, chave []byte) error {
	dir := filepath.Join(dataDir, ".chave")
	_ = os.MkdirAll(dir, permDir)
	if ant, err := os.ReadFile(filepath.Join(dir, "copias.key")); err == nil && len(ant) == 32 && string(ant) != string(chave) {
		_ = os.WriteFile(filepath.Join(dir, "copias.key.anterior-"+time.Now().Format("20060102-150405")), ant, permFile)
	}
	if err := os.WriteFile(filepath.Join(dir, "copias.key"), chave, permFile); err != nil {
		return err
	}
	store.mu.Lock()
	defer store.mu.Unlock()
	if store.cfg == nil {
		store.cfg = Doc{}
	}
	integ, _ := store.cfg["integracao"].(map[string]any)
	if integ == nil {
		integ = map[string]any{}
	}
	integ["activo"], integ["sincronizar"] = true, true
	if ligacaoEmbutida == nil || ligacaoEmbutida.ImplID != lg.ImplID || ligacaoEmbutida.Segredo != lg.Segredo {
		integ["implId"], integ["pastaId"], integ["token"] = lg.ImplID, lg.PastaID, lg.Segredo
	}
	store.cfg["integracao"] = integ
	return store.persistCfg()
}

// GET /api/acesso/pedidos (Administrador): pedidos e código da instituição
func hAcessoPedidos(w http.ResponseWriter, r *http.Request, s *Session) {
	c := lerCfgSync()
	if c.URL == "" || c.Segredo == "" {
		jsonOut(w, 200, map[string]any{"ligado": false, "pedidos": []any{}})
		return
	}
	l, err := lerPedidosNuvem(c)
	if err != nil {
		jsonOut(w, 200, map[string]any{"ligado": true, "erro": err.Error(), "codigo": codigoInstituicao(c.Segredo), "pedidos": []any{}})
		return
	}
	out := make([]map[string]any, 0, len(l))
	for i := len(l) - 1; i >= 0; i-- {
		p := l[i]
		out = append(out, map[string]any{"id": p.ID, "nome": p.Nome, "utilizador": p.Utilizador, "email": p.Email, "telefone": p.Telefone, "cargo": p.Cargo, "local": p.Local,
			"perfilPedido": p.Perfil, "motivo": p.Motivo, "criado": p.Criado, "computador": p.Computador, "estado": p.Estado, "resposta": map[string]any{"por": p.Resposta["por"], "quando": p.Resposta["quando"], "perfil": p.Resposta["perfil"], "motivo": p.Resposta["motivo"]}})
	}
	jsonOut(w, 200, map[string]any{"ligado": true, "codigo": codigoInstituicao(c.Segredo), "pedidos": out})
}

// POST /api/acesso/decidir {id, aprovar, perfil, acessos, unidadeId, motivo} (Administrador)
func hAcessoDecidir(w http.ResponseWriter, r *http.Request, s *Session) {
	var q struct {
		ID, Perfil, UnidadeID, Motivo string
		Aprovar, Maximo               bool
		Acessos                       []string
	}
	if err := readJSON(r, &q, 1<<14); err != nil {
		errOut(w, 400, "Pedido inválido.")
		return
	}
	perfis := map[string]bool{"Administrador": true, "Técnico de RH": true, "Consulta": true}
	if q.Aprovar && !perfis[q.Perfil] {
		q.Perfil = "Consulta"
	}
	if q.Aprovar && (q.Perfil == "Administrador" || q.Maximo) && !s.Maximo {
		errOut(w, 403, "Só o Administrador máximo pode dar o perfil de Administrador.")
		return
	}
	c := lerCfgSync()
	pedidosMu.Lock()
	defer pedidosMu.Unlock()
	l, err := lerPedidosNuvem(c)
	if err != nil {
		errOut(w, 502, err.Error())
		return
	}
	var p *pedidoAcesso
	for i := range l {
		if l[i].ID == q.ID {
			p = &l[i]
		}
	}
	if p == nil || p.Estado != "pendente" {
		errOut(w, 404, "Pedido não encontrado ou já decidido.")
		return
	}
	resp := map[string]any{"por": s.User, "quando": nowISO(), "motivo": strings.TrimSpace(q.Motivo)}
	if q.Aprovar {
		chave, err := chaveCopias()
		if err != nil {
			errOut(w, 500, err.Error())
			return
		}
		pubB, _ := base64.StdEncoding.DecodeString(p.Pub)
		pub, err := ecdh.X25519().NewPublicKey(pubB)
		if err != nil {
			errOut(w, 400, "O pedido tem uma chave inválida.")
			return
		}
		ef, _ := ecdh.X25519().GenerateKey(rand.Reader)
		seg, err := ef.ECDH(pub)
		if err != nil {
			errOut(w, 500, err.Error())
			return
		}
		k := sha256.Sum256(append(seg, []byte("|sgrh-acesso|v1")...))
		cif, err := cifrar(k[:], chave)
		if err != nil {
			errOut(w, 500, err.Error())
			return
		}
		// criar a conta (a palavra-passe é a que a pessoa escolheu; só o hash veio no pedido)
		store.mu.Lock()
		for _, u := range store.cols["utilizadores"] {
			if fmt.Sprint(u["utilizador"]) == p.Utilizador {
				store.mu.Unlock()
				errOut(w, 409, "Já existe uma conta com esse utilizador.")
				return
			}
		}
		id := newID("UT")
		acessos := make([]any, 0, len(q.Acessos))
		for _, a := range q.Acessos {
			acessos = append(acessos, a)
		}
		u := Doc{"id": id, "utilizador": p.Utilizador, "nome": p.Nome, "email": p.Email, "telefone": p.Telefone, "cargo": p.Cargo, "perfil": q.Perfil, "maximo": q.Maximo && s.Maximo,
			"activo": true, "hash": p.Hash, "salt": p.Sal, "iteracoes": float64(210000), "acessos": acessos, "unidadeId": q.UnidadeID, "criadoEm": nowISO(), "criadoPor": s.User, "origem": "pedido de acesso"}
		store.cols["utilizadores"][id] = u
		if err := store.persist("utilizadores"); err != nil {
			delete(store.cols["utilizadores"], id)
			store.mu.Unlock()
			errOut(w, 500, err.Error())
			return
		}
		store.mu.Unlock()
		marcarAlteracaoLocal()
		resp["perfil"] = q.Perfil
		resp["efemera"] = base64.StdEncoding.EncodeToString(ef.PublicKey().Bytes())
		resp["chave"] = base64.StdEncoding.EncodeToString(cif)
		p.Estado = "aprovado"
		audit(s.User, "criar", "utilizadores", id, "Aprovou o pedido de acesso de "+p.Nome+" ("+q.Perfil+")", nil)
	} else {
		p.Estado = "recusado"
		audit(s.User, "recusar acesso", "sistema", "", "Recusou o pedido de acesso de "+p.Nome, nil)
	}
	p.Resposta = resp
	p.Hash, p.Sal = "", "" // o hash já não é preciso na nuvem
	if err := gravarPedidosNuvem(c, l); err != nil {
		errOut(w, 502, err.Error())
		return
	}
	inst := nomeInstituicao()
	if q.Aprovar {
		// a conta nova vai para a nuvem já (para o computador do requerente a receber)
		go func() { _, _ = sincronizar("conta aprovada") }()
		go enviarAviso(c, p.Email, "[SGRH-Marávia] O seu acesso foi aprovado",
			fmt.Sprintf("Caro(a) %s,\n\nO seu pedido de acesso ao SGRH-Marávia (%s) foi aprovado com o perfil «%s».\n\nComo entrar:\n1. Abra o SGRH-Marávia no computador onde fez o pedido.\n2. Clique em «Já fiz um pedido – ver a resposta» (o programa liga-se sozinho).\n3. Entre com o utilizador «%s» e a palavra-passe que escolheu no pedido.\n\nNoutro computador com o programa da instituição, use «Entrar» com a mesma conta.\n%s\nRepartição de Recursos Humanos", p.Nome, inst, q.Perfil, p.Utilizador, ifNotEmpty("\nNota do Administrador: ", q.Motivo)))
	} else {
		go enviarAviso(c, p.Email, "[SGRH-Marávia] Pedido de acesso não aprovado",
			fmt.Sprintf("Caro(a) %s,\n\nO seu pedido de acesso ao SGRH-Marávia (%s) não foi aprovado.%s\n\nSe precisa de acesso, fale directamente com a Repartição de Recursos Humanos.\n\nRepartição de Recursos Humanos", p.Nome, inst, ifNotEmpty("\n\nMotivo: ", q.Motivo)))
	}
	jsonOut(w, 200, map[string]any{"ok": true, "estado": p.Estado})
}

func ifNotEmpty(pfx, v string) string {
	if strings.TrimSpace(v) == "" {
		return ""
	}
	return pfx + strings.TrimSpace(v)
}

// ---------------- Chave de emergência ----------------

type conteudoEmergencia struct {
	ImplID  string `json:"implId"`
	PastaID string `json:"pastaId"`
	Segredo string `json:"segredo"`
	Chave   string `json:"chave"`
	Gerado  string `json:"gerado"`
	Por     string `json:"por"`
	Inst    string `json:"instituicao"`
}

func chaveDeSenha(senha string, sal []byte) []byte {
	k, _ := pbkdf2.Key(sha256.New, senha, sal, 310000, 32)
	return k
}

// POST /api/ligacao/emergencia {senha} (Administrador máximo): devolve o ficheiro (base64) e o código
func hEmergenciaGerar(w http.ResponseWriter, r *http.Request, s *Session) {
	var q struct{ Senha string }
	if err := readJSON(r, &q, 4096); err != nil || len(q.Senha) < 10 {
		errOut(w, 400, "Escolha uma palavra-passe própria para a chave de emergência, com pelo menos 10 caracteres.")
		return
	}
	lg := ligacaoActual()
	c := lerCfgSync()
	if lg == nil || lg.ImplID == "" || c.Pasta == "" || c.Segredo == "" {
		errOut(w, 400, "Este computador ainda não está ligado à nuvem.")
		return
	}
	chave, err := chaveCopias()
	if err != nil {
		errOut(w, 500, err.Error())
		return
	}
	j, _ := json.Marshal(conteudoEmergencia{ImplID: lg.ImplID, PastaID: c.Pasta, Segredo: c.Segredo, Chave: base64.StdEncoding.EncodeToString(chave), Gerado: nowISO(), Por: s.User, Inst: nomeInstituicao()})
	sal := make([]byte, 16)
	_, _ = rand.Read(sal)
	cif, err := cifrar(chaveDeSenha(q.Senha, sal), j)
	if err != nil {
		errOut(w, 500, err.Error())
		return
	}
	b := append(append(append([]byte{}, magicEmerg...), sal...), cif...)
	audit(s.User, "chave de emergência", "sistema", "", "Exportou a chave de emergência da ligação", nil)
	cod := "SGRH-EMERG-" + base64.RawURLEncoding.EncodeToString(b)
	jsonOut(w, 200, map[string]any{"conteudo": base64.StdEncoding.EncodeToString(b), "codigo": cod, "nome": "SGRH-Maravia-chave-de-emergencia-" + time.Now().Format("2006-01-02") + ".sgrhligacao"})
}

// POST /api/ligacao/emergencia/usar {conteudo|codigo, senha} – só no próprio computador. Num computador sem
// contas liga e transfere tudo; num computador com contas, só o Administrador (sessão) a pode usar.
func hEmergenciaUsar(w http.ResponseWriter, r *http.Request) {
	if o := origem(r); o != "127.0.0.1" && o != "::1" {
		errOut(w, 403, "Só no computador onde o programa está instalado.")
		return
	}
	store.mu.RLock()
	n := len(store.cols["utilizadores"])
	store.mu.RUnlock()
	if n > 0 {
		if s := getSession(r); s == nil || s.Perfil != "Administrador" {
			errOut(w, 403, "Este computador já tem contas: entre como Administrador e use a chave de emergência em Sincronização.")
			return
		}
	}
	var q struct{ Conteudo, Codigo, Senha string }
	if err := readJSON(r, &q, 1<<16); err != nil {
		errOut(w, 400, "Pedido inválido.")
		return
	}
	tentEmergMu.Lock()
	tentEmergList = recentesLista(tentEmergList, 15*time.Minute)
	if len(tentEmergList) >= 8 {
		tentEmergMu.Unlock()
		errOut(w, 429, "Demasiadas tentativas. Aguarde 15 minutos.")
		return
	}
	tentEmergList = append(tentEmergList, time.Now())
	tentEmergMu.Unlock()
	var b []byte
	var err error
	if cod := strings.TrimSpace(q.Codigo); cod != "" {
		cod = strings.Join(strings.Fields(cod), "")
		b, err = base64.RawURLEncoding.DecodeString(strings.TrimPrefix(cod, "SGRH-EMERG-"))
	} else {
		b, err = base64.StdEncoding.DecodeString(q.Conteudo)
	}
	if err != nil || len(b) < len(magicEmerg)+16+20 || string(b[:len(magicEmerg)]) != string(magicEmerg) {
		errOut(w, 400, "Isto não é uma chave de emergência do SGRH-Marávia.")
		return
	}
	sal := b[len(magicEmerg) : len(magicEmerg)+16]
	claro, err := decifrar(chaveDeSenha(q.Senha, sal), b[len(magicEmerg)+16:])
	if err != nil {
		time.Sleep(800 * time.Millisecond)
		errOut(w, 403, "Palavra-passe da chave de emergência incorrecta.")
		return
	}
	var ce conteudoEmergencia
	if json.Unmarshal(claro, &ce) != nil || ce.ImplID == "" || ce.PastaID == "" || ce.Segredo == "" {
		errOut(w, 400, "A chave de emergência está incompleta.")
		return
	}
	chave, _ := base64.StdEncoding.DecodeString(ce.Chave)
	if len(chave) != 32 {
		errOut(w, 400, "A chave de emergência está incompleta.")
		return
	}
	if n == 0 {
		_ = os.RemoveAll(syncDir())
	}
	if err := ligarComputador(ligacao{ImplID: ce.ImplID, PastaID: ce.PastaID, Segredo: ce.Segredo}, chave); err != nil {
		errOut(w, 500, err.Error())
		return
	}
	res, err := sincronizar("chave de emergência")
	if err != nil {
		errOut(w, 502, "A ligação foi reposta, mas a sincronização falhou: "+err.Error())
		return
	}
	audit("sistema", "chave de emergência", "sistema", "", "Computador ligado com a chave de emergência (gerada por "+ce.Por+" em "+ce.Gerado+")", nil)
	store.mu.RLock()
	nf, nu := len(store.cols["funcionarios"]), len(store.cols["utilizadores"])
	store.mu.RUnlock()
	jsonOut(w, 200, map[string]any{"ok": true, "funcionarios": nf, "utilizadores": nu, "resumo": res})
}

// ---------------- Computador emprestado ----------------

// POST /api/computador/desligar {confirmar:"DESLIGAR", forcar} – envia o que falta e apaga deste computador
// os dados, as chaves e a ligação. O programa fecha-se no fim.
func hComputadorDesligar(w http.ResponseWriter, r *http.Request, s *Session) {
	var q struct {
		Confirmar string
		Forcar    bool
	}
	if err := readJSON(r, &q, 4096); err != nil || strings.ToUpper(strings.TrimSpace(q.Confirmar)) != "DESLIGAR" {
		errOut(w, 400, "Escreva DESLIGAR para confirmar.")
		return
	}
	c := lerCfgSync()
	if c.Activo && c.URL != "" && c.Pasta != "" {
		if _, err := sincronizar("antes de desligar o computador"); err != nil && !q.Forcar {
			errOut(w, 409, "Não foi possível enviar os dados para a nuvem ("+err.Error()+"). Ligue-se à Internet e tente de novo, ou escolha «Desligar mesmo assim» (perde o que não foi enviado).")
			return
		}
	} else if !q.Forcar {
		errOut(w, 409, "Este computador não está ligado à nuvem: ao desligar, os dados perdem-se. Faça antes uma cópia de segurança, ou escolha «Desligar mesmo assim».")
		return
	}
	audit(s.User, "desligar computador", "sistema", "", "Dados, chaves e ligação apagados deste computador", nil)
	jsonOut(w, 200, map[string]any{"ok": true})
	go func() {
		time.Sleep(700 * time.Millisecond)
		apagarDadosLocais()
		_ = reescreverPrograma(nil) // o programa deixa de levar a ligação
		select {
		case shutdownC <- struct{}{}:
		default:
		}
	}()
}

// apagarDadosLocais remove tudo da pasta de dados excepto o registo do programa
func apagarDadosLocais() {
	ents, err := os.ReadDir(dataDir)
	if err != nil {
		return
	}
	for _, e := range ents {
		if e.Name() == "registo.log" {
			continue
		}
		_ = os.RemoveAll(filepath.Join(dataDir, e.Name()))
	}
	_ = os.RemoveAll(syncDir())
}

// ---------------- 2.6 – A conta é a chave ----------------

var contaNuvemMu sync.Mutex

// contaDaNuvem: quem entra com uma conta da instituição recebe a chave dos dados pela própria conta
// (envelope na nuvem). Se este computador tinha outra chave (por exemplo, uma instalação de teste), os
// dados locais são guardados numa pasta ao lado («dados-anteriores-…») e o computador passa a usar os
// dados da instituição. Devolve true se mudou alguma coisa (chave adoptada ou contas actualizadas).
func contaDaNuvem(login, senha string) (bool, error) {
	contaNuvemMu.Lock()
	defer contaNuvemMu.Unlock()
	lg := ligacaoActual()
	c := lerCfgSync()
	if lg == nil && (c.URL == "" || c.Pasta == "" || c.Segredo == "") {
		return false, nil
	}
	if c.URL == "" || c.Pasta == "" || c.Segredo == "" {
		c = cfgSync{URL: urlDoScript(lg.ImplID), Pasta: lg.PastaID, Segredo: lg.Segredo, Activo: true}
		if u := os.Getenv("SGRH_URL_TESTE"); u != "" {
			c.URL = u
		}
	}
	out, err := pedidoNuvem(c, map[string]any{"accao": "obter", "nome": nomeObjEnvelopes}, time.Minute)
	if err != nil {
		return false, err
	}
	envs := map[string]envelope{}
	if s, _ := out["conteudo"].(string); s != "" {
		if b, err := base64Decode(s); err == nil {
			_ = json.Unmarshal(b, &envs)
		}
	}
	e, ok := envs[idEnvelope(c.Segredo, login)]
	if !ok || e.Apagar {
		return false, nil
	}
	chave, err := abrirEnvelope(e, senha)
	if err != nil || len(chave) != 32 {
		return false, nil
	}
	actual, errK := chaveCopias()
	if errK == nil && bytes.Equal(actual, chave) {
		// mesma chave: só faltava receber as contas
		if _, err := sincronizar("entrada de " + login); err != nil {
			return false, err
		}
		return true, nil
	}
	// chave diferente (ou nenhuma): guardar os dados locais e passar a usar os da instituição
	if errK == nil {
		if err := guardarDadosAnteriores(); err != nil {
			return false, err
		}
	}
	_ = os.RemoveAll(syncDir())
	if err := ligarComputador(ligacao{ImplID: lgImpl(lg, c), PastaID: c.Pasta, Segredo: c.Segredo}, chave); err != nil {
		return false, err
	}
	if _, err := sincronizar("conta " + login + " – dados da instituição"); err != nil {
		return true, err
	}
	audit(login, "computador ligado pela conta", "sistema", "", "O computador recebeu a chave dos dados pela conta do utilizador", nil)
	return true, nil
}

func lgImpl(lg *ligacao, c cfgSync) string {
	if lg != nil && lg.ImplID != "" {
		return lg.ImplID
	}
	return c.URL
}

// guardarDadosAnteriores move os dados deste computador para uma pasta ao lado e recomeça vazio
func guardarDadosAnteriores() error {
	destino := filepath.Join(filepath.Dir(dataDir), "dados-anteriores-"+time.Now().Format("2006-01-02-150405"))
	if err := os.MkdirAll(destino, permDir); err != nil {
		return err
	}
	ents, err := os.ReadDir(dataDir)
	if err != nil {
		return err
	}
	for _, en := range ents {
		if en.Name() == "registo.log" {
			continue
		}
		if err := os.Rename(filepath.Join(dataDir, en.Name()), filepath.Join(destino, en.Name())); err != nil {
			return err
		}
	}
	novo, err := newStore()
	if err != nil {
		return err
	}
	store.mu.Lock()
	store.cols, store.cfg = novo.cols, novo.cfg
	store.mu.Unlock()
	sessMu.Lock()
	sessions = map[string]*Session{}
	sessMu.Unlock()
	return nil
}

// problemaDeChave: a última sincronização falhou porque os dados da nuvem têm outra chave
func problemaDeChave() bool {
	e := lerEstadoSync()
	return strings.Contains(e.UltimoErro, "chave deste computador")
}

func ficheiroPedidosHoje() string { return filepath.Join(dataDir, ".chave", "pedidos-hoje.json") }

func pedidosHojeNesteComputador() int {
	var m map[string]int
	if b, err := os.ReadFile(ficheiroPedidosHoje()); err == nil {
		_ = json.Unmarshal(b, &m)
	}
	return m[time.Now().Format("2006-01-02")]
}

func registarPedidoHoje() {
	hoje := time.Now().Format("2006-01-02")
	m := map[string]int{hoje: pedidosHojeNesteComputador() + 1}
	b, _ := json.Marshal(m)
	_ = os.MkdirAll(filepath.Dir(ficheiroPedidosHoje()), permDir)
	_ = os.WriteFile(ficheiroPedidosHoje(), b, permFile)
}
