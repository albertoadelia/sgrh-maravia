package main

import (
	"encoding/base64"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestMensagens27EditarApagarAnexos(t *testing.T) {
	ts, _ := prepararTeste(t)
	admin := entrar(t, ts.URL, "admin", "senha-forte-1")
	if st, out := postJSON(t, admin, ts.URL+"/api/col/utilizadores", map[string]any{"utilizador": "tecnico", "nome": "Técnica Ana", "perfil": "Técnico de RH", "senha": "senha-tecnico-1", "activo": true}); st != 200 {
		t.Fatalf("criar: %d %v", st, out)
	}
	tec := entrar(t, ts.URL, "tecnico", "senha-tecnico-1")
	admin = entrar(t, ts.URL, "admin", "senha-forte-1")
	conteudo := []byte("PK\x03\x04 anexo de teste com dados")
	st, out := postJSON(t, admin, ts.URL+"/api/mensagens", map[string]any{"para": []string{"tecnico"}, "texto": "Segue o ficheiro 😀", "anexos": []map[string]string{{"nome": "folhas.zip", "tipo": "application/zip", "dados": base64.StdEncoding.EncodeToString(conteudo)}}})
	if st != 200 {
		t.Fatalf("enviar com anexo: %d %v", st, out)
	}
	id := out["id"].(string)
	// o anexo fica cifrado no disco
	b, _ := os.ReadFile(filepath.Join(dataDir, "mensagens-anexos", id+"-0.bin"))
	if len(b) == 0 || strings.Contains(string(b), "anexo de teste") {
		t.Fatal("o anexo devia estar guardado e cifrado")
	}
	_, nv := getJSON(t, tec, ts.URL+"/api/mensagens/novas")
	if nv["naoLidas"].(float64) != 1 {
		t.Fatalf("verificação leve: %v", nv)
	}
	r, err := tec.Get(ts.URL + "/api/mensagens/" + id + "/anexos/0")
	if err != nil || r.StatusCode != 200 {
		t.Fatalf("abrir anexo: %v %v", err, r.StatusCode)
	}
	buf := make([]byte, 200)
	n, _ := r.Body.Read(buf)
	r.Body.Close()
	if string(buf[:n]) != string(conteudo) {
		t.Fatal("o anexo aberto não coincide")
	}
	// só o autor edita e apaga
	if st, _ := postJSON(t, tec, ts.URL+"/api/mensagens/"+id+"/editar", map[string]string{"texto": "x"}); st == 200 {
		t.Fatal("o destinatário não pode editar")
	}
	if st, out := postJSON(t, admin, ts.URL+"/api/mensagens/"+id+"/editar", map[string]string{"texto": "Texto corrigido"}); st != 200 {
		t.Fatalf("editar: %d %v", st, out)
	}
	_, l := getJSON(t, tec, ts.URL+"/api/mensagens")
	m := l["mensagens"].([]any)[0].(map[string]any)
	if m["texto"] != "Texto corrigido" || m["editadaEm"] == nil || len(m["anexos"].([]any)) != 1 {
		t.Fatalf("mensagem editada: %v", m)
	}
	if st, _ := postJSON(t, admin, ts.URL+"/api/mensagens/"+id+"/apagar", map[string]any{}); st != 200 {
		t.Fatal("apagar falhou")
	}
	_, l = getJSON(t, tec, ts.URL+"/api/mensagens")
	m = l["mensagens"].([]any)[0].(map[string]any)
	if m["apagada"] != true || m["texto"] != "" {
		t.Fatalf("a mensagem devia aparecer como apagada: %v", m)
	}
	if _, err := os.Stat(filepath.Join(dataDir, "mensagens-anexos", id+"-0.bin")); err == nil {
		t.Fatal("o anexo da mensagem apagada devia desaparecer")
	}
}

func TestSaudacaoEAuditoriaComLinhasVazias(t *testing.T) {
	if s := saudacaoAgora(time.Date(2026, 11, 29, 15, 40, 0, 0, time.Local)); s != "Boa tarde" {
		t.Fatal(s)
	}
	if s := saudacaoAgora(time.Date(2026, 11, 29, 8, 0, 0, 0, time.Local)); s != "Bom dia" {
		t.Fatal(s)
	}
	if r := corrigirSaudacao("Bom dia, Alberto! Para isso…", "Boa tarde"); r != "Boa tarde, Alberto! Para isso…" {
		t.Fatal(r)
	}
	ts, _ := prepararTeste(t)
	admin := entrar(t, ts.URL, "admin", "senha-forte-1")
	f, _ := os.OpenFile(filepath.Join(dataDir, "auditoria.jsonl"), os.O_APPEND|os.O_WRONLY, 0o600)
	f.WriteString("\n\n{estragado\n\n")
	f.Close()
	req, _ := http.NewRequest("GET", ts.URL+"/api/auditoria?todos=1", nil)
	r, err := admin.Do(req)
	if err != nil || r.StatusCode != 200 {
		t.Fatal("auditoria", err)
	}
	var b strings.Builder
	buf := make([]byte, 4096)
	for {
		n, e := r.Body.Read(buf)
		b.Write(buf[:n])
		if e != nil {
			break
		}
	}
	if strings.Contains(b.String(), "null") {
		t.Fatalf("a auditoria não pode devolver entradas nulas: %s", b.String()[:200])
	}
}

func TestBibliotecaLixoEPasta(t *testing.T) {
	for _, n := range []string{"lu1351395oq.tmp", ".~lock.Modelo.docx#", "~$Modelo.docx"} {
		if !ficheiroLixo(n) {
			t.Fatal("devia ser lixo:", n)
		}
	}
	if ficheiroLixo("Decreto 36-2025.pdf") {
		t.Fatal("documento normal")
	}
	if idDaPasta("https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOp?usp=sharing") != "1AbCdEfGhIjKlMnOp" {
		t.Fatal("id da pasta")
	}
}

func TestCaixaDeCorreioEMudancaDeConta(t *testing.T) {
	const segredo = "segredo-de-teste-123"
	srv := novoServicoSimulado(segredo)
	ts := httptest.NewServer(srv)
	defer ts.Close()
	t.Setenv("SGRH_URL_TESTE", ts.URL)
	chave := make([]byte, 32)
	for i := range chave {
		chave[i] = 9
	}
	dirA, dirB := t.TempDir(), t.TempDir()
	// A envia (põe na caixa do destinatário)
	computador(t, dirA, chave, segredo)
	d := Doc{"id": "MS1", "de": "admin", "para": []any{"tecnico"}, "quando": nowISO(), "actualizadoEm": nowISO(), "cif": "x", "chaves": map[string]any{}}
	caixaEnviar(d)
	if len(srv.objectos[nomeCaixa("tecnico")]) == 0 || len(srv.objectos[nomeCaixa("admin")]) == 0 {
		t.Fatal("a mensagem devia ir para a caixa do destinatário e do remetente")
	}
	// B recebe logo, sem sincronização geral
	computador(t, dirB, chave, segredo)
	if n := caixaReceber("tecnico"); n != 1 {
		t.Fatalf("caixa: recebidas %d", n)
	}
	store.mu.RLock()
	ok := store.cols["mensagens"]["MS1"] != nil
	store.mu.RUnlock()
	if !ok {
		t.Fatal("a mensagem não chegou ao B")
	}
	// aviso de mudança de conta deixado na conta antiga: B passa sozinho
	b, _ := json.Marshal(avisoMigracao{Impl: "AKfycb" + strings.Repeat("y", 50), Pasta: "1PastaNovaDeTeste", Quando: nowISO()})
	cif, _ := cifrar(chave, b)
	srv.objectos[nomeObjMigracao] = cif
	c := lerCfgSync()
	nc, mudou := verificarMigracao(c)
	if !mudou || nc.Pasta != "1PastaNovaDeTeste" {
		t.Fatalf("o computador devia passar para a conta nova: %v %+v", mudou, nc)
	}
	if _, mudou2 := verificarMigracao(lerCfgSync()); mudou2 {
		t.Fatal("o mesmo aviso não pode mudar outra vez")
	}
}

func TestComputadorNovoSoComAConta(t *testing.T) {
	const segredo = "segredo-de-teste-fase16"
	srv := novoServicoSimulado(segredo)
	nuvem := httptest.NewServer(srv)
	defer nuvem.Close()
	t.Setenv("SGRH_URL_TESTE", nuvem.URL)
	chave := make([]byte, 32)
	for i := range chave {
		chave[i] = 3
	}
	novoDir := func() string {
		d, _ := os.MkdirTemp("", "sgrh-f16-")
		t.Cleanup(func() { time.Sleep(300 * time.Millisecond); _ = os.RemoveAll(d) })
		return d
	}
	dirA, dirB := novoDir(), novoDir()
	tsA := abrirComputador(t, dirA, chave, segredo, true)
	b, _ := json.Marshal(map[string]any{"utilizador": "chefe", "nome": "Chefe", "senha": "senha-forte-1"})
	if resp, err := http.Post(tsA.URL+"/api/configurar", "application/json", strings.NewReader(string(b))); err != nil || resp.StatusCode != 200 {
		t.Fatalf("configurar A: %v", err)
	}
	cA := entrar(t, tsA.URL, "chefe", "senha-forte-1")
	if st, out := postJSON(t, cA, tsA.URL+"/api/col/funcionarios", map[string]any{"nome": "Ana Maria Tembe"}); st != 200 {
		t.Fatalf("funcionário: %v", out)
	}
	time.Sleep(300 * time.Millisecond)
	if _, err := sincronizar("A"); err != nil {
		t.Fatal(err)
	}
	_ = sincronizarEnvelopes(lerCfgSync())
	tsA.Close()
	// B: programa com a ligação embutida, sem dados nem chave
	tsB := abrirComputador(t, dirB, chave, segredo, false)
	defer tsB.Close()
	store.mu.Lock()
	delete(store.cfg, "integracao")
	_ = store.persistCfg()
	store.mu.Unlock()
	ligacaoEmbutida = &ligacao{ImplID: "AKfycb" + strings.Repeat("x", 50), PastaID: "1PastaDeTeste", Segredo: segredo}
	defer func() { ligacaoEmbutida = nil }()
	c := novoCliente()
	if st, out := postJSON(t, c, tsB.URL+"/api/novo/entrar", map[string]string{"utilizador": "chefe", "senha": "errada-123"}); st != 403 {
		t.Fatalf("palavra-passe errada: %d %v", st, out)
	}
	st, out := postJSON(t, c, tsB.URL+"/api/novo/entrar", map[string]string{"utilizador": "Chefe", "senha": "senha-forte-1"})
	if st != 200 || out["iniciado"] != true {
		t.Fatalf("entrar no B: %d %v", st, out)
	}
	var p map[string]any
	for i := 0; i < 100; i++ {
		time.Sleep(100 * time.Millisecond)
		_, p = getJSON(t, c, tsB.URL+"/api/novo/progresso")
		if p["activo"] != true {
			break
		}
	}
	if p["feito"] != true || p["funcionarios"].(float64) != 1 {
		t.Fatalf("a primeira transferência devia terminar com o funcionário: %v", p)
	}
	if a, _ := p["andamento"].(map[string]any); a == nil || a["essencial"] != true || a["aReceberDados"] == nil {
		t.Fatalf("2.9: o andamento devia dizer quanto há para receber e quando o essencial chegou: %v", p["andamento"])
	}
	// segunda tentativa (conta já cá): entra normalmente, sem «já tem contas»
	st, out = postJSON(t, c, tsB.URL+"/api/novo/entrar", map[string]string{"utilizador": "chefe", "senha": "senha-forte-1"})
	if st != 200 || out["jaTem"] != true {
		t.Fatalf("repetir devia dizer jaTem: %d %v", st, out)
	}
	cB := entrar(t, tsB.URL, "chefe", "senha-forte-1")
	_, eu := getJSON(t, cB, tsB.URL+"/api/estado")
	if m, _ := eu["eu"].(map[string]any); m == nil || m["mudarSenha"] == true {
		t.Fatalf("quem já tem conta não muda a palavra-passe num computador novo: %v", eu["eu"])
	}
	// código de ligação
	cod := codigoLigacao(*ligacaoEmbutida)
	if l, err := lerCodigoLigacao(" " + cod[:20] + "\n" + cod[20:]); err != nil || l.Segredo != segredo {
		t.Fatalf("código de ligação: %v", err)
	}
}
