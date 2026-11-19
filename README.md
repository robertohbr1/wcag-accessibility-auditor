# Validador de Acessibilidade Web (WCAG Nível A + AA — v1.8)

Ferramenta autocontida (Bookmarklet e Script de Console) para auditar páginas internas corporativas diretamente na aba aberta e autenticada no **Google Chrome** ou **Microsoft Edge**, sem necessidade de instalar extensões e sem envio de dados para servidores externos.

## O que a ferramenta valida

### 1. Disposição dos links e navegação por teclado

- **Sequência real de `Tab`** (`tabindex > 0` em ordem crescente seguido de `tabindex === 0` na ordem do DOM), exibida como badges numerados e trilha visual na página.
- **WCAG 2.4.3 (Ordem do Foco - Nível A)**: detecta saltos visuais para cima (`> 60px`) ou recuos na mesma linha entre paradas consecutivas de `Tab`, além de alertar sobre uso de `tabindex > 0`.
- **WCAG 2.1.1 (Teclado - Nível A)**: sinaliza elementos `<a>` sem `href`, elementos com `role` interativa sem foco por teclado e elementos clicáveis não nativos (`<div>`/`<span>` com `onclick` ou `cursor: pointer`) inacessíveis via teclado.
- **WCAG 2.1.2 / 4.1.2 (Diálogos Modais - Nível A)**: verifica rótulos acessíveis, `aria-modal="true"` e controles focáveis em `<dialog>` / `role="dialog"`.
- **WCAG 2.5.8 (Tamanho do Alvo - Nível AA)**: sinaliza alvos interativos menores que `24×24px` sem espaçamento mínimo equivalente entre si.
- **WCAG 2.4.1 (Ignorar Blocos - Nível A)**: verifica a presença de região `<main>` / `role="main"` ou link de salto inicial (_"Ir para o conteúdo principal"_).
- **WCAG 2.4.7 (Foco Visível - Aviso)**: identifica regras `:focus` em folhas de estilo acessíveis (ou classes utilitárias tipo `focus:outline-none`) que suprimem `outline` (`none`/`0`/`transparent`) sem substituto visual evidente.

### 2. Contraste conforme o tamanho e peso da fonte

- **WCAG 1.4.3 (Contraste Mínimo - Nível AA)**:
  - **Texto normal** (`< 24px`, ou `< 18.66px` sem negrito): exige razão mínima de **4.5:1**.
  - **Texto grande** (`>= 24px`, ou `>= 18.66px` com `font-weight >= 700`): exige razão mínima de **3.0:1**.
  - **Resolução precisa de fundo (`v1.4`)**: combina a pilha visual real (`document.elementsFromPoint`), ancestrais DOM, gradientes CSS, `border-top` / `box-shadow: inset` e pseudo-elementos cobrindo o bloco (ignorando sublinhados e divisores decorativos).
  - **Amostragem de imagens de fundo (`background-image: url(...)`)**: pré-carrega e calcula a média de cor via `<canvas>` 2D ponderada pelo alfa, preservando cookies em intranets de mesma origem. Imagens externas bloqueadas por CORS são sinalizadas como **verificação manual** (aviso) em vez de gerar falso erro `1.00:1`.
  - **Formatos de cor, _skip links_, `::placeholder` e controles inativos (`v1.5`)**: suporta `rgb`/`rgba`, `hsl`/`hsla`, `color(srgb ...)`, hex, cores nomeadas e fallback Canvas 2D; ignora textos `.sr-only` / `.screen-reader-text` ocultos visualmente por `clip` ou posicionados fora da tela; isenta controles `disabled` / `aria-disabled="true"` (exceção WCAG 1.4.3); avalia contraste de `::placeholder` e calcula automaticamente a cor `#HEX` acessível mais próxima.
- **WCAG 1.4.1 (Uso da Cor - Nível A)**: identifica links em blocos de texto corrido sem sublinhado (nem distinção por borda/peso) cujo contraste frente ao texto ao redor seja inferior a **3.0:1**, ignorando barras de atalhos e navegação.
- **WCAG 1.4.11 (Contraste Não Textual - Nível AA)**: valida contraste mínimo de **3.0:1** para bordas de campos/controles sem preenchimento contrastante e ícones gráficos `<svg>` funcionais.

### 3. Componentes lidos por leitores de tela (Nível A)

- Calcula **Nome Acessível** e **Função (`role`)** (`aria-labelledby`, `aria-label`, `<label for>` / envolvente, `alt`, `<legend>`, `<caption>`, `<title>` em `<svg>`, texto interno) e gera a prévia sequencial do anúncio falado.
- Valida:
  - **1.1.1 (Conteúdo Não Textual)**: `<img>` sem `alt` e elementos `role="img"` sem nome acessível (`alt=""` é tratado corretamente como decorativo).
  - **1.3.1 / 3.3.2 / 4.1.2 (Rótulos e Relações)**: campos de formulário sem `<label>`/`aria-label` (sinalizando quando há apenas `placeholder`), botões/links sem nome acessível, cabeçalhos vazios ou com salto de nível (`h1` para `h3`), tabelas de dados com `<td>` sem `<th>`, IDs duplicados referenciados por `for`/`aria-labelledby` e elementos focáveis presos dentro de `aria-hidden="true"`.
  - **1.1.1 / 1.3.1 / 4.1.2 (Candidatos a `aria-hidden="true"` e Redundância — `v1.6`)**: sinaliza `<svg>` decorativos, icon fonts (`fa-*`, `material-icons`, caracteres PUA), separadores simbólicos (`|`, `/`, `•`) sem `aria-hidden="true"` e atributos `title` que duplicam o nome acessível.
  - **1.2.1 / 1.2.2 / 1.4.4 / 2.5.3 / 3.3.1 / 4.1.2 (WAI-ARIA, Semântica e Mídia — `v1.6`)**: valida referências ARIA/label quebradas, roles/atributos `aria-*` inválidos e estados obrigatórios, `Label in Name` (2.5.3), `aria-invalid="true"` sem mensagem vinculada (3.3.1), grupos de `radio`/`checkbox` sem `<fieldset>`/`<legend>`, múltiplas `<main>` ou `<nav>`/`<aside>` sem rótulo, ausência de `<h1>`, `<iframe>` sem `title`, `<video>`/`<audio>` sem legendas/transcrição e `<meta name="viewport">` bloqueando zoom (1.4.4).
  - **2.4.2 (Página com Título)**: ausência de `<title>` preenchido.
  - **2.4.4 (Finalidade do Link)**: links com texto genérico/ambíguo sem descrição adicional (`"clique aqui"`, `"saiba mais"`, `"leia mais"`, `"ver mais"`, `"aqui"`, etc.).
  - **3.1.1 (Idioma da Página)**: ausência ou formato inválido de `lang` em `<html>`.

---

## Como executar no Google Chrome e Microsoft Edge

### Passo inicial: abrir o portal local (opcional)

Você pode abrir o arquivo `dist/index.html` diretamente no Chrome ou no Edge (clique duplo no Windows Explorer ou via PowerShell):

```powershell
Invoke-Item .\dist\index.html
```

Ele disponibiliza o botão do Bookmarklet, a cópia rápida do script e um **Ambiente de Demonstração** (_"Executar Validador Nesta Página"_) para testar imediatamente. Ao abrir o validador, confirme no topo do painel a etiqueta **`Validador WCAG A + Contraste v1.8`**.

---

### Opção 1 — Barra de Favoritos (Bookmarklet, 1 clique)

1. Abra `dist/index.html` no Chrome ou no Edge.
2. Exiba a Barra de Favoritos com **`Ctrl + Shift + B`**.
3. Arraste o botão azul **"Auditar Acessibilidade (WCAG A)"** para a Barra de Favoritos.
   - _Alternativa manual_: copie o conteúdo de `dist/bookmarklet.txt`, clique com o botão direito na Barra de Favoritos, escolha **Adicionar página** / **Add page** e cole no campo **URL**.
4. Navegue até o site interno autenticado da empresa e clique no favorito salvo.
5. Para fechar o validador, clique novamente no favorito ou no botão **`×`** do painel.

> **Importante:** na `v1.8`, o bookmarklet gerado tem **~148 KB** (`151.885 bytes`). Embora funcione localmente na barra de favoritos do Chrome/Edge, a sincronização de favoritos em nuvem pode limitar URLs acima de 64 KB — e políticas corporativas com CSP restritivo podem bloquear `javascript:`. Para esses cenários (e para manter sempre a versão mais recente sem limites), utilize a **Opção 2 (DevTools Snippets)** ou a **Opção 3 (Console)**.

---

### Opção 2 — DevTools Snippets / Trechos (Recomendado em ambientes corporativos)

O script fica salvo dentro do navegador e funciona mesmo quando políticas de segurança bloqueiam bookmarklets ou limites de URL se aplicam:

1. Copie o código usando o botão **"Copiar Script (Console / Snippet)"** em `dist/index.html` (ou copie o conteúdo de `dist/a11y-auditor.bundle.js`).
2. Com o Chrome ou Edge aberto, pressione **`F12`**:
   - **Chrome**: abra a aba **Sources** &rarr; no painel esquerdo clique em **`>>`** &rarr; **Snippets** &rarr; **+ New snippet**.
   - **Edge**: abra a aba **Sources** (ou **Origens**) &rarr; no painel esquerdo clique em **`>>`** &rarr; **Snippets** (ou **Trechos**) &rarr; **+ New snippet** / **Novo snippet**.
3. Nomeie o snippet (ex.: `wcag-audit`), cole o script e salve com **`Ctrl + S`**.
4. Em qualquer aba autenticada do sistema interno, abra o `F12` e pressione **`Ctrl + Enter`** com o snippet selecionado (ou clique com o botão direito no snippet &rarr; **Run** / **Executar**).

---

### Opção 3 — Console do DevTools (`F12 -> Console`)

1. Na página interna aberta e autenticada, pressione **`F12`** (ou `Ctrl + Shift + I`) e acesse a aba **Console**.
2. Caso o Chrome/Edge exiba um aviso bloqueando colagem na primeira utilização, digite `allow pasting` (ou `permitir colagem`) e pressione **`Enter`**.
3. Cole o conteúdo de `dist/a11y-auditor.bundle.js` e pressione **`Enter`**.

---

## Como usar o painel na página

- **Camadas visuais na página**: marque ou desmarque **Ordem Tab** (badges numerados + linha tracejada SVG), **Destaques Erro** (caixas pontilhadas nos elementos com falha/aviso), **Leitor de Tela** (etiquetas com a prévia de anúncio) e **Landmarks/H1-H6** (contornos de regiões e níveis de cabeçalho).
- **Simulador de Daltonismo (`v1.7`)**: teste rapidamente na página aberta os filtros **Protanopia**, **Deuteranopia**, **Tritanopia** e **Acromatopsia** sem alterar o painel do validador.
- **Abas de inspeção e travessia profunda (`v1.7`)**: audita também componentes em **Shadow DOM aberto** e **`<iframe>` de mesma origem**, distribuídos entre **Problemas**, **Teclado**, **Contraste**, **Leitor** (incluindo o **Fluxo Linear** comparando itens _Falados_ vs. _Silenciados por `aria-hidden="true"`_) e **Manual** (checklist guiado salvo no relatório HTML/JSON).
- **Localizar elemento e soluções concretas (`v1.5`)**: clique em qualquer cartão para rolar a página até o componente e destacá-lo com um anel azul; cada problema exibe o trecho HTML, sugestão automática de cor `#HEX`, exemplo **Antes / Depois**, botão **Copiar seletor**, link para a referência oficial da **W3C WCAG**, além do filtro **Agrupar por regra**.
- **Revalidar e Comparar JSON (`v1.5`)**: após corrigir itens ou abrir um modal/menu, clique em **Revalidar Página**; para acompanhar evolução entre auditorias (_Antes × Depois_), clique em **Comparar JSON** e selecione um relatório `.json` salvo anteriormente.
- **Exportar relatórios**: clique em **Exportar HTML** (relatório interativo e imprimível com filtros, visão agrupada, exemplos Antes/Depois e todas as medições de contraste sem truncamento), **CSV** (codificado com BOM UTF-8 incluindo cor sugerida, exemplo de correção e link WCAG para Excel) ou **JSON**.

---

## Automação em CI/CD, CLI e Testes E2E (Playwright / Vitest)

### 1. CLI Node para arquivos HTML e comparação _Antes × Depois_

```powershell
# Auditar um arquivo HTML local gerando relatório HTML e falhando se houver erros críticos
npm run audit:file -- ./pagina.html --max-errors 0 --out-html ./relatorio.html

# Comparar dois relatórios JSON e falhar apenas se surgirem novas ocorrências
npm run audit:compare -- ./antes.json ./depois.json --fail-on-new
```

### 2. Injeção no Playwright / Puppeteer (`dist/a11y-auditor.global.js`)

```ts
await page.addScriptTag({ path: 'dist/a11y-auditor.global.js' });
const gate = await page.evaluate(async () => {
  const report = await window.WcagAuditor.runAccessibilityAuditAsync(document, window);
  return window.WcagAuditor.evaluateAuditGate(report, { maxErrors: 0 });
});
expect(gate.passed).toBe(true);
```

### 3. Importação ESM em testes Node / Vitest (`dist/a11y-auditor.lib.mjs`)

```ts
import { runAccessibilityAudit, evaluateAuditGate } from './dist/a11y-auditor.lib.mjs';

const report = runAccessibilityAudit(document, window);
const gate = evaluateAuditGate(report, { maxErrors: 0, ignoredRuleIds: ['page-missing-h1'] });
```

---

## Desenvolvimento, build e testes

Pré-requisito: Node.js 20+ (testado com Node 22).

```powershell
# Instalar dependências de desenvolvimento
npm install

# Gerar dist/a11y-auditor.bundle.js, dist/bookmarklet.txt e dist/index.html
npm run build

# Executar testes unitários e de integração (Vitest + jsdom)
npm test

# Verificar tipagem TypeScript estrita
npm run typecheck

# Formatar / verificar formatação Prettier
npm run format
npm run format:check
```

## Estrutura do projeto

- `src/analyzers/`:
  - `color-parsers.ts`, `color-math.ts` e `color-suggestions.ts`: parsing CSS (`rgb`, `hsl`, `color(srgb)`, hex, Canvas 2D), composições alfa, luminância relativa, razão de contraste WCAG e cálculo da cor `#HEX` acessível mais próxima.
  - `background-image-sampler.ts`: carregamento assíncrono e amostragem média de `background-image: url(...)` via Canvas 2D.
  - `background-resolver.ts`: resolução da pilha visual (`elementsFromPoint`), ancestrais DOM, gradientes, imagens amostradas, bordas/sombras internas e pseudo-elementos.
  - `contrast-analyzer.ts`, `link-distinction-rule.ts` e `non-text-contrast-rule.ts`: validação WCAG 1.4.3 (incluindo `::placeholder` e isenção de controles inativos), 1.4.1 e 1.4.11 (contraste não textual).
  - `keyboard-analyzer.ts` e `interaction-rules.ts`: ordem de `Tab`, disposição visual, navegação por teclado, modais e tamanho mínimo de alvo (WCAG 2.1.1, 2.1.2, 2.4.1, 2.4.3, 2.4.7, 2.5.8).
  - `screen-reader-analyzer.ts`, `screen-reader-rules.ts`, `aria-validation-rules.ts`, `decorative-and-redundancy-rules.ts`, `semantics-media-rules.ts` e `linear-reading-analyzer.ts`: prévia de leitor de tela, fluxo linear (_falado_ vs. `aria-hidden`), regras Nível A/AA, WAI-ARIA, `Label in Name`, candidatos a `aria-hidden="true"`, mídia e estrutura semântica.
  - `manual-checklist.ts`: roteiro de verificação manual guiada e consolidação de status.
  - `ci-gate.ts`: avaliação programática de limiares para CI/CD (`evaluateAuditGate` e `formatCiSummary`).
  - `remediation-guide.ts`: links oficiais W3C Understanding WCAG 2.2 e exemplos práticos Antes/Depois por regra.
  - `audit-runner.ts`: orquestração síncrona e assíncrona (`runAccessibilityAudit` / `runAccessibilityAuditAsync`).
- `src/lib.ts`: ponto de entrada da biblioteca programática ESM/Global para CI e testes E2E.
- `src/dom/`: travessia profunda em Shadow DOM e iframes de mesma origem, inspeção de visibilidade/clipping, seletores e cálculo de Nome/Função Acessível (`dom-traverser.ts`, `element-inspector.ts`, `accessible-name.ts`).
- `src/types/`: tipos estritos do relatório e medições (`audit.ts`).
- `src/exporters/`: exportadores **HTML** interativo, **CSV** e **JSON**, agrupamento por regra e comparador _Antes × Depois_ (`report-exporter.ts`, `report-html-template.ts`, `report-comparison.ts`).
- `src/ui/`: painel lateral, checklist manual, overlays isolados em Shadow DOM e simulador de daltonismo (`styles.ts`, `overlay-renderer.ts`, `vision-simulator.ts`, `panel-renderer.ts`, `panel-toolbar-builder.ts`, `panel-list-renderer.ts`, `panel-checklist-renderer.ts`).
- `scripts/`: build (`build.ts`, `portal-template.ts`) e CLI de auditoria/comparação (`audit-cli.ts`).
- `dist/`: artefatos prontos para uso (`a11y-auditor.bundle.js`, `bookmarklet.txt`, `index.html`, `a11y-auditor.lib.mjs`, `a11y-auditor.global.js`).
- `tests/`: suíte de testes automatizados (`Vitest`).
