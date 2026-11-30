// SGRH-Marávia – Sistema de Gestão de Recursos Humanos do SDEJT de Marávia
// Servidor local (biblioteca padrão de Go) com interface Web embutida.
// Versão 2.0 – reforço de segurança, integridade e privacidade segundo os
// relatórios técnicos de análise de 18/11/2026.
// Autor: Alberto Adélia Manhice
package main

import (
	"bytes"
	"context"
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"crypto/sha256"
	"embed"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"io/fs"
	"log"
	"mime"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"runtime/debug"
	"sort"
	"strings"
	"sync"
	"time"
)

const (
	appName    = "SGRH-Marávia"
	appVersion = "2.10.0"
	appSig     = "SGRH-MARAVIA-RRH"
	dataSchema = 2
	permDir    = 0o700
	permFile   = 0o600
)

//go:embed web
var webFS embed.FS

//go:embed biblioteca.json
var catalogoJSON []byte

var (
	baseDir   string
	dataDir   string
	bibDir    string
	logger    *log.Logger
	store     *Store
	shutdownC = make(chan struct{}, 1)
	lastBeat  = time.Now()
	beatMu    sync.Mutex
	beatSeen  bool
	modoRede  bool

	esperarJanelaAntiga bool // reinício de actualização vindo de uma versão com a janela do Edge
)

// Colecções permitidas e prefixos de identificadores.
var colecoes = map[string]string{
	"funcionarios": "F", "unidades": "U", "movimentos": "M", "ausencias": "A",
	"avaliacoes": "AV", "formacoes": "FO", "requisicoes": "RQ", "quadro": "Q",
	"documentos": "D", "anexos": "AX", "potencial": "P", "agenda": "AG",
	"utilizadores": "UT", "planificacao": "PL", "processos": "PR", "excepcoes": "EX",
	"sugestoes": "SG", "relatorios": "RL", "previdencia": "PV", "provasVida": "VD", "mensagens": "MS",
}

// Ficheiros que podem existir numa cópia de segurança (lista explícita).
func ficheiroPermitidoNaCopia(nome string) bool {
	if strings.HasPrefix(nome, "biblioteca-adicionados/") {
		parts := strings.Split(nome, "/")
		return len(parts) == 2 && parts[1] != "" && !strings.Contains(nome, "..") && !strings.Contains(nome, "\\")
	}
	if strings.HasPrefix(nome, "anexos/") || strings.HasPrefix(nome, "mapas/") || strings.HasPrefix(nome, "fotos-utilizadores/") {
		parts := strings.Split(nome, "/")
		return len(parts) >= 2 && len(parts) <= 3 && !strings.Contains(nome, "..") && !strings.Contains(nome, "\\")
	}
	if nome == "configuracao.json" || nome == "auditoria.jsonl" || nome == "eliminados.jsonl" || nome == "biblioteca-extra.json" {
		return true
	}
	for c := range colecoes {
		if nome == c+".json" {
			return true
		}
	}
	return false
}

func dentroDe(base, alvo string) bool {
	rel, err := filepath.Rel(base, alvo)
	if err != nil {
		return false
	}
	return rel != ".." && !strings.HasPrefix(rel, ".."+string(filepath.Separator)) && !filepath.IsAbs(rel)
}

func main() {
	porta := flag.Int("porta", 0, "porta do servidor local")
	rede := flag.Bool("rede", false, "permitir acesso de outros computadores da rede local (HTTPS)")
	semJanela := flag.Bool("sem-janela", false, "não abrir a janela do programa")
	pasta := flag.String("dados", "", "pasta de dados (por omissão: pasta 'dados' junto ao programa)")
	actualizado := flag.Bool("actualizado", false, "reinício depois de instalar uma actualização")
	janelaPropriaAntes := flag.Bool("janela-propria", false, "a versão anterior usava a janela própria (actualização)")
	flag.Parse()

	exe, err := os.Executable()
	if err == nil {
		exe, _ = filepath.EvalSymlinks(exe)
		baseDir = filepath.Dir(exe)
	} else {
		baseDir, _ = os.Getwd()
	}
	dataDir = filepath.Join(baseDir, "dados")
	if *pasta != "" {
		dataDir, _ = filepath.Abs(*pasta)
	}
	bibDir = filepath.Join(baseDir, "Biblioteca")
	if err := os.MkdirAll(dataDir, permDir); err != nil {
		mostrarErro("Não foi possível criar a pasta de dados:\n" + dataDir + "\n\n" + err.Error())
		os.Exit(1)
	}
	_ = os.MkdirAll(bibDir, 0o755)
	// versões anteriores escreviam no registo o endereço completo do serviço remoto: limpar
	if b, err := os.ReadFile(filepath.Join(dataDir, "registo.log")); err == nil && bytes.Contains(b, []byte("script.google.com")) {
		_ = os.WriteFile(filepath.Join(dataDir, "registo.log"), []byte(limparMensagem(string(b))), permFile)
	}
	lf, _ := os.OpenFile(filepath.Join(dataDir, "registo.log"), os.O_CREATE|os.O_APPEND|os.O_WRONLY, permFile)
	if lf != nil {
		logger = log.New(lf, "", log.LstdFlags)
		// 2.4.1: as falhas graves (também as da janela, que usa o registo padrão do Go) ficam no registo
		log.SetOutput(lf)
		_ = debug.SetCrashOutput(lf, debug.CrashOptions{})
	} else {
		logger = log.New(os.Stderr, "", log.LstdFlags)
	}
	logger.Printf("a iniciar %s %s (%s)", appName, appVersion, filepath.Base(os.Args[0]))
	defer func() {
		if r := recover(); r != nil {
			logger.Printf("falha grave: %v\n%s", r, debug.Stack())
			mostrarErro(fmt.Sprintf("O SGRH-Marávia %s encontrou um erro e vai fechar:\n%v\n\nO pormenor ficou em dados\\registo.log.", appVersion, r))
			os.Exit(2)
		}
	}()

	sc := carregarServidorCfg()
	if *porta > 0 {
		sc.Porta = *porta
	}
	if *rede {
		sc.Rede = true
	}
	modoRede = sc.Rede

	if *actualizado { // esperar que a versão anterior termine e liberte a porta
		for i := 0; i < 40; i++ {
			if ok, _ := pingExisting(sc.Porta); !ok {
				break
			}
			time.Sleep(500 * time.Millisecond)
		}
		// Com a janela própria (2.4 ou mais recente), a versão anterior fecha a sua janela e esta abre outra.
		// Vindo de uma versão que usava o Edge, a janela do Edge reconecta-se sozinha e pede depois a
		// janela própria (ver /api/janela/abrir).
		if !*janelaPropriaAntes {
			esperarJanelaAntiga = true
		}
	}
	if ok, v := pingExisting(sc.Porta); ok {
		if v != appVersion && compararVersoes(v, appVersion) < 0 && fecharVersaoAnterior(sc.Porta, v) {
			// a versão antiga foi fechada: continuar o arranque desta versão
			logger.Printf("versão anterior %s fechada para abrir a %s", v, appVersion)
		}
	}
	if ok, v := pingExisting(sc.Porta); ok {
		if v != appVersion {
			logger.Printf("outra versão aberta (%s): arranque cancelado", v)
			mostrarErro("Já está aberta outra versão do SGRH-Marávia (" + v + ").\n\n" +
				"Para usar a versão " + appVersion + ", feche primeiro a versão aberta:\n" +
				"menu do utilizador › «Encerrar o programa» (ou, no Gestor de Tarefas, termine «SGRH-Maravia»).\n\n" +
				"Depois abra de novo este ficheiro.")
			return
		}
		if !*semJanela && !pedirMostrarJanela(sc.Porta) {
			abrirJanelaEdge(fmt.Sprintf("http://127.0.0.1:%d/", sc.Porta), false)
		}
		return
	}

	store, err = newStore()
	if err != nil {
		mostrarErro("Erro ao abrir os dados:\n" + err.Error())
		os.Exit(1)
	}
	carregarSeguranca()
	garantirMaximo()
	lerLigacaoEmbutida()
	migrarBiblioteca()
	copiaAutomatica()
	limparTemporarios()

	mux := novoRouter()
	var ln net.Listener
	p := sc.Porta
	for i := 0; i < 15; i++ {
		ln, err = net.Listen("tcp", fmt.Sprintf("127.0.0.1:%d", p))
		if err == nil {
			break
		}
		p++
	}
	if err != nil {
		mostrarErro("Não foi possível iniciar o servidor local:\n" + err.Error())
		os.Exit(1)
	}
	_ = mime.AddExtensionType(".js", "text/javascript; charset=utf-8")
	_ = mime.AddExtensionType(".geojson", "application/geo+json")
	_ = mime.AddExtensionType(".svg", "image/svg+xml")
	srv := &http.Server{Handler: seguranca(mux), ReadHeaderTimeout: 20 * time.Second}
	go func() {
		if err := srv.Serve(ln); err != nil && !errors.Is(err, http.ErrServerClosed) {
			logger.Println("servidor:", err)
		}
	}()
	url := fmt.Sprintf("http://127.0.0.1:%d/", p)

	// Modo de rede: só HTTPS (certificado próprio gerado na primeira utilização).
	var srvTLS *http.Server
	if sc.Rede {
		cert, err := certificadoTLS()
		if err != nil {
			logger.Println("TLS:", err)
		} else {
			srvTLS = &http.Server{Addr: fmt.Sprintf("0.0.0.0:%d", sc.PortaRede), Handler: seguranca(mux), ReadHeaderTimeout: 20 * time.Second, TLSConfig: cert}
			go func() {
				if err := srvTLS.ListenAndServeTLS("", ""); err != nil && !errors.Is(err, http.ErrServerClosed) {
					logger.Println("servidor HTTPS:", err)
				}
			}()
		}
	}
	logger.Printf("%s %s iniciado em %s (rede=%v, dados=%s)", appName, appVersion, url, sc.Rede, dataDir)

	go func() {
		t := time.NewTicker(6 * time.Hour)
		for range t.C {
			copiaAutomatica()
		}
	}()
	go cicloIntegracao()
	go cicloSincronizacao()
	go cicloPresenca()
	go cicloCaixa()
	go marcarEmUso()
	go limparLixoBiblioteca()
	go limparAnexosMsg()
	go cicloActualizacoes()
	limparActualizacaoAnterior()
	go autoLigarPrograma()
	go func() {
		<-reinicioC
		select {
		case shutdownC <- struct{}{}:
		default:
		}
	}()

	// Fim do programa: «Encerrar o programa», actualização instalada ou janela fechada.
	fimC := make(chan struct{})
	var fimOnce sync.Once
	terminar := func() { fimOnce.Do(func() { close(fimC); fecharJanelaPropria() }) }
	go func() { <-shutdownC; terminar() }()

	if !*semJanela && !esperarJanelaAntiga {
		pedirJanela()
	}
	if esperarJanelaAntiga && !*semJanela {
		// se a janela do Edge da versão anterior não voltar, abrir a janela própria ao fim de 45 s
		go func() {
			time.Sleep(45 * time.Second)
			beatMu.Lock()
			viu := beatSeen
			beatMu.Unlock()
			if !viu && !janelaPropriaActiva() {
				pedirJanela()
			}
		}()
	}
	// Edge («modo aplicação»): se a página deixar de dar sinal durante 4 minutos, o programa termina.
	go func() {
		for {
			time.Sleep(30 * time.Second)
			if sc.Rede || *semJanela || janelaPropriaActiva() {
				continue
			}
			beatMu.Lock()
			morto := beatSeen && time.Since(lastBeat) > 4*time.Minute
			beatMu.Unlock()
			if morto {
				terminar()
				return
			}
		}
	}()

ciclo:
	for {
		select {
		case <-fimC:
			break ciclo
		case <-abrirJanelaC:
			if janelaPropriaPossivel() {
				// corre no fio principal até a janela ser fechada ou o programa encerrado
				if correrJanelaPropria(url, sc.Rede) {
					terminar()
					break ciclo
				}
			}
			go func() {
				if abrirJanelaEdge(url, true) && !sc.Rede && !janelaPropriaActiva() {
					terminar()
				}
			}()
		}
	}
	limparTemporarios()
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	_ = srv.Shutdown(ctx)
	if srvTLS != nil {
		_ = srvTLS.Shutdown(ctx)
	}
	logger.Println("encerrado")
}

type servidorCfg struct {
	Porta     int  `json:"porta"`
	PortaRede int  `json:"portaRede"`
	Rede      bool `json:"partilharNaRede"`
}

func carregarServidorCfg() servidorCfg {
	sc := servidorCfg{Porta: 8650, PortaRede: 8651}
	fp := filepath.Join(dataDir, "servidor.json")
	if b, err := os.ReadFile(fp); err == nil {
		_ = json.Unmarshal(b, &sc)
	}
	if sc.Porta <= 0 {
		sc.Porta = 8650
	}
	if sc.PortaRede <= 0 {
		sc.PortaRede = 8651
	}
	b, _ := json.MarshalIndent(sc, "", "  ")
	_ = os.WriteFile(fp, b, permFile)
	return sc
}

func novoRouter() *http.ServeMux {
	mux := http.NewServeMux()
	sub, _ := fs.Sub(webFS, "web")
	mux.Handle("/", noCache(http.FileServer(http.FS(sub))))
	mux.HandleFunc("GET /api/estado", hStatus)
	mux.HandleFunc("POST /api/configurar", hSetup)
	mux.HandleFunc("POST /api/entrar", hLogin)
	mux.HandleFunc("POST /api/sair", hLogout)
	mux.HandleFunc("POST /api/senha", requireAuth(hSenha))
	mux.HandleFunc("POST /api/eu/preferencias", requireAuth(hPreferenciasEu))
	mux.HandleFunc("POST /api/eu", requireAuth(hPerfilProprio))
	mux.HandleFunc("POST /api/eu/foto", requireAuth(hFotoUtilizador))
	mux.HandleFunc("GET /fotos-utilizadores/{id}", hVerFotoUtilizador)
	mux.HandleFunc("GET /api/tudo", requireAuth(hTudo))
	mux.HandleFunc("/api/col/{col}", requireAuth(hCol))
	mux.HandleFunc("DELETE /api/col/{col}/{id}", requireAuth(hColDelete))
	mux.HandleFunc("/api/configuracao", requireAuth(hConfig))
	mux.HandleFunc("GET /api/auditoria", requireAuth(hAuditoria))
	mux.HandleFunc("GET /api/mensagens", requireAuth(hMensagensLista))
	mux.HandleFunc("POST /api/mensagens", requireAuth(hMensagemEnviar))
	mux.HandleFunc("POST /api/mensagens/lidas", requireAuth(hMensagensLidas))
	mux.HandleFunc("GET /api/mensagens/novas", requireAuth(hMensagensNovas))
	mux.HandleFunc("GET /api/mensagens/{id}/anexos/{n}", requireAuth(hMensagemAnexo))
	mux.HandleFunc("POST /api/mensagens/{id}/editar", requireAuth(hMensagemEditar))
	mux.HandleFunc("POST /api/mensagens/{id}/apagar", requireAuth(hMensagemApagar))
	mux.HandleFunc("GET /api/presenca", requireAuth(hPresenca))
	mux.HandleFunc("GET /api/mensagens/contactos", requireAuth(hMensagensContactos))
	mux.HandleFunc("POST /api/assistente", requireAuth(hAssistente))
	mux.HandleFunc("GET /api/assistente/historico", requireAuth(hAssistenteHistorico))
	mux.HandleFunc("DELETE /api/assistente/historico", requireAuth(hAssistenteHistorico))
	mux.HandleFunc("GET /api/acesso/info", hAcessoInfo)
	mux.HandleFunc("POST /api/acesso/pedir", hAcessoPedir)
	mux.HandleFunc("POST /api/acesso/estado", hAcessoEstado)
	mux.HandleFunc("GET /api/acesso/pedidos", requireAdmin(hAcessoPedidos))
	mux.HandleFunc("POST /api/acesso/decidir", requireAdmin(hAcessoDecidir))
	mux.HandleFunc("POST /api/ligacao/emergencia", requireMaximo(hEmergenciaGerar))
	mux.HandleFunc("POST /api/ligacao/emergencia/usar", hEmergenciaUsar)
	mux.HandleFunc("GET /api/versao-web", requireMaximo(hVersaoWeb))
	mux.HandleFunc("POST /api/sync/documentos", requireAuth(hSyncDocumentos))
	mux.HandleFunc("POST /api/computador/desligar", requireAuth(hComputadorDesligar))
	mux.HandleFunc("POST /api/auditoria", requireAuth(hAuditoriaRegistar))
	mux.HandleFunc("POST /api/anexos/{fid}", requireAuth(hUpload))
	mux.HandleFunc("GET /anexos/", hAnexo)
	mux.HandleFunc("GET /api/biblioteca", requireAuth(hBiblioteca))
	mux.HandleFunc("POST /api/biblioteca", requireAuth(hBibUpload))
	mux.HandleFunc("DELETE /api/biblioteca", requireAuth(hBibApagar))
	mux.HandleFunc("GET /biblioteca/", hBibFile)
	mux.HandleFunc("/api/copias", requireAuth(hCopias))
	mux.HandleFunc("GET /api/copias/{nome}", hCopiaDownload)
	mux.HandleFunc("POST /api/copias/{nome}/validar", requireAuth(hValidarCopia))
	mux.HandleFunc("GET /api/chave-copias", requireMaximo(hChaveCopias))
	mux.HandleFunc("POST /api/restaurar", requireMaximo(hRestaurar))
	mux.HandleFunc("POST /api/base-inicial", requireAdmin(hBaseInicial))
	mux.HandleFunc("GET /api/mapas", requireAuth(hMapas))
	mux.HandleFunc("POST /api/mapas/{nivel}", requireAuth(hMapaUpload))
	mux.HandleFunc("DELETE /api/mapas/{nivel}", requireAuth(hMapaDelete))
	mux.HandleFunc("POST /api/integracao/testar", requireMaximo(hIntegracaoTestar))
	mux.HandleFunc("POST /api/integracao/enviar", requireAuth(hIntegracaoEnviar))
	mux.HandleFunc("GET /api/integracao/versao", requireAuth(hIntegracaoVersao))
	mux.HandleFunc("POST /api/integracao/versao", requireAuth(hIntegracaoVersao))
	mux.HandleFunc("POST /api/integracao/copia", requireMaximo(hIntegracaoCopia))
	mux.HandleFunc("POST /api/bloquear", requireAuth(hBloquear))
	mux.HandleFunc("POST /api/desbloquear", requireAuth(hDesbloquear))
	mux.HandleFunc("GET /api/sync/estado", requireAuth(hSyncEstado))
	mux.HandleFunc("POST /api/sync/inicial", hSyncInicial)
	mux.HandleFunc("POST /api/sync/agora", requireAuth(hSyncAgora))
	mux.HandleFunc("GET /api/novo/estado", hEstadoNovo)
	mux.HandleFunc("GET /api/actualizacao", requireAuth(hActEstado))
	mux.HandleFunc("POST /api/actualizacao", requireAuth(hActEstado))
	mux.HandleFunc("POST /api/actualizacao/instalar", requireAuth(hActInstalar))
	mux.HandleFunc("GET /api/actualizacao/progresso", requireAuth(hActProgresso))
	mux.HandleFunc("POST /api/actualizacao/publicar", requireMaximo(hActPublicar))
	mux.HandleFunc("POST /api/novo/entrar", hEntrarNovoComputador)
	mux.HandleFunc("GET /api/pacote-instalacao", requireAuth(hPacoteInstalacao))
	mux.HandleFunc("GET /api/novo/progresso", hNovoProgresso)
	mux.HandleFunc("GET /mosaicos/{fonte}/{z}/{x}/{y}", hMosaico)
	mux.HandleFunc("GET /api/ligacao/codigo", requireAuth(hCodigoLigacao))
	mux.HandleFunc("GET /api/pacote-dados", requireAdmin(hPacoteDadosGerar))
	mux.HandleFunc("POST /api/pacote-dados", requireAdmin(hPacoteDadosAbrir))
	mux.HandleFunc("GET /api/previdencia/resumo", requireAuth(hPrevResumo))
	mux.HandleFunc("GET /api/sync/conflitos", requireAdmin(hSyncConflitos))
	mux.HandleFunc("DELETE /api/sync/conflitos", requireMaximo(hSyncConflitos))
	mux.HandleFunc("POST /api/sync/chave", requireMaximo(hSyncChave))
	mux.HandleFunc("POST /api/sync/migrar", requireMaximo(hSyncMigrar))
	mux.HandleFunc("GET /api/sync/codigo-segredo", requireMaximo(hSyncSegredo))
	mux.HandleFunc("POST /api/pulso", hBeat)
	mux.HandleFunc("POST /api/encerrar", requireAuth(hSair))
	// janela própria (2.4): ficheiros pelas janelas do Windows e PDF directo
	mux.HandleFunc("GET /api/nativo", hNativoEstado)
	mux.HandleFunc("POST /api/nativo/guardar", requireAuth(exigirNativo(hNativoGuardar)))
	mux.HandleFunc("POST /api/nativo/guardar-url", requireAuth(exigirNativo(hNativoGuardarURL)))
	mux.HandleFunc("POST /api/nativo/abrir-url", requireAuth(exigirNativo(hNativoAbrirURL)))
	mux.HandleFunc("POST /api/nativo/abrir", requireAuth(exigirNativo(hNativoAbrir)))
	mux.HandleFunc("POST /api/nativo/escolher", requireAuth(exigirNativo(hNativoEscolher)))
	mux.HandleFunc("POST /api/nativo/pdf", requireAuth(exigirNativo(hNativoPDF)))
	mux.HandleFunc("POST /api/janela/mostrar", hJanelaMostrar)
	mux.HandleFunc("POST /api/janela/abrir", hJanelaAbrir)
	routerPrincipal = mux
	return mux
}

// Cabeçalhos de segurança aplicados a todas as respostas.
func seguranca(h http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("X-Frame-Options", "SAMEORIGIN")
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Header().Set("Content-Security-Policy", "default-src 'self'; img-src 'self' data: blob: https://*.tile.openstreetmap.org https://server.arcgisonline.com; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-eval'; connect-src 'self'; worker-src 'self' blob:; font-src 'self' data:; frame-ancestors 'self'; object-src 'none'; base-uri 'self'")
		if r.TLS != nil {
			w.Header().Set("Strict-Transport-Security", "max-age=31536000")
		}
		h.ServeHTTP(w, r)
	})
}

func noCache(h http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-cache")
		h.ServeHTTP(w, r)
	})
}

func pingExisting(port int) (bool, string) {
	c := http.Client{Timeout: 1500 * time.Millisecond}
	resp, err := c.Get(fmt.Sprintf("http://127.0.0.1:%d/api/estado", port))
	if err != nil {
		return false, ""
	}
	defer resp.Body.Close()
	var m map[string]any
	_ = json.NewDecoder(resp.Body).Decode(&m)
	v, _ := m["versao"].(string)
	return m["assinatura"] == appSig, v
}

// ---------------------------------------------------------------- utilitários HTTP

func jsonOut(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(v)
}

func errOut(w http.ResponseWriter, code int, msg string) {
	jsonOut(w, code, map[string]any{"erro": msg})
}

func readJSON(r *http.Request, v any, limite int64) error {
	dec := json.NewDecoder(io.LimitReader(r.Body, limite))
	return dec.Decode(v)
}

func newID(prefix string) string {
	b := make([]byte, 4)
	_, _ = rand.Read(b)
	return prefix + time.Now().Format("060102150405") + hex.EncodeToString(b)
}

func aleatorio(n int) string {
	b := make([]byte, n)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

func nowISO() string { return time.Now().Format("2006-01-02T15:04:05") }

func hBeat(w http.ResponseWriter, r *http.Request) {
	beatMu.Lock()
	lastBeat = time.Now()
	beatSeen = true
	beatMu.Unlock()
	jsonOut(w, 200, map[string]any{"ok": true})
}

func hSair(w http.ResponseWriter, r *http.Request, s *Session) {
	if s.Perfil != "Administrador" && modoRede {
		errOut(w, 403, "Só o Administrador pode encerrar o servidor partilhado.")
		return
	}
	audit(s.User, "encerrar", "sistema", "", "Encerrou o sistema", nil)
	jsonOut(w, 200, map[string]any{"ok": true})
	go func() {
		time.Sleep(400 * time.Millisecond)
		select {
		case shutdownC <- struct{}{}:
		default:
		}
	}()
}

// ---------------------------------------------------------------- cifragem (AES-256-GCM)

func chaveCopias() ([]byte, error) {
	dir := filepath.Join(dataDir, ".chave")
	_ = os.MkdirAll(dir, permDir)
	fp := filepath.Join(dir, "copias.key")
	if b, err := os.ReadFile(fp); err == nil && len(b) == 32 {
		return b, nil
	}
	k := make([]byte, 32)
	if _, err := rand.Read(k); err != nil {
		return nil, err
	}
	if err := os.WriteFile(fp, k, permFile); err != nil {
		return nil, err
	}
	return k, nil
}

var magicCopia = []byte("SGRHBAK2")

func cifrar(chave, dados []byte) ([]byte, error) {
	blk, err := aes.NewCipher(chave)
	if err != nil {
		return nil, err
	}
	g, err := cipher.NewGCM(blk)
	if err != nil {
		return nil, err
	}
	nonce := make([]byte, g.NonceSize())
	_, _ = rand.Read(nonce)
	out := append([]byte{}, magicCopia...)
	out = append(out, nonce...)
	return g.Seal(out, nonce, dados, magicCopia), nil
}

func decifrar(chave, dados []byte) ([]byte, error) {
	if !bytes.HasPrefix(dados, magicCopia) {
		return nil, errors.New("não é uma cópia cifrada do SGRH")
	}
	blk, err := aes.NewCipher(chave)
	if err != nil {
		return nil, err
	}
	g, err := cipher.NewGCM(blk)
	if err != nil {
		return nil, err
	}
	d := dados[len(magicCopia):]
	if len(d) < g.NonceSize() {
		return nil, errors.New("cópia truncada")
	}
	return g.Open(nil, d[:g.NonceSize()], d[g.NonceSize():], magicCopia)
}

func sha256hex(b []byte) string { h := sha256.Sum256(b); return hex.EncodeToString(h[:]) }

func b64(b []byte) string { return base64.StdEncoding.EncodeToString(b) }

// ordenação estável de chaves (para respostas determinísticas)
func chavesOrdenadas(m map[string]Doc) []string {
	ks := make([]string, 0, len(m))
	for k := range m {
		ks = append(ks, k)
	}
	sort.Strings(ks)
	return ks
}

// pasta da Biblioteca onde ficam os documentos acrescentados pelos utilizadores
const pastaAdicionados = "08 Documentos Adicionados"

// migrarBiblioteca dá às pastas da Biblioteca nomes com maiúsculas iniciais (versão 2.2) e actualiza
// as referências dos documentos acrescentados.
func migrarBiblioteca() {
	ren := [][2]string{{"01 Legislação actual", "01 Legislação Actual"}, {"02 Legislação POEMA (histórica)", "02 Legislação POEMA (Histórica)"},
		{"03 Modelos e procedimentos", "03 Modelos e Procedimentos"}, {"04 Planificação e estratégias", "04 Planificação e Estratégias"},
		{"06 SIGEDAP (2009, histórico)", "06 SIGEDAP (2009, Histórico)"}, {"05 Adicionados", pastaAdicionados}}
	for _, r := range ren {
		a, b := filepath.Join(bibDir, r[0]), filepath.Join(bibDir, r[1])
		if _, err := os.Stat(a); err != nil {
			continue
		}
		if _, err := os.Stat(b); err == nil {
			// já existe: mover o conteúdo
			ents, _ := os.ReadDir(a)
			for _, e := range ents {
				_ = os.Rename(filepath.Join(a, e.Name()), filepath.Join(b, e.Name()))
			}
			_ = os.Remove(a)
		} else if err := os.Rename(a, b); err != nil {
			logger.Println("biblioteca: não foi possível renomear", r[0], err)
		}
	}
	fp := filepath.Join(dataDir, "biblioteca-extra.json")
	if b, err := os.ReadFile(fp); err == nil && bytes.Contains(b, []byte("05 Adicionados/")) {
		_ = writeAtomic(fp, bytes.ReplaceAll(b, []byte("05 Adicionados/"), []byte(pastaAdicionados+"/")))
	}
}
