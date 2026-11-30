package main

// Testes da versão 2.4: ficheiros pela janela própria (com as janelas do Windows simuladas), propriedades
// dos PDF, primeira procura de actualizações e sincronização com um serviço simulado (o script do Google).

import (
	"bytes"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"
)

func simularJanela(t *testing.T) (pastaDestino string, abertos *[]string) {
	t.Helper()
	dest := t.TempDir()
	var ab []string
	velhos := []any{dialogoGuardar, dialogoAbrir, imprimirPDF, pdfDisponivel, janelaNativa, abrirSistema}
	janelaNativa = func() bool { return true }
	pdfDisponivel = func() bool { return true }
	dialogoGuardar = func(titulo, pasta, nome string, f []filtroFicheiro) (string, error) {
		if strings.Contains(nome, "CANCELAR") {
			return "", nil
		}
		return filepath.Join(dest, nome), nil
	}
	dialogoAbrir = func(titulo, pasta string, f []filtroFicheiro) (string, error) {
		fp := filepath.Join(dest, "escolhido.key")
		_ = os.WriteFile(fp, []byte("SGRH-CHAVE-1\nabc"), 0o600)
		return fp, nil
	}
	imprimirPDF = func(caminho string, paisagem bool, _ [4]float64) error {
		return os.WriteFile(caminho, pdfExemplo(), 0o600)
	}
	abrirSistema = func(c string, pasta bool) error { ab = append(ab, fmt.Sprintf("%s|%v", c, pasta)); return nil }
	t.Cleanup(func() {
		dialogoGuardar = velhos[0].(func(string, string, string, []filtroFicheiro) (string, error))
		dialogoAbrir = velhos[1].(func(string, string, []filtroFicheiro) (string, error))
		imprimirPDF = velhos[2].(func(string, bool, [4]float64) error)
		pdfDisponivel = velhos[3].(func() bool)
		janelaNativa = velhos[4].(func() bool)
		abrirSistema = velhos[5].(func(string, bool) error)
	})
	return dest, &ab
}

func postNativo(t *testing.T, c *http.Client, url string, corpo any, cab bool) (int, map[string]any) {
	t.Helper()
	var rd io.Reader
	ct := "application/json"
	if b, ok := corpo.([]byte); ok {
		rd, ct = bytes.NewReader(b), "application/octet-stream"
	} else {
		b, _ := json.Marshal(corpo)
		rd = bytes.NewReader(b)
	}
	req, _ := http.NewRequest("POST", url, rd)
	req.Header.Set("Content-Type", ct)
	if cab {
		req.Header.Set("X-SGRH-Nativo", "1")
	}
	resp, err := c.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	var m map[string]any
	_ = json.NewDecoder(resp.Body).Decode(&m)
	return resp.StatusCode, m
}

func TestNativoGuardarAbrirEscolher(t *testing.T) {
	ts, cliente := prepararTeste(t)
	dest, abertos := simularJanela(t)
	c := cliente("admin", "senha-forte-1")

	// estado: disponível só com o cabeçalho
	req, _ := http.NewRequest("GET", ts.URL+"/api/nativo", nil)
	req.Header.Set("X-SGRH-Nativo", "1")
	resp, _ := c.Do(req)
	var est map[string]any
	_ = json.NewDecoder(resp.Body).Decode(&est)
	resp.Body.Close()
	if est["disponivel"] != true || est["pdf"] != true || est["janela"] != "propria" {
		t.Fatalf("estado nativo: %v", est)
	}

	// sem o cabeçalho: recusado
	if code, _ := postNativo(t, c, ts.URL+"/api/nativo/guardar?nome=a.docx", []byte("x"), false); code != 403 {
		t.Fatalf("sem cabeçalho devia dar 403, deu %d", code)
	}
	// sem sessão: recusado
	if code, _ := postNativo(t, http.DefaultClient, ts.URL+"/api/nativo/guardar?nome=a.docx", []byte("x"), true); code != 401 {
		t.Fatalf("sem sessão devia dar 401, deu %d", code)
	}
	// gravar com «Guardar como»
	conteudo := []byte("PK\x03\x04 documento de teste")
	code, r := postNativo(t, c, ts.URL+"/api/nativo/guardar?nome="+urlq("Ficha individual - João: «teste».docx"), conteudo, true)
	if code != 200 || r["caminho"] == nil {
		t.Fatalf("guardar: %d %v", code, r)
	}
	fp := r["caminho"].(string)
	if filepath.Dir(fp) != dest || strings.ContainsAny(filepath.Base(fp), `:"`) {
		t.Fatalf("nome do ficheiro não foi limpo: %s", fp)
	}
	if b, _ := os.ReadFile(fp); !bytes.Equal(b, conteudo) {
		t.Fatal("conteúdo gravado diferente")
	}
	if p := lerPrefJanela(); p.Pasta != dest {
		t.Fatalf("a pasta escolhida não foi lembrada: %v", p)
	}
	// cancelar
	if _, r := postNativo(t, c, ts.URL+"/api/nativo/guardar?nome=CANCELAR.xlsx", []byte("x"), true); r["cancelado"] != true {
		t.Fatalf("cancelar: %v", r)
	}
	// abrir: só ficheiros gravados nesta sessão
	if code, _ := postNativo(t, c, ts.URL+"/api/nativo/abrir", map[string]any{"caminho": "C:\\Windows\\System32\\calc.exe"}, true); code != 403 {
		t.Fatalf("abrir ficheiro estranho devia dar 403, deu %d", code)
	}
	if code, _ := postNativo(t, c, ts.URL+"/api/nativo/abrir", map[string]any{"caminho": fp, "pasta": true}, true); code != 200 {
		t.Fatalf("abrir pasta: %d", code)
	}
	if len(*abertos) != 1 || !strings.HasSuffix((*abertos)[0], "|true") {
		t.Fatalf("abrir: %v", *abertos)
	}
	// gravar a chave de recuperação por ligação interna (Administrador máximo)
	code, r = postNativo(t, c, ts.URL+"/api/nativo/guardar-url", map[string]any{"url": "/api/chave-copias"}, true)
	if code != 200 || !strings.HasSuffix(r["caminho"].(string), "SGRH-chave-de-recuperacao.key") {
		t.Fatalf("guardar-url: %d %v", code, r)
	}
	if b, _ := os.ReadFile(r["caminho"].(string)); !bytes.HasPrefix(b, []byte("SGRH-CHAVE-1")) {
		t.Fatalf("a chave gravada não é válida: %q", b)
	}
	// ligações externas ou fora da lista: recusadas
	for _, u := range []string{"https://exemplo.com/x", "//exemplo.com/x", "/api/tudo", "/anexos/../dados/funcionarios.json"} {
		if code, _ := postNativo(t, c, ts.URL+"/api/nativo/guardar-url", map[string]any{"url": u}, true); code != 400 {
			t.Fatalf("guardar-url %s devia dar 400, deu %d", u, code)
		}
	}
	// a chave não pode ser obtida por um Consulta através da ligação interna
	escolher := map[string]any{"titulo": "Chave", "extensoes": []string{".key"}, "maxMB": 1}
	code, r = postNativo(t, c, ts.URL+"/api/nativo/escolher", escolher, true)
	if code != 200 || r["nome"] != "escolhido.key" {
		t.Fatalf("escolher: %d %v", code, r)
	}
	if b, _ := base64.StdEncoding.DecodeString(r["conteudo"].(string)); string(b) != "SGRH-CHAVE-1\nabc" {
		t.Fatal("conteúdo escolhido diferente")
	}
	// PDF directo com as propriedades do documento
	code, r = postNativo(t, c, ts.URL+"/api/nativo/pdf", map[string]any{"nome": "Relatório Trimestral", "titulo": "Relatório Trimestral", "assunto": "RH", "palavras": "RH; Marávia"}, true)
	if code != 200 {
		t.Fatalf("pdf: %d %v", code, r)
	}
	b, _ := os.ReadFile(r["caminho"].(string))
	if !strings.HasSuffix(r["caminho"].(string), ".pdf") || !bytes.Contains(b, []byte("/Author "+textoPDF("Alberto Adélia Manhice"))) {
		t.Fatal("o PDF não tem o autor")
	}
	// fora da janela própria: nada funciona
	janelaNativa = func() bool { return false }
	if code, _ := postNativo(t, c, ts.URL+"/api/nativo/guardar?nome=b.docx", []byte("x"), true); code != 403 {
		t.Fatalf("sem janela própria devia dar 403, deu %d", code)
	}
}

func TestNativoConsultaNaoObtemChave(t *testing.T) {
	ts, cliente := prepararTeste(t)
	simularJanela(t)
	adm := cliente("admin", "senha-forte-1")
	b, _ := json.Marshal(map[string]any{"utilizador": "consulta1", "nome": "Consulta Um", "perfil": "Consulta", "senha": "senha-forte-2", "activo": true})
	resp, err := adm.Post(ts.URL+"/api/col/utilizadores", "application/json", bytes.NewReader(b))
	if err != nil || resp.StatusCode != 200 {
		t.Skipf("não foi possível criar o utilizador de consulta (%v)", resp.StatusCode)
	}
	resp.Body.Close()
	c := cliente("consulta1", "senha-forte-2")
	code, _ := postNativo(t, c, ts.URL+"/api/nativo/guardar-url", map[string]any{"url": "/api/chave-copias"}, true)
	if code == 200 {
		t.Fatal("um utilizador de consulta conseguiu gravar a chave")
	}
}

func urlq(s string) string {
	return strings.ReplaceAll(strings.ReplaceAll(strings.ReplaceAll(fmt.Sprintf("%s", s), "%", "%25"), " ", "%20"), "«", "%C2%AB")
}

// PDF mínimo com tabela xref clássica (como os do WebView2/Chromium)
func pdfExemplo() []byte {
	var b bytes.Buffer
	b.WriteString("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
	offs := []int{}
	obj := func(s string) { offs = append(offs, b.Len()); b.WriteString(s) }
	obj("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n")
	obj("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n")
	obj("3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] >>\nendobj\n")
	obj("4 0 obj\n<< /Title (Teste) /Producer (Skia/PDF) >>\nendobj\n")
	x := b.Len()
	b.WriteString("xref\n0 5\n0000000000 65535 f \n")
	for _, o := range offs {
		fmt.Fprintf(&b, "%010d 00000 n \n", o)
	}
	fmt.Fprintf(&b, "trailer\n<< /Size 5 /Root 1 0 R /Info 4 0 R /ID [<A1B2> <A1B2>] >>\nstartxref\n%d\n%%%%EOF\n", x)
	return b.Bytes()
}

func TestPropriedadesPDF(t *testing.T) {
	orig := pdfExemplo()
	out, err := definirPropriedadesPDF(orig, propriedadesPDF{Titulo: "Ficha de Classificação", Autor: "Alberto Adélia Manhice", Assunto: "Avaliação", Palavras: "RH; Docente", Criador: "SGRH-Marávia 2.4.0"})
	if err != nil {
		t.Fatal(err)
	}
	if !bytes.HasPrefix(out, orig) {
		t.Fatal("o conteúdo original foi alterado")
	}
	inc := string(out[len(orig):])
	// a nova tabela aponta para o novo objecto 5 e o trailer refere a anterior
	m := regexp.MustCompile(`(?s)5 0 obj\n<<.*?>>\nendobj\nxref\n0 1\n0000000000 65535 f \n5 1\n(\d{10}) 00000 n \ntrailer\n<< /Size 6 /Root 1 0 R /Info 5 0 R /Prev (\d+) /ID \[<A1B2> <A1B2>\] >>\nstartxref\n(\d+)\n%%EOF\n$`).FindStringSubmatch(inc)
	if m == nil {
		t.Fatalf("actualização incremental inválida:\n%s", inc)
	}
	pos, _ := strconv.Atoi(m[1])
	if !bytes.HasPrefix(out[pos:], []byte("5 0 obj")) {
		t.Fatal("a posição do objecto /Info está errada")
	}
	x, _ := strconv.Atoi(m[3])
	if !bytes.HasPrefix(out[x:], []byte("xref")) {
		t.Fatal("startxref não aponta para a tabela nova")
	}
	if !strings.Contains(inc, "/Author "+textoPDF("Alberto Adélia Manhice")) || !strings.Contains(inc, "/LastSavedBy") {
		t.Fatal("faltam propriedades")
	}
	if textoPDF("é") != "<FEFF00E9>" {
		t.Fatal("codificação UTF-16BE errada")
	}
	// segunda actualização sobre a primeira
	if _, err := definirPropriedadesPDF(out, propriedadesPDF{Titulo: "B"}); err != nil {
		t.Fatal(err)
	}
	if _, err := definirPropriedadesPDF([]byte("não é pdf"), propriedadesPDF{}); err == nil {
		t.Fatal("devia recusar um ficheiro que não é PDF")
	}
}

func TestPrimeiraProcuraActualizacoes(t *testing.T) {
	prepararTeste(t)
	actMu.Lock()
	actEstado = map[string]any{}
	actMu.Unlock()
	if verificadaHaMenosDe(10 * time.Minute) {
		t.Fatal("sem nenhuma procura não pode estar verificada")
	}
	actMu.Lock()
	actEstado = map[string]any{"verificadoEm": nowISO()}
	actMu.Unlock()
	if !verificadaHaMenosDe(10 * time.Minute) {
		t.Fatal("procura recente não reconhecida")
	}
	actMu.Lock()
	actEstado = map[string]any{"verificadoEm": time.Now().Add(-11 * time.Minute).Format("2006-01-02T15:04:05")}
	actMu.Unlock()
	if verificadaHaMenosDe(10 * time.Minute) {
		t.Fatal("procura antiga considerada recente")
	}
	actMu.Lock()
	actEstado = map[string]any{"verificadoEm": nowISO(), "erro": "sem Internet"}
	actMu.Unlock()
	if verificadaHaMenosDe(10 * time.Minute) {
		t.Fatal("procura falhada considerada válida")
	}
}

// ---------------------------------------------------------------- serviço de sincronização simulado

// servicoSimulado reproduz o SGRH-Sincronizacao.gs (assinatura HMAC, revisões do manifesto, objectos).
type servicoSimulado struct {
	mu       sync.Mutex
	segredo  string
	objectos map[string][]byte
	manif    []byte
	rev      int
	pedidos  map[string]int
}

func novoServicoSimulado(segredo string) *servicoSimulado {
	return &servicoSimulado{segredo: segredo, objectos: map[string][]byte{}, pedidos: map[string]int{}}
}

func (s *servicoSimulado) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	var d map[string]any
	_ = json.NewDecoder(r.Body).Decode(&d)
	str := func(k string) string { v, _ := d[k].(string); return v }
	out := func(o map[string]any) { _ = json.NewEncoder(w).Encode(o) }
	m := hmac.New(sha256.New, []byte(s.segredo))
	m.Write([]byte(strings.Join([]string{str("accao"), str("nome"), str("sha"), str("ts")}, "|")))
	if hex.EncodeToString(m.Sum(nil)) != str("assinatura") {
		out(map[string]any{"ok": false, "erro": "assinatura inválida (segredo diferente)"})
		return
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	s.pedidos[str("accao")]++
	shaOK := func(b []byte) bool { h := sha256.Sum256(b); return hex.EncodeToString(h[:]) == str("sha") }
	switch str("accao") {
	case "ping":
		out(map[string]any{"ok": true, "mensagem": "Ligação estabelecida", "pasta": "Pasta"})
	case "manifesto":
		out(map[string]any{"ok": true, "revisao": s.rev, "conteudo": base64.StdEncoding.EncodeToString(s.manif)})
	case "manifesto_guardar":
		rb, _ := d["revisaoBase"].(float64)
		if int(rb) != s.rev {
			out(map[string]any{"ok": false, "erro": "revisão desactualizada (outro computador sincronizou)"})
			return
		}
		b, _ := base64.StdEncoding.DecodeString(str("conteudo"))
		if !shaOK(b) {
			out(map[string]any{"ok": false, "erro": "manifesto corrompido no envio"})
			return
		}
		s.manif, s.rev = b, s.rev+1
		out(map[string]any{"ok": true, "revisao": s.rev})
	case "obter":
		out(map[string]any{"ok": true, "conteudo": base64.StdEncoding.EncodeToString(s.objectos[str("nome")])})
	case "guardar", "copia":
		b, _ := base64.StdEncoding.DecodeString(str("conteudo"))
		if !shaOK(b) {
			out(map[string]any{"ok": false, "erro": "objecto corrompido no envio"})
			return
		}
		s.objectos[str("nome")] = b
		out(map[string]any{"ok": true, "ficheiro": str("nome")})
	case "sugestao", "aviso":
		s.objectos["_aviso_"+str("para")] = []byte(str("assunto"))
		out(map[string]any{"ok": true})
	case "assistente":
		out(map[string]any{"ok": true, "resposta": "Resposta simulada a: " + str("pergunta")})
	case "versao":
		out(map[string]any{"ok": true, "versao": "", "notas": "Sem versões publicadas."})
	default:
		out(map[string]any{"ok": false, "erro": "acção desconhecida"})
	}
}

// computador prepara um «computador» (pasta de dados própria) que usa o serviço simulado.
func computador(t *testing.T, dir string, chave []byte, segredo string) {
	t.Helper()
	dataDir = dir
	bibDir = filepath.Join(dir, "Biblioteca")
	_ = os.MkdirAll(bibDir, 0o700)
	logger = log.New(io.Discard, "", 0)
	sessions = map[string]*Session{}
	var err error
	store, err = newStore()
	if err != nil {
		t.Fatal(err)
	}
	_ = os.MkdirAll(filepath.Join(dir, ".chave"), 0o700)
	if err := os.WriteFile(filepath.Join(dir, ".chave", "copias.key"), chave, 0o600); err != nil {
		t.Fatal(err)
	}
	store.mu.Lock()
	store.cfg["integracao"] = map[string]any{"implId": "AKfycb" + strings.Repeat("x", 50), "pastaId": "1PastaDeTeste", "token": segredo, "activo": true, "sincronizar": true}
	_ = store.persistCfg()
	store.mu.Unlock()
}

func TestSincronizacaoComServicoSimulado(t *testing.T) {
	const segredo = "segredo-de-teste-123"
	srv := novoServicoSimulado(segredo)
	ts := httptest.NewServer(srv)
	defer ts.Close()
	t.Setenv("SGRH_URL_TESTE", ts.URL)
	chave := bytes.Repeat([]byte{7}, 32)
	dirA, dirB := t.TempDir(), t.TempDir()

	// computador A: cria um funcionário e sincroniza
	computador(t, dirA, chave, segredo)
	if err := gravarDocTeste("funcionarios", Doc{"id": "F1", "nome": "Ana Maria Tembe", "nuit": "123456789"}); err != nil {
		t.Fatalf("gravar no A: %v", err)
	}
	if _, err := sincronizar("teste A"); err != nil {
		t.Fatalf("sincronizar A: %v", err)
	}
	if srv.rev != 1 || len(srv.objectos) == 0 {
		t.Fatalf("o serviço não recebeu os dados (rev=%d, objectos=%d)", srv.rev, len(srv.objectos))
	}
	// nada vai em claro para o serviço
	for n, b := range srv.objectos {
		if bytes.Contains(b, []byte("Tembe")) {
			t.Fatalf("o objecto %s foi enviado sem cifra", n)
		}
	}
	// computador B: recebe o funcionário, altera-o e cria outro
	computador(t, dirB, chave, segredo)
	if _, err := sincronizar("teste B"); err != nil {
		t.Fatalf("sincronizar B: %v", err)
	}
	store.mu.RLock()
	f1 := store.cols["funcionarios"]["F1"]
	store.mu.RUnlock()
	if f1 == nil || f1["nome"] != "Ana Maria Tembe" {
		t.Fatalf("o B não recebeu o funcionário do A: %v", f1)
	}
	f1b := Doc{}
	for k, v := range f1 {
		f1b[k] = v
	}
	f1b["telefone"] = "841234567"
	time.Sleep(1100 * time.Millisecond)
	if err := gravarDocTeste("funcionarios", f1b); err != nil {
		t.Fatal(err)
	}
	_ = gravarDocTeste("funcionarios", Doc{"id": "F2", "nome": "Carlos Banda"})
	if _, err := sincronizar("teste B2"); err != nil {
		t.Fatalf("sincronizar B2: %v", err)
	}
	// de volta ao A: recebe as alterações do B
	dataDir = dirA
	var err error
	store, err = newStore()
	if err != nil {
		t.Fatal(err)
	}
	if _, err := sincronizar("teste A2"); err != nil {
		t.Fatalf("sincronizar A2: %v", err)
	}
	store.mu.RLock()
	defer store.mu.RUnlock()
	if store.cols["funcionarios"]["F2"] == nil || store.cols["funcionarios"]["F1"]["telefone"] != "841234567" {
		t.Fatalf("o A não recebeu as alterações do B: %v", store.cols["funcionarios"])
	}
	// chave diferente: os dados não abrem
	computador(t, t.TempDir(), bytes.Repeat([]byte{9}, 32), segredo)
	if _, err := sincronizar("chave errada"); err == nil || !strings.Contains(err.Error(), "chave") {
		t.Fatalf("com outra chave devia falhar com mensagem sobre a chave: %v", err)
	}
	// segredo diferente: recusado e a mensagem não mostra o endereço
	computador(t, t.TempDir(), chave, "outro-segredo-xyz")
	_, err = sincronizar("segredo errado")
	if err == nil || strings.Contains(err.Error(), "127.0.0.1") || strings.Contains(err.Error(), "AKfycb") {
		t.Fatalf("segredo errado: %v", err)
	}
}

func gravarDocTeste(col string, d Doc) error {
	d["actualizadoEm"] = nowISO()
	if d["criadoEm"] == nil {
		d["criadoEm"] = nowISO()
	}
	store.mu.Lock()
	defer store.mu.Unlock()
	if store.cols[col] == nil {
		store.cols[col] = map[string]Doc{}
	}
	store.cols[col][d["id"].(string)] = d
	return store.persist(col)
}

func TestPacoteDados(t *testing.T) {
	chave := bytes.Repeat([]byte{5}, 32)
	dirA, dirB := t.TempDir(), t.TempDir()
	computador(t, dirA, chave, "s")
	_ = gravarDocTeste("funcionarios", Doc{"id": "F1", "nome": "Ana Tembe"})
	_ = gravarDocTeste("funcionarios", Doc{"id": "F2", "nome": "Rui Banda"})
	_ = os.MkdirAll(filepath.Join(dirA, "anexos", "F1"), 0o700)
	_ = os.WriteFile(filepath.Join(dirA, "anexos", "F1", "bi.pdf"), []byte("%PDF anexo"), 0o600)
	pac, man, err := gerarPacoteDados("admin")
	if err != nil {
		t.Fatal(err)
	}
	if !bytes.HasPrefix(pac, magicPacote) || bytes.Contains(pac, []byte("Tembe")) {
		t.Fatal("o pacote não está cifrado")
	}
	if man.Contagens["funcionarios"] != 2 || man.Ficheiros["ficheiros/anexos/F1/bi.pdf"].Sha == "" {
		t.Fatalf("manifesto incompleto: %+v", man.Contagens)
	}
	// computador B: tem F2 alterado mais tarde e F3 só dele
	computador(t, dirB, chave, "s")
	time.Sleep(1100 * time.Millisecond)
	_ = gravarDocTeste("funcionarios", Doc{"id": "F2", "nome": "Rui Banda", "telefone": "82"})
	_ = gravarDocTeste("funcionarios", Doc{"id": "F3", "nome": "Carla Zimba"})
	m2, cont, err := abrirPacoteDados(pac)
	if err != nil {
		t.Fatal(err)
	}
	res, err := fundirPacote(m2, cont)
	if err != nil {
		t.Fatal(err)
	}
	store.mu.RLock()
	f := store.cols["funcionarios"]
	store.mu.RUnlock()
	if len(f) != 3 || f["F2"]["telefone"] != "82" || f["F1"] == nil {
		t.Fatalf("fusão errada: %v (%v)", f, res)
	}
	// o F2 deste computador é mais recente: fica, sem conflito (a versão do pacote é apenas mais antiga)
	if res["conflitos"].(int) != 0 || res["ficheiros"].(int) != 1 {
		t.Fatalf("resultado: %v", res)
	}
	if b, _ := os.ReadFile(filepath.Join(dirB, "anexos", "F1", "bi.pdf")); string(b) != "%PDF anexo" {
		t.Fatal("o anexo não passou")
	}
	// versão do pacote mais recente do que a deste computador: substitui e fica em «Conflitos»
	time.Sleep(1100 * time.Millisecond)
	dataDir = dirA
	store, _ = newStore()
	_ = gravarDocTeste("funcionarios", Doc{"id": "F3", "nome": "Carla Zimba Nhantumbo"})
	pac2, _, _ := gerarPacoteDados("admin")
	dataDir = dirB
	store, _ = newStore()
	m3, c3, err := abrirPacoteDados(pac2)
	if err != nil {
		t.Fatal(err)
	}
	r3, _ := fundirPacote(m3, c3)
	store.mu.RLock()
	nomeF3 := store.cols["funcionarios"]["F3"]["nome"]
	store.mu.RUnlock()
	if r3["conflitos"].(int) != 1 || nomeF3 != "Carla Zimba Nhantumbo" {
		t.Fatalf("pacote mais recente: %v %v", r3, nomeF3)
	}
	// abrir duas vezes não duplica nada
	res2, _ := fundirPacote(m2, cont)
	if res2["novos"].(int) != 0 || res2["ficheiros"].(int) != 0 {
		t.Fatalf("segunda abertura alterou dados: %v", res2)
	}
	// pacote alterado: recusado
	mau := append([]byte{}, pac...)
	mau[len(mau)-5] ^= 0xFF
	if _, _, err := abrirPacoteDados(mau); err == nil {
		t.Fatal("pacote alterado aceite")
	}
	// outra chave: recusado com mensagem clara
	computador(t, t.TempDir(), bytes.Repeat([]byte{6}, 32), "s")
	if _, _, err := abrirPacoteDados(pac); err == nil || !strings.Contains(err.Error(), "chave") {
		t.Fatalf("outra chave: %v", err)
	}
	if _, _, err := abrirPacoteDados([]byte("SGRHBAK2xxxx")); err == nil {
		t.Fatal("ficheiro errado aceite")
	}
}
