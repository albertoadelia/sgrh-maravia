package main

// SGRH-Marávia 2.7 – Mudar de conta Google (por exemplo, para a conta institucional) sem reinstalar:
// o Administrador máximo indica a nova implementação do script e a nova pasta; o programa testa, copia tudo
// para a conta nova e deixa um aviso cifrado na conta antiga, para os outros computadores passarem
// sozinhos na sincronização seguinte. Autor: Alberto Adélia Manhice

import (
	"encoding/base64"
	"encoding/json"
	"net/http"
	"os"
	"regexp"
	"strings"
	"time"
)

const nomeObjMigracao = "migracao.bin"

type avisoMigracao struct {
	Impl   string `json:"impl"`
	Pasta  string `json:"pasta"`
	Quando string `json:"quando"`
	Por    string `json:"por"`
}

var reIDPasta = regexp.MustCompile(`(?:folders/|id=)([A-Za-z0-9_\-]{10,})`)

func idDaPasta(v string) string {
	v = strings.TrimSpace(v)
	if m := reIDPasta.FindStringSubmatch(v); m != nil {
		return m[1]
	}
	if regexp.MustCompile(`^[A-Za-z0-9_\-]{10,}$`).MatchString(v) {
		return v
	}
	return ""
}

// verificarMigracao: no início de cada sincronização, procura o aviso de mudança na conta actual
func verificarMigracao(c cfgSync) (cfgSync, bool) {
	chave, err := chaveCopias()
	if err != nil {
		return c, false
	}
	out, err := pedidoNuvem(c, map[string]any{"accao": "obter", "nome": nomeObjMigracao}, 30*time.Second)
	if err != nil {
		return c, false
	}
	s, _ := out["conteudo"].(string)
	if s == "" {
		return c, false
	}
	b, err := base64Decode(s)
	if err != nil {
		return c, false
	}
	claro, err := decifrar(chave, b)
	if err != nil {
		return c, false
	}
	var a avisoMigracao
	if json.Unmarshal(claro, &a) != nil || a.Impl == "" || a.Pasta == "" {
		return c, false
	}
	nova := urlDoScript(a.Impl)
	store.mu.RLock()
	integ, _ := store.cfg["integracao"].(map[string]any)
	implAct, _ := integ["implId"].(string)
	store.mu.RUnlock()
	if nova == "" || (nova == c.URL && a.Pasta == c.Pasta) || (urlDoScript(implAct) == nova && a.Pasta == c.Pasta) {
		return c, false
	}
	mudarLigacaoLocal(a.Impl, a.Pasta)
	logger.Println("sincronização: a instituição mudou de conta – este computador passa a usar a conta nova")
	audit("sistema", "mudar de conta", "sistema", "", "Este computador passou para a conta nova da instituição (aviso deixado pelo Administrador máximo)", nil)
	return lerCfgSync(), true
}

func mudarLigacaoLocal(impl, pasta string) {
	store.mu.Lock()
	integ, _ := store.cfg["integracao"].(map[string]any)
	if integ == nil {
		integ = map[string]any{"activo": true, "sincronizar": true}
	}
	if integ["token"] == nil || integ["token"] == "" {
		if l := ligacaoEmbutida; l != nil {
			integ["token"] = l.Segredo
		}
	}
	integ["implId"], integ["pastaId"] = impl, pasta
	delete(integ, "url")
	store.cfg["integracao"] = integ
	_ = store.persistCfg()
	store.mu.Unlock()
	_ = os.RemoveAll(syncDir()) // a conta nova começa do zero: tudo é comparado e enviado de novo
}

// POST /api/sync/migrar {impl, pasta, confirmar}
func hSyncMigrar(w http.ResponseWriter, r *http.Request, s *Session) {
	var q struct {
		Impl, Pasta string
		Confirmar   bool
	}
	if err := readJSON(r, &q, 16<<10); err != nil {
		errOut(w, 400, "Pedido inválido.")
		return
	}
	antiga := lerCfgSync()
	if antiga.URL == "" || antiga.Segredo == "" {
		errOut(w, 400, "Este computador ainda não está ligado à nuvem da instituição.")
		return
	}
	url := urlDoScript(q.Impl)
	pasta := idDaPasta(q.Pasta)
	if url == "" || pasta == "" {
		errOut(w, 400, "Cole a ligação da implementação nova do script e a ligação da pasta nova (ver o LEIA-ME).")
		return
	}
	nova := antiga
	nova.URL, nova.Pasta = url, pasta
	// teste: a conta nova responde e aceita o mesmo segredo
	if _, err := pedidoNuvem(nova, map[string]any{"accao": "obter", "nome": "teste-ligacao.bin"}, 60*time.Second); err != nil {
		errOut(w, 400, "A conta nova não respondeu como esperado: "+limparMensagem(err.Error())+". Confirme que colou o código do script com o mesmo segredo e que a implementação é «Qualquer pessoa».")
		return
	}
	if !q.Confirmar {
		jsonOut(w, 200, map[string]any{"ok": true, "testado": true})
		return
	}
	// 1) trazer tudo da conta antiga
	if _, err := sincronizar("antes de mudar de conta"); err != nil && !strings.Contains(err.Error(), "já está") {
		errOut(w, 502, "A sincronização com a conta actual falhou – a mudança não foi feita: "+limparMensagem(err.Error()))
		return
	}
	// 2) pedidos de acesso pendentes passam para a conta nova
	if l, err := lerPedidosNuvem(antiga); err == nil && len(l) > 0 {
		_ = gravarPedidosNuvem(nova, l)
	}
	// 3) mudar este computador e enviar tudo para a conta nova
	mudarLigacaoLocal(q.Impl, pasta)
	res, err := sincronizar("primeira sincronização na conta nova")
	if err != nil {
		errOut(w, 502, "Os códigos novos ficaram gravados, mas o envio para a conta nova falhou: "+limparMensagem(err.Error())+". Tente «Sincronizar Agora» daqui a pouco.")
		return
	}
	_ = sincronizarEnvelopes(lerCfgSync())
	// 4) aviso cifrado na conta antiga para os outros computadores
	chave, err := chaveCopias()
	if err == nil {
		b, _ := json.Marshal(avisoMigracao{Impl: q.Impl, Pasta: pasta, Quando: nowISO(), Por: s.User})
		if cif, err := cifrar(chave, b); err == nil {
			_, err = pedidoNuvem(antiga, map[string]any{"accao": "guardar", "nome": nomeObjMigracao, "sha": sha256hex(cif), "conteudo": base64.StdEncoding.EncodeToString(cif)}, 60*time.Second)
		}
	}
	if err != nil {
		logger.Println("migração: aviso na conta antiga:", err)
	}
	audit(s.User, "mudar de conta", "sistema", "", "Dados copiados para a conta nova da instituição; aviso deixado na conta antiga", nil)
	jsonOut(w, 200, map[string]any{"ok": true, "resumo": res, "avisoDeixado": err == nil})
}

// GET /api/sync/codigo-segredo – só o Administrador máximo: o segredo partilhado, para preencher o código do
// script numa conta nova (o endereço do script e o ID da pasta continuam escondidos)
func hSyncSegredo(w http.ResponseWriter, r *http.Request, s *Session) {
	c := lerCfgSync()
	if c.Segredo == "" {
		errOut(w, 400, "Este computador ainda não tem a ligação configurada.")
		return
	}
	audit(s.User, "ver código do script", "sistema", "", "Código do script com o segredo, para mudar de conta", nil)
	jsonOut(w, 200, map[string]any{"segredo": c.Segredo})
}
