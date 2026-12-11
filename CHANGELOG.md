# Changelog

Todas as evoluções relevantes deste projeto estão documentadas abaixo.

## [3.0.0] - 2026-12-11

### Adicionado

- **Nível AAA seletivo (opt-in)** (`src/analyzers/wcag-aaa-rules.ts`):
  - `contrast-enhanced-aaa` (`1.4.6`), `target-size-enhanced-aaa` (`2.5.5` — 44×44px), `section-headings-missing-aaa` (`2.4.10`), `abbreviation-expansion-missing-aaa` (`3.1.4`) e `reading-level-complex-aaa` (`3.1.5`).
- **Auditoria binária de PDF / PDF-UA e documentos** (`src/analyzers/pdf-accessibility-analyzer.ts`, `src/analyzers/document-media-rules.ts`):
  - Verificação de `/StructTreeRoot` + `/Marked true`, `/Lang`, `/Title` + `/DisplayDocTitle`, `pdfuaid:part`, `/Alt` em `/Figure`, detecção de PDF escaneado sem OCR, `/Outlines` e permissões `/Encrypt`, além do subcomando `audit:pdf`.
  - Links para PDF/Office sem indicação de formato (`linked-document-missing-format-notice`, eMAG 3.8).
- **Mídia temporal e formulários avançados** (`src/analyzers/document-media-rules.ts`, `src/analyzers/forms-status-rules.ts`):
  - Audiodescrição (`1.2.3 / 1.2.5`), validação de `<track>` (`src`, `srclang`, `label`), autoplay > 3s / embeds YouTube/Vimeo sem `mute=1`.
  - Sincronização visual/semântica de campos obrigatórios (`form-required-indicator-missing`), erro vinculado sem região viva (`form-error-not-announced-live`) e novos tokens `autocomplete` (`cc-number`, `cc-exp`, `cc-csc`, `organization`, `country-name`, `url`, `one-time-code`).
- **Navegador Real, Regressão Visual e Leitor de Tela E2E**:
  - `scripts/browser-audit-runner.ts` (`audit:browser`) com adaptadores para **Playwright** e **Puppeteer**, cruzamento com `axe-core` e captura dos 5 estados visuais.
  - `src/analyzers/visual-regression.ts` e `src/analyzers/visual-regression-png.ts` (`audit:visual-diff`): codec PNG nativo (`node:zlib`), diff pixel a pixel com geração de imagem diff e snapshots DOM de foco/refluxo.
  - `src/analyzers/screen-reader-e2e.ts` e `scripts/screen-reader-runner.ts` (`audit:sr`): driver DOM nativo e adaptador `createGuidepupAdapter` para `@guidepup/guidepup` (NVDA/VoiceOver) e `@guidepup/virtual-screen-reader`.
- **Orçamento de Acessibilidade no CI e Modo Baseline-Only** (`src/analyzers/ci-gate.ts`, `src/analyzers/audit-config.ts`):
  - Limites `minScore`, `minGrade`, `maxByCategory`, `maxByRule`, `maxByLevel` e `failOnlyOnNewIssues` (`--baseline-only`) suportados na CLI e em `.a11yrc.json`.
- **Internacionalização (PT-BR, EN, ES) e Perfis EN 301 549 / RGAA 4.1** (`src/i18n/report-i18n.ts`, `src/analyzers/compliance-profiles.ts`, `src/exporters/pr-summary-exporter.ts`):
  - Relatórios HTML, VPAT 2.5, CSV (`EN_301_549;RGAA`), SARIF 2.1.0, Catálogo (105 regras) e PR Summary Markdown multilíngues.
- **Simuladores extras, Lupa 2× e Setas Direcionais na Ordem de Foco** (`src/ui/screen-magnifier.ts`, `src/ui/vision-simulator.ts`, `src/ui/overlay-renderer.ts`):
  - Modos `prefers-contrast: more` e `prefers-contrast: less`, lente de **Lupa 2×/3×/4×** acompanhando mouse e `focusin`, e setas direcionais SVG com curvas vermelhas para saltos/recuos de `Tab`.
- **Extensão Chrome DevTools, GitHub Action, Code Scanning e Pre-commit Hook**:
  - Extensão Manifest V3 em `extensions/chrome-devtools/` sincronizada no build.
  - Action reutilizável em `.github/actions/a11y-audit/action.yml`, upload SARIF no `.github/workflows/a11y-audit.yml` e hook `.githooks/pre-commit` (`scripts/pre-commit-a11y.ts`).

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
  - Mapeamento **eMAG 3.1** (`src/analyzers/emag-mapping.ts`), pontuação `0–100`, VPAT 2.5, catálogo de 86 regras, adaptador `axe-core`, crawler BFS e workflow CI.
- **Build Completo + Lite + Loader por URL**.

## [1.10.0] - Versão anterior

- Regras WCAG 2.2/ARIA/refluxo, painel acessível no Shadow DOM, fluxo linear, SARIF 2.1.0, `.a11yrc.json` e módulo de Linguagem Simples, Sem Gênero e Clareza.

## [1.8.0] - Marco anterior

- Guias de remediação Antes/Depois, Shadow DOM e iframes de mesma origem, checklist manual persistente e CLI/CI.

## [1.4.0] - Versão inicial registrada

- Validador autocontido para WCAG Nível A + Contraste 1.4.3 com resolução de pilha visual e amostragem de imagens de fundo.
