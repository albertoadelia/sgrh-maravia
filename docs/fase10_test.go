package main

// Testes da 2.5: pedir acesso, chave de emergência, mensagens privadas, biblioteca e cabeçalho do .exe.

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"io"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func multipartWriter(b *bytes.Buffer) *multipart.Writer { return multipart.NewWriter(b) }

func novoCliente() *http.Client { return &http.Client{Jar: &cookieJar{c: map[string]*http.Cookie{}}} }

func entrar(t *testing.T, base, u, p string) *http.Client {
	t.Helper()
	c := novoCliente()
	st, out := postJSON(t, c, base+"/api/entrar", map[string]string{"utilizador": u, "senha": p})
	if st != 200 {
		t.Fatalf("entrar %s: %d %v", u, st, out)
	}
	return c
}

func getJSON(t *testing.T, c *http.Client, url string) (int, map[string]any) {
	t.Helper()
	resp, err := c.Get(url)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	var out map[string]any
	b, _ := io.ReadAll(resp.Body)
	_ = json.Unmarshal(b, &out)
	return resp.StatusCode, out
}

// abre um «computador» com servidor HTTP próprio
func abrirComputador(t *testing.T, dir string, chave []byte, segredo string, comChave bool) *httptest.Server {
	t.Helper()
	computador(t, dir, chave, segredo)
	if !comChave {
		_ = os.Remove(filepath.Join(dir, ".chave", "copias.key"))
	}
	tentativas = map[string][]time.Time{}
	return httptest.NewServer(seguranca(novoRouter()))
}

func TestPedidoDeAcessoEChaveDeEmergencia(t *testing.T) {
	const segredo = "segredo-de-teste-fase10"
	srv := novoServicoSimulado(segredo)
	nuvem := httptest.NewServer(srv)
	defer nuvem.Close()
	t.Setenv("SGRH_URL_TESTE", nuvem.URL)
	chave := bytes.Repeat([]byte{5}, 32)
	novoDir := func() string {
		d, _ := os.MkdirTemp("", "sgrh-f10-")
		t.Cleanup(func() { time.Sleep(300 * time.Millisecond); _ = os.RemoveAll(d) })
		return d
	}
	dirA, dirB, dirC := novoDir(), novoDir(), novoDir()

	// A: computador do Administrador máximo
	tsA := abrirComputador(t, dirA, chave, segredo, true)
	b, _ := json.Marshal(map[string]any{"utilizador": "chefe", "nome": "Chefe da Repartição", "senha": "senha-forte-1"})
	if resp, err := http.Post(tsA.URL+"/api/configurar", "application/json", bytes.NewReader(b)); err != nil || resp.StatusCode != 200 {
		t.Fatalf("configurar A: %v", err)
	}
	if _, err := sincronizar("A inicial"); err != nil {
		t.Fatalf("sincronizar A: %v", err)
	}
	cA := entrar(t, tsA.URL, "chefe", "senha-forte-1")
	_, pa := getJSON(t, cA, tsA.URL+"/api/acesso/pedidos")
	codigo, _ := pa["codigo"].(string)
	if len(codigo) != 6 || codigo != codigoInstituicao(segredo) {
		t.Fatalf("código da instituição: %v", pa)
	}
	// chave de emergência
	st, em := postJSON(t, cA, tsA.URL+"/api/ligacao/emergencia", map[string]string{"senha": "palavra-emergencia-1"})
	if st != 200 || em["codigo"] == nil {
		t.Fatalf("gerar chave de emergência: %d %v", st, em)
	}
	if strings.Contains(string(mustB64(t, em["conteudo"].(string))), segredo) {
		t.Fatal("a chave de emergência leva o segredo em claro")
	}
	tsA.Close()

	// B: computador novo da pessoa que pede acesso (tem a ligação mas não a chave dos dados)
	tsB := abrirComputador(t, dirB, chave, segredo, false)
	cB := novoCliente()
	st, out := postJSON(t, cB, tsB.URL+"/api/acesso/pedir", map[string]string{"nome": "Ma", "utilizador": "maria.banda", "email": "maria@exemplo.co.mz", "senha": "minha-senha-9"})
	if st != 400 {
		t.Fatalf("nome curto devia ser recusado: %d %v", st, out)
	}
	st, out = postJSON(t, cB, tsB.URL+"/api/acesso/pedir", map[string]string{"nome": "Maria João Banda", "utilizador": "maria.banda", "email": "maria@exemplo.co.mz", "senha": "minha-senha-9", "codigo": codigo, "perfil": "Técnico de RH", "telefone": "+258 84 000 0000", "motivo": "Trabalho na Repartição de RH"})
	if st != 200 {
		t.Fatalf("pedir acesso: %d %v", st, out)
	}
	if bytes.Contains(srv.objectos[nomeObjPedidos], []byte("maria")) {
		t.Fatal("o pedido foi para a nuvem sem cifra")
	}
	recebeu := func() bool {
		srv.mu.Lock()
		defer srv.mu.Unlock()
		_, ok := srv.objectos["_aviso_maria@exemplo.co.mz"]
		return ok
	}
	for i := 0; i < 40 && !recebeu(); i++ {
		time.Sleep(50 * time.Millisecond)
	}
	if !recebeu() {
		t.Fatal("a pessoa não recebeu o aviso de recepção")
	}
	_, e := postJSON(t, cB, tsB.URL+"/api/acesso/estado", nil)
	if e["estado"] != "pendente" {
		t.Fatalf("estado devia ser pendente: %v", e)
	}
	tsB.Close()

	// A aprova
	tsA = abrirComputador(t, dirA, chave, segredo, true)
	cA = entrar(t, tsA.URL, "chefe", "senha-forte-1")
	_, pa = getJSON(t, cA, tsA.URL+"/api/acesso/pedidos")
	ps, _ := pa["pedidos"].([]any)
	if len(ps) != 1 {
		t.Fatalf("pedidos: %v", pa)
	}
	id := ps[0].(map[string]any)["id"].(string)
	st, out = postJSON(t, cA, tsA.URL+"/api/acesso/decidir", map[string]any{"id": id, "aprovar": true, "perfil": "Técnico de RH"})
	if st != 200 {
		t.Fatalf("decidir: %d %v", st, out)
	}
	var errS error
	for i := 0; i < 60; i++ {
		time.Sleep(100 * time.Millisecond)
		if _, errS = sincronizar("A depois de aprovar"); errS == nil || !strings.Contains(errS.Error(), "a decorrer") {
			break
		}
	}
	if errS != nil {
		t.Fatalf("sincronizar A2: %v", errS)
	}
	tsA.Close()

	// B recebe a chave e a conta e entra com a palavra-passe que escolheu
	tsB = abrirComputador(t, dirB, chave, segredo, false)
	_ = os.Remove(filepath.Join(dirB, ".chave", "copias.key"))
	cB = novoCliente()
	st, e = postJSON(t, cB, tsB.URL+"/api/acesso/estado", nil)
	if st != 200 || e["estado"] != "aprovado" {
		t.Fatalf("estado depois de aprovar: %d %v", st, e)
	}
	k, _ := os.ReadFile(filepath.Join(dirB, ".chave", "copias.key"))
	if !bytes.Equal(k, chave) {
		t.Fatal("o computador B não recebeu a chave certa")
	}
	entrar(t, tsB.URL, "maria.banda", "minha-senha-9")
	tsB.Close()

	// C: computador vazio ligado com a chave de emergência
	dataDir = dirC
	bibDir = filepath.Join(dirC, "Biblioteca")
	sessions = map[string]*Session{}
	var err error
	store, err = newStore()
	if err != nil {
		t.Fatal(err)
	}
	ligacaoEmbutida = nil
	tsC := httptest.NewServer(seguranca(novoRouter()))
	defer tsC.Close()
	st, out = postJSON(t, novoCliente(), tsC.URL+"/api/ligacao/emergencia/usar", map[string]string{"conteudo": em["conteudo"].(string), "senha": "errada-errada"})
	if st != 403 {
		t.Fatalf("palavra-passe errada devia ser recusada: %d %v", st, out)
	}
	st, out = postJSON(t, novoCliente(), tsC.URL+"/api/ligacao/emergencia/usar", map[string]string{"codigo": em["codigo"].(string), "senha": "palavra-emergencia-1"})
	if st != 200 {
		t.Fatalf("usar a chave de emergência: %d %v", st, out)
	}
	if n, _ := out["utilizadores"].(float64); n < 2 {
		t.Fatalf("o computador C devia receber as duas contas: %v", out)
	}
	entrar(t, tsC.URL, "chefe", "senha-forte-1")
	tsC.Close()

	// D: instalação de teste com outra chave e conta própria – a conta da instituição traz a chave e os dados
	dirD := novoDir()
	outraChave := bytes.Repeat([]byte{9}, 32)
	tsD := abrirComputador(t, dirD, outraChave, segredo, true)
	defer tsD.Close()
	bd, _ := json.Marshal(map[string]any{"utilizador": "teste", "nome": "Conta de Teste", "senha": "senha-teste-1"})
	if resp, err := http.Post(tsD.URL+"/api/configurar", "application/json", bytes.NewReader(bd)); err != nil || resp.StatusCode != 200 {
		t.Fatalf("configurar D: %v", err)
	}
	_, _ = sincronizar("D com outra chave") // falha: a nuvem tem outra chave
	entrar(t, tsD.URL, "maria.banda", "minha-senha-9")
	kD, _ := os.ReadFile(filepath.Join(dirD, ".chave", "copias.key"))
	if !bytes.Equal(kD, chave) {
		t.Fatal("o computador D devia passar a usar a chave da instituição")
	}
	ants, _ := filepath.Glob(filepath.Join(filepath.Dir(dirD), filepath.Base(dirD)+"*"))
	velhas, _ := filepath.Glob(filepath.Join(filepath.Dir(dirD), "dados-anteriores-*"))
	if len(velhas) == 0 {
		t.Fatalf("os dados anteriores deviam ficar guardados (%v)", ants)
	}
	for _, v := range velhas {
		_ = os.RemoveAll(v)
	}
}

func mustB64(t *testing.T, s string) []byte {
	b, err := base64.StdEncoding.DecodeString(s)
	if err != nil {
		t.Fatal(err)
	}
	return b
}

func TestMensagensPrivadas(t *testing.T) {
	ts, _ := prepararTeste(t)
	admin := entrar(t, ts.URL, "admin", "senha-forte-1")
	for _, u := range []map[string]any{{"utilizador": "tecnico", "nome": "Técnica Ana", "perfil": "Técnico de RH", "senha": "senha-tecnico-1", "activo": true}, {"utilizador": "outro", "nome": "Outro Utilizador", "perfil": "Administrador", "senha": "senha-outro-1", "activo": true}} {
		if st, out := postJSON(t, admin, ts.URL+"/api/col/utilizadores", u); st != 200 {
			t.Fatalf("criar %v: %d %v", u["utilizador"], st, out)
		}
	}
	tec := entrar(t, ts.URL, "tecnico", "senha-tecnico-1")
	outro := entrar(t, ts.URL, "outro", "senha-outro-1")
	admin = entrar(t, ts.URL, "admin", "senha-forte-1")
	st, out := postJSON(t, admin, ts.URL+"/api/mensagens", map[string]any{"para": []string{"tecnico"}, "texto": "Mensagem confidencial sobre o processo 42"})
	if st != 200 {
		t.Fatalf("enviar: %d %v", st, out)
	}
	// nada em claro no disco
	b, _ := os.ReadFile(filepath.Join(dataDir, "mensagens.json"))
	if bytes.Contains(b, []byte("confidencial")) {
		t.Fatal("a mensagem ficou gravada em claro")
	}
	_, l := getJSON(t, tec, ts.URL+"/api/mensagens")
	ms, _ := l["mensagens"].([]any)
	if len(ms) != 1 || ms[0].(map[string]any)["texto"] != "Mensagem confidencial sobre o processo 42" || l["naoLidas"].(float64) != 1 {
		t.Fatalf("o destinatário não lê a mensagem: %v", l)
	}
	_, l = getJSON(t, outro, ts.URL+"/api/mensagens")
	if ms, _ := l["mensagens"].([]any); len(ms) != 0 {
		t.Fatalf("outro Administrador não pode ver a mensagem: %v", l)
	}
	_, tudo := getJSON(t, outro, ts.URL+"/api/tudo")
	if ms, _ := tudo["mensagens"].([]any); len(ms) != 0 {
		t.Fatal("as mensagens não podem sair em /api/tudo")
	}
	if st, _ := postJSON(t, outro, ts.URL+"/api/col/mensagens", map[string]any{"de": "admin", "para": []string{"tecnico"}}); st == 200 {
		t.Fatal("não se pode escrever mensagens pela colecção")
	}
	// orientação a todos só para Administradores
	if st, _ := postJSON(t, tec, ts.URL+"/api/mensagens", map[string]any{"todos": true, "texto": "x"}); st != 403 {
		t.Fatal("um Técnico não envia orientações a todos")
	}
	if st, _ := postJSON(t, admin, ts.URL+"/api/mensagens", map[string]any{"todos": true, "orientacao": true, "texto": "Reunião amanhã às 8 horas"}); st != 200 {
		t.Fatal("orientação a todos falhou")
	}
	_, l = getJSON(t, outro, ts.URL+"/api/mensagens")
	if ms, _ := l["mensagens"].([]any); len(ms) != 1 || ms[0].(map[string]any)["orientacao"] != true {
		t.Fatalf("a orientação devia chegar a todos: %v", l)
	}
	// mudar a palavra-passe mantém as mensagens legíveis
	if st, out := postJSON(t, tec, ts.URL+"/api/senha", map[string]string{"actual": "senha-tecnico-1", "nova": "nova-senha-tec-2"}); st != 200 {
		t.Fatalf("mudar palavra-passe: %d %v", st, out)
	}
	tec = entrar(t, ts.URL, "tecnico", "nova-senha-tec-2")
	_, l = getJSON(t, tec, ts.URL+"/api/mensagens")
	ms, _ = l["mensagens"].([]any)
	if len(ms) != 2 || ms[0].(map[string]any)["texto"] == nil {
		t.Fatalf("depois de mudar a palavra-passe as mensagens deviam abrir: %v", l)
	}
	// presença
	resp, err := tec.Get(ts.URL + "/api/presenca")
	if err != nil {
		t.Fatal(err)
	}
	var pres []map[string]any
	_ = json.NewDecoder(resp.Body).Decode(&pres)
	resp.Body.Close()
	if len(pres) < 2 {
		t.Fatalf("presença: %v", pres)
	}
}

func TestBibliotecaActualizar(t *testing.T) {
	ts, _ := prepararTeste(t)
	admin := entrar(t, ts.URL, "admin", "senha-forte-1")
	envia := func(campos map[string]string, ficheiro string) int {
		var buf bytes.Buffer
		w := multipartWriter(&buf)
		for k, v := range campos {
			_ = w.WriteField(k, v)
		}
		if ficheiro != "" {
			fw, _ := w.CreateFormFile("ficheiro", ficheiro)
			fw.Write([]byte("%PDF-1.4 teste " + ficheiro))
		}
		w.Close()
		resp, err := admin.Post(ts.URL+"/api/biblioteca", w.FormDataContentType(), &buf)
		if err != nil {
			t.Fatal(err)
		}
		resp.Body.Close()
		return resp.StatusCode
	}
	if st := envia(map[string]string{"titulo": "Despacho A", "categoria": "Despachos", "estado": "Em vigor"}, "despacho-a.pdf"); st != 200 {
		t.Fatalf("carregar: %d", st)
	}
	lista := func() []map[string]any {
		resp, err := admin.Get(ts.URL + "/api/biblioteca")
		if err != nil {
			t.Fatal(err)
		}
		defer resp.Body.Close()
		var l []map[string]any
		_ = json.NewDecoder(resp.Body).Decode(&l)
		return l
	}
	var orig string
	for _, d := range lista() {
		if d["titulo"] == "Despacho A" {
			orig = d["original"].(string)
		}
	}
	if orig == "" {
		t.Fatal("documento carregado não aparece")
	}
	if st := envia(map[string]string{"substitui": orig, "titulo": "Despacho A (revisto)", "estado": "Revogado"}, "despacho-a-v2.pdf"); st != 200 {
		t.Fatalf("substituir: %d", st)
	}
	n := 0
	for _, d := range lista() {
		if strings.HasPrefix(d["titulo"].(string), "Despacho A") {
			n++
			if d["titulo"] != "Despacho A (revisto)" || d["estado"] != "Revogado" || !strings.Contains(d["ficheiro"].(string), "v2") {
				t.Fatalf("substituição não aplicada: %v", d)
			}
		}
	}
	if n != 1 {
		t.Fatalf("devia ficar só a versão nova na lista (%d)", n)
	}
	// lei só com a referência: anexar o ficheiro
	var ref map[string]any
	for _, d := range lista() {
		if d["referencia"] == true {
			ref = d
			break
		}
	}
	if ref != nil {
		if st := envia(map[string]string{"substitui": ref["original"].(string)}, "lei.pdf"); st != 200 {
			t.Fatalf("anexar à referência: %d", st)
		}
		for _, d := range lista() {
			if d["original"] == ref["original"] && d["existe"] != true {
				t.Fatalf("a lei devia ficar com o ficheiro: %v", d)
			}
		}
	}
}

func TestLigacaoNasActualizacoes(t *testing.T) {
	exe := append([]byte("MZ"), bytes.Repeat([]byte{1}, 4096)...)
	lg := ligacao{ImplID: "AKfycb" + strings.Repeat("y", 40), PastaID: "1Pasta", Segredo: "segredo-longo-123"}
	com, err := comLigacao(exe, lg)
	if err != nil {
		t.Fatal(err)
	}
	com2, _ := comLigacao(com, lg) // substitui, não acumula
	if len(com2) != len(com) || !bytes.HasPrefix(com2, exe) || bytes.Contains(com2, []byte(lg.Segredo)) {
		t.Fatal("a ligação embutida não está bem acrescentada")
	}
}

func TestAssistenteHistorico(t *testing.T) {
	const segredo = "segredo-de-teste-assistente"
	srv := novoServicoSimulado(segredo)
	nuvem := httptest.NewServer(srv)
	defer nuvem.Close()
	t.Setenv("SGRH_URL_TESTE", nuvem.URL)
	dir, _ := os.MkdirTemp("", "sgrh-ass-")
	t.Cleanup(func() { time.Sleep(200 * time.Millisecond); _ = os.RemoveAll(dir) })
	ts := abrirComputador(t, dir, bytes.Repeat([]byte{3}, 32), segredo, true)
	defer ts.Close()
	b, _ := json.Marshal(map[string]any{"utilizador": "chefe", "nome": "Chefe Teste", "senha": "senha-forte-1"})
	if resp, err := http.Post(ts.URL+"/api/configurar", "application/json", bytes.NewReader(b)); err != nil || resp.StatusCode != 200 {
		t.Fatal("configurar")
	}
	c := entrar(t, ts.URL, "chefe", "senha-forte-1")
	for _, q := range []string{"Primeira pergunta", "Segunda pergunta"} {
		if st, out := postJSON(t, c, ts.URL+"/api/assistente", map[string]string{"pergunta": q, "pagina": "Painel"}); st != 200 || !strings.Contains(out["resposta"].(string), q) {
			t.Fatalf("assistente: %d %v", st, out)
		}
	}
	resp, _ := c.Get(ts.URL + "/api/assistente/historico")
	var h []map[string]any
	_ = json.NewDecoder(resp.Body).Decode(&h)
	resp.Body.Close()
	if len(h) != 4 || h[0]["texto"] != "Primeira pergunta" {
		t.Fatalf("histórico: %v", h)
	}
	raw, _ := os.ReadFile(ficheiroHistoricoAssistente(h[0]["papel"].(string)))
	_ = raw
	req, _ := http.NewRequest(http.MethodDelete, ts.URL+"/api/assistente/historico", nil)
	if resp, err := c.Do(req); err != nil || resp.StatusCode != 200 {
		t.Fatal("apagar histórico")
	}
}
