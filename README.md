[README.md](https://github.com/user-attachments/files/36035664/README.md)
<p align="center">
  <img src="web/icone-192.png" width="96" alt="Ícone do SGRH-Marávia">
</p>

<h1 align="center">SGRH-Marávia</h1>

<p align="center">
  Sistema de Gestão de Recursos Humanos do<br>
  <strong>Serviço Distrital de Educação, Juventude e Tecnologia de Marávia</strong> (Tete, Moçambique)
</p>

<p align="center">
  Versão <strong>2.17.0</strong> · Dezembro de 2026 · Autor: <strong>Alberto Adélia Manhice</strong>
</p>

---

## O que é

O SGRH-Marávia guarda e organiza a informação dos funcionários do SDEJT de Marávia: o processo individual, as carreiras, a avaliação de desempenho, a assiduidade, os movimentos, a prova de vida, os documentos e os relatórios da Repartição de Recursos Humanos.

Funciona de três formas, todas com os mesmos dados:

| Forma | Para quem | Como se usa |
|---|---|---|
| **Programa para Windows** | Repartição de RH | `SGRH-Maravia-2.17.0.exe`, sem instalação; os dados ficam cifrados no computador |
| **Versão Web** | Técnicos fora do escritório, no computador ou no telemóvel | Site publicado (GitHub Pages ou Vercel); pode ser instalado no telemóvel como aplicação |
| **Portal do Funcionário** | Cada funcionário | Consulta dos próprios dados e pedidos à Repartição |

A sincronização entre o programa e a Web passa por um Google Apps Script na conta Google do serviço. Os dados viajam e ficam guardados **cifrados** (AES-256-GCM).

## Principais funções

- **Funcionários e processo individual:** ficha completa, histórico, documentos digitalizados e Biblioteca de legislação.
- **Carreiras e progressões:** regras das carreiras (docentes, técnicos, apoio, chefia), classificação e previsões.
- **Avaliação de desempenho:** fichas SIGEDAP (Técnico, Apoio, Chefia), o modelo antigo e o SAD 2026 (Decreto n.º 69/2026). O sistema reconhece o modelo pelo título da folha e, se foi usada a folha errada, grava a avaliação no modelo certo da carreira.
- **Leitura de fichas em papel:** fotografia ou digitalização lida automaticamente; o técnico só confere e corrige.
- **Assiduidade, movimentos, tramitação, prova de vida e previdência.**
- **Relatórios e mapas:** exportação em Word, Excel e PDF, gráficos e mapa do distrito.
- **Segurança:** perfis de acesso (Administrador, Técnico Sénior, Técnico de RH, Consulta), acessos reservados com prazo, auditoria de consultas, Windows Hello, bloqueio após tentativas falhadas e pedido de reposição da palavra-passe aos Administradores.
- **Actualização automática:** a versão nova descarrega-se em segundo plano, é conferida (tamanho, SHA-256 e assinatura) e só reinicia quando a pessoa escolher.

## Estrutura do repositório

```
*.go                     programa (servidor local + janela WebView2)
web/                     interface (HTML, CSS e JavaScript sem passo de compilação)
web/js/servidor-navegador.js   «motor» que faz a versão Web funcionar sem servidor
exemplos/SGRH-Sincronizacao.gs  script da nuvem (Google Apps Script)
build/                   ícone e recursos do Windows
scripts/                 manifesto, SBOM, zip de entrega e outros utilitários
testes/                  simuladores da nuvem e ensaios no navegador (Playwright)
terceiros/               substituto mínimo de um módulo usado pelo Wails
```

## Compilar

É preciso o **Go 1.27.4** ou mais recente.

**PowerShell**
```powershell
$env:GOOS="windows"; $env:GOARCH="amd64"; $env:CGO_ENABLED="0"; go build -tags desktop,production -trimpath -ldflags "-s -w -H windowsgui" -o SGRH-Maravia-2.17.0.exe .
```

**Linha de Comandos (cmd)**
```bat
set GOOS=windows&& set GOARCH=amd64&& set CGO_ENABLED=0&& go build -tags desktop,production -trimpath -ldflags "-s -w -H windowsgui" -o SGRH-Maravia-2.17.0.exe .
```

Mais pormenores em [`COMPILAR.txt`](COMPILAR.txt).

## Testar

```bash
gofmt -l .
go vet ./...
go test -count=1 ./...
go test -race -timeout 20m ./...
go mod verify
go run golang.org/x/vuln/cmd/govulncheck@latest ./...
```

Os testes usam apenas **dados fictícios**. Os ensaios no navegador e o simulador da nuvem estão descritos em [`Guiao-Testes-2.17.0.md`](Guiao-Testes-2.17.0.md).

## Publicar a versão Web

Não publique a pasta `web/` directamente. No programa, com a conta de Administrador máximo:

1. Actualize o script da nuvem com `exemplos/SGRH-Sincronizacao.gs` (uma só vez por versão).
2. Gere a pasta do site. O programa acrescenta a configuração da nuvem, os contactos públicos e a política de segurança adequada.
3. Publique o zip gerado no GitHub Pages ou na Vercel, substituindo a versão anterior.

## Documentação

| Ficheiro | Conteúdo |
|---|---|
| [`LEIA-ME.txt`](LEIA-ME.txt) | Novidades de cada versão |
| [`Relatorio-2.17.0.md`](Relatorio-2.17.0.md) | Relatório da versão actual |
| [`Guiao-Testes-2.17.0.md`](Guiao-Testes-2.17.0.md) | Guião de testes |
| [`Guia-Login-Google.md`](Guia-Login-Google.md) | Como ligar a entrada com Google |
| [`COMPILAR.txt`](COMPILAR.txt) | Compilação e verificações |

## Privacidade e segurança

- Este repositório **não contém** dados de funcionários, chaves nem palavras-passe. A pasta `dados`, os ficheiros `*.key` e a pasta «Publicação (Reservado)» nunca devem ser enviados (ver `.gitignore`).
- Os dados pessoais tratados pelo sistema pertencem ao SDEJT de Marávia e regem-se pela legislação moçambicana aplicável.
- Para comunicar um problema de segurança, contacte o autor directamente em vez de abrir uma *issue* pública.

## Autor

**Alberto Adélia Manhice**, SDEJT de Marávia, Repartição de Recursos Humanos.

© 2026 Alberto Adélia Manhice. Todos os direitos reservados.
