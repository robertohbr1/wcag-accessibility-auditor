# Validador de Acessibilidade Web, Usabilidade e Segurança Frontend (WCAG 2.1 / 2.2 / 3.0 APCA Níveis A, AA e AAA Seletivo + Usabilidade Nielsen/ISO + Segurança OWASP/ASVS/LGPD + EN 301 549 4.2 + eMAG 3.1 + RGAA 4.1 — v17.0)

Ferramenta autocontida (Bookmarklet Completo, Bookmarklet Lite, Loader por URL Interna, Extensão Chrome/Edge DevTools, Script de Console/Snippets, Matchers Vitest/Jest, Fixture Playwright E2E, Diagnósticos LSP/IDE e CLI/Navegador Real/Crawler Autenticado/Portfólio/CI) para auditar portais públicos, intranets, DataGrids corporativos, Web Components/Shadow DOM, SPAs, gráficos/mapas, estados interativos dinâmicos, widgets WAI-ARIA APG, tokens de design, anexos PDF/Office/VTT/SRT, e-mails HTML e código-fonte (JSX/TSX/Vue/Svelte/CSS), deixando claro **qual tipo de deficiência e tecnologia assistiva cada problema atinge**, **o que corrigir primeiro ("Por onde começar")**, **métricas de usabilidade e segurança frontend separadas da nota WCAG (`usabilityScore` / `securityScore`)** e empacotando evidências em **ZIP auditável**, sem envio de dados para servidores externos.

> **📖 Manual Completo da Interface (HTML / PDF):** abra [`docs/manual-interface.html`](docs/manual-interface.html) para consultar todos os botões do Painel Flutuante e da Extensão Chrome DevTools (o que fazem, objetivo, como o resultado é apresentado, busca instantânea, filtros por pilar/superfície e botão **Imprimir / Salvar como PDF**). Regenere com `npm run docs:manual` (ou `npm run docs:manual:pdf` para gerar `docs/manual-interface.pdf` quando Playwright/Chromium estiver instalado).
>
> **📌 Regras Permanentes do Projeto (`AGENTS.md`):** todo botão criado ou alterado **deve** ter hint (`PANEL_HINTS` / `data-hint`) e o manual `docs/manual-interface.html` **deve** ser atualizado (`src/docs/*` + `npm run docs:manual`). Ambos possuem testes de guarda automatizados (`tests/panel-accessibility.test.ts` e `tests/manual-interface-docs.test.ts`).

## Refatoração, Qualidade e Observabilidade (v17.0)

- **Helpers consolidados e limpeza de exports**: helpers duplicados centralizados em `src/utils/shared-helpers.ts`, remoção de 6 `export` internos sem uso externo e montagem padronizada de modais via `src/ui/panel-modal-host.ts`.
- **Modal `📈 Histórico` (Tendência por Rota)**: gráfico SVG ampliado (`320×84`), tabela cronológica com deltas, cópia em Markdown e limpeza do histórico local (`src/ui/panel-route-history-modal.ts`, `clearRouteAuditHistory` e `buildRouteHistoryChartSvg` em `src/analyzers/route-audit-history.ts`).
- **Calibração anti-falsos-positivos**: fixtures acessíveis de referência em `tests/fixtures/` validadas com **0 erros falsos positivos** em `tests/false-positive-calibration.test.ts`.
- **CI e higiene do repositório**: `.github/workflows/a11y-audit.yml` agora executa `npm run format:check` e compila (`npm run build`) antes dos testes, publicando `docs/manual-interface.html`; chunks com hash de `dist/esm/` deixaram de ser versionados no Git (`.gitignore`).

## O que há de novo na v17.0 (449 Regras, Raio-X Segurança, Guia Rápido dos Botões, Manual Completo HTML/PDF & Regras Permanentes)

- **20 novas regras (`429` → `449` regras catalogadas)** com mapeamento EN 301 549 4.2, exemplos Antes/Depois e confiança:
  - **8 regras DOM/CSS/ARIA de acessibilidade, usabilidade e implementação** (`src/analyzers/implementation-quality-v17-rules.ts`): `a11y-dialog-missing-close-control`, `a11y-aria-current-multiple-in-nav`, `a11y-aria-describedby-excessive-length`, `a11y-tabindex-negative-on-interactive-visible`, `usability-time-element-missing-datetime`, `usability-input-number-for-identifier`, `usability-sticky-chrome-excessive-height` e `usability-fieldset-missing-legend`.
  - **3 novas regras de cabeçalhos HTTP** (`src/analyzers/security-headers-analyzer.ts`): `security-header-cookie-broad-domain`, `security-header-csp-missing-form-action` e `security-header-cors-allow-methods-or-headers-wildcard`.
  - **4 novas regras DOM de segurança frontend** (`src/analyzers/security-frontend-v17-rules.ts`): `security-inline-svg-script-or-event-handler`, `security-unbounded-post-text-input`, `security-unprompted-notification-or-insecure-sw` e `security-inline-credentials-in-data-attributes` (com mascaramento estrito de segredos).
  - **5 novas regras OWASP no linter estático (`audit:lint`)** (`src/analyzers/source-security-v17-linter.ts`): `src-hardcoded-jwt-or-session-secret`, `src-express-or-cors-unrestricted-middleware`, `src-cookie-insecure-flags-in-source`, `src-sql-query-concat-or-format` e `src-dangerously-set-html-or-vhtml-unsanitized`.
- **Simplicidade de uso & segurança no Painel Flutuante**:
  - **Modal `🛡️ Raio-X Segurança`** (`src/ui/panel-security-xray-modal.ts`): resumo instantâneo de HTTPS, formulários sensíveis, scripts externos sem SRI, iframes sem sandbox, atributos `data-*` sensíveis, contagem de cookies JS, botão **Filtrar Segurança** e cópia do **Checklist OWASP** em Markdown.
  - **Modal `📖 Guia`** (`src/ui/panel-manual-guide-modal.ts`): guia rápido pesquisável dentro do próprio painel listando todos os controles e seus objetivos.
- **Manual Completo da Interface (`docs/manual-interface.html`) & `AGENTS.md`**:
  - Gerador determinístico (`src/docs/manual-panel-entries.ts`, `src/docs/manual-devtools-entries.ts`, `src/docs/manual-html-builder.ts`, `scripts/generate-manual.ts`) integrado ao `npm run build` e ao script `npm run docs:manual`.
  - Regras obrigatórias de Hints 100% e atualização do manual registradas em [`AGENTS.md`](AGENTS.md) e protegidas por `tests/manual-interface-docs.test.ts`.

## O que há de novo na v16.0 (429 Regras, Auto-Diff Persistido Clicável, Barra por Frente, Termo de Homologação, Receita de Headers, Hover 1.4.13 & OWASP Top 10)

- **21 novas regras (`408` → `429` regras catalogadas)** com mapeamento EN 301 549 4.2, exemplos Antes/Depois e confiança:
  - **8 regras DOM/CSS de acessibilidade, usabilidade e implementação** (`src/analyzers/implementation-quality-v16-rules.ts`): `a11y-captcha-missing-accessible-alternative`, `a11y-aria-live-assertive-abuse`, `a11y-accessible-name-polluted-by-badge`, `a11y-math-or-abbr-missing-description`, `usability-focus-ring-clipped-by-overflow`, `usability-skeleton-or-spinner-not-announced`, `usability-duplicate-select-options-or-broken-datalist` e `usability-debug-artifacts-in-production`.
  - **3 novas regras de cabeçalhos HTTP** (`src/analyzers/security-headers-analyzer.ts`): `security-header-csp-missing-upgrade-insecure-requests`, `security-header-cors-null-origin` e `security-header-deprecated-xss-protection-or-hpkp`.
  - **5 novas regras de segurança frontend/supply chain** (`src/analyzers/security-frontend-v16-rules.ts`): `security-unpinned-cdn-latest-version`, `security-jsonp-callback-injection-risk`, `security-exposed-html-comments-internals`, `security-webrtc-or-geolocation-auto-invoke` e `security-external-module-script-without-crossorigin`.
  - **5 novas regras OWASP Top 10 no linter estático (`audit:lint`)** (`src/analyzers/source-security-v16-linter.ts`): `src-nosql-operator-injection`, `src-xxe-xml-parser-unsafe`, `src-ssti-template-injection`, `src-insecure-deserialization-or-vm-run` e `src-weak-crypto-hash-or-cipher`.
- **Ferramentas práticas e exportação executiva**:
  - **Teste Ativo de Hover Persistente & `Escape` (`💬 Hover 1.4.13`)** (`src/analyzers/hover-content-tester.ts`, `buildHoverContentBanner`).
  - **Gerador de Receita de Cabeçalhos HTTP (`🔧 Receita Headers`)** para Nginx, Apache, Express e Next.js (`src/exporters/security-headers-recipe.ts`, `src/ui/panel-headers-recipe-modal.ts`).
  - **Termo de Homologação / Aceite (`📋 Termo de Homologação (MD)`)** de 1 página para SEI/PR/chamado (`src/exporters/signoff-report-exporter.ts`).
- **Simplicidade de uso (Painel, DevTools `16.0.0` e Portal `dist/index.html`)**:
  - **Pílula clicável de Auto-Diff persistido** (`🆕 N novo(s) · ✅ M corrigido(s)`), **mini-contadores por frente** (`♿ WCAG`, `✨ UX`, `🛡️ Seg`) e chip **`Mostrando X de Y · ✕ Limpar filtros`**.
  - **Busca por sintomas leigos** no Explorador de Regras do Portal (`429 regras`).

## O que há de novo na v15.0 (408 Regras, Badges & Navegação J/K no Accordion, Semáforos Clicáveis, Baseline 1-Clique, Retorno de Foco, Mapa de Terceiros LGPD & Vulnerabilidades Críticas)

- **20 novas regras (`388` → `408` regras catalogadas)** com mapeamento EN 301 549 4.2, exemplos Antes/Depois e confiança:
  - **7 regras DOM/CSS de acessibilidade, Top Layer e implementação** (`src/analyzers/implementation-quality-v15-rules.ts`): `a11y-popover-or-dialog-top-layer-misuse`, `a11y-responsive-table-role-lost`, `usability-nested-form-or-button-missing-type`, `usability-viewport-unit-font-lock`, `usability-placeholder-indistinguishable-from-value`, `usability-broken-internal-anchor-link` e `a11y-aria-owns-invalid-or-circular`.
  - **3 novas regras de cabeçalhos HTTP** (`src/analyzers/security-headers-analyzer.ts`): `security-header-csp-script-bypass-allowlist`, `security-header-debug-or-internal-disclosure` e `security-header-clear-site-data-or-vary-origin`.
  - **5 novas regras de segurança frontend/runtime** (`src/analyzers/security-frontend-v15-rules.ts`): `security-vulnerable-js-library-version` (OWASP A06 offline), `security-oauth-token-in-url-hash`, `security-insecure-meta-refresh-redirect`, `security-weak-js-frame-busting` e `security-sensitive-field-autocomplete-misconfig`.
  - **5 novas regras críticas no linter estático (`audit:lint`)** (`src/analyzers/source-security-v15-linter.ts`): `src-ssrf-dynamic-fetch-url`, `src-path-traversal-fs-join`, `src-command-injection-exec`, `src-jwt-decode-without-verify` e `src-insecure-tls-reject-unauthorized`.
- **Validação prática e privacidade (LGPD)**:
  - **Teste Ativo de Retorno de Foco (`🔄 Retorno Foco`)** em `src/analyzers/return-focus-auditor.ts` + banner `buildReturnFocusBanner`.
  - **Modal Mapa de Terceiros & Privacidade (LGPD) (`🌐 Terceiros & LGPD`)** em `src/analyzers/third-party-privacy-analyzer.ts` e `src/ui/panel-privacy-modal.ts` (lista domínios externos, falta de SRI, pixels `≤2×2px` e somente nomes de cookies JS).
- **Simplicidade de uso (Painel, DevTools `15.0.0` e Portal)**:
  - **Mini-indicadores nos títulos fechados do Accordion** (`🔴`/`🟡` severidade, `⚡` correção 1-clique e `✓` revisado) + **navegação `J`/`K` e `↑`/`↓`** abrindo o próximo card, fechando o anterior e destacando no HTML.
  - **3 Semáforos clicáveis (`WCAG` · `UX` · `SEC`)**, **pílula `👁️ Na tela (N)`**, **Baseline 1-clique (`📸 Baseline`)** e **`🤖 Prompt IA (grupo)`** na visão _Por componente_.

## O que há de novo na v14.0 (388 Regras, Cards em Accordion Exclusivo, Explorador Clicável com Antes/Depois, Sandbox Lado a Lado, Trilha de Foco, Ordem DOM × Visual & Gradientes Multi-Stop)

- **Cards compactos em Accordion Exclusivo** no Painel Flutuante e na extensão Chrome DevTools: cada problema inicia recolhido exibindo apenas o **título clicável**; ao clicar, **destaca o erro no HTML**, abre aquele card e **fecha automaticamente todos os outros**.
- **19 novas regras (`369` → `388` regras catalogadas)** com mapeamento EN 301 549 4.2, exemplos Antes/Depois e confiança:
  - **8 regras DOM/CSS de usabilidade, acabamento e ARIA** (`src/analyzers/implementation-quality-v14-rules.ts`): `usability-tabindex-zero-on-non-interactive`, `usability-textarea-resize-disabled`, `usability-bloated-base64-inline-image`, `usability-insecure-http-link-on-https-page`, `usability-broken-svg-use-reference`, `usability-missing-mobile-inputmode-or-autocapitalize`, `usability-form-double-submit-risk` e `a11y-progress-or-meter-missing-label`.
  - **3 novas regras de cabeçalhos HTTP** (`src/analyzers/security-headers-analyzer.ts`): `security-header-csp-report-only-without-enforced`, `security-header-cookie-samesite-none-or-excessive-age` e `security-header-cross-domain-policy-missing`.
  - **4 novas regras de segurança frontend e privacidade DOM** (`src/analyzers/security-frontend-v14-rules.ts`): `security-cross-origin-form-exfiltration`, `security-deprecated-document-domain-or-window-name`, `security-preload-script-missing-crossorigin-or-sri` e `security-possible-browser-fingerprinting-script`.
  - **4 novas regras no linter estático (`audit:lint`)** (`src/analyzers/source-security-v14-linter.ts`): `src-document-domain-or-window-name-sink`, `src-fetch-credentials-include-dynamic-url`, `src-template-sql-or-xpath-injection` e `src-clipboard-read-without-user-gesture`.
- **Validação prática de acessibilidade**:
  - **Trilha Visual de Foco ao Vivo (últimos 5 elementos focados)** em `src/ui/focus-live-tracker.ts` e `src/ui/overlay-renderer.ts` (`renderFocusTrail`).
  - **Sobreposição Visual DOM × Ordem Visual (WCAG 1.3.2)** (`renderVisualOrderMismatches`).
  - **Pior contraste em gradientes multi-stop + sugestão de _scrim_** (`extractAllGradientStopColors`, `evaluateWorstGradientContrast` em `src/analyzers/color-math.ts`).
- **Simplicidade de uso (Portal, Estrutura e Resumo PR)**:
  - **Portal `dist/index.html`**: Explorador de Regras clicável (`<details class="explorer-rule-item">`) com impacto humano, eMAG e Antes/Depois; Sandbox lado a lado (`.sandbox-split`) com auto-save em `localStorage` e botão `♻️ Restaurar rascunho`.
  - **Destaque bidirecional ao passar o mouse / focar na aba Estrutura** e botão **`📋 Resumo PR`** (`formatLiveFixesAsPrSummary`) no banner de correções ao vivo.

## O que há de novo na v13.0 (369 Regras, Modo Negócio, Cartão Evidência, Filtro 1-Clique, Conversor JSON/Diff MD no Portal, Reflow Diff, Contraste Hover/Selection, Checklist APG & Simulador H1–H6)

- **20 novas regras (`349` → `369` regras catalogadas)** com mapeamento EN 301 549 4.2, exemplos Antes/Depois e confiança:
  - **8 regras DOM/CSS de usabilidade, acabamento e ARIA** (`src/analyzers/implementation-quality-v13-rules.ts`): `usability-details-missing-summary`, `usability-touch-action-blocks-scroll-or-zoom`, `usability-missing-color-scheme-for-dark-theme`, `usability-smooth-scroll-ignores-reduced-motion`, `usability-extreme-z-index-layering`, `usability-missing-charset-or-duplicate-viewport`, `usability-oversized-inline-svg-bloat` e `a11y-aria-roledescription-or-keyshortcuts-misuse`.
  - **3 novas regras de cabeçalhos HTTP** (`src/analyzers/security-headers-analyzer.ts`): `security-header-cookie-missing-host-prefix`, `security-header-csp-missing-hardening-directives` e `security-header-permissions-policy-wildcard`.
  - **5 novas regras de segurança frontend e privacidade DOM** (`src/analyzers/security-frontend-v13-rules.ts`): `security-iframe-excessive-allow-permissions`, `security-mixed-passive-content`, `security-unsafe-file-upload-accept`, `security-otp-input-missing-safeguards` e `security-dangerous-data-or-blob-url`.
  - **4 novas regras no linter estático (`audit:lint`)** (`src/analyzers/source-security-v13-linter.ts`): `src-postmessage-missing-origin-check`, `src-dynamic-script-or-iframe-injection`, `src-insecure-random-for-security-token` e `src-storage-or-cookie-sensitive-write`.
- **Validação prática de acessibilidade**:
  - **Detector automático de quebra no Reflow (320px / 200% / 400%)** em `src/ui/viewport-simulator.ts` (controles ocultos/fora da área + sobreposições + `reflowSummary`).
  - **Contraste em `:hover`, `:active` e `::selection`** em `src/analyzers/focus-state-contrast-scanner.ts`.
  - **Checklist passo a passo de teclado APG por widget** (`buildApgStepChecklist` em `src/analyzers/aria-apg-keyboard-auditor.ts`, exibido em `buildDynamicStateBanner`).
  - **Simulador de sumário `H1–H6` ao vivo** (`evaluateSimulatedHeadingOutline` e seletores inline na aba Estrutura em `src/ui/panel-structure-renderer.ts`).
- **Simplicidade de uso (Painel, Portal e DevTools `13.0.0`)**:
  - **Persona `Gestor` com visão de negócio**, **botão `📋 Evidência` (Markdown Jira/GitHub/GLPI/SEI)**, **filtro `⚡ Só 1-clique`** e **barra de progresso da sessão (`X/Y`)**.
  - **Portal `dist/index.html` (`Comparar & Converter`)**: filtro por categoria e botão `📋 Copiar Diff (MD)` no comparador de 2 JSONs + **Conversor de Relatório JSON** 100% client-side (Resumo Executivo, CSV Jira/Azure, VPAT Markdown e Plano de Ação).

## O que há de novo na v12.0 (349 Regras, Portal em Abas + Comparador JSON, Checkup 1-Clique, Raio-X de Elemento, Atalhos SR, Heatmap 2.5.8 & Paridade DevTools)

- **22 novas regras (`327` → `349` regras catalogadas)** com mapeamento EN 301 549 4.2, exemplos Antes/Depois e confiança:
  - **8 regras DOM/CSS de usabilidade, performance percebida e carga cognitiva** (`src/analyzers/implementation-quality-v12-rules.ts`): `usability-undefined-css-custom-property`, `usability-font-display-missing-foit`, `usability-lazy-image-above-the-fold`, `usability-excessive-dom-size-or-depth`, `usability-nested-scroll-container-trap`, `usability-ambiguous-date-or-currency-format`, `usability-long-form-without-draft-or-leave-guard` e `usability-wall-of-text-cognitive`.
  - **4 novas validações de cabeçalhos HTTP** (`src/analyzers/security-headers-analyzer.ts`): `security-header-cors-wildcard-credentials`, `security-header-sensitive-cache-control` (considerando `hasSensitiveForm` no browser/crawler), `security-header-coop-corp-missing` e `security-exposed-sourcemap`.
  - **5 novas regras de segurança frontend e privacidade DOM/URL** (`src/analyzers/security-frontend-v12-rules.ts`) com mascaramento obrigatório de PII (`src/utils/secret-masking.ts`): `security-open-redirect-url-param`, `security-pii-in-url-or-title`, `security-third-party-script-on-sensitive-page`, `security-insecure-websocket-ws` e `security-dom-clobbering-or-unsafe-base` (além de detecção de `//# sourceMappingURL=` em scripts inline).
  - **5 novas regras no linter estático (`audit:lint`)** (`src/analyzers/source-security-v12-linter.ts`): `src-prototype-pollution-sink`, `src-open-redirect-location`, `src-unsafe-url-protocol`, `src-unsafe-regex-redos` e `src-insecure-websocket`.
- **Validação prática de acessibilidade**:
  - **Simulador de Atalhos Reais de Leitor de Tela (`H`, `L`, `B`, `D`, `F`, `T`, `G` + `Shift` para voltar)** em `src/ui/narrator-controller.ts` com barra de chips e contadores no HUD do Narrador.
  - **Mapa Visual de Alvos de Toque 3-Níveis + Linhas de Espaçamento (WCAG 2.5.8 / 2.5.5)** em `src/ui/overlay-renderer.ts` (vermelho `<24px`, âmbar `24–43px`, verde `≥44px` + conectores vermelhos quando pares com alvo `<24px` violam espaçamento mínimo).
  - **Detector de Perda de Foco em SPAs e Salto Brusco de Scroll** em `src/ui/focus-live-tracker.ts` (`MutationObserver` + delta de `scrollY`).
- **Simplicidade de uso na interface (Painel, Portal e DevTools)**:
  - **Botão `🚀 Checkup 1-Clique` + Cartão Executivo Unificado** (`src/ui/executive-checkup-runner.ts`, `buildExecutiveCheckupBanner`): consolida notas WCAG · UX · SEG, Skip-Links, Contraste de Foco, Galeria de Formulários, Modal Aberto e Top 3 bloqueadores clicáveis.
  - **Raio-X Consolidado de 1 Elemento** (`src/analyzers/element-xray-inspector.ts`) integrado ao `buildInspectorBanner` (toque, contraste, foco, issues do nó e notas de segurança).
  - **Portal `dist/index.html` com abas acessíveis (`role="tablist"`)**, **Comparador Visual de 2 Relatórios JSON** (`#portal-compare-section`, 100% client-side) e **link compartilhável do Sandbox** (`#sandbox-share-btn` / `#sandbox=...`).
  - **Paridade na Extensão Chrome DevTools** (`extensions/chrome-devtools/` `12.0.0`): `🚀 Checkup 1-Clique`, `📊 Raio-X Tabelas`, `🎯 Contraste Foco`, `🧩 Por componente` e `✓ Revisado` + `Ocultar revisados (N)`.

## O que há de novo na v11.1 (Banners de Modal/Foco/Movimento, Agrupamento por Componente, Revisado, Mais Usadas, Sandbox Escopado & Headers no Crawler)

- **Banners visuais sempre visíveis** no painel para **`🪟 Modal Aberto`**, **`🎯 Contraste de Foco`** e **`Reduzir Movimento`** (`src/ui/panel-banners.ts`, `src/ui/panel-chrome.ts`, `src/index.ts`).
- **Triagem mais rápida e clara**: visão **`🧩 Por componente`** (`renderComponentGroupedIssuesList`), status **`✓ Revisado`** + **`Ocultar revisados (N)`** nos cards/filtros (separado de supressões `.a11yrc.json`) e faixa **`⭐ Mais usadas`** automática na toolbar (`src/ui/panel-toolbar-builder.ts`).
- **Integração completa**: **`🌙 Dark Mode`** conectado na `🧪 Matriz Rápida`, escopo automático real no **Sandbox do Portal** (`setScopeElement` / `__wcagInitialScopeElement`), **cabeçalhos HTTP de segurança no crawler** (`scripts/url-crawler.ts`) e estilos claro/escuro completos em `src/ui/styles.ts`.

## O que há de novo na v11.0 (Segurança Frontend & Headers HTTP, 40 Novas Regras, Modal Aberto, Galeria Forms, Raio-X Tabelas, Contraste de Foco, UI Simplificada & Explorador de Regras)

- **Segurança Frontend & Privacidade (OWASP / ASVS / LGPD)** com categoria `'security'` e **`securityScore` (0–100, A–F)** separados (sem penalizar a nota WCAG nem quebrar CI Gates existentes) e **mascaramento obrigatório** de qualquer possível segredo/token/cookie (`src/utils/secret-masking.ts`):
  - **11 regras DOM/HTML/Runtime** (`src/analyzers/security-frontend-rules.ts`): `security-insecure-form-action`, `security-password-in-get-form`, `security-third-party-script-missing-sri`, `security-iframe-missing-sandbox`, `security-inline-event-handler-csp`, `security-sensitive-data-in-dom-or-url`, `security-sensitive-data-in-web-storage`, `security-weak-meta-csp-or-referrer`, `security-form-missing-csrf-hint`, `security-mixed-active-content` e `security-unsafe-referrer-or-opener-link`.
  - **7 validações de cabeçalhos HTTP** (`src/analyzers/security-headers-analyzer.ts`), integradas ao Playwright/Puppeteer e à extensão Chrome DevTools: `security-header-csp-missing-or-weak`, `security-header-hsts-missing-or-weak`, `security-header-clickjacking-missing`, `security-header-nosniff-missing`, `security-header-referrer-or-permissions-missing`, `security-header-cookie-flags-missing` e `security-header-server-tech-disclosure`.
  - **Flags CLI e `.a11yrc.json`**: `includeSecurity`, `minSecurityScore`, `maxSecurityIssues`, `--min-security-score` e `--max-security-issues`.
- **11 novas regras de Usabilidade/Implementação + 11 novas regras no Linter Estático (`327` regras totais)**:
  - **9 regras DOM/CSS** (`src/analyzers/implementation-quality-v11-rules.ts`): `usability-paste-blocked-on-input`, `usability-broken-sticky-by-ancestor-overflow`, `usability-checkbox-radio-label-not-clickable`, `usability-duplicate-accesskey`, `usability-image-missing-dimensions-cls`, `usability-100vh-mobile-clipping`, `usability-file-input-missing-constraints`, `usability-dev-url-leaked-in-assets` e `usability-spa-nav-blocks-new-tab`.
  - **2 regras runtime**: `usability-stuck-loading-indicator` (`RuntimeHealthMonitor.scanStuckLoadingIndicators`) e `usability-ephemeral-alert-too-fast` (`LiveRegionInspectorController`).
  - **11 regras estáticas** (`src/analyzers/source-security-and-v11-linter.ts`): 7 de segurança (`src-dangerous-html-injection`, `src-eval-or-dynamic-code`, `src-postmessage-wildcard-origin`, `src-hardcoded-secret-or-token`, `src-iframe-unsafe-sandbox`, `src-third-party-script-no-sri`, `src-password-get-form`) + 4 de usabilidade (`src-paste-blocked`, `src-hover-only-css`, `src-user-select-none`, `src-duplicate-accesskey`), além de **6 novos auto-fixes 1-clique**.
- **Validação prática de acessibilidade**: **`🪟 Modal Aberto`** (`src/analyzers/active-modal-auditor.ts`), **`📝 Galeria de Formulários`** (`src/analyzers/form-gallery-analyzer.ts`, `src/ui/panel-form-gallery.ts`), **`📊 Raio-X de Tabelas`** (`src/analyzers/table-xray-analyzer.ts`, `src/ui/panel-table-xray.ts`), **`🎯 Contraste de Foco`** (`src/analyzers/focus-state-contrast-scanner.ts`), **`🌙 Dark Mode do Site`** na `🧪 Matriz Rápida` (5 modos), verificação real de **`prefers-reduced-motion`** (`src/ui/reduced-motion-verifier.ts`) e simulação **`📱 Teclado Mobile (360×380)`** (`src/ui/viewport-simulator.ts`).
- **Interface e Portal simplificados**: bloco `Testar & Simular` subdividido em 3 subgrupos com filtro de ferramentas, sugestão automática do tipo de página (`detectDominantPageType`), pacote `🛡️ Segurança Frontend`, busca com `<datalist>` dinâmico + `categoria:` + sinônimos leigos, agrupamento por padrão de componente (`groupIssuesByComponent`), status `Revisado` separado de supressões, **Explorador Pesquisável de Regras**, **Gerador CLI parametrizável** e **Sandbox com resumo inline e preset `Segurança`** no `dist/index.html`.

## O que há de novo na v10.0 (Pacotes por Página, Reproduzir em 30s, Mapa Anotado, Calibração .a11yrc.json, Tour 5 Passos, Formatos Tolerantes, Timers de Sessão, Idioma Real & 10 Novas Regras)

- **10 novas regras (`287` regras catalogadas)** com mapeamento EN 301 549 4.2, exemplos Antes/Depois e confiança:
  - **9 regras DOM/CSS de usabilidade e implementação** (`src/analyzers/implementation-quality-v10-rules.ts`): `usability-ambiguous-repeated-button-names`, `css-hover-only-reveal-no-focus`, `usability-placeholder-lorem-ipsum-content`, `usability-generic-document-title`, `usability-restrictive-maxlength`, `usability-text-selection-or-copy-blocked`, `usability-scroll-jacking`, `usability-oversized-image-asset` e `usability-empty-table-without-message`.
  - **1 regra de idioma real vs `<html lang>`** (`src/analyzers/content-language-mismatch-rule.ts`): `html-lang-content-mismatch`.
  - **4 novos auto-fixes 1-clique** (`src/ui/live-fix-draft-builder.ts`) para `user-select: none`, `scroll-snap-type: mandatory`, `html-lang-content-mismatch` e `maxlength` restritivo.
- **Validação prática**: **Teste de Formatos Tolerantes (`🧪 Formatos`)** (`src/analyzers/tolerant-format-tester.ts`) e **Detector de Timers de Sessão em tempo de execução (WCAG 2.2.1)** (`src/ui/session-timer-detector.ts`).
- **Simplicidade de uso na interface**: **Pacotes por Tipo de Página** (`Formulário/Login`, `Listagem/DataGrid`, `Artigo/Notícia`, `Home/Portal` em `src/ui/page-type-presets.ts`), **"Como reproduzir (30s)"** nos cards (`src/analyzers/reproduction-steps-builder.ts`), **Mapa Anotado da Página Inteira (PNG/SVG)** (`src/ui/annotated-page-screenshot.ts`), **Calibração de Falsos Positivos (`.a11yrc.json`)** (`src/analyzers/suppression-calibrator.ts`, `src/ui/panel-suppression-calibrator.ts`) e **Tour de Primeiro Uso (5 passos)** (`src/ui/panel-onboarding-tour.ts`).
- **Manutenção e código mais enxuto**: removido código morto e consolidados utilitários compartilhados (`src/analyzers/route-storage.ts`, `src/utils/text-format.ts`, `src/analyzers/implementation-quality-shared.ts` e `src/dom/text-clipping.ts`), reduzindo 416 linhas nos arquivos existentes em `src/` e ~4 KB no bundle principal (~14 KB no portal).

## O que há de novo na v9.9 (Galeria Alt, Matriz da Paleta, Pílula Minimizada, Atalhos J/K/H/F/X/C, Preset da Equipe, Skip-Link Real, +35%/RTL, Lab aria-live, WCAG 1.4.1 & 16 Novas Regras)

- **16 novas regras (`277` regras catalogadas)** com mapeamento EN 301 549 4.2, exemplos Antes/Depois e confiança:
  - **9 regras DOM/CSS de usabilidade e implementação** (`src/analyzers/implementation-quality-v99-rules.ts`): `usability-clickable-table-row-no-keyboard`, `usability-reset-button-near-submit`, `usability-negative-tabindex-on-visible-cta`, `usability-empty-or-self-reload-link`, `usability-readonly-styled-as-editable`, `usability-select-single-or-huge-unsearchable`, `usability-form-missing-submit-control`, `usability-modal-behind-fixed-header` e `usability-sticky-footer-obscures-controls`.
  - **1 regra global WCAG 1.4.1 em controles de UI** (`src/analyzers/ui-color-distinction-rule.ts`): `ui-state-color-only-distinction` (abas ativas, campos inválidos e badges de status diferenciados apenas por cor).
  - **6 regras estáticas no linter (`audit:lint`)** (`src/analyzers/source-a11y-linter-rules.ts`): `src-autocomplete-off`, `src-number-input-identifier`, `src-malformed-href`, `src-invalid-input-constraints`, `src-unsafe-target-blank` e `src-fixed-width-embed`.
  - **4 novos auto-fixes 1-clique** (`src/ui/live-fix-draft-builder.ts`) para `tabindex="-1"`, links vazios/auto-reload, linhas clicáveis e campos `readonly`.
- **Simplicidade de uso na interface**: **Galeria Visual de Mídias & Alt Texts** (`src/ui/panel-media-gallery.ts`), **Pílula Flutuante Minimizada** com semáforo e atalhos rápidos (`src/ui/panel-chrome.ts`), **Atalhos `J/K/H/F/X/C` no Modo Foco** (`src/ui/panel-renderer.ts`, `src/ui/panel-issue-stepper.ts`) e **Exportar/Importar Preset da Equipe** em JSON único (`src/ui/team-config-preset.ts`).
- **Validação prática de acessibilidade**: **Verificador Real de Skip-Link** (`src/analyzers/skip-link-verifier.ts`), **Simulador de Expansão +35% & RTL** (`src/ui/text-expansion-rtl-simulator.ts`), **Matriz Visual da Paleta (WCAG + APCA)** (`src/analyzers/page-palette-matrix.ts`, `src/ui/panel-palette-matrix.ts`) e **Laboratório interativo de `aria-live`** (`src/ui/live-region-inspector.ts`).

## O que há de novo na v9.8 (Trilha 4 Passos, Mapa por Região, Histórico com Delta, Tema Escuro, Sem CSS, Matriz Rápida, @media print, AccName 1.2 & 9 Novas Regras)

- **9 novas regras de usabilidade e erros reais de implementação (`261` regras catalogadas)** (`src/analyzers/implementation-quality-v98-rules.ts`): `usability-serialization-glitch-value`, `usability-invalid-input-constraints`, `usability-invisible-click-blocker-overlay`, `usability-hidden-internal-anchor-target`, `usability-crowded-interactive-targets`, `usability-autocomplete-off-blocks-autofill`, `usability-fixed-width-unresponsive-embed`, `usability-download-link-missing-hint` e `usability-duplicate-interactive-id` — com 5 novos auto-fixes 1-clique.
- **Simplicidade de uso**: **Trilha "Auditoria Completa em 4 Passos"** (`src/ui/panel-guided-workflow.ts`), **Mapa clicável por região** (`src/ui/panel-region-heatmap.ts`), **Histórico automático com delta e sparkline SVG** (`src/analyzers/route-audit-history.ts`), **`📤 Copiar resumo curto` / `🤖 Prompt IA`** (`src/exporters/quick-share-exporter.ts`) e **Tema Escuro automático/alternável** no painel, extensão e portal.
- **Validação prática de acessibilidade**: **Simulador `🧱 Sem CSS`** (`src/ui/no-css-simulator.ts`), **`🧪 Matriz Rápida`** em 1 clique (`src/ui/quick-matrix-runner.ts`), **Verificador `@media print`** (`src/analyzers/print-media-auditor.ts`), **Origem detalhada do Nome Acessível (AccName 1.2)** (`src/dom/accessible-name.ts`) e detecção de **teclas de navegação bloqueadas** no `KeyboardSmokeTesterController`.

## O que há de novo na v9.7 (Semáforo de Prontidão, Modo Foco, Escopo por Região, Testador de Form, Raio-X de Estados, Undo/Redo & 10 Novas Regras)

- **10 novas regras de usabilidade e erros reais de implementação (`252` regras catalogadas)**:
  - **9 regras DOM/CSS** (`src/analyzers/implementation-quality-v97-rules.ts`): `usability-unrendered-template-or-i18n-key`, `usability-hidden-required-blocks-submit`, `usability-orphan-submit-or-broken-form-attr`, `usability-body-scroll-locked-no-modal`, `usability-number-input-for-identifier`, `usability-malformed-link-href`, `usability-placeholder-as-only-label`, `usability-unbreakable-text-overflow` e `usability-clipped-scrollable-container`.
  - **1 regra de runtime** (`src/analyzers/broken-asset-analyzer.ts`): `usability-broken-css-or-font-asset`, cruzando erros HTTP `4xx/5xx` contra `background-image`, folhas `<link rel="stylesheet">` e fontes web (no painel, Playwright e extensão Chrome DevTools).
- **Simplicidade de uso e triagem acelerada**:
  - **Semáforo de Prontidão** (`🔴 Bloqueada` / `🟡 Com ressalvas` / `🟢 Pronta`) em tempo real no painel, no relatório HTML exportado e na extensão Chrome DevTools (`src/ui/panel-readiness.ts`).
  - **Modo Triagem em Foco (1 card por vez)** no stepper com navegação direta, correção e descarte de falso positivo.
  - **Escopo rápido por região** (`📍 Página inteira ▾`) na mini-barra fixa para isolar landmarks, formulários ou modais em 1 clique (`src/ui/panel-region-scope.ts`).
  - **Densidade reduzida no modo `Simples`**: operadores de busca sob demanda (`Operadores ▾` / foco na busca) e abas secundárias recolhíveis (`Mais (4) ▾`) preservando todas as 8 abas ARIA.
  - **Histórico `Ctrl+Z` / `Ctrl+Y` e Diff colorido inline** nas edições HTML/CSS ao vivo (`src/ui/live-html-preview.ts`, `src/ui/panel-card-interactive-tools.ts`).
- **Validação prática de acessibilidade**:
  - **Testador Interativo de Validação de Formulário (`🧪 Testar Form`)** sem envio HTTP real (`src/analyzers/form-validation-tester.ts`).
  - **Raio-X de Estados (`Repouso × :hover × :focus-visible`)** + **`📋 Prévia fala (5)`** silenciosa no banner do inspetor (`src/ui/element-state-inspector.ts`).
  - **Zonas Mortas de Teclado** (`⌨ Sem Tab` tracejado roxo) na camada `Ordem Tab` (`src/ui/overlay-renderer.ts`).
  - **Slider de Scrim/Gradiente escuro** no sintonizador de contraste para texto sobre imagens (`src/ui/live-contrast-tuner.ts`).
  - **Assinatura resiliente para SPAs** (`src/analyzers/issue-fingerprint.ts`) em supressões e comparações de relatórios.
- **Auto-fixes 1-clique, Sandbox HTML+CSS e Extensão DevTools v9.7**: 7 novos patchers automáticos, 3 novos campos rápidos (com chips de `<form id>`), Sandbox com CSS sanitizado + 5 presets em `dist/index.html` e paridade no Chrome DevTools.

## O que há de novo na v9.6 (Auto-Fix 1-Clique, Segurar p/ Original, Sandbox HTML, Relatórios com Personas, Estrutura Interativa & 9 Novas Regras)

- **9 novas regras de usabilidade e erros reais de implementação (`242` regras catalogadas)**:
  - **7 regras DOM/CSS** (`src/analyzers/implementation-quality-v96-rules.ts`): `usability-duplicate-form-field-name`, `usability-broken-svg-zero-size`, `usability-password-no-visibility-toggle`, `usability-input-generic-text-type`, `usability-tiny-font-size`, `usability-long-all-caps-text` e `usability-infinite-css-animation`.
  - **1 regra comportamental** (`src/analyzers/dynamic-state-auditor.ts`): `usability-modal-missing-background-inert` (detecta modal não nativo aberto sem `inert`/`aria-hidden` no conteúdo de fundo).
  - **1 regra de "botão morto"** (`src/analyzers/dead-button-analyzer.ts`): `usability-dead-button-no-listener`, alimentada por CDP `DOMDebugger.getEventListeners` no runner Playwright (`scripts/browser-adapters.ts` / `scripts/browser-audit-runner.ts`) e por `getEventListeners(el)` na extensão Chrome DevTools — com proteção contra falsos positivos de React/Vue/Angular e atributos declarativos.
- **Auto-fix em 1 clique e Campos Rápidos inteligentes (`src/ui/live-fix-draft-builder.ts`, `src/ui/live-quick-fields.ts`)**:
  - 13 novos patchers HTML/CSS determinísticos cobrindo regras v9.4/v9.5/v9.6 (`usability-button-missing-type-in-form`, `usability-unsafe-blank-or-mixed-content`, `usability-mask-maxlength-conflict`, `usability-truncated-text-no-tooltip`, `usability-broken-or-distorted-image`, `usability-false-affordance-pointer`, `usability-interactive-control-obscured`, `usability-horizontal-overflow-culprits`, `usability-dead-hash-link`, `usability-tiny-font-size`, `usability-long-all-caps-text`, `usability-infinite-css-animation` e `usability-input-generic-text-type`).
  - Campos rápidos com `<datalist>` e chips dinâmicos de `id`s reais da página (`usability-label-for-broken` e `usability-broken-internal-anchor`), `inputmode` clicável, erro específico e `aria-describedby` (`usability-formatted-input-missing-hint`).
- **Comparador "Segurar p/ original (Alt)"**: suspende temporariamente edições HTML/CSS, prévias de cor e marcações do overlay enquanto pressionado (botão `👁️ Segurar p/ original` ou tecla `Alt`), reaplicando tudo instantaneamente ao soltar (`LiveHtmlPreviewController`, `LiveColorPreviewController`, `VisualOverlayRenderer`).
- **Aba `Estrutura` turbinada (`src/ui/panel-structure-renderer.ts`, `src/ui/structure-visual-order.ts`)**: busca sem acentos, filtro `⚠ Só com problema`, correções inline (`⚡ Virar H{N}` e `✏️ Nomear`) e nova visão `🔀 Visual × DOM` para detectar `flex-direction: *-reverse` e `CSS order` fora de sequência.
- **Relatório HTML exportado mais acionável (`src/exporters/report-html-template.ts`, `src/exporters/report-html-assets.ts`)**: busca sem acentos, filtros de **Persona** (`Todos`, `Dev`, `Conteúdo`, `Gestor`), modo **`📄 Resumo Executivo (1 pág.)`** otimizado para impressão/PDF e botão **`📋 Copiar tarefa`** (Markdown) em cada ocorrência.
- **Portal `dist/index.html` v9.6 (`scripts/portal-template.ts`)**: guia **"Qual modo usar?"** com gerador de comando CLI, **Sandbox "Cole seu HTML e audite agora"** (sanitizado contra `<script>`/`on*`) e **Seção 7 (`Implementação`)** demonstrando as falhas da v9.5 e v9.6.
- **Extensão Chrome DevTools v9.6**: paridade de `👁️ Segurar p/ original`, `👁️ Ver página limpa` / `👁️ Desmarcar`, títulos clicáveis no modo agrupado (`Dev`) com ações em lote, detecção real de botão morto via `getEventListeners`, chips dinâmicos nos campos rápidos e busca/`Só com problema` na aba `Estrutura`.
- **Limpeza da barra superior (`src/ui/panel-renderer.ts`)**: removido o botão redundante `⤢ Ampliar erros` / `⤡ Mostrar filtros` da primeira barra de seção, já que o controle equivalente permanece dentro da própria área de filtros/ferramentas.

## O que há de novo na v9.5 (Personas, UI sem Duplicação, Raio-X ao Vivo, Diff de Simuladores, Jornada, Runtime Health & 14 Novas Regras)

- **UI simplificada, Personas e sem duplicação**:
  - Seletor de **Persona** (`Padrão`, `Dev`, `QA`, `Conteúdo`, `Gestor`) em 1 clique no painel e na extensão Chrome DevTools (`src/ui/panel-persona.ts`).
  - Removida a duplicação de `Revalidar`, `Inspecionar` e `Exportar` entre a mini-barra fixa e a barra recolhível; `inspectedSummary` e banners ativos ficam sempre visíveis fora de `Estado da sessão (N)`.
  - **Extensão Chrome DevTools v9.5**: cabeçalho enxuto (`Auditar`, `Abrir Overlay`, `Persona`, `Simples/Avançado`, `⚡ Pacotes ▾`, `⌘K`, `⋯ Mais ▾`) e `Filtros avançados (N)` recolhível.
- **Raio-X ao Vivo no `⌖ Inspecionar` e Minimapa lateral (`src/ui/overlay-minimap.ts`)**: tooltip compacto junto ao cursor exibindo `<tag>/role`, nome acessível, contraste `WCAG/APCA`, tamanho `W×H` e nº de alertas, além de botão **`🔎 Ver erros deste elemento`** e minimapa vertical de erros na borda oposta ao painel.
- **Busca avançada com negação (`-`), operadores clicáveis e Filtros Salvos**: novos prefixos `regiao:`, `tipo:`, `impacto:`, `confianca:` e `seletor:`, operador `-` (ex.: `-regiao:rodape`), chips rápidos e persistência de filtros favoritos em `localStorage`.
- **Validação guiada e diagnóstico em tempo real**:
  - **Projeção ao vivo da nota** (`WCAG 72 → 86 (+14)`) e exportação de relatório HTML **Antes × Depois** (`src/ui/panel-live-projection.ts`).
  - **Diff de simuladores (`⚡ Auditar diferença`)** isolando apenas problemas novos sob `320px`, `Texto 200%`, `1.4.12`, `Alto Contraste` ou `Modo Escuro` (`src/ui/panel-simulator-diff.ts`).
  - **Passeio guiado de teclado (`🧭 Smoke Test 60s`)** no stack unificado de HUDs (`src/ui/keyboard-smoke-tester.ts`).
  - **Acumulador de Jornada Multi-Tela** com deduplicação de Template Global (`src/ui/session-journey-accumulator.ts`).
  - **Saúde de Runtime ao vivo** (`src/ui/runtime-health-monitor.ts` + `chrome.devtools.network.onRequestFinished` na extensão).
- **14 novas regras (`233` regras catalogadas)**:
  - **9 regras DOM/CSS** (`src/analyzers/implementation-quality-extra-rules.ts`): `usability-label-for-broken`, `usability-nested-or-broken-form`, `usability-broken-select-or-datalist`, `usability-mask-maxlength-conflict`, `usability-false-affordance-pointer`, `usability-icon-font-unloaded-tofu`, `usability-sticky-header-excessive-height`, `usability-horizontal-overflow-culprits` e `usability-unsafe-blank-or-mixed-content`.
  - **1 regra comportamental** (`src/analyzers/dynamic-state-auditor.ts`): `usability-dropdown-or-modal-clipped` (+ captura de `runtimeErrors` durante `Testar Estados`).
  - **4 regras estáticas no linter de código-fonte** (`src/analyzers/source-a11y-linter-rules.ts`): `src-button-missing-type-in-form`, `src-nested-form`, `src-dead-hash-link` e `src-label-for-missing-target`.

## O que há de novo na v9.4 (Correções v9.3, Stack de HUDs, Busca Inteligente & 7 Regras de Qualidade de Implementação)

- **Correções da v9.3**: filtros do portal de demonstração corrigidos (todas as `.demo-section` fechadas corretamente) + feedback em `Copiar Loader`; progresso ao vivo sincronizado em correções em lote e pelo popover na página (pausando `Auto SPA`); faixa `Ativos:` atualizada em tempo real e reset entre Pacotes; `Inspecionar` na aba Estrutura da extensão compatível com Shadow DOM (`>>>`) e iframes (`>>`).
- **Stack unificado de HUDs (`src/ui/hud-stack.ts`)**: Narrador, Monitor Live, Rastreador de Foco, Voz, Cortina de Tela e Tremor Motor agora empilham sem sobreposição no lado oposto ao painel.
- **Popover, Dropdowns e Paleta `Ctrl+K` reforçados**: popover de erro sempre acima do painel com clamp na viewport, `Esc`/clique fora e retorno de foco; dropdowns `Exportar` e `Pacotes` mutuamente exclusivos e sem corte lateral; paleta `Ctrl+K` com `role="combobox"`, `aria-activedescendant`, focus trap e restauração de foco.
- **Busca sem acentos com prefixos, `Na tela agora` e `Seguir foco`**: busca aceita múltiplos termos sem acentos e prefixos (`wcag:`, `regra:`, `nivel:`, `tag:`, `autofix:sim|nao`), novo filtro `👁️ Na tela agora`, modo `🎯 Seguir foco` (Tab → card) e sugestão automática de `scroll-margin-top`/`scroll-margin-bottom` quando o foco é coberto por header/footer fixo.
- **7 novas regras de qualidade de implementação e usabilidade (`219` regras catalogadas)**: `usability-interactive-control-obscured`, `usability-button-missing-type-in-form`, `usability-dead-hash-link`, `usability-truncated-text-no-tooltip`, `usability-broken-or-distorted-image`, `usability-disabled-submit-without-explanation` e `usability-sibling-visual-overlap` (reaproveitada em `Texto 200%` e `Espaçamento 1.4.12`).
- **Culpados de refluxo (`overflowCulprits`) e diagnóstico em runtime (`runtimeDiagnostics`)**: simulador de viewport destaca os elementos exatos que causam estouro horizontal; runner Playwright/Puppeteer captura erros de console, exceções `pageerror` e requisições HTTP `4xx/5xx`.
- **Paridade da extensão Chrome DevTools v9.4**: menu `⬇ Exportar ▾`, modo `Simples` / `Avançado`, stepper `Erro X de Y`, busca sem acentos com prefixos e paleta `Ctrl+K`.

## O que há de novo na v9.3 (Interface Simplificada, Validação Bidirecional, Pacotes de Teste & Paleta `Ctrl+K`)

- **Cards em 2 níveis (`Simples` / `Avançado`) e menu `⋯ Mais` (`src/ui/panel-issue-card.ts`)**: no modo `Simples` (padrão), cada card exibe apenas severidade/critério, título, ação recomendada, campo rápido/contraste e ações primárias; detalhes técnicos, impacto EN 301 549, snippet e Antes/Depois ficam em `Detalhes, impacto e exemplo`, e ações secundárias em `⋯ Mais`. O modo `Avançado` abre tudo por padrão.
- **Mini-barra fixa de ações essenciais (`src/ui/panel-quick-bar.ts`)**: mesmo com a barra de ferramentas recolhida, mantém `↻ Revalidar`, `⌖ Inspecionar`, `⬇ Exportar ▾` (dropdown único para todos os 10 formatos), `⚡ Pacotes ▾` e `⌘K` acessíveis em 1 clique.
- **Filtros progressivos (`src/ui/panel-filter-bar.ts`)**: mantém busca, categorias e severidade sempre visíveis, agrupando filtros secundários (níveis A/AA/AAA, Editor de Conteúdo, agrupar, só novos, fixar base, deficiência e confiança) em `Filtros avançados (N)`.
- **Abas roláveis, painel redimensionável e preferências persistidas (`src/ui/panel-layout-preferences.ts`)**: abas horizontais sem aperto, alça de redimensionamento na borda lateral, botão `↔` (`470px` ↔ `660px`) e persistência de dock, largura, modo e seções recolhidas no `localStorage`.
- **Interação bidirecional Página ↔ Painel (`src/ui/overlay-renderer.ts`)**: hover/foco no card destaca o elemento na página (`.hover-box`); clicar no marcador `.issue-tag` na página abre um popover com resumo, `⚡ Corrigir` / `↩ Desfazer` e `Ver no painel`.
- **Navegação passo a passo nos erros (`src/ui/panel-issue-stepper.ts`)**: barra `Erro X de Y` com `←`, `→` (`Alt+←` / `Alt+→`), `🎯 Focar` e `⚡ Corrigir` para validar toda a lista filtrada sem perder o contexto.
- **Pacotes de teste em 1 clique & faixa de `Simuladores Ativos`**: presets prontos para **Teclado**, **Baixa Visão**, **Leitor de Tela** e **Revisão de Conteúdo**, além de faixa com chips removíveis e botão `Desligar tudo` quando houver simulações/camadas ativas.
- **Progresso ao vivo, `Ocultar já corrigidos` e correção em lote por regra**: faixa superior mostra `✓ X/Y validado(s) ao vivo` com filtro para esconder cards aprovados; visão **Agrupar por regra** ganha `⚡ Corrigir todas (N×)`.
- **Paleta Rápida (`Ctrl+K`) e Guia de Atalhos (`?`) (`src/ui/panel-command-palette.ts`)**: busca sem acentos para acionar qualquer aba, simulador, pacote ou exportação pelo teclado e modal de atalhos rápidos.
- **Portal de demonstração v9.3 (`scripts/portal-template.ts`)**: onboarding visual em 3 passos, opções técnicas (Loader e Snippet IIFE) recolhidas em `<details>` e filtros por cenário na intranet simulada.

## O que há de novo na v9.2 (Correção em 1 Clique, Revalidação Instantânea, Contraste, Playwright, Patches `.diff` & Anexos)

- **Correção ao vivo simplificada (`⚡ Corrigir` / `↩ Desfazer` / `✏️ HTML` / lote)**: aplica correções confiáveis direto na página em 1 clique sem abrir editor, permite ajuste manual com aplicação automática ao digitar (`400 ms` ou `Ctrl+Enter`) e oferece faixa superior com `⚡ Aplicar N automática(s)`, `Copiar alterações` (Markdown), `Copiar .diff`, `Baixar .json` e `Restaurar tudo`.
- **Revalidação instantânea por elemento (`src/ui/live-rule-verifier.ts`)**: logo após corrigir ou editar um item, reexecuta apenas a regra daquele card e exibe `✓ Passou na regra` ou `✗ Ainda falha` em tempo real sem reauditar a página inteira.
- **Campos rápidos por atributo (`src/ui/live-quick-fields.ts`)**: para regras simples (`alt`, `aria-label`, `title`, `lang`, `<title>`, texto de link/título, `autocomplete` e `<label>`), exibe um input inline direto no card (com chips como `Decorativa (alt="")`, `pt-BR`, `en`, `es`) que aplica automaticamente ao digitar.
- **Seletor/slider interativo de contraste ao vivo (`src/ui/live-contrast-tuner.ts`)**: nos cards de contraste, botão `🎨 Contraste` com color pickers de texto/fundo, slider de luminosidade, atalhos `Auto AA` / `Auto AAA` e leitura imediata de razão WCAG (`AA`/`AAA`) e `APCA Lc`.
- **Gravador de jornada de teclado para Playwright (`src/ui/keyboard-journey-recorder.ts`)**: botão `⏺ Gravar Teclado` que registra `Tab`, `Shift+Tab`, `Enter`, `Space`, `Escape`, setas e `Home`/`End` e exporta um teste `*.spec.ts` com asserções de foco e estados ARIA.
- **Patch `.diff` unificado e CLI `audit:patch` (`src/exporters/source-patch-exporter.ts`, `scripts/cli/patch-handler.ts`)**:
  ```bash
  npm run audit:patch -- --fixes correcoes-acessibilidade.json --root ./src --out-diff correcoes.diff
  npm run audit:patch -- --fixes correcoes-acessibilidade.json --root ./src --apply
  ```
- **Auditoria de anexos e mídia em 1 clique (`src/ui/page-attachments-auditor.ts`)**: botão `📎 Anexos` no painel e na extensão Chrome DevTools descobrindo links `.pdf`, `.docx`, `.xlsx`, `.pptx`, `.vtt`, `.srt` e `<video>`/`<audio>`, exibindo nota/erros e comando CLI copiável quando bloqueados.

## O que há de novo na v9.1 (Calibração Real `gov.br`, Bundle Lite 68% Menor & Governança Avançada)

- **Bookmarklet Lite reduzido em ~68% (`~508 KB` → `~161 KB`)**: novo runner dedicado (`src/analyzers/lite-audit-runner.ts`) sem carregar catálogo completo, remediações, léxico AAA ou matriz de cobertura no Lite; exportadores básicos (`report-basic-exporters.ts` e `csv-exporter.ts`) desacoplados do barrel `report-exporter.ts`.
- **Web Vitals corrigido para Chromium real (`scripts/browser-web-vitals.ts`)**: coleta de `CLS` e `LCP` via `PerformanceObserver` com `buffered: true` (com fallback para `getEntriesByType` em mocks) e orçamentos configuráveis (`webVitalsBudgets`: `maxCls`, `maxLcpMs`, `maxTransferBytes`).
- **Calibração real em portais `gov.br` e ganho de performance**: testes offline em `gov.br/pt-br`, `governodigital`, `mds` e `saude`, reduzindo falsos positivos em `text-overflow: ellipsis` / `-webkit-line-clamp`, ícones sociais com `aria-label` em `.redes-sociais`, logos, âncoras de abas/modais JS, mega-menus dropdown recolhidos (`navigation-dropdown` / `br-menu`), botões primários em cards independentes e dicas `.br-feedback`/`.help-text` em `.br-input`, com `getCachedComputedStyle` e pré-filtros baratos de DOM.
- **Pontuação de Usabilidade com teto por regra (`calculateUsabilityScore`)**: retorno decrescente (erros: 10 + 4 pts/extra, teto 25; avisos: 4 + 2 pts/extra, teto 14) para impedir que uma única regra repetida zere a nota UX.
- **Lista canônica unificada de Editor de Conteúdo**: `getContentEditorRuleIds()` exportado em `devtools-core.ts` e consumido diretamente por `extensions/chrome-devtools/panel.js` (eliminando regex duplicada).
- **Usabilidade visível em Cobertura, VPAT 2.5 e PR Summary**: indicador complementar de usabilidade (`UX`, alertas e custo de Tab/SR) exibido de forma claramente separada da conformidade WCAG A/AA/AAA.
- **`.a11yrc.json` estendido**: `'usability'` em `maxByCategory`, além de `minUsabilityScore`, `maxUsabilityIssues`, `maxTabStops`, `includeUsability` e `webVitalsBudgets`, integrados em `audit:file` e `audit:browser --config`.
- **Importador de Logs Reais de Leitores de Tela (`src/analyzers/screen-reader-log-importer.ts`)**: importa saídas de texto de **NVDA Speech Viewer**, **JAWS Speech History** e **VoiceOver Caption Panel** via `audit:usability-guide --import-sr-log <arquivo.txt> --sr-engine nvda|jaws|voiceover`, detectando controles sem rótulo, paradas até `<main>`/1º campo, frases repetidas e sintetizando `UserTestingObservation[]`.
- **Portfólio paralelo com cache em disco e Tendência Histórica**: `audit:portfolio` agora suporta `--concurrency`, `--max-pages`, `--max-depth`, `--cache-dir`, `--cache-ttl-hours`, `--history` e `--out-trend-html`; novo subcomando **`audit:portfolio-trend`** (`computePortfolioTrend` + `serializePortfolioTrendToHtmlDashboard`) com gráfico SVG temporal (WCAG vs UX) e evolução por unidade/secretaria.
- **GitHub Action reutilizável ampliada (`.github/actions/a11y-audit/action.yml`)**: novos inputs `min-usability-score`, `max-usability-issues`, `max-tab-stops`, `sitemap`, `wcag-em`, `web-vitals`, `network-3g` e suporte ao modo `crawl`.

## O que há de novo na v9.0 (Acessibilidade + Usabilidade + Governança em Escala)

- **22 novas regras (`212` regras totais catalogadas)** com mapeamento explícito EN 301 549 Cláusula 4.2, eMAG 3.1/RGAA 4.1 e exemplos Antes/Depois:
  - **Fechamento de lacunas WCAG A/AA (`src/analyzers/text-spacing-and-media-rules.ts`)**: `text-spacing-content-clipped` (`1.4.12` AA) e `live-media-missing-captions` (`1.2.4` AA), além de reforço em `2.4.6` (rótulos/cabeçalhos genéricos numerados como `"Campo 1"`, `"Dados"`) e `3.3.4` (ações como `pagar`, `protocolar`, `enviar requerimento`, `emitir guia`).
  - **Barra de Acessibilidade eMAG 3.1 / gov.br (`src/analyzers/emag-portal-rules.ts`)**: `emag-access-bar-missing` (ativa quando `--profile emag-3.1` em páginas completas) e `emag-accesskey-target-missing` (`accesskey="1"`–`"4"`).
  - **Nova categoria `usability` (12 regras — Heurísticas de Nielsen / ISO 9241-110)** com **nota separada `usabilityScore` (0–100, A–F)** que **não penaliza a nota WCAG** nem quebra gates existentes: `usability-generic-error-message`, `usability-form-missing-error-summary`, `usability-long-form-without-steps`, `usability-formatted-input-missing-hint`, `usability-competing-primary-actions`, `usability-unhelpful-empty-search`, `usability-long-table-missing-controls`, `usability-broken-internal-anchor`, `usability-icon-only-navigation`, `usability-overloaded-navigation-menu`, `usability-broken-link-http` (HTTP 4xx/5xx no crawler) e `usability-inconsistent-action-terminology`.
  - **6 regras AAA opt-in (`src/analyzers/wcag-aaa-extra-rules.ts`)**: `context-change-on-request-aaa` (`3.2.5`), `unusual-words-without-glossary-aaa` (`3.1.3`), `contextual-help-missing-aaa` (`3.3.5`), `link-purpose-link-only-aaa` (`2.4.9`), `reauthentication-data-loss-aaa` (`2.2.5`) e `background-audio-not-controllable-aaa` (`1.4.7`).
- **Checklist manual guiado pela matriz (`buildMatrixDrivenManualChecklist`)**: gera itens manuais automáticos para critérios `not-tested`/`partial` com sugestão de aplicabilidade pelo DOM.
- **Custo de interação, SUS/SEQ e Web Vitals**: `analyzeInteractionCost` (`Tab` stops até `<main>` e 1º campo, paradas de leitor de tela e distância estimada), `calculateSusScore`/`summarizeSusAndSeq` integrados ao roteiro de usuários (`audit:usability-guide --score-session`) e dashboard de tendência (`audit:trend --usability-session`), além de `CLS`/`LCP`/peso em `audit:browser --web-vitals --network-3g` e novos limites no CI Gate (`--min-usability-score`, `--max-usability-issues`, `--max-tab-stops`).
- **Declaração de Acessibilidade, WCAG-EM + `sitemap.xml`, Portfólio, Chamados e Modo Editor**:
  - `audit:statement` (LBI art. 63 / eMAG 3.1 / W3C em Markdown/HTML e inclusão automática no ZIP de evidências).
  - Amostragem formal **WCAG-EM 1.0** com `sitemap.xml` (`--sitemap`, `--wcag-em`, `--out-wcag-em`).
  - Visão de portfólio (`audit:portfolio`) com ranking por unidade/secretaria.
  - Exportação de chamados agrupando **Template Global** em **Jira CSV**, **Azure DevOps CSV** e **GitLab CSV**.
  - **Modo Editor de Conteúdo (`✍️ Editor de Conteúdo`)** no painel e na extensão Chrome/Edge DevTools.

## O que há de novo na v8.0 (Mais Validações de Portais & Triagem Simplificada)

- **6 Novas Regras para Portais Web e Intranets (`190` regras totais catalogadas — `src/analyzers/portal-widgets-rules.ts`)**:
  - `carousel-autoplay-missing-controls` (`2.2.2` A): carrosséis com rotação automática sem botão visível de Pausar/Parar ou botões de navegação sem rótulo acessível.
  - `cookie-consent-banner-inaccessible` (`2.1.1 / 4.1.2` A): banners de cookies/LGPD sem região/diálogo rotulado ou com ações em `<div>`/`<span>` inacessíveis via teclado.
  - `file-upload-dropzone-inaccessible` (`2.1.1 / 4.1.2` A): áreas de arrastar e soltar arquivos (`dropzone`) ou `<input type="file">` oculto sem `<button>` ou `<label for>` focável.
  - `rich-text-editor-missing-semantics` (`4.1.2 / 1.3.1` A): editores `contenteditable` sem `role="textbox"`, nome acessível ou `aria-multiline="true"`.
  - `loading-indicator-not-announced` (`4.1.3` AA): spinners, skeletons e `[role="progressbar"]` apenas visuais sem `role="status"`, `aria-live` ou `aria-busy="true"`.
  - `portal-search-missing-landmark` (`1.3.1 / 2.4.1` A): caixas de busca global em cabeçalhos/menus fora de landmark `<search>` ou `role="search"`.
- **Facilidades para Avaliar o que é Importante Alterar & Simplificação da UI**:
  - **Motor de Plano de Ação e Triagem (`src/analyzers/action-plan-builder.ts`)**: calcula prioridade (`Bloqueador`, `Crítico`, `Ganho Rápido`, `Alto`, `Moderado`), esforço estimado (`Baixo (~5 min)`, `Médio`, `Alto`), ganho estimado na nota (`+X pts`), região da página (`Cabeçalho`, `Menu`, `Rodapé`, `Lateral` como **Template Global** vs `Conteúdo`) e gera chamados prontos em Markdown (`formatIssueAsMarkdownTicket` / `formatActionPlanAsMarkdown`).
  - **Faixa "Por onde começar" no Painel e na Extensão Chrome DevTools**: filtros 1-clique para `Urgentes`, `Ganhos Rápidos` e `Template Global`, visão `Plano de Ação`, ordenação por impacto, botão `✕ Limpar filtros`, botão `Copiar tarefa` em cada card, `Copiar Plano (MD)` e opção de fechar/recolher o quadro (`×` e `Ocultar/Mostrar Por onde começar`).
  - **Barra de ferramentas organizada em 4 grupos claros (minimizada por padrão)**: `Auditoria`, `Camadas na página (Alt+1–5)` (com `Ordem Tab` e `Destaques Erro` desligados por padrão), `Testar & Simular` (incluindo `🔊 Narrador (Voz)`, `Texto 200%` e `Alto Contraste`) e `Exportar`, com seletor **Hints** (`Sem Hints` padrão, `Hints (3s)` ou `Hints Fixos`) e fechamento imediato ao clicar.
  - **Narrador Integrado (A) + Foco p/ Narrador do Windows (B) + Controle Nativo `Narrator.exe` (C)**:
    - Speech Viewer flutuante com leitura em `pt-BR` a partir do elemento selecionado (`🔊 Ouvir`), navegação Anterior/Próximo/Ler daqui, controle de velocidade/voz e histórico de regiões `aria-live`.
    - Botão `🎯 Narrador Win` que posiciona o foco real no elemento, minimiza o painel e orienta `Win + Ctrl + Enter`.
    - Na extensão Chrome/Edge, Native Messaging Host opcional em `extensions/chrome-devtools/native-host/` para ligar/desligar o `Narrator.exe` real em 1 clique.
  - **Aba `Estrutura` (estilo `Insert+F7`)**: árvore navegável de landmarks, cabeçalhos `H1–H6` (com alertas de salto de nível), links e botões com foco e leitura em voz.
  - **Texto 200% (WCAG 1.4.4) e Alto Contraste (`forced-colors`)**: detecção de recortes em overflow ao dobrar o tamanho da fonte sem efeito cascata e destaque de ícones SVG e anéis de foco.
  - **Evidência Visual (`📷 Evidência` / `Anexar print`)**: gera cartão SVG anotado no painel ou captura print PNG real da aba no Chrome DevTools, embutindo automaticamente no relatório HTML e no ZIP de evidências (`screenshots/`).
  - **Correção ao vivo em 1 clique + Ajuste manual (`⚡ Corrigir` / `↩ Desfazer` / `✏️ HTML`)**: aplica correções confiáveis diretamente na página sem abrir editor (ou todas de uma vez com `⚡ Aplicar automáticas`), permite ajuste manual com aplicação automática ao digitar (`Ctrl+Enter` aplica na hora) e copia o antes/depois em Markdown (`Copiar alterações`), `.diff` ou `.json`.
  - **Cards enriquecidos na Extensão Chrome DevTools**: exibe prioridade, esforço, região de template, cor `#HEX` sugerida, prévia `Antes / Depois`, agrupamento por regra e botão `Copiar tarefa`.

## O que há de novo na v7.0 (Enterprise, Governança e Produtividade)

- **13 Novas Regras de Validação (`184` regras totais catalogadas — 100% mapeadas na EN 301 549 4.2 e eMAG 3.1)**:
  - **DataGrids, Paginação e Tabelas Corporativas (`src/analyzers/datagrid-and-table-rules.ts`)**: `datagrid-sortable-header-missing-aria-sort` (`4.1.2`), `pagination-missing-current-page` (`1.3.1 / 4.1.2`), `scrollable-table-not-keyboard-focusable` (`2.1.1`) e `virtualized-grid-missing-aria-counts` (`4.1.2` — AG Grid, MUI DataGrid, PrimeFaces).
  - **Web Components, Shadow DOM e Popover API (`src/analyzers/web-components-rules.ts`)**: `shadow-dom-cross-root-aria-broken` (`1.3.1 / 4.1.2`), `popover-trigger-missing-accessible-state` (`4.1.2`) e `custom-element-interactive-no-semantics` (`4.1.2`).
  - **Gráficos Seguros para Daltonismo (`src/analyzers/chart-colorblind-analyzer.ts`)**: `chart-series-colorblind-indistinguishable` (`1.4.1`) com matrizes de simulação para Protanopia, Deuteranopia e Tritanopia em `<svg>` sem `<pattern>`/`stroke-dasharray`/rótulo direto.
  - **Mobile `inputmode` e Critérios AAA Cognitivo/Foco (`src/analyzers/mobile-and-cognitive-rules.ts`)**: `mobile-input-missing-inputmode` (`1.3.5 / 3.3.2` — CPF, CEP, telefone, moedas), `breadcrumb-missing-current-page` (`2.4.8` AAA), `focus-partially-obscured-aaa` (`2.4.12` AAA), `unsolicited-interruptive-popup` (`2.2.4` AAA) e `concurrent-input-locked-aaa` (`2.5.6` AAA).
- **Fluxo Corporativo, Governança e Evidências**:
  - **Deduplicação Multipágina de Template/Shell (`src/analyzers/template-deduplicator.ts`)**: agrupa falhas repetidas em `header`, `nav`, `footer` e sidebars nos relatórios de `crawlSiteUrls` e `runBrowserJourneyAudit` mostrando quantas páginas 1 correção no template resolve.
  - **Auditoria Automática de Anexos no Crawler (`src/analyzers/attachment-audit-orchestrator.ts`)**: descobre e audita automaticamente `.pdf`, `.docx`, `.xlsx`, `.pptx`, `.vtt` e `.srt` via `--include-attachments` e `--max-attachments`.
  - **Pacote ZIP de Evidências (`src/exporters/evidence-bundle-exporter.ts`)**: gera `manifest.json` + HTML + JSON + CSV + SARIF + VPAT 2.5 + EARL 1.0 + checklist manual em 1 arquivo `.zip` (`--out-evidence-zip`, painel e Extensão Chrome DevTools).
  - **Confiança do Achado (`certain` / `needs-review`) e Supressões Governadas com Expiração**: separa violações determinísticas de heurísticas via filtro **Confiança** e flag `--only-certain`, além de `suppressions` com `expiresAt`, `reason` e `owner` no `.a11yrc.json`.
  - **Cache de Layout (`LayoutSnapshotCache`), Fixture Playwright (`runPlaywrightPageA11yCheck`), Diagnósticos IDE (`audit:diagnostics`) e Voz Sintetizada na Cortina de Tela (`SpeechSynthesis`)**: até menor overhead de reflow em DOMs grandes, integração pronta para Playwright + IDE/LSP (`buildEditorDiagnostics`/`buildEditorQuickFixes`), guarda JSDOM de `::placeholder` e leitura falada opcional (`🔇 Ouvir fala` / `🔊 Voz ativa`).

> **Dica para Intranets**: quando políticas de CSP corporativa ou limite de URL de favoritos restringirem o bookmarklet Completo (~565 KB), prefira a **Extensão Chrome/Edge DevTools** (`dist/chrome-devtools-extension/`) ou o **Loader por URL Interna (~140 bytes)**.

## O que há de novo na v6.0 (Portais Públicos & Intranets)

- **23 Novas Regras de Validação (`171` regras totais catalogadas)**:
  - **CSS Moderno, Ordem Visual e Tipografia (`src/analyzers/css-layout-order-rules.ts`)**: `css-visual-order-mismatch` (`1.3.2` — `flex-direction: *-reverse` e `order`), `css-generated-informative-content` (`1.3.1` — `::before`/`::after` com `content` informativo sem alternativa), `font-size-fixed-px-root` (`1.4.4` — `font-size` em `px` em `html/:root`) e `web-visual-presentation-aaa` (`1.4.8` AAA opt-in — texto justificado, entrelinha `< 1.5×`, linha `> 80` caracteres).
  - **Gráficos, Mapas, Portal Público e Widgets (`src/analyzers/dataviz-and-portal-rules.ts`)**: `chart-canvas-missing-alternative` (`1.1.1`), `chart-svg-missing-accessible-summary` (`1.1.1`), `interactive-map-accessibility-barrier` (`2.1.1` — Leaflet/Mapbox/Google Maps sem alternativa de endereços), `portal-accessibility-statement-missing` (`3.2.6` — ausência de link para Declaração de Acessibilidade em portais completos), `third-party-overlay-conflict` (`2.1.2 / 4.1.2` — overlays automáticos e conflitos de foco/ARIA em VLibras/HandTalk) e `video-sign-language-missing-aaa` (`1.2.6` AAA opt-in — ausência de janela/link de Libras em vídeos).
  - **Idioma de Partes (`src/analyzers/language-of-parts-rule.ts`)**: `inline-foreign-language-unmarked` (`3.1.2` — trechos em inglês/português sem `<span lang="...">`).
  - **Qualidade Real de Legendas `.vtt` / `.srt` (`src/analyzers/caption-track-validator.ts`, `audit:captions`)**: `caption-file-invalid-or-empty`, `caption-reading-speed-excessive` (`> 21` car/s), `caption-cue-too-many-lines` (`> 2` linhas ou `> 42` car.) e `caption-missing-non-speech-or-speaker` (`1.2.2`).
  - **Comportamento Real de Teclado WAI-ARIA APG (`src/analyzers/aria-apg-keyboard-auditor.ts`, integrado a `Testar Estados`)**: `apg-composite-arrow-nav-broken` (`tablist`, `menu`, `menubar`, `listbox`, `radiogroup`, `tree`), `apg-combobox-keyboard-broken` (`ArrowDown` / `Escape`) e `apg-slider-keyboard-broken` (`ArrowRight/Up` ajustando `aria-valuenow`).
  - **Monitor de Rotas SPA e `aria-live` em Tempo Real (`src/analyzers/spa-route-auditor.ts`, `src/ui/live-region-inspector.ts`)**: `spa-route-title-not-updated` (`2.4.2`), `spa-route-focus-not-managed` (`2.4.3`), `live-region-injected-with-content` e `live-region-assertive-overuse` (`4.1.3`), com botão **Monitor Live** no painel.
  - **Auditor de Design Tokens (`src/analyzers/design-token-auditor.ts`, `audit:tokens`)**: `design-token-contrast-failure` (`1.4.3` + APCA) para variáveis CSS (`--*`) e tokens JSON W3C em temas light/dark.
- **Auto-Fix no Linter, CDP AXTree, Crawler Autenticado, Jornadas Multi-Etapa, EARL 1.0 e Matchers**:
  - **Auto-Fix (`--fix`)** em `src/analyzers/source-a11y-linter.ts` (`audit:lint --fix`) corrigindo `outline: none` em `:focus`, `tabindex > 0`, `autoFocus` e `<img>` decorativas sem `alt=""`.
  - **Árvore de Acessibilidade Real via CDP (`Accessibility.getFullAXTree`)**: `src/analyzers/axtree-bridge.ts` e flag `--axtree` em `audit:browser`.
  - **Crawler e Browser Autenticados + Jornadas de Intranet**: `--cookie` e `--header` em `audit:crawl`, `--storage-state` e `--header` em `audit:browser`, e novo subcomando `audit:journey` (`scripts/browser-journey-runner.ts`) para fluxos login → wizard → auditoria multipágina.
  - **Exportação W3C EARL 1.0 (`JSON-LD`)**: `serializeReportToEarlJsonLd`, botão **EARL** no painel e extensão Chrome DevTools, e flag `--out-earl`.
  - **Matchers para Testes de Componente (`src/analyzers/test-matchers.ts`)**: `assertAccessibleDom` e `toBeAccessible` para Vitest/Jest (`expect(container).toBeAccessible()`).

## O que há de novo na v5.0

- **Mapeamento Explícito por Deficiência (EN 301 549 Cláusula 4.2 — 4.2.1 a 4.2.11)** (`src/analyzers/disability-impact-metadata.ts`, `src/analyzers/disability-impact-registry.ts`):
  - Todas as **148 regras** possuem mapeamento explícito (sem heurística frágil) para os 11 perfis funcionais da EN 301 549 (`4.2.1` Cegueira, `4.2.2` Baixa Visão, `4.2.3` Daltonismo, `4.2.4` Surdez, `4.2.5` Audição Limitada, `4.2.6` Controle por Voz/Fala, `4.2.7` Motora/Teclado, `4.2.8` Alcance Limitado, `4.2.9` Fotossensibilidade, `4.2.10` Cognitiva/Dislexia e `4.2.11` Privacidade TA).
  - Cada ocorrência informa a **intensidade do impacto** (`Bloqueia`, `Dificulta`, `Incomoda`), **tecnologias assistivas afetadas** e um exemplo prático **"Como isso afeta"**, protegidos por teste automatizado no build.
- **Painel, Extensão DevTools e Relatórios Orientados ao Usuário**:
  - **Filtro por deficiência** e badges traduzidos (`pt-BR`, `en`, `es`) no painel lateral, na extensão Chrome/Edge DevTools e no relatório HTML.
  - **Gráfico de Impacto por Deficiência** no HTML, **Seção EN 301 549 Cláusula 4** automática no **VPAT 2.5**, tags `en-301-549-4.2.*` no **SARIF 2.1.0** e colunas no **CSV**, **PR Summary**, **Dashboard de Tendência** e **Catálogo**.
  - **Regiões de filtros e triagem recolhíveis** (`Ocultar ferramentas e simuladores` minimizado por padrão, `Ocultar filtros`, fechar/recolher `Por onde começar` e atalho rápido `⤢ Ampliar erros` no painel lateral; `Ocultar opções`, `Ocultar filtros` e fechar/recolher `Por onde começar` no DevTools) para ampliar a área de visualização dos erros mantendo o resumo numérico de filtros ativos.
  - **Hints/tooltips acessíveis (WCAG 1.4.13)** (`src/ui/panel-hints.ts`) em todos os controles e botões técnicos (`SARIF`, `VPAT`, `Landmarks/H1-H6`, `Áreas Alvo`, `Espaçamento 1.4.12`, `Testar Foco`, `Testar Estados`, `Auto SPA`, `Voz`, `Cortina Tela`, `Tremor Motor`, `Nível A/AA/AAA`, `Só aria-hidden`, etc.), exibidos em hover e foco de teclado (`Tab`) e dispensáveis com `Esc`.
- **6 Novas Regras de Validação (`148` regras)**:
  - **WCAG 3.2.3** (`inconsistent-navigation-order`) e **WCAG 3.2.4** (`inconsistent-component-identification`) integradas ao crawler multipágina (`scripts/url-crawler.ts`).
  - **WCAG 2.2.1** (`session-timeout-without-extension`) para contadores e avisos de expiração de sessão sem botão de extensão/pausa (`src/analyzers/timing-and-session-rules.ts`).
  - **WCAG 2.2.6 AAA** (`timeout-data-loss-warning-missing-aaa`), **WCAG 1.3.6 AAA** (`purpose-not-programmatically-determinable-aaa`) e **WCAG 3.3.9 AAA** (`auth-cognitive-test-no-exception-aaa`) em `src/analyzers/wcag-aaa-cognitive-rules.ts`.
- **5 Novos Simuladores Interativos na UI**:
  - **Voz (`VoiceControlSimulatorController`)** com numeração e comandos falados (e alertas WCAG 2.5.3), **Cortina de Tela (`ScreenCurtainController`)** com leitura simulada ao vivo, **Tremor Motor (`MotorTremorSimulatorController`)**, **Visão em Túnel (`tunnel-vision`)** e **Dislexia (`dyslexia`)**.

## Recursos consolidados (v4.0 e v3.0)

- **Auditoria de Estados Dinâmicos Interativos (`src/analyzers/dynamic-state-auditor.ts`, `audit:states` e botão `Testar Estados`)**: descobre e aciona `<details>`, controles `aria-expanded`, abas `[role="tab"]`, diálogos modais e submissão de formulários com erro para auditar conteúdo antes oculto e verificar regras comportamentais (atualização de `aria-expanded`/`aria-selected`, entrada e retorno de foco no modal, fechamento com `Esc` e anúncio de erros).
- **Contraste Perceptual APCA — Rascunho WCAG 3.0 (`src/analyzers/apca-contrast.ts`)**: calcula `apcaLc` (`Lc` com polaridade) e `apcaRequiredLc` por tamanho/peso de fonte em `ContrastMeasurement`, no inspetor conta-gotas (`Inspecionar`) e no relatório HTML.
- **Segurança, Atalhos, Movimento e Modo Alto Contraste (`src/analyzers/safety-and-preferences-rules.ts`)**: detecta animações intermitentes >= 3 Hz (`2.3.1`), atalhos de caractere único (`2.1.4`), acionamento por movimento físico sem botão alternativo (`2.5.4`), foco baseado apenas em `box-shadow` que desaparece em `forced-colors: active` (`1.4.11 / 2.4.7`) e espessura de foco `< 2px` no nível AAA (`2.4.13`).
- **Cruzamento Multi-Motor & Priorização por Impacto (`src/analyzers/multi-engine-bridge.ts`, `src/analyzers/impact-prioritizer.ts`)**: normaliza e cruza resultados entre o auditor interno, `axe-core`, `Pa11y` (HTML_CodeSniffer) e `Lighthouse` (consenso vs. revisão manual), além de priorizar achados por **Tier** (`blocker`, `critical`, `high`, `moderate`, `quick-win`), esforço estimado e grupos de deficiência afetados no HTML e no PR Summary.
- **Documentos Office OOXML (`DOCX`, `XLSX`, `PPTX`) e E-mail HTML (`src/analyzers/office-document-analyzer.ts`, `src/analyzers/email-accessibility-analyzer.ts`)**: leitor ZIP + inflador RFC 1951 DEFLATE em TypeScript puro (`zip-reader.ts`, sem dependências externas) para auditar título, idioma, texto alternativo, cabeçalhos de tabela/documento, títulos de slides, abas genéricas e células mescladas (`audit:office`), além de validador dedicado a e-mails HTML (`audit:email`).
- **Linter Estático de Código-Fonte + Pre-Commit Ampliado (`src/analyzers/source-a11y-linter.ts`, `audit:lint`)**: analisa `.jsx`, `.tsx`, `.vue`, `.svelte`, `.html` e `.css` com linha/coluna exatas, exporta SARIF 2.1.0 para anotações em PRs e integra automaticamente no hook `pre-commit`.
- **Matriz de Preferências em Navegador Real (`scripts/browser-audit-runner.ts --matrix`)**: executa a página em 7 presets (`desktop-default`, `dark-mode`, `forced-colors`, `reduced-motion`, `high-contrast`, `mobile-320-reflow`, `mobile-375-touch`) isolando falhas exclusivas de cada preferência do usuário, além da opção `--dynamic-states`.
- **Dashboard HTML de Tendência e Protocolo de Testes com Usuários Reais (`src/exporters/trend-dashboard-exporter.ts`, `src/analyzers/user-testing-session.ts`)**: gera dashboard HTML autocontido com gráfico SVG (`audit:trend --out-html`) e roteiros estruturados para sessões reais com pessoas usuárias de NVDA/JAWS, VoiceOver/TalkBack, teclado, lupa, controle por voz e linguagem simples (`audit:usability-guide`).

## Recursos anteriores consolidados (v3.0)

- **Nível AAA seletivo (opt-in)**: `1.4.6`, `2.5.5`, `2.4.10`, `3.1.4`, `3.1.5` e `2.4.13` (`--include-aaa`, `--profile wcag22-aaa` ou botão **Nível AAA**).
- **Auditoria de Navegador Real (Playwright / Puppeteer)**: `audit:browser` com layout/estilos reais, `--axe` e captura dos 5 estados visuais.
- **Regressão Visual e de Foco**: codec PNG nativo + diff pixel a pixel (`visual-regression-png.ts`, `audit:visual-diff`) e snapshots DOM.
- **Orçamento de Acessibilidade e Baseline no CI**: `--min-score`, `--min-grade`, `--max-by-category`, `--max-by-rule`, `--max-by-level` e `--baseline-only`.
- **Auditoria Binária de PDF / PDF-UA**: `auditPdfBuffer` (`audit:pdf`) e links para documentos (`eMAG 3.8`).
- **Leitor de Tela E2E, i18n (`pt-BR`/`en`/`es`) e Perfis**: `createDomScreenReaderDriver`, `createGuidepupAdapter`, `audit:sr`, **eMAG 3.1**, **EN 301 549 v3.2.1**, **RGAA 4.1.2**, VPAT 2.5 e Extensão Chrome/Edge DevTools Manifest V3.

---

## O que a ferramenta valida

### 1. Disposição dos links, teclado, segurança e estados dinâmicos (WCAG 2.1 / 2.2 A, AA e AAA)

- **Sequência real de `Tab`** (`tabindex > 0` em ordem crescente seguido de `tabindex === 0` na ordem do DOM, ignorando subárvores `inert`), exibida com badges numerados e **setas direcionais SVG** (curvas vermelhas para saltos/recuos com etiqueta `↑ salto` / `← recuo`).
- **WCAG 2.4.3 (Ordem do Foco - A)**, **2.1.1 / 2.1.4 (Teclado e Atalhos de Caractere Único - A)**, **2.1.2 / 4.1.2 (Diálogos Modais, Teste Dinâmico de Foco e Estados Dinâmicos - A)**, **2.2.1 / 2.2.6 (Tempo Ajustável - A e Tempos Limite - AAA opt-in)**, **2.3.1 (Flashes >= 3 Hz - A)**, **2.5.4 (Acionamento por Movimento - A)**, **2.4.1 (Ignorar Blocos e Skip Links - A)**, **2.4.7 / 1.4.11 (Foco Visível, Contraste e Forced Colors - AA)**, **2.4.11 (Foco Não Obscurecido - AA)**, **2.4.13 (Aparência do Foco - AAA opt-in)**, **2.5.1 / 2.5.2 (Gestos e Cancelamento de Ponteiro - A)**, **2.5.7 (Arrastar - AA)**, **2.5.8 (Alvo 24×24px - AA)**, **2.5.5 (Alvo 44×44px - AAA opt-in)**, **1.4.13 (Hover/Foco - AA)**, **3.2.1 / 3.2.2 / 3.2.3 / 3.2.4 (Mudança de Contexto - A e Consistência Multipágina - AA)** e **2.2.2 / 2.3.3 (Movimento/Animações - AA)**.

### 2. Contraste WCAG 2.2 + APCA (WCAG 3.0 Draft), orientação, refluxo e imagens de texto

- **WCAG 1.4.3 (Contraste Mínimo - AA: 4.5:1 / 3.0:1)**, **1.4.6 (Contraste Aprimorado - AAA opt-in: 7.0:1 / 4.5:1)** e métrica perceptual **APCA-W3 (`Lc`)** com resolução de pilha visual real (`elementsFromPoint`), gradientes, `::placeholder`, amostragem Canvas 2D de imagens de fundo e sugestão `#HEX` com prévia ao vivo.
- **WCAG 1.4.1 (Uso da Cor - A)**, **1.4.11 (Contraste Não Textual - AA)**, **1.3.4 (Orientação - AA)**, **1.4.4 / 1.4.10 (Refluxo e Zoom 200%/400%/320px - AA)** e **1.4.5 (Imagens de Texto - AA)**.

### 3. Leitores de tela, WAI-ARIA, semântica, mídia, PDF, Office, e-mails HTML e formulários

- **Árvore de acessibilidade e Fluxo Linear**: prévia falada sequencial e comparação _Falados_ vs. `aria-hidden="true"`.
- **Estrutura semântica e WAI-ARIA**: cabeçalhos vazios/saltos, `2.4.10` seções extensas sem cabeçalho (AAA opt-in), tabelas sem `<th>`/complexas sem `scope`, listas falsas, filhos inválidos em `<ul>`/`<ol>`, falsos títulos, tabelas de layout, referências ARIA quebradas e controles aninhados.
- **Formulários e WCAG 2.2**: `1.3.5` (`autocomplete`), `1.3.6` (propósito programático AAA opt-in), `3.3.1 / 4.1.3` (`aria-invalid` e regiões vivas), `3.3.2` (sincronização visual/semântica de campos obrigatórios), `3.3.3` (sugestão de erro), `3.3.4` (confirmação em ações destrutivas), `3.3.7` (entrada redundante), `3.3.8 / 3.3.9` (bloqueio de cola/CAPTCHA e autenticação sem teste cognitivo AAA opt-in) e `3.2.6` (ajuda consistente).
- **Mídia e Documentos**: `<track>`, `autoplay` > 3s / embeds, auditoria binária de **PDF/UA** (`auditPdfBuffer`), auditoria de **Office OOXML (`.docx`, `.xlsx`, `.pptx`)** (`auditOfficeDocumentBuffer`) e **e-mail HTML** (`auditHtmlEmail`).

### 4. Linguagem Simples, Sem Gênero, Textos Dúbios e Características Sensoriais

- **Aba `Linguagem`** e Seção 6 do HTML: compara **Versão Atual** × **Versão Sugerida** para juridiquês, jargões, siglas sem explicação (`3.1.4`), frases longas (`> 25` palavras), índice Flesch PT-BR (`3.1.5`), linguagem sem gênero sem ambiguidade, textos dúbios e instruções sensoriais (`1.3.3`).

### 5. Pontuação, Impacto, Perfis, VPAT 2.5 e Catálogo

- **Pontuação (0–100, conceitos A–F)** + **Priorização por Impacto** (bloqueadores, quick wins, intensidade `Bloqueia`/`Dificulta`/`Incomoda` e 11 grupos da **EN 301 549 Cláusula 4.2**).
- **Perfis de conformidade**: **eMAG 3.1**, **EN 301 549 v3.2.1**, **RGAA 4.1.2**, **WCAG 2.2 AA** e **WCAG 2.2 AAA**.
- **Catálogo de Regras ([dist/rule-catalog.md](dist/rule-catalog.md) e `dist/rule-catalog.json`)**: **233 regras** catalogadas automaticamente no build e via CLI com deficiências atingidas, tecnologias assistivas e impacto prático.

---

## Como executar no Google Chrome e Microsoft Edge

1. **Extensão Chrome / Edge DevTools (`extensions/chrome-devtools/`)**:
   - Execute `npm run build`, acesse `chrome://extensions` (ou `edge://extensions`), ative **Modo do desenvolvedor**, clique em **Carregar sem compactação** e selecione `extensions/chrome-devtools`.
   - Abra o DevTools (**F12** → aba **WCAG Auditor**) para auditar a página, inspecionar nós no Elements, alternar AAA/idioma/perfil e exportar HTML/JSON/SARIF/VPAT, ou use o popup da extensão para injetar o overlay Completo/Lite.
2. **Portal local (`dist/index.html`)**: abra diretamente no navegador (`Invoke-Item .\dist\index.html`) para usar **Bookmarklet Completo (~390 KB)**, **Bookmarklet Lite (~199 KB)**, **Gerador de Loader por URL Interna (~140 bytes)** ou **DevTools Snippets (`dist/a11y-auditor.bundle.js`)**.

---

## Como usar o painel na página

- **Camadas visuais (`Alt+1` a `Alt+5`)**: **Ordem Tab** (com setas direcionais, `Alt+1`, desligado por padrão), **Destaques Erro** (`Alt+2`, desligado por padrão), **Leitor de Tela** (`Alt+3`), **Landmarks/H1-H6** (`Alt+4`) e **Áreas Alvo 24×24px** (`Alt+5`).
- **Simuladores Visuais, Motores e Cognitivos**: **Daltonismo**, **Baixa Visão**, **Baixo Contraste**, **Visão em Túnel**, **Dislexia**, **Alto Contraste (`Forced Colors`)**, **Modo Escuro**, **Contraste Elevado**, **Preferir Mais/Menos Contraste (`prefers-contrast`)**, **Lupa 2×**, **Voz (Voice Access)**, **Cortina de Tela**, **Tremor Motor**, **Zoom 200% / 400% / 320px**, **Espaçamento 1.4.12** e **Reduzir Mov.**.
- **Teclado, Estados Dinâmicos, AAA, Idioma e Exportação**: **Rastrear Foco**, **Só Teclado**, **Testar Foco** (2.1.2), **Testar Estados** (modais, abas, acordeões, validação e widgets WAI-ARIA APG), **Monitor Live** (`aria-live` em tempo real), **Auto SPA** (mutações + transições de rota), toggle **Nível AAA**, seletores de **Idioma (`pt-BR`/`en`/`es`)** e **Perfil (`eMAG 3.1` / `EN 301 549` / `RGAA 4.1`)**, inspetor conta-gotas (com WCAG + APCA), comparação JSON, checklist manual (13 itens) e exportação **HTML / CSV / JSON / SARIF 2.1.0 / VPAT 2.5 (.md) / W3C EARL 1.0 (.earl.jsonld)**.
- **Foco na lista de erros e Hints explicativos**: recolha independentemente as duas regiões de controles/filtros ou use `⤢ Ampliar erros` para maximizar a área de ocorrências; passe o cursor ou navegue com `Tab` sobre qualquer botão ou seletor para ver hints acessíveis (WCAG 1.4.13, dispensáveis com `Esc`) explicando os conceitos técnicos e critérios aplicados.

---

## Automação em CI/CD, CLI, Navegador Real, Documentos, Linter e Leitores de Tela

```powershell
# Auditar arquivo HTML com orçamento de CI, perfil EN 301 549, AAA e resumo de PR em inglês
npm run audit:file -- ./pagina.html --min-score 85 --min-grade B --max-by-category contrast=0 --include-aaa --locale en --profile en-301-549 --out-html ./relatorio.html --out-sarif ./relatorio.sarif --out-vpat ./vpat.md --out-pr-md ./pr-summary.md

# Auditar estados dinâmicos interativos (modais, abas, acordeões, validação de formulários)
npm run audit:states -- ./pagina.html --max-states 12 --out-json ./estados.json

# Lint estático em código-fonte (.jsx, .tsx, .vue, .svelte, .html, .css) com auto-fix e saída SARIF
npm run audit:lint -- ./src --fix --max-errors 0 --out-sarif ./lint.sarif

# Auditar legendas (.vtt/.srt), Design Tokens (.css/.json) e jornada autenticada de intranet
npm run audit:captions -- ./legendas.vtt --max-errors 0 --out-sarif ./captions.sarif
npm run audit:tokens -- ./tokens.css --min-ratio 4.5 --out-json ./tokens-report.json
npm run audit:journey -- ./jornada-intranet.json --storage-state ./auth.json --out-json ./journey.json

# Auditar em navegador real com estado autenticado, AXTree CDP, axe-core e EARL 1.0
npm run audit:browser -- https://intranet.empresa.local/ --engine playwright --storage-state ./auth.json --axtree --axe --dynamic-states --out-earl ./relatorio.earl.jsonld

# Crawler autenticado para intranet (cookie / header customizado)
npm run audit:crawl -- https://intranet.empresa.local/ --cookie "session=..." --header "Authorization: Bearer ..." --max-pages 15 --max-depth 2 --max-errors 0

# Auditar arquivo PDF (PDF/UA) e documentos Office (.docx, .xlsx, .pptx) e e-mail HTML
npm run audit:pdf -- ./edital.pdf --max-errors 0 --out-json ./pdf-audit.json --out-sarif ./pdf-audit.sarif
npm run audit:office -- ./manual.docx --max-errors 0 --out-json ./office-audit.json --out-sarif ./office-audit.sarif
npm run audit:email -- ./newsletter.html --max-errors 0 --out-json ./email-audit.json

# Auditar em navegador real, cruzar com axe-core, testar matriz de preferências ou estados dinâmicos
npm run audit:browser -- https://intranet.empresa.local/ --engine playwright --axe --dynamic-states --capture-states ./shots-atual
npm run audit:browser -- https://intranet.empresa.local/ --engine playwright --matrix --out-json ./matrix-report.json

# Comparar capturas PNG dos 5 estados (default, focus-ring, zoom-200, reflow-400-320px, text-spacing-1412)
npm run audit:visual-diff -- ./shots-base ./shots-atual --max-diff-ratio 0.01 --out-diff-dir ./shots-diff

# Executar jornada automatizada de leitor de tela (DOM nativo, ou @guidepup/virtual-screen-reader / nvda / voiceover)
npm run audit:sr -- ./pagina.html --engine dom --max-steps 25 --out-json ./sr-journey.json

# Gerar roteiro de testes com usuários reais (NVDA, VoiceOver, teclado, lupa, voz, cognitivo)
npm run audit:usability-guide -- "Portal do Cidadão" --url https://portal.exemplo.local/ --out-md ./roteiro-usuarios.md

# Crawler de URLs, comparação JSON, tendência histórica com dashboard HTML e catálogo de regras
npm run audit:crawl -- https://intranet.empresa.local/ --max-pages 15 --max-depth 2 --max-errors 0
npm run audit:compare -- ./antes.json ./depois.json --fail-on-new
npm run audit:trend -- ./r1.json ./r2.json ./r3.json --out-html ./trend-dashboard.html
npm run audit:catalog -- --out-md ./dist/rule-catalog.md --out-json ./dist/rule-catalog.json --locale pt-BR

# Gerar Declaração de Acessibilidade (MD/HTML), auditar portfólio e exportar chamados Jira/Azure/GitLab
npm run audit:statement -- ./relatorio.json --org "Órgão Público" --product "Portal do Cidadão" --email acessibilidade@orgao.gov.br --out-md ./declaracao.md --out-html ./declaracao.html
npm run audit:portfolio -- ./portfolio.json --min-score 80 --out-json ./portfolio-report.json --out-html ./portfolio.html
npm run audit:file -- ./pagina.html --min-usability-score 75 --max-tab-stops 30 --out-statement-md ./declaracao.md --out-jira-csv ./jira.csv --out-azure-csv ./azure.csv --out-gitlab-csv ./gitlab.csv --out-wcag-em ./wcag-em.json

# Crawler com sitemap.xml, amostragem WCAG-EM 1.0 e exportação de chamados agrupados por Template Global
npm run audit:crawl -- https://portal.exemplo.local/ --sitemap https://portal.exemplo.local/sitemap.xml --wcag-em --out-wcag-em ./wcag-em.json --out-jira-csv ./jira.csv --out-azure-csv ./azure.csv

# Navegador real com métricas Web Vitals (CLS/LCP/peso) simulando rede 3G e limite de Tab stops
npm run audit:browser -- https://intranet.empresa.local/ --web-vitals --network-3g --max-tab-stops 25

# Pontuar sessão real de testes (SUS / SEQ) e incluir no dashboard de tendência
npm run audit:usability-guide -- "Portal do Cidadão" --score-session ./sessao.json --out-json ./sessao-resumo.json
npm run audit:trend -- ./r1.json ./r2.json --usability-session ./sessao-resumo.json --out-html ./trend-dashboard.html

# Instalar hook pre-commit para auditar HTML, JSX, TSX, Vue, Svelte e CSS em stage automaticamente
npm run hooks:install
```

### GitHub Action reutilizável e Code Scanning

- **Composite Action**: [.github/actions/a11y-audit/action.yml](.github/actions/a11y-audit/action.yml) (aceita `target`, `mode`, `max-errors`, `min-score`, `baseline`, `baseline-only`, `include-aaa`, `locale`, `profile`, `upload-sarif`).
- **Workflow completo**: [.github/workflows/a11y-audit.yml](.github/workflows/a11y-audit.yml) com auditoria HTML, jornada de leitor de tela, estados dinâmicos, linter estático, upload de SARIF para **GitHub Code Scanning** (`github/codeql-action/upload-sarif@v3`) e resumo automático no `$GITHUB_STEP_SUMMARY`.

### Uso programático (`dist/a11y-auditor.lib.mjs` e `dist/a11y-auditor.global.js`)

```ts
import {
  runAccessibilityAudit,
  runDynamicStateAudit,
  auditPdfBuffer,
  auditOfficeDocumentBuffer,
  auditHtmlEmail,
  lintMultipleSources,
  crossCheckMultiEngines,
  prioritizeAuditIssues,
  serializeTrendToHtmlDashboard,
  createUserTestingProtocol,
  evaluateAuditGate,
} from './dist/a11y-auditor.lib.mjs';

const report = runAccessibilityAudit(document, window, undefined, {
  includeAAA: true,
  profile: 'en-301-549',
});
const states = runDynamicStateAudit(document, window);
const impact = prioritizeAuditIssues(report.issues);
const gate = evaluateAuditGate(report, { maxErrors: 0, minScore: 85 });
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
  - `color-parsers.ts`, `color-math.ts`, `apca-contrast.ts`, `color-suggestions.ts`, `background-image-sampler.ts`, `background-resolver.ts`, `contrast-analyzer.ts`, `link-distinction-rule.ts`, `non-text-contrast-rule.ts`: contraste 1.4.3 / 1.4.1 / 1.4.11 + APCA (WCAG 3.0 Draft).
  - `keyboard-analyzer.ts`, `focus-style-inspector.ts`, `interaction-rules.ts`, `motion-reflow-rules.ts`, `wcag22-interaction-rules.ts`, `safety-and-preferences-rules.ts`, `timing-and-session-rules.ts`, `cross-page-consistency-analyzer.ts`, `dynamic-state-auditor.ts`: teclado, foco, alvos 2.5.8, interação WCAG 2.2, flashes (`2.3.1`), atalhos (`2.1.4`), movimento (`2.5.4`), `forced-colors`, aparência do foco (`2.4.13`), sessão/tempo (`2.2.1`), consistência multipágina (`3.2.3`/`3.2.4`) e estados dinâmicos.
  - `screen-reader-analyzer.ts`, `screen-reader-rules.ts`, `aria-validation-rules.ts`, `aria-structure-rules.ts`, `decorative-and-redundancy-rules.ts`, `semantics-media-rules.ts`, `forms-status-rules.ts`, `content-media-quality-rules.ts`, `semantic-structure-rules.ts`, `document-media-rules.ts`, `linear-reading-analyzer.ts`: leitor de tela, ARIA, semântica, mídia temporal, documentos e formulários.
  - `wcag-aaa-rules.ts`, `wcag-aaa-cognitive-rules.ts`, `pdf-accessibility-analyzer.ts`, `zip-reader.ts`, `office-document-analyzer.ts`, `email-accessibility-analyzer.ts`, `source-a11y-linter.ts`: regras AAA (`1.4.6`, `2.5.5`, `2.4.10`, `3.1.4`, `3.1.5`, `2.4.13`, `2.2.6`, `1.3.6`, `3.3.9`), PDF/UA, Office OOXML (`DOCX`/`XLSX`/`PPTX`), e-mail HTML e linter estático de código-fonte.
  - `plain-language-lexicon.ts`, `gender-neutral-rules.ts`, `ambiguous-text-rules.ts`, `sensory-characteristics-rule.ts`, `plain-language-analyzer.ts`: Linguagem Simples (PT-BR), sem gênero, textos dúbios e características sensoriais (`1.3.3`).
  - `disability-impact-metadata.ts`, `disability-impact-rules-web.ts`, `disability-impact-rules-docs.ts`, `disability-impact-registry.ts`, `emag-mapping.ts`, `compliance-profiles.ts`, `audit-score.ts`, `impact-prioritizer.ts`, `rule-catalog.ts` (148 regras), `remediation-guide.ts`, `axe-bridge.ts`, `multi-engine-bridge.ts`, `manual-checklist.ts` (13 itens), `user-testing-session.ts`, `audit-config.ts`, `ci-gate.ts`, `visual-regression.ts`, `visual-regression-png.ts`, `screen-reader-e2e.ts`, `core-audit-runner.ts`, `audit-runner.ts`.
- `src/i18n/`: dicionário multilíngue (`pt-BR`, `en`, `es`) em `report-i18n.ts`.
- `src/dom/`: travessia Shadow DOM/iframes e Nome/Função Acessível (`dom-traverser.ts`, `element-inspector.ts`, `accessible-name.ts`).
- `src/exporters/`: **HTML**, **CSV**, **JSON**, **SARIF 2.1.0**, **VPAT 2.5** (incluindo Cláusula 4 EN 301 549), **PR Summary Markdown** (`pr-summary-exporter.ts`), **Trend HTML Dashboard** (`trend-dashboard-exporter.ts`) e comparador (`report-comparison.ts`).
- `src/ui/`: painel acessível Shadow DOM (com filtro e badges por deficiência, regiões de filtros recolhíveis, hints/tooltips WCAG 1.4.13 em `panel-hints.ts`, `Testar Estados` e `APCA Lc`), overlays com setas direcionais, simuladores de visão (`prefers-contrast`, visão em túnel, dislexia), **Controle por Voz**, **Cortina de Tela**, **Tremor Motor**, **Lupa 2×**, viewport, espaçamento de texto e teste dinâmico de foco.
- `extensions/chrome-devtools/`: extensão Chrome/Edge DevTools Manifest V3.
- `scripts/`: `build.ts`, `portal-template.ts`, `audit-cli.ts`, `audit-cli-v4-handlers.ts`, `url-crawler.ts`, `browser-audit-runner.ts`, `screen-reader-runner.ts` e `pre-commit-a11y.ts`.
- `.github/` e `.githooks/`: action reutilizável (`action.yml`), workflow CI com Code Scanning (`a11y-audit.yml`) e hook `pre-commit`.
- `tests/`: suíte automatizada em Vitest + jsdom (`46` arquivos, `167` testes).
