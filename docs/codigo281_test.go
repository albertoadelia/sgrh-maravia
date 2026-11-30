package main

import (
	"strings"
	"testing"
)

func TestCodigoLigacaoRobusto(t *testing.T) {
	lg := ligacao{ImplID: "AKfycbz_ab-CD_ef-1234567890_xyz", PastaID: "1AbC_dEf-GhI", Segredo: "segredo-muito_longo-123"}
	c := codigoLigacao(lg)
	if !strings.HasPrefix(c, "SGRH2-") || strings.ContainsAny(c[6:], "_*~=") {
		t.Fatalf("código com caracteres frágeis: %s", c)
	}
	variantes := []string{
		c,
		"  «" + c + "»\n",
		strings.ReplaceAll(c, "-", "–"),         // Word troca hífen por travessão
		strings.ToLower(c),                      // minúsculas
		c[:30] + "\n" + c[30:60] + " " + c[60:], // quebras de linha
		"Código: " + c,                          // texto à volta
		"\u200b" + c + "\ufeff",                 // caracteres invisíveis
	}
	for i, v := range variantes {
		l, err := lerCodigoLigacao(v)
		if err != nil || *l != lg {
			t.Fatalf("variante %d falhou: %v", i, err)
		}
	}
	// formato antigo (2.8.0) continua a ser aceite
	l, err := lerCodigoLigacao("SGRH1-eyJpIjoiYWJjIiwicCI6InBhc3RhIiwicyI6IjEyMzQ1Njc4OSJ9")
	if err != nil || l.ImplID != "abc" {
		t.Fatalf("formato antigo: %v", err)
	}
	if _, err := lerCodigoLigacao(c[:40]); err == nil {
		t.Fatal("código cortado devia falhar")
	}
}
