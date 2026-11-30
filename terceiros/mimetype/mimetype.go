// Package mimetype – substituto mínimo do módulo github.com/wailsapp/mimetype (SGRH-Marávia 2.4).
//
// O Wails só usa este módulo para adivinhar o tipo dos ficheiros servidos pela própria janela quando a
// extensão não é conhecida. No SGRH a janela só recebe uma página de arranque (com o tipo indicado), por
// isso basta devolver nil: o Wails usa então net/http.DetectContentType da biblioteca padrão.
// (O módulo original não pôde ser descarregado no ambiente de compilação.)
package mimetype

// MIME descreve um tipo de ficheiro.
type MIME struct{ tipo string }

// String devolve o tipo MIME.
func (m *MIME) String() string { return m.tipo }

// Detect devolve sempre nil (ver a nota do pacote).
func Detect(b []byte) *MIME { return nil }
