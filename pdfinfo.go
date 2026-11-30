package main

// SGRH-Marávia 2.4 – Propriedades dos PDF (Autor, Título, Assunto, Palavras-chave). Autor: Alberto Adélia Manhice
//
// O PDF criado pelo WebView2 só traz o título. Acrescenta-se uma «actualização incremental» (norma PDF
// 1.7, 7.5.6): um novo dicionário /Info e uma nova tabela de referências no fim do ficheiro, sem
// alterar o conteúdo original. Funciona com tabelas «xref» clássicas e com fluxos de referências.

import (
	"bytes"
	"errors"
	"fmt"
	"regexp"
	"strconv"
	"time"
	"unicode/utf16"
)

type propriedadesPDF struct {
	Titulo, Autor, Assunto, Palavras, Categoria, Criador string
}

var (
	reStartXref = regexp.MustCompile(`startxref\s+(\d+)\s+%%EOF\s*$`)
	reRoot      = regexp.MustCompile(`/Root\s+(\d+)\s+(\d+)\s+R`)
	reSize      = regexp.MustCompile(`/Size\s+(\d+)`)
	reID        = regexp.MustCompile(`/ID\s*\[\s*(<[0-9A-Fa-f]*>)\s*(<[0-9A-Fa-f]*>)\s*\]`)
)

// textoPDF codifica um texto como cadeia hexadecimal UTF-16BE (aceita acentos).
func textoPDF(s string) string {
	var b bytes.Buffer
	b.WriteString("<FEFF")
	for _, u := range utf16.Encode([]rune(s)) {
		fmt.Fprintf(&b, "%04X", u)
	}
	b.WriteString(">")
	return b.String()
}

func definirPropriedadesPDF(pdf []byte, p propriedadesPDF) ([]byte, error) {
	if !bytes.HasPrefix(pdf, []byte("%PDF-")) {
		return nil, errors.New("não é um PDF")
	}
	fim := pdf
	if len(fim) > 4096 {
		fim = pdf[len(pdf)-4096:]
	}
	m := reStartXref.FindSubmatch(fim)
	if m == nil {
		return nil, errors.New("PDF sem startxref")
	}
	prev, _ := strconv.Atoi(string(m[1]))
	if prev <= 0 || prev >= len(pdf) {
		return nil, errors.New("startxref inválido")
	}
	// dicionário do trailer (clássico) ou do fluxo de referências
	sec := pdf[prev:]
	if len(sec) > 1<<20 {
		sec = sec[:1<<20]
	}
	var dict []byte
	xrefStream := false
	if bytes.HasPrefix(sec, []byte("xref")) {
		i := bytes.Index(sec, []byte("trailer"))
		if i < 0 {
			return nil, errors.New("PDF sem trailer")
		}
		j := bytes.Index(sec[i:], []byte("startxref"))
		if j < 0 {
			j = len(sec) - i
		}
		dict = sec[i : i+j]
	} else {
		xrefStream = true
		i := bytes.Index(sec, []byte("stream"))
		if i < 0 {
			return nil, errors.New("tabela de referências não reconhecida")
		}
		dict = sec[:i]
	}
	rm := reRoot.FindSubmatch(dict)
	sm := reSize.FindSubmatch(dict)
	if rm == nil || sm == nil {
		return nil, errors.New("trailer incompleto")
	}
	size, _ := strconv.Atoi(string(sm[1]))
	if size <= 0 {
		return nil, errors.New("trailer inválido")
	}
	agora := time.Now()
	_, off := agora.Zone()
	sinal := "+"
	if off < 0 {
		sinal, off = "-", -off
	}
	data := fmt.Sprintf("(D:%s%s%02d'%02d')", agora.Format("20060102150405"), sinal, off/3600, (off%3600)/60)
	var info bytes.Buffer
	fmt.Fprintf(&info, "%d 0 obj\n<<", size)
	add := func(k, v string) {
		if v != "" {
			fmt.Fprintf(&info, " /%s %s", k, textoPDF(v))
		}
	}
	add("Title", p.Titulo)
	add("Author", p.Autor)
	add("Subject", p.Assunto)
	add("Keywords", p.Palavras)
	add("Category", p.Categoria)
	add("Creator", p.Criador)
	add("Producer", p.Criador+" (Microsoft Edge WebView2)")
	add("LastSavedBy", p.Autor)
	fmt.Fprintf(&info, " /CreationDate %s /ModDate %s >>\nendobj\n", data, data)

	out := bytes.NewBuffer(make([]byte, 0, len(pdf)+2048))
	out.Write(pdf)
	if !bytes.HasSuffix(pdf, []byte("\n")) {
		out.WriteByte('\n')
	}
	posInfo := out.Len()
	out.Write(info.Bytes())
	idTxt := ""
	if im := reID.FindSubmatch(dict); im != nil {
		idTxt = fmt.Sprintf(" /ID [%s %s]", im[1], im[2])
	}
	if !xrefStream {
		posXref := out.Len()
		fmt.Fprintf(out, "xref\n0 1\n0000000000 65535 f \n%d 1\n%010d 00000 n \n", size, posInfo)
		fmt.Fprintf(out, "trailer\n<< /Size %d /Root %s %s R /Info %d 0 R /Prev %d%s >>\nstartxref\n%d\n%%%%EOF\n",
			size+1, rm[1], rm[2], size, prev, idTxt, posXref)
		return out.Bytes(), nil
	}
	// fluxo de referências (PDF 1.5+): objecto /XRef com uma entrada para o novo /Info e outra para si próprio
	posXref := out.Len()
	ent := func(off int) []byte { return []byte{1, byte(off >> 24), byte(off >> 16), byte(off >> 8), byte(off), 0} }
	dados := append(ent(posInfo), ent(posXref)...)
	fmt.Fprintf(out, "%d 0 obj\n<< /Type /XRef /Size %d /Index [%d 2] /W [1 4 1] /Root %s %s R /Info %d 0 R /Prev %d%s /Length %d >>\nstream\n",
		size+1, size+2, size, rm[1], rm[2], size, prev, idTxt, len(dados))
	out.Write(dados)
	fmt.Fprintf(out, "\nendstream\nendobj\nstartxref\n%d\n%%%%EOF\n", posXref)
	return out.Bytes(), nil
}
