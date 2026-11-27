# Validador de Acessibilidade Web (WCAG 2.1 / 2.2 Nível A + AA + Linguagem Simples — v1.10)

Ferramenta autocontida (Bookmarklet e Script de Console) para auditar páginas internas corporativas diretamente na aba aberta e autenticada no **Google Chrome** ou **Microsoft Edge**, sem necessidade de instalar extensões e sem envio de dados para servidores externos.

## O que a ferramenta valida

### 1. Disposição dos links e navegação por teclado

- **Sequência real de `Tab`** (`tabindex > 0` em ordem crescente seguido de `tabindex === 0` na ordem do DOM, ignorando subárvores `inert`), exibida como badges numerados e trilha visual na página.
- **WCAG 2.4.3 (Ordem do Foco - Nível A)**: detecta saltos visuais para cima (`> 60px`) ou recuos na mesma linha entre paradas consecutivas de `Tab`, além de alertar sobre uso de `tabindex > 0`.
- **WCAG 2.1.1 (Teclado - Nível A)**: sinaliza elementos `<a>` sem `href`, elementos com `role` interativa sem foco por teclado e elementos clicáveis não nativos (`<div>`/`<span>` com `onclick` ou `cursor: pointer`) inacessíveis via teclado.
- **WCAG 2.1.2 / 4.1.2 (Diálogos Modais - Nível A)**: verifica rótulos acessíveis, `aria-modal="true"` e controles focáveis em `<dialog>` / `role="dialog"`.
- **WCAG 2.5.8 (Tamanho do Alvo - Nível AA)**: sinaliza alvos interativos menores que `24×24px` sem espaçamento mínimo equivalente entre si.
- **WCAG 2.4.1 (Ignorar Blocos - Nível A)**: verifica a presença de região `<main>` / `role="main"` ou link de salto inicial (_"Ir para o conteúdo principal"_).
- **WCAG 2.4.7 / 1.4.11 (Foco Visível e Contraste do Indicador - AA)**: identifica regras `:focus` (ou utilitários como `focus:outline-none`) que suprimem `outline` sem substituto visual, e verifica se cores customizadas de `outline` / `box-shadow` em `:focus` / `:focus-visible` atingem contraste mínimo de **3.0:1**.
- **WCAG 2.4.11 (Foco Não Obscurecido - AA, `v1.9`)**: detecta elementos focáveis encobertos (`>= 85%`) por cabeçalhos, rodapés ou banners `position: fixed` / `sticky`.
- **WCAG 2.2.2 / 2.3.3 (Movimento e Animações - AA, `v1.9`)**: detecta animações CSS infinitas sem cobertura de `@media (prefers-reduced-motion: reduce)`.

### 2. Contraste conforme o tamanho e peso da fonte

- **WCAG 1.4.3 (Contraste Mínimo - Nível AA)**:
  - **Texto normal** (`< 24px`, ou `< 18.66px` sem negrito): exige razão mínima de **4.5:1**.
  - **Texto grande** (`>= 24px`, ou `>= 18.66px` com `font-weight >= 700`): exige razão mínima de **3.0:1**.
  - **Resolução precisa de fundo (`v1.4`)**: combina a pilha visual real (`document.elementsFromPoint`), ancestrais DOM, gradientes CSS, `border-top` / `box-shadow: inset` e pseudo-elementos cobrindo o bloco (ignorando sublinhados e divisores decorativos).
  - **Amostragem de imagens de fundo (`background-image: url(...)`)**: pré-carrega e calcula a média de cor via `<canvas>` 2D ponderada pelo alfa, preservando cookies em intranets de mesma origem. Imagens externas bloqueadas por CORS são sinalizadas como **verificação manual** (aviso) em vez de gerar falso erro `1.00:1`.
  - **Formatos de cor, _skip links_, `::placeholder` e controles inativos (`v1.5`)**: suporta `rgb`/`rgba`, `hsl`/`hsla`, `color(srgb ...)`, hex, cores nomeadas e fallback Canvas 2D; ignora textos `.sr-only` / `.screen-reader-text` ocultos visualmente por `clip` ou posicionados fora da tela; isenta controles `disabled` / `aria-disabled="true"` (exceção WCAG 1.4.3); avalia contraste de `::placeholder` e calcula automaticamente a cor `#HEX` acessível mais próxima.
- **WCAG 1.4.1 (Uso da Cor - Nível A)**: identifica links em blocos de texto corrido sem sublinhado (nem distinção por borda/peso) cujo contraste frente ao texto ao redor seja inferior a **3.0:1**, ignorando barras de atalhos e navegação.
- **WCAG 1.4.11 (Contraste Não Textual - Nível AA)**: valida contraste mínimo de **3.0:1** para bordas de campos/controles sem preenchimento contrastante e ícones gráficos `<svg>` funcionais (inclusive ícones `aria-hidden="true"` em botões somente-ícone com `aria-label`, `v1.9`).
- **WCAG 1.4.4 / 1.4.10 (Refluxo e Recorte de Texto - AA, `v1.9`)**: detecta estouro horizontal (`scrollWidth > innerWidth`) e containers com altura fixa e `overflow: hidden`/`clip` recortando texto.

### 3. Componentes lidos por leitores de tela, WAI-ARIA e Conteúdo (Nível A / AA)

- Calcula **Nome Acessível** e **Função (`role`)** (`aria-labelledby`, `aria-label`, `<label for>` / envolvente, `alt`, `<legend>`, `<caption>`, `<title>` em `<svg>`, texto interno) e gera a prévia sequencial do anúncio falado.
- Valida:
  - **1.1.1 (Conteúdo Não Textual)**: `<img>` sem `alt`, elementos `role="img"` sem nome acessível (`alt=""` é tratado corretamente como decorativo) e qualidade suspeita de `alt` (nomes de arquivo como `IMG_001.png`, prefixos redundantes ou textos muito longos, `v1.9`).
  - **1.3.1 / 3.3.2 / 4.1.2 (Rótulos e Relações)**: campos de formulário sem `<label>`/`aria-label` (sinalizando quando há apenas `placeholder`), botões/links sem nome acessível, cabeçalhos vazios ou com salto de nível (`h1` para `h3`), tabelas de dados com `<td>` sem `<th>` e tabelas complexas sem `scope`/`headers` (`v1.9`), IDs duplicados referenciados por `for`/`aria-labelledby` e elementos focáveis presos dentro de `aria-hidden="true"`.
  - **1.1.1 / 1.3.1 / 4.1.2 (Candidatos a `aria-hidden="true"` e Redundância — `v1.6`)**: sinaliza `<svg>` decorativos, icon fonts (`fa-*`, `material-icons`, caracteres PUA), separadores simbólicos (`|`, `/`, `•`) sem `aria-hidden="true"` e atributos `title` que duplicam o nome acessível.
  - **1.2.1 / 1.2.2 / 1.3.5 / 1.4.2 / 1.4.4 / 2.2.1 / 2.2.2 / 2.5.3 / 3.1.2 / 3.2.5 / 3.3.1 / 4.1.2 / 4.1.3 (WAI-ARIA, Formulários e Mídia — `v1.6`–`v1.9`)**:
    - Referências ARIA/label quebradas, roles/atributos `aria-*` inválidos, estados obrigatórios e **validação de valores de atributos ARIA**, **hierarquia pai/filho** (`tab` em `tablist`, `option` em `listbox`, `menuitem` em `menu`, incluindo `aria-owns`) e **controles interativos aninhados** (`<button>` dentro de `<a>`, `v1.9`).
    - `Label in Name` (2.5.3), `aria-invalid="true"` sem mensagem vinculada (3.3.1), grupos de `radio`/`checkbox` sem `<fieldset>`/`<legend>`, múltiplas `<main>` ou `<nav>`/`<aside>` sem rótulo, ausência de `<h1>`, `<iframe>` sem `title`, `<video>`/`<audio>` sem legendas/transcrição, `autoplay` sem `muted` (1.4.2), `<meta http-equiv="refresh">` / `<marquee>` / `<blink>` (2.2.1 / 2.2.2) e `<meta name="viewport">` bloqueando zoom (1.4.4).
    - Propósito de entrada via `autocomplete` em campos pessoais (1.3.5), mensagens de status/toasts sem `role="status"`/`role="alert"`/`aria-live` (4.1.3) e validação BCP-47 de `lang` interno (3.1.2).
  - **2.4.2 / 3.1.1 (Título e Idioma da Página)**: ausência de `<title>` preenchido e ausência ou formato inválido de `lang` em `<html>`.
  - **2.4.4 / 3.2.5 (Links)**: texto genérico/ambíguo, links com mesmo texto apontando para URLs distintas e `target="_blank"` sem aviso de nova aba (`v1.9`).

### 4. Linguagem Simples, Sem Gênero e Textos Dúbios (WCAG 3.1.3 / 3.1.4 / 3.1.5 — `v1.10`)

- **Aba dedicada `Linguagem`** no painel e Seção 6 no relatório HTML: lista **somente** textos da página que não estejam fáceis de entender por pessoas não especialistas, sempre comparando **Versão Atual** × **Versão Sugerida** (textos já simples e claros não são exibidos).
- **Linguagem Simples (WCAG 3.1.3 / 3.1.4 / 3.1.5 — Nível AAA)**: identifica juridiquês/burocratês (_"outrossim"_, _"faz-se mister"_, _"doravante"_), jargões técnicos sem tradução, siglas desconhecidas não explicadas na página, frases longas (`> 25` palavras) e índice de legibilidade Flesch adaptado ao português (`< 50`).
- **Linguagem Sem Gênero (sem gerar dubiedade)**: sugere alternativas neutras apenas quando seguro (_O aluno_ → _A pessoa estudante_, _O avaliador_ → _A pessoa avaliadora_), preservando automaticamente nomes próprios (_o avaliador João_), formas já inclusivas (_aluno(a)_, _alunos e alunas_), termos técnicos de TI (_servidor web_, _cliente HTTP_, _nome de usuário_) e contextos com pronomes acoplados (`ele`/`dele`) onde a troca causaria ambiguidade gramatical.
- **Clareza e Textos Dúbios**: detecta duplas negações (_"não deixe de"_, _"não pode deixar de"_), confirmações contraditórias de exclusão, possessivos `seu`/`sua` ambíguos entre dois ou mais atores, uso pronominal de _"o mesmo"_, prazos/condições vagos (_"em tempo hábil"_, _"oportunamente"_, _"conforme o caso"_), mensagens de erro genéricas sem causa ou próximo passo, _"e/ou"_ ambíguo e acúmulo de gerúndios.

---

## Como executar no Google Chrome e Microsoft Edge

### Passo inicial: abrir o portal local (opcional)

Você pode abrir o arquivo `dist/index.html` diretamente no Chrome ou no Edge (clique duplo no Windows Explorer ou via PowerShell):

```powershell
Invoke-Item .\dist\index.html
```

Ele disponibiliza o botão do Bookmarklet, a cópia rápida do script e um **Ambiente de Demonstração** (_"Executar Validador Nesta Página"_) para testar imediatamente. Ao abrir o validador, confirme no topo do painel a etiqueta **`Validador WCAG A/AA + Linguagem v1.10`**.

---

### Opção 1 — Barra de Favoritos (Bookmarklet, 1 clique)

1. Abra `dist/index.html` no Chrome ou no Edge.
2. Exiba a Barra de Favoritos com **`Ctrl + Shift + B`**.
3. Arraste o botão azul **"Auditar Acessibilidade (WCAG A)"** para a Barra de Favoritos.
   - _Alternativa manual_: copie o conteúdo de `dist/bookmarklet.txt`, clique com o botão direito na Barra de Favoritos, escolha **Adicionar página** / **Add page** e cole no campo **URL**.
4. Navegue até o site interno autenticado da empresa e clique no favorito salvo.
5. Para fechar o validador, clique novamente no favorito ou no botão **`×`** do painel.

> **Importante:** na `v1.10`, o bookmarklet gerado tem **~248 KB** (`253.645 bytes`). Embora funcione localmente na barra de favoritos do Chrome/Edge, a sincronização de favoritos em nuvem pode limitar URLs acima de 64 KB — e políticas corporativas com CSP restritivo podem bloquear `javascript:`. Para esses cenários (e para manter sempre a versão mais recente sem limites), utilize a **Opção 2 (DevTools Snippets)** ou a **Opção 3 (Console)**.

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

- **Camadas visuais na página**: marque ou desmarque **Ordem Tab** (`Alt+1`), **Destaques Erro** (`Alt+2`), **Leitor de Tela** (`Alt+3`) e **Landmarks/H1-H6** (`Alt+4`).
- **Rastreador de Foco ao Vivo e Inspetor (`v1.9`)**:
  - **Rastrear Foco**: acompanha `Tab` / `focusin` em tempo real exibindo Nome Acessível, `role`, estados ARIA e alertas caso o foco seja encoberto por barras fixas (**2.4.11**) ou caia no `<body>`.
  - **Inspecionar (conta-gotas)**: clique em qualquer elemento para visualizar sua árvore acessível, contraste computado e opção de **Auditar só este bloco** (escopo isolado).
- **Simuladores Visuais e de Espaçamento (`v1.7`–`v1.9`)**: teste **Protanopia**, **Deuteranopia**, **Tritanopia**, **Acromatopsia**, **Baixa Visão (desfoque)**, **Baixo Contraste**, **Espaçamento 1.4.12** (detecta texto recortado por `overflow: hidden`) e **Reduzir Mov.** (pausa animações CSS).
- **Abas de inspeção e travessia profunda (`v1.7`–`v1.9`)**: audita também componentes em **Shadow DOM aberto** (incluindo `<slot>`) e **`<iframe>` de mesma origem**, distribuídos entre **Problemas**, **Teclado**, **Contraste**, **Leitor** (com **Fluxo Linear** comparando _Falados_ vs. `aria-hidden="true"`) e **Manual** (checklist persistido em `localStorage` por rota e exportado em HTML/CSV/JSON).
- **Busca, filtros avançados, prévia de cor e silenciamento (`v1.9`)**: filtre por texto/seletor, severidade (`Erros` / `Avisos`), nível (`A` / `AA`), agrupe por regra, aplique **Testar cor** ao vivo na página ou silencie regras na sessão copiando a flag `--ignore-rules` pronta para o CI.
- **Acessibilidade do próprio painel (`v1.9`)**: navegação nas abas via `ArrowLeft`/`ArrowRight`/`Home`/`End`, preservação automática do foco ao filtrar/revalidar, região `aria-live="polite"`, `Esc` para minimizar (`Shift+Esc` para fechar) e botão **`⇄`** para acoplar o painel à direita, esquerda ou base.
- **Auto SPA, Revalidar e Comparar JSON**: ative **Auto SPA** para revalidar automaticamente após mutações de tela em React/Angular/Vue, ou clique em **Comparar JSON** para acompanhar evolução (_Antes × Depois_).
- **Exportar relatórios**: exporte em **HTML** interativo, **CSV** (com BOM UTF-8 e checklist manual), **JSON** ou **SARIF 2.1.0** (`SARIF` para GitHub Code Scanning / Azure DevOps).

---

## Automação em CI/CD, CLI e Testes E2E (Playwright / Vitest)

### 1. CLI Node para arquivos HTML, `.a11yrc.json` e SARIF

```powershell
# Auditar um arquivo HTML local gerando relatórios HTML e SARIF
npm run audit:file -- ./pagina.html --max-errors 0 --out-html ./relatorio.html --out-sarif ./relatorio.sarif

# Usar arquivo de configuração (.a11yrc.json) e excluir seletores de terceiros
npm run audit:file -- ./pagina.html --config ./.a11yrc.json --exclude-selectors ".legacy-widget"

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
  - `keyboard-analyzer.ts`, `focus-style-inspector.ts`, `interaction-rules.ts` e `motion-reflow-rules.ts`: ordem de `Tab` (com suporte a `inert`), contraste/supressão de anel de foco, foco não obscurecido (2.4.11), refluxo/recorte (1.4.10), redução de movimento, modais e tamanho de alvo (2.5.8).
  - `screen-reader-analyzer.ts`, `screen-reader-rules.ts`, `aria-validation-rules.ts`, `aria-structure-rules.ts`, `decorative-and-redundancy-rules.ts`, `semantics-media-rules.ts`, `forms-status-rules.ts`, `content-media-quality-rules.ts` e `linear-reading-analyzer.ts`: prévia de leitor de tela, fluxo linear, WAI-ARIA (valores, hierarquia pai/filho, controles aninhados), `autocomplete` (1.3.5), mensagens de status (4.1.3), `Label in Name`, mídia e qualidade semântica.
  - `plain-language-lexicon.ts`, `gender-neutral-rules.ts`, `ambiguous-text-rules.ts` e `plain-language-analyzer.ts`: análise local de Linguagem Simples (PT-BR, siglas, Flesch), sugestões sem gênero com proteção contra dubiedade e detecção de textos dúbios.
  - `manual-checklist.ts`: checklist manual guiado e persistência em `localStorage` por rota.
  - `audit-config.ts` e `ci-gate.ts`: parsing de `.a11yrc.json` e avaliação programática de limiares para CI/CD (`evaluateAuditGate` e `formatCiSummary`).
  - `remediation-guide.ts`: links oficiais W3C Understanding WCAG 2.2 e exemplos práticos Antes/Depois por regra.
  - `audit-runner.ts`: orquestração síncrona e assíncrona com suporte a escopo e exclusões (`runAccessibilityAudit` / `runAccessibilityAuditAsync`).
- `src/lib.ts`: ponto de entrada da biblioteca programática ESM/Global para CI e testes E2E.
- `src/dom/`: travessia profunda em Shadow DOM (com `<slot>`) e iframes de mesma origem, inspeção de visibilidade/clipping/`inert`, seletores e cálculo de Nome/Função Acessível (`dom-traverser.ts`, `element-inspector.ts`, `accessible-name.ts`).
- `src/types/`: tipos estritos do relatório, inspetor e medições (`audit.ts`).
- `src/exporters/`: exportadores **HTML** interativo, **CSV** (com checklist manual), **JSON** e **SARIF 2.1.0**, agrupamento por regra e comparador _Antes × Depois_ (`report-exporter.ts`, `report-html-template.ts`, `sarif-exporter.ts`, `report-comparison.ts`).
- `src/ui/`: painel acessível no Shadow DOM, filtros avançados, aba de Linguagem Simples, overlays em camadas, simulador de visão/daltonismo, espaçamento 1.4.12, rastreador de foco ao vivo, inspetor conta-gotas, prévia de cor e watcher SPA (`styles.ts`, `overlay-renderer.ts`, `vision-simulator.ts`, `text-spacing-simulator.ts`, `focus-live-tracker.ts`, `element-picker.ts`, `live-color-preview.ts`, `spa-mutation-watcher.ts`, `panel-renderer.ts`, `panel-toolbar-builder.ts`, `panel-filter-bar.ts`, `panel-issue-card.ts`, `panel-list-renderer.ts`, `panel-language-renderer.ts`, `panel-checklist-renderer.ts`).
- `scripts/`: build (`build.ts`, `portal-template.ts`) e CLI de auditoria/comparação (`audit-cli.ts`).
- `dist/`: artefatos prontos para uso (`a11y-auditor.bundle.js`, `bookmarklet.txt`, `index.html`, `a11y-auditor.lib.mjs`, `a11y-auditor.global.js`).
- `tests/`: suíte de testes automatizados (`Vitest`).
