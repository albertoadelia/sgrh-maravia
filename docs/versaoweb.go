// SGRH-Marávia 2.10 – Versão Web (Fase 5a)
//
// O programa pode abrir-se num endereço da Internet (alojamento gratuito de páginas estáticas, por
// exemplo GitHub Pages). O motor corre no navegador e usa a mesma nuvem e os mesmos dados cifrados.
//
// Entrada só com o utilizador e a palavra-passe: para cada conta guarda-se um «envelope web» com a
// ligação à nuvem e a chave dos dados, cifrado com uma chave derivada da palavra-passe
// (PBKDF2-SHA256, 310 000 iterações, AES-256-GCM). O identificador do envelope não revela o nome
// (SHA-256 de «sgrh-web|utilizador»). Sem a palavra-passe certa, o envelope não serve para nada.
//
// Os envelopes vão para a nuvem (objecto «acesso-web-v1», lido pela acção pública do script) e para
// o ficheiro «acesso-web.json» da pasta do site gerada em Sincronização › Versão Web.
//
// Autor: Alberto Adélia Manhice
package main

import (
	"archive/zip"
	"bytes"
	"crypto/aes"
	"crypto/cipher"
	"crypto/pbkdf2"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io/fs"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"
)

const nomeObjAcessoWeb = "acesso-web-v1"
const iterWeb = 310000

func ficheiroAcessoWeb() string { return filepath.Join(dataDir, ".chave", "acesso-web.json") }

func lerAcessoWeb() map[string]envelope {
	m := map[string]envelope{}
	if b, err := os.ReadFile(ficheiroAcessoWeb()); err == nil {
		_ = json.Unmarshal(b, &m)
	}
	return m
}

func gravarAcessoWeb(m map[string]envelope) error {
	b, _ := json.Marshal(m)
	_ = os.MkdirAll(filepath.Dir(ficheiroAcessoWeb()), permDir)
	return writeAtomic(ficheiroAcessoWeb(), b)
}

func idWeb(login string) string {
	h := sha256.Sum256([]byte("sgrh-web|" + strings.ToLower(strings.TrimSpace(login))))
	return hex.EncodeToString(h[:])[:32]
}

// actualizarEnvelopeWeb: chamado sempre que a palavra-passe é conhecida (entrada, definição, alteração).
func actualizarEnvelopeWeb(login, senha string) {
	lg := ligacaoActual()
	if lg == nil || lg.Segredo == "" || lg.PastaID == "" || login == "" || senha == "" {
		return
	}
	chave, err := chaveCopias()
	if err != nil {
		return
	}
	url := lerCfgSync().URL
	if url == "" {
		url = urlDoScript(lg.ImplID)
	}
	if url == "" {
		return
	}
	claro, _ := json.Marshal(map[string]string{"url": url, "p": lg.PastaID, "s": lg.Segredo, "k": base64.StdEncoding.EncodeToString(chave), "u": strings.ToLower(strings.TrimSpace(login))})
	sal := make([]byte, 16)
	_, _ = rand.Read(sal)
	k, _ := pbkdf2.Key(sha256.New, senha, sal, iterWeb, 32)
	blk, _ := aes.NewCipher(k)
	g, _ := cipher.NewGCM(blk)
	n := make([]byte, g.NonceSize())
	_, _ = rand.Read(n)
	ct := g.Seal(nil, n, claro, []byte("SGRH-WEB-1"))
	envMu.Lock()
	defer envMu.Unlock()
	m := lerAcessoWeb()
	m[idWeb(login)] = envelope{Sal: base64.StdEncoding.EncodeToString(sal), Nonce: base64.StdEncoding.EncodeToString(n), Cif: base64.StdEncoding.EncodeToString(ct), Quando: nowISO()}
	_ = gravarAcessoWeb(m)
}

func retirarEnvelopeWeb(login string) {
	envMu.Lock()
	defer envMu.Unlock()
	m := lerAcessoWeb()
	m[idWeb(login)] = envelope{Quando: nowISO(), Apagar: true}
	_ = gravarAcessoWeb(m)
}

// sincronizarAcessoWeb junta os envelopes web locais com os da nuvem (o mais recente de cada conta ganha).
func sincronizarAcessoWeb(c cfgSync) error {
	out, err := pedidoNuvem(c, map[string]any{"accao": "obter", "nome": nomeObjAcessoWeb}, 2*time.Minute)
	if err != nil {
		return err
	}
	remoto := map[string]envelope{}
	if s, _ := out["conteudo"].(string); s != "" {
		if b, err := base64Decode(s); err == nil {
			_ = json.Unmarshal(b, &remoto)
		}
	}
	envMu.Lock()
	local := lerAcessoWeb()
	mudouLocal, mudouRemoto := false, false
	for k, r := range remoto {
		if l, ok := local[k]; !ok || r.Quando > l.Quando {
			local[k] = r
			mudouLocal = true
		}
	}
	for k, l := range local {
		if r, ok := remoto[k]; !ok || l.Quando > r.Quando {
			remoto[k] = l
			mudouRemoto = true
		}
	}
	if mudouLocal {
		_ = gravarAcessoWeb(local)
	}
	envMu.Unlock()
	if !mudouRemoto {
		return nil
	}
	b, _ := json.Marshal(remoto)
	_, err = pedidoNuvem(c, map[string]any{"accao": "guardar", "nome": nomeObjAcessoWeb, "sha": sha256hex(b), "conteudo": base64.StdEncoding.EncodeToString(b)}, 2*time.Minute)
	return err
}

// GET /api/versao-web – só o Administrador máximo: pasta do site (zip) pronta a carregar no GitHub Pages.
func hVersaoWeb(w http.ResponseWriter, r *http.Request, s *Session) {
	lg := ligacaoActual()
	if lg == nil || lg.Segredo == "" {
		errOut(w, 400, "Configure primeiro a sincronização: a versão Web usa a mesma nuvem.")
		return
	}
	envs := lerAcessoWeb()
	vivos := 0
	for _, e := range envs {
		if !e.Apagar {
			vivos++
		}
	}
	sub, _ := fs.Sub(webFS, "web")
	var buf bytes.Buffer
	z := zip.NewWriter(&buf)
	agora := time.Now()
	add := func(nome string, b []byte) error {
		h := &zip.FileHeader{Name: nome, Method: zip.Deflate}
		h.Modified = agora
		f, err := z.CreateHeader(h)
		if err != nil {
			return err
		}
		_, err = f.Write(b)
		return err
	}
	err := fs.WalkDir(sub, ".", func(p string, d fs.DirEntry, err error) error {
		if err != nil || d.IsDir() {
			return err
		}
		b, err := fs.ReadFile(sub, p)
		if err != nil {
			return err
		}
		if p == "index.html" {
			b = paginaWeb(b)
		}
		return add(p, b)
	})
	if err == nil {
		_ = add("biblioteca.json", catalogoJSON)
		ea, _ := json.Marshal(envs)
		_ = add("acesso-web.json", ea)
		// endereço do serviço escrito de forma não legível à primeira vista (a segurança está no segredo e
		// nas palavras-passe, não no endereço)
		us := lerCfgSync().URL
		if us == "" {
			us = urlDoScript(lg.ImplID)
		}
		u := []byte(us)
		for i, j := 0, len(u)-1; i < j; i, j = i+1, j-1 {
			u[i], u[j] = u[j], u[i]
		}
		cfg := fmt.Sprintf("/* SGRH-Marávia %s – versão Web (gerado em %s) */\nwindow.SGRH_WEB = { versao: %q, gerado: %q, s: %q };\n", appVersion, nowISO(), appVersion, nowISO(), base64.StdEncoding.EncodeToString(u))
		_ = add("config-web.js", []byte(cfg))
		_ = add(".nojekyll", []byte{})
		_ = add("404.html", []byte(`<!DOCTYPE html><meta charset="utf-8"><title>SGRH-Marávia</title><script>location.replace('./'+location.hash)</script>`))
		_ = add("LEIA-ME-WEB.txt", []byte(leiameWeb(vivos)))
	}
	_ = z.Close()
	if err != nil {
		errOut(w, 500, "Não foi possível preparar a versão Web: "+err.Error())
		return
	}
	audit(s.User, "versão web", "sistema", "", fmt.Sprintf("Preparou a pasta da versão Web (%d contas com acesso)", vivos), nil)
	w.Header().Set("Content-Type", "application/zip")
	w.Header().Set("Content-Disposition", fmt.Sprintf(`attachment; filename="SGRH-Maravia-Web-%s.zip"`, appVersion))
	_, _ = w.Write(buf.Bytes())
}

// paginaWeb acrescenta à página principal a configuração e o motor do navegador (antes de tudo o resto)
// e a ligação à aplicação instalável (PWA).
func paginaWeb(b []byte) []byte {
	t := string(b)
	inj := `<link rel="manifest" href="manifest.webmanifest"><meta name="theme-color" content="#0b5cab">` +
		`<script src="config-web.js"></script><script src="js/servidor-navegador.js"></script>`
	if i := strings.Index(t, "<script"); i >= 0 {
		t = t[:i] + inj + "\n" + t[i:]
	} else {
		t = strings.Replace(t, "</head>", inj+"</head>", 1)
	}
	return []byte(t)
}

func leiameWeb(contas int) string {
	return `SGRH-Marávia – Versão Web (` + appVersion + `)
Autor: Alberto Adélia Manhice

Esta pasta é o site do SGRH-Marávia. Não leva dados: os dados continuam cifrados na nuvem da Repartição
e só são decifrados no navegador de quem entra com uma conta válida.

Contas com acesso nesta pasta: ` + fmt.Sprint(contas) + `
(Cada conta ganha acesso à versão Web quando entra, define ou muda a palavra-passe no programa do
computador a partir da versão 2.10. Com o script actualizado, as contas novas passam a entrar sem ser
preciso voltar a publicar esta pasta.)

PUBLICAR NO GITHUB PAGES (gratuito)
1. Crie uma conta em https://github.com (por exemplo «sgrh-maravia») e active a verificação em dois passos.
2. Crie um repositório público chamado  sgrh-maravia.github.io  (o nome da conta seguido de .github.io).
3. Abra o repositório › «Add file» › «Upload files», arraste TODO o conteúdo desta pasta (não a pasta em
   si) e carregue em «Commit changes».
4. Settings › Pages › Source: «Deploy from a branch», Branch: main, pasta / (root) › Save.
5. Em 1 a 2 minutos o site fica em  https://sgrh-maravia.github.io
6. Para publicar uma versão nova: repita o passo 3 com a pasta nova (substitui os ficheiros).

NO TELEMÓVEL OU NO COMPUTADOR
Abra o endereço no Chrome ou no Edge › menu › «Instalar aplicação» / «Adicionar ao ecrã principal».

SEGURANÇA
- Use palavras-passe fortes (pelo menos 10 caracteres, com letras e algarismos).
- Em computadores partilhados, termine sempre a sessão.
- A conta do GitHub controla o site: proteja-a com verificação em dois passos.
`
}
