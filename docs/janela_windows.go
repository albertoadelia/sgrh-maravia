//go:build windows

package main

// SGRH-Marávia 2.4 – Janela própria (Wails v2 / WebView2). Autor: Alberto Adélia Manhice
//
// A janela mostra a interface servida pelo servidor local (http://127.0.0.1:porta), tal como antes no
// Edge em «modo aplicação», mas é uma janela do próprio programa: não depende do Edge, os ficheiros
// são gravados pelas janelas «Guardar como» do Windows e o PDF é criado directamente (WebView2).
// Se o WebView2 não existir (Windows antigo) e não puder ser instalado, o programa volta à janela do Edge.

import (
	"context"
	"errors"
	"fmt"
	"math"
	"net/http"
	"os"
	"path/filepath"
	"reflect"
	"runtime"
	"sync"
	"sync/atomic"
	"syscall"
	"time"
	"unsafe"

	"github.com/wailsapp/go-webview2/pkg/edge"
	"github.com/wailsapp/wails/v2"
	wlog "github.com/wailsapp/wails/v2/pkg/logger"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
	winopt "github.com/wailsapp/wails/v2/pkg/options/windows"
	wr "github.com/wailsapp/wails/v2/pkg/runtime"
)

func init() {
	// o Wails tem de correr no fio (thread) principal do processo
	runtime.LockOSThread()
}

var (
	janelaCtx    atomic.Value // context.Context da janela Wails
	janelaActiva atomic.Bool
	janelaUsada  atomic.Bool // a janela própria já foi aberta neste processo (só pode abrir uma vez)
)

func ctxJanela() context.Context {
	if c, ok := janelaCtx.Load().(context.Context); ok && janelaActiva.Load() {
		return c
	}
	return nil
}

// janelaPropriaActiva: a interface está na janela própria (Wails).
func janelaPropriaActiva() bool { return ctxJanela() != nil }

// correrJanelaPropria abre a janela própria e só regressa quando ela for fechada (ou o programa
// encerrado). Devolve false se a janela própria não pôde ser usada (o chamador usa o Edge).
func correrJanelaPropria(url string, rede bool) bool {
	if !janelaUsada.CompareAndSwap(false, true) {
		return false
	}
	if os.Getenv("SGRH_JANELA") == "edge" {
		return false
	}
	perfil := filepath.Join(os.Getenv("LOCALAPPDATA"), "SGRH-Maravia", "webview2")
	if os.Getenv("LOCALAPPDATA") == "" {
		perfil = filepath.Join(dataDir, ".webview2")
	}
	_ = os.MkdirAll(perfil, 0o755)
	// 2.5: língua da janela em português de Portugal (datas dia/mês/ano nos campos de data, como no Edge)
	if os.Getenv("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS") == "" {
		_ = os.Setenv("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", "--lang=pt-PT --accept-lang=pt-PT,pt")
	}

	carregador := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Header().Set("Cache-Control", "no-store")
		fmt.Fprintf(w, `<!DOCTYPE html><html lang="pt"><head><meta charset="utf-8"><title>%s</title>
<style>html,body{margin:0;height:100%%;background:#0d4a36;color:#fff;font-family:"Segoe UI",Arial,sans-serif}
.c{height:100%%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px}
.r{width:34px;height:34px;border:3px solid rgba(255,255,255,.3);border-top-color:#fff;border-radius:50%%;animation:g 1s linear infinite}
@keyframes g{to{transform:rotate(360deg)}}</style></head>
<body><div class="c"><div class="r"></div><div>A abrir o %s…</div></div>
<script>location.replace(%q);</script></body></html>`, appName, appName, url)
	})

	iniciou := make(chan struct{}, 1)
	err := wails.Run(&options.App{
		Title:                    appName + " – Sistema de Gestão de Recursos Humanos",
		Width:                    1440,
		Height:                   900,
		MinWidth:                 1000,
		MinHeight:                620,
		WindowStartState:         options.Maximised,
		BackgroundColour:         &options.RGBA{R: 255, G: 255, B: 255, A: 255}, // 2.7 – branco: a cor de fundo da janela aparecia como borda verde nas margens do PDF
		HideWindowOnClose:        rede,                                          // no modo de rede o servidor continua a servir os outros computadores
		EnableDefaultContextMenu: true,                                          // copiar, colar e corrector ortográfico com o botão direito
		AssetServer:              &assetserver.Options{Handler: carregador},
		LogLevel:                 wlog.ERROR,
		LogLevelProduction:       wlog.ERROR,
		Logger:                   registoWails{},
		OnStartup: func(ctx context.Context) {
			janelaCtx.Store(ctx)
			janelaActiva.Store(true)
			select {
			case iniciou <- struct{}{}:
			default:
			}
		},
		OnShutdown: func(ctx context.Context) { janelaActiva.Store(false) },
		Windows: &winopt.Options{
			WebviewUserDataPath:  perfil,
			IsZoomControlEnabled: true,
			Theme:                winopt.SystemDefault,
			Messages:             mensagensWebView2(),
		},
	})
	janelaActiva.Store(false)
	select {
	case <-iniciou:
	default:
		// a janela nem chegou a abrir (WebView2 em falta ou com erro): usar o Edge
		if err != nil {
			logger.Println("janela própria indisponível:", err)
		}
		return false
	}
	if err != nil {
		logger.Println("janela própria:", err)
	}
	return true
}

// fecharJanelaPropria pede à janela própria para terminar (encerrar o programa).
func fecharJanelaPropria() {
	if c := ctxJanela(); c != nil {
		wr.Quit(c)
	}
}

// mostrarJanelaPropria traz a janela para a frente (segunda abertura do programa, modo de rede).
func mostrarJanelaPropria() bool {
	c := ctxJanela()
	if c == nil {
		return false
	}
	wr.WindowShow(c)
	wr.WindowUnminimise(c)
	wr.WindowSetAlwaysOnTop(c, true)
	go func() { time.Sleep(400 * time.Millisecond); wr.WindowSetAlwaysOnTop(c, false) }()
	return true
}

type registoWails struct{}

func (registoWails) Print(m string)   {}
func (registoWails) Trace(m string)   {}
func (registoWails) Debug(m string)   {}
func (registoWails) Info(m string)    {}
func (registoWails) Warning(m string) { logger.Println("janela:", m) }
func (registoWails) Error(m string)   { logger.Println("janela (erro):", m) }
func (registoWails) Fatal(m string)   { logger.Println("janela (fatal):", m) }

func mensagensWebView2() *winopt.Messages {
	return &winopt.Messages{
		InstallationRequired: "O SGRH-Marávia precisa do componente Microsoft Edge WebView2, que não está instalado neste computador.",
		UpdateRequired:       "O componente Microsoft Edge WebView2 deste computador está desactualizado.",
		MissingRequirements:  "Componente em falta",
		Webview2NotInstalled: "O componente Microsoft Edge WebView2 não está instalado.",
		Error:                "Erro",
		FailedToInstall:      "Não foi possível instalar o componente WebView2. O programa vai abrir no Microsoft Edge.",
		DownloadPage:         "Para instalar o componente, abra a página da Microsoft e transfira o «Evergreen Bootstrapper». Versão mínima: ",
		PressOKToInstall:     "Carregue em OK para o transferir e instalar agora (precisa de Internet).",
		ContactAdmin:         "Se não tiver permissões para instalar, peça ajuda ao Administrador do computador.",
		InvalidFixedWebview2: "A pasta indicada para o WebView2 não é válida.",
		WebView2ProcessCrash: "O componente WebView2 parou de forma inesperada. Feche e abra de novo o SGRH-Marávia.",
	}
}

// ---------------------------------------------------------------- janelas do Windows

func dialogoGuardarWindows(titulo, pasta, nome string, filtros []filtroFicheiro) (string, error) {
	c := ctxJanela()
	if c == nil {
		return "", errJanelaIndisponivel
	}
	fs := []wr.FileFilter{}
	for _, f := range filtros {
		fs = append(fs, wr.FileFilter{DisplayName: f.Nome, Pattern: f.Padrao})
	}
	if st, err := os.Stat(pasta); err != nil || !st.IsDir() {
		pasta = ""
	}
	return wr.SaveFileDialog(c, wr.SaveDialogOptions{Title: titulo, DefaultDirectory: pasta, DefaultFilename: nome, Filters: fs, CanCreateDirectories: true})
}

func dialogoAbrirWindows(titulo, pasta string, filtros []filtroFicheiro) (string, error) {
	c := ctxJanela()
	if c == nil {
		return "", errJanelaIndisponivel
	}
	fs := []wr.FileFilter{}
	for _, f := range filtros {
		fs = append(fs, wr.FileFilter{DisplayName: f.Nome, Pattern: f.Padrao})
	}
	if st, err := os.Stat(pasta); err != nil || !st.IsDir() {
		pasta = ""
	}
	return wr.OpenFileDialog(c, wr.OpenDialogOptions{Title: titulo, DefaultDirectory: pasta, Filters: fs})
}

// ---------------------------------------------------------------- PDF directo (WebView2 PrintToPdf)

var errJanelaIndisponivel = errors.New("a janela própria do programa não está aberta")

// acessoInterno devolve o campo (não exportado) de uma estrutura do Wails como valor utilizável.
func acessoInterno(v reflect.Value, campo string) (reflect.Value, bool) {
	for v.Kind() == reflect.Pointer || v.Kind() == reflect.Interface {
		if v.IsNil() {
			return reflect.Value{}, false
		}
		v = v.Elem()
	}
	if v.Kind() != reflect.Struct {
		return reflect.Value{}, false
	}
	f := v.FieldByName(campo)
	if !f.IsValid() || !f.CanAddr() {
		return reflect.Value{}, false
	}
	return reflect.NewAt(f.Type(), unsafe.Pointer(f.UnsafeAddr())).Elem(), true
}

// noFioDaJanela executa fn no fio da interface (obrigatório para chamar o WebView2).
func noFioDaJanela(fe reflect.Value, fn func()) bool {
	mw, ok := acessoInterno(fe, "mainWindow")
	if !ok || mw.IsNil() {
		return false
	}
	m := mw.MethodByName("Invoke")
	if !m.IsValid() {
		return false
	}
	m.Call([]reflect.Value{reflect.ValueOf(fn)})
	return true
}

// ---- COM mínimo para o PDF (sem a biblioteca pkg/webview2 do go-webview2, que ao carregar cria
// centenas de «callbacks» do Windows, impedia o programa de arrancar e tem a ordem das funções errada).

type guidCOM struct {
	d1     uint32
	d2, d3 uint16
	d4     [8]byte
}

var (
	iidICoreWebView2_7           = guidCOM{0x79c24d83, 0x09a3, 0x45ae, [8]byte{0x94, 0x18, 0x48, 0x7f, 0x32, 0xa5, 0x87, 0x40}}
	iidICoreWebView2Environment6 = guidCOM{0xe59ee362, 0xacbd, 0x4857, [8]byte{0x9a, 0x8e, 0xd3, 0x64, 0x4d, 0x94, 0x59, 0xa9}}
)

// Posições nas tabelas de funções (vtables) do WebView2, contando as interfaces herdadas:
// ICoreWebView2 (3 do IUnknown + 58) + _2 (7) + _3 (5) + _4 (4) + _5 (2) + _6 (1) → PrintToPdf = 80.
// ICoreWebView2Environment (3 + 5) + _2 (1) + _3 (2) + _4 (1) + _5 (2) → CreatePrintSettings = 14.
const (
	slotQueryInterface      = 0
	slotRelease             = 2
	slotPrintToPdf          = 80
	slotCreatePrintSettings = 14
	slotPutOrientation      = 4
	slotPutPageWidth        = 8
	slotPutPageHeight       = 10
	slotPutMarginTop        = 12
	slotPutMarginBottom     = 14
	slotPutMarginLeft       = 16
	slotPutMarginRight      = 18
	slotPutBackgrounds      = 20
	slotPutHeaderFooter     = 24
)

func comChamar(obj unsafe.Pointer, slot int, args ...uintptr) uintptr {
	vt := *(*unsafe.Pointer)(obj)
	fn := *(*uintptr)(unsafe.Add(vt, uintptr(slot)*unsafe.Sizeof(uintptr(0))))
	r, _, _ := syscall.SyscallN(fn, append([]uintptr{uintptr(obj)}, args...)...)
	return r
}

func comConsultar(obj unsafe.Pointer, iid *guidCOM) unsafe.Pointer {
	var out unsafe.Pointer
	if comChamar(obj, slotQueryInterface, uintptr(unsafe.Pointer(iid)), uintptr(unsafe.Pointer(&out))) != 0 {
		return nil
	}
	return out
}

func dbl(v float64) uintptr { return uintptr(math.Float64bits(v)) }

// objecto COM que recebe o fim do PrintToPdf (um de cada vez; 4 «callbacks» criados uma só vez)
type tratadorPDF struct{ vtbl *[4]uintptr }

var (
	pdfVtbl       [4]uintptr
	pdfVtblOnce   sync.Once
	pdfTratador   tratadorPDF
	pdfResultadoC = make(chan error, 1)
	pdfMu         sync.Mutex
)

func prepararTratadorPDF() {
	pdfVtblOnce.Do(func() {
		pdfVtbl[0] = syscall.NewCallback(func(this, riid, ppv uintptr) uintptr {
			**(**uintptr)(unsafe.Pointer(&ppv)) = this
			return 0
		})
		pdfVtbl[1] = syscall.NewCallback(func(this uintptr) uintptr { return 1 })
		pdfVtbl[2] = syscall.NewCallback(func(this uintptr) uintptr { return 1 })
		pdfVtbl[3] = syscall.NewCallback(func(this, codigo, sucesso uintptr) uintptr {
			var err error
			if int32(codigo) != 0 {
				err = fmt.Errorf("o WebView2 devolveu o código %#x", uint32(codigo))
			} else if sucesso == 0 {
				err = errors.New("o WebView2 não conseguiu criar o PDF")
			}
			select {
			case pdfResultadoC <- err:
			default:
			}
			return 0
		})
		pdfTratador.vtbl = &pdfVtbl
	})
}

func chromiumDaJanela() (*edge.Chromium, reflect.Value, bool) {
	c := ctxJanela()
	if c == nil {
		return nil, reflect.Value{}, false
	}
	fe := reflect.ValueOf(c.Value("frontend"))
	ch, ok := acessoInterno(fe, "chromium")
	if !ok || ch.IsNil() {
		return nil, fe, false
	}
	chromium, ok := ch.Interface().(*edge.Chromium)
	return chromium, fe, ok && chromium != nil
}

func pdfDisponivelWindows() bool {
	chromium, _, ok := chromiumDaJanela()
	return ok && chromium.HasCapability(edge.PrintToPdf)
}

// imprimirPDFWindows grava em «caminho» a página aberta na janela (com o estilo de impressão).
func imprimirPDFWindows(caminho string, paisagem bool, margens [4]float64) (err error) {
	defer func() {
		if r := recover(); r != nil {
			err = fmt.Errorf("falha interna ao criar o PDF: %v", r)
		}
	}()
	chromium, fe, ok := chromiumDaJanela()
	if !ok {
		return errJanelaIndisponivel
	}
	if !chromium.HasCapability(edge.PrintToPdf) {
		return errors.New("o WebView2 deste computador não cria PDF (actualize o Microsoft Edge WebView2)")
	}
	wvCampo, ok := acessoInterno(reflect.ValueOf(chromium), "webview")
	if !ok || wvCampo.IsNil() {
		return errors.New("o componente WebView2 não está acessível")
	}
	wv := wvCampo.UnsafePointer()
	env := unsafe.Pointer(chromium.Environment())
	caminhoW, err := syscall.UTF16PtrFromString(caminho)
	if err != nil {
		return err
	}
	pdfMu.Lock()
	defer pdfMu.Unlock()
	prepararTratadorPDF()
	select {
	case <-pdfResultadoC:
	default:
	}
	var errInicio error
	feito := noFioDaJanela(fe, func() {
		defer func() {
			if r := recover(); r != nil {
				errInicio = fmt.Errorf("falha interna ao criar o PDF: %v", r)
			}
		}()
		wv7 := comConsultar(wv, &iidICoreWebView2_7)
		if wv7 == nil {
			errInicio = errors.New("o WebView2 deste computador não cria PDF")
			return
		}
		defer comChamar(wv7, slotRelease)
		var ps unsafe.Pointer
		if env != nil {
			if env6 := comConsultar(env, &iidICoreWebView2Environment6); env6 != nil {
				if comChamar(env6, slotCreatePrintSettings, uintptr(unsafe.Pointer(&ps))) != 0 {
					ps = nil
				}
				comChamar(env6, slotRelease)
			}
		}
		if ps != nil {
			defer comChamar(ps, slotRelease)
			if paisagem {
				comChamar(ps, slotPutOrientation, 1)
			}
			comChamar(ps, slotPutPageWidth, dbl(8.27)) // A4, em polegadas
			comChamar(ps, slotPutPageHeight, dbl(11.69))
			comChamar(ps, slotPutMarginTop, dbl(margens[0]/2.54)) // cm → polegadas
			comChamar(ps, slotPutMarginBottom, dbl(margens[1]/2.54))
			comChamar(ps, slotPutMarginLeft, dbl(margens[2]/2.54))
			comChamar(ps, slotPutMarginRight, dbl(margens[3]/2.54))
			comChamar(ps, slotPutBackgrounds, 1)
			comChamar(ps, slotPutHeaderFooter, 0)
		}
		if hr := comChamar(wv7, slotPrintToPdf, uintptr(unsafe.Pointer(caminhoW)), uintptr(ps), uintptr(unsafe.Pointer(&pdfTratador))); int32(hr) < 0 {
			errInicio = fmt.Errorf("o WebView2 recusou criar o PDF (código %#x)", uint32(hr))
		}
	})
	if !feito {
		return errors.New("o componente WebView2 não está acessível")
	}
	if errInicio != nil {
		return errInicio
	}
	select {
	case e := <-pdfResultadoC:
		return e
	case <-time.After(90 * time.Second):
		return errors.New("o PDF demorou demasiado a ser criado")
	}
}

func init() {
	dialogoGuardar = dialogoGuardarWindows
	dialogoAbrir = dialogoAbrirWindows
	imprimirPDF = imprimirPDFWindows
	pdfDisponivel = pdfDisponivelWindows
	janelaNativa = janelaPropriaActiva
}
