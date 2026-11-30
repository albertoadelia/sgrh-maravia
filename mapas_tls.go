package main

import (
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/tls"
	"crypto/x509"
	"crypto/x509/pkix"
	"encoding/base64"
	"encoding/json"
	"encoding/pem"
	"io/fs"
	"math/big"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"time"
)

func randRead(b []byte) (int, error) { return rand.Read(b) }

func base64Decode(s string) ([]byte, error) { return base64.StdEncoding.DecodeString(s) }

// ---------------------------------------------------------------- mapas

var niveisMapa = map[string]bool{"distrito": true, "postos": true, "localidades": true, "escolas": true}

// hMapas devolve as camadas: as do utilizador (pasta dados/mapas) substituem as
// embutidas (limites geoBoundaries do distrito de Marávia e dos postos administrativos).
func hMapas(w http.ResponseWriter, r *http.Request, s *Session) {
	out := map[string]json.RawMessage{}
	sub, _ := fs.Sub(webFS, "web/mapas")
	for _, n := range []string{"distrito", "postos", "contexto", "localidades"} {
		if b, err := fs.ReadFile(sub, n+".geojson"); err == nil {
			out[n] = b
		}
	}
	origem := map[string]string{"localidades": "Limites administrativos oficiais (2025) – as 14 localidades de Marávia, embutido", "distrito": "geoBoundaries (gbOpen) – embutido", "postos": "geoBoundaries (gbOpen) – embutido", "contexto": "geoBoundaries (gbOpen) – embutido"}
	dir := filepath.Join(dataDir, "mapas")
	for n := range niveisMapa {
		if b, err := os.ReadFile(filepath.Join(dir, n+".geojson")); err == nil {
			// 2.7 – uma camada de localidades da província inteira (ex.: com Minga) não substitui as 14 de Marávia
			if n == "localidades" && contarElementos(b) > 30 {
				origem[n] = "embutido (a camada carregada tinha a província inteira e foi ignorada)"
				continue
			}
			out[n] = b
			origem[n] = "carregado pelo utilizador"
		}
	}
	ob, _ := json.Marshal(origem)
	out["_origem"] = ob
	jsonOut(w, 200, out)
}

func hMapaUpload(w http.ResponseWriter, r *http.Request, s *Session) {
	if s.Perfil == "Consulta" {
		errOut(w, 403, "Sem permissão")
		return
	}
	n := r.PathValue("nivel")
	if !niveisMapa[n] {
		errOut(w, 400, "Nível de mapa desconhecido")
		return
	}
	var gj map[string]any
	if err := readJSON(r, &gj, 60<<20); err != nil {
		errOut(w, 400, "GeoJSON inválido: "+err.Error())
		return
	}
	if gj["type"] != "FeatureCollection" {
		errOut(w, 400, "O ficheiro deve ser uma FeatureCollection GeoJSON")
		return
	}
	feats, _ := gj["features"].([]any)
	if len(feats) == 0 || len(feats) > 20000 {
		errOut(w, 400, "Número de elementos inválido no mapa")
		return
	}
	b, _ := json.Marshal(gj)
	dir := filepath.Join(dataDir, "mapas")
	_ = os.MkdirAll(dir, permDir)
	if err := writeAtomic(filepath.Join(dir, n+".geojson"), b); err != nil {
		errOut(w, 500, err.Error())
		return
	}
	audit(s.User, "carregar mapa", "mapas", n, "Camada de mapa: "+n, nil)
	jsonOut(w, 200, map[string]any{"ok": true, "elementos": len(feats)})
}

func hMapaDelete(w http.ResponseWriter, r *http.Request, s *Session) {
	if s.Perfil == "Consulta" {
		errOut(w, 403, "Sem permissão")
		return
	}
	n := r.PathValue("nivel")
	if !niveisMapa[n] {
		errOut(w, 400, "Nível desconhecido")
		return
	}
	_ = os.Remove(filepath.Join(dataDir, "mapas", n+".geojson"))
	audit(s.User, "remover mapa", "mapas", n, "Camada de mapa reposta", nil)
	jsonOut(w, 200, map[string]any{"ok": true})
}

// ---------------------------------------------------------------- HTTPS para o modo de rede

func ipsLocais() []net.IP {
	out := []net.IP{net.ParseIP("127.0.0.1")}
	addrs, _ := net.InterfaceAddrs()
	for _, a := range addrs {
		if ipn, ok := a.(*net.IPNet); ok && ipn.IP.To4() != nil && !ipn.IP.IsLoopback() {
			out = append(out, ipn.IP)
		}
	}
	return out
}

// certificadoTLS cria (uma vez) um certificado próprio válido para o nome e IPs do computador.
func certificadoTLS() (*tls.Config, error) {
	dir := filepath.Join(dataDir, ".tls")
	_ = os.MkdirAll(dir, permDir)
	cf, kf := filepath.Join(dir, "cert.pem"), filepath.Join(dir, "chave.pem")
	if c, err := tls.LoadX509KeyPair(cf, kf); err == nil {
		if leaf, err := x509.ParseCertificate(c.Certificate[0]); err == nil && time.Now().Before(leaf.NotAfter.Add(-30*24*time.Hour)) {
			return &tls.Config{Certificates: []tls.Certificate{c}, MinVersion: tls.VersionTLS12}, nil
		}
	}
	priv, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		return nil, err
	}
	host, _ := os.Hostname()
	serial, _ := rand.Int(rand.Reader, new(big.Int).Lsh(big.NewInt(1), 120))
	tpl := x509.Certificate{
		SerialNumber: serial, Subject: pkix.Name{CommonName: "SGRH-Marávia " + host, Organization: []string{"SDEJT de Marávia"}},
		NotBefore: time.Now().Add(-time.Hour), NotAfter: time.Now().AddDate(3, 0, 0),
		KeyUsage: x509.KeyUsageDigitalSignature | x509.KeyUsageKeyEncipherment, ExtKeyUsage: []x509.ExtKeyUsage{x509.ExtKeyUsageServerAuth},
		DNSNames: []string{host, "localhost"}, IPAddresses: ipsLocais(),
	}
	der, err := x509.CreateCertificate(rand.Reader, &tpl, &tpl, &priv.PublicKey, priv)
	if err != nil {
		return nil, err
	}
	kb, _ := x509.MarshalECPrivateKey(priv)
	if err := os.WriteFile(cf, pem.EncodeToMemory(&pem.Block{Type: "CERTIFICATE", Bytes: der}), permFile); err != nil {
		return nil, err
	}
	if err := os.WriteFile(kf, pem.EncodeToMemory(&pem.Block{Type: "EC PRIVATE KEY", Bytes: kb}), permFile); err != nil {
		return nil, err
	}
	c, err := tls.LoadX509KeyPair(cf, kf)
	if err != nil {
		return nil, err
	}
	return &tls.Config{Certificates: []tls.Certificate{c}, MinVersion: tls.VersionTLS12}, nil
}

func contarElementos(b []byte) int {
	var gj struct {
		Features []json.RawMessage `json:"features"`
	}
	if json.Unmarshal(b, &gj) != nil {
		return 0
	}
	return len(gj.Features)
}
