# Changelog

Todas as evoluções relevantes deste projeto estão documentadas abaixo.

## [17.0.0] - 2026-12-31

### Adicionado

- **20 novas regras (`429` → `449` regras catalogadas)** com mapeamento EN 301 549 4.2, exemplos Antes/Depois (`src/analyzers/remediation/v17-examples.ts`) e catálogo (`src/analyzers/catalog/v17-rules.ts`):
  - **8 regras DOM/CSS/ARIA de acessibilidade, usabilidade e implementação** (`src/analyzers/implementation-quality-v17-rules.ts`): `a11y-dialog-missing-close-control`, `a11y-aria-current-multiple-in-nav`, `a11y-aria-describedby-excessive-length`, `a11y-tabindex-negative-on-interactive-visible`, `usability-time-element-missing-datetime`, `usability-input-number-for-identifier`, `usability-sticky-chrome-excessive-height` e `usability-fieldset-missing-legend`.
  - **3 novas regras de cabeçalhos HTTP** (`src/analyzers/security-headers-analyzer.ts`): `security-header-cookie-broad-domain`, `security-header-csp-missing-form-action` e `security-header-cors-allow-methods-or-headers-wildcard`.
  - **4 novas regras DOM de segurança frontend** (`src/analyzers/security-frontend-v17-rules.ts`): `security-inline-svg-script-or-event-handler`, `security-unbounded-post-text-input`, `security-unprompted-notification-or-insecure-sw` e `security-inline-credentials-in-data-attributes` (com mascaramento estrito).
  - **5 novas regras OWASP no linter estático (`audit:lint`)** (`src/analyzers/source-security-v17-linter.ts`): `src-hardcoded-jwt-or-session-secret`, `src-express-or-cors-unrestricted-middleware`, `src-cookie-insecure-flags-in-source`, `src-sql-query-concat-or-format` e `src-dangerously-set-html-or-vhtml-unsanitized`.
- **Novos modais e simplicidade de uso no Painel Flutuante**:
  - **Modal `🛡️ Raio-X Segurança`** (`src/ui/panel-security-xray-modal.ts`): resumo HTTPS, formulários sensíveis, scripts sem SRI, iframes sem sandbox, atributos `data-*` sensíveis, contagem de cookies JS, botão **Filtrar Segurança** e cópia do **Checklist OWASP** em Markdown.
  - **Modal `📖 Guia` (Guia Rápido dos Botões)** (`src/ui/panel-manual-guide-modal.ts`): lista pesquisável com nome, localização, o que faz, objetivo e apresentação do resultado.
- **Manual Completo da Interface (`docs/manual-interface.html`) e Regra Permanente (`AGENTS.md`)**:
  - Gerador determinístico em `src/docs/` + script `npm run docs:manual` (`scripts/generate-manual.ts`) integrado ao `npm run build`, cobrindo 100% dos controles do Painel e do DevTools + tabela de atalhos + modo de impressão/PDF (`@media print`).
  - Regras obrigatórias documentadas em `AGENTS.md`: **Hints em 100% dos botões** e **atualização obrigatória do manual** a cada novo recurso ou alteração.
  - Teste de guarda permanente em `tests/manual-interface-docs.test.ts`.

### Refatoração, Qualidade e Observabilidade

- Consolidados 6 helpers duplicados em `src/utils/shared-helpers.ts` (`roundMs`, `extractWcagCriterionCode`, `isLocalHostname`, `hasDirectReadableText`, `getAssociatedFormLabelText`, `buildSimpleIssueKey`), removidos 5 wrappers redundantes de 1 linha e removidos 6 `export` internos sem uso externo.
- Removidas 3 chaves órfãs de hint/manual (`toggle-expand-errors`, `toolbar-revalidate`, `toolbar-picker`), 2 callbacks mortos de `ToolbarCallbacks` (`onRevalidate`, `onTogglePicker`) e classes CSS mortas (`.expand-errors-btn`).
- Corrigido seletor de tema escuro do modo Gestor em `src/ui/styles.ts` (`.panel-dark` → `.auditor-panel.panel-theme-dark`).
- Consolidados `buildAuditSummary` (`src/analyzers/audit-score.ts`), `enrichIssueBaseMetadata` (`src/analyzers/issue-metadata-enricher.ts`) e `bindExclusiveAccordionToggle` (`src/ui/panel-issue-card.ts` reutilizado nos 4 modos de lista de problemas).
- Extraído `src/ui/panel-modal-host.ts` (`mountPanelModal`) eliminando boilerplate repetido de foco/fechamento/anúncio nos modais de `src/ui/panel-renderer.ts`.
- Adicionado modal **`📈 Histórico` (Histórico e Tendência da Rota)** (`src/ui/panel-route-history-modal.ts`) com gráfico SVG ampliado (`buildRouteHistoryChartSvg`), tabela cronológica, cópia Markdown e `clearRouteAuditHistory`, com hint e entrada no manual (`toolbar-route-history`).
- Adicionado suporte opcional `--pdf` em `scripts/generate-manual.ts` (`npm run docs:manual:pdf`).
- Adicionada suíte de calibração anti-falsos-positivos (`tests/fixtures/clean-accessible-portal.html`, `tests/fixtures/accessible-spa-form.html` e `tests/false-positive-calibration.test.ts`).
- Endurecido `.github/workflows/a11y-audit.yml` (`npm run format:check`, `npm run build` antes de `npm test` e upload de `docs/manual-interface.html`) e adicionado `dist/esm/` ao `.gitignore` para eliminar ruído de chunks com hash no Git.

### Corrigido

- Escapados `<td`/`<th` no atributo `data-hint` do botão `btn-table-xray` em `extensions/chrome-devtools/panel.html`.

## [16.0.0] - 2026-12-31

### Adicionado

- **21 novas regras (`408` → `429` regras catalogadas)** com mapeamento EN 301 549 4.2 (`src/analyzers/disability-impact/v16-impact.ts`), exemplos Antes/Depois (`src/analyzers/remediation/v16-examples.ts`), catálogo (`src/analyzers/catalog/v16-rules.ts`) e confiança (`src/analyzers/rule-confidence.ts`):
  - **8 regras DOM/CSS de acessibilidade, usabilidade e implementação** (`src/analyzers/implementation-quality-v16-rules.ts`): `a11y-captcha-missing-accessible-alternative`, `a11y-aria-live-assertive-abuse`, `a11y-accessible-name-polluted-by-badge`, `a11y-math-or-abbr-missing-description`, `usability-focus-ring-clipped-by-overflow`, `usability-skeleton-or-spinner-not-announced`, `usability-duplicate-select-options-or-broken-datalist` e `usability-debug-artifacts-in-production`.
  - **3 novas regras de cabeçalhos HTTP** (`src/analyzers/security-headers-analyzer.ts`): `security-header-csp-missing-upgrade-insecure-requests`, `security-header-cors-null-origin` e `security-header-deprecated-xss-protection-or-hpkp`.
  - **5 novas regras de segurança frontend/supply chain** (`src/analyzers/security-frontend-v16-rules.ts`): `security-unpinned-cdn-latest-version`, `security-jsonp-callback-injection-risk`, `security-exposed-html-comments-internals`, `security-webrtc-or-geolocation-auto-invoke` e `security-external-module-script-without-crossorigin`.
  - **5 novas regras OWASP Top 10 no linter estático (`audit:lint`)** (`src/analyzers/source-security-v16-linter.ts`): `src-nosql-operator-injection`, `src-xxe-xml-parser-unsafe`, `src-ssti-template-injection`, `src-insecure-deserialization-or-vm-run` e `src-weak-crypto-hash-or-cipher`.
- **Ferramentas práticas e exportação executiva**:
  - **Teste Ativo de Hover Persistente & `Escape` (`💬 Hover 1.4.13`)** (`src/analyzers/hover-content-tester.ts`, `buildHoverContentBanner`).
  - **Gerador de Receita de Cabeçalhos HTTP (`🔧 Receita Headers`)** para Nginx, Apache, Express e Next.js (`src/exporters/security-headers-recipe.ts`, `src/ui/panel-headers-recipe-modal.ts`).
  - **Termo de Homologação / Aceite (`📋 Termo de Homologação (MD)`)** (`src/exporters/signoff-report-exporter.ts`).
- **Simplicidade de uso (Painel, DevTools `16.0.0` e Portal `dist/index.html`)**:
  - **Pílula clicável de Auto-Diff persistido** na barra de status (`🆕 N novo(s) · ✅ M corrigido(s)`), **barra de progresso por frente** (`♿ WCAG`, `✨ UX`, `🛡️ Seg`) e chip **`Mostrando X de Y · ✕ Limpar filtros`**.
  - **Busca por sintomas leigos** no Explorador de Regras do Portal (`429 regras`).

## [15.0.0] - 2026-12-31

### Adicionado

- **20 novas regras (`388` → `408` regras catalogadas)** com mapeamento EN 301 549 4.2 (`src/analyzers/disability-impact/v15-impact.ts`), exemplos Antes/Depois (`src/analyzers/remediation/v15-examples.ts`), catálogo (`src/analyzers/catalog/v15-rules.ts`) e confiança (`src/analyzers/rule-confidence.ts`):
  - **7 regras DOM/CSS de acessibilidade, Top Layer e implementação** (`src/analyzers/implementation-quality-v15-rules.ts`): `a11y-popover-or-dialog-top-layer-misuse`, `a11y-responsive-table-role-lost`, `usability-nested-form-or-button-missing-type`, `usability-viewport-unit-font-lock`, `usability-placeholder-indistinguishable-from-value`, `usability-broken-internal-anchor-link` e `a11y-aria-owns-invalid-or-circular`.
  - **3 novas regras de cabeçalhos HTTP** (`src/analyzers/security-headers-analyzer.ts`): `security-header-csp-script-bypass-allowlist`, `security-header-debug-or-internal-disclosure` e `security-header-clear-site-data-or-vary-origin`.
  - **5 novas regras de segurança frontend e vulnerabilidades DOM/Runtime** (`src/analyzers/security-frontend-v15-rules.ts`): `security-vulnerable-js-library-version`, `security-oauth-token-in-url-hash`, `security-insecure-meta-refresh-redirect`, `security-weak-js-frame-busting` e `security-sensitive-field-autocomplete-misconfig`.
  - **5 novas regras críticas no linter estático (`audit:lint`)** (`src/analyzers/source-security-v15-linter.ts`): `src-ssrf-dynamic-fetch-url`, `src-path-traversal-fs-join`, `src-command-injection-exec`, `src-jwt-decode-without-verify` e `src-insecure-tls-reject-unauthorized`.
- **Ferramentas práticas de acessibilidade e privacidade (LGPD)**:
  - **Teste Ativo de Retorno de Foco (`🔄 Retorno Foco`)** em `src/analyzers/return-focus-auditor.ts` e `buildReturnFocusBanner` em `src/ui/panel-banners.ts`.
  - **Mapa de Terceiros & Privacidade (LGPD) (`🌐 Terceiros & LGPD`)** em `src/analyzers/third-party-privacy-analyzer.ts` e `src/ui/panel-privacy-modal.ts` (coleta passiva de domínios externos, falta de SRI, possíveis pixels `≤2×2px` e somente nomes de cookies JS).
- **Simplicidade de uso (Painel Flutuante, DevTools `15.0.0` e Portal `dist/index.html`)**:
  - **Mini-indicadores no título fechado do Accordion** (`🔴`/`🟡`, `⚡`, `✓`) e **navegação `J`/`K` / `↑`/`↓`** entre cards recolhidos.
  - **3 Semáforos clicáveis (`WCAG` · `UX` · `SEC`)** na barra de status, **pílula `👁️ Na tela (N)`** e **Baseline 1-clique (`📸 Baseline`)** na barra rápida.
  - **Prompt consolidado por componente (`🤖 Prompt IA (grupo)`)** (`formatComponentGroupAsAiFixPrompt` em `src/exporters/quick-share-exporter.ts`).

## [14.0.0] - 2026-12-30

### Adicionado

- **Cards compactos em Accordion Exclusivo** (Painel Flutuante + Extensão Chrome DevTools): por padrão mostram apenas o título clicável; clicar destaca o elemento no HTML, expande aquele card e fecha automaticamente todos os outros (visões Detalhada, Por regra, Plano de Ação e DevTools).
- **19 novas regras (`369` → `388` regras catalogadas)** com mapeamento EN 301 549 4.2 (`src/analyzers/disability-impact/v14-impact.ts`), exemplos Antes/Depois (`src/analyzers/remediation/v14-examples.ts`), catálogo (`src/analyzers/catalog/v14-rules.ts`) e confiança (`src/analyzers/rule-confidence.ts`):
  - **8 regras DOM/CSS de usabilidade, acabamento e ARIA** (`src/analyzers/implementation-quality-v14-rules.ts`): `usability-tabindex-zero-on-non-interactive`, `usability-textarea-resize-disabled`, `usability-bloated-base64-inline-image`, `usability-insecure-http-link-on-https-page`, `usability-broken-svg-use-reference`, `usability-missing-mobile-inputmode-or-autocapitalize`, `usability-form-double-submit-risk` e `a11y-progress-or-meter-missing-label`.
  - **3 novas regras de cabeçalhos HTTP** (`src/analyzers/security-headers-analyzer.ts`): `security-header-csp-report-only-without-enforced`, `security-header-cookie-samesite-none-or-excessive-age` e `security-header-cross-domain-policy-missing`.
  - **4 novas regras de segurança frontend e privacidade DOM** (`src/analyzers/security-frontend-v14-rules.ts`): `security-cross-origin-form-exfiltration`, `security-deprecated-document-domain-or-window-name`, `security-preload-script-missing-crossorigin-or-sri` e `security-possible-browser-fingerprinting-script`.
  - **4 novas regras no linter estático (`audit:lint`)** (`src/analyzers/source-security-v14-linter.ts`): `src-document-domain-or-window-name-sink`, `src-fetch-credentials-include-dynamic-url`, `src-template-sql-or-xpath-injection` e `src-clipboard-read-without-user-gesture`.
- **Validação prática de acessibilidade**:
  - **Trilha Visual de Foco ao Vivo (últimos 5 focos)** em `src/ui/focus-live-tracker.ts` e `src/ui/overlay-renderer.ts` (`renderFocusTrail`).
  - **Sobreposição Visual DOM × Ordem Visual (WCAG 1.3.2)** (`renderVisualOrderMismatches`).
  - **Pior contraste em gradientes multi-stop + sugestão de _scrim_** (`extractAllGradientStopColors` e `evaluateWorstGradientContrast` em `src/analyzers/color-math.ts`).
- **Simplicidade de uso (Portal, Estrutura e Resumo PR)**:
  - **Explorador de Regras clicável com Antes/Depois**, impacto humano e eMAG + **Sandbox lado a lado (`.sandbox-split`) com auto-save em `localStorage` e `#sandbox-restore-btn`** em `scripts/portal-template.ts` e `scripts/build.ts`.
  - **Destaque bidirecional ao passar o mouse/focar na aba Estrutura** (`src/ui/panel-structure-renderer.ts`, `src/ui/panel-list-renderer.ts`).
  - **Botão `📋 Resumo PR`** (`formatLiveFixesAsPrSummary` em `src/ui/live-fix-export.ts` e `src/ui/panel-banners.ts`).

## [13.0.0] - 2026-12-29

### Adicionado

- **20 novas regras (`349` → `369` regras catalogadas)** com mapeamento EN 301 549 4.2 (`src/analyzers/disability-impact/v13-impact.ts`), exemplos Antes/Depois (`src/analyzers/remediation/v13-examples.ts`), catálogo (`src/analyzers/catalog/v13-rules.ts`) e confiança (`src/analyzers/rule-confidence.ts`):
  - **8 regras DOM/CSS de usabilidade, acabamento e ARIA** (`src/analyzers/implementation-quality-v13-rules.ts`): `usability-details-missing-summary`, `usability-touch-action-blocks-scroll-or-zoom`, `usability-missing-color-scheme-for-dark-theme`, `usability-smooth-scroll-ignores-reduced-motion`, `usability-extreme-z-index-layering`, `usability-missing-charset-or-duplicate-viewport`, `usability-oversized-inline-svg-bloat` e `a11y-aria-roledescription-or-keyshortcuts-misuse`.
  - **3 novas regras de cabeçalhos HTTP** (`src/analyzers/security-headers-analyzer.ts`): `security-header-cookie-missing-host-prefix`, `security-header-csp-missing-hardening-directives` e `security-header-permissions-policy-wildcard`.
  - **5 novas regras de segurança frontend e privacidade DOM** (`src/analyzers/security-frontend-v13-rules.ts`): `security-iframe-excessive-allow-permissions`, `security-mixed-passive-content`, `security-unsafe-file-upload-accept`, `security-otp-input-missing-safeguards` e `security-dangerous-data-or-blob-url`.
  - **4 novas regras no linter estático (`audit:lint`)** (`src/analyzers/source-security-v13-linter.ts`): `src-postmessage-missing-origin-check`, `src-dynamic-script-or-iframe-injection`, `src-insecure-random-for-security-token` e `src-storage-or-cookie-sensitive-write`.
- **Validação prática de acessibilidade**:
  - **Reflow Before/After** em `src/ui/viewport-simulator.ts` (`vanishedControlsCount`, `overlapCount`, `reflowSummary`).
  - **Contraste em `:hover`, `:active` e `::selection`** em `src/analyzers/focus-state-contrast-scanner.ts`.
  - **Checklist passo a passo de teclado APG** (`buildApgStepChecklist` em `src/analyzers/aria-apg-keyboard-auditor.ts`) integrado ao `buildDynamicStateBanner`.
  - **Simulador de sumário `H1–H6`** (`evaluateSimulatedHeadingOutline` e seletores inline na aba Estrutura em `src/ui/panel-structure-renderer.ts`).
- **Simplicidade de uso (Painel, Portal e DevTools `13.0.0`)**:
  - **Persona `Gestor` com visão de negócio** (oculta seletores/snippets técnicos e destaca **Impacto para o cidadão** + **Enquadramento legal** em todas as visões), **botão `📋 Evidência`** (`formatIssueEvidenceCardMarkdown`), **filtro `⚡ Só 1-clique`** (`onlyAutoFixable`) e **barra de progresso da sessão**.
  - **Portal `dist/index.html`** (`scripts/portal-template.ts`): filtro por categoria e botão `📋 Copiar Diff (MD)` no comparador de 2 JSONs + **Conversor de Relatório JSON** 100% client-side (`#portal-convert-section`).
  - **Extensão Chrome DevTools** (`extensions/chrome-devtools/` `13.0.0`): visão de negócio integrada à persona `Gestor` (`#opt-persona`), `#btn-only-autofix` e botão `📋 Evidência` nos cards.

## [12.0.0] - 2026-12-29

### Adicionado

- **22 novas regras (`327` → `349` regras catalogadas)** com mapeamento EN 301 549 4.2 (`src/analyzers/disability-impact/v12-impact.ts`), exemplos Antes/Depois (`src/analyzers/remediation/v12-examples.ts`), catálogo (`src/analyzers/catalog/v12-rules.ts`) e confiança (`src/analyzers/rule-confidence.ts`):
  - **8 regras DOM/CSS de usabilidade, performance percebida e carga cognitiva** (`src/analyzers/implementation-quality-v12-rules.ts`): `usability-undefined-css-custom-property`, `usability-font-display-missing-foit`, `usability-lazy-image-above-the-fold`, `usability-excessive-dom-size-or-depth`, `usability-nested-scroll-container-trap`, `usability-ambiguous-date-or-currency-format`, `usability-long-form-without-draft-or-leave-guard` e `usability-wall-of-text-cognitive`.
  - **4 novas validações de cabeçalhos HTTP** (`src/analyzers/security-headers-analyzer.ts`, com `context.hasSensitiveForm` em `scripts/browser-audit-runner.ts` e `scripts/url-crawler.ts`): `security-header-cors-wildcard-credentials`, `security-header-sensitive-cache-control`, `security-header-coop-corp-missing` e `security-exposed-sourcemap`.
  - **5 novas regras de segurança frontend e privacidade DOM/URL** (`src/analyzers/security-frontend-v12-rules.ts`, sempre mascarando CPF/e-mail/telefone via `src/utils/secret-masking.ts`): `security-open-redirect-url-param`, `security-pii-in-url-or-title`, `security-third-party-script-on-sensitive-page`, `security-insecure-websocket-ws` e `security-dom-clobbering-or-unsafe-base`, além de detecção de `//# sourceMappingURL=` em scripts inline.
  - **5 novas regras no linter estático (`audit:lint`)** (`src/analyzers/source-security-v12-linter.ts`): `src-prototype-pollution-sink`, `src-open-redirect-location`, `src-unsafe-url-protocol`, `src-unsafe-regex-redos` e `src-insecure-websocket`.
- **Validação prática de acessibilidade**:
  - **Simulador de Atalhos Reais de Leitor de Tela (`H`, `L`, `B`, `D`, `F`, `T`, `G` + `Shift`)** em `src/ui/narrator-controller.ts` (`collectQuickNavTargets`, `jumpByShortcutKey`, chips com contadores no HUD).
  - **Mapa Visual de Alvos de Toque 3-Níveis + Linhas de Espaçamento (WCAG 2.5.8 / 2.5.5)** em `src/ui/overlay-renderer.ts` (`.target-area-small`, `.target-area-aa`, `.target-area-ok`, `.target-spacing-label`).
  - **Detector de Perda de Foco em SPAs e Salto Brusco de Scroll** em `src/ui/focus-live-tracker.ts` (`focusLostByDomRemoval`, `isScrollJump`, `scrollJumpPx`).
- **Simplicidade de uso na interface (Painel, Portal e DevTools)**:
  - **Raio-X Consolidado de 1 Elemento** (`src/analyzers/element-xray-inspector.ts`) exibido dentro de `buildInspectorBanner`.
  - **Checkup Executivo 1-Clique** (`src/ui/executive-checkup-runner.ts`, `buildExecutiveCheckupBanner`, botão `🚀 Checkup 1-Clique` em `Testes Ativos`).
  - **Portal `dist/index.html`** (`scripts/portal-template.ts`): navegação por abas acessível (`role="tablist"`), **Comparador Visual de 2 Relatórios JSON** (`#portal-compare-section`), **link compartilhável do Sandbox** (`#sandbox-share-btn` / `#sandbox=...`) e novos exemplos v12 na seção 8 da demo.
  - **Extensão Chrome DevTools** (`extensions/chrome-devtools/` `12.0.0`): `🚀 Checkup 1-Clique`, `📊 Raio-X Tabelas`, `🎯 Contraste Foco`, agrupamento `🧩 Por componente` e triagem `✓ Revisado` + `Ocultar revisados (N)`.

## [11.1.0] - 2026-12-29

### Adicionado

- **Banners visuais dedicados no painel** (`src/ui/panel-banners.ts`, `src/ui/panel-chrome.ts`, `src/ui/panel-renderer.ts`):
  - `buildActiveModalBanner` exibindo os 5 checks (`✓`/`✗`) de `🪟 Modal Aberto`.
  - `buildFocusContrastBanner` listando indicadores de foco e `aria-current="page"` abaixo do mínimo.
  - `buildReducedMotionBanner` acionado automaticamente ao ligar `Reduzir Mov.` (`src/index.ts`).
- **Agrupamento por Padrão de Componente (`🧩 Por componente`)** (`src/ui/panel-issue-card.ts`, `src/ui/panel-filter-bar.ts`, `src/ui/panel-list-renderer.ts`): destaca quantas ocorrências podem ser corrigidas com 1 ajuste no componente compartilhado, com `⚡ Corrigir todas (K×)` e chips de seletores.
- **Status `✓ Revisado` + filtro `Ocultar revisados (N)`** nos cards e em `Filtros avançados`, persistido localmente separado de falsos positivos (`.a11yrc.json`).
- **Faixa `⭐ Mais usadas` na toolbar** (`src/ui/panel-toolbar-builder.ts`) promovendo automaticamente até 4 ferramentas mais usadas pelo usuário.
- **Dark Mode real na `🧪 Matriz Rápida`** (`src/index.ts`) e **escopo automático real no Sandbox do Portal** (`window.__wcagInitialScopeElement` / `setScopeElement` em `src/index.ts` e `scripts/portal-template.ts`).
- **Auditoria automática de cabeçalhos HTTP de segurança no crawler** (`scripts/url-crawler.ts`), sem penalizar a nota WCAG das páginas.
- **Estilos claro/escuro** em `src/ui/styles.ts` para todos os novos banners, badges, chips, cards agrupados por componente, Galeria de Formulários e Raio-X de Tabelas.

## [11.0.0] - 2026-12-29

### Adicionado

- **40 novas regras (`327` regras catalogadas)** com mapeamento EN 301 549 4.2, exemplos Antes/Depois e confiança:
  - **11 regras de segurança frontend DOM/HTML/Runtime** (`src/analyzers/security-frontend-rules.ts`) com mascaramento obrigatório (`src/utils/secret-masking.ts`): `security-insecure-form-action`, `security-password-in-get-form`, `security-third-party-script-missing-sri`, `security-iframe-missing-sandbox`, `security-inline-event-handler-csp`, `security-sensitive-data-in-dom-or-url`, `security-sensitive-data-in-web-storage`, `security-weak-meta-csp-or-referrer`, `security-form-missing-csrf-hint`, `security-mixed-active-content` e `security-unsafe-referrer-or-opener-link`.
  - **7 validações de cabeçalhos HTTP de segurança** (`src/analyzers/security-headers-analyzer.ts`), integradas ao Playwright/Puppeteer e à extensão Chrome DevTools: `security-header-csp-missing-or-weak`, `security-header-hsts-missing-or-weak`, `security-header-clickjacking-missing`, `security-header-nosniff-missing`, `security-header-referrer-or-permissions-missing`, `security-header-cookie-flags-missing` e `security-header-server-tech-disclosure`.
  - **9 regras DOM/CSS de usabilidade e implementação** (`src/analyzers/implementation-quality-v11-rules.ts`): `usability-paste-blocked-on-input`, `usability-broken-sticky-by-ancestor-overflow`, `usability-checkbox-radio-label-not-clickable`, `usability-duplicate-accesskey`, `usability-image-missing-dimensions-cls`, `usability-100vh-mobile-clipping`, `usability-file-input-missing-constraints`, `usability-dev-url-leaked-in-assets` e `usability-spa-nav-blocks-new-tab`.
  - **2 regras runtime**: `usability-stuck-loading-indicator` (`src/ui/runtime-health-monitor.ts`) e `usability-ephemeral-alert-too-fast` (`src/ui/live-region-inspector.ts`).
  - **11 regras estáticas no linter (`audit:lint`)** (`src/analyzers/source-security-and-v11-linter.ts`): 7 de segurança (`src-dangerous-html-injection`, `src-eval-or-dynamic-code`, `src-postmessage-wildcard-origin`, `src-hardcoded-secret-or-token`, `src-iframe-unsafe-sandbox`, `src-third-party-script-no-sri`, `src-password-get-form`) + 4 de usabilidade (`src-paste-blocked`, `src-hover-only-css`, `src-user-select-none`, `src-duplicate-accesskey`).
- **Categoria `'security'` e nota separada `securityScore` (0–100, A–F)** sem penalizar a conformidade WCAG nem quebrar CI Gates existentes; suporte em `.a11yrc.json` e CLI (`includeSecurity`, `minSecurityScore`, `maxSecurityIssues`, `--min-security-score`, `--max-security-issues`).
- **6 novos auto-fixes 1-clique** (`src/ui/live-fix-draft-builder.ts`) para senha em GET, iframe sem sandbox, referrer/opener inseguro, `onpaste` bloqueado, checkbox/radio sem label clicável e imagem sem dimensões CLS.
- **Ferramentas práticas de validação**: **`🪟 Modal Aberto`** (`src/analyzers/active-modal-auditor.ts`), **`📝 Galeria de Formulários`** (`src/analyzers/form-gallery-analyzer.ts`, `src/ui/panel-form-gallery.ts`), **`📊 Raio-X de Tabelas`** (`src/analyzers/table-xray-analyzer.ts`, `src/ui/panel-table-xray.ts`), **`🎯 Contraste de Foco`** (`src/analyzers/focus-state-contrast-scanner.ts`), **`🌙 Dark Mode do Site`** na `🧪 Matriz Rápida` (5 modos), verificação de **`prefers-reduced-motion`** (`src/ui/reduced-motion-verifier.ts`) e **`📱 Teclado Mobile (360×380)`** (`src/ui/viewport-simulator.ts`).
- **Simplificação de UI, Portal e DevTools**: subgrupos `Testes Ativos`/`Visão & Layout`/`Assistivas & Jornada` com filtro instantâneo, sugestão automática de pacote (`detectDominantPageType`), pacote `🛡️ Segurança Frontend`, busca com `<datalist>` + `categoria:` + sinônimos leigos, `groupIssuesByComponent`, rastreio `Revisado`/frequência de ferramentas (`PanelSessionStore`), **Explorador Pesquisável de Regras**, **Gerador CLI parametrizável** e **Sandbox com resumo inline e preset `Segurança`** no `dist/index.html`, além de paridade na extensão Chrome DevTools (`manifest.json` 11.0.0, `panel.html`, captura de headers HTTP em `panel.js`).

## [10.0.0] - 2026-12-28

### Adicionado

- **10 novas regras (`287` regras catalogadas)** com mapeamento EN 301 549 4.2, exemplos Antes/Depois e confiança:
  - **9 regras DOM/CSS (`src/analyzers/implementation-quality-v10-rules.ts`)**: `usability-ambiguous-repeated-button-names`, `css-hover-only-reveal-no-focus`, `usability-placeholder-lorem-ipsum-content`, `usability-generic-document-title`, `usability-restrictive-maxlength`, `usability-text-selection-or-copy-blocked`, `usability-scroll-jacking`, `usability-oversized-image-asset` e `usability-empty-table-without-message`.
  - **1 regra de idioma real vs `<html lang>` (`src/analyzers/content-language-mismatch-rule.ts`)**: `html-lang-content-mismatch`.
  - **4 novos auto-fixes 1-clique** (`src/ui/live-fix-draft-builder.ts`).
- **Teste de Formatos Tolerantes (`🧪 Formatos`)** (`src/analyzers/tolerant-format-tester.ts`) validando telefone, CPF, CNPJ, CEP e e-mail com pontuação, espaços e maiúsculas sem envio real.
- **Detector de Timers de Sessão em tempo de execução** (`src/ui/session-timer-detector.ts`) interceptando `setTimeout`/`setInterval` >= 60s com logout/redirecionamento sem aviso/extensão (WCAG 2.2.1).
- **Pacotes por Tipo de Página** (`src/ui/page-type-presets.ts`): `Formulário / Login`, `Listagem / DataGrid`, `Artigo / Notícia` e `Home / Portal`.
- **"Como reproduzir (30s)"** em cada card (`src/analyzers/reproduction-steps-builder.ts`, `src/ui/panel-issue-card.ts`).
- **Mapa Anotado da Página Inteira (PNG/SVG)** com marcadores numerados 1:1 (`src/ui/annotated-page-screenshot.ts`).
- **Calibração de Falsos Positivos** agrupando supressões e exportando `.a11yrc.json` (`src/analyzers/suppression-calibrator.ts`, `src/ui/panel-suppression-calibrator.ts`).
- **Tour de Primeiro Uso (5 passos)** da interface (`src/ui/panel-onboarding-tour.ts`).
- Paridade na extensão Chrome DevTools (`🧪 Formatos`, `v10.0`, `287 regras`) e portal `dist/index.html`.

### Refatorado

- Removido código morto (`collectOutlineSuppressionSelectors`) e encapsulados helpers/exports internos (`createOverlayToggle`, `countPortugueseSyllables` e renderizadores de abas em `panel-list-renderer.ts`).
- Consolidada lógica duplicada em 4 módulos compartilhados (`src/analyzers/route-storage.ts`, `src/utils/text-format.ts`, `src/analyzers/implementation-quality-shared.ts` e `src/dom/text-clipping.ts`), reduzindo 416 linhas nos 30 arquivos existentes em `src/` e ~4 KB no bundle principal (~14 KB no portal).
- Eliminadas duplicações pontuais entre módulos irmãos (`isInsideAuditorHost`, `parseFontWeightNumber`, `stripFocusPseudos`, `formatOpeningHtmlTag`, `ensureControlId` e `isSafeHttpsUrl`), preservando integralmente a API pública e todos os 333 testes.

## [9.9.0] - 2026-12-27

### Adicionado

- **16 novas regras (`277` regras catalogadas)** com mapeamento EN 301 549 4.2, exemplos Antes/Depois e confiança:
  - **9 regras DOM/CSS (`src/analyzers/implementation-quality-v99-rules.ts`)**: `usability-clickable-table-row-no-keyboard`, `usability-reset-button-near-submit`, `usability-negative-tabindex-on-visible-cta`, `usability-empty-or-self-reload-link`, `usability-readonly-styled-as-editable`, `usability-select-single-or-huge-unsearchable`, `usability-form-missing-submit-control`, `usability-modal-behind-fixed-header` e `usability-sticky-footer-obscures-controls`.
  - **1 regra global WCAG 1.4.1 em controles de UI (`src/analyzers/ui-color-distinction-rule.ts`)**: `ui-state-color-only-distinction`.
  - **6 regras estáticas no linter (`src/analyzers/source-a11y-linter-rules.ts`)**: `src-autocomplete-off`, `src-number-input-identifier`, `src-malformed-href`, `src-invalid-input-constraints`, `src-unsafe-target-blank` e `src-fixed-width-embed`.
  - **4 novos auto-fixes 1-clique** (`src/ui/live-fix-draft-builder.ts`).
- **Galeria Visual de Mídias & Alt Texts** (`src/ui/panel-media-gallery.ts`) com edição inline de `alt`/`aria-label` e marcação decorativa em 1 clique.
- **Matriz Visual da Paleta de Cores (WCAG + APCA)** (`src/analyzers/page-palette-matrix.ts`, `src/ui/panel-palette-matrix.ts`).
- **Pílula Flutuante Minimizada** (`buildMinimizedPillBar` em `src/ui/panel-chrome.ts`) com semáforo de prontidão, nota e ações rápidas.
- **Atalhos de teclado no Modo Foco** (`J/K` navegar, `H` destacar, `F` corrigir, `X` falso positivo, `C` copiar prompt IA).
- **Exportar / Importar Preset da Equipe** em JSON único (`src/ui/team-config-preset.ts`).
- **Verificador Real de Skip-Link** (`src/analyzers/skip-link-verifier.ts`), **Simulador +35% Texto / RTL** (`src/ui/text-expansion-rtl-simulator.ts`) e **Laboratório interativo de `aria-live`** (`src/ui/live-region-inspector.ts`).
- Paridade na extensão Chrome DevTools (`⏭ Skip-Link`, `🎨 Paleta`, `v9.9`, `277 regras`) e portal `dist/index.html`.

## [9.8.0] - 2026-12-27

### Adicionado

- **9 novas regras de usabilidade e erros reais de implementação (`261` regras catalogadas)** (`src/analyzers/implementation-quality-v98-rules.ts`) com mapeamento EN 301 549 4.2, exemplos Antes/Depois e confiança: `usability-serialization-glitch-value`, `usability-invalid-input-constraints`, `usability-invisible-click-blocker-overlay`, `usability-hidden-internal-anchor-target`, `usability-crowded-interactive-targets`, `usability-autocomplete-off-blocks-autofill`, `usability-fixed-width-unresponsive-embed`, `usability-download-link-missing-hint` e `usability-duplicate-interactive-id`.
- **5 novos auto-fixes 1-clique** (`src/ui/live-fix-draft-builder.ts`) para `autocomplete="off"`, largura fixa em embeds/tabelas, overlay invisível bloqueando cliques, alvos colados e IDs duplicados.
- **Trilha "Auditoria Completa em 4 Passos"** (`src/ui/panel-guided-workflow.ts`) acessível em `⚡ Pacotes ▾`, com progresso automático (`Automático`, `Teclado`, `Refluxo & Zoom`, `Formulários & Estados`).
- **Mapa clicável de problemas por região** (`src/ui/panel-region-heatmap.ts`) integrado à faixa `Por onde começar`.
- **Histórico automático da rota com Delta e sparkline SVG** (`src/analyzers/route-audit-history.ts`, `src/ui/panel-session-store.ts`, `src/ui/panel-chrome.ts`).
- **Compartilhamento rápido e Prompt para IA** (`src/exporters/quick-share-exporter.ts`): `📤 Copiar resumo curto` (Teams/Slack/WhatsApp/SEI) e `🤖 Prompt IA` nos cards.
- **Tema Escuro automático / alternável (`Auto / Claro / Escuro`)** no painel, extensão Chrome DevTools e portal `dist/index.html`.
- **Simulador `🧱 Sem CSS`** (`src/ui/no-css-simulator.ts`), **`🧪 Matriz Rápida`** em 1 clique (`src/ui/quick-matrix-runner.ts`), **Verificador `@media print`** (`src/analyzers/print-media-auditor.ts`), **Origem detalhada do Nome Acessível (AccName 1.2)** (`src/dom/accessible-name.ts`) e detecção de **teclas de navegação bloqueadas** no `KeyboardSmokeTesterController`.

## [9.7.0] - 2026-12-25

### Adicionado

- **10 novas regras de usabilidade e erros reais de implementação (`252` regras catalogadas)** com mapeamento EN 301 549 4.2, exemplos Antes/Depois e confiança:
  - **9 regras DOM/CSS (`src/analyzers/implementation-quality-v97-rules.ts`)**: `usability-unrendered-template-or-i18n-key`, `usability-hidden-required-blocks-submit`, `usability-orphan-submit-or-broken-form-attr`, `usability-body-scroll-locked-no-modal`, `usability-number-input-for-identifier`, `usability-malformed-link-href`, `usability-placeholder-as-only-label`, `usability-unbreakable-text-overflow` e `usability-clipped-scrollable-container`.
  - **1 regra de runtime (`src/analyzers/broken-asset-analyzer.ts`)**: `usability-broken-css-or-font-asset` cruzando falhas HTTP `4xx/5xx` contra `background-image`, `<link rel="stylesheet">` e fontes web (no painel, Playwright e extensão Chrome DevTools).
- **7 novos auto-fixes 1-clique e 3 novos campos rápidos** (`src/ui/live-fix-draft-builder.ts`, `src/ui/live-quick-fields.ts`) com sugestões dinâmicas de `<form id>` reais da página.
- **Testador Interativo de Validação de Formulário (`src/analyzers/form-validation-tester.ts`)**: botão **`🧪 Testar Form`** que intercepta o `submit` sem enviar dados reais, testa envio vazio e formato inválido, verifica foco, `aria-invalid` e anúncio/vínculo de erro e restaura todos os valores.
- **Inspetor de Estados Interativos (`src/ui/element-state-inspector.ts`)**: compara contraste WCAG/APCA e indicador de foco em **`Repouso × :hover × :focus-visible`** dentro do banner do inspetor, além de **`📋 Prévia fala (5)`** em texto silencioso.
- **Camada visual de Zonas Mortas de Teclado** (`.kb-dead-zone-box` / `⌨ Sem Tab`) no overlay `Ordem Tab` (`src/ui/overlay-renderer.ts`).
- **Auto-fix de Scrim/Gradiente escuro** no sintonizador de contraste (`src/ui/live-contrast-tuner.ts`, `src/ui/panel-card-quick-tools.ts`) para texto sobre `background-image`.
- **Assinatura resiliente para SPAs (`src/analyzers/issue-fingerprint.ts`)**: fallback por `data-testid`/`id`/semântica em `local-suppressions.ts` e `compareAuditReports`.
- **Semáforo de Prontidão (`src/ui/panel-readiness.ts`)**: badge `🔴 Bloqueada` / `🟡 Com ressalvas` / `🟢 Pronta` no painel, relatório HTML e extensão Chrome DevTools.
- **Escopo rápido por região (`src/ui/panel-region-scope.ts`)**: dropdown `📍 Página inteira` na `QuickActionBar` para auditar landmarks, modais e formulários em 1 clique.
- **Modo Triagem em Foco (`1 card por vez`)** no stepper (`src/ui/panel-issue-stepper.ts`, `src/ui/panel-list-renderer.ts`, extensão DevTools).
- **Histórico `Ctrl+Z` / `Ctrl+Y` e Diff colorido inline** nas correções ao vivo (`src/ui/live-html-preview.ts`, `src/ui/panel-card-interactive-tools.ts`, `src/ui/panel-banners.ts`).
- **Densidade reduzida no modo `Simples`**: chips de operadores sob demanda (`Operadores ▾` / foco na busca) e botão `Mais (4) ▾` fora do `role="tablist"` preservando todas as 8 abas ARIA.
- **Portal `dist/index.html` v9.7 (`scripts/portal-template.ts`)**: Sandbox com campo **CSS opcional** sanitizado e 5 presets clicáveis (`Formulário`, `Modal`, `Tabela`, `Botões/Links`, `Overflow`), além de exemplos v9.7 na Seção 7.

## [9.6.0] - 2026-12-23

### Adicionado

- **9 novas regras de usabilidade e erros de implementação (`242` regras catalogadas)** com mapeamento EN 301 549 4.2, exemplos Antes/Depois e confiança:
  - **7 regras DOM/CSS (`src/analyzers/implementation-quality-v96-rules.ts`)**: `usability-duplicate-form-field-name`, `usability-broken-svg-zero-size`, `usability-password-no-visibility-toggle`, `usability-input-generic-text-type`, `usability-tiny-font-size`, `usability-long-all-caps-text` e `usability-infinite-css-animation`.
  - **1 regra comportamental (`src/analyzers/dynamic-state-auditor.ts`)**: `usability-modal-missing-background-inert`.
  - **1 regra de "botão morto" (`src/analyzers/dead-button-analyzer.ts`)**: `usability-dead-button-no-listener` via CDP `DOMDebugger.getEventListeners` no runner Playwright (`scripts/browser-adapters.ts`, `scripts/browser-audit-runner.ts`) e via `getEventListeners(el)` na extensão Chrome DevTools.
- **13 novos patchers de auto-fix em 1 clique** (`src/ui/live-fix-draft-builder.ts`) cobrindo regras v9.4/v9.5/v9.6 (HTML e CSS).
- **5 novos Campos Rápidos e sugestões dinâmicas reais do DOM** (`src/ui/live-quick-fields.ts`, `src/ui/panel-card-quick-tools.ts`): `<datalist>` e chips com `id`s de campos/seções reais para `usability-label-for-broken` e `usability-broken-internal-anchor`, `inputmode`, mensagem de erro específica e dica `aria-describedby` (`usability-formatted-input-missing-hint`).
- **Comparador "Segurar p/ original (Alt)"**: `suspendAllForComparison`/`resumeSuspendedEdits` em `LiveHtmlPreviewController`, `suspendAllForComparison`/`resumeSuspendedPreviews` em `LiveColorPreviewController`, `setComparisonCleanView` em `VisualOverlayRenderer`, botão `👁️ Segurar p/ original` em `panel-banners.ts` e atalho de teclado `Alt` em `panel-renderer.ts`.
- **Aba `Estrutura` interativa** (`src/ui/panel-structure-renderer.ts`, `src/ui/structure-visual-order.ts`): busca sem acentos, filtro `⚠ Só com problema`, correção rápida inline (`⚡ Virar H{N}` e `✏️ Nomear`) e visão `🔀 Visual × DOM`.
- **Portal `dist/index.html` v9.6 (`scripts/portal-template.ts`)**: guia "Qual modo usar?", gerador de comando CLI, Sandbox "Cole seu HTML e audite agora" com sanitização e Seção 7 (`Implementação`).

### Melhorado

- **Relatório HTML exportado (`src/exporters/report-html-template.ts`, `src/exporters/report-html-assets.ts`)**: busca sem acentos, filtros por Persona (`Todos`, `Dev`, `Conteúdo`, `Gestor`), modo `📄 Resumo Executivo (1 pág.)` para impressão/PDF e botão `📋 Copiar tarefa` (Markdown) por ocorrência.
- **Extensão Chrome DevTools v9.6 (`extensions/chrome-devtools/`)**: paridade de `👁️ Segurar p/ original`, `👁️ Ver página limpa` / `👁️ Desmarcar`, modo agrupado real (`Dev`) com títulos clicáveis e ações em lote, detecção de botão morto via `getEventListeners`, sugestões dinâmicas nos campos rápidos e busca/`Só com problema` na aba `Estrutura`.
- **UI mais limpa (`src/ui/panel-renderer.ts`)**: removido o botão redundante `⤢ Ampliar erros` / `⤡ Mostrar filtros` da primeira barra de alternância (mantendo o controle direto dentro da área de ferramentas/filtros).

## [9.5.0] - 2026-12-22

### Adicionado

- **14 novas regras de qualidade de implementação e usabilidade (`233` regras catalogadas)** com mapeamento EN 301 549 4.2, exemplos Antes/Depois e confiança:
  - **DOM/CSS (`src/analyzers/implementation-quality-extra-rules.ts`)**: `usability-label-for-broken`, `usability-nested-or-broken-form`, `usability-broken-select-or-datalist`, `usability-mask-maxlength-conflict`, `usability-false-affordance-pointer`, `usability-icon-font-unloaded-tofu`, `usability-sticky-header-excessive-height`, `usability-horizontal-overflow-culprits` e `usability-unsafe-blank-or-mixed-content`.
  - **Estados Dinâmicos (`src/analyzers/dynamic-state-auditor.ts`)**: `usability-dropdown-or-modal-clipped` e captura de `runtimeErrors` durante `runDynamicStateAudit`.
  - **Linter Estático (`src/analyzers/source-a11y-linter-rules.ts`)**: `src-button-missing-type-in-form`, `src-nested-form`, `src-dead-hash-link` e `src-label-for-missing-target`.
- **Helper compartilhado `findHorizontalOverflowCulprits`** em `src/analyzers/layout-overlap-detector.ts`, reutilizado por `ViewportSimulatorController` e pela auditoria padrão.
- **Personas (`src/ui/panel-persona.ts`), chips de operadores e filtros salvos**: perfis `Padrão`, `Dev`, `QA`, `Conteúdo` e `Gestor` persistidos; busca com negação `-` e prefixos `regiao:`, `tipo:`, `impacto:`, `confianca:` e `seletor:`.
- **Raio-X ao Vivo no `⌖ Inspecionar` e Minimapa lateral (`src/ui/overlay-minimap.ts`)**: card flutuante no hover com `<tag>/role`, nome acessível, contraste `WCAG/APCA`, dimensões e alertas, botão **`🔎 Ver erros deste elemento`** e minimapa vertical clicável.
- **Projeção ao vivo da nota e relatório Antes × Depois (`src/ui/panel-live-projection.ts`)**.
- **Diff de simuladores (`src/ui/panel-simulator-diff.ts`)** com botão **`⚡ Auditar diferença`** na faixa `Ativos:`.
- **Passeio guiado de teclado (`src/ui/keyboard-smoke-tester.ts`)** dentro do stack de HUDs.
- **Acumulador de Jornada Multi-Tela (`src/ui/session-journey-accumulator.ts`)** com deduplicação de Template Global e exportação HTML/JSON.
- **Saúde de Runtime ao vivo (`src/ui/runtime-health-monitor.ts`)** + captura `chrome.devtools.network.onRequestFinished` na extensão Chrome DevTools.

### Melhorado

- **Toolbar sem duplicação (`src/ui/panel-toolbar-groups.ts`, `src/ui/panel-toolbar-builder.ts`)**: `Revalidar`, `Inspecionar` e os botões `Exportar` ficam exclusivamente na mini-barra fixa.
- **Banners ativos promovidos fora de `Estado da sessão (N)` (`src/ui/panel-chrome.ts`)**: `inspectedSummary`, testes dinâmicos, diff de simulador, runtime e jornada permanecem sempre visíveis no modo `Simples`.
- **Paridade completa da extensão Chrome DevTools v9.5**: `opt-persona`, `⚡ Pacotes ▾`, `⋯ Mais ▾`, `Filtros avançados (N)`, chips de operadores, filtros salvos, jornada multi-tela e `#runtime-health-bar`.

## [9.4.0] - 2026-12-21

### Corrigido

- **Portal de demonstração (`scripts/portal-template.ts`)**: fechamento correto de todas as `<div class="demo-section">` evitando que os filtros de cenário ocultem todas as seções ao sair de `Teclado`; feedback visual/acessível (`aria-live`) ao clicar em `Copiar Loader`.
- **Progresso ao vivo em lote e no popover da página (`src/ui/panel-renderer.ts`, `src/index.ts`)**: `applyAllAutoFixes` agora revalida cada regra após aplicar e atualiza `liveRuleVerificationById` / badge `✓ X corrigido(s) ao vivo` / `Ocultar já corrigidos`; popover na página delega para `panel.quickFixIssue`, pausando `Auto SPA` e mantendo progresso sincronizado.
- **Faixa `Ativos:` e pacotes de teste**: alternar camadas, visão ou viewport pela barra expandida agora sincroniza os chips em `Ativos:`; trocar de Pacote (`Teclado`, `Baixa Visão`, `Leitor de Tela`, `Conteúdo`) limpa simuladores anteriores e preserva contagens reais de recorte; `Limpar simulações` também desativa `contentEditorOnly` e `Seguir foco`.
- **Sobreposição de popover, dropdowns, resize e Extensão DevTools**:
  - Popover de erro movido para `.overlay-popover-viewport` (`z-index` acima do painel), com clamp nas bordas da viewport, foco inicial, fechamento por `Esc`/clique fora e retorno de foco ao marcador.
  - Dropdowns `Exportar` e `Pacotes` agora são mutuamente exclusivos, fecham com `Esc`/clique fora e alinham `Pacotes` à direita sem corte horizontal.
  - Alça de redimensionamento trata `pointercancel`; `data-focus-key` de `Copiar tarefa` tornou-se único por card; `Inspecionar` na aba Estrutura da extensão usa `__wcagResolveEl` (suportando Shadow DOM `>>>` e iframes `>>`).

### Adicionado

- **Stack unificado de HUDs (`src/ui/hud-stack.ts`)**: consolida os HUDs de Narrador, Handoff Windows, Monitor Live, Rastreador de Foco, Voz, Cortina de Tela e Tremor Motor em `.auditor-hud-stack`, posicionado automaticamente no lado oposto ao dock do painel.
- **Busca inteligente sem acentos, filtro `Na tela agora` e modo `Seguir foco`**:
  - Busca tolerante a acentos (compartilhada com a paleta `Ctrl+K`) aceitando múltiplos tokens e prefixos (`wcag:`, `regra:`, `nivel:`, `tag:`, `autofix:sim|nao`), com contagem `Mostrando X de Y` e botão limpar busca.
  - Filtro `👁️ Na tela agora` (`onlyInViewport`) para validar seção por seção conforme a rolagem.
  - Modo `🎯 Seguir foco` sincronizando o `Tab` na página com o card correspondente no painel; HUD de foco agora sugere `scroll-margin-top`/`scroll-margin-bottom` exato quando coberto por header/footer fixo.
- **Overlays sincronizados com filtros e banners compactos**: quando `Destaques Erro` está ativo, exibe apenas os itens filtrados e marca corrigidos ao vivo em verde (`✓`); múltiplos banners secundários recolhem em `Estado da sessão (N)` no modo `Simples`.
- **Paleta `Ctrl+K` acessível**: `role="combobox"`, `aria-activedescendant`, focus trap (`Tab`/`Shift+Tab`), `scrollIntoView` nas setas e restauração de foco ao fechar.
- **Paridade da extensão Chrome DevTools v9.4**: menu `⬇ Exportar ▾` compacto, modo `Simples` / `Avançado`, navegador passo a passo `Erro X de Y`, busca sem acentos com prefixos e paleta `Ctrl+K`.
- **7 novas regras de qualidade de implementação e usabilidade (`219` regras totais catalogadas)** (`src/analyzers/implementation-quality-rules.ts`, `src/analyzers/layout-overlap-detector.ts`) com mapeamento completo EN 301 549 4.2, exemplos Antes/Depois e confiança:
  - `usability-interactive-control-obscured` (`2.5.8` AA — `pointer-events: none` ou elemento coberto via `elementFromPoint`).
  - `usability-button-missing-type-in-form` (`3.2.2` A — botão auxiliar sem `type` dentro de `<form>`).
  - `usability-dead-hash-link` (`2.4.4` A — `<a href="#">`/`javascript:void(0)` sem papel de ação).
  - `usability-truncated-text-no-tooltip` (`1.4.12` AA — texto cortado/ellipsis sem tooltip nem expansão).
  - `usability-broken-or-distorted-image` (`1.1.1` A — `naturalWidth === 0` ou distorção >= `1.8×`).
  - `usability-disabled-submit-without-explanation` (`3.3.2` A — botão principal `disabled` sem dica associada).
  - `usability-sibling-visual-overlap` (`1.4.10` AA — colisão visual entre irmãos, reutilizada também em `Texto 200%` e `Espaçamento 1.4.12`).
- **Culpados de estouro horizontal no `ViewportSimulatorController`** (`overflowCulprits`) destacados automaticamente na página ao testar `320px`/zoom.
- **Diagnóstico de erros em runtime (`runtimeDiagnostics`)** nos adaptadores Playwright e Puppeteer (`scripts/browser-adapters.ts`, `scripts/browser-audit-runner.ts`), registrando `consoleErrors`, `pageErrors` e respostas HTTP `4xx/5xx`.

## [9.3.0] - 2026-12-21

### Adicionado

- **Preferências de layout, modo `Simples` / `Avançado` e painel redimensionável (`src/ui/panel-layout-preferences.ts`)**:
  - Alternância `Simples` / `Avançado` no cabeçalho controlando o estado inicial dos disclosures nos cards e nos filtros avançados.
  - Alça de redimensionamento horizontal na borda lateral (com duplo clique para restaurar `470px`), botão `↔` (`470px` ↔ `660px`) e persistência local de dock, largura, modo, seções recolhidas e filtro `Ocultar já corrigidos`.
- **Mini-barra fixa de ações essenciais & faixa de `Simuladores Ativos` (`src/ui/panel-quick-bar.ts`)**:
  - `↻ Revalidar`, `⌖ Inspecionar`, dropdown `⬇ Exportar ▾` (10 formatos), menu `⚡ Pacotes ▾` (Teclado, Baixa Visão, Leitor de Tela, Revisão de Conteúdo e Limpar simulações) e botão `⌘K` sempre visíveis logo abaixo do status.
  - Faixa dinâmica exibindo chips removíveis para cada simulador ou camada ativa e botão `Desligar tudo`.
- **Paleta Rápida de Comandos (`Ctrl+K`) e modal de Atalhos (`?`) (`src/ui/panel-command-palette.ts`)**: busca sem acentos com navegação por setas/Enter para acionar abas, camadas, simuladores, presets e exportações pelo teclado.
- **Navegador passo a passo de erros (`src/ui/panel-issue-stepper.ts`)**: barra `Erro X de Y` com `←`, `→` (`Alt+←`/`Alt+→`), `🎯 Focar` e `⚡ Corrigir` / `↩ Desfazer` para percorrer a lista filtrada destacando cada alvo na página.
- **Interação bidirecional Página ↔ Painel (`src/ui/overlay-renderer.ts`)**:
  - Hover/foco no card ou chip de seletor destaca o elemento correspondente na página (`.hover-box`).
  - Marcadores `.issue-tag` clicáveis na página abrem mini-popover com resumo, `⚡ Corrigir` e `Ver no painel` (desfoca/expande e rola até o card correspondente).
- **Progresso ao vivo e correção em lote por regra**: badge `✓ X corrigido(s) ao vivo` no status, pill `✓ X/Y validado(s) ao vivo` + filtro `Ocultar já corrigidos` no banner de correções e botão `⚡ Corrigir todas (N×)` na visão agrupada por regra.

### Melhorado

- **Cards em 2 níveis (`src/ui/panel-issue-card.ts`)**: mantém o fluxo essencial visível e recolhe detalhes/impacto/snippet/Antes-Depois (`Detalhes, impacto e exemplo`) e ações secundárias (`⋯ Mais`) em `<details>`.
- **Filtros progressivos (`src/ui/panel-filter-bar.ts`) e abas horizontais roláveis (`src/ui/styles.ts`)**: evita aperto nas 8 abas e recolhe filtros avançados em `Filtros avançados (N)`.
- **Portal de demonstração v9.3 (`scripts/portal-template.ts`)**: onboarding em 3 passos, opções técnicas (Loader e Snippet IIFE) recolhidas em `<details>` e filtros por cenário na intranet simulada.
- **Versões sincronizadas**: `package.json`, `extensions/chrome-devtools/manifest.json`, `extensions/chrome-devtools/panel.html`, `src/ui/panel-chrome.ts` e `src/index-lite.ts` atualizados para `9.3.0` / `v9.3`.

## [9.2.0] - 2026-12-21

### Adicionado

- **Correção ao vivo simplificada em 1 clique (`src/ui/live-fix-draft-builder.ts`, `src/ui/live-fix-export.ts`, `src/ui/panel-card-interactive-tools.ts`, `extensions/chrome-devtools/panel.js`)**:
  - Botão `⚡ Corrigir` / `↩ Desfazer` diretamente no card para regras com correção confiável (`RULE_PATCHERS` ou CSS sugerido), sem abrir editor.
  - Editor manual `✏️ HTML` com aplicação automática ao parar de digitar (debounce `400 ms` e `Ctrl+Enter` imediato), sem botões redundantes `Aplicar na página` / `Restaurar original`.
  - Faixa superior de lote com `⚡ Aplicar N automática(s)` (compondo múltiplas correções no mesmo elemento), `Copiar alterações` (Markdown) e `Restaurar tudo`.
- **Revalidação instantânea por elemento (`src/ui/live-rule-verifier.ts`)**: reexecuta apenas a regra alterada no elemento modificado (ou pai imediato) exibindo `✓ Passou na regra` ou `✗ Ainda falha` no próprio card sem reauditar toda a página.
- **Campos rápidos por atributo (`src/ui/live-quick-fields.ts`, `src/ui/panel-card-quick-tools.ts`)**: inputs inline diretos nos cards mais comuns (`alt`, `aria-label`, `title`, `lang`, `<title>`, texto de link/título, `autocomplete` e `<label>`) com chips de sugestão (incluindo `Decorativa (alt="")`, `pt-BR`, `en`, `es`) e aplicação automática ao digitar.
- **Seletor/slider interativo de contraste ao vivo (`src/ui/live-contrast-tuner.ts`)**: botão `🎨 Contraste` com color pickers de texto/fundo, slider de luminosidade, atalhos `Auto AA` / `Auto AAA` e leitura em tempo real de WCAG (`4.5:1` / `7:1` / `3:1`) e `APCA Lc`.
- **Gravador de jornada de teclado para Playwright (`src/ui/keyboard-journey-recorder.ts`)**: botão `⏺ Gravar Teclado` que registra `Tab`, `Shift+Tab`, `Enter`, `Space`, `Escape`, setas e `Home`/`End`, capturando seletor, `role`, nome acessível e estados `aria-expanded`/`aria-selected`/`aria-modal` e exportando `*.spec.ts` pronto.
- **Patch `.diff` unificado e CLI `audit:patch` (`src/exporters/source-patch-exporter.ts`, `scripts/cli/patch-handler.ts`)**: botões `Copiar .diff` e `Baixar .json` no painel/extensão e novo comando `npm run audit:patch -- --fixes <arquivo.json> --root <dir> [--out-diff <arquivo.diff>] [--apply] [--json]`.
- **Auditoria de anexos e mídia em 1 clique (`src/ui/page-attachments-auditor.ts`)**: botão `📎 Anexos` no painel e na extensão Chrome DevTools (aproveitando `host_permissions` para evitar CORS na extensão) inspecionando links `.pdf`, `.docx`, `.xlsx`, `.pptx`, `.vtt`, `.srt` e `<video>`/`<audio>`, com fallback de comando CLI copiável quando bloqueados.

## [9.1.0] - 2026-12-19

### Adicionado

- **Importador de logs reais de leitores de tela (`src/analyzers/screen-reader-log-importer.ts`)**: suporte a NVDA Speech Viewer, JAWS Speech History e VoiceOver Caption Panel (`audit:usability-guide --import-sr-log <file> --sr-engine nvda|jaws|voiceover`), detectando controles sem rótulo, custo até `<main>`/1º campo, frases repetidas e gerando `UserTestingObservation[]`.
- **Execução paralela, cache em disco e tendência de portfólio (`scripts/cli/governance-handlers.ts`, `src/analyzers/portfolio-aggregator.ts`, `src/exporters/portfolio-dashboard-exporter.ts`)**: flags `--concurrency`, `--max-pages`, `--max-depth`, `--cache-dir`, `--cache-ttl-hours`, `--history`, `--out-trend-html` em `audit:portfolio` e novo subcomando `audit:portfolio-trend` com gráfico SVG acessível e delta por unidade/secretaria.
- **Configuração `.a11yrc.json` estendida (`src/analyzers/audit-config.ts`)**: suporte a `'usability'` em `maxByCategory`, `minUsabilityScore`, `maxUsabilityIssues`, `maxTabStops`, `includeUsability` e `webVitalsBudgets`, integrados em `audit:file` e `audit:browser --config`.
- **Usabilidade separada da WCAG em Cobertura, VPAT 2.5 e PR Summary**: exibindo `UX` score, contagem de alertas e custo de interação (`Tab`/SR) sem alterar resultados de conformidade WCAG.
- **GitHub Action reutilizável atualizada (`.github/actions/a11y-audit/action.yml`)**: inputs `min-usability-score`, `max-usability-issues`, `max-tab-stops`, `sitemap`, `wcag-em`, `web-vitals`, `network-3g` e modo `crawl`.

### Corrigido e Otimizado

- **Web Vitals no Chromium real (`scripts/browser-web-vitals.ts`)**: uso de `PerformanceObserver` com `buffered: true` para `layout-shift` (CLS) e `largest-contentful-paint` (LCP), com fallback para `getEntriesByType` e suporte a `webVitalsBudgets`.
- **Bookmarklet Lite reduzido em ~68% (`~508 KB` → `~161 KB`)**: novo `src/analyzers/lite-audit-runner.ts` e desacoplamento de `report-basic-exporters.ts` e `csv-exporter.ts` do barrel `report-exporter.ts`.
- **Calibração real em portais `gov.br`**: menos falsos positivos em `text-overflow: ellipsis` / `-webkit-line-clamp`, ícones sociais com `aria-label` em `.redes-sociais`, logos, âncoras JS (`role="tab"`, `data-bs-toggle`), menus dropdown recolhidos (`navigation-dropdown`, `br-menu`), cards independentes e dicas `.br-feedback`/`.help-text` em `.br-input`, além de `getCachedComputedStyle` e pré-filtros baratos de DOM.
- **Decaimento da nota de usabilidade (`calculateUsabilityScore`)**: penalidade decrescente com teto por regra (erro: 10 + 4/extra, teto 25; aviso: 4 + 2/extra, teto 14).
- **Lista canônica de Editor de Conteúdo na extensão Chrome DevTools**: `getContentEditorRuleIds()` substitui a regex local duplicada em `extensions/chrome-devtools/panel.js`.

## [9.0.0] - 2026-12-19

### Adicionado

- **22 novas regras de acessibilidade e usabilidade (`212` regras totais catalogadas)** com 100% de mapeamento explícito EN 301 549 Cláusula 4.2, referências eMAG 3.1/RGAA 4.1 e exemplos Antes/Depois:
  - **Lacunas WCAG A/AA (`src/analyzers/text-spacing-and-media-rules.ts`)**: `text-spacing-content-clipped` (`1.4.12` AA — recorte real ou risco determinístico de corte sob espaçamento) e `live-media-missing-captions` (`1.2.4` AA — players HLS/DASH e embeds ao vivo sem CC/legendas).
  - **Barra de Acessibilidade eMAG 3.1 / gov.br (`src/analyzers/emag-portal-rules.ts`)**: `emag-access-bar-missing` (ativa no perfil `emag-3.1` em páginas completas) e `emag-accesskey-target-missing` (atalhos `accesskey="1"`–`"4"` com alvo inexistente ou oculto).
  - **Reforço de `2.4.6` e `3.3.4`**: detecção de rótulos/cabeçalhos genéricos numerados (`"Campo 1"`, `"Dados"`, `"Informações"`, `"Detalhes"`) e ações transacionais/legais (`pagar`, `protocolar`, `enviar requerimento`, `emitir guia`).
  - **Nova categoria `usability` (12 regras — Heurísticas de Nielsen / ISO 9241-110)** com **nota separada `usabilityScore` (0–100, A–F)** que não penaliza a nota WCAG nem quebra CI Gates existentes:
    - `usability-generic-error-message`, `usability-form-missing-error-summary` (integrada também a `dynamic-state-auditor`), `usability-long-form-without-steps`, `usability-formatted-input-missing-hint`, `usability-competing-primary-actions`, `usability-unhelpful-empty-search`, `usability-long-table-missing-controls`, `usability-broken-internal-anchor`, `usability-icon-only-navigation`, `usability-overloaded-navigation-menu`, `usability-broken-link-http` (no crawler HTTP 4xx/5xx) e `usability-inconsistent-action-terminology` (verbos sinônimos entre páginas).
  - **6 regras AAA opt-in adicionais (`src/analyzers/wcag-aaa-extra-rules.ts`)**: `context-change-on-request-aaa` (`3.2.5`), `unusual-words-without-glossary-aaa` (`3.1.3`), `contextual-help-missing-aaa` (`3.3.5`), `link-purpose-link-only-aaa` (`2.4.9`), `reauthentication-data-loss-aaa` (`2.2.5`) e `background-audio-not-controllable-aaa` (`1.4.7`).
- **Checklist manual guiado pela matriz (`buildMatrixDrivenManualChecklist`)**: gera itens manuais automáticos para critérios `not-tested`/`partial` na matriz WCAG com sugestão de aplicabilidade pelo DOM.
- **Custo de interação, SUS/SEQ e Web Vitals**:
  - `analyzeInteractionCost` (`src/analyzers/interaction-cost-analyzer.ts`): calcula Tab stops até `<main>`, 1º campo e alvo, paradas de leitor de tela e distância estimada de ponteiro; integrado ao `core-audit-runner`, `screen-reader-e2e` e `browser-journey-runner` e ao CI Gate (`--max-tab-stops`, `--min-usability-score`, `--max-usability-issues`).
  - Questionário **SUS (0–100)** e **SEQ (1–7)** (`src/analyzers/sus-seq-calculator.ts`), integrados a `user-testing-session.ts`, CLI `usability-guide --score-session` e `audit:trend --usability-session` no dashboard HTML.
  - **Web Vitals e rede 3G (`scripts/browser-web-vitals.ts`)**: coleta `CLS`, `LCP` e peso transferido via `--web-vitals` e `--network-3g`.
- **Declaração de Acessibilidade, Amostragem WCAG-EM, Portfólio, Chamados Jira/Azure/GitLab e Modo Editor**:
  - `generateAccessibilityStatementMarkdown`/`Html` (`audit:statement`, `--out-statement-md` e inclusão automática `declaracao-acessibilidade.md` no ZIP de evidências).
  - `parseSitemapXml`, `buildWcagEmSamplingPlan` e `serializeToWcagEmReportToolJson` (`--sitemap`, `--wcag-em`, `--out-wcag-em`).
  - Visão de portfólio (`audit:portfolio`, `portfolio-aggregator.ts`, `portfolio-dashboard-exporter.ts`) com ranking por unidade/secretaria.
  - Exportação de chamados (`ticket-exporter.ts`) agrupando falhas de Template Global em **Jira CSV**, **Azure DevOps CSV** e **GitLab CSV**.
  - **Modo Editor de Conteúdo (`content-editor-rules.ts`)**: filtro `✍️ Editor de Conteúdo` no painel lateral e na extensão Chrome/Edge DevTools destacando apenas achados corrigíveis diretamente no CMS.

## [8.1.0] - 2026-12-18

### Adicionado

- **Narrador Integrado (Speech Viewer) + Foco p/ Narrador do Windows + Host Nativo `Narrator.exe` (`src/ui/narrator-controller.ts`, `extensions/chrome-devtools/native-host/`)**: leitura em voz `pt-BR` iniciando no elemento selecionado (`🔊 Ouvir`), controles Anterior/Próximo/Ler daqui/velocidade/voz, histórico `aria-live`, modo `🎯 Narrador Win` (`Win + Ctrl + Enter`) e Native Messaging Host opcional para ligar/desligar `Narrator.exe` em 1 clique na extensão Chrome/Edge.
- **Aba `Estrutura` navegável (`src/ui/panel-structure-renderer.ts` e extensão DevTools)**: árvore hierárquica de landmarks, cabeçalhos `H1–H6` (com alertas de ausência de `H1`/`<main>` e saltos de nível), links e botões com foco e leitura em voz.
- **Simulador de Texto 200% (WCAG 1.4.4) (`src/ui/text-zoom-simulator.ts`) e reforço em Alto Contraste (`forced-colors`)**: amplia texto em 2× sem multiplicação em cascata, sinaliza recortes por `overflow` e realça ícones SVG e anéis de foco no modo `forced-colors`.
- **Evidência visual anotada e embutida (`src/ui/evidence-capture.ts`, `src/exporters/report-html-template.ts`, `src/exporters/evidence-bundle-exporter.ts`)**: cartão SVG anotado + anexo PNG/JPG no painel, captura PNG real da aba (`captureVisibleTab`) na extensão DevTools e inclusão automática no relatório HTML e no ZIP de evidências (`screenshots/`).
- **Editor ao vivo de HTML sugerido (`src/ui/live-html-preview.ts`, `src/ui/panel-card-interactive-tools.ts`)**: permite editar o trecho HTML sugerido diretamente no card (`✏️ Testar HTML`), aplicar temporariamente com sanitização, ouvir a versão alterada e restaurar o nó DOM original intacto.

## [8.0.0] - 2026-12-14

### Adicionado

- **6 Novas Regras para Widgets de Portais Web e Intranets (`190` regras totais catalogadas)** com mapeamento explícito EN 301 549 4.2 (`src/analyzers/disability-impact-rules-v8.ts`), guias Antes/Depois (`src/analyzers/remediation-examples-v8.ts`) e eMAG 3.1 (`src/analyzers/portal-widgets-rules.ts`):
  - `carousel-autoplay-missing-controls` (`2.2.2` A): carrosséis automáticos sem botão Pausar/Parar ou setas sem nome acessível.
  - `cookie-consent-banner-inaccessible` (`2.1.1 / 4.1.2` A): banners LGPD/cookies sem região/diálogo rotulado ou botões em `<div>`/`<span>` inacessíveis via teclado.
  - `file-upload-dropzone-inaccessible` (`2.1.1 / 4.1.2` A): áreas de dropzone/upload com `<input type="file">` oculto sem `<button>` ou `<label for>` acessível por teclado.
  - `rich-text-editor-missing-semantics` (`4.1.2 / 1.3.1` A): editores `contenteditable` sem `role="textbox"`, nome acessível ou `aria-multiline="true"`.
  - `loading-indicator-not-announced` (`4.1.3` AA): spinners, skeletons e progressbars sem `role="status"`, `aria-live` ou `aria-busy="true"`.
  - `portal-search-missing-landmark` (`1.3.1 / 2.4.1` A): busca global no cabeçalho/menu fora de `<search>` ou `role="search"`.
- **Motor de Triagem e Plano de Ação (`src/analyzers/action-plan-builder.ts`)**:
  - Classifica cada ocorrência por **Prioridade** (`Bloqueador`, `Crítico`, `Ganho Rápido`, `Alto`, `Moderado`), **Esforço** (`Baixo (~5 min)`, `Médio`, `Alto`), **Ganho estimado na nota** e **Região da página** (`Cabeçalho`/`Menu`/`Rodapé`/`Lateral` como **Template Global** vs `Conteúdo`).
  - Gera chamados prontos em Markdown (`formatIssueAsMarkdownTicket`) e plano completo (`formatActionPlanAsMarkdown`).

### Melhorado

- **Painel Shadow DOM e Extensão Chrome DevTools simplificados para decisão rápida**:
  - Faixa **"Por onde começar"** com atalhos 1-clique (`Urgentes`, `Ganhos Rápidos`, `Template Global`), alternância para visão **Plano de Ação**, ordenação por impacto, botão `✕ Limpar filtros`, botão `Copiar tarefa` nos cards, `Copiar Plano (MD)` e opção de fechar/recolher o quadro (`×` e `Ocultar/Mostrar Por onde começar`).
  - Barra de ferramentas reorganizada em 4 grupos rotulados (`Auditoria`, `Camadas na página (Alt+1–5)`, `Testar & Simular`, `Exportar`), iniciando minimizada por padrão, com `Ordem Tab` e `Destaques Erro` desligados por padrão e seletor de exibição dos **Hints** (`Sem Hints` padrão, `Hints (3s)` e `Hints Fixos`) com persistência local e fechamento imediato ao clicar.
  - Extensão DevTools atualizada com agrupamento por regra, prévia `Antes / Depois`, swatch de cor sugerida e triagem por prioridade.

## [7.0.0] - 2026-12-14

### Adicionado

- **Enterprise, Web Components, DataGrids & Produtividade (`184` regras totais catalogadas — `+13` regras v7.0)** com 100% de mapeamento explícito EN 301 549 4.2 (`src/analyzers/disability-impact-rules-v7.ts`), guias Antes/Depois (`src/analyzers/remediation-examples-v7.ts`) e eMAG 3.1:
  - **DataGrids, Paginação e Tabelas Corporativas** (`src/analyzers/datagrid-and-table-rules.ts`): `datagrid-sortable-header-missing-aria-sort` (`4.1.2`), `pagination-missing-current-page` (`1.3.1 / 4.1.2`), `scrollable-table-not-keyboard-focusable` (`2.1.1`) e `virtualized-grid-missing-aria-counts` (`4.1.2`).
  - **Web Components, Shadow DOM e Popover API** (`src/analyzers/web-components-rules.ts`): `shadow-dom-cross-root-aria-broken` (`1.3.1 / 4.1.2`), `popover-trigger-missing-accessible-state` (`4.1.2`) e `custom-element-interactive-no-semantics` (`4.1.2`).
  - **Daltonismo em Gráficos SVG** (`src/analyzers/chart-colorblind-analyzer.ts`): `chart-series-colorblind-indistinguishable` (`1.4.1`) com `simulateColorBlindness` (Protanopia, Deuteranopia, Tritanopia).
  - **Mobile `inputmode` e Regras AAA de Cognição/Foco** (`src/analyzers/mobile-and-cognitive-rules.ts`): `mobile-input-missing-inputmode` (`1.3.5 / 3.3.2`), `breadcrumb-missing-current-page` (`2.4.8` AAA), `focus-partially-obscured-aaa` (`2.4.12` AAA), `unsolicited-interruptive-popup` (`2.2.4` AAA) e `concurrent-input-locked-aaa` (`2.5.6` AAA).
- **Deduplicação de Templates Multipágina e Auditoria Automática de Anexos**:
  - `deduplicateMultipageIssues` (`src/analyzers/template-deduplicator.ts`) integrado a `crawlSiteUrls` e `runBrowserJourneyAudit`.
  - `discoverAttachmentLinks` e `auditAttachmentBuffer` (`src/analyzers/attachment-audit-orchestrator.ts`) roteando PDF/UA, Office OOXML e VTT/SRT no crawler via `--include-attachments` e `--max-attachments`.
- **Pacote ZIP de Evidências, Integrações E2E/IDE e Fala na Cortina de Tela**:
  - `buildAuditEvidenceZip` (`src/exporters/evidence-bundle-exporter.ts`) acessível via `--out-evidence-zip`, painel lateral e extensão Chrome/Edge DevTools.
  - Fixture Playwright `runPlaywrightPageA11yCheck` / `createPlaywrightA11yHelper` (`src/integrations/playwright-a11y-fixture.ts`) e adaptador IDE/LSP `buildEditorDiagnostics` / `buildEditorQuickFixes` (`src/integrations/editor-diagnostics-adapter.ts`, comando `npm run audit:diagnostics`).
  - Controle opcional de síntese de voz (`window.speechSynthesis` `pt-BR`) na HUD da Cortina de Tela (`ScreenCurtainController`).
- **Melhorias Técnicas de Performance e Governança**:
  - Cache efêmero de `getComputedStyle`/`getBoundingClientRect` (`src/dom/layout-snapshot-cache.ts`).
  - Classificação de confiança (`certain` vs `needs-review` em `src/analyzers/rule-confidence.ts`), filtro de UI e flag CLI `--only-certain`.
  - Supressões governadas com `reason`, `owner` e `expiresAt` em `audit-config.ts` e `ci-gate.ts`.
  - Guarda de `::placeholder` em JSDOM (`contrast-analyzer.ts`) eliminando ruído de `stderr`.

## [6.0.0] - 2026-12-14

### Adicionado

- **Foco em Portais Públicos e Intranets (`171` regras totais catalogadas — `+23` regras v6.0)** com 100% de mapeamento explícito EN 301 549 4.2 (`src/analyzers/disability-impact-rules-v6.ts`), guias Antes/Depois e eMAG 3.1:
  - **CSS Layout, Conteúdo Gerado e Tipografia** (`src/analyzers/css-layout-order-rules.ts`): `css-visual-order-mismatch` (`1.3.2`), `css-generated-informative-content` (`1.3.1`), `font-size-fixed-px-root` (`1.4.4`) e `web-visual-presentation-aaa` (`1.4.8` AAA opt-in).
  - **Visualização de Dados, Mapas, Portal e Overlays** (`src/analyzers/dataviz-and-portal-rules.ts`): `chart-canvas-missing-alternative` (`1.1.1`), `chart-svg-missing-accessible-summary` (`1.1.1`), `interactive-map-accessibility-barrier` (`2.1.1`), `portal-accessibility-statement-missing` (`3.2.6`), `third-party-overlay-conflict` (`2.1.2 / 4.1.2`) e `video-sign-language-missing-aaa` (`1.2.6` AAA opt-in).
  - **Idioma de Partes** (`src/analyzers/language-of-parts-rule.ts`): `inline-foreign-language-unmarked` (`3.1.2`).
  - **Validador de Legendas `.vtt` / `.srt`** (`src/analyzers/caption-track-validator.ts`, `audit:captions`): `caption-file-invalid-or-empty`, `caption-reading-speed-excessive`, `caption-cue-too-many-lines` e `caption-missing-non-speech-or-speaker`.
  - **Auditoria Comportamental WAI-ARIA APG** (`src/analyzers/aria-apg-keyboard-auditor.ts`, integrada a `runDynamicStateAudit` e botão `Estados + APG` no DevTools): `apg-composite-arrow-nav-broken`, `apg-combobox-keyboard-broken` e `apg-slider-keyboard-broken`.
  - **Monitor de Rotas SPA e Monitor `aria-live`** (`src/analyzers/spa-route-auditor.ts`, `src/ui/live-region-inspector.ts`): `spa-route-title-not-updated` (`2.4.2`), `spa-route-focus-not-managed` (`2.4.3`), `live-region-injected-with-content` e `live-region-assertive-overuse` (`4.1.3`), com botão **Monitor Live** no painel.
  - **Auditor de Design Tokens CSS/W3C JSON** (`src/analyzers/design-token-auditor.ts`, `audit:tokens`): `design-token-contrast-failure` (`1.4.3` + APCA).
- **Auto-Fix, CDP AXTree, Crawler/Browser Autenticados, Jornadas Multi-Etapa, EARL 1.0 e Matchers**:
  - `autoFixMarkupSource` e `--fix` em `audit:lint` (`src/analyzers/source-a11y-linter.ts`).
  - `crossCheckWithAxTree` (`src/analyzers/axtree-bridge.ts`) e `--axtree` via CDP `Accessibility.getFullAXTree` em `audit:browser`.
  - Autenticação em portais internos (`--cookie`, `--header` em `audit:crawl`; `--storage-state`, `--header` em `audit:browser`) e runner declarativo `audit:journey` (`scripts/browser-journey-runner.ts`).
  - Exportação **W3C EARL 1.0 (JSON-LD)** (`src/exporters/earl-exporter.ts`, `--out-earl`, painel e DevTools) e matchers **`toBeAccessible` / `assertAccessibleDom`** (`src/analyzers/test-matchers.ts`) para Vitest/Jest.

## [5.0.0] - 2026-12-12

### Adicionado

- **Mapeamento Explícito de Impacto por Deficiência (EN 301 549 Cláusula 4.2 — 4.2.1 a 4.2.11)** (`src/types/v5-disability.ts`, `src/analyzers/disability-impact-metadata.ts`, `src/analyzers/disability-impact-rules-web.ts`, `src/analyzers/disability-impact-rules-docs.ts`, `src/analyzers/disability-impact-registry.ts`):
  - **100% das 148 regras** mapeadas explicitamente para as 11 declarações funcionais da EN 301 549 (`4.2.1` Cegueira, `4.2.2` Baixa Visão, `4.2.3` Daltonismo, `4.2.4` Surdez, `4.2.5` Audição Limitada, `4.2.6` Controle por Voz/Fala, `4.2.7` Motora/Teclado, `4.2.8` Alcance Limitado, `4.2.9` Fotossensibilidade, `4.2.10` Cognitiva/Dislexia, `4.2.11` Privacidade TA), removendo deduções heurísticas imprecisas.
  - Intensidade por grupo (`blocks` / `hinders` / `inconveniences`), lista de **tecnologias assistivas** afetadas e exemplo prático **"Como isso afeta"** anexados em `AuditIssue`, `RuleCatalogEntry` e `PrioritizedIssueBucket`.
  - **Teste de proteção** em `tests/emag-vpat-score-catalog.test.ts` garantindo cobertura explícita de 100% das regras do catálogo e emissores.
- **Interface, Extensão DevTools e Exportadores orientados a Pessoas Usuárias**:
  - Painel lateral (`panel-filter-bar.ts`, `panel-issue-card.ts`) e Extensão Chrome DevTools (`extensions/chrome-devtools/`) com **filtro por deficiência**, badges traduzidos com intensidade, tecnologias assistivas e bloco **"Como isso afeta"**.
  - Relatório HTML (`report-html-template.ts`) com **gráfico empilhado de Impacto por Deficiência**, filtro por deficiência e rótulos traduzidos (`pt-BR`/`en`/`es`).
  - **VPAT 2.5** (`vpat-exporter.ts`) com tabela automática da **EN 301 549 Cláusula 4 (4.2.1–4.2.11)** e critérios AAA `1.3.6`, `2.2.6`, `2.4.13` e `3.3.9`.
  - **SARIF 2.1.0**, **CSV**, **PR Summary**, **Trend Dashboard** e **Catálogo de Regras** enriquecidos com grupos traduzidos, cláusulas `en-301-549-4.2.*`, TAs e impacto humano.
- **6 Novas Regras de Validação (`148` regras totais)**:
  - **WCAG 3.2.3** (`inconsistent-navigation-order`) e **WCAG 3.2.4** (`inconsistent-component-identification`) em `cross-page-consistency-analyzer.ts` integradas ao crawler (`scripts/url-crawler.ts`).
  - **WCAG 2.2.1** (`session-timeout-without-extension`) em `timing-and-session-rules.ts`.
  - **WCAG 2.2.6 AAA** (`timeout-data-loss-warning-missing-aaa`), **WCAG 1.3.6 AAA** (`purpose-not-programmatically-determinable-aaa`) e **WCAG 3.3.9 AAA** (`auth-cognitive-test-no-exception-aaa`) em `wcag-aaa-cognitive-rules.ts`.
- **5 Novos Simuladores Interativos na UI**:
  - **Controle por Voz (`VoiceControlSimulatorController`)**: numera controles, gera comandos falados e sinaliza divergências WCAG 2.5.3.
  - **Cortina de Tela (`ScreenCurtainController`)**: oculta visualmente a página e exibe em tempo real o anúncio simulado de leitor de tela.
  - **Tremor Motor (`MotorTremorSimulatorController`)**: simula cursor oscilante (±8px) e alerta sobre alvos `< 24×24px`.
  - **Visão em Túnel (`tunnel-vision`)** e **Dislexia (`dyslexia`)** em `VisionSimulatorController`.
- **Cobertura ampliada**: **148 regras** catalogadas em `RULE_CATALOG` e **167 testes** em `46` suítes.

### Melhorado

- **Regiões recolhíveis de ferramentas e filtros** (`src/ui/panel-filter-bar.ts`, `src/ui/panel-renderer.ts`, `extensions/chrome-devtools/`): permite ocultar independentemente ou em conjunto (`⤢ Ampliar erros` no painel; `Ocultar opções` e `Ocultar filtros` no DevTools) as duas regiões superiores de controles/filtros para ampliar a lista de erros, preservando resumo numérico de filtros ativos e foco acessível.
- **Hints/tooltips acessíveis nos botões (WCAG 1.4.13)** (`src/ui/panel-hints.ts`, `src/ui/styles.ts`, `extensions/chrome-devtools/`): **73 hints explicativos** no painel Shadow DOM e tooltips na extensão DevTools explicando botões técnicos (`SARIF`, `VPAT`, `Landmarks/H1-H6`, `Áreas Alvo`, `Espaçamento 1.4.12`, `Testar Foco`, `Testar Estados`, `Auto SPA`, `Voz`, `Cortina Tela`, `Tremor Motor`, `Nível A/AA/AAA`, `Só aria-hidden`, etc.), acessíveis via mouse, teclado (`Tab` com `aria-describedby`), hoverable e dispensáveis com `Esc`.

## [4.0.0] - 2026-12-11

### Adicionado

- **Auditoria de Estados Dinâmicos Interativos** (`src/analyzers/dynamic-state-auditor.ts`, botão **Testar Estados** na UI e CLI `audit:states`):
  - Descobre e aciona `<details>`, `[aria-expanded="false"]`, abas `[role="tab"]`, modais e formulários com validação para auditar conteúdo antes oculto e verificar `disclosure-aria-expanded-not-toggled`, `tab-selection-not-updated`, `modal-focus-not-moved-on-open`, `modal-escape-not-closing`, `modal-focus-not-restored-on-close` e `form-submit-error-not-announced`.
- **Contraste Perceptual APCA (WCAG 3.0 Draft)** (`src/analyzers/apca-contrast.ts`):
  - Cálculo de `apcaLc`, `apcaRequiredLc` e `apcaPassed` em `ContrastMeasurement`, no inspetor de elemento e no relatório HTML.
- **Regras de Segurança, Preferências e Foco** (`src/analyzers/safety-and-preferences-rules.ts`):
  - `flashing-animation-seizure-risk` (`2.3.1` >= 3 Hz), `single-char-shortcut-risk` (`2.1.4`), `motion-actuation-no-ui-fallback` (`2.5.4`), `forced-colors-outline-none` (`1.4.11 / 2.4.7`) e `focus-appearance-aaa` (`2.4.13` AAA opt-in).
- **Ponte Multi-Motor & Priorização por Impacto** (`src/analyzers/multi-engine-bridge.ts`, `src/analyzers/impact-prioritizer.ts`):
  - Normalização e cruzamento de `axe-core`, `Pa11y` e `Lighthouse` com o auditor interno (`crossCheckMultiEngines`).
  - Priorização de ocorrências por severidade, nível WCAG, grupos de deficiência afetados e esforço (`blocker`, `critical`, `high`, `moderate`, `quick-win`), integrada no HTML e no PR Summary.
- **Auditoria de Documentos Office (DOCX/XLSX/PPTX) e E-mail HTML** (`src/analyzers/zip-reader.ts`, `src/analyzers/office-document-analyzer.ts`, `src/analyzers/email-accessibility-analyzer.ts`):
  - Leitor ZIP e inflador RFC 1951 DEFLATE em TypeScript puro (compatível com browser e Node) e subcomandos `audit:office` e `audit:email`.
- **Linter Estático de Código-Fonte e Pre-Commit Ampliado** (`src/analyzers/source-a11y-linter.ts`, `scripts/pre-commit-a11y.ts`):
  - Regras `src-*` para `.jsx`, `.tsx`, `.vue`, `.svelte`, `.html` e `.css` com linha/coluna exatas, exportação SARIF 2.1.0 e subcomando `audit:lint`.
- **Matriz de Preferências em Navegador Real** (`scripts/browser-audit-runner.ts`):
  - Subcomando `browser --matrix` executando 7 presets (`desktop-default`, `dark-mode`, `forced-colors`, `reduced-motion`, `high-contrast`, `mobile-320-reflow`, `mobile-375-touch`) e `browser --dynamic-states`.
- **Dashboard HTML de Tendência e Protocolo de Testes com Usuários Reais** (`src/exporters/trend-dashboard-exporter.ts`, `src/analyzers/user-testing-session.ts`):
  - `trend --out-html` com gráfico SVG acessível e subcomando `audit:usability-guide` para roteiros e consolidação de sessões reais.
- **Catálogo ampliado**: **142 regras** catalogadas em `RULE_CATALOG` e **157 testes** em `44` suítes.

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
