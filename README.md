# Validador de Acessibilidade Web (WCAG 2.1 / 2.2 Nível A + AA + eMAG 3.1 + Linguagem Simples — v2.0)

Ferramenta autocontida (Bookmarklet Completo, Bookmarklet Lite, Loader por URL Interna, Script de Console/Snippets e CLI/Crawler) para auditar páginas web e sistemas internos corporativos diretamente na aba aberta no **Google Chrome** ou **Microsoft Edge**, sem envio de dados para servidores externos.

## O que a ferramenta valida

### 1. Disposição dos links, teclado e interação (WCAG 2.1 / 2.2)

- **Sequência real de `Tab`** (`tabindex > 0` em ordem crescente seguido de `tabindex === 0` na ordem do DOM, ignorando subárvores `inert`), exibida como badges numerados e trilha visual na página.
- **WCAG 2.4.3 (Ordem do Foco - Nível A)**: detecta saltos visuais para cima (`> 60px`) ou recuos na mesma linha entre paradas consecutivas de `Tab`, além de alertar sobre uso de `tabindex > 0`.
- **WCAG 2.1.1 (Teclado e Atalhos - Nível A)**: sinaliza `<a>` sem `href`, elementos com `role` interativa sem foco por teclado, elementos clicáveis não nativos (`<div>`/`<span>` com `onclick` ou `cursor: pointer`) e atributos `accesskey` duplicados.
- **WCAG 2.1.2 / 4.1.2 (Diálogos Modais e Teste Dinâmico de Foco - Nível A)**: verifica rótulos acessíveis, `aria-modal="true"` e controles focáveis em `<dialog>` / `role="dialog"`, além do botão **Testar Foco** que percorre as paradas simulando `Tab` para identificar armadilhas ou perda de foco para `<body>`.
- **WCAG 2.4.1 (Ignorar Blocos - Nível A)**: verifica a presença de `<main>` / `role="main"` ou link de salto inicial e valida se o `#id` de destino do skip link existe e está visível.
- **WCAG 2.4.7 / 1.4.11 (Foco Visível e Contraste do Indicador - AA)**: identifica regras `:focus` (ou `focus:outline-none`) sem substituto visual e valida contraste mínimo de **3.0:1** em indicadores customizados.
- **WCAG 2.4.11 (Foco Não Obscurecido - AA)**: detecta elementos focáveis encobertos (`>= 85%`) por cabeçalhos, rodapés ou banners `position: fixed` / `sticky`.
- **WCAG 2.5.1 / 2.5.2 (Gestos e Cancelamento de Ponteiro - A)**: detecta áreas baseadas em gestos multiponto/deslize sem botões de ponteiro único e ações disparadas em `onmousedown`/`ontouchstart` sem `click`/`up`.
- **WCAG 2.5.7 (Movimentos de Arrastar - AA)**: sinaliza elementos `draggable="true"` / `ondragstart` sem alternativa operável por clique único ou teclado.
- **WCAG 2.5.8 (Tamanho do Alvo - AA)**: sinaliza alvos interativos menores que `24×24px` sem espaçamento equivalente e oferece camada visual **Áreas Alvo** (`Alt+5`).
- **WCAG 1.4.13 (Conteúdo em Hover ou Foco - AA)**: identifica tooltips `[data-tooltip]` sem `role="tooltip"`/`aria-describedby` e regras `:hover` que revelam menus/popovers sem cobertura de `:focus`/`:focus-within`.
- **WCAG 3.2.1 / 3.2.2 (Em Foco / Em Entrada - A)**: sinaliza `onfocus` e `onchange` em campos/selects que disparam redirecionamento ou `submit()` automático.
- **WCAG 2.2.2 / 2.3.3 (Movimento e Animações - AA)**: detecta animações CSS infinitas sem cobertura de `@media (prefers-reduced-motion: reduce)`.

### 2. Contraste, orientação, refluxo e imagens de texto

- **WCAG 1.4.3 (Contraste Mínimo - Nível AA)**:
  - **Texto normal**: mínimo **4.5:1**; **Texto grande** (`>= 24px` ou `>= 18.66px` negrito): mínimo **3.0:1**.
  - **Resolução precisa de fundo**: pilha visual real (`elementsFromPoint`), ancestrais DOM, gradientes CSS, `border-top` / `box-shadow: inset`, pseudo-elementos e amostragem Canvas 2D de `background-image: url(...)`.
  - **Suporte amplo**: `rgb`/`rgba`, `hsl`/`hsla`, `color(srgb ...)`, hex, cores nomeadas, `::placeholder`, isenção de controles `disabled`/`aria-disabled="true"` e sugestão automática de `#HEX` acessível (com prévia ao vivo).
- **WCAG 1.4.1 (Uso da Cor - A)** e **1.4.11 (Contraste Não Textual - AA)**: distinção de links em texto corrido, bordas de controles e ícones `<svg>` funcionais (`>= 3.0:1`).
- **WCAG 1.3.4 (Orientação - AA)**: detecta media queries `@media (orientation: portrait|landscape)` que ocultam ou rotacionam o conteúdo principal.
- **WCAG 1.4.4 / 1.4.10 (Refluxo e Recorte de Texto - AA)**: detecta estouro horizontal, containers recortando texto por `overflow: hidden` e oferece simulador de **Zoom 200% / 400% / Viewport 320px**.
- **WCAG 1.4.5 (Imagens de Texto - AA)**: detecta banners/botões em `<img>` com indícios de texto rasterizado e blocos longos de prosa dentro de `<svg>`.

### 3. Leitores de tela, WAI-ARIA, estrutura semântica e formulários (Nível A / AA)

- **Nome Acessível, Função (`role`) e Fluxo Linear**: prévia sequencial do anúncio falado e comparação _Falados_ vs. `aria-hidden="true"`.
- **Estrutura semântica**: além de cabeçalhos vazios/saltos, tabelas sem `<th>`/complexas sem `scope` e landmarks, detecta **listas falsas** (marcadores com `<br>` ou blocos irmãos), **filhos inválidos em `<ul>`/`<ol>`**, **falsos títulos** (`<p>`/`<div>` grandes em negrito sem `<h*>`), **conflitos em tabelas de layout** e **cabeçalhos/rótulos genéricos ou duplicados (2.4.6)**.
- **WAI-ARIA**: referências quebradas, roles/atributos inválidos, valores inválidos, hierarquia pai/filho (`aria-owns` incluído) e controles interativos aninhados.
- **Formulários e WCAG 2.2**:
  - **1.3.5** (`autocomplete`), **3.3.1** (`aria-invalid` sem mensagem), **3.3.3** (mensagem de erro genérica sem sugestão de correção), **3.3.4** (ações críticas/irreversíveis sem confirmação), **3.3.7** (entrada redundante de campos pessoais no mesmo formulário), **3.3.8** (bloqueio de colagem/`autocomplete="off"` em senhas/login e CAPTCHA visual sem alternativa), **3.2.6** (ausência de canal de Ajuda/Suporte em páginas completas) e **4.1.3** (mensagens de status sem `role="status"`/`alert`/`aria-live`).
- **Mídia, idioma e links**: `<video>`/`<audio>` sem legendas/transcrição, `autoplay` sem `muted`, `<iframe>` sem `title`, `<meta http-equiv="refresh">`, `<meta name="viewport">` bloqueando zoom, `lang` BCP-47, qualidade de `alt` e links com `target="_blank"` sem aviso ou texto duplicado para URLs distintas.

### 4. Linguagem Simples, Sem Gênero, Textos Dúbios e Características Sensoriais

- **Aba `Linguagem`** e Seção 6 do HTML: compara **Versão Atual** × **Versão Sugerida** apenas para textos que precisem de melhoria.
- **Linguagem Simples (3.1.3 / 3.1.4 / 3.1.5 - AAA)**: juridiquês/burocratês, jargões técnicos, siglas sem explicação na página, frases longas (`> 25` palavras) e índice Flesch PT-BR (`< 50`).
- **Linguagem Sem Gênero**: sugestões neutras apenas quando não geram ambiguidade gramatical.
- **Textos Dúbios**: duplas negações, confirmações contraditórias, possessivos ambíguos, _"o mesmo"_, prazos vagos, _"e/ou"_, erros genéricos e acúmulo de gerúndios.
- **WCAG 1.3.3 (Características Sensoriais - A)**: detecta instruções dependentes apenas de cor, posição visual, forma ou som sem mencionar o rótulo do componente (ex.: _"clique no botão vermelho à direita"_).

### 5. Pontuação, eMAG 3.1, VPAT 2.5, Catálogo de Regras e Cruzamento axe-core

- **Pontuação de Acessibilidade (0–100, conceitos A–F)** exibida na barra de status do painel, no relatório HTML, no VPAT e na CLI.
- **Mapeamento eMAG 3.1**: todas as regras exibem a recomendação brasileira eMAG correspondente (nos cards, CSV, HTML, SARIF e VPAT).
- **Exportação VPAT 2.5 / ACR (`VPAT`)**: gera tabela Markdown consolidada de conformidade WCAG 2.2 A/AA + eMAG 3.1 com observações do checklist manual.
- **Catálogo de Regras ([dist/rule-catalog.md](dist/rule-catalog.md) e `dist/rule-catalog.json`)**: **86 regras** registradas automaticamente no build e via CLI.
- **Adaptador opcional `axe-core`**: `crossCheckWithAxeResults` / `runOptionalAxeCrossCheck` cruzam os achados do auditor com `window.axe` sem exigir dependências pesadas.

---

## Como executar no Google Chrome e Microsoft Edge

Abra `dist/index.html` diretamente no navegador (`Invoke-Item .\dist\index.html`). Você terá quatro formas de uso:

1. **Bookmarklet Completo (`dist/bookmarklet.txt`, ~302 KB)**: arraste **"Auditar Completo"** para a Barra de Favoritos (`Ctrl+Shift+B`) para ter 100% dos recursos offline.
2. **Bookmarklet Lite (`dist/bookmarklet-lite.txt`, ~152 KB)**: versão ~50% menor com todas as regras técnicas WCAG 2.2 + eMAG (sem dicionário de linguagem nem exportadores pesados).
3. **Gerador de Bookmarklet Loader (URL Interna, ~140 bytes)**: caso hospede `dist/a11y-auditor.bundle.js` na intranet, gere em `dist/index.html` um favorito minúsculo (abaixo do limite de 64 KB da sincronização em nuvem) que carrega o bundle completo sempre atualizado.
4. **DevTools Snippets / Console (`dist/a11y-auditor.bundle.js`)**: recomendado em ambientes corporativos com CSP restritivo (`F12 -> Sources -> Snippets -> Ctrl + Enter`).

---

## Como usar o painel na página

- **Camadas visuais (`Alt+1` a `Alt+5`)**: **Ordem Tab** (`Alt+1`), **Destaques Erro** (`Alt+2`), **Leitor de Tela** (`Alt+3`), **Landmarks/H1-H6** (`Alt+4`) e **Áreas Alvo 24×24px** (`Alt+5`).
- **Simuladores Visuais e de Tela**: **Daltonismo** (Protanopia, Deuteranopia, Tritanopia, Acromatopsia), **Baixa Visão**, **Baixo Contraste**, **Alto Contraste (`Forced Colors`)**, **Modo Escuro Simulado**, **Contraste Elevado**, **Zoom 200% / 400% / 320px**, **Espaçamento 1.4.12** e **Reduzir Mov.**.
- **Ferramentas de Teclado e Foco**: **Rastrear Foco** (HUD ao vivo), **Só Teclado** (oculta o cursor na página) e **Testar Foco** (varredura dinâmica de armadilhas 2.1.2).
- **Inspetor, Escopo, Silenciamento e Exportação**: conta-gotas para auditar só um bloco, prévia de cor ao vivo, comparação JSON _Antes × Depois_, checklist manual (13 itens persistidos por rota em `localStorage`) e exportação em **HTML**, **CSV**, **JSON**, **SARIF 2.1.0** e **VPAT (.md)**.

---

## Automação em CI/CD, CLI, Crawler de URLs e Testes

```powershell
# Auditar arquivo HTML local gerando HTML, SARIF, VPAT e atualizando baseline
npm run audit:file -- ./pagina.html --max-errors 0 --out-html ./relatorio.html --out-sarif ./relatorio.sarif --out-vpat ./vpat.md --update-baseline ./baseline.json

# Usar .a11yrc.json e excluir seletores de terceiros
npm run audit:file -- ./pagina.html --config ./.a11yrc.json --exclude-selectors ".legacy-widget"

# Rastrear um site/intranet por URL (crawler mesma origem sem dependências pesadas)
npm run audit:crawl -- https://intranet.empresa.local/ --max-pages 15 --max-depth 2 --max-errors 0 --out-json ./crawl.json --out-vpat ./crawl-vpat.md

# Comparar dois relatórios JSON ou acompanhar tendência histórica
npm run audit:compare -- ./antes.json ./depois.json --fail-on-new
npm run audit:trend -- ./r1.json ./r2.json ./r3.json

# Gerar catálogo de regras atualizado
npm run audit:catalog -- --out-md ./dist/rule-catalog.md --out-json ./dist/rule-catalog.json
```

Um workflow pronto de GitHub Actions está disponível em [.github/workflows/a11y-audit.yml](.github/workflows/a11y-audit.yml).

### Uso programático / Playwright (`dist/a11y-auditor.global.js` e `dist/a11y-auditor.lib.mjs`)

```ts
import {
  runAccessibilityAudit,
  evaluateAuditGate,
  crossCheckWithAxeResults,
  serializeReportToVpatMarkdown,
} from './dist/a11y-auditor.lib.mjs';

const report = runAccessibilityAudit(document, window);
const gate = evaluateAuditGate(report, { maxErrors: 0 });
const vpatMarkdown = serializeReportToVpatMarkdown(report, 'Portal Corporativo');
```

---

## Desenvolvimento, build e testes

Pré-requisito: Node.js 20+ (testado com Node 22).

```powershell
npm install
npm run typecheck
npm test
npm run build
npm run format:check
```

## Estrutura do projeto

- `src/analyzers/`:
  - `color-parsers.ts`, `color-math.ts` e `color-suggestions.ts`: parsing CSS, composições alfa, luminância relativa, razão de contraste WCAG e sugestão automática de `#HEX` acessível.
  - `background-image-sampler.ts` e `background-resolver.ts`: pré-amostragem via Canvas 2D de `background-image: url(...)` e resolução da pilha visual (`elementsFromPoint`), gradientes e pseudo-elementos.
  - `contrast-analyzer.ts`, `link-distinction-rule.ts` e `non-text-contrast-rule.ts`: validação WCAG 1.4.3 (incluindo `::placeholder` e isenção de controles inativos), 1.4.1 e 1.4.11.
  - `keyboard-analyzer.ts`, `focus-style-inspector.ts`, `interaction-rules.ts`, `motion-reflow-rules.ts` e `wcag22-interaction-rules.ts`: sequência de `Tab`, contraste/obstrução/supressão de foco, alvos `2.5.8`, movimento/refluxo e regras WCAG 2.2/interação (`3.3.8`, `3.3.7`, `2.5.7`, `3.2.6`, `1.4.13`, `2.5.1`, `2.5.2`, `3.2.1/3.2.2`, `1.3.4`, `3.3.3`, `3.3.4`).
  - `screen-reader-analyzer.ts`, `screen-reader-rules.ts`, `aria-validation-rules.ts`, `aria-structure-rules.ts`, `decorative-and-redundancy-rules.ts`, `semantics-media-rules.ts`, `forms-status-rules.ts`, `content-media-quality-rules.ts`, `semantic-structure-rules.ts` e `linear-reading-analyzer.ts`: leitor de tela, WAI-ARIA, semântica estrutural (listas/títulos falsos, skip links, `accesskey`, tabelas de layout, imagens de texto `1.4.5`, descritividade `2.4.6`), `autocomplete`, status `4.1.3` e fluxo linear.
  - `plain-language-lexicon.ts`, `gender-neutral-rules.ts`, `ambiguous-text-rules.ts`, `sensory-characteristics-rule.ts` e `plain-language-analyzer.ts`: Linguagem Simples (PT-BR), linguagem sem gênero, textos dúbios e características sensoriais (`1.3.3`).
  - `emag-mapping.ts`, `audit-score.ts`, `rule-catalog.ts`, `remediation-guide.ts`, `axe-bridge.ts`, `manual-checklist.ts` (13 itens), `audit-config.ts`, `ci-gate.ts`, `core-audit-runner.ts` e `audit-runner.ts`: eMAG 3.1, pontuação `0–100`/tendência, catálogo de 86 regras, remediação, adaptador `axe-core`, checklist, gate CI e orquestração Full/Lite.
- `src/dom/`: travessia profunda em Shadow DOM aberto (`<slot>`) e iframes de mesma origem, visibilidade, seletores e Nome/Função Acessível (`dom-traverser.ts`, `element-inspector.ts`, `accessible-name.ts`).
- `src/types/`: tipos estritos do relatório, simuladores, tendência, crawler e catálogo (`audit.ts`).
- `src/exporters/`: exportadores **HTML**, **CSV** (com BOM UTF-8 e coluna `eMAG`), **JSON**, **SARIF 2.1.0**, **VPAT 2.5 / ACR** (`vpat-exporter.ts`) e comparador (`report-comparison.ts`).
- `src/ui/`: painel acessível no Shadow DOM (`panel-renderer.ts`, `panel-toolbar-builder.ts`, `panel-banners.ts`, `panel-filter-bar.ts`, `panel-issue-card.ts`, `panel-list-renderer.ts`, `panel-language-renderer.ts`, `panel-checklist-renderer.ts`), overlays (`overlay-renderer.ts`), simuladores (`vision-simulator.ts`, `viewport-simulator.ts`, `text-spacing-simulator.ts`), teste dinâmico de foco (`dynamic-focus-tester.ts`), rastreador ao vivo (`focus-live-tracker.ts`), inspetor (`element-picker.ts`), prévia de cor (`live-color-preview.ts`), watcher SPA (`spa-mutation-watcher.ts`) e estilos (`styles.ts`).
- `src/index.ts`, `src/index-lite.ts` e `src/lib.ts`: pontos de entrada do bundle completo, bundle Lite e biblioteca programática ESM/Global.
- `scripts/`: build (`build.ts`, `portal-template.ts`), crawler de URLs (`url-crawler.ts`) e CLI (`audit-cli.ts`).
- `.github/workflows/`: pipeline CI pronta (`a11y-audit.yml`).
- `dist/`: artefatos prontos (`a11y-auditor.bundle.js`, `bookmarklet.txt`, `a11y-auditor.lite.js`, `bookmarklet-lite.txt`, `a11y-auditor.lib.mjs`, `a11y-auditor.global.js`, `rule-catalog.md`, `rule-catalog.json`, `index.html`).
- `tests/`: suíte automatizada em Vitest + jsdom (`32` arquivos, `124` testes).
