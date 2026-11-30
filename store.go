package main

// Armazenamento em JSON com escrita atómica, cópia .bak, reversão em caso de
// erro e validação no servidor (relatórios: R3, R4, 5.2).

import (
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
)

type Doc = map[string]any

type Store struct {
	mu   sync.RWMutex
	cols map[string]map[string]Doc
	cfg  Doc
}

func lerColecao(fp string) ([]Doc, error) {
	b, err := os.ReadFile(fp)
	if err != nil {
		return nil, err
	}
	var arr []Doc
	if err := json.Unmarshal(b, &arr); err != nil {
		return nil, err
	}
	return arr, nil
}

func newStore() (*Store, error) {
	s := &Store{cols: map[string]map[string]Doc{}, cfg: Doc{}}
	for c := range colecoes {
		s.cols[c] = map[string]Doc{}
		fp := filepath.Join(dataDir, c+".json")
		arr, err := lerColecao(fp)
		if errors.Is(err, os.ErrNotExist) {
			continue
		}
		if err != nil {
			// recuperação automática a partir da cópia .bak
			arr2, err2 := lerColecao(fp + ".bak")
			if err2 != nil {
				return nil, fmt.Errorf("ficheiro %s danificado e sem cópia .bak válida: %w", fp, err)
			}
			logger.Printf("AVISO: %s danificado; recuperado a partir de .bak", fp)
			_ = os.Rename(fp, fp+".danificado-"+time.Now().Format("20060102150405"))
			arr = arr2
		}
		for _, d := range arr {
			if id, ok := d["id"].(string); ok && id != "" {
				s.cols[c][id] = d
			}
		}
	}
	if b, err := os.ReadFile(filepath.Join(dataDir, "configuracao.json")); err == nil {
		if json.Unmarshal(b, &s.cfg) != nil {
			if b2, err2 := os.ReadFile(filepath.Join(dataDir, "configuracao.json.bak")); err2 == nil {
				_ = json.Unmarshal(b2, &s.cfg)
			}
		}
	}
	return s, nil
}

// writeAtomic: escreve num ficheiro temporário, sincroniza, guarda a versão
// anterior em .bak e só depois substitui o ficheiro.
func writeAtomic(fp string, data []byte) error {
	tmp := fp + ".tmp"
	f, err := os.OpenFile(tmp, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, permFile)
	if err != nil {
		return err
	}
	if _, err := f.Write(data); err != nil {
		f.Close()
		os.Remove(tmp)
		return err
	}
	if err := f.Sync(); err != nil {
		f.Close()
		os.Remove(tmp)
		return err
	}
	if err := f.Close(); err != nil {
		os.Remove(tmp)
		return err
	}
	if _, err := os.Stat(fp); err == nil {
		_ = os.Remove(fp + ".bak")
		if err := os.Rename(fp, fp+".bak"); err != nil {
			os.Remove(tmp)
			return err
		}
	}
	if err := os.Rename(tmp, fp); err != nil {
		_ = os.Rename(fp+".bak", fp)
		return err
	}
	return nil
}

func (s *Store) persist(c string) error {
	arr := make([]Doc, 0, len(s.cols[c]))
	for _, k := range chavesOrdenadas(s.cols[c]) {
		arr = append(arr, s.cols[c][k])
	}
	b, err := json.MarshalIndent(arr, "", " ")
	if err != nil {
		return err
	}
	return writeAtomic(filepath.Join(dataDir, c+".json"), b)
}

func (s *Store) persistCfg() error {
	b, err := json.MarshalIndent(s.cfg, "", " ")
	if err != nil {
		return err
	}
	return writeAtomic(filepath.Join(dataDir, "configuracao.json"), b)
}

// ---------------------------------------------------------------- validação

var (
	idRe       = regexp.MustCompile(`^[A-Za-z0-9_\-]{1,64}$`)
	dataRe     = regexp.MustCompile(`^\d{4}-\d{2}-\d{2}$`)
	dataHoraRe = regexp.MustCompile(`^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2})?)?$`)
	digitosRe  = regexp.MustCompile(`^\d+$`)
)

var camposData = map[string]bool{
	"dataNasc": true, "biEmissao": true, "biValidade": true, "dataNivel": true, "dataEscalao": true, "dataIngresso": true,
	"dataCarreira": true, "dataNomeacao": true, "vta": true, "dataPosse": true, "fimContrato": true, "dataColocacao": true,
	"data": true, "dataEfeito": true, "vistoTA": true, "ate": true, "inicio": true, "fim": true, "dataSaida": true,
	"dataPrevistaRetorno": true, "dataRetorno": true, "dataHomologacao": true, "dataNotificacao": true, "dataEntrada": true,
	"dataConclusao": true, "dataSaidaGabinete": true, "dataResolucao": true, "dataAfixacao": true, "dataReferencia": true,
	"validade": true, "dataDefinitiva": true,
}

var enumeracoes = map[string]map[string][]string{
	"funcionarios": {
		"sexo":       {"", "M", "F"},
		"situacao":   {"", "Activo", "Transferido", "Destacado", "Licença ilimitada", "Aposentado", "Falecido", "Expulso", "Demitido", "Exonerado", "Desligado", "Abandono", "Contrato rescindido", "Situação irregular"},
		"escalaoTSU": {"", "A", "B", "C"},
	},
	"utilizadores": {"perfil": {"Administrador", "Técnico de RH", "Consulta"}},
}

// Referências obrigatórias a outros registos.
var referencias = map[string]map[string]string{
	"funcionarios": {"unidadeId": "unidades"},
	"movimentos":   {"funcionarioId": "funcionarios"},
	"ausencias":    {"funcionarioId": "funcionarios"},
	"avaliacoes":   {"funcionarioId": "funcionarios"},
	"formacoes":    {"funcionarioId": "funcionarios"},
	"requisicoes":  {"funcionarioId": "funcionarios"},
	"anexos":       {"funcionarioId": "funcionarios"},
}

var obrigatorios = map[string][]string{
	"funcionarios": {"nome"},
	"unidades":     {"nome"},
	"movimentos":   {"funcionarioId", "tipo", "data"},
	"ausencias":    {"funcionarioId", "tipo", "inicio"},
	"avaliacoes":   {"funcionarioId", "ano"},
	"formacoes":    {"funcionarioId", "titulo"},
	"requisicoes":  {"funcionarioId", "requisitante", "dataSaida"},
	"agenda":       {"titulo", "data"},
	"processos":    {"especie", "dataEntrada"},
	"sugestoes":    {"titulo", "descricao"},
	"relatorios":   {"titulo", "de", "ate"},
	"previdencia":  {"funcionarioId", "tipo"},
	"provasVida":   {"funcionarioId", "ano", "mes"},
	"utilizadores": {"utilizador", "perfil"},
}

func contem(l []string, v string) bool {
	for _, x := range l {
		if x == v {
			return true
		}
	}
	return false
}

func tamanhoMax(col string) int {
	switch col {
	case "avaliacoes", "planificacao", "potencial", "processos":
		return 1 << 20
	}
	return 256 << 10
}

// validar verifica um documento antes de ser gravado. old é o registo anterior (ou nil).
func (s *Store) validar(col string, d, old Doc) error {
	b, _ := json.Marshal(d)
	if len(b) > tamanhoMax(col) {
		return fmt.Errorf("registo demasiado grande (%d KB)", len(b)/1024)
	}
	for _, k := range obrigatorios[col] {
		if v, ok := d[k]; !ok || v == nil || fmt.Sprint(v) == "" {
			return fmt.Errorf("o campo «%s» é obrigatório", k)
		}
	}
	for k, v := range d {
		if len(k) > 64 {
			return fmt.Errorf("nome de campo inválido")
		}
		str, isStr := v.(string)
		if isStr && len(str) > 20000 {
			return fmt.Errorf("o campo «%s» é demasiado longo", k)
		}
		if camposData[k] && isStr && str != "" {
			if !dataRe.MatchString(str) {
				return fmt.Errorf("data inválida em «%s» (%s); use o formato AAAA-MM-DD", k, str)
			}
			if _, err := time.Parse("2006-01-02", str); err != nil {
				return fmt.Errorf("data impossível em «%s» (%s)", k, str)
			}
		}
		if (k == "criadoEm" || k == "actualizadoEm") && isStr && str != "" && !dataHoraRe.MatchString(str) {
			return fmt.Errorf("data/hora inválida em «%s»", k)
		}
	}
	for k, vals := range enumeracoes[col] {
		if v, ok := d[k]; ok && v != nil {
			if !contem(vals, fmt.Sprint(v)) {
				return fmt.Errorf("valor não permitido em «%s»: %v", k, v)
			}
		}
	}
	for k, alvo := range referencias[col] {
		if v, ok := d[k].(string); ok && v != "" {
			// só se valida quando o valor muda (dados históricos podem ter referências antigas)
			if old != nil && old[k] == v {
				continue
			}
			if _, existe := s.cols[alvo][v]; !existe {
				return fmt.Errorf("referência inválida em «%s»: %s não existe", k, v)
			}
		}
	}
	switch col {
	case "funcionarios":
		if v, ok := d["nivelTSU"]; ok && v != nil && fmt.Sprint(v) != "" {
			n, okn := v.(float64)
			if sv, e := v.(string); e {
				if x, err := strconv.Atoi(strings.TrimSpace(sv)); err == nil {
					n, okn = float64(x), true
					d["nivelTSU"] = n
				}
			}
			if !okn || n < 1 || n > 21 || n != float64(int(n)) {
				return fmt.Errorf("nível salarial inválido (1 a 21)")
			}
		}
		if dn, ok := d["dataNasc"].(string); ok && dn > time.Now().Format("2006-01-02") {
			return fmt.Errorf("a data de nascimento não pode ser no futuro")
		}
		if nuit, ok := d["nuit"].(string); ok && nuit != "" && !digitosRe.MatchString(nuit) {
			return fmt.Errorf("o NUIT deve conter apenas algarismos")
		}
		// unicidade: só quando o valor é novo ou alterado (não se eliminam duplicados antigos)
		for _, k := range []string{"nuit", "cracha", "nProcesso", "bi"} {
			v := strings.TrimSpace(fmt.Sprint(d[k]))
			if d[k] == nil || v == "" || (old != nil && strings.TrimSpace(fmt.Sprint(old[k])) == v) {
				continue
			}
			for id, f := range s.cols["funcionarios"] {
				if id != d["id"] && strings.TrimSpace(fmt.Sprint(f[k])) == v {
					return fmt.Errorf("já existe outro funcionário com o mesmo %s (%s): %v", map[string]string{"nuit": "NUIT", "cracha": "n.º de crachá", "nProcesso": "n.º de processo", "bi": "n.º de BI"}[k], v, f["nome"])
				}
			}
		}
	case "utilizadores":
		login := fmt.Sprint(d["utilizador"])
		if len(login) < 3 || len(login) > 40 {
			return fmt.Errorf("o nome de utilizador deve ter entre 3 e 40 caracteres")
		}
		for id, u := range s.cols["utilizadores"] {
			if id != d["id"] && u["utilizador"] == login {
				return fmt.Errorf("já existe o utilizador «%s»", login)
			}
		}
	case "avaliacoes":
		for _, k := range []string{"s1", "s2", "final"} {
			if v, ok := d[k].(float64); ok && (v < 0 || v > 20) {
				return fmt.Errorf("pontuação fora da escala 0–20 em «%s»", k)
			}
		}
	}
	return nil
}

// ---------------------------------------------------------------- privacidade por perfil

// Campos pessoais ocultados ao perfil Consulta (princípio do menor privilégio).
var camposSensiveis = []string{"bi", "biEmissao", "biValidade", "biLocal", "nuit", "nib", "banco", "telefone", "telefone2",
	"email", "endereco", "contactoEmergencia", "nomePai", "nomeMae", "estadoCivil", "observacoes", "folhaSalario"}

func redigir(col string, d Doc, perfil string) Doc {
	if col == "utilizadores" {
		o := Doc{}
		for k, v := range d {
			if k != "hash" && k != "salt" && k != "chavePrivCif" && k != "salMsg" {
				o[k] = v
			}
		}
		return o
	}
	if perfil != "Consulta" {
		return d
	}
	if col == "funcionarios" {
		o := Doc{}
		for k, v := range d {
			if !contem(camposSensiveis, k) {
				o[k] = v
			}
		}
		return o
	}
	return d
}

// Colecções que o perfil Consulta não recebe.
func colecaoVisivel(col, perfil string) bool {
	if col == "utilizadores" {
		return perfil == "Administrador"
	}
	if perfil == "Consulta" {
		switch col {
		case "avaliacoes", "requisicoes", "excepcoes", "processos", "relatorios":
			return false
		}
	}
	return true
}

// ---------------------------------------------------------------- informação reservada (Previdência Social)
// Acessos especiais concedidos pelo Administrador (Chefe da Repartição de RH) a cada conta:
//   «previdencia»  – processos de previdência social e licenças por doença (técnico da Previdência);
//   «confidencial» – casos de saúde estritamente confidenciais (gestor financeiro, ponto focal).
// O Administrador tem ambos. Os números agregados (relatórios) continuam visíveis para todos.

var tiposSaude = []string{"Licença por doença", "Junta de saúde"}
var categoriasReservadas = map[string]string{"Previdência social": "previdencia", "Saúde (confidencial)": "confidencial"}

func temAcesso(s *Session, a string) bool {
	if s == nil {
		return false
	}
	if ehMaximo(s) {
		return true
	}
	for _, x := range s.Acessos {
		if x == a {
			return true
		}
	}
	return false
}

func colecaoVisivelSessao(col string, s *Session) bool {
	if col == "mensagens" || col == "presenca" {
		return false // só pelas rotas próprias (cifradas e filtradas por destinatário)
	}
	if col == "previdencia" {
		return temAcesso(s, "previdencia") || temAcesso(s, "confidencial")
	}
	return true
}

func acessoDoc(col string, d Doc) string {
	switch col {
	case "previdencia":
		if d["confidencial"] == true {
			return "confidencial"
		}
		return "previdencia"
	case "anexos":
		return categoriasReservadas[fmt.Sprint(d["categoria"])]
	}
	return ""
}

// visivelParaSessao: o perfil Consulta só vê as suas próprias sugestões; a informação reservada só é
// vista por quem tem o acesso correspondente.
func visivelParaSessao(col string, d Doc, s *Session) bool {
	if col == "sugestoes" && s.Perfil == "Consulta" {
		return d["criadoPor"] == s.User
	}
	if a := acessoDoc(col, d); a != "" {
		return temAcesso(s, a)
	}
	return true
}

func podeEscreverDoc(s *Session, col string, d Doc) bool {
	if col == "previdencia" && !(temAcesso(s, "previdencia") || temAcesso(s, "confidencial")) {
		return false
	}
	if a := acessoDoc(col, d); a != "" {
		return temAcesso(s, a)
	}
	return true
}

// redigirSessao: além do perfil, oculta o motivo das licenças de saúde a quem não trata da Previdência.
func redigirSessao(col string, d Doc, s *Session) Doc {
	o := redigir(col, d, s.Perfil)
	if col == "ausencias" && contem(tiposSaude, fmt.Sprint(o["tipo"])) && !temAcesso(s, "previdencia") {
		c := Doc{}
		for k, v := range o {
			if k != "observacoes" && k != "documento" && k != "motivo" {
				c[k] = v
			}
		}
		c["tipo"] = "Licença (motivo reservado)"
		c["reservado"] = true
		return c
	}
	return o
}

func ordenarPorID(arr []Doc) {
	sort.Slice(arr, func(i, j int) bool { return fmt.Sprint(arr[i]["id"]) < fmt.Sprint(arr[j]["id"]) })
}

// hPrevResumo: contagens da Previdência Social visíveis a todos (sem nomes nem pormenores).
func hPrevResumo(w http.ResponseWriter, r *http.Request, s *Session) {
	store.mu.RLock()
	defer store.mu.RUnlock()
	porTipo, porEstado, porAno := map[string]int{}, map[string]int{}, map[string]int{}
	conf, total, abertos := 0, 0, 0
	for _, d := range store.cols["previdencia"] {
		total++
		if d["confidencial"] == true {
			conf++
			porTipo["Caso confidencial"]++
		} else {
			porTipo[fmt.Sprint(d["tipo"])]++
		}
		e := fmt.Sprint(d["estado"])
		if e == "" || e == "<nil>" {
			e = "Em curso"
		}
		porEstado[e]++
		if e != "Concluído" && e != "Arquivado" && e != "Indeferido" {
			abertos++
		}
		if a := fmt.Sprint(d["data"]); len(a) >= 4 {
			porAno[a[:4]]++
		}
	}
	jsonOut(w, 200, map[string]any{"total": total, "confidenciais": conf, "abertos": abertos, "porTipo": porTipo, "porEstado": porEstado, "porAno": porAno})
}
