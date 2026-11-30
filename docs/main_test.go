package main

// Testes automáticos mínimos (relatórios: secção 10.1 e critério R9):
// autenticação, autorização por perfil, validação, persistência, cópias e restauro.

import (
	"archive/zip"
	"bytes"
	"encoding/json"
	"io"
	"log"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func prepararTeste(t *testing.T) (*httptest.Server, func(user, pass string) *http.Client) {
	t.Helper()
	dataDir = t.TempDir()
	bibDir = t.TempDir()
	logger = log.New(io.Discard, "", 0)
	tentativas = map[string][]time.Time{}
	sessions = map[string]*Session{}
	var err error
	store, err = newStore()
	if err != nil {
		t.Fatal(err)
	}
	ts := httptest.NewServer(seguranca(novoRouter()))
	t.Cleanup(ts.Close)
	cliente := func(user, pass string) *http.Client {
		jar := &cookieJar{c: map[string]*http.Cookie{}}
		c := &http.Client{Jar: jar}
		b, _ := json.Marshal(map[string]string{"utilizador": user, "senha": pass})
		resp, err := c.Post(ts.URL+"/api/entrar", "application/json", bytes.NewReader(b))
		if err != nil {
			t.Fatal(err)
		}
		resp.Body.Close()
		return c
	}
	// configuração inicial (o servidor de teste escuta em 127.0.0.1)
	b, _ := json.Marshal(map[string]any{"utilizador": "admin", "nome": "Administrador", "senha": "senha-forte-1"})
	resp, err := http.Post(ts.URL+"/api/configurar", "application/json", bytes.NewReader(b))
	if err != nil || resp.StatusCode != 200 {
		t.Fatalf("configurar: %v %v", err, resp.StatusCode)
	}
	return ts, cliente
}

type cookieJar struct{ c map[string]*http.Cookie }

func (j *cookieJar) SetCookies(u *url.URL, cs []*http.Cookie) {
	for _, c := range cs {
		j.c[c.Name] = c
	}
}
func (j *cookieJar) Cookies(u *url.URL) []*http.Cookie {
	var out []*http.Cookie
	for _, c := range j.c {
		if c.MaxAge >= 0 {
			out = append(out, c)
		}
	}
	return out
}

func postJSON(t *testing.T, c *http.Client, url string, v any) (int, map[string]any) {
	t.Helper()
	b, _ := json.Marshal(v)
	resp, err := c.Post(url, "application/json", bytes.NewReader(b))
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	var out map[string]any
	rb, _ := io.ReadAll(resp.Body)
	_ = json.Unmarshal(rb, &out)
	return resp.StatusCode, out
}

func TestAutenticacao(t *testing.T) {
	ts, cliente := prepararTeste(t)
	c := cliente("admin", "errada")
	resp, _ := c.Get(ts.URL + "/api/tudo")
	if resp.StatusCode != 401 {
		t.Fatalf("senha errada devia dar 401, deu %d", resp.StatusCode)
	}
	for i := 0; i < 7; i++ {
		cliente("admin", "errada")
	}
	c = cliente("admin", "senha-forte-1")
	resp, _ = c.Get(ts.URL + "/api/tudo")
	if resp.StatusCode != 401 {
		t.Fatalf("após muitas tentativas a conta devia estar bloqueada temporariamente, deu %d", resp.StatusCode)
	}
	// o bloqueio é persistente
	if _, err := os.Stat(filepath.Join(dataDir, "seguranca.json")); err != nil {
		t.Fatal("o registo de tentativas devia ser persistido")
	}
}

func TestAutorizacaoEPrivacidade(t *testing.T) {
	ts, cliente := prepararTeste(t)
	adm := cliente("admin", "senha-forte-1")
	if st, r := postJSON(t, adm, ts.URL+"/api/col/unidades", map[string]any{"nome": "EP1 Teste"}); st != 200 {
		t.Fatalf("criar unidade: %d %v", st, r)
	}
	st, f := postJSON(t, adm, ts.URL+"/api/col/funcionarios", map[string]any{"nome": "FUNCIONÁRIO TESTE", "sexo": "F", "nuit": "123456789", "dataNasc": "1990-05-01"})
	if st != 200 {
		t.Fatalf("criar funcionário: %d %v", st, f)
	}
	postJSON(t, adm, ts.URL+"/api/col/avaliacoes", map[string]any{"funcionarioId": f["id"], "ano": 2025, "final": 17})
	if st, r := postJSON(t, adm, ts.URL+"/api/col/utilizadores", map[string]any{"utilizador": "consulta", "nome": "C", "perfil": "Consulta", "senha": "senha-forte-2"}); st != 200 {
		t.Fatalf("criar utilizador: %d %v", st, r)
	}
	con := cliente("consulta", "senha-forte-2")
	if st, _ := postJSON(t, con, ts.URL+"/api/col/funcionarios", map[string]any{"nome": "X"}); st != 403 {
		t.Fatalf("Consulta não devia poder gravar funcionários (%d)", st)
	}
	resp, _ := con.Get(ts.URL + "/api/tudo")
	var tudo map[string]any
	json.NewDecoder(resp.Body).Decode(&tudo)
	resp.Body.Close()
	fs := tudo["funcionarios"].([]any)
	if len(fs) != 1 {
		t.Fatal("Consulta devia ver a lista de funcionários")
	}
	if _, tem := fs[0].(map[string]any)["nuit"]; tem {
		t.Fatal("o NUIT não devia ser enviado ao perfil Consulta")
	}
	if len(tudo["avaliacoes"].([]any)) != 0 {
		t.Fatal("as avaliações são confidenciais e não deviam ser enviadas ao perfil Consulta")
	}
	if len(tudo["utilizadores"].([]any)) != 0 {
		t.Fatal("a lista de utilizadores só deve ir para o Administrador")
	}
	if st, _ := postJSON(t, con, ts.URL+"/api/col/sugestoes", map[string]any{"titulo": "Ideia", "descricao": "Texto"}); st != 200 {
		t.Fatalf("Consulta devia poder submeter sugestões (%d)", st)
	}
	postJSON(t, adm, ts.URL+"/api/col/sugestoes", map[string]any{"titulo": "Do admin", "descricao": "Texto"})
	r3, _ := con.Get(ts.URL + "/api/col/sugestoes")
	var sgs []map[string]any
	json.NewDecoder(r3.Body).Decode(&sgs)
	r3.Body.Close()
	if len(sgs) != 1 || sgs[0]["criadoPor"] != "consulta" {
		t.Fatalf("Consulta devia ver só as suas sugestões (%d)", len(sgs))
	}
	r2, _ := con.Get(ts.URL + "/api/auditoria")
	if r2.StatusCode != 403 {
		t.Fatal("Consulta não devia ver o registo de actividades")
	}
}

func TestValidacaoEReversao(t *testing.T) {
	ts, cliente := prepararTeste(t)
	adm := cliente("admin", "senha-forte-1")
	casos := []map[string]any{
		{"nome": "A", "dataNasc": "1990-13-45"},
		{"nome": "B", "unidadeId": "U-inexistente"},
		{"nome": "C", "sexo": "X"},
		{"nome": "D", "nivelTSU": 30},
		{"nome": "E", "dataNasc": "2999-01-01"},
		{"sexo": "M"},
	}
	for i, c := range casos {
		if st, _ := postJSON(t, adm, ts.URL+"/api/col/funcionarios", c); st != 400 {
			t.Fatalf("caso %d devia ser rejeitado (400), deu %d", i, st)
		}
	}
	postJSON(t, adm, ts.URL+"/api/col/funcionarios", map[string]any{"nome": "UM", "nuit": "111111111"})
	// lote com um registo inválido: nada deve ser gravado
	st, _ := postJSON(t, adm, ts.URL+"/api/col/funcionarios", []any{map[string]any{"nome": "DOIS"}, map[string]any{"nome": "TRÊS", "nuit": "111111111"}})
	if st != 400 {
		t.Fatalf("NUIT duplicado devia ser rejeitado, deu %d", st)
	}
	if len(store.cols["funcionarios"]) != 1 {
		t.Fatalf("o lote inválido devia ser revertido por inteiro (há %d registos)", len(store.cols["funcionarios"]))
	}
	arr, _ := lerColecao(filepath.Join(dataDir, "funcionarios.json"))
	if len(arr) != 1 {
		t.Fatal("o ficheiro em disco não corresponde ao estado em memória")
	}
}

func TestRecuperacaoBak(t *testing.T) {
	_, cliente := prepararTeste(t)
	_ = cliente
	store.cols["unidades"]["U1"] = Doc{"id": "U1", "nome": "Um"}
	if err := store.persist("unidades"); err != nil {
		t.Fatal(err)
	}
	store.cols["unidades"]["U2"] = Doc{"id": "U2", "nome": "Dois"}
	if err := store.persist("unidades"); err != nil {
		t.Fatal(err)
	}
	os.WriteFile(filepath.Join(dataDir, "unidades.json"), []byte("{danificado"), 0o600)
	ns, err := newStore()
	if err != nil {
		t.Fatal(err)
	}
	if len(ns.cols["unidades"]) != 1 {
		t.Fatalf("devia recuperar a versão .bak (1 unidade), recuperou %d", len(ns.cols["unidades"]))
	}
}

func TestCopiasCifradasERestauro(t *testing.T) {
	ts, cliente := prepararTeste(t)
	adm := cliente("admin", "senha-forte-1")
	postJSON(t, adm, ts.URL+"/api/col/funcionarios", map[string]any{"nome": "ANTES"})
	st, r := postJSON(t, adm, ts.URL+"/api/copias", map[string]any{})
	if st != 200 {
		t.Fatalf("criar cópia: %d %v", st, r)
	}
	b, _ := os.ReadFile(filepath.Join(copiasDir(), r["ficheiro"].(string)))
	if !bytes.HasPrefix(b, magicCopia) || bytes.Contains(b, []byte("ANTES")) {
		t.Fatal("a cópia devia estar cifrada")
	}
	postJSON(t, adm, ts.URL+"/api/col/funcionarios", map[string]any{"nome": "DEPOIS"})
	st, rr := postJSON(t, adm, ts.URL+"/api/restaurar?ficheiro="+r["ficheiro"].(string), map[string]any{})
	if st != 200 {
		t.Fatalf("restaurar: %d %v", st, rr)
	}
	if len(store.cols["funcionarios"]) != 1 {
		t.Fatalf("o restauro devia repor 1 funcionário, há %d", len(store.cols["funcionarios"]))
	}
	// ZIP malicioso com caminho para fora da pasta
	var buf bytes.Buffer
	zw := zip.NewWriter(&buf)
	w1, _ := zw.Create("funcionarios.json")
	w1.Write([]byte("[]"))
	w2, _ := zw.Create("../../fora.txt")
	w2.Write([]byte("x"))
	zw.Close()
	var corpo bytes.Buffer
	mw := multipart.NewWriter(&corpo)
	fw, _ := mw.CreateFormFile("ficheiro", "mal.zip")
	fw.Write(buf.Bytes())
	mw.Close()
	resp, _ := adm.Post(ts.URL+"/api/restaurar", mw.FormDataContentType(), &corpo)
	if resp.StatusCode != 400 {
		t.Fatalf("ZIP com caminho malicioso devia ser rejeitado, deu %d", resp.StatusCode)
	}
	if _, err := os.Stat(filepath.Join(filepath.Dir(dataDir), "fora.txt")); err == nil {
		t.Fatal("ficheiro escrito fora da pasta de dados!")
	}
}

func TestAnexosECaminhos(t *testing.T) {
	ts, cliente := prepararTeste(t)
	adm := cliente("admin", "senha-forte-1")
	_, f := postJSON(t, adm, ts.URL+"/api/col/funcionarios", map[string]any{"nome": "ANEXO"})
	var corpo bytes.Buffer
	mw := multipart.NewWriter(&corpo)
	fw, _ := mw.CreateFormFile("ficheiro", "virus.exe")
	fw.Write([]byte("MZ"))
	mw.Close()
	resp, _ := adm.Post(ts.URL+"/api/anexos/"+f["id"].(string), mw.FormDataContentType(), &corpo)
	if resp.StatusCode != 400 {
		t.Fatal("extensão .exe devia ser recusada")
	}
	r2, _ := adm.Get(ts.URL + "/anexos/..%2f..%2fconfiguracao.json")
	if r2.StatusCode == 200 {
		b, _ := io.ReadAll(r2.Body)
		if strings.Contains(string(b), "instituicao") {
			t.Fatal("travessia de caminho nos anexos")
		}
	}
	if dentroDe("/a/b", "/a/b/../c") || !dentroDe("/a/b", "/a/b/c/d") || dentroDe("/a/b", "/a/bc") {
		t.Fatal("dentroDe incorrecto")
	}
}
