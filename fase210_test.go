package main

import (
	"archive/zip"
	"bytes"
	"crypto/aes"
	"crypto/cipher"
	"crypto/pbkdf2"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"io"
	"net/http/httptest"
	"strings"
	"testing"
)

// 2.10 – versão Web: envelope de acesso aberto só com a palavra-passe; pasta do site com o motor injectado.
func TestVersaoWebEnvelopeEPasta(t *testing.T) {
	chave := bytes.Repeat([]byte{7}, 32)
	computador(t, t.TempDir(), chave, "segredo-web-teste")
	t.Setenv("SGRH_URL_TESTE", "http://127.0.0.1:1/exec")
	actualizarEnvelopeWeb("Admin", "palavra-passe-forte-9")
	m := lerAcessoWeb()
	e, ok := m[idWeb("admin")]
	if !ok || e.Apagar {
		t.Fatalf("falta o envelope web: %v", m)
	}
	sal, _ := base64.StdEncoding.DecodeString(e.Sal)
	n, _ := base64.StdEncoding.DecodeString(e.Nonce)
	ct, _ := base64.StdEncoding.DecodeString(e.Cif)
	k, _ := pbkdf2.Key(sha256.New, "palavra-passe-forte-9", sal, iterWeb, 32)
	blk, _ := aes.NewCipher(k)
	g, _ := cipher.NewGCM(blk)
	claro, err := g.Open(nil, n, ct, []byte("SGRH-WEB-1"))
	if err != nil {
		t.Fatal("o envelope não abre com a palavra-passe certa")
	}
	var p map[string]string
	_ = json.Unmarshal(claro, &p)
	if p["s"] != "segredo-web-teste" || p["p"] == "" || p["u"] != "admin" || p["url"] == "" {
		t.Fatalf("conteúdo do envelope: %v", p)
	}
	if kb, _ := base64.StdEncoding.DecodeString(p["k"]); !bytes.Equal(kb, chave) {
		t.Fatal("a chave dos dados no envelope não confere")
	}
	k2, _ := pbkdf2.Key(sha256.New, "errada", sal, iterWeb, 32)
	blk2, _ := aes.NewCipher(k2)
	g2, _ := cipher.NewGCM(blk2)
	if _, err := g2.Open(nil, n, ct, []byte("SGRH-WEB-1")); err == nil {
		t.Fatal("o envelope abriu com a palavra-passe errada")
	}
	// pasta do site
	rec := httptest.NewRecorder()
	hVersaoWeb(rec, httptest.NewRequest("GET", "/api/versao-web", nil), &Session{User: "admin", Perfil: "Administrador", Maximo: true})
	if rec.Code != 200 {
		t.Fatalf("versão web: %d %s", rec.Code, rec.Body.String())
	}
	z, err := zip.NewReader(bytes.NewReader(rec.Body.Bytes()), int64(rec.Body.Len()))
	if err != nil {
		t.Fatal(err)
	}
	vistos := map[string]string{}
	for _, f := range z.File {
		if f.Name == "index.html" || f.Name == "config-web.js" || f.Name == "acesso-web.json" || f.Name == "js/servidor-navegador.js" || f.Name == "sw.js" || f.Name == "manifest.webmanifest" {
			r, _ := f.Open()
			b, _ := io.ReadAll(r)
			vistos[f.Name] = string(b)
		}
		if strings.HasPrefix(f.Name, "dados") || strings.Contains(f.Name, ".chave") {
			t.Fatalf("a pasta do site não pode levar dados: %s", f.Name)
		}
	}
	if !strings.Contains(vistos["index.html"], `<script src="config-web.js"></script><script src="js/servidor-navegador.js"></script>`) {
		t.Fatal("index.html sem o motor do navegador")
	}
	if strings.Contains(vistos["config-web.js"], "127.0.0.1") || strings.Contains(vistos["config-web.js"], "segredo") {
		t.Fatal("config-web.js não deve mostrar o endereço nem o segredo em claro")
	}
	if !strings.Contains(vistos["acesso-web.json"], idWeb("admin")) || vistos["js/servidor-navegador.js"] == "" || vistos["sw.js"] == "" || vistos["manifest.webmanifest"] == "" {
		t.Fatal("faltam ficheiros da versão web")
	}
}
