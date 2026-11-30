//go:build !windows

package main

import (
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
)

func abrirJanelaEdge(url string, esperar bool) bool {
	_ = exec.Command("xdg-open", url).Start()
	return false
}

// Fora do Windows não há janela própria (Wails): o programa abre no navegador.
func correrJanelaPropria(url string, rede bool) bool { return false }
func fecharJanelaPropria()                           {}
func mostrarJanela() bool                            { return false }
func janelaPropriaPossivel() bool                    { return false }
func janelaPropriaActiva() bool                      { return false }

func abrirNoSistema(caminho string, pasta bool) error {
	if pasta {
		return exec.Command("xdg-open", filepathDir(caminho)).Start()
	}
	return exec.Command("xdg-open", caminho).Start()
}

func mostrarErro(msg string) { fmt.Fprintln(os.Stderr, msg) }

func fecharVersaoAnterior(porta int, versao string) bool { return false }

// Só para os testes no navegador fora do Windows (nunca no programa distribuído): SGRH_SIMULAR_JANELA=<pasta>
// faz de conta que há janela própria e grava os ficheiros «Guardar como» nessa pasta.
func init() {
	dir := os.Getenv("SGRH_SIMULAR_JANELA")
	if dir == "" {
		return
	}
	janelaNativa = func() bool { return true }
	pdfDisponivel = func() bool { return true }
	dialogoGuardar = func(titulo, pasta, nome string, f []filtroFicheiro) (string, error) {
		return filepath.Join(dir, nome), nil
	}
	dialogoAbrir = func(titulo, pasta string, f []filtroFicheiro) (string, error) {
		return filepath.Join(dir, "escolher.key"), nil
	}
	imprimirPDF = func(caminho string, paisagem bool, margens [4]float64) error {
		return os.WriteFile(caminho, []byte("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\nxref\n0 2\n0000000000 65535 f \n0000000009 00000 n \ntrailer\n<< /Size 2 /Root 1 0 R >>\nstartxref\n47\n%%EOF\n"), 0o600)
	}
	abrirSistema = func(c string, pasta bool) error {
		return os.WriteFile(filepath.Join(dir, "abertos.log"), []byte(c+"\n"), 0o600)
	}
}
