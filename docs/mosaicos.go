package main

// SGRH-Marávia 2.8 – Fundo de mapa através do próprio programa: os pedidos levam a identificação do
// programa (como exige a política de utilização do OpenStreetMap), ficam guardados numa cópia local
// (funcionam depois sem Internet) e, se um fornecedor recusar, usa-se outro. Autor: Alberto Adélia Manhice

import (
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"time"
)

var fontesMosaico = map[string][]string{
	"osm":      {"https://tile.openstreetmap.org/%d/%d/%d.png", "https://a.basemaps.cartocdn.com/rastertiles/voyager/%d/%d/%d.png"},
	"satelite": {"https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/%d/%[3]d/%[2]d"},
}

var clienteMosaico = &http.Client{Timeout: 20 * time.Second}

// GET /mosaicos/{fonte}/{z}/{x}/{y}
func hMosaico(w http.ResponseWriter, r *http.Request) {
	fonte := r.PathValue("fonte")
	z, e1 := strconv.Atoi(r.PathValue("z"))
	x, e2 := strconv.Atoi(r.PathValue("x"))
	y, e3 := strconv.Atoi(r.PathValue("y"))
	urls, ok := fontesMosaico[fonte]
	if !ok || e1 != nil || e2 != nil || e3 != nil || z < 0 || z > 19 || x < 0 || y < 0 || x >= 1<<z || y >= 1<<z {
		http.Error(w, "pedido inválido", 400)
		return
	}
	local := filepath.Join(dataDir, "mapas", "mosaicos", fonte, strconv.Itoa(z), strconv.Itoa(x), strconv.Itoa(y)+".img")
	if st, err := os.Stat(local); err == nil && time.Since(st.ModTime()) < 60*24*time.Hour {
		w.Header().Set("Cache-Control", "max-age=604800")
		http.ServeFile(w, r, local)
		return
	}
	for _, modelo := range urls {
		req, _ := http.NewRequest("GET", fmt.Sprintf(modelo, z, x, y), nil)
		req.Header.Set("User-Agent", "SGRH-Maravia/"+appVersion+" (SDEJT de Maravia, Tete, Mocambique; gestao de recursos humanos)")
		req.Header.Set("Referer", "https://sgrh-maravia.local/")
		resp, err := clienteMosaico.Do(req)
		if err != nil {
			continue
		}
		b, _ := io.ReadAll(io.LimitReader(resp.Body, 4<<20))
		resp.Body.Close()
		if resp.StatusCode != 200 || len(b) < 100 {
			continue
		}
		_ = os.MkdirAll(filepath.Dir(local), permDir)
		_ = os.WriteFile(local, b, permFile)
		w.Header().Set("Content-Type", resp.Header.Get("Content-Type"))
		w.Header().Set("Cache-Control", "max-age=604800")
		_, _ = w.Write(b)
		return
	}
	// sem Internet e sem cópia: a cópia antiga (se houver) serve
	if _, err := os.Stat(local); err == nil {
		http.ServeFile(w, r, local)
		return
	}
	http.Error(w, "fundo de mapa indisponível", 504)
}
