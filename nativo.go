package main

// SGRH-Marávia 2.4 – Ficheiros pelas janelas do Windows (janela própria). Autor: Alberto Adélia Manhice
//
// Na janela própria (Wails), a interface pede ao programa para gravar os documentos com a janela
// «Guardar como» do Windows, abrir o .docx no Word ou a pasta no Explorador, escolher ficheiros com a
// janela «Abrir» e criar PDF directamente. Estes pedidos só são aceites a partir do próprio computador
// (127.0.0.1, sem HTTPS), com sessão iniciada e com o cabeçalho X-SGRH-Nativo (que um sítio da Internet
// não consegue enviar). No navegador (modo de rede) tudo continua como antes.

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"errors"
	"io"
	"mime"
	"net"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

type filtroFicheiro struct{ Nome, Padrao string }

// Funções da janela própria (definidas em janela_windows.go; nos testes podem ser simuladas).
var (
	dialogoGuardar = func(titulo, pasta, nome string, filtros []filtroFicheiro) (string, error) { return "", errSemJanela }
	dialogoAbrir   = func(titulo, pasta string, filtros []filtroFicheiro) (string, error) { return "", errSemJanela }
	imprimirPDF    = func(caminho string, paisagem bool, margens [4]float64) error { return errSemJanela }
	pdfDisponivel  = func() bool { return false }
	janelaNativa   = func() bool { return false }
	abrirSistema   = abrirNoSistema // abre um ficheiro no programa associado ou a pasta no Explorador
)

var errSemJanela = errors.New("esta função só existe na janela própria do programa")

var (
	routerPrincipal http.Handler // para os pedidos internos (guardar-url / abrir-url)
	gravadosMu      sync.Mutex
	gravados        = map[string]bool{} // ficheiros gravados ou abertos nesta sessão (os únicos que se podem abrir)
	abrirJanelaC    = make(chan struct{}, 1)
	pdfMuHTTP       sync.Mutex
)

func pedidoLocal(r *http.Request) bool {
	if r.TLS != nil {
		return false
	}
	h, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return false
	}
	ip := net.ParseIP(h)
	return ip != nil && ip.IsLoopback()
}

func nativoPermitido(r *http.Request) bool {
	return janelaNativa() && pedidoLocal(r) && r.Header.Get("X-SGRH-Nativo") == "1"
}

func hNativoEstado(w http.ResponseWriter, r *http.Request) {
	ok := nativoPermitido(r)
	janela := "navegador"
	if janelaNativa() {
		janela = "propria"
	}
	jsonOut(w, 200, map[string]any{"disponivel": ok, "pdf": ok && pdfDisponivel(), "janela": janela})
}

func exigirNativo(h func(http.ResponseWriter, *http.Request, *Session)) func(http.ResponseWriter, *http.Request, *Session) {
	return func(w http.ResponseWriter, r *http.Request, s *Session) {
		if !nativoPermitido(r) {
			errOut(w, 403, "Esta função só está disponível na janela do programa, neste computador.")
			return
		}
		h(w, r, s)
	}
}

// ---------------------------------------------------------------- pasta preferida

type prefJanela struct {
	Pasta    string `json:"pasta"`
	PastaPDF string `json:"pastaPdf"`
}

func lerPrefJanela() prefJanela {
	var p prefJanela
	if b, err := os.ReadFile(filepath.Join(dataDir, "janela.json")); err == nil {
		_ = json.Unmarshal(b, &p)
	}
	if p.Pasta == "" {
		if h, err := os.UserHomeDir(); err == nil {
			for _, d := range []string{"Documents", "Documentos"} {
				if st, err := os.Stat(filepath.Join(h, d)); err == nil && st.IsDir() {
					p.Pasta = filepath.Join(h, d)
					break
				}
			}
			if p.Pasta == "" {
				p.Pasta = h
			}
		}
	}
	return p
}

func gravarPrefJanela(p prefJanela) {
	b, _ := json.MarshalIndent(p, "", "  ")
	_ = os.WriteFile(filepath.Join(dataDir, "janela.json"), b, permFile)
}

func filtrosPara(nome string) []filtroFicheiro {
	ext := strings.ToLower(filepath.Ext(nome))
	m := map[string]filtroFicheiro{
		".docx": {"Documento do Word (*.docx)", "*.docx"}, ".xlsx": {"Livro do Excel (*.xlsx)", "*.xlsx"},
		".pdf": {"Documento PDF (*.pdf)", "*.pdf"}, ".key": {"Chave do SGRH (*.key)", "*.key"},
		".sgrhbak": {"Cópia de segurança do SGRH (*.sgrhbak)", "*.sgrhbak"}, ".sgrhdados": {"Pacote de dados do SGRH (*.sgrhdados)", "*.sgrhdados"},
		".exe": {"Programa (*.exe)", "*.exe"}, ".json": {"Ficheiro JSON (*.json)", "*.json"}, ".zip": {"Pasta comprimida (*.zip)", "*.zip"},
		".gs": {"Código do script (*.gs)", "*.gs"}, ".csv": {"Valores separados (*.csv)", "*.csv"}, ".png": {"Imagem PNG (*.png)", "*.png"},
		".jpg": {"Imagem JPEG (*.jpg)", "*.jpg;*.jpeg"}, ".txt": {"Texto (*.txt)", "*.txt"},
	}
	out := []filtroFicheiro{}
	if f, ok := m[ext]; ok {
		out = append(out, f)
	}
	return append(out, filtroFicheiro{"Todos os ficheiros (*.*)", "*.*"})
}

func nomeFicheiroWin(n string) string {
	n = strings.Map(func(r rune) rune {
		if strings.ContainsRune(`\/:*?"<>|`, r) || r < 32 {
			return '-'
		}
		return r
	}, strings.TrimSpace(n))
	n = strings.Trim(n, ". ")
	if n == "" {
		n = "Documento SGRH-Marávia"
	}
	if len(n) > 180 {
		ext := filepath.Ext(n)
		n = n[:180-len(ext)] + ext
	}
	return n
}

// guardarComDialogo mostra a janela «Guardar como» e grava os bytes. Devolve "" se o utilizador cancelar.
func guardarComDialogo(nome string, dados []byte) (string, error) {
	nome = nomeFicheiroWin(nome)
	p := lerPrefJanela()
	destino, err := dialogoGuardar("Guardar como", p.Pasta, nome, filtrosPara(nome))
	if err != nil || destino == "" {
		return "", err
	}
	if filepath.Ext(destino) == "" && filepath.Ext(nome) != "" {
		destino += filepath.Ext(nome)
	}
	tmp := destino + ".sgrh-tmp"
	if err := os.WriteFile(tmp, dados, 0o644); err != nil {
		return "", traduzirErroFicheiro(err)
	}
	if err := os.Rename(tmp, destino); err != nil {
		_ = os.Remove(tmp)
		if errors.Is(err, os.ErrPermission) || strings.Contains(strings.ToLower(err.Error()), "used by another process") {
			return "", errors.New("o ficheiro está aberto noutro programa (por exemplo, no Word ou no Excel): feche-o e tente de novo, ou grave com outro nome")
		}
		return "", traduzirErroFicheiro(err)
	}
	p.Pasta = filepath.Dir(destino)
	gravarPrefJanela(p)
	gravadosMu.Lock()
	gravados[filepath.Clean(destino)] = true
	gravadosMu.Unlock()
	return destino, nil
}

func traduzirErroFicheiro(err error) error {
	if errors.Is(err, os.ErrPermission) {
		return errors.New("o Windows não deixou gravar nessa pasta: escolha outra (por exemplo, Documentos)")
	}
	return errors.New("não foi possível gravar o ficheiro: " + err.Error())
}

func respostaGravado(w http.ResponseWriter, s *Session, destino string) {
	if destino == "" {
		jsonOut(w, 200, map[string]any{"cancelado": true})
		return
	}
	audit(s.User, "gravar ficheiro", "sistema", "", "Gravou «"+filepath.Base(destino)+"»", nil)
	jsonOut(w, 200, map[string]any{"ok": true, "caminho": destino, "nome": filepath.Base(destino), "pasta": filepath.Dir(destino)})
}

// POST /api/nativo/guardar?nome=… (corpo: o próprio ficheiro)
func hNativoGuardar(w http.ResponseWriter, r *http.Request, s *Session) {
	dados, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 400<<20))
	if err != nil {
		errOut(w, 400, "Ficheiro demasiado grande.")
		return
	}
	destino, err := guardarComDialogo(r.URL.Query().Get("nome"), dados)
	if err != nil {
		errOut(w, 500, err.Error())
		return
	}
	respostaGravado(w, s, destino)
}

// ligações internas que podem ser gravadas ou abertas pela janela própria
func urlInternaPermitida(u string) bool {
	if !strings.HasPrefix(u, "/") || strings.HasPrefix(u, "//") || strings.Contains(u, "\\") || strings.Contains(u, "..") {
		return false
	}
	for _, p := range []string{"/api/chave-copias", "/api/copias/", "/api/pacote-instalacao", "/api/pacote-dados", "/anexos/", "/biblioteca/", "/fotos-utilizadores/"} {
		if strings.HasPrefix(u, p) {
			return true
		}
	}
	return false
}

// pedidoInterno executa um GET no próprio servidor, com a sessão de quem pediu.
func pedidoInterno(r *http.Request, u string) ([]byte, string, error) {
	if !urlInternaPermitida(u) || routerPrincipal == nil {
		return nil, "", errors.New("ligação inválida")
	}
	req, err := http.NewRequest(http.MethodGet, u, nil)
	if err != nil {
		return nil, "", errors.New("ligação inválida")
	}
	req.RemoteAddr = r.RemoteAddr
	req.Host = r.Host
	if c := r.Header.Get("Cookie"); c != "" {
		req.Header.Set("Cookie", c)
	}
	rec := httptest.NewRecorder()
	routerPrincipal.ServeHTTP(rec, req)
	if rec.Code != 200 {
		var e map[string]any
		if json.Unmarshal(rec.Body.Bytes(), &e) == nil && e["erro"] != nil {
			return nil, "", errors.New(strings.TrimSuffix(e["erro"].(string), "."))
		}
		return nil, "", errors.New("o ficheiro não está disponível")
	}
	nome := ""
	if _, p, err := mime.ParseMediaType(rec.Header().Get("Content-Disposition")); err == nil {
		nome = p["filename"]
	}
	if nome == "" {
		nome = path.Base(strings.SplitN(u, "?", 2)[0])
		if n, err := url.PathUnescape(nome); err == nil {
			nome = n
		}
	}
	return rec.Body.Bytes(), nome, nil
}

// POST /api/nativo/guardar-url {url, nome?}
func hNativoGuardarURL(w http.ResponseWriter, r *http.Request, s *Session) {
	var q struct{ URL, Nome string }
	if err := readJSON(r, &q, 1<<16); err != nil {
		errOut(w, 400, "Pedido inválido.")
		return
	}
	dados, nome, err := pedidoInterno(r, q.URL)
	if err != nil {
		errOut(w, 400, "Não foi possível obter o ficheiro: "+err.Error()+".")
		return
	}
	if q.Nome != "" {
		nome = q.Nome
	}
	destino, err := guardarComDialogo(nome, dados)
	if err != nil {
		errOut(w, 500, err.Error())
		return
	}
	respostaGravado(w, s, destino)
}

// pasta temporária para abrir anexos e documentos da Biblioteca no programa associado
func pastaTemporaria() string { return filepath.Join(os.TempDir(), "SGRH-Maravia-abertos") }

func limparTemporarios() { _ = os.RemoveAll(pastaTemporaria()) }

// POST /api/nativo/abrir-url {url}: abre um anexo ou documento da Biblioteca no programa associado.
func hNativoAbrirURL(w http.ResponseWriter, r *http.Request, s *Session) {
	var q struct{ URL, Nome string }
	if err := readJSON(r, &q, 1<<16); err != nil {
		errOut(w, 400, "Pedido inválido.")
		return
	}
	dados, nome, err := pedidoInterno(r, q.URL)
	if err != nil {
		errOut(w, 400, "Não foi possível abrir o ficheiro: "+err.Error()+".")
		return
	}
	if q.Nome != "" {
		nome = q.Nome
	}
	dir := filepath.Join(pastaTemporaria(), aleatorio(6))
	if err := os.MkdirAll(dir, permDir); err != nil {
		errOut(w, 500, "Não foi possível preparar o ficheiro.")
		return
	}
	fp := filepath.Join(dir, nomeFicheiroWin(nome))
	if err := os.WriteFile(fp, dados, 0o600); err != nil {
		errOut(w, 500, "Não foi possível preparar o ficheiro.")
		return
	}
	if err := abrirSistema(fp, false); err != nil {
		errOut(w, 500, "O Windows não conseguiu abrir o ficheiro: "+err.Error())
		return
	}
	jsonOut(w, 200, map[string]any{"ok": true, "nome": filepath.Base(fp)})
}

// POST /api/nativo/abrir {caminho, pasta}: abre um ficheiro gravado nesta sessão (ou a sua pasta).
func hNativoAbrir(w http.ResponseWriter, r *http.Request, s *Session) {
	var q struct {
		Caminho string
		Pasta   bool
	}
	if err := readJSON(r, &q, 1<<16); err != nil {
		errOut(w, 400, "Pedido inválido.")
		return
	}
	c := filepath.Clean(q.Caminho)
	gravadosMu.Lock()
	ok := gravados[c]
	gravadosMu.Unlock()
	if !ok {
		errOut(w, 403, "Só se podem abrir os ficheiros gravados pelo programa nesta sessão.")
		return
	}
	if _, err := os.Stat(c); err != nil {
		errOut(w, 404, "O ficheiro já não está nessa pasta.")
		return
	}
	if err := abrirSistema(c, q.Pasta); err != nil {
		errOut(w, 500, "O Windows não conseguiu abrir: "+err.Error())
		return
	}
	jsonOut(w, 200, map[string]any{"ok": true})
}

// POST /api/nativo/escolher {titulo, extensoes:[".key"], maxMB}: janela «Abrir» do Windows; devolve o conteúdo.
func hNativoEscolher(w http.ResponseWriter, r *http.Request, s *Session) {
	var q struct {
		Titulo    string
		Extensoes []string
		MaxMB     int
	}
	if err := readJSON(r, &q, 1<<16); err != nil {
		errOut(w, 400, "Pedido inválido.")
		return
	}
	fs := []filtroFicheiro{}
	if len(q.Extensoes) > 0 {
		pads := []string{}
		for _, e := range q.Extensoes {
			e = strings.ToLower(strings.TrimSpace(e))
			if strings.HasPrefix(e, ".") && !strings.ContainsAny(e, `*;\/`) {
				pads = append(pads, "*"+e)
			}
		}
		if len(pads) > 0 {
			f := filtrosPara("x" + strings.TrimPrefix(pads[0], "*"))[0]
			if len(pads) > 1 || f.Padrao == "*.*" {
				f = filtroFicheiro{"Ficheiros (" + strings.Join(pads, ", ") + ")", strings.Join(pads, ";")}
			}
			fs = append(fs, f)
		}
	}
	fs = append(fs, filtroFicheiro{"Todos os ficheiros (*.*)", "*.*"})
	titulo := q.Titulo
	if titulo == "" {
		titulo = "Abrir"
	}
	p := lerPrefJanela()
	fp, err := dialogoAbrir(titulo, p.Pasta, fs)
	if err != nil {
		errOut(w, 500, err.Error())
		return
	}
	if fp == "" {
		jsonOut(w, 200, map[string]any{"cancelado": true})
		return
	}
	max := int64(q.MaxMB)
	if max <= 0 || max > 300 {
		max = 300
	}
	st, err := os.Stat(fp)
	if err != nil {
		errOut(w, 400, "Não foi possível ler o ficheiro escolhido.")
		return
	}
	if st.Size() > max<<20 {
		errOut(w, 400, "O ficheiro escolhido é demasiado grande.")
		return
	}
	b, err := os.ReadFile(fp)
	if err != nil {
		errOut(w, 400, "O Windows não deixou ler o ficheiro: copie-o para o Ambiente de Trabalho e tente de novo.")
		return
	}
	p.Pasta = filepath.Dir(fp)
	gravarPrefJanela(p)
	jsonOut(w, 200, map[string]any{"ok": true, "nome": filepath.Base(fp), "tamanho": len(b), "conteudo": base64.StdEncoding.EncodeToString(b)})
}

// POST /api/nativo/pdf {nome, paisagem, titulo, assunto, palavras, categoria}: a interface já pôs o documento
// na área de impressão da janela; o programa pergunta onde gravar e cria o PDF directamente.
func hNativoPDF(w http.ResponseWriter, r *http.Request, s *Session) {
	var q struct {
		Nome, Titulo, Assunto, Palavras, Categoria string
		Paisagem                                   bool
		Margens                                    []float64 // cm: superior, inferior, esquerda, direita
	}
	if err := readJSON(r, &q, 1<<16); err != nil {
		errOut(w, 400, "Pedido inválido.")
		return
	}
	if !pdfDisponivel() {
		errOut(w, 400, "Este computador não consegue criar PDF directamente: use «Imprimir» e escolha «Microsoft Print to PDF».")
		return
	}
	pdfMuHTTP.Lock()
	defer pdfMuHTTP.Unlock()
	nome := nomeFicheiroWin(strings.TrimSuffix(q.Nome, ".pdf") + ".pdf")
	p := lerPrefJanela()
	pasta := p.PastaPDF
	if pasta == "" {
		pasta = p.Pasta
	}
	destino, err := dialogoGuardar("Guardar em PDF", pasta, nome, filtrosPara(nome))
	if err != nil {
		errOut(w, 500, err.Error())
		return
	}
	if destino == "" {
		jsonOut(w, 200, map[string]any{"cancelado": true})
		return
	}
	if !strings.EqualFold(filepath.Ext(destino), ".pdf") {
		destino += ".pdf"
	}
	tmp := filepath.Join(os.TempDir(), "sgrh-"+aleatorio(6)+".pdf")
	defer os.Remove(tmp)
	mg := [4]float64{1.4, 1.4, 1.2, 1.2}
	for i := 0; i < 4 && i < len(q.Margens); i++ {
		if q.Margens[i] >= 0 && q.Margens[i] <= 6 {
			mg[i] = q.Margens[i]
		}
	}
	if err := imprimirPDF(tmp, q.Paisagem, mg); err != nil {
		errOut(w, 500, "Não foi possível criar o PDF: "+err.Error()+".")
		return
	}
	b, err := os.ReadFile(tmp)
	if err != nil || len(b) < 8 {
		errOut(w, 500, "Não foi possível criar o PDF.")
		return
	}
	titulo := q.Titulo
	if titulo == "" {
		titulo = strings.TrimSuffix(filepath.Base(destino), ".pdf")
	}
	if nb, err := definirPropriedadesPDF(b, propriedadesPDF{Titulo: titulo, Autor: autorDocumentos(), Assunto: q.Assunto,
		Palavras: q.Palavras, Categoria: q.Categoria, Criador: appName + " " + appVersion}); err == nil {
		b = nb
	} else {
		logger.Println("pdf: propriedades:", err)
	}
	if err := os.WriteFile(destino, b, 0o644); err != nil {
		if errors.Is(err, os.ErrPermission) {
			errOut(w, 500, "O ficheiro está aberto noutro programa ou a pasta não permite gravar: feche-o ou escolha outra pasta.")
			return
		}
		errOut(w, 500, traduzirErroFicheiro(err).Error())
		return
	}
	p.PastaPDF = filepath.Dir(destino)
	gravarPrefJanela(p)
	gravadosMu.Lock()
	gravados[filepath.Clean(destino)] = true
	gravadosMu.Unlock()
	respostaGravado(w, s, destino)
}

func autorDocumentos() string {
	store.mu.RLock()
	defer store.mu.RUnlock()
	if a, _ := store.cfg["autorDocumentos"].(string); strings.TrimSpace(a) != "" {
		return a
	}
	return "Alberto Adélia Manhice"
}

// ---------------------------------------------------------------- janela

// POST /api/janela/mostrar: outra abertura do programa pede para mostrar a janela (só do próprio computador).
func hJanelaMostrar(w http.ResponseWriter, r *http.Request) {
	if !pedidoLocal(r) {
		errOut(w, 403, "Pedido recusado.")
		return
	}
	if mostrarJanela() {
		jsonOut(w, 200, map[string]any{"ok": true})
		return
	}
	pedirJanela()
	jsonOut(w, 200, map[string]any{"ok": true, "aberta": true})
}

// POST /api/janela/abrir: a página aberta no Edge (versões anteriores à 2.4) pede a janela própria.
func hJanelaAbrir(w http.ResponseWriter, r *http.Request) {
	if !pedidoLocal(r) {
		errOut(w, 403, "Pedido recusado.")
		return
	}
	if janelaNativa() {
		jsonOut(w, 200, map[string]any{"ok": true, "jaAberta": true})
		return
	}
	if janelaPropriaPossivel() {
		pedirJanela()
		jsonOut(w, 200, map[string]any{"ok": true})
		return
	}
	jsonOut(w, 200, map[string]any{"ok": false})
}

func pedirJanela() {
	select {
	case abrirJanelaC <- struct{}{}:
	default:
	}
}

// pedirMostrarJanela é usado pela segunda abertura do programa.
func pedirMostrarJanela(porta int) bool {
	c := http.Client{Timeout: 3 * time.Second}
	resp, err := c.Post("http://127.0.0.1:"+itoa(porta)+"/api/janela/mostrar", "application/json", bytes.NewReader([]byte("{}")))
	if err != nil {
		return false
	}
	resp.Body.Close()
	return resp.StatusCode == 200
}

func itoa(n int) string {
	b, _ := json.Marshal(n)
	return string(b)
}

func filepathDir(p string) string { return filepath.Dir(p) }
