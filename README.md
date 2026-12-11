# Validador de Acessibilidade Web (WCAG 2.1 / 2.2 Níveis A, AA e AAA Seletivo + eMAG 3.1 + EN 301 549 + RGAA 4.1 — v3.0)

Ferramenta autocontida (Bookmarklet Completo, Bookmarklet Lite, Loader por URL Interna, Extensão Chrome/Edge DevTools, Script de Console/Snippets e CLI/Navegador Real/Crawler/CI) para auditar páginas web, PDFs e sistemas internos corporativos sem envio de dados para servidores externos.

## O que há de novo na v3.0

- **Nível AAA seletivo (opt-in)**: contraste aprimorado (`1.4.6` — 7.0:1 / 4.5:1), alvo mínimo de `44×44px` (`2.5.5`), cabeçalhos de seção (`2.4.10`), expansão de abreviações (`3.1.4`) e nível de leitura (`3.1.5`), ativáveis por `--include-aaa`, `--profile wcag22-aaa` ou pelo botão **Nível AAA** no painel.
- **Auditoria de Navegador Real (Playwright / Puppeteer)**: `audit:browser` (`scripts/browser-audit-runner.ts`) executa o auditor com layout e `getComputedStyle` reais, cruzamento opcional com `axe-core` (`--axe`) e captura automática dos 5 estados visuais.
- **Regressão Visual e de Foco**: codec PNG nativo + diff pixel a pixel (`src/analyzers/visual-regression-png.ts`, `audit:visual-diff`) nos estados `default`, `focus-ring`, `zoom-200`, `reflow-400-320px` e `text-spacing-1412`, além de snapshots DOM (`captureDomVisualStateSnapshot`).
- **Orçamento de Acessibilidade e Baseline no CI**: `--min-score`, `--min-grade`, `--max-by-category`, `--max-by-rule`, `--max-by-level` e `--baseline-only` (falha apenas em regressões novas) em `ci-gate.ts` e `.a11yrc.json`.
- **Auditoria de PDF / PDF-UA e Documentos**: `auditPdfBuffer` (`audit:pdf`) verifica árvore de tags (`/StructTreeRoot` + `/Marked true`), `/Lang`, `/Title` + `/DisplayDocTitle`, `pdfuaid:part`, `/Alt` em figuras, PDF escaneado sem OCR, `/Outlines` e permissões `/Encrypt`, além de links para PDF/Office sem aviso de formato (`eMAG 3.8`).
- **Mídia Temporal e Formulários Avançados**: audiodescrição (`1.2.3 / 1.2.5`), integridade de `<track>`, autoplay > 3s e embeds (`youtube`/`vimeo`), sincronização visual/semântica de campos obrigatórios (`3.3.2`), anúncio vivo de erros (`3.3.1 / 4.1.3`) e tokens `autocomplete` ampliados (`cc-*`, `organization`, `country-name`, `url`, `one-time-code`).
- **Simuladores Extras + Ordem de Foco com Setas**: `prefers-contrast: more / less`, **Lupa de Tela** (`ScreenMagnifierController` 2×/3×/4×) e setas direcionais curvas no overlay de `Tab` com etiquetas `↑ salto` / `← recuo`.
- **Testes E2E com Leitores de Tela Reais**: `createDomScreenReaderDriver`, `createGuidepupAdapter` (`@guidepup/guidepup` NVDA/VoiceOver e `@guidepup/virtual-screen-reader`) e CLI `audit:sr`.
- **Internacionalização (PT-BR / EN / ES) e Perfis de Conformidade**: relatórios HTML, VPAT 2.5, CSV, SARIF e resumo de PR em `pt-BR`, `en` e `es`, com referências **eMAG 3.1**, **EN 301 549 v3.2.1** e **RGAA 4.1.2**.
- **Integrações**: Extensão Chrome/Edge DevTools Manifest V3 (`extensions/chrome-devtools/`), GitHub Action reutilizável (`.github/actions/a11y-audit/action.yml`), upload de SARIF para Code Scanning e hook `pre-commit` (`scripts/pre-commit-a11y.ts`).

---

## O que a ferramenta valida

### 1. Disposição dos links, teclado e interação (WCAG 2.1 / 2.2 A, AA e AAA)

- **Sequência real de `Tab`** (`tabindex > 0` em ordem crescente seguido de `tabindex === 0` na ordem do DOM, ignorando subárvores `inert`), exibida com badges numerados e **setas direcionais SVG** (curvas vermelhas para saltos/recuos com etiqueta `↑ salto` / `← recuo`).
- **WCAG 2.4.3 (Ordem do Foco - A)**, **2.1.1 (Teclado e Atalhos - A)**, **2.1.2 / 4.1.2 (Diálogos Modais e Teste Dinâmico de Foco - A)**, **2.4.1 (Ignorar Blocos e Skip Links - A)**, **2.4.7 / 1.4.11 (Foco Visível e Contraste - AA)**, **2.4.11 (Foco Não Obscurecido - AA)**, **2.5.1 / 2.5.2 (Gestos e Cancelamento de Ponteiro - A)**, **2.5.7 (Arrastar - AA)**, **2.5.8 (Alvo 24×24px - AA)**, **2.5.5 (Alvo 44×44px - AAA opt-in)**, **1.4.13 (Hover/Foco - AA)**, **3.2.1 / 3.2.2 (Mudança de Contexto - A)** e **2.2.2 / 2.3.3 (Movimento/Animações - AA)**.

### 2. Contraste, orientação, refluxo e imagens de texto

- **WCAG 1.4.3 (Contraste Mínimo - AA: 4.5:1 / 3.0:1)** e **1.4.6 (Contraste Aprimorado - AAA opt-in: 7.0:1 / 4.5:1)** com resolução de pilha visual real (`elementsFromPoint`), gradientes, `::placeholder`, amostragem Canvas 2D de imagens de fundo e sugestão `#HEX` com prévia ao vivo.
- **WCAG 1.4.1 (Uso da Cor - A)**, **1.4.11 (Contraste Não Textual - AA)**, **1.3.4 (Orientação - AA)**, **1.4.4 / 1.4.10 (Refluxo e Zoom 200%/400%/320px - AA)** e **1.4.5 (Imagens de Texto - AA)**.

### 3. Leitores de tela, WAI-ARIA, semântica, mídia, PDF e formulários

- **Árvore de acessibilidade e Fluxo Linear**: prévia falada sequencial e comparação _Falados_ vs. `aria-hidden="true"`.
- **Estrutura semântica**: cabeçalhos vazios/saltos, `2.4.10` seções extensas sem cabeçalho (AAA opt-in), tabelas sem `<th>`/complexas sem `scope`, listas falsas, filhos inválidos em `<ul>`/`<ol>`, falsos títulos, tabelas de layout e `2.4.6` descritividade.
- **WAI-ARIA**: referências quebradas, roles/atributos/valores inválidos, hierarquia pai/filho (`aria-owns`) e controles interativos aninhados.
- **Formulários e WCAG 2.2**: `1.3.5` (`autocomplete` incluindo cartão/empresa/país/OTP), `3.3.1 / 4.1.3` (`aria-invalid` e mensagens de erro/status em região viva), `3.3.2` (sincronização visual e semântica de campos obrigatórios), `3.3.3` (sugestão de erro), `3.3.4` (confirmação em ações destrutivas), `3.3.7` (entrada redundante), `3.3.8` (bloqueio de cola/CAPTCHA) e `3.2.6` (ajuda consistente).
- **Mídia temporal e documentos**: `<track kind="captions|descriptions">`, integridade de `src`/`srclang`/`label`, `autoplay` > 3s ou em iframes YouTube/Vimeo sem `mute=1`, links para documentos (`.pdf`, `.docx`, `.xlsx`, etc.) sem indicação de formato (`eMAG 3.8`) e **auditoria binária completa de PDF/UA** (`auditPdfBuffer`).

### 4. Linguagem Simples, Sem Gênero, Textos Dúbios e Características Sensoriais

- **Aba `Linguagem`** e Seção 6 do HTML: compara **Versão Atual** × **Versão Sugerida** para juridiquês, jargões, siglas sem explicação (`3.1.4`), frases longas (`> 25` palavras), índice Flesch PT-BR (`3.1.5`), linguagem sem gênero sem ambiguidade, textos dúbios e instruções sensoriais (`1.3.3`).

### 5. Pontuação, Perfis (eMAG 3.1 / EN 301 549 / RGAA 4.1), VPAT 2.5 e Catálogo

- **Pontuação (0–100, conceitos A–F)** exibida no painel, HTML, VPAT, PR Summary e CLI.
- **Perfis de conformidade**: **eMAG 3.1**, **EN 301 549 v3.2.1**, **RGAA 4.1.2**, **WCAG 2.2 AA** e **WCAG 2.2 AAA**.
- **Catálogo de Regras ([dist/rule-catalog.md](dist/rule-catalog.md) e `dist/rule-catalog.json`)**: **105 regras** catalogadas automaticamente no build e via CLI.

---

## Como executar no Google Chrome e Microsoft Edge

1. **Extensão Chrome / Edge DevTools (`extensions/chrome-devtools/`)**:
   - Execute `npm run build`, acesse `chrome://extensions` (ou `edge://extensions`), ative **Modo do desenvolvedor**, clique em **Carregar sem compactação** e selecione `extensions/chrome-devtools`.
   - Abra o DevTools (**F12** → aba **WCAG Auditor**) para auditar a página, inspecionar nós no Elements, alternar AAA/idioma/perfil e exportar HTML/JSON/SARIF/VPAT, ou use o popup da extensão para injetar o overlay Completo/Lite.
2. **Portal local (`dist/index.html`)**: abra diretamente no navegador (`Invoke-Item .\dist\index.html`) para usar **Bookmarklet Completo (~357 KB)**, **Bookmarklet Lite (~188 KB)**, **Gerador de Loader por URL Interna (~140 bytes)** ou **DevTools Snippets (`dist/a11y-auditor.bundle.js`)**.

---

## Como usar o painel na página

- **Camadas visuais (`Alt+1` a `Alt+5`)**: **Ordem Tab** (com setas direcionais, `Alt+1`), **Destaques Erro** (`Alt+2`), **Leitor de Tela** (`Alt+3`), **Landmarks/H1-H6** (`Alt+4`) e **Áreas Alvo 24×24px** (`Alt+5`).
- **Simuladores Visuais e de Tela**: **Daltonismo**, **Baixa Visão**, **Baixo Contraste**, **Alto Contraste (`Forced Colors`)**, **Modo Escuro**, **Contraste Elevado**, **Preferir Mais/Menos Contraste (`prefers-contrast`)**, **Lupa 2×**, **Zoom 200% / 400% / 320px**, **Espaçamento 1.4.12** e **Reduzir Mov.**.
- **Teclado, AAA, Idioma e Exportação**: **Rastrear Foco**, **Só Teclado**, **Testar Foco** (2.1.2), toggle **Nível AAA**, seletores de **Idioma (`pt-BR`/`en`/`es`)** e **Perfil (`eMAG 3.1` / `EN 301 549` / `RGAA 4.1`)**, inspetor conta-gotas, comparação JSON, checklist manual (13 itens) e exportação **HTML / CSV / JSON / SARIF 2.1.0 / VPAT 2.5 (.md)**.

---

## Automação em CI/CD, CLI, Navegador Real, PDF, Regressão Visual e Leitores de Tela

```powershell
# Auditar arquivo HTML com orçamento de CI, perfil EN 301 549, AAA e resumo de PR em inglês
npm run audit:file -- ./pagina.html --min-score 85 --min-grade B --max-by-category contrast=0 --include-aaa --locale en --profile en-301-549 --out-html ./relatorio.html --out-sarif ./relatorio.sarif --out-vpat ./vpat.md --out-pr-md ./pr-summary.md

# Modo baseline-only: tolera problemas legados e falha apenas em regressões novas
npm run audit:file -- ./pagina.html --baseline ./baseline.json --baseline-only --fail-on-new

# Auditar arquivo PDF (PDF/UA, tags, idioma, /Alt, OCR, marcadores)
npm run audit:pdf -- ./edital.pdf --max-errors 0 --out-json ./pdf-audit.json --out-sarif ./pdf-audit.sarif

# Auditar em navegador real (Playwright ou Puppeteer opcional), cruzar com axe-core e capturar 5 estados
npm run audit:browser -- https://intranet.empresa.local/ --engine playwright --viewport 1280x800 --axe --capture-states ./shots-atual

# Comparar capturas PNG dos 5 estados (default, focus-ring, zoom-200, reflow-400-320px, text-spacing-1412)
npm run audit:visual-diff -- ./shots-base ./shots-atual --max-diff-ratio 0.01 --out-diff-dir ./shots-diff

# Executar jornada automatizada de leitor de tela (DOM nativo, ou @guidepup/virtual-screen-reader / nvda / voiceover)
npm run audit:sr -- ./pagina.html --engine dom --max-steps 25 --out-json ./sr-journey.json

# Crawler de URLs, comparação JSON, tendência histórica e catálogo de regras
npm run audit:crawl -- https://intranet.empresa.local/ --max-pages 15 --max-depth 2 --max-errors 0
npm run audit:compare -- ./antes.json ./depois.json --fail-on-new
npm run audit:trend -- ./r1.json ./r2.json ./r3.json
npm run audit:catalog -- --out-md ./dist/rule-catalog.md --out-json ./dist/rule-catalog.json --locale pt-BR

# Instalar hook pre-commit para auditar arquivos HTML em stage automaticamente
npm run hooks:install
```

### GitHub Action reutilizável e Code Scanning

- **Composite Action**: [.github/actions/a11y-audit/action.yml](.github/actions/a11y-audit/action.yml) (aceita `target`, `mode`, `max-errors`, `min-score`, `baseline`, `baseline-only`, `include-aaa`, `locale`, `profile`, `upload-sarif`).
- **Workflow completo**: [.github/workflows/a11y-audit.yml](.github/workflows/a11y-audit.yml) com upload de SARIF para **GitHub Code Scanning** (`github/codeql-action/upload-sarif@v3`) e resumo automático no `$GITHUB_STEP_SUMMARY`.

### Uso programático (`dist/a11y-auditor.lib.mjs` e `dist/a11y-auditor.global.js`)

```ts
import {
  runAccessibilityAudit,
  auditPdfBuffer,
  evaluateAuditGate,
  formatMarkdownPrSummary,
  serializeReportToVpatMarkdown,
  createDomScreenReaderDriver,
  runScreenReaderJourney,
} from './dist/a11y-auditor.lib.mjs';

const report = runAccessibilityAudit(document, window, undefined, {
  includeAAA: true,
  profile: 'en-301-549',
});
const gate = evaluateAuditGate(report, { maxErrors: 0, minScore: 85 });
const vpatEn = serializeReportToVpatMarkdown(report, 'Portal', {
  locale: 'en',
  profile: 'en-301-549',
  includeAAA: true,
});
```

---

## Desenvolvimento, build e testes

Pré-requisito: Node.js 20+ (testado com Node 22). Dependências opcionais para execução em navegador real / leitores de tela nativos: `playwright` ou `puppeteer`, `axe-core`, `@guidepup/guidepup` ou `@guidepup/virtual-screen-reader`.

```powershell
npm install
npm run typecheck
npm test
npm run build
npm run format:check
```

## Estrutura do projeto

- `src/analyzers/`:
  - `color-parsers.ts`, `color-math.ts`, `color-suggestions.ts`, `background-image-sampler.ts`, `background-resolver.ts`, `contrast-analyzer.ts`, `link-distinction-rule.ts`, `non-text-contrast-rule.ts`: contraste 1.4.3 / 1.4.1 / 1.4.11.
  - `keyboard-analyzer.ts`, `focus-style-inspector.ts`, `interaction-rules.ts`, `motion-reflow-rules.ts`, `wcag22-interaction-rules.ts`: navegação por teclado, foco, alvos 2.5.8 e interação WCAG 2.2.
  - `screen-reader-analyzer.ts`, `screen-reader-rules.ts`, `aria-validation-rules.ts`, `aria-structure-rules.ts`, `decorative-and-redundancy-rules.ts`, `semantics-media-rules.ts`, `forms-status-rules.ts`, `content-media-quality-rules.ts`, `semantic-structure-rules.ts`, `document-media-rules.ts`, `linear-reading-analyzer.ts`: leitor de tela, ARIA, semântica, mídia temporal, documentos e formulários.
  - `wcag-aaa-rules.ts` e `pdf-accessibility-analyzer.ts`: regras seletivas AAA (`1.4.6`, `2.5.5`, `2.4.10`, `3.1.4`, `3.1.5`) e auditoria binária de PDF/UA.
  - `plain-language-lexicon.ts`, `gender-neutral-rules.ts`, `ambiguous-text-rules.ts`, `sensory-characteristics-rule.ts` e `plain-language-analyzer.ts`: Linguagem Simples (PT-BR), sem gênero, textos dúbios e características sensoriais (`1.3.3`).
  - `emag-mapping.ts`, `compliance-profiles.ts`, `audit-score.ts`, `rule-catalog.ts` (105 regras), `remediation-guide.ts`, `axe-bridge.ts`, `manual-checklist.ts` (13 itens), `audit-config.ts`, `ci-gate.ts`, `visual-regression.ts`, `visual-regression-png.ts`, `screen-reader-e2e.ts`, `core-audit-runner.ts`, `audit-runner.ts`.
- `src/i18n/`: dicionário multilíngue (`pt-BR`, `en`, `es`) em `report-i18n.ts`.
- `src/dom/`: travessia Shadow DOM/iframes e Nome/Função Acessível (`dom-traverser.ts`, `element-inspector.ts`, `accessible-name.ts`).
- `src/exporters/`: **HTML**, **CSV**, **JSON**, **SARIF 2.1.0**, **VPAT 2.5**, **PR Summary Markdown** (`pr-summary-exporter.ts`) e comparador (`report-comparison.ts`).
- `src/ui/`: painel acessível Shadow DOM, overlays com setas direcionais, simuladores de visão (`prefers-contrast`), **Lupa 2×** (`screen-magnifier.ts`), viewport, espaçamento de texto e teste dinâmico de foco.
- `extensions/chrome-devtools/`: extensão Chrome/Edge DevTools Manifest V3.
- `scripts/`: `build.ts`, `portal-template.ts`, `audit-cli.ts`, `url-crawler.ts`, `browser-audit-runner.ts`, `screen-reader-runner.ts` e `pre-commit-a11y.ts`.
- `.github/` e `.githooks/`: action reutilizável (`action.yml`), workflow CI com Code Scanning (`a11y-audit.yml`) e hook `pre-commit`.
- `tests/`: suíte automatizada em Vitest + jsdom (`38` arquivos, `141` testes).
