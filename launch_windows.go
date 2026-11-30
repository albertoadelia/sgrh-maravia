//go:build windows

package main

import (
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
	"time"
	"unsafe"
)

func localizarNavegador() string {
	cands := []string{}
	for _, env := range []string{"ProgramFiles(x86)", "ProgramFiles", "LocalAppData"} {
		if v := os.Getenv(env); v != "" {
			cands = append(cands, filepath.Join(v, "Microsoft", "Edge", "Application", "msedge.exe"))
		}
	}
	for _, env := range []string{"ProgramFiles", "ProgramFiles(x86)", "LocalAppData"} {
		if v := os.Getenv(env); v != "" {
			cands = append(cands, filepath.Join(v, "Google", "Chrome", "Application", "chrome.exe"))
		}
	}
	for _, c := range cands {
		if st, err := os.Stat(c); err == nil && !st.IsDir() {
			return c
		}
	}
	return ""
}

// abrirJanelaEdge abre o sistema no Microsoft Edge em «modo aplicação» (até à versão 2.3, e agora só
// quando a janela própria não puder ser usada). Devolve true quando a janela foi acompanhada e já foi
// fechada (o servidor pode então terminar).
func abrirJanelaEdge(url string, esperar bool) bool {
	nav := localizarNavegador()
	if nav != "" {
		// perfil da janela fora da pasta de dados (não entra nas cópias nem é sincronizado)
		perfil := filepath.Join(os.Getenv("LOCALAPPDATA"), "SGRH-Maravia", "janela")
		if os.Getenv("LOCALAPPDATA") == "" {
			perfil = filepath.Join(dataDir, ".janela")
		}
		_ = os.MkdirAll(perfil, 0o755)
		cmd := exec.Command(nav, "--app="+url, "--user-data-dir="+perfil, "--no-first-run",
			"--no-default-browser-check", "--window-size=1440,900", "--disable-features=Translate,msEdgeStartupBoost",
			"--disable-sync", "--disable-extensions", "--no-pings",
			"--lang=pt-PT")
		cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: false}
		t0 := time.Now()
		if err := cmd.Start(); err == nil {
			if !esperar {
				go cmd.Wait()
				return false
			}
			_ = cmd.Wait()
			if time.Since(t0) > 6*time.Second {
				return true
			}
			return false
		}
	}
	c := exec.Command("rundll32", "url.dll,FileProtocolHandler", url)
	_ = c.Start()
	return false
}

// abrirNoSistema abre o ficheiro no programa associado (Word, Excel, leitor de PDF) ou, com pasta=true,
// abre a pasta no Explorador com o ficheiro seleccionado.
func abrirNoSistema(caminho string, pasta bool) error {
	if pasta {
		cmd := exec.Command("explorer.exe")
		cmd.SysProcAttr = &syscall.SysProcAttr{CmdLine: `explorer.exe /select,"` + caminho + `"`}
		return cmd.Start() // o Explorador devolve sempre um código diferente de zero: não esperar
	}
	shell32 := syscall.NewLazyDLL("shell32.dll")
	se := shell32.NewProc("ShellExecuteW")
	verbo, _ := syscall.UTF16PtrFromString("open")
	fich, err := syscall.UTF16PtrFromString(caminho)
	if err != nil {
		return err
	}
	dir, _ := syscall.UTF16PtrFromString(filepath.Dir(caminho))
	r, _, _ := se.Call(0, uintptr(unsafe.Pointer(verbo)), uintptr(unsafe.Pointer(fich)), 0, uintptr(unsafe.Pointer(dir)), 1)
	if r <= 32 {
		if r == 31 { // SE_ERR_NOASSOC
			return errors.New("não há nenhum programa associado a este tipo de ficheiro")
		}
		return fmt.Errorf("código %d", r)
	}
	return nil
}

func mostrarJanela() bool { return mostrarJanelaPropria() }

func janelaPropriaPossivel() bool { return !janelaUsada.Load() && os.Getenv("SGRH_JANELA") != "edge" }

// perguntar mostra uma pergunta Sim/Não (por cima das outras janelas).
func perguntar(msg string) bool {
	user32 := syscall.NewLazyDLL("user32.dll")
	mb := user32.NewProc("MessageBoxW")
	t, _ := syscall.UTF16PtrFromString(appName)
	m, _ := syscall.UTF16PtrFromString(msg)
	r, _, _ := mb.Call(0, uintptr(unsafe.Pointer(m)), uintptr(unsafe.Pointer(t)), 0x4|0x20|0x40000|0x10000) // MB_YESNO|MB_ICONQUESTION|MB_TOPMOST|MB_SETFOREGROUND
	return r == 6                                                                                           // IDYES
}

func comandoOculto(nome string, args ...string) *exec.Cmd {
	c := exec.Command(nome, args...)
	c.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: 0x08000000} // CREATE_NO_WINDOW
	return c
}

// fecharVersaoAnterior: está aberta uma versão mais antiga do programa; pergunta se a pode fechar e,
// com «Sim», termina-a (os dados já estão gravados no disco) e espera que liberte a porta.
func fecharVersaoAnterior(porta int, versao string) bool {
	if !perguntar("Está aberta a versão " + versao + " do SGRH-Marávia.\n\n" +
		"Fechar a versão " + versao + " e abrir a versão " + appVersion + "?\n" +
		"(Os dados já estão gravados. A janela antiga pode ser fechada depois.)") {
		return false
	}
	out, err := comandoOculto("netstat", "-ano", "-p", "TCP").Output()
	if err != nil {
		return false
	}
	alvo := fmt.Sprintf("127.0.0.1:%d", porta)
	pid := ""
	for _, l := range strings.Split(string(out), "\n") {
		f := strings.Fields(l)
		if len(f) >= 5 && f[1] == alvo && strings.EqualFold(f[3], "LISTENING") {
			pid = f[4]
			break
		}
	}
	if pid == "" || pid == fmt.Sprint(os.Getpid()) {
		return false
	}
	// confirmar que o processo é mesmo o SGRH (nunca terminar outro programa)
	info, err := comandoOculto("tasklist", "/FI", "PID eq "+pid, "/FO", "CSV", "/NH").Output()
	if err != nil || !strings.Contains(strings.ToUpper(string(info)), "SGRH") {
		return false
	}
	_ = comandoOculto("taskkill", "/PID", pid, "/F").Run()
	for i := 0; i < 30; i++ {
		if ok, _ := pingExisting(porta); !ok {
			return true
		}
		time.Sleep(300 * time.Millisecond)
	}
	return false
}

func mostrarErro(msg string) {
	user32 := syscall.NewLazyDLL("user32.dll")
	mb := user32.NewProc("MessageBoxW")
	t, _ := syscall.UTF16PtrFromString(appName)
	m, _ := syscall.UTF16PtrFromString(msg)
	mb.Call(0, uintptr(unsafe.Pointer(m)), uintptr(unsafe.Pointer(t)), 0x10|0x40000|0x10000) // MB_ICONERROR|MB_TOPMOST|MB_SETFOREGROUND
}
