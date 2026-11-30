package main

// SGRH-Marávia 2.7 – Mensagens quase imediatas (caixa de correio na nuvem), anexos de qualquer formato
// guardados por tempo limitado, editar (15 minutos) e apagar a própria mensagem.
// Autor: Alberto Adélia Manhice

import (
	"encoding/base64"
	"encoding/json"
	"fmt"
	"mime"
	"net/http"
	"os"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
)

const (
	anexoMsgMax  = 25 << 20 // 25 MB por anexo
	anexosMsgMax = 5        // até 5 anexos por mensagem
	editarMsgMin = 15       // minutos para editar
)

func dirAnexosMsg() string { return filepath.Join(dataDir, "mensagens-anexos") }

// diasAnexosMsg: quantos dias os anexos ficam disponíveis (Configuração › Mensagens; por omissão 30)
func diasAnexosMsg() int {
	store.mu.RLock()
	defer store.mu.RUnlock()
	if m, ok := store.cfg["mensagens"].(map[string]any); ok {
		if v, ok := m["diasAnexos"].(float64); ok && v >= 1 && v <= 365 {
			return int(v)
		}
	}
	return 30
}

type anexoMsgEntrada struct {
	Nome  string `json:"nome"`
	Tipo  string `json:"tipo"`
	Dados string `json:"dados"` // base64
}

// chaveDaMensagem abre a chave da mensagem com a chave privada da sessão
func chaveDaMensagem(d Doc, s *Session) ([]byte, error) {
	if len(s.MsgPriv) != 32 {
		return nil, fmt.Errorf("sessão sem chave de mensagens")
	}
	var ch map[string]map[string]any
	if b, err := json.Marshal(d["chaves"]); err == nil {
		_ = json.Unmarshal(b, &ch)
	}
	t := ch[s.User]
	if t == nil {
		return nil, fmt.Errorf("sem acesso a esta mensagem")
	}
	return abrirPara(s.MsgPriv, t)
}

// prepararAnexosMsg cifra cada anexo com a chave da mensagem e guarda-o localmente
func prepararAnexosMsg(id string, chave []byte, ent []anexoMsgEntrada) ([]any, error) {
	if len(ent) > anexosMsgMax {
		return nil, fmt.Errorf("no máximo %d anexos por mensagem", anexosMsgMax)
	}
	if len(ent) == 0 {
		return nil, nil
	}
	_ = os.MkdirAll(dirAnexosMsg(), permDir)
	expira := time.Now().AddDate(0, 0, diasAnexosMsg()).Format("2006-01-02")
	var out []any
	for i, a := range ent {
		b, err := base64.StdEncoding.DecodeString(a.Dados)
		if err != nil {
			return nil, fmt.Errorf("anexo «%s» inválido", a.Nome)
		}
		if len(b) > anexoMsgMax {
			return nil, fmt.Errorf("o anexo «%s» tem mais de 25 MB", a.Nome)
		}
		cif, err := cifrar(chave, b)
		if err != nil {
			return nil, err
		}
		loc := fmt.Sprintf("%s-%d.bin", id, i)
		if err := os.WriteFile(filepath.Join(dirAnexosMsg(), loc), cif, permFile); err != nil {
			return nil, err
		}
		nome := nomeSeguro.ReplaceAllString(filepath.Base(a.Nome), "_")
		if nome == "" {
			nome = fmt.Sprintf("anexo-%d", i+1)
		}
		tipo := a.Tipo
		if tipo == "" {
			tipo = mime.TypeByExtension(strings.ToLower(filepath.Ext(nome)))
		}
		out = append(out, map[string]any{"nome": nome, "tipo": tipo, "tam": len(b), "local": loc, "expira": expira})
	}
	return out, nil
}

// enviarAnexosMsgNuvem envia os anexos cifrados (para os outros computadores os poderem abrir) e depois
// actualiza a mensagem e as caixas de correio
func enviarAnexosMsgNuvem(id string) {
	c := lerCfgSync()
	if !c.Activo || c.URL == "" || c.Pasta == "" {
		return
	}
	chave, err := chaveCopias()
	if err != nil {
		return
	}
	store.mu.RLock()
	d := copiaDoc(store.cols["mensagens"][id])
	store.mu.RUnlock()
	if d == nil {
		return
	}
	lst, _ := d["anexos"].([]any)
	mudou := false
	for _, x := range lst {
		a, _ := x.(map[string]any)
		if a == nil || a["obj"] != nil {
			continue
		}
		b, err := os.ReadFile(filepath.Join(dirAnexosMsg(), fmt.Sprint(a["local"])))
		if err != nil {
			continue
		}
		obj := "msg-" + nomeObjecto()
		partes, err := guardarObjecto(c, chave, obj, b)
		if err != nil {
			logger.Println("anexo de mensagem:", err)
			continue
		}
		a["obj"], a["partes"] = obj, partes
		mudou = true
	}
	if !mudou {
		return
	}
	store.mu.Lock()
	if cur := store.cols["mensagens"][id]; cur != nil {
		cur["anexos"] = lst
		cur["actualizadoEm"] = nowISO()
		_ = store.persist("mensagens")
		d = copiaDoc(cur)
	}
	store.mu.Unlock()
	marcarAlteracaoLocal()
	caixaEnviar(d)
}

// GET /api/mensagens/{id}/anexos/{n}: abre o anexo (transfere-o da nuvem se ainda não estiver neste computador)
func hMensagemAnexo(w http.ResponseWriter, r *http.Request, s *Session) {
	id := r.PathValue("id")
	n, _ := strconv.Atoi(r.PathValue("n"))
	store.mu.RLock()
	d := copiaDoc(store.cols["mensagens"][id])
	store.mu.RUnlock()
	if d == nil || !destinatario(d, s.User) {
		errOut(w, 404, "Mensagem inexistente.")
		return
	}
	lst, _ := d["anexos"].([]any)
	if n < 0 || n >= len(lst) {
		errOut(w, 404, "Anexo inexistente.")
		return
	}
	a, _ := lst[n].(map[string]any)
	if a == nil || a["expirado"] == true || (fmt.Sprint(a["expira"]) != "" && fmt.Sprint(a["expira"]) < time.Now().Format("2006-01-02")) {
		errOut(w, 410, "Este anexo já não está disponível (passou o prazo de guarda).")
		return
	}
	k, err := chaveDaMensagem(d, s)
	if err != nil {
		errOut(w, 403, "Não pode abrir este anexo nesta conta.")
		return
	}
	loc := filepath.Join(dirAnexosMsg(), filepath.Base(fmt.Sprint(a["local"])))
	cif, err := os.ReadFile(loc)
	if err != nil {
		c := lerCfgSync()
		ck, err2 := chaveCopias()
		if a["obj"] == nil || err2 != nil || c.URL == "" {
			errOut(w, 404, "O anexo ainda não chegou a este computador. Tente dentro de instantes.")
			return
		}
		p, _ := a["partes"].(float64)
		cif, err = obterObjecto(c, ck, fmt.Sprint(a["obj"]), int(p))
		if err != nil {
			errOut(w, 502, "Não foi possível transferir o anexo: "+limparMensagem(err.Error()))
			return
		}
		_ = os.MkdirAll(dirAnexosMsg(), permDir)
		_ = os.WriteFile(loc, cif, permFile)
	}
	claro, err := decifrar(k, cif)
	if err != nil {
		errOut(w, 500, "Anexo danificado.")
		return
	}
	tipo := fmt.Sprint(a["tipo"])
	if tipo == "" || tipo == "<nil>" {
		tipo = "application/octet-stream"
	}
	disp := "inline"
	if r.URL.Query().Get("baixar") == "1" {
		disp = "attachment"
	}
	w.Header().Set("Content-Type", tipo)
	w.Header().Set("Content-Disposition", mime.FormatMediaType(disp, map[string]string{"filename": fmt.Sprint(a["nome"])}))
	w.Header().Set("X-Content-Type-Options", "nosniff")
	_, _ = w.Write(claro)
}

// POST /api/mensagens/{id}/editar {texto}: só o autor, nos primeiros 15 minutos
func hMensagemEditar(w http.ResponseWriter, r *http.Request, s *Session) {
	var q struct{ Texto string }
	if err := readJSON(r, &q, 256<<10); err != nil || strings.TrimSpace(q.Texto) == "" {
		errOut(w, 400, "Escreva o novo texto.")
		return
	}
	id := r.PathValue("id")
	store.mu.Lock()
	d := store.cols["mensagens"][id]
	if d == nil || fmt.Sprint(d["de"]) != s.User || d["apagada"] == true {
		store.mu.Unlock()
		errOut(w, 403, "Só pode editar as suas mensagens.")
		return
	}
	quando, _ := time.ParseInLocation("2006-01-02T15:04:05", fmt.Sprint(d["quando"]), time.Local)
	if time.Since(quando) > editarMsgMin*time.Minute {
		store.mu.Unlock()
		errOut(w, 400, "Só se pode editar nos primeiros 15 minutos depois de enviar.")
		return
	}
	k, err := chaveDaMensagem(d, s)
	if err != nil {
		store.mu.Unlock()
		errOut(w, 403, err.Error())
		return
	}
	var corpo map[string]any
	if cb, err := base64.StdEncoding.DecodeString(fmt.Sprint(d["cif"])); err == nil {
		if claro, err := decifrar(k, cb); err == nil {
			_ = json.Unmarshal(claro, &corpo)
		}
	}
	if corpo == nil {
		corpo = map[string]any{}
	}
	corpo["texto"] = strings.TrimSpace(q.Texto)
	b, _ := json.Marshal(corpo)
	cif, err := cifrar(k, b)
	if err != nil {
		store.mu.Unlock()
		errOut(w, 500, err.Error())
		return
	}
	d["cif"] = base64.StdEncoding.EncodeToString(cif)
	d["editadaEm"] = nowISO()
	d["actualizadoEm"] = nowISO()
	_ = store.persist("mensagens")
	cp := copiaDoc(d)
	store.mu.Unlock()
	marcarAlteracaoLocal()
	go caixaEnviar(cp)
	jsonOut(w, 200, map[string]any{"ok": true})
}

// POST /api/mensagens/{id}/apagar: o autor apaga para todos (o conteúdo e os anexos desaparecem)
func hMensagemApagar(w http.ResponseWriter, r *http.Request, s *Session) {
	id := r.PathValue("id")
	store.mu.Lock()
	d := store.cols["mensagens"][id]
	if d == nil || fmt.Sprint(d["de"]) != s.User {
		store.mu.Unlock()
		errOut(w, 403, "Só pode apagar as suas mensagens.")
		return
	}
	if lst, ok := d["anexos"].([]any); ok {
		for _, x := range lst {
			if a, _ := x.(map[string]any); a != nil {
				_ = os.Remove(filepath.Join(dirAnexosMsg(), filepath.Base(fmt.Sprint(a["local"]))))
			}
		}
	}
	d["apagada"] = true
	d["cif"] = ""
	d["chaves"] = map[string]any{}
	d["anexos"] = []any{}
	d["apagadaEm"] = nowISO()
	d["actualizadoEm"] = nowISO()
	_ = store.persist("mensagens")
	cp := copiaDoc(d)
	store.mu.Unlock()
	audit(s.User, "apagar mensagem", "mensagens", id, "Mensagem apagada pelo autor", nil)
	marcarAlteracaoLocal()
	go caixaEnviar(cp)
	jsonOut(w, 200, map[string]any{"ok": true})
}

// GET /api/mensagens/novas: verificação leve (para o aviso sonoro e o contador) – não abre o conteúdo
func hMensagensNovas(w http.ResponseWriter, r *http.Request, s *Session) {
	store.mu.RLock()
	n, ult := 0, ""
	for _, d := range store.cols["mensagens"] {
		if !destinatario(d, s.User) {
			continue
		}
		if a := fmt.Sprint(d["actualizadoEm"]); a > ult {
			ult = a
		}
		if fmt.Sprint(d["de"]) == s.User || d["apagada"] == true {
			continue
		}
		l, _ := d["lidas"].(map[string]any)
		if l[s.User] == nil {
			n++
		}
	}
	store.mu.RUnlock()
	jsonOut(w, 200, map[string]any{"naoLidas": n, "ultima": ult})
}

// ---------------- Caixa de correio na nuvem (entrega em segundos) ----------------

var caixaMu sync.Mutex

func nomeCaixa(login string) string {
	return "caixa-" + sha256hex([]byte("sgrh-caixa|" + strings.ToLower(login)))[:24] + ".bin"
}

func lerCaixa(c cfgSync, chave []byte, login string) (map[string]Doc, error) {
	out, err := pedidoNuvem(c, map[string]any{"accao": "obter", "nome": nomeCaixa(login)}, 40*time.Second)
	if err != nil {
		return nil, err
	}
	cx := map[string]Doc{}
	if s, _ := out["conteudo"].(string); s != "" {
		if b, err := base64Decode(s); err == nil {
			if claro, err := decifrar(chave, b); err == nil {
				_ = json.Unmarshal(claro, &cx)
			}
		}
	}
	return cx, nil
}

// caixaEnviar põe (ou actualiza) a mensagem na caixa de cada participante. A sincronização geral continua a
// levar tudo; a caixa só torna a entrega mais rápida.
func caixaEnviar(d Doc) {
	if d == nil {
		return
	}
	c := lerCfgSync()
	if !c.Activo || c.URL == "" || c.Pasta == "" {
		return
	}
	chave, err := chaveCopias()
	if err != nil {
		return
	}
	logins := map[string]bool{fmt.Sprint(d["de"]): true}
	if l, ok := d["para"].([]any); ok {
		for _, x := range l {
			logins[fmt.Sprint(x)] = true
		}
	}
	caixaMu.Lock()
	defer caixaMu.Unlock()
	lim := time.Now().AddDate(0, 0, -14).Format("2006-01-02")
	for login := range logins {
		cx, err := lerCaixa(c, chave, login)
		if err != nil {
			return // sem Internet: a sincronização geral trata do resto
		}
		cx[fmt.Sprint(d["id"])] = d
		// fica só o recente (14 dias, até 300 mensagens)
		ids := make([]string, 0, len(cx))
		for k, v := range cx {
			if fmt.Sprint(v["quando"]) < lim {
				delete(cx, k)
				continue
			}
			ids = append(ids, k)
		}
		if len(ids) > 300 {
			sort.Slice(ids, func(i, j int) bool { return fmt.Sprint(cx[ids[i]]["quando"]) > fmt.Sprint(cx[ids[j]]["quando"]) })
			for _, k := range ids[300:] {
				delete(cx, k)
			}
		}
		b, _ := json.Marshal(cx)
		cif, err := cifrar(chave, b)
		if err != nil {
			return
		}
		_, _ = pedidoNuvem(c, map[string]any{"accao": "guardar", "nome": nomeCaixa(login), "sha": sha256hex(cif), "conteudo": base64.StdEncoding.EncodeToString(cif)}, 40*time.Second)
	}
}

// caixaReceber junta à base local as mensagens novas ou alteradas da caixa de um utilizador
func caixaReceber(login string) int {
	c := lerCfgSync()
	if !c.Activo || c.URL == "" || c.Pasta == "" {
		return 0
	}
	chave, err := chaveCopias()
	if err != nil {
		return 0
	}
	cx, err := lerCaixa(c, chave, login)
	if err != nil || len(cx) == 0 {
		return 0
	}
	n := 0
	store.mu.Lock()
	for id, d := range cx {
		if d == nil || !destinatario(d, login) {
			continue
		}
		cur := store.cols["mensagens"][id]
		if cur == nil || fmt.Sprint(cur["actualizadoEm"]) < fmt.Sprint(d["actualizadoEm"]) {
			if cur != nil { // juntar as confirmações de leitura das duas versões
				if la, _ := cur["lidas"].(map[string]any); la != nil {
					lb, _ := d["lidas"].(map[string]any)
					if lb == nil {
						lb = map[string]any{}
					}
					for k, v := range la {
						if lb[k] == nil {
							lb[k] = v
						}
					}
					d["lidas"] = lb
				}
			}
			store.cols["mensagens"][id] = d
			n++
		}
	}
	if n > 0 {
		_ = store.persist("mensagens")
	}
	store.mu.Unlock()
	return n
}

// cicloCaixa: de 20 em 20 segundos para quem esteve activo nos últimos 3 minutos, de 3 em 3 minutos para os restantes
func cicloCaixa() {
	time.Sleep(20 * time.Second)
	ultimo := map[string]time.Time{}
	for {
		time.Sleep(10 * time.Second)
		if nuvemOcupada() {
			continue
		}
		activos := map[string]time.Time{}
		sessMu.Lock()
		for _, s := range sessions {
			if time.Now().Before(s.Expires) && time.Since(s.Visto) < 6*time.Hour {
				if s.Visto.After(activos[s.User]) {
					activos[s.User] = s.Visto
				}
			}
		}
		sessMu.Unlock()
		for login, visto := range activos {
			// 2.8 – menos pedidos à nuvem: 20 s com a pessoa activa, 3 min no resto (limites gratuitos)
			intervalo := 3 * time.Minute
			if time.Since(visto) < 3*time.Minute {
				intervalo = 20 * time.Second
			}
			if time.Since(ultimo[login]) < intervalo {
				continue
			}
			ultimo[login] = time.Now()
			caixaReceber(login)
		}
	}
}

// limparAnexosMsg: uma vez por dia apaga deste computador os anexos que passaram o prazo
func limparAnexosMsg() {
	for {
		hoje := time.Now().Format("2006-01-02")
		mud := false
		store.mu.Lock()
		for _, d := range store.cols["mensagens"] {
			lst, _ := d["anexos"].([]any)
			for _, x := range lst {
				a, _ := x.(map[string]any)
				if a == nil || a["expirado"] == true || fmt.Sprint(a["expira"]) >= hoje {
					continue
				}
				_ = os.Remove(filepath.Join(dirAnexosMsg(), filepath.Base(fmt.Sprint(a["local"]))))
				a["expirado"] = true
				mud = true
			}
		}
		if mud {
			_ = store.persist("mensagens")
		}
		store.mu.Unlock()
		time.Sleep(12 * time.Hour)
	}
}
