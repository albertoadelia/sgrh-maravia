package main

// Integração opcional com o Google (Apps Script publicado como aplicação Web):
// sugestões → Google Sheets + notificação por correio electrónico; cópias
// cifradas → pasta privada do Google Drive; verificação de novas versões.
// Nenhum token permanente fica embutido no programa: o endereço e o segredo
// são configurados pelo Administrador (relatório Manus, secções 7 e 8).

import (
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"sort"
	"sync"
	"time"
)

var integMu sync.Mutex

type cfgInteg struct {
	URL, Token        string
	Activo, CopiaAuto bool
	Email             string
}

func lerCfgInteg() cfgInteg {
	store.mu.RLock()
	defer store.mu.RUnlock()
	c := cfgInteg{}
	if m, ok := store.cfg["integracao"].(map[string]any); ok {
		id, _ := m["implId"].(string)
		if id == "" {
			id, _ = m["url"].(string)
		}
		c.URL = urlDoScript(id)
		c.Token, _ = m["token"].(string)
		c.Activo, _ = m["activo"].(bool)
		c.CopiaAuto, _ = m["copiaAutomatica"].(bool)
		c.Email, _ = m["emailNotificacao"].(string)
	}
	return c
}

func chamarScript(c cfgInteg, corpo map[string]any, timeout time.Duration) (map[string]any, error) {
	cs := lerCfgSync()
	cs.Segredo = c.Token
	if cs.URL == "" {
		return nil, fmt.Errorf("a ligação não está configurada (ID de implementação em falta ou inválido)")
	}
	return pedidoNuvem(cs, corpo, timeout)
}

// enviarPendentes envia as sugestões ainda não entregues à folha do Google.
func enviarPendentes() (int, error) {
	integMu.Lock()
	defer integMu.Unlock()
	c := lerCfgInteg()
	if !c.Activo || lerCfgSync().URL == "" {
		return 0, nil
	}
	store.mu.RLock()
	var pend []Doc
	for _, d := range store.cols["sugestoes"] {
		if d["enviada"] != true {
			pend = append(pend, copiaDoc(d))
		}
	}
	inst := ""
	if m, ok := store.cfg["instituicao"].(map[string]any); ok {
		inst = fmt.Sprint(m["sigla"])
	}
	store.mu.RUnlock()
	sort.Slice(pend, func(i, j int) bool { return fmt.Sprint(pend[i]["criadoEm"]) < fmt.Sprint(pend[j]["criadoEm"]) })
	enviadas := 0
	var ultimoErro error
	for _, d := range pend {
		corpo := map[string]any{"accao": "sugestao", "instituicao": inst, "nome": fmt.Sprint(d["id"])}
		for _, k := range []string{"id", "tipo", "modulo", "titulo", "descricao", "prioridade", "email", "criadoPor", "criadoEm"} {
			corpo[k] = d[k]
		}
		corpo["autor"] = d["nome"]
		_, err := chamarScript(c, corpo, 40*time.Second)
		store.mu.Lock()
		if cur := store.cols["sugestoes"][fmt.Sprint(d["id"])]; cur != nil {
			if err != nil {
				cur["erroEnvio"] = err.Error()
				cur["estadoEnvio"] = "Pendente"
				ultimoErro = err
			} else {
				cur["enviada"] = true
				cur["enviadaEm"] = nowISO()
				cur["estadoEnvio"] = "Enviada"
				delete(cur, "erroEnvio")
				enviadas++
			}
			_ = store.persist("sugestoes")
		}
		store.mu.Unlock()
		if err != nil {
			break
		}
	}
	return enviadas, ultimoErro
}

func cicloIntegracao() {
	time.Sleep(30 * time.Second)
	ultimaCopia := time.Time{}
	for {
		_, _ = enviarPendentes()
		c := lerCfgInteg()
		if c.Activo && c.CopiaAuto && time.Since(ultimaCopia) > 24*time.Hour {
			if _, err := enviarCopiaNuvem("automatica"); err == nil {
				ultimaCopia = time.Now()
			} else {
				logger.Println("cópia na nuvem:", err)
				ultimaCopia = time.Now().Add(-20 * time.Hour) // tentar de novo dentro de ~4 h
			}
		}
		time.Sleep(15 * time.Minute)
	}
}

func enviarCopiaNuvem(motivo string) (string, error) {
	c := lerCfgInteg()
	if !c.Activo {
		return "", fmt.Errorf("a ligação remota não está activa")
	}
	nome, err := criarCopia("nuvem", false)
	if err != nil {
		return "", err
	}
	b, err := os.ReadFile(filepath.Join(copiasDir(), nome))
	if err != nil {
		return "", err
	}
	if len(b) > 35<<20 {
		return "", fmt.Errorf("cópia demasiado grande para enviar (%d MB)", len(b)>>20)
	}
	_, err = chamarScript(c, map[string]any{"accao": "copia", "nome": nome, "sha": sha256hex(b), "conteudo": b64(b), "motivo": motivo}, 4*time.Minute)
	if err != nil {
		return "", err
	}
	return nome, nil
}

func hIntegracaoTestar(w http.ResponseWriter, r *http.Request, s *Session) {
	out, err := chamarScript(lerCfgInteg(), map[string]any{"accao": "ping"}, 30*time.Second)
	if err != nil {
		errOut(w, 502, err.Error())
		return
	}
	audit(s.User, "testar integração", "sistema", "", "Ligação ao serviço remoto verificada", nil)
	jsonOut(w, 200, out)
}

func hIntegracaoEnviar(w http.ResponseWriter, r *http.Request, s *Session) {
	n, err := enviarPendentes()
	if err != nil {
		errOut(w, 502, fmt.Sprintf("%d enviada(s); as restantes ficaram pendentes: %v", n, err))
		return
	}
	jsonOut(w, 200, map[string]any{"enviadas": n})
}

func hIntegracaoVersao(w http.ResponseWriter, r *http.Request, s *Session) {
	out, err := chamarScript(lerCfgInteg(), map[string]any{"accao": "versao"}, 30*time.Second)
	if err != nil {
		errOut(w, 502, err.Error())
		return
	}
	out["versaoActual"] = appVersion
	jsonOut(w, 200, out)
}

func hIntegracaoCopia(w http.ResponseWriter, r *http.Request, s *Session) {
	nome, err := enviarCopiaNuvem("manual")
	if err != nil {
		errOut(w, 502, err.Error())
		return
	}
	audit(s.User, "cópia na nuvem", "sistema", "", nome, nil)
	jsonOut(w, 200, map[string]any{"ficheiro": nome})
}
