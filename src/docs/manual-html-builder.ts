import { MANUAL_DEVTOOLS_ENTRIES, MANUAL_KEYBOARD_SHORTCUTS } from './manual-devtools-entries';
import { MANUAL_PANEL_ENTRIES } from './manual-panel-entries';
import type { ManualControlEntry, ManualPillar } from './manual-types';

const PILLARS: ReadonlyArray<ManualPillar> = [
  'Acessibilidade',
  'Usabilidade',
  'Implementação',
  'Segurança',
  'Governança',
  'Interface',
];

function esc(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function slugify(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/**
 * Gera o documento HTML autocontido `docs/manual-interface.html`, otimizado para
 * leitura acessível (WCAG 2.2 AA), busca instantânea e impressão/salvamento em PDF.
 */
export function buildInterfaceManualHtml(): string {
  const allEntries: ReadonlyArray<ManualControlEntry> = [
    ...MANUAL_PANEL_ENTRIES,
    ...MANUAL_DEVTOOLS_ENTRIES,
  ];
  const sectionsMap = new Map<string, ManualControlEntry[]>();
  for (const entry of allEntries) {
    const existing = sectionsMap.get(entry.section) ?? [];
    existing.push(entry);
    sectionsMap.set(entry.section, existing);
  }
  const sections = Array.from(sectionsMap.entries());

  const tocHtml = sections
    .map(
      ([sectionName, items]) =>
        `<li><a href="#sec-${slugify(sectionName)}">${esc(sectionName)}</a> <span class="count-pill">${items.length}</span></li>`,
    )
    .join('\n          ');

  const sectionsHtml = sections
    .map(([sectionName, items]) => {
      const id = `sec-${slugify(sectionName)}`;
      const surface = items[0]?.surface ?? 'panel';
      const cards = items
        .map((item) => {
          const searchText = [
            item.label,
            item.id,
            item.section,
            item.pillar,
            item.shortcut ?? '',
            item.whatItDoes,
            item.objective,
            item.resultPresentation,
          ]
            .join(' ')
            .toLowerCase();
          return `        <article class="control-card" data-surface="${item.surface}" data-pillar="${esc(item.pillar)}" data-search="${esc(searchText)}">
          <div class="card-head">
            <h3>${esc(item.label)}</h3>
            <div class="badges">
              <span class="badge surface-${item.surface}">${item.surface === 'panel' ? 'Painel Flutuante' : 'Extensão DevTools'}</span>
              <span class="badge pillar">${esc(item.pillar)}</span>
              ${item.shortcut ? `<kbd>${esc(item.shortcut)}</kbd>` : ''}
            </div>
          </div>
          <p class="meta-id">Identificador: <code>${esc(item.id)}</code></p>
          <dl class="detail-grid">
            <div><dt>O que faz</dt><dd>${esc(item.whatItDoes)}</dd></div>
            <div><dt>Objetivo</dt><dd>${esc(item.objective)}</dd></div>
            <div><dt>Como o resultado é apresentado</dt><dd>${esc(item.resultPresentation)}</dd></div>
          </dl>
        </article>`;
        })
        .join('\n');

      return `      <section id="${id}" class="manual-section" data-section-surface="${surface}">
        <h2>${esc(sectionName)} <span class="section-count">(${items.length})</span></h2>
        <div class="cards-grid">
${cards}
        </div>
      </section>`;
    })
    .join('\n\n');

  const shortcutsHtml = MANUAL_KEYBOARD_SHORTCUTS.map(
    (s) =>
      `<tr><td><kbd>${esc(s.keys)}</kbd></td><td>${esc(s.surface)}</td><td>${esc(s.action)}</td></tr>`,
  ).join('\n          ');

  const pillarOptions = PILLARS.map((p) => `<option value="${esc(p)}">${esc(p)}</option>`).join(
    '\n            ',
  );

  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Manual Completo da Interface — WCAG Accessibility Auditor v17.0 (449 regras)</title>
  <style>
    :root { --bg:#f8fafc; --card:#ffffff; --ink:#0f172a; --muted:#334155; --line:#cbd5e1; --accent:#1d4ed8; --accent-dark:#1e3a8a; --soft:#eff6ff; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; background: var(--bg); color: var(--ink); line-height: 1.5; }
    .skip-link { position: absolute; left: -9999px; top: 8px; background: var(--ink); color: #fff; padding: 8px 14px; border-radius: 6px; font-weight: 700; z-index: 100; }
    .skip-link:focus { left: 12px; }
    a:focus-visible, button:focus-visible, input:focus-visible, select:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
    header { background: #0f172a; color: #fff; padding: 28px 20px; border-bottom: 4px solid #2563eb; }
    .wrap { max-width: 1120px; margin: 0 auto; padding: 0 20px; }
    h1 { margin: 0 0 8px; font-size: 26px; }
    .subtitle { margin: 0 0 16px; color: #e2e8f0; max-width: 820px; }
    .hero-stats { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
    .stat-chip { background: rgba(255,255,255,.12); border: 1px solid rgba(148,163,184,.4); border-radius: 999px; padding: 5px 12px; font-size: 13px; font-weight: 700; }
    .print-btn { background: #2563eb; color: #fff; border: 1px solid #93c5fd; border-radius: 8px; padding: 8px 16px; font-size: 14px; font-weight: 700; cursor: pointer; margin-left: auto; }
    .print-btn:hover { background: #1d4ed8; }
    .controls-bar { background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 14px; margin: 20px 0; display: grid; grid-template-columns: 2fr 1fr 1fr; gap: 10px; align-items: end; }
    .field label { display: block; font-size: 12px; font-weight: 700; color: var(--muted); margin-bottom: 4px; }
    .field input, .field select { width: 100%; padding: 8px 10px; border: 1px solid #64748b; border-radius: 6px; font-size: 14px; background: #fff; color: var(--ink); }
    .status-line { margin: 0 0 16px; font-size: 13px; font-weight: 600; color: var(--muted); }
    .toc-box { background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 16px 20px; margin-bottom: 24px; }
    .toc-box h2 { margin: 0 0 10px; font-size: 17px; }
    .toc-list { margin: 0; padding-left: 18px; columns: 2 280px; column-gap: 24px; font-size: 14px; }
    .toc-list li { margin-bottom: 5px; break-inside: avoid; }
    .toc-list a { color: var(--accent); text-decoration: none; font-weight: 600; }
    .toc-list a:hover { text-decoration: underline; }
    .count-pill { background: #e2e8f0; color: var(--ink); border-radius: 999px; font-size: 11px; font-weight: 700; padding: 1px 7px; }
    .manual-section { margin-bottom: 30px; }
    .manual-section h2 { font-size: 20px; border-bottom: 2px solid var(--line); padding-bottom: 6px; margin: 0 0 14px; }
    .section-count { font-size: 14px; color: var(--muted); font-weight: 600; }
    .cards-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(330px, 1fr)); gap: 14px; }
    .control-card { background: var(--card); border: 1px solid var(--line); border-left: 4px solid var(--accent); border-radius: 8px; padding: 14px; break-inside: avoid; }
    .card-head { display: flex; justify-content: space-between; gap: 8px; align-items: flex-start; flex-wrap: wrap; }
    .control-card h3 { margin: 0; font-size: 15px; color: var(--ink); }
    .badges { display: flex; gap: 4px; flex-wrap: wrap; align-items: center; }
    .badge { font-size: 11px; font-weight: 700; border-radius: 4px; padding: 2px 6px; }
    .surface-panel { background: #dbeafe; color: #1e3a8a; }
    .surface-devtools { background: #dcfce7; color: #14532d; }
    .pillar { background: #f1f5f9; color: #0f172a; border: 1px solid #cbd5e1; }
    kbd { background: #e2e8f0; border: 1px solid #94a3b8; border-radius: 4px; padding: 1px 6px; font-family: ui-monospace, Consolas, monospace; font-size: 11px; font-weight: 700; }
    .meta-id { margin: 5px 0 8px; font-size: 12px; color: var(--muted); }
    code { font-family: ui-monospace, Consolas, monospace; font-size: 12px; background: #f1f5f9; padding: 1px 4px; border-radius: 3px; }
    .detail-grid { margin: 0; display: grid; gap: 7px; font-size: 13px; }
    .detail-grid dt { font-weight: 700; color: var(--accent-dark); font-size: 12px; text-transform: uppercase; letter-spacing: .03em; }
    .detail-grid dd { margin: 1px 0 0; color: var(--ink); }
    table { width: 100%; border-collapse: collapse; background: var(--card); border: 1px solid var(--line); }
    th, td { border: 1px solid var(--line); padding: 8px 10px; text-align: left; font-size: 13px; }
    thead th { background: #0f172a; color: #fff; }
    .pdf-tip { background: var(--soft); border: 1px solid #93c5fd; border-radius: 8px; padding: 12px 16px; margin: 20px 0 40px; font-size: 14px; }
    footer { text-align: center; padding: 20px; font-size: 12px; color: var(--muted); border-top: 1px solid var(--line); }
    [hidden] { display: none !important; }
    @media (max-width: 720px) { .controls-bar { grid-template-columns: 1fr; } .print-btn { margin-left: 0; } }
    @media print {
      body { background: #fff; font-size: 10pt; }
      header { background: #fff; color: #000; border-bottom: 2px solid #000; padding: 12px 0; }
      .subtitle { color: #1f2937; }
      .stat-chip { border: 1px solid #000; background: #fff; color: #000; }
      .print-btn, .controls-bar, .skip-link, #manual-status { display: none !important; }
      .cards-grid { display: block; }
      .control-card { margin-bottom: 8px; border: 1px solid #999; border-left: 3px solid #000; page-break-inside: avoid; }
      .manual-section { page-break-inside: auto; }
      thead th { background: #e5e7eb; color: #000; }
      a { color: #000; text-decoration: none; }
    }
  </style>
</head>
<body>
  <a class="skip-link" href="#conteudo-principal">Ir para o conteúdo principal</a>
  <header>
    <div class="wrap">
      <h1>Manual Completo da Interface — WCAG Accessibility Auditor v17.0</h1>
      <p class="subtitle">Guia oficial com 100% dos botões, abas, filtros, simuladores, modais e exportadores do <strong>Painel Flutuante</strong> e da <strong>Extensão Chrome DevTools</strong>: o que cada opção faz, qual seu objetivo e como o resultado é apresentado.</p>
      <div class="hero-stats">
        <span class="stat-chip">${MANUAL_PANEL_ENTRIES.length} controles no Painel</span>
        <span class="stat-chip">${MANUAL_DEVTOOLS_ENTRIES.length} controles no DevTools</span>
        <span class="stat-chip">${sections.length} seções</span>
        <span class="stat-chip">449 regras catalogadas</span>
        <button id="btn-print-pdf" class="print-btn" type="button" data-hint="Abre a janela de impressão do navegador para salvar este manual em PDF.">🖨️ Imprimir / Salvar como PDF</button>
      </div>
    </div>
  </header>

  <main id="conteudo-principal" class="wrap">
    <section class="controls-bar" aria-label="Filtros do manual">
      <div class="field">
        <label for="manual-search">Buscar botão, função, objetivo ou resultado</label>
        <input id="manual-search" type="search" placeholder="Ex.: contraste, LGPD, headers, VPAT, teclado, PDF..." />
      </div>
      <div class="field">
        <label for="manual-surface">Superfície</label>
        <select id="manual-surface">
          <option value="all">Todas (Painel + DevTools)</option>
          <option value="panel">Painel Flutuante</option>
          <option value="devtools">Extensão Chrome DevTools</option>
        </select>
      </div>
      <div class="field">
        <label for="manual-pillar">Pilar / Objetivo</label>
        <select id="manual-pillar">
          <option value="all">Todos os pilares</option>
          ${pillarOptions}
        </select>
      </div>
    </section>

    <p id="manual-status" class="status-line" aria-live="polite">Exibindo todos os ${allEntries.length} controles disponíveis.</p>

    <nav class="toc-box" aria-label="Sumário das seções">
      <h2>Sumário por Seção</h2>
      <ul class="toc-list">
          ${tocHtml}
          <li><a href="#sec-atalhos-teclado">Atalhos de Teclado</a> <span class="count-pill">${MANUAL_KEYBOARD_SHORTCUTS.length}</span></li>
          <li><a href="#sec-salvar-pdf">Como salvar em PDF</a></li>
      </ul>
    </nav>

${sectionsHtml}

    <section id="sec-atalhos-teclado" class="manual-section">
      <h2>Atalhos de Teclado <span class="section-count">(${MANUAL_KEYBOARD_SHORTCUTS.length})</span></h2>
      <table>
        <thead>
          <tr><th>Teclas</th><th>Onde funciona</th><th>Ação executada</th></tr>
        </thead>
        <tbody>
          ${shortcutsHtml}
        </tbody>
      </table>
    </section>

    <section id="sec-salvar-pdf" class="pdf-tip">
      <h2>Como salvar este manual em PDF</h2>
      <p>Clique no botão <strong>🖨️ Imprimir / Salvar como PDF</strong> no topo (ou pressione <kbd>Ctrl+P</kbd> / <kbd>Cmd+P</kbd>), escolha o destino <strong>Salvar como PDF</strong> e ative <em>Gráficos de segundo plano</em> se desejar preservar os badges coloridos. O layout <code>@media print</code> oculta automaticamente a barra de busca e evita que cartões sejam cortados ao meio entre páginas.</p>
    </section>
  </main>

  <footer>
    WCAG Accessibility Auditor v17.0.0 · Gerado automaticamente a partir de <code>src/docs/manual-panel-entries.ts</code> e <code>src/docs/manual-devtools-entries.ts</code> (execute <code>npm run docs:manual</code> após criar ou alterar botões).
  </footer>

  <script>
    (function () {
      var searchInput = document.getElementById('manual-search');
      var surfaceSelect = document.getElementById('manual-surface');
      var pillarSelect = document.getElementById('manual-pillar');
      var statusEl = document.getElementById('manual-status');
      var printBtn = document.getElementById('btn-print-pdf');
      var cards = Array.prototype.slice.call(document.querySelectorAll('.control-card'));
      var sections = Array.prototype.slice.call(document.querySelectorAll('.manual-section[data-section-surface]'));

      if (printBtn) {
        printBtn.addEventListener('click', function () { window.print(); });
      }

      function applyFilters() {
        var q = (searchInput.value || '').trim().toLowerCase();
        var surf = surfaceSelect.value;
        var pil = pillarSelect.value;
        var visible = 0;

        cards.forEach(function (card) {
          var matchSurf = surf === 'all' || card.getAttribute('data-surface') === surf;
          var matchPil = pil === 'all' || card.getAttribute('data-pillar') === pil;
          var matchQ = !q || (card.getAttribute('data-search') || '').indexOf(q) !== -1;
          var show = matchSurf && matchPil && matchQ;
          card.hidden = !show;
          if (show) visible += 1;
        });

        sections.forEach(function (sec) {
          var anyVisible = sec.querySelector('.control-card:not([hidden])');
          sec.hidden = !anyVisible;
        });

        statusEl.textContent = 'Mostrando ' + visible + ' de ' + cards.length + ' controle(s).';
      }

      searchInput.addEventListener('input', applyFilters);
      surfaceSelect.addEventListener('change', applyFilters);
      pillarSelect.addEventListener('change', applyFilters);
    })();
  </script>
</body>
</html>
`;
}
