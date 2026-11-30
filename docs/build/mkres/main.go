// mkres – gera rsrc_windows_amd64.syso do SGRH-Marávia (ícone, versão e manifesto).
// Uso: go run . <sgrh.ico> <versão 2.4.0> <saída .syso>
package main

import (
	"fmt"
	"os"
	"strconv"
	"strings"

	"github.com/tc-hib/winres"
	"github.com/tc-hib/winres/version"
)

func main() {
	if len(os.Args) != 4 {
		fmt.Println("uso: mkres sgrh.ico 2.4.0 saida.syso")
		os.Exit(2)
	}
	f, err := os.Open(os.Args[1])
	must(err)
	ico, err := winres.LoadICO(f)
	must(err)
	f.Close()
	rs := winres.ResourceSet{}
	// ID 1: ícone do ficheiro no Explorador; ID 3: ícone da janela (Wails)
	must(rs.SetIcon(winres.ID(1), ico))
	must(rs.SetIcon(winres.ID(3), ico))

	v := os.Args[2]
	p := strings.Split(v, ".")
	n := [4]uint16{}
	for i := 0; i < len(p) && i < 4; i++ {
		x, _ := strconv.Atoi(p[i])
		n[i] = uint16(x)
	}
	vi := version.Info{FileVersion: n, ProductVersion: n}
	const pt = 0x0816
	vi.Set(pt, version.CompanyName, "SDEJT de Marávia – Repartição de Recursos Humanos")
	vi.Set(pt, version.FileDescription, "SGRH-Marávia – Sistema de Gestão de Recursos Humanos")
	vi.Set(pt, version.FileVersion, v)
	vi.Set(pt, version.InternalName, "SGRH-Maravia")
	vi.Set(pt, version.LegalCopyright, "© 2026 Alberto Adélia Manhice")
	vi.Set(pt, version.OriginalFilename, "SGRH-Maravia.exe")
	vi.Set(pt, version.ProductName, "SGRH-Marávia")
	vi.Set(pt, version.ProductVersion, v)
	vi.Set(pt, version.Comments, "Autor: Alberto Adélia Manhice. Gestão de RH do SDEJT de Marávia (EGFAE 2022, SCR 2025, SAD 2026).")
	rs.SetVersionInfo(vi)

	rs.SetManifest(winres.AppManifest{
		Identity:            winres.AssemblyIdentity{Name: "SGRH-Maravia"},
		Description:         "SGRH-Marávia",
		Compatibility:       winres.Win10AndAbove,
		ExecutionLevel:      winres.AsInvoker,
		DPIAwareness:        winres.DPIPerMonitorV2,
		UseCommonControlsV6: true,
	})
	out, err := os.Create(os.Args[3])
	must(err)
	must(rs.WriteObject(out, winres.ArchAMD64))
	must(out.Close())
}

func must(err error) {
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
