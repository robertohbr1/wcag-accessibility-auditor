# Changelog

Todas as evoluções relevantes deste projeto estão documentadas abaixo.

## [2.0.0] - 2026-12-10

### Adicionado

- **Novas regras WCAG 2.1 / 2.2 e interação** (`src/analyzers/wcag22-interaction-rules.ts`):
  - `3.3.8` Autenticação Acessível (`auth-paste-blocked-or-no-autocomplete`)
  - `3.3.7` Entrada Redundante (`redundant-entry-duplicate-field`)
  - `2.5.7` Movimentos de Arrastar (`dragging-without-alternative`)
  - `3.2.6` Ajuda Consistente (`consistent-help-missing-contact`)
  - `1.4.13` Conteúdo em Hover ou Foco (`hover-focus-content-not-dismissible`)
  - `2.5.1` Gestos de Ponteiro (`pointer-gesture-without-alternative`)
  - `2.5.2` Cancelamento de Ponteiro (`pointer-down-event-cancellation`)
  - `3.2.1` / `3.2.2` Mudança de Contexto inesperada (`unexpected-context-change-on-focus-or-input`)
  - `1.3.4` Orientação (`orientation-lock-detected`)
  - `3.3.3` Sugestão de Erro (`form-error-suggestion-missing`)
  - `3.3.4` Prevenção de Erros em ações críticas (`destructive-action-missing-confirmation`)
- **Estrutura semântica, imagens de texto e características sensoriais** (`src/analyzers/semantic-structure-rules.ts`, `src/analyzers/sensory-characteristics-rule.ts`):
  - `skip-link-broken-target` (2.4.1), `duplicate-accesskey` (2.1.1 / 2.4.1), `list-invalid-children` (1.3.1), `fake-list-detected` (1.3.1), `fake-heading-detected` (1.3.1), `layout-table-semantic-conflict` (1.3.1), `image-of-text-suspect` (1.4.5), `heading-or-label-not-descriptive` (2.4.6) e `sensory-characteristics-instruction` (1.3.3).
- **Simuladores, teste dinâmico de foco e overlays**:
  - Modos `forced-colors`, `dark-mode` e `high-contrast` e modo **Só Teclado** em `VisionSimulatorController`.
  - `ViewportSimulatorController` para simular **Zoom 200%**, **Zoom 400%** e **Viewport 320px** (1.4.10).
  - `runDynamicFocusTrapTest` para detecção dinâmica de armadilhas de `Tab` (2.1.2) e perda de foco.
  - Camada visual **Áreas Alvo** (`Alt+5`) exibindo caixas mínimas de `24×24px`.
- **eMAG 3.1, Pontuação, VPAT 2.5, Catálogo, axe-core, Crawler e CI**:
  - Mapeamento **eMAG 3.1** (`src/analyzers/emag-mapping.ts`) exibido no painel e nos exportadores (CSV, HTML, SARIF e VPAT).
  - Cálculo de **Pontuação (0–100, conceitos A–F)** e **Tendência histórica** (`src/analyzers/audit-score.ts`).
  - Exportador **VPAT 2.5 / ACR** em Markdown (`src/exporters/vpat-exporter.ts`).
  - Catálogo automático de **86 regras** (`src/analyzers/rule-catalog.ts`, `dist/rule-catalog.md` e `dist/rule-catalog.json`).
  - Adaptador opcional para cruzamento com `axe-core` sem dependências pesadas (`src/analyzers/axe-bridge.ts`).
  - Crawler BFS por URL (`scripts/url-crawler.ts`) e subcomandos CLI `crawl`, `trend`, `catalog`, `--out-vpat` e `--update-baseline` (`scripts/audit-cli.ts`).
  - Workflow de CI em `.github/workflows/a11y-audit.yml`.
- **Build Completo + Lite + Loader por URL**:
  - `src/index-lite.ts` e `src/analyzers/core-audit-runner.ts` gerando `dist/a11y-auditor.lite.js` (~154 KB) e `dist/bookmarklet-lite.txt` (~152 KB, ~50% menor que o completo).
  - Gerador de **Bookmarklet Loader por URL Interna** (~140 bytes) em `dist/index.html`.

### Alterado

- Checklist manual ampliado de 8 para **13 itens** (`2.4.5`, `3.2.3`, `3.2.4`, `3.2.6` e `3.3.7 / 3.3.8`).
- Cabeçalho do painel, portal HTML, CSV, HTML interativo e SARIF atualizados para v2.0.

## [1.10.0] - Versão anterior

- Regras WCAG 2.2/ARIA/refluxo, painel acessível no Shadow DOM, fluxo linear, SARIF 2.1.0, `.a11yrc.json` e módulo de Linguagem Simples, Sem Gênero e Clareza.

## [1.8.0] - Marco anterior

- Guias de remediação Antes/Depois, Shadow DOM e iframes de mesma origem, checklist manual persistente e CLI/CI.

## [1.4.0] - Versão inicial registrada

- Validador autocontido para WCAG Nível A + Contraste 1.4.3 com resolução de pilha visual e amostragem de imagens de fundo.
