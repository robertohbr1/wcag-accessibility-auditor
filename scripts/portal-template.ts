function escapeHtmlAttribute(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtmlText(raw: string): string {
  return raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export interface PortalCatalogEntry {
  ruleId: string;
  wcagCriterion: string;
  wcagLevel: string;
  category: string;
  severity: string;
  title: string;
  recommendation?: string;
  howItAffects?: string;
  emagRecommendation?: string;
  before?: string;
  after?: string;
}

/**
 * Gera o portal HTML local (`dist/index.html`) com Bookmarklet Completo, Bookmarklet Lite,
 * Gerador de Loader por URL Interna, Script de Console/Snippets, Explorador de Regras e demo v11.0.
 */
export function buildPortalHtml(
  consoleBundle: string,
  bookmarkletHref: string,
  liteBookmarkletHref: string = bookmarkletHref,
  liteBundleBytes: number = consoleBundle.length,
  catalogEntries: ReadonlyArray<PortalCatalogEntry> = [],
): string {
  const safeConsoleText = escapeHtmlText(consoleBundle);
  const safeBookmarkletAttr = escapeHtmlAttribute(bookmarkletHref);
  const safeLiteBookmarkletAttr = escapeHtmlAttribute(liteBookmarkletHref);
  const safeJsonBundle = JSON.stringify(consoleBundle).replace(/<\//g, '<\\/');
  const safeCatalogJson = JSON.stringify(catalogEntries).replace(/<\//g, '<\\/');
  const fullKb = Math.round(bookmarkletHref.length / 1024);
  const liteKb = Math.round(liteBundleBytes / 1024);

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Validador de Acessibilidade, Usabilidade e Segurança v17.0 — WCAG 2.2 / APCA + eMAG 3.1 + OWASP (449 regras)</title>
  <style>
    body { font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; background: #f8fafc; color: #0f172a; margin: 0; line-height: 1.6; }
    .skip-link { position: absolute; left: -9999px; top: 8px; background: #0f172a; color: #fff; padding: 8px 14px; border-radius: 6px; font-weight: 700; z-index: 1000; }
    .skip-link:focus { left: 12px; }
    header { background: #0f172a; color: #ffffff; padding: 28px 20px; }
    .wrap { max-width: 1080px; margin: 0 auto; padding: 0 20px; }
    h1 { margin: 0 0 8px; font-size: 26px; }
    .lead { margin: 0 0 18px; color: #e2e8f0; max-width: 780px; }
    .steps-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
    .step-card { background: rgba(255, 255, 255, 0.08); border: 1px solid rgba(148, 163, 184, 0.35); border-radius: 10px; padding: 12px 14px; }
    .step-num { display: inline-block; background: #2563eb; color: #fff; font-size: 11px; font-weight: 800; padding: 2px 8px; border-radius: 999px; margin-bottom: 6px; }
    .step-card h2 { margin: 0 0 4px; font-size: 15px; color: #fff; }
    .step-card p { margin: 0; font-size: 13px; color: #cbd5e1; }
    main { padding: 28px 0 60px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(310px, 1fr)); gap: 18px; margin-bottom: 18px; }
    .card { background: #ffffff; border: 1px solid #cbd5e1; border-radius: 10px; padding: 20px; box-shadow: 0 2px 8px rgba(15, 23, 42, 0.05); }
    .tech-option { background: #ffffff; border: 1px solid #cbd5e1; border-radius: 10px; padding: 14px 18px; margin-bottom: 14px; }
    .tech-option summary { cursor: pointer; font-weight: 700; font-size: 15px; color: #0f172a; }
    .tech-option-body { padding-top: 12px; }
    .bookmarklet-btn { display: inline-block; background: #1d4ed8; color: #ffffff; text-decoration: none; font-weight: 800; padding: 10px 16px; border-radius: 8px; border: 2px dashed #93c5fd; margin-top: 8px; margin-right: 8px; cursor: grab; }
    .bookmarklet-btn:hover { background: #1e40af; }
    .bookmarklet-lite { background: #0f766e; border-color: #99f6e4; }
    .bookmarklet-lite:hover { background: #115e59; }
    .btn { background: #0f172a; color: #ffffff; border: none; border-radius: 7px; padding: 10px 16px; font-size: 14px; font-weight: 700; cursor: pointer; }
    .btn:hover { background: #1e293b; }
    .btn-primary { background: #1d4ed8; }
    .btn-primary:hover { background: #1e40af; }
    .btn-disabled-demo { background: #f1f5f9; color: #94a3b8; border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px 12px; font-size: 13px; }
    .tiny-btn { width: 18px; height: 18px; padding: 0; font-size: 11px; line-height: 18px; border: 1px solid #334155; background: #ffffff; color: #0f172a; border-radius: 3px; cursor: pointer; }
    textarea { width: 100%; height: 100px; font-family: ui-monospace, Consolas, monospace; font-size: 12px; padding: 10px; border: 1px solid #94a3b8; border-radius: 6px; margin-top: 8px; background: #f8fafc; color: #0f172a; }
    .demo-zone { background: #ffffff; border: 2px solid #cbd5e1; border-radius: 10px; padding: 22px; margin-top: 24px; }
    .demo-filters { display: flex; flex-wrap: wrap; gap: 8px; margin: 14px 0 8px; }
    .demo-filter-btn { background: #f1f5f9; color: #0f172a; border: 1px solid #94a3b8; border-radius: 999px; padding: 5px 12px; font-size: 13px; font-weight: 700; cursor: pointer; }
    .demo-filter-btn[aria-pressed="true"] { background: #1d4ed8; color: #ffffff; border-color: #1e40af; }
    .demo-section[hidden] { display: none; }
    .demo-row { display: flex; flex-wrap: wrap; gap: 14px; align-items: center; margin-top: 12px; }
    .tiny-pair { display: inline-flex; gap: 4px; align-items: center; }
    .reverse-row { display: flex; flex-direction: row-reverse; gap: 12px; justify-content: flex-end; margin-top: 12px; }
    .low-contrast-text { color: #94a3b8; background: #ffffff; font-size: 14px; }
    .large-ok-text { color: #767676; background: #ffffff; font-size: 24px; font-weight: 700; margin: 8px 0; }
    .fake-link { color: #1d4ed8; text-decoration: underline; cursor: pointer; }
    .bad-inline-link { color: #334155; text-decoration: none; }
    label { font-weight: 600; display: block; margin-bottom: 4px; }
    input[type="text"], input[type="url"], input[type="password"] { padding: 8px 10px; border: 1px solid #64748b; border-radius: 6px; font-size: 14px; }
    .weak-input { padding: 8px 10px; border: 1px solid #e2e8f0; border-radius: 6px; font-size: 14px; background: #ffffff; color: #0f172a; }
    .weak-input::placeholder { color: #cbd5e1; opacity: 1; }
    .shadow-demo-box { margin-top: 12px; padding: 12px; border: 1px dashed #64748b; border-radius: 8px; background: #f8fafc; }
    .feedback { margin-left: 10px; font-weight: 700; color: #166534; }
    body.portal-dark { background: #0f172a; color: #f8fafc; }
    body.portal-dark .card, body.portal-dark .tech-option, body.portal-dark .demo-zone { background: #1e293b; border-color: #334155; color: #f8fafc; }
    body.portal-dark textarea, body.portal-dark select, body.portal-dark input[type="url"] { background: #0f172a; color: #f8fafc; border-color: #475569; }
    body.portal-dark .shadow-demo-box { background: #0f172a; border-color: #475569; }
    body.portal-dark code { background: #0f172a !important; color: #e2e8f0; }
    .portal-tabs { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 18px; border-bottom: 2px solid #cbd5e1; padding-bottom: 10px; }
    .portal-tab-btn { background: #e2e8f0; color: #0f172a; border: 1px solid #94a3b8; border-radius: 8px; padding: 8px 14px; font-size: 13px; font-weight: 700; cursor: pointer; }
    .portal-tab-btn[aria-selected="true"] { background: #1d4ed8; color: #ffffff; border-color: #1e40af; }
    [data-portal-panel][hidden] { display: none !important; }
    body.portal-dark .portal-tab-btn { background: #1e293b; color: #f8fafc; border-color: #475569; }
    body.portal-dark .portal-tab-btn[aria-selected="true"] { background: #2563eb; border-color: #60a5fa; }
    .compare-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 12px; margin-top: 10px; }
    .compare-pill { display: inline-block; padding: 3px 10px; border-radius: 999px; font-size: 12px; font-weight: 700; margin-right: 6px; margin-bottom: 4px; background: #e2e8f0; color: #0f172a; }
    .compare-pill-ok { background: #dcfce7; color: #166534; }
    .compare-pill-err { background: #fee2e2; color: #991b1b; }
    .sandbox-split { display: grid; grid-template-columns: 1fr; gap: 12px; }
    @media (min-width: 820px) { .sandbox-split { grid-template-columns: 1fr 1fr; } }
    .explorer-rule-item { padding: 6px 8px; border-bottom: 1px solid #e2e8f0; }
    .explorer-rule-item summary { cursor: pointer; font-size: 13px; }
    .explorer-rule-detail { margin: 6px 0 4px 12px; font-size: 12px; color: #334155; }
    .explorer-rule-detail pre { margin: 4px 0; padding: 6px; background: #f1f5f9; border-radius: 6px; overflow-x: auto; font-size: 11px; }
    body.portal-dark .explorer-rule-detail { color: #cbd5e1; }
    body.portal-dark .explorer-rule-detail pre { background: #0f172a; color: #e2e8f0; }
  </style>
</head>
<body>
  <a class="skip-link" href="#conteudo-principal">Pular para o conteúdo principal</a>
  <header>
    <div class="wrap">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
        <h1 style="margin:0;">Validador de Acessibilidade, Usabilidade e Segurança v17.0</h1>
        <button id="portal-theme-btn" type="button" class="btn" aria-pressed="false">🌙 Tema escuro</button>
      </div>
      <p class="lead">Audite portais públicos e intranets 100% localmente (sem envio de dados externos) com <strong>449 regras</strong>, WCAG 2.2 A/AA/AAA, APCA, eMAG 3.1, EN 301 549 4.2, RGAA 4.1, heurísticas de usabilidade e segurança frontend (OWASP/ASVS/LGPD). Consulte também o <a href="../docs/manual-interface.html" style="color:#93c5fd;font-weight:700;">Manual Completo da Interface (HTML/PDF)</a>.</p>
      <div class="steps-grid" aria-label="Como usar em 3 passos">
        <div class="step-card">
          <span class="step-num">Passo 1</span>
          <h2>Instale em segundos</h2>
          <p>Arraste o bookmarklet Completo ou Lite para os favoritos, ou carregue a extensão Chrome/Edge DevTools.</p>
        </div>
        <div class="step-card">
          <span class="step-num">Passo 2</span>
          <h2>Audite em 1 clique</h2>
          <p>Abra qualquer tela e use os pacotes prontos (Teclado, Baixa Visão, Leitor de Tela ou Conteúdo).</p>
        </div>
        <div class="step-card">
          <span class="step-num">Passo 3</span>
          <h2>Corrija e valide ao vivo</h2>
          <p>Aplique correções inline ou em lote, navegue erro a erro (Alt+←/→) e exporte HTML, ZIP, VPAT ou .diff.</p>
        </div>
      </div>
    </div>
  </header>

  <main id="conteudo-principal" class="wrap">
    <div class="portal-tabs" role="tablist" aria-label="Seções do portal">
      <button type="button" role="tab" class="portal-tab-btn" data-portal-tab="all" aria-selected="true">Visão completa</button>
      <button type="button" role="tab" class="portal-tab-btn" data-portal-tab="start" aria-selected="false">Começar</button>
      <button type="button" role="tab" class="portal-tab-btn" data-portal-tab="sandbox" aria-selected="false">Sandbox HTML/CSS</button>
      <button type="button" role="tab" class="portal-tab-btn" data-portal-tab="compare" aria-selected="false">Comparar &amp; Converter</button>
      <button type="button" role="tab" class="portal-tab-btn" data-portal-tab="explorer" aria-selected="false">Explorador (388)</button>
      <button type="button" role="tab" class="portal-tab-btn" data-portal-tab="demo" aria-selected="false">Ambiente Demo</button>
    </div>

    <div class="grid" data-portal-panel="start">
      <section class="card">
        <h2>Bookmarklets (Recomendado para teste rápido)</h2>
        <p>Arraste um dos botões abaixo para a <strong>Barra de Favoritos</strong> (Ctrl+Shift+B). Em intranets com <abbr title="Content Security Policy">CSP</abbr> restritiva, use a <strong>Extensão Chrome/Edge DevTools</strong> ou o Loader interno abaixo.</p>
        <div>
          <a class="bookmarklet-btn" href="${safeBookmarkletAttr}">Auditar Completo (~${fullKb} KB)</a>
          <a class="bookmarklet-btn bookmarklet-lite" href="${safeLiteBookmarkletAttr}">Auditar Lite (~${liteKb} KB)</a>
        </div>
        <p style="font-size: 13px; color: #475569; margin-top: 10px;">O <strong>Lite</strong> foca nas regras técnicas WCAG 2.2 + eMAG com tamanho reduzido para sincronização de favoritos.</p>
      </section>
      <section class="card">
        <h2>Testar agora nesta página</h2>
        <p>Execute o painel interativo v17.0 no ambiente de demonstração logo abaixo para experimentar <strong>Raio-X Segurança</strong>, <strong>Guia Rápido dos Botões</strong>, <strong>Auto-Diff Persistido</strong>, <strong>Termo de Homologação (MD)</strong>, <strong>Receita de Cabeçalhos HTTP</strong>, <strong>Hover 1.4.13</strong> e <strong>OWASP Top 10</strong>.</p>
        <button id="run-demo-btn" type="button" class="btn btn-primary">Executar Validador Nesta Página</button>
      </section>
    </div>

    <div class="grid">
      <section class="card" data-portal-panel="start" aria-labelledby="guide-title">
        <h2 id="guide-title">Qual modo usar?</h2>
        <ul style="margin: 8px 0 12px; padding-left: 18px; font-size: 13px;">
          <li><strong>Bookmarklet Completo</strong>: auditoria rápida em qualquer site sem instalar nada.</li>
          <li><strong>Bookmarklet Lite</strong>: sincronização leve na barra de favoritos (foco técnico WCAG + eMAG).</li>
          <li><strong>Extensão Chrome/Edge DevTools</strong>: intranets com CSP restritiva, rede/runtime e detecção de <em>botão morto</em> via <code>getEventListeners</code>.</li>
          <li><strong>CLI / CI</strong>: automação em repositório, crawler, Playwright CDP e bloqueio em pull requests.</li>
        </ul>
        <label for="cli-mode-select">Gerar comando CLI parametrizável:</label>
        <div class="demo-row" style="margin-top: 6px;">
          <select id="cli-mode-select" style="flex: 1; min-width: 180px; padding: 8px; border: 1px solid #64748b; border-radius: 6px;">
            <option value="audit:file">Auditar arquivo HTML</option>
            <option value="audit:browser">Auditar URL em navegador real (Playwright)</option>
            <option value="audit:crawl">Crawler multi-página</option>
            <option value="audit:lint">Linter estático (JSX/TSX/Vue/CSS)</option>
          </select>
          <input id="cli-target-input" type="text" value="pagina.html" aria-label="Alvo do comando CLI (arquivo, URL ou pasta)" style="flex: 1; min-width: 140px;" />
        </div>
        <div class="demo-filters" style="margin: 8px 0;" aria-label="Opções extras do CLI">
          <label style="display:inline-flex;align-items:center;gap:4px;font-size:12px;"><input id="cli-opt-states" type="checkbox"> --run-states</label>
          <label style="display:inline-flex;align-items:center;gap:4px;font-size:12px;"><input id="cli-opt-vitals" type="checkbox"> --web-vitals</label>
          <label style="display:inline-flex;align-items:center;gap:4px;font-size:12px;"><input id="cli-opt-emag" type="checkbox" checked> --profile emag-3.1</label>
          <label style="display:inline-flex;align-items:center;gap:4px;font-size:12px;"><input id="cli-opt-zip" type="checkbox"> --out-evidence-zip</label>
          <label style="display:inline-flex;align-items:center;gap:4px;font-size:12px;"><input id="cli-opt-sec" type="checkbox"> --min-security-score 80</label>
        </div>
        <div class="demo-row" style="margin-top: 4px;">
          <button id="copy-cli-btn" type="button" class="btn">Copiar comando CLI</button>
          <span id="copy-cli-feedback" class="feedback" aria-live="polite"></span>
        </div>
        <code id="cli-command-preview" style="display: block; margin-top: 8px; padding: 8px; background: #f1f5f9; border-radius: 6px; font-size: 12px; word-break: break-all;">npm run audit:file -- pagina.html --profile emag-3.1 --out-html relatorio.html</code>
      </section>

      <section class="card" id="html-sandbox-section" data-portal-panel="sandbox" aria-labelledby="sandbox-title">
        <h2 id="sandbox-title">Sandbox: Cole seu HTML e CSS e audite agora</h2>
        <p style="font-size: 13px; color: #475569; margin: 0 0 6px;">Cole qualquer fragmento HTML (e CSS opcional) ou escolha um preset pronto para testar sem instalar bookmarklet nem CLI:</p>
        <div class="demo-filters" aria-label="Exemplos prontos para o sandbox" style="margin: 6px 0 8px;">
          <button type="button" class="demo-filter-btn" data-sandbox-preset="form">Formulário</button>
          <button type="button" class="demo-filter-btn" data-sandbox-preset="modal">Modal</button>
          <button type="button" class="demo-filter-btn" data-sandbox-preset="table">Tabela</button>
          <button type="button" class="demo-filter-btn" data-sandbox-preset="controls">Botões/Links</button>
          <button type="button" class="demo-filter-btn" data-sandbox-preset="overflow">Overflow</button>
          <button type="button" class="demo-filter-btn" data-sandbox-preset="security">Segurança</button>
        </div>
        <div class="sandbox-split">
          <div>
            <label for="html-sandbox-input">Trecho HTML para testar:</label>
            <textarea id="html-sandbox-input" placeholder="<form><label for='nao-existe'>CPF</label><button>Enviar</button></form>"></textarea>
            <label for="html-sandbox-css" style="margin-top: 8px;">CSS opcional do trecho:</label>
            <textarea id="html-sandbox-css" style="height: 68px;" placeholder="/* CSS opcional (ex.: .box { overflow: hidden; height: 60px; }) */"></textarea>
            <div class="demo-row" style="margin-top: 8px;">
              <button id="sandbox-audit-btn" type="button" class="btn btn-primary">Auditar trecho colado</button>
              <button id="sandbox-sample-btn" type="button" class="btn">Carregar exemplo</button>
              <button id="sandbox-restore-btn" type="button" class="btn">♻️ Restaurar rascunho</button>
              <button id="sandbox-share-btn" type="button" class="btn">🔗 Copiar link compartilhável</button>
              <button id="sandbox-clear-btn" type="button" class="btn">Limpar</button>
              <span id="sandbox-status" class="feedback" aria-live="polite"></span>
            </div>
          </div>
          <div>
            <div id="html-sandbox-preview" class="shadow-demo-box" hidden aria-label="Prévia isolada do HTML colado"></div>
            <div id="html-sandbox-summary" class="shadow-demo-box" hidden aria-live="polite" aria-label="Resumo inline da auditoria do sandbox"></div>
          </div>
        </div>
      </section>
    </div>

    <details class="tech-option" data-portal-panel="start">
      <summary>Opção técnica: Gerador de Loader por URL Interna (~140 bytes)</summary>
      <div class="tech-option-body">
        <p>Se sua equipe hospedar <code>dist/a11y-auditor.bundle.js</code> em uma intranet, gere um bookmarklet minúsculo que carrega a versão completa sempre atualizada:</p>
        <label for="loader-url-input">URL interna do bundle JS:</label>
        <input id="loader-url-input" type="url" style="width: 100%; box-sizing: border-box;" value="https://intranet.empresa.local/a11y/a11y-auditor.bundle.js">
        <div style="margin-top: 10px;">
          <a id="loader-bookmarklet-link" class="bookmarklet-btn" href="#">Auditar (Loader URL)</a>
          <button id="copy-loader-btn" type="button" class="btn" style="margin-top: 8px;">Copiar Loader</button>
          <span id="copy-loader-feedback" class="feedback" aria-live="polite"></span>
        </div>
      </div>
    </details>

    <details class="tech-option" data-portal-panel="start">
      <summary>Opção técnica: Chrome / Edge Snippets e Console (IIFE completo)</summary>
      <div class="tech-option-body">
        <p>No <strong>Chrome ou Edge</strong>, pressione <strong>F12 &rarr; Sources (Origens) &rarr; Snippets (Trechos)</strong>, crie um snippet <code>wcag-audit</code>, cole o script abaixo e execute com <strong>Ctrl + Enter</strong>.</p>
        <div>
          <button id="copy-script-btn" type="button" class="btn">Copiar Script Completo (Console / Snippet)</button>
          <span id="copy-feedback" class="feedback" aria-live="polite"></span>
        </div>
        <label for="console-script-box" style="margin-top: 10px;">Código autocontido completo (IIFE):</label>
        <textarea id="console-script-box" readonly>${safeConsoleText}</textarea>
      </div>
    </details>

    <section class="card" id="portal-compare-section" data-portal-panel="compare" style="margin-top: 20px;" aria-labelledby="portal-compare-title">
      <h2 id="portal-compare-title">Comparador Visual de 2 Relatórios JSON (Antes × Depois)</h2>
      <p style="font-size: 13px; color: #475569; margin: 0 0 8px;">Compare dois arquivos JSON exportados pelo auditor 100% no navegador (sem enviar dados externos) para enxergar ganhos, regressões e variação das notas WCAG, UX e SEG.</p>
      <div class="compare-grid">
        <div>
          <label for="compare-base-file">Relatório Base (Antes):</label>
          <input id="compare-base-file" type="file" accept="application/json,.json" />
          <textarea id="compare-base-text" placeholder="Ou cole aqui o JSON do relatório base..."></textarea>
        </div>
        <div>
          <label for="compare-curr-file">Relatório Atual (Depois):</label>
          <input id="compare-curr-file" type="file" accept="application/json,.json" />
          <textarea id="compare-curr-text" placeholder="Ou cole aqui o JSON do relatório atual..."></textarea>
        </div>
      </div>
      <div class="demo-row">
        <select id="portal-compare-category" aria-label="Filtrar categoria da comparação" style="padding: 8px; border: 1px solid #64748b; border-radius: 6px;">
          <option value="all">Todas categorias</option>
          <option value="wcag">WCAG (Teclado/Contraste/Leitor/Linguagem)</option>
          <option value="usability">Usabilidade</option>
          <option value="security">Segurança</option>
        </select>
        <button id="portal-compare-btn" type="button" class="btn btn-primary">Comparar relatórios</button>
        <button id="portal-compare-copy-md-btn" type="button" class="btn">📋 Copiar Diff (MD)</button>
        <button id="portal-compare-sample-btn" type="button" class="btn">Carregar exemplo</button>
        <button id="portal-compare-clear-btn" type="button" class="btn">Limpar</button>
        <span id="portal-compare-status" class="feedback" aria-live="polite"></span>
      </div>
      <div id="portal-compare-results" class="shadow-demo-box" hidden aria-live="polite"></div>
    </section>

    <section class="card" id="portal-convert-section" data-portal-panel="compare" style="margin-top: 20px;" aria-labelledby="portal-convert-title">
      <h2 id="portal-convert-title">Conversor de Relatório JSON (100% no Navegador)</h2>
      <p style="font-size: 13px; color: #475569; margin: 0 0 8px;">Transforme qualquer JSON exportado pelo auditor em Resumo Executivo, CSV para Jira/Azure, VPAT Markdown ou Plano de Ação Priorizado sem usar CLI.</p>
      <div class="demo-row">
        <input id="portal-convert-file" type="file" accept="application/json,.json" aria-label="Carregar JSON para converter" />
        <select id="portal-convert-format" aria-label="Formato de saída da conversão" style="padding: 8px; border: 1px solid #64748b; border-radius: 6px;">
          <option value="executive">Resumo Executivo (E-mail/SEI)</option>
          <option value="jira-csv">CSV Jira / Azure DevOps</option>
          <option value="vpat">VPAT Markdown</option>
          <option value="action-plan">Plano de Ação Priorizado (MD)</option>
        </select>
        <button id="portal-convert-btn" type="button" class="btn btn-primary">Converter relatório</button>
        <button id="portal-convert-copy-btn" type="button" class="btn">Copiar saída</button>
        <span id="portal-convert-status" class="feedback" aria-live="polite"></span>
      </div>
      <textarea id="portal-convert-input" placeholder="Cole aqui o JSON do relatório..."></textarea>
      <textarea id="portal-convert-output" readonly placeholder="A saída convertida aparecerá aqui..."></textarea>
    </section>

    <section class="demo-zone" data-portal-panel="demo">
      <h2>Ambiente de Demonstração (Intranet Simulada v17.0)</h2>
      <p>Filtre por cenário para isolar rapidamente os exemplos de falha e boas práticas durante validações ou treinamentos:</p>
      <div class="demo-filters" role="group" aria-label="Filtrar cenários de demonstração">
        <button type="button" class="demo-filter-btn" data-demo-filter="all" aria-pressed="true">Todos</button>
        <button type="button" class="demo-filter-btn" data-demo-filter="keyboard" aria-pressed="false">Teclado</button>
        <button type="button" class="demo-filter-btn" data-demo-filter="contrast" aria-pressed="false">Contraste</button>
        <button type="button" class="demo-filter-btn" data-demo-filter="aria" aria-pressed="false">Leitor / ARIA</button>
        <button type="button" class="demo-filter-btn" data-demo-filter="language" aria-pressed="false">Linguagem</button>
        <button type="button" class="demo-filter-btn" data-demo-filter="widgets" aria-pressed="false">Widgets</button>
        <button type="button" class="demo-filter-btn" data-demo-filter="implementation" aria-pressed="false">Implementação</button>
        <button type="button" class="demo-filter-btn" data-demo-filter="security" aria-pressed="false">Segurança</button>
      </div>

      <div class="demo-section" data-demo-category="keyboard">
      <h3>1. Teclado, Foco, Alvos e Interação WCAG 2.2</h3>
      <div class="demo-row">
        <a href="#sec-ok">Manual de Benefícios (Link OK)</a>
        <a class="fake-link">Botão falso em &lt;a&gt; sem href (Falha 2.1.1)</a>
        <div class="fake-link" onclick="return false;">Cartão clicável em &lt;div&gt; (Falha 2.1.1)</div>
        <button type="button" class="btn focus:outline-none">Sem anel de foco (Aviso 2.4.7)</button>
        <div class="tiny-pair">
          <button type="button" class="tiny-btn">1</button>
          <button type="button" class="tiny-btn">2</button>
        </div>
        <div draggable="true" style="padding: 6px 10px; border: 1px dashed #64748b; border-radius: 6px;">Card arrastável sem botões (2.5.7)</div>
      </div>
      <div class="reverse-row">
        <button type="button" class="btn">Botão B (DOM 1º, visual à direita)</button>
        <button type="button" class="btn">Botão A (DOM 2º, visual à esquerda)</button>
      </div>
      </div>

      <div class="demo-section" data-demo-category="contrast">
      <h3>2. Contraste (Texto, Placeholder, Controles Inativos e 1.4.11)</h3>
      <p class="low-contrast-text">Este parágrafo de 14px usa cinza #94a3b8 sobre branco #ffffff (falha 1.4.3 com sugestão #HEX).</p>
      <p class="large-ok-text">Este título de 24px negrito usa #767676 sobre branco (4.54:1 — aprovado para texto grande &ge; 3.0:1).</p>
      <p>Confira os detalhes no <a class="bad-inline-link" href="#norma">documento interno de normas</a> sem sublinhado e quase sem diferença de cor (falha 1.4.1).</p>
      <div class="demo-row">
        <button type="button" class="btn-disabled-demo" disabled>Ação desabilitada (Isenta 1.4.3)</button>
        <div>
          <label for="campo-borda-fraca">Campo com borda e placeholder fracos (1.4.11 + 1.4.3)</label>
          <input id="campo-borda-fraca" class="weak-input" type="text" placeholder="Placeholder baixo contraste">
        </div>
      </div>
      </div>

      <div class="demo-section" data-demo-category="aria">
      <h3>3. Leitor de Tela, WAI-ARIA, Semântica e Autenticação 3.3.8</h3>
      <div class="demo-row">
        <div>
          <label for="campo-matricula">Matrícula (com &lt;label&gt; OK)</label>
          <input id="campo-matricula" type="text" placeholder="Ex.: 12345">
        </div>
        <div>
          <input type="text" placeholder="Campo apenas com placeholder (Falha 3.3.2)">
        </div>
        <div>
          <label for="campo-invalido">CPF (aria-invalid sem erro vinculado)</label>
          <input id="campo-invalido" type="text" aria-invalid="true">
        </div>
        <div>
          <label for="campo-senha-demo">Senha (bloqueia colar 3.3.8)</label>
          <input id="campo-senha-demo" type="password" onpaste="return false" autocomplete="off">
        </div>
        <img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='36'%3E%3Crect width='64' height='36' fill='%231d4ed8'/%3E%3C/svg%3E" width="64" height="36">
        <img alt="" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='36'%3E%3Crect width='64' height='36' fill='%2364748b'/%3E%3C/svg%3E" width="64" height="36">
      </div>
      <div class="demo-row">
        <button type="button" class="btn"><svg width="14" height="14" viewBox="0 0 14 14"><circle cx="7" cy="7" r="6" fill="#fff"/></svg> Baixar (SVG sem aria-hidden)</button>
        <button type="button" class="btn" aria-label="Enviar formulário">Salvar (Falha Label in Name 2.5.3)</button>
        <a href="#manual" title="Manual Técnico">Manual Técnico</a>
        <div role="checkbox" tabindex="0">Aceitar termos (falta aria-checked)</div>
      </div>
      <p>• Item manual 1<br>• Item manual 2<br>• Item manual 3 (Falsa lista 1.3.1)</p>
      <p style="font-size: 24px; font-weight: 700;">Falso título em parágrafo (1.3.1)</p>
      <div class="demo-row">
        <span>Plano:</span>
        <label><input type="radio" name="demo-plano" value="a"> Padrão</label>
        <label><input type="radio" name="demo-plano" value="b"> Completo</label>
      </div>
      <nav aria-label="Trilha de navegação" class="demo-row">
        <a href="#inicio">Início</a>
        <span>/</span>
        <a href="#rh">RH</a>
        <span aria-hidden="true">/</span>
        <a href="#ferias">Férias</a>
      </nav>
      </div>

      <div class="demo-section" data-demo-category="widgets">
      <h3>4. Web Component (Shadow DOM aberto) e Regras WCAG 2.1/2.2</h3>
      <div class="demo-row">
        <div>
          <label for="campo-email-sem-ac">E-mail corporativo (sem autocomplete 1.3.5)</label>
          <input id="campo-email-sem-ac" type="email" placeholder="nome@empresa.local">
        </div>
        <a href="https://intranet.local/politica" target="_blank">Política externa (target="_blank" sem aviso)</a>
        <a href="#cartao-aninhado">Abrir cartão <button type="button" class="btn">Ação aninhada (4.1.2)</button></a>
        <div class="toast" style="padding: 6px 10px; background: #e0f2fe; border: 1px solid #7dd3fc; border-radius: 6px;">Toast visível sem aria-live (4.1.3)</div>
        <img alt="IMG_001.png" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='36'%3E%3Crect width='64' height='36' fill='%230f766e'/%3E%3C/svg%3E" width="64" height="36">
      </div>
      <div id="demo-shadow-widget" class="shadow-demo-box"></div>
      <div class="demo-row">
        <a href="/arquivos/edital-2026.pdf">Baixar Edital (Link PDF sem aviso de formato)</a>
        <a href="/arquivos/manual-2026.pdf">Baixar Manual (PDF, 1,2 MB)</a>
      </div>
      </div>

      <div class="demo-section" data-demo-category="language">
      <h3>5. Linguagem Simples, Sem Gênero, Textos Dúbios e Sensoriais (1.3.3)</h3>
      <div class="demo-row" style="display: grid; gap: 8px;">
        <p>Outrossim, faz-se mister efetuar o pagamento da solicitação doravante.</p>
        <p>O aluno deve aguardar o avaliador.</p>
        <p>Erro no servidor web de autenticação.</p>
        <p>Não deixe de enviar o mesmo em tempo hábil.</p>
        <p>Clique no botão vermelho à direita para confirmar o envio.</p>
        <p>Clique em Salvar para guardar seu pedido.</p>
      </div>
      </div>

      <div class="demo-section" data-demo-category="widgets">
      <h3>6. Widgets de Portais Web e Intranets v9.4 (Carrossel, Dropzone, Editor Rico, Loader)</h3>
      <div class="demo-row" style="display: grid; gap: 10px;">
        <div class="carousel" data-autoplay="true" style="padding: 8px; border: 1px solid #cbd5e1; border-radius: 6px;">
          <div class="carousel-item">Slide 1: Portal de Transparência</div>
          <div class="carousel-item" style="display:none;">Slide 2: Editais Abertos</div>
          <button type="button" class="btn">Próximo</button>
        </div>
        <div class="dropzone" style="padding: 10px; border: 1px dashed #64748b; border-radius: 6px;">
          <input type="file" style="display: none;">
          <span>Arraste seu arquivo PDF para anexar (Falha 2.1.1 sem botão)</span>
        </div>
        <div contenteditable="true" style="min-height: 52px; padding: 8px; border: 1px solid #94a3b8; border-radius: 6px; background: #fff;">
          <p>Parecer técnico editável sem role="textbox" ou aria-label (Falha 4.1.2)</p>
        </div>
        <div class="spinner" style="padding: 6px; background: #f1f5f9; border-radius: 4px;">Carregando registros (sem role="status" / aria-live)...</div>
      </div>
      </div>

      <div class="demo-section" data-demo-category="implementation">
      <h3>7. Erros de Implementação e Usabilidade v9.5 / v9.6 / v9.7 / v9.8</h3>
      <div class="demo-row" style="display: grid; gap: 10px;">
        <label for="campo-que-nao-existe">Label quebrado (for aponta para id inexistente)</label>
        <form class="demo-row" onsubmit="return false;">
          <button class="btn">Fechar sem type</button>
          <input type="text" name="protocolo" placeholder="Protocolo A (name duplicado)">
          <input type="text" name="protocolo" placeholder="Protocolo B (name duplicado)">
          <input type="text" placeholder="000.000.000-00" maxlength="11">
          <input type="number" name="cpf_demo" placeholder="CPF em type=number (v9.7)">
          <input type="email" name="email_no_ac" autocomplete="off" placeholder="E-mail com autocomplete=off (v9.8)">
          <input type="password" id="demo-senha-v96" placeholder="Senha sem mostrar/ocultar">
          <input type="text" name="email_servidor" placeholder="servidor@orgao.gov.br">
        </form>
        <p style="margin: 0;">Olá, {{usuario.nome}} — chave i18n: common.buttons.save (v9.7)</p>
        <p style="margin: 0;">Data do protocolo: Invalid Date · Valor: R$ NaN (v9.8)</p>
        <a href="/processo/undefined">Abrir processo (URL com undefined — v9.7)</a>
        <a href="/documento.pdf" download>Clique aqui (download sem aviso — v9.8)</a>
        <a href="#secao-oculta-v98">Ir para seção oculta (v9.8)</a>
        <div id="secao-oculta-v98" hidden>Seção oculta de demonstração v9.8</div>
        <button type="submit" form="form-inexistente-v97" class="btn">Submit órfão (v9.7)</button>
        <div style="cursor: pointer; padding: 6px 10px; border: 1px dashed #94a3b8;">Card com cursor: pointer sem ação real (falsa affordance)</div>
        <a href="https://example.org" target="_blank">Link externo sem rel="noopener"</a>
        <button type="button" aria-label="Ação com ícone invisível"><svg width="0" height="0"></svg></button>
        <p style="font-size: 10px; margin: 0;">Texto minúsculo abaixo de 12px para validação de legibilidade.</p>
        <p style="text-transform: uppercase; margin: 0;">Este parágrafo propositalmente longo em caixa alta demonstra como blocos extensos integralmente em maiúsculas prejudicam a velocidade de leitura e a interpretação por leitores de tela em portais públicos.</p>
      </div>
      </div>

      <div class="demo-section" data-demo-category="security">
      <h3>8. Segurança Frontend e Privacidade v11.0 / v12.0 (OWASP / ASVS / LGPD)</h3>
      <div class="demo-row" style="display: grid; gap: 10px;">
        <form action="http://inseguro.example.org/login">
          <input type="password" placeholder="Senha em form GET/HTTP (exemplo)">
        </form>
        <iframe src="https://externo.example.org/embed" title="Embed externo sem sandbox" style="height: 44px;"></iframe>
        <input type="email" placeholder="E-mail com onpaste bloqueado" onpaste="return false">
        <a href="/login?next=https://phishing.example.org/fake">Link com Open Redirect (exemplo v12.0)</a>
        <p style="margin: 0;">Prazo final: 04/05/2026 (data numérica ambígua — exemplo v12.0)</p>
      </div>
      </div>
    </section>

    <section class="card" id="rule-explorer-section" data-portal-panel="explorer" style="margin-top: 20px;" aria-labelledby="rule-explorer-title">
      <h2 id="rule-explorer-title">Explorador Pesquisável de Regras (449 regras)</h2>
      <div class="demo-row">
        <input id="explorer-search" type="search" placeholder="Buscar por ruleId, critério WCAG ou título..." style="flex: 2; min-width: 220px; padding: 8px; border: 1px solid #64748b; border-radius: 6px;" />
        <select id="explorer-category" aria-label="Filtrar categoria no explorador" style="padding: 8px; border: 1px solid #64748b; border-radius: 6px;">
          <option value="all">Todas categorias</option>
          <option value="keyboard">Teclado</option>
          <option value="contrast">Contraste</option>
          <option value="screen-reader">Leitor</option>
          <option value="plain-language">Linguagem</option>
          <option value="usability">Usabilidade</option>
          <option value="security">Segurança</option>
        </select>
        <span id="explorer-count" style="font-size: 13px; font-weight: 700;"></span>
      </div>
      <div id="explorer-results" style="margin-top: 12px; max-height: 300px; overflow-y: auto; font-size: 13px;"></div>
    </section>
  </main>

  <script>
    const bundleCode = ${safeJsonBundle};
    const catalogData = ${safeCatalogJson};
    const portalThemeBtn = document.getElementById('portal-theme-btn');
    if (portalThemeBtn) {
      portalThemeBtn.addEventListener('click', () => {
        const isDark = document.body.classList.toggle('portal-dark');
        portalThemeBtn.setAttribute('aria-pressed', String(isDark));
        portalThemeBtn.textContent = isDark ? '☀️ Tema claro' : '🌙 Tema escuro';
      });
    }
    const portalTabBtns = Array.from(document.querySelectorAll('[data-portal-tab]'));
    const portalPanels = Array.from(document.querySelectorAll('[data-portal-panel]'));
    function activatePortalTab(tabId) {
      for (const btn of portalTabBtns) {
        btn.setAttribute('aria-selected', String(btn.getAttribute('data-portal-tab') === tabId));
      }
      for (const panel of portalPanels) {
        const group = panel.getAttribute('data-portal-panel');
        panel.hidden = tabId !== 'all' && group !== tabId;
      }
    }
    for (const btn of portalTabBtns) {
      btn.addEventListener('click', () => {
        activatePortalTab(btn.getAttribute('data-portal-tab') || 'all');
      });
    }
    const sandboxShareBtn = document.getElementById('sandbox-share-btn');
    if (sandboxShareBtn) {
      sandboxShareBtn.addEventListener('click', async () => {
        const payload = JSON.stringify({
          html: document.getElementById('html-sandbox-input')?.value || '',
          css: document.getElementById('html-sandbox-css')?.value || '',
        });
        const bytes = new TextEncoder().encode(payload);
        let bin = '';
        for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
        const encoded = encodeURIComponent(btoa(bin));
        const shareUrl = window.location.href.split('#')[0] + '#sandbox=' + encoded;
        const st = document.getElementById('sandbox-status');
        try {
          await navigator.clipboard.writeText(shareUrl);
          if (st) st.textContent = 'Link compartilhável copiado!';
        } catch {
          window.location.hash = 'sandbox=' + encoded;
          if (st) st.textContent = 'Hash atualizado na barra de endereço!';
        }
      });
    }
    if (window.location.hash && window.location.hash.startsWith('#sandbox=')) {
      try {
        const raw = decodeURIComponent(window.location.hash.slice('#sandbox='.length));
        const bin = atob(raw);
        const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
        const parsed = JSON.parse(new TextDecoder().decode(bytes));
        const sbHtml = document.getElementById('html-sandbox-input');
        const sbCss = document.getElementById('html-sandbox-css');
        if (sbHtml && typeof parsed.html === 'string') sbHtml.value = parsed.html;
        if (sbCss && typeof parsed.css === 'string') sbCss.value = parsed.css;
        activatePortalTab('sandbox');
      } catch {
        // Hash inválido ignorado
      }
    }
    function bindCompareFile(inputId, textareaId) {
      const fileEl = document.getElementById(inputId);
      const textEl = document.getElementById(textareaId);
      if (!fileEl || !textEl) return;
      fileEl.addEventListener('change', () => {
        const f = fileEl.files && fileEl.files[0];
        if (!f) return;
        const reader = new FileReader();
        reader.onload = () => {
          textEl.value = String(reader.result || '');
        };
        reader.readAsText(f);
      });
    }
    bindCompareFile('compare-base-file', 'compare-base-text');
    bindCompareFile('compare-curr-file', 'compare-curr-text');
    function issueKeyForCompare(i) {
      return (i.ruleId || '') + '::' + (i.selector || '');
    }
    document.getElementById('portal-compare-sample-btn')?.addEventListener('click', () => {
      const baseText = document.getElementById('compare-base-text');
      const currText = document.getElementById('compare-curr-text');
      if (baseText) {
        baseText.value = JSON.stringify({
          summary: { accessibilityScore: { score: 68, grade: 'D' }, usabilityScore: { score: 74, grade: 'C' }, securityScore: { score: 62, grade: 'D' } },
          issues: [
            { ruleId: 'img-alt-missing', selector: '#logo', severity: 'error', title: 'Imagem sem alt' },
            { ruleId: 'color-contrast-minimum', selector: '.hero p', severity: 'error', title: 'Contraste abaixo de 4.5:1' },
            { ruleId: 'security-iframe-missing-sandbox', selector: 'iframe.mapa', severity: 'warning', title: 'Iframe sem sandbox' },
          ],
        }, null, 2);
      }
      if (currText) {
        currText.value = JSON.stringify({
          summary: { accessibilityScore: { score: 86, grade: 'B' }, usabilityScore: { score: 82, grade: 'B' }, securityScore: { score: 78, grade: 'C' } },
          issues: [
            { ruleId: 'security-iframe-missing-sandbox', selector: 'iframe.mapa', severity: 'warning', title: 'Iframe sem sandbox' },
            { ruleId: 'usability-lazy-image-above-the-fold', selector: 'img.banner', severity: 'warning', title: 'Imagem acima da dobra com loading="lazy"' },
          ],
        }, null, 2);
      }
    });
    document.getElementById('portal-compare-clear-btn')?.addEventListener('click', () => {
      ['compare-base-text', 'compare-curr-text'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.value = '';
      });
      const res = document.getElementById('portal-compare-results');
      if (res) { res.innerHTML = ''; res.hidden = true; }
      const st = document.getElementById('portal-compare-status');
      if (st) st.textContent = '';
    });
    let lastCompareMarkdown = '';
    function matchCompareCategory(issue, catFilter) {
      if (!catFilter || catFilter === 'all') return true;
      const cat = String(issue.category || '');
      if (catFilter === 'security') return cat === 'security';
      if (catFilter === 'usability') return cat === 'usability';
      return cat !== 'security' && cat !== 'usability';
    }
    document.getElementById('portal-compare-btn')?.addEventListener('click', () => {
      const st = document.getElementById('portal-compare-status');
      const box = document.getElementById('portal-compare-results');
      const catFilter = document.getElementById('portal-compare-category')?.value || 'all';
      if (!box) return;
      try {
        const base = JSON.parse(document.getElementById('compare-base-text')?.value || '');
        const curr = JSON.parse(document.getElementById('compare-curr-text')?.value || '');
        const baseIssues = (Array.isArray(base.issues) ? base.issues : []).filter((i) => matchCompareCategory(i, catFilter));
        const currIssues = (Array.isArray(curr.issues) ? curr.issues : []).filter((i) => matchCompareCategory(i, catFilter));
        const baseMap = new Map(baseIssues.map((i) => [issueKeyForCompare(i), i]));
        const currMap = new Map(currIssues.map((i) => [issueKeyForCompare(i), i]));
        const resolved = baseIssues.filter((i) => !currMap.has(issueKeyForCompare(i)));
        const added = currIssues.filter((i) => !baseMap.has(issueKeyForCompare(i)));
        const persisting = currIssues.filter((i) => baseMap.has(issueKeyForCompare(i)));
        lastCompareMarkdown = [
          '## Comparação de Relatórios (' + catFilter + ')',
          '- Resolvidos: ' + resolved.length,
          '- Novas regressões: ' + added.length,
          '- Persistentes: ' + persisting.length,
          ...(added.length ? ['', '### Novas regressões', ...added.slice(0, 20).map((i) => '- \`' + (i.ruleId || '') + '\` (' + (i.selector || '') + ') — ' + (i.title || ''))] : []),
          ...(resolved.length ? ['', '### Resolvidos', ...resolved.slice(0, 20).map((i) => '- \`' + (i.ruleId || '') + '\` (' + (i.selector || '') + ') — ' + (i.title || ''))] : []),
        ].join('\\n');
        const fmtDelta = (label, a, b) => {
          if (typeof a !== 'number' || typeof b !== 'number') return '';
          const d = b - a;
          const cls = d >= 0 ? 'compare-pill-ok' : 'compare-pill-err';
          return '<span class="compare-pill ' + cls + '">' + label + ': ' + a + ' → ' + b + ' (' + (d >= 0 ? '+' : '') + d + ')</span>';
        };
        const listHtml = (title, items) => items.length === 0 ? '' :
          '<p style="margin:8px 0 4px;"><strong>' + title + ' (' + items.length + ')</strong></p><ul style="margin:0;padding-left:18px;">' +
          items.slice(0, 20).map((it) => '<li><code>' + (it.ruleId || '') + '</code> (' + (it.selector || '') + ') — ' + (it.title || '') + '</li>').join('') + '</ul>';
        box.innerHTML =
          '<div>' +
            fmtDelta('WCAG', base.summary?.accessibilityScore?.score, curr.summary?.accessibilityScore?.score) +
            fmtDelta('UX', base.summary?.usabilityScore?.score, curr.summary?.usabilityScore?.score) +
            fmtDelta('SEG', base.summary?.securityScore?.score, curr.summary?.securityScore?.score) +
            '<span class="compare-pill compare-pill-ok">Resolvidos: ' + resolved.length + '</span>' +
            '<span class="compare-pill ' + (added.length ? 'compare-pill-err' : 'compare-pill-ok') + '">Novos: ' + added.length + '</span>' +
            '<span class="compare-pill">Persistentes: ' + persisting.length + '</span>' +
          '</div>' +
          listHtml('Novas regressões', added) +
          listHtml('Problemas resolvidos', resolved);
        box.hidden = false;
        if (st) st.textContent = 'Comparação concluída!';
      } catch {
        box.hidden = true;
        if (st) st.textContent = 'Cole ou carregue dois arquivos JSON válidos.';
      }
    });
    document.getElementById('portal-compare-category')?.addEventListener('change', () => {
      const box = document.getElementById('portal-compare-results');
      if (box && !box.hidden) document.getElementById('portal-compare-btn')?.click();
    });
    document.getElementById('portal-compare-copy-md-btn')?.addEventListener('click', async () => {
      const st = document.getElementById('portal-compare-status');
      if (!lastCompareMarkdown) {
        if (st) st.textContent = 'Execute a comparação antes de copiar o diff.';
        return;
      }
      try {
        await navigator.clipboard.writeText(lastCompareMarkdown);
        if (st) st.textContent = 'Diff Markdown copiado!';
      } catch {
        if (st) st.textContent = 'Não foi possível copiar automaticamente.';
      }
    });
    bindCompareFile('portal-convert-file', 'portal-convert-input');
    document.getElementById('portal-convert-btn')?.addEventListener('click', () => {
      const st = document.getElementById('portal-convert-status');
      const outEl = document.getElementById('portal-convert-output');
      const fmt = document.getElementById('portal-convert-format')?.value || 'executive';
      if (!outEl) return;
      try {
        const rep = JSON.parse(document.getElementById('portal-convert-input')?.value || '');
        const issues = Array.isArray(rep.issues) ? rep.issues : [];
        if (fmt === 'jira-csv') {
          const esc = (v) => '"' + String(v || '').replace(/"/g, '""') + '"';
          outEl.value = ['Summary,Priority,Labels,Description', ...issues.map((i) => [esc(i.title), esc(i.severity === 'error' ? 'High' : 'Medium'), esc(i.ruleId), esc((i.selector || '') + ' — ' + (i.recommendation || ''))].join(','))].join('\\n');
        } else if (fmt === 'vpat') {
          outEl.value = ['# VPAT Simplificado — ' + (rep.pageTitle || 'Portal'), '', '| Regra | Critério | Nível | Severidade | Seletor |', '| --- | --- | --- | --- | --- |', ...issues.map((i) => '| ' + (i.ruleId || '') + ' | ' + (i.wcagCriterion || '') + ' | ' + (i.wcagLevel || '') + ' | ' + (i.severity || '') + ' | ' + (i.selector || '') + ' |')].join('\\n');
        } else if (fmt === 'action-plan') {
          const ordered = [...issues].sort((a, b) => (a.severity === b.severity ? 0 : a.severity === 'error' ? -1 : 1));
          outEl.value = ['# Plano de Ação Priorizado', '', ...ordered.map((i, idx) => (idx + 1) + '. [' + String(i.severity || '').toUpperCase() + '] **' + (i.title || '') + '** (\`' + (i.ruleId || '') + '\` em \`' + (i.selector || '') + '\`) — ' + (i.recommendation || ''))].join('\\n');
        } else {
          const wcag = rep.summary?.accessibilityScore;
          const ux = rep.summary?.usabilityScore;
          const sec = rep.summary?.securityScore;
          outEl.value = [
            'Resumo Executivo — ' + (rep.pageTitle || 'Portal'),
            'URL: ' + (rep.url || '-'),
            'WCAG: ' + (wcag ? wcag.score + '/100 (' + wcag.grade + ')' : 'N/A') + ' | UX: ' + (ux ? ux.score + '/100 (' + ux.grade + ')' : 'N/A') + ' | SEG: ' + (sec ? sec.score + '/100 (' + sec.grade + ')' : 'N/A'),
            'Total de ocorrências: ' + issues.length,
            '',
            ...issues.slice(0, 10).map((i) => '- [' + (i.wcagCriterion || i.category || '') + '] ' + (i.title || '') + ' (' + (i.selector || '') + ')'),
          ].join('\\n');
        }
        if (st) st.textContent = 'Relatório convertido!';
      } catch {
        outEl.value = '';
        if (st) st.textContent = 'Cole ou carregue um JSON válido.';
      }
    });
    document.getElementById('portal-convert-copy-btn')?.addEventListener('click', async () => {
      const st = document.getElementById('portal-convert-status');
      const val = document.getElementById('portal-convert-output')?.value || '';
      if (!val) return;
      try {
        await navigator.clipboard.writeText(val);
        if (st) st.textContent = 'Saída copiada!';
      } catch {
        if (st) st.textContent = 'Não foi possível copiar automaticamente.';
      }
    });
    const demoFilterBtns = Array.from(document.querySelectorAll('[data-demo-filter]'));
    const demoSections = Array.from(document.querySelectorAll('[data-demo-category]'));
    for (const btn of demoFilterBtns) {
      btn.addEventListener('click', () => {
        const active = btn.getAttribute('data-demo-filter') || 'all';
        for (const item of demoFilterBtns) {
          item.setAttribute('aria-pressed', String(item === btn));
        }
        for (const sec of demoSections) {
          const cat = sec.getAttribute('data-demo-category');
          sec.hidden = active !== 'all' && cat !== active;
        }
      });
    }
    function buildLoaderHref(rawUrl) {
      const safe = JSON.stringify(String(rawUrl || '').trim());
      return 'javascript:(function(){var s=document.createElement("script");s.src=' + safe + ';document.head.appendChild(s);})();';
    }
    const loaderInput = document.getElementById('loader-url-input');
    const loaderLink = document.getElementById('loader-bookmarklet-link');
    function syncLoaderHref() {
      loaderLink.href = buildLoaderHref(loaderInput.value);
    }
    loaderInput.addEventListener('input', syncLoaderHref);
    syncLoaderHref();
    document.getElementById('copy-loader-btn').addEventListener('click', async () => {
      const feedback = document.getElementById('copy-loader-feedback');
      try {
        await navigator.clipboard.writeText(loaderLink.href);
        feedback.textContent = 'Loader copiado!';
      } catch {
        const temp = document.createElement('textarea');
        temp.value = loaderLink.href;
        temp.style.position = 'fixed';
        temp.style.opacity = '0';
        document.body.appendChild(temp);
        temp.select();
        document.execCommand('copy');
        temp.remove();
        feedback.textContent = 'Loader copiado!';
      }
    });
    document.getElementById('copy-script-btn').addEventListener('click', async () => {
      const feedback = document.getElementById('copy-feedback');
      try {
        await navigator.clipboard.writeText(bundleCode);
        feedback.textContent = 'Copiado!';
      } catch {
        const box = document.getElementById('console-script-box');
        box.select();
        document.execCommand('copy');
        feedback.textContent = 'Selecionado e copiado!';
      }
    });
    document.getElementById('run-demo-btn').addEventListener('click', () => {
      const scriptEl = document.createElement('script');
      scriptEl.textContent = bundleCode;
      document.body.appendChild(scriptEl);
      scriptEl.remove();
    });
    const cliSelect = document.getElementById('cli-mode-select');
    const cliTargetInput = document.getElementById('cli-target-input');
    const cliOptStates = document.getElementById('cli-opt-states');
    const cliOptVitals = document.getElementById('cli-opt-vitals');
    const cliOptEmag = document.getElementById('cli-opt-emag');
    const cliOptZip = document.getElementById('cli-opt-zip');
    const cliOptSec = document.getElementById('cli-opt-sec');
    const cliPreview = document.getElementById('cli-command-preview');
    function updateCliCommand() {
      const mode = cliSelect.value;
      const target = (cliTargetInput && cliTargetInput.value.trim()) || (mode === 'audit:lint' ? 'src/' : mode === 'audit:file' ? 'pagina.html' : 'https://portal.gov.local');
      const parts = ['npm run', mode, '--', target];
      if (cliOptEmag && cliOptEmag.checked && mode !== 'audit:lint') parts.push('--profile emag-3.1');
      if (cliOptStates && cliOptStates.checked && mode === 'audit:browser') parts.push('--run-states');
      if (cliOptVitals && cliOptVitals.checked && mode === 'audit:browser') parts.push('--web-vitals');
      if (cliOptSec && cliOptSec.checked && (mode === 'audit:file' || mode === 'audit:browser')) parts.push('--min-security-score 80');
      if (cliOptZip && cliOptZip.checked && (mode === 'audit:file' || mode === 'audit:browser')) parts.push('--out-evidence-zip evidencias.zip');
      if (mode === 'audit:file' || mode === 'audit:browser') parts.push('--out-html relatorio.html');
      if (mode === 'audit:crawl') parts.push('--max-pages 20 --out-json crawl.json');
      cliPreview.textContent = parts.join(' ');
    }
    [cliSelect, cliTargetInput, cliOptStates, cliOptVitals, cliOptEmag, cliOptZip, cliOptSec].forEach((el) => {
      if (el) el.addEventListener('change', updateCliCommand);
      if (el && el.tagName === 'INPUT') el.addEventListener('input', updateCliCommand);
    });
    updateCliCommand();
    document.getElementById('copy-cli-btn').addEventListener('click', async () => {
      const feedback = document.getElementById('copy-cli-feedback');
      const cmd = cliPreview.textContent || '';
      try {
        await navigator.clipboard.writeText(cmd);
        feedback.textContent = 'Comando copiado!';
      } catch {
        const temp = document.createElement('textarea');
        temp.value = cmd;
        temp.style.position = 'fixed';
        temp.style.opacity = '0';
        document.body.appendChild(temp);
        temp.select();
        document.execCommand('copy');
        temp.remove();
        feedback.textContent = 'Comando copiado!';
      }
    });
    function sanitizeSandboxHtml(rawHtml) {
      const tpl = document.createElement('template');
      tpl.innerHTML = String(rawHtml || '');
      tpl.content.querySelectorAll('script').forEach((n) => n.remove());
      tpl.content.querySelectorAll('*').forEach((el) => {
        Array.from(el.attributes).forEach((attr) => {
          const name = attr.name.toLowerCase();
          if (name.startsWith('on')) el.removeAttribute(attr.name);
          if ((name === 'href' || name === 'src') && /^\\s*javascript:/i.test(attr.value)) {
            el.removeAttribute(attr.name);
          }
        });
      });
      return tpl.content;
    }
    function sanitizeSandboxCss(rawCss) {
      return String(rawCss || '')
        .replace(/@import[^;]*;?/gi, '')
        .replace(/expression\\s*\\(/gi, '')
        .replace(/javascript\\s*:/gi, '');
    }
    const sandboxPresets = {
      form: {
        html: '<form>\\n  <label for="id-ausente">Nome</label>\\n  <input type="number" name="cpf" placeholder="CPF">\\n  <input type="text" name="email_contato" placeholder="voce@orgao.gov.br">\\n  <button>Cancelar</button>\\n</form>',
        css: '',
      },
      modal: {
        html: '<div role="dialog" style="padding:12px;border:1px solid #334155;background:#fff;">\\n  <p>Confirmar envio?</p>\\n  <button type="button">OK</button>\\n</div>',
        css: '',
      },
      table: {
        html: '<table><tr><td>Nome</td><td>Protocolo</td></tr><tr><td>Ana</td><td>https://portal.gov.br/protocolo/00001111222233334444</td></tr></table>',
        css: 'table td { max-width: 120px; border: 1px solid #cbd5e1; padding: 4px; }',
      },
      controls: {
        html: '<div><a href="/item/undefined">Abrir item</a> <a href="https://example.org" target="_blank">Externo</a> <button type="submit" form="inexistente">Enviar</button></div>',
        css: '',
      },
      overflow: {
        html: '<div class="sb-clip-box"><p>Texto extenso que será cortado verticalmente pelo container com altura fixa e overflow hidden sem botão para expandir nem barra de rolagem.</p><button type="button">Confirmar</button></div>',
        css: '.sb-clip-box { height: 52px; overflow: hidden; border: 1px solid #dc2626; padding: 6px; }',
      },
      security: {
        html: '<form action="http://inseguro.example.org/login"><input type="password" placeholder="Senha"></form><iframe src="https://externo.example.org/embed"></iframe>',
        css: '',
      },
    };
    const sandboxInput = document.getElementById('html-sandbox-input');
    const sandboxCssInput = document.getElementById('html-sandbox-css');
    const sandboxPreview = document.getElementById('html-sandbox-preview');
    const sandboxSummary = document.getElementById('html-sandbox-summary');
    const sandboxStatus = document.getElementById('sandbox-status');
    function escHtmlPortal(raw) {
      return String(raw || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }
    const SANDBOX_DRAFT_KEY = 'wcag_portal_sandbox_draft_v14';
    function saveSandboxDraft() {
      try {
        localStorage.setItem(SANDBOX_DRAFT_KEY, JSON.stringify({
          html: sandboxInput?.value || '',
          css: sandboxCssInput?.value || '',
        }));
      } catch {}
    }
    function restoreSandboxDraft(silent) {
      try {
        const raw = localStorage.getItem(SANDBOX_DRAFT_KEY);
        if (!raw) return false;
        const draft = JSON.parse(raw);
        if (sandboxInput && typeof draft.html === 'string' && draft.html) sandboxInput.value = draft.html;
        if (sandboxCssInput && typeof draft.css === 'string') sandboxCssInput.value = draft.css;
        if (!silent && sandboxStatus) sandboxStatus.textContent = 'Rascunho restaurado!';
        return true;
      } catch {
        return false;
      }
    }
    sandboxInput?.addEventListener('input', saveSandboxDraft);
    sandboxCssInput?.addEventListener('input', saveSandboxDraft);
    document.getElementById('sandbox-restore-btn')?.addEventListener('click', () => {
      if (!restoreSandboxDraft(false) && sandboxStatus) {
        sandboxStatus.textContent = 'Nenhum rascunho salvo encontrado.';
      }
    });
    if (!window.location.hash.startsWith('#sandbox=')) {
      restoreSandboxDraft(true);
    }
    const symptomAliases = {
      'botao nao funciona': 'button dead clique tabindex type submit',
      'texto cortado': 'overflow ellipsis clip truncated 1.4.10',
      'senha vazando': 'password get token cookie hash storage',
      'modal preso': 'dialog inert trap escape foco 2.4.3',
      'cabecalho': 'header csp hsts cors cookie x-frame',
      'captcha': 'captcha audio alternativa 3.3.8',
    };
    function renderExplorer() {
      const rawQ = (document.getElementById('explorer-search')?.value || '').trim().toLowerCase();
      const normQ = rawQ.normalize('NFD').replace(/[\\u0300-\\u036f]/g, '');
      const expandedTerms = [rawQ];
      Object.keys(symptomAliases).forEach((k) => {
        if (normQ && (normQ.includes(k) || k.includes(normQ))) expandedTerms.push(symptomAliases[k]);
      });
      const qTokens = expandedTerms.join(' ').trim().split(/\\s+/).filter(Boolean);
      const cat = document.getElementById('explorer-category')?.value || 'all';
      const box = document.getElementById('explorer-results');
      const countEl = document.getElementById('explorer-count');
      if (!box || !countEl) return;
      const matches = catalogData.filter((r) => {
        if (cat !== 'all' && r.category !== cat) return false;
        if (!rawQ) return true;
        const hay = (r.ruleId + ' ' + r.wcagCriterion + ' ' + r.title + ' ' + (r.recommendation || '')).toLowerCase();
        if (hay.includes(rawQ)) return true;
        return qTokens.some((tok) => tok.length >= 3 && hay.includes(tok));
      });
      countEl.textContent = matches.length + ' de ' + catalogData.length;
      box.innerHTML = matches.slice(0, 60).map((r) =>
        '<details class="explorer-rule-item"><summary><strong>[' + escHtmlPortal(r.category) + ' / ' + escHtmlPortal(r.severity) + ']</strong> <code>' + escHtmlPortal(r.ruleId) + '</code> (' + escHtmlPortal(r.wcagCriterion) + ') — ' + escHtmlPortal(r.title) + '</summary>' +
        '<div class="explorer-rule-detail">' +
          (r.emagRecommendation ? '<div><strong>eMAG 3.1:</strong> ' + escHtmlPortal(r.emagRecommendation) + '</div>' : '') +
          (r.howItAffects ? '<div><strong>Impacto humano:</strong> ' + escHtmlPortal(r.howItAffects) + '</div>' : '') +
          (r.recommendation ? '<div><strong>Recomendação:</strong> ' + escHtmlPortal(r.recommendation) + '</div>' : '') +
          (r.before ? '<div><strong>Antes:</strong><pre>' + escHtmlPortal(r.before) + '</pre></div>' : '') +
          (r.after ? '<div><strong>Depois:</strong><pre>' + escHtmlPortal(r.after) + '</pre></div>' : '') +
        '</div></details>'
      ).join('') || '<em>Nenhuma regra encontrada.</em>';
    }
    document.getElementById('explorer-search')?.addEventListener('input', renderExplorer);
    document.getElementById('explorer-category')?.addEventListener('change', renderExplorer);
    renderExplorer();
    document.querySelectorAll('[data-sandbox-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-sandbox-preset');
        const preset = key && sandboxPresets[key];
        if (!preset) return;
        sandboxInput.value = preset.html;
        sandboxCssInput.value = preset.css;
        sandboxStatus.textContent = 'Preset "' + btn.textContent + '" carregado.';
      });
    });
    document.getElementById('sandbox-sample-btn').addEventListener('click', () => {
      sandboxInput.value = sandboxPresets.form.html;
      sandboxCssInput.value = sandboxPresets.form.css;
      sandboxStatus.textContent = 'Exemplo carregado.';
    });
    document.getElementById('sandbox-clear-btn').addEventListener('click', () => {
      sandboxInput.value = '';
      sandboxCssInput.value = '';
      sandboxPreview.innerHTML = '';
      sandboxPreview.hidden = true;
      sandboxStatus.textContent = 'Sandbox limpo.';
    });
    document.getElementById('sandbox-audit-btn').addEventListener('click', () => {
      const raw = sandboxInput.value.trim();
      if (!raw) {
        sandboxStatus.textContent = 'Cole um trecho HTML antes de auditar.';
        sandboxInput.focus();
        return;
      }
      sandboxPreview.innerHTML = '';
      const rawCss = sanitizeSandboxCss(sandboxCssInput.value.trim());
      if (rawCss) {
        const styleEl = document.createElement('style');
        styleEl.textContent = rawCss;
        sandboxPreview.appendChild(styleEl);
      }
      sandboxPreview.appendChild(sanitizeSandboxHtml(raw));
      sandboxPreview.hidden = false;
      if (sandboxSummary) {
        const imgsNoAlt = sandboxPreview.querySelectorAll('img:not([alt])').length;
        const ifrNoSb = sandboxPreview.querySelectorAll('iframe:not([sandbox])').length;
        const pwdGet = Array.from(sandboxPreview.querySelectorAll('form')).filter((f) => f.querySelector('input[type="password"]') && (f.getAttribute('method') || 'get').toLowerCase() !== 'post').length;
        sandboxSummary.hidden = false;
        sandboxSummary.textContent = 'Resumo rápido (escopo isolado #html-sandbox-preview): img sem alt=' + imgsNoAlt + ' · iframe sem sandbox=' + ifrNoSb + ' · form senha GET=' + pwdGet + '.';
      }
      if (window.__wcagAuditorHandle && typeof window.__wcagAuditorHandle.setScopeElement === 'function') {
        window.__wcagAuditorHandle.setScopeElement(sandboxPreview);
        sandboxStatus.textContent = 'Trecho renderizado e auditado em escopo isolado!';
      } else if (window.__wcagAuditorHandle && typeof window.__wcagAuditorHandle.revalidate === 'function') {
        void window.__wcagAuditorHandle.revalidate();
        sandboxStatus.textContent = 'Trecho renderizado e revalidado no escopo isolado!';
      } else {
        window.__wcagInitialScopeElement = sandboxPreview;
        const scriptEl = document.createElement('script');
        scriptEl.textContent = bundleCode;
        document.body.appendChild(scriptEl);
        scriptEl.remove();
        sandboxStatus.textContent = 'Trecho renderizado e painel aberto já escopado no sandbox!';
      }
    });
    const shadowHost = document.getElementById('demo-shadow-widget');
    if (shadowHost && typeof shadowHost.attachShadow === 'function') {
      const shadow = shadowHost.attachShadow({ mode: 'open' });
      shadow.innerHTML = '<div style="background:#ffffff;padding:8px;"><button id="shadow-ok" type="button">Botão no Shadow DOM (OK)</button> <span id="shadow-low" style="color:#94a3b8;font-size:14px;">Texto fraco no Shadow DOM</span> <img id="shadow-img" width="24" height="24" src="data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2724%27 height=%2724%27/%3E"></div>';
    }
  </script>
</body>
</html>`;
}
