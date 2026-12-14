let latestReport = null;

function evalInPage(expression) {
  return new Promise((resolve, reject) => {
    chrome.devtools.inspectedWindow.eval(expression, (result, exceptionInfo) => {
      if (exceptionInfo && (exceptionInfo.isException || exceptionInfo.isError)) {
        reject(
          new Error(exceptionInfo.description || exceptionInfo.value || 'DevTools eval error'),
        );
        return;
      }
      resolve(result);
    });
  });
}

async function ensureAuditorLibInjected() {
  const alreadyLoaded = await evalInPage(
    'Boolean(window.WcagAuditor && window.WcagAuditor.runAccessibilityAuditAsync)',
  );
  if (alreadyLoaded) {
    return;
  }
  const resp = await fetch(chrome.runtime.getURL('lib/a11y-auditor.global.js'));
  const code = await resp.text();
  await evalInPage(code);
}

async function runDevtoolsAudit() {
  const summaryBar = document.getElementById('summary-bar');
  summaryBar.className = 'summary';
  summaryBar.textContent = 'Auditando página...';

  const includeAAA = document.getElementById('opt-aaa').checked;
  const profile = document.getElementById('opt-profile').value;

  try {
    await ensureAuditorLibInjected();
    const optsJson = JSON.stringify({ includeAAA, profile });
    const rawJson = await evalInPage(
      `(async function(){ var r = await window.WcagAuditor.runAccessibilityAuditAsync(document, window, ${optsJson}); return window.WcagAuditor.serializeReportToJson(r); })()`,
    );
    latestReport = JSON.parse(rawJson);
    renderReport();
  } catch (err) {
    summaryBar.className = 'summary fail';
    summaryBar.textContent = `Erro ao auditar: ${err instanceof Error ? err.message : String(err)}`;
  }
}

async function injectPageOverlay() {
  const resp = await fetch(chrome.runtime.getURL('lib/a11y-auditor.bundle.js'));
  const code = await resp.text();
  await evalInPage(code);
}

const DISABILITY_SHORT_LABELS = {
  'blind-screen-reader': '🦯 Cegueira',
  'low-vision': '🔍 Baixa Visão',
  'color-blind': '🎨 Daltonismo',
  'deaf-hard-of-hearing': '🧏 Surdez',
  'limited-hearing': '🦻 Audição Limitada',
  'speech-voice-control': '🎙️ Voz / Fala',
  'keyboard-motor': '⌨️ Motora / Teclado',
  'limited-reach': '🖐️ Alcance Limitado',
  'photosensitive-vestibular': '⚡ Fotossensível',
  'cognitive-dyslexia': '🧠 Cognitiva / Dislexia',
  'privacy-assistive': '🔒 Privacidade (TA)',
};

const INTENSITY_SHORT_LABELS = {
  blocks: 'Bloqueia',
  hinders: 'Dificulta',
  inconveniences: 'Incomoda',
};

const AT_SHORT_LABELS = {
  'screen-reader': 'Leitor de tela',
  'braille-display': 'Linha Braille',
  'screen-magnifier': 'Lupa / Zoom',
  'keyboard-only': 'Só teclado',
  'voice-control': 'Controle por voz',
  'switch-control': 'Acionador',
  'captions-transcript': 'Legendas / Transcrição',
  'high-contrast-mode': 'Alto Contraste',
  'reduced-motion-os': 'Reduzir Movimento',
  'reading-assistant': 'Auxiliar de leitura',
};

function renderReport() {
  const summaryBar = document.getElementById('summary-bar');
  const resultsEl = document.getElementById('results');
  if (!latestReport) {
    return;
  }

  const score = latestReport.summary.accessibilityScore;
  const scoreLabel = score ? ` · Nota ${score.score}/100 (${score.grade})` : '';
  summaryBar.className = `summary ${latestReport.summary.errorCount === 0 ? 'pass' : 'fail'}`;
  summaryBar.textContent =
    `${latestReport.pageTitle} — ${latestReport.summary.errorCount} erro(s), ` +
    `${latestReport.summary.warningCount} aviso(s)${scoreLabel}`;

  for (const id of [
    'exp-html',
    'exp-json',
    'exp-sarif',
    'exp-vpat',
    'exp-earl',
    'exp-evidence-zip',
  ]) {
    document.getElementById(id).disabled = false;
  }

  const sev = document.getElementById('flt-severity').value;
  const lvl = document.getElementById('flt-level').value;
  const disability = document.getElementById('flt-disability').value;
  const confidence = document.getElementById('flt-confidence').value;
  const query = document.getElementById('flt-search').value.trim().toLowerCase();
  const profile = document.getElementById('opt-profile').value;

  const filtered = latestReport.issues.filter((issue) => {
    if (sev !== 'all' && issue.severity !== sev) return false;
    if (lvl !== 'all' && issue.wcagLevel !== lvl) return false;
    const issueConfidence = issue.confidence || 'certain';
    if (confidence !== 'all' && issueConfidence !== confidence) return false;
    if (disability !== 'all') {
      const list = issue.affectedDisabilities || [];
      if (!list.some((d) => d.group === disability)) return false;
    }
    if (query) {
      const hay =
        `${issue.title} ${issue.ruleId} ${issue.selector} ${issue.wcagCriterion} ${issue.userImpactSummary || ''}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  resultsEl.innerHTML = '';
  if (filtered.length === 0) {
    resultsEl.textContent = 'Nenhum problema corresponde aos filtros selecionados.';
    return;
  }

  for (const issue of filtered) {
    const card = document.createElement('article');
    card.className = `card ${issue.severity === 'warning' ? 'warning' : ''}`;

    const refText =
      profile === 'en-301-549'
        ? issue.en301549Clause || ''
        : profile === 'rgaa-4.1'
          ? issue.rgaaCriterion || ''
          : issue.emagRecommendation || '';

    const meta = document.createElement('div');
    meta.className = 'card-meta';
    const pill = document.createElement('span');
    pill.className = 'pill';
    pill.textContent = issue.severity === 'error' ? 'ERRO' : 'AVISO';
    meta.appendChild(pill);
    meta.appendChild(document.createTextNode(`${issue.wcagCriterion} (${issue.wcagLevel})`));
    if (issue.confidence === 'needs-review') {
      const reviewPill = document.createElement('span');
      reviewPill.className = 'pill';
      reviewPill.textContent = 'REVISAR';
      meta.appendChild(document.createTextNode(' '));
      meta.appendChild(reviewPill);
    }
    if (refText) {
      meta.appendChild(document.createTextNode(` · ${refText}`));
    }

    const title = document.createElement('div');
    title.className = 'card-title';
    title.textContent = issue.title;

    const desc = document.createElement('div');
    desc.className = 'card-desc';
    desc.textContent = `${issue.description} Ação: ${issue.recommendation}`;

    card.append(meta, title);

    const disabilities = issue.affectedDisabilities || [];
    if (disabilities.length > 0) {
      const impactRow = document.createElement('div');
      impactRow.className = 'impact-row';
      for (const entry of disabilities) {
        const badge = document.createElement('span');
        badge.className = `pill-impact pill-impact-${entry.intensity}`;
        badge.setAttribute('data-hint-title', `EN 301 549 ${entry.en301549Clause}`);
        badge.setAttribute(
          'data-hint',
          `Cláusula funcional ${entry.en301549Clause} atingida com severidade ${INTENSITY_SHORT_LABELS[entry.intensity] || entry.intensity}.`,
        );
        const grpLabel = DISABILITY_SHORT_LABELS[entry.group] || entry.group;
        const intLabel = INTENSITY_SHORT_LABELS[entry.intensity] || entry.intensity;
        badge.textContent = `${grpLabel} (${intLabel})`;
        impactRow.appendChild(badge);
      }
      card.appendChild(impactRow);
    }

    const techs = issue.assistiveTechnologies || [];
    if (techs.length > 0) {
      const atEl = document.createElement('div');
      atEl.className = 'impact-at';
      atEl.textContent = `TA: ${techs.map((t) => AT_SHORT_LABELS[t] || t).join(' · ')}`;
      card.appendChild(atEl);
    }

    if (issue.userImpactSummary) {
      const howEl = document.createElement('div');
      howEl.className = 'impact-how';
      const strong = document.createElement('strong');
      strong.textContent = 'Como isso afeta: ';
      howEl.append(strong, document.createTextNode(issue.userImpactSummary));
      card.appendChild(howEl);
    }

    const footer = document.createElement('div');
    footer.className = 'card-footer';
    const code = document.createElement('code');
    code.textContent = issue.selector;

    const inspectBtn = document.createElement('button');
    inspectBtn.type = 'button';
    inspectBtn.className = 'btn-sec';
    inspectBtn.textContent = 'Inspecionar nó';
    inspectBtn.setAttribute('data-hint-title', 'Abrir no painel Elements');
    inspectBtn.setAttribute(
      'data-hint',
      'Seleciona e revela este elemento diretamente na aba Elements do Chrome DevTools.',
    );
    inspectBtn.addEventListener('click', () => {
      void evalInPage(`inspect(document.querySelector(${JSON.stringify(issue.selector)}))`);
    });

    footer.append(code, inspectBtn);
    card.append(desc, footer);
    resultsEl.appendChild(card);
  }
}

async function downloadExport(format) {
  if (!latestReport) return;
  const locale = document.getElementById('opt-locale').value;
  const profile = document.getElementById('opt-profile').value;
  const includeAAA = document.getElementById('opt-aaa').checked;
  const optsJson = JSON.stringify({ locale, profile, includeAAA });
  const reportJson = JSON.stringify(latestReport);

  let expr;
  let ext = format;
  let mime = 'text/plain;charset=utf-8';
  if (format === 'html') {
    expr = `window.WcagAuditor.serializeReportToHtml(${reportJson}, ${optsJson})`;
    mime = 'text/html;charset=utf-8';
  } else if (format === 'sarif') {
    expr = `window.WcagAuditor.serializeReportToSarif(${reportJson})`;
    mime = 'application/sarif+json;charset=utf-8';
  } else if (format === 'vpat') {
    expr = `window.WcagAuditor.serializeReportToVpatMarkdown(${reportJson}, undefined, ${optsJson})`;
    ext = 'vpat.md';
    mime = 'text/markdown;charset=utf-8';
  } else if (format === 'earl') {
    expr = `window.WcagAuditor.serializeReportToEarlJsonLd(${reportJson}, ${optsJson})`;
    ext = 'earl.jsonld';
    mime = 'application/ld+json;charset=utf-8';
  } else if (format === 'evidence-zip') {
    expr = `Array.from(window.WcagAuditor.buildAuditEvidenceZip(${reportJson}, ${optsJson}))`;
    ext = 'evidencias.zip';
    mime = 'application/zip';
  } else {
    expr = `JSON.stringify(${reportJson}, null, 2)`;
    mime = 'application/json;charset=utf-8';
  }

  const content = await evalInPage(expr);
  const blobPart = format === 'evidence-zip' ? new Uint8Array(content) : content;
  const blob = new Blob([blobPart], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `devtools-a11y.${ext}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function bindRegionToggle(buttonId, regionId, expandedLabel, collapsedLabel) {
  const btn = document.getElementById(buttonId);
  const region = document.getElementById(regionId);
  if (!btn || !region) return;
  btn.addEventListener('click', () => {
    const nextHidden = !region.hidden;
    region.hidden = nextHidden;
    btn.setAttribute('aria-expanded', String(!nextHidden));
    btn.textContent = nextHidden ? `▸ ${collapsedLabel}` : `▾ ${expandedLabel}`;
  });
}

function initDevtoolsHintTooltip() {
  const tooltipEl = document.getElementById('devtools-hint-tooltip');
  if (!tooltipEl) return;

  const titleEl = document.createElement('div');
  titleEl.className = 'hint-tooltip-title';
  const bodyEl = document.createElement('div');
  bodyEl.className = 'hint-tooltip-body';
  tooltipEl.append(titleEl, bodyEl);

  let activeTrigger = null;
  let hoveredTrigger = null;
  let focusedTrigger = null;
  let isOverTooltip = false;
  let hideTimer = null;

  function hideTooltip() {
    if (hideTimer !== null) {
      clearTimeout(hideTimer);
      hideTimer = null;
    }
    if (activeTrigger) {
      activeTrigger.removeAttribute('aria-describedby');
      activeTrigger = null;
    }
    hoveredTrigger = null;
    focusedTrigger = null;
    isOverTooltip = false;
    tooltipEl.hidden = true;
  }

  function scheduleHide() {
    if (hideTimer !== null) clearTimeout(hideTimer);
    if (!hoveredTrigger && !focusedTrigger && !isOverTooltip) {
      hideTimer = setTimeout(() => {
        if (!hoveredTrigger && !focusedTrigger && !isOverTooltip) {
          hideTooltip();
        }
      }, 120);
    }
  }

  function showTooltip(trigger) {
    const desc = trigger.getAttribute('data-hint');
    if (!desc) return;
    if (hideTimer !== null) {
      clearTimeout(hideTimer);
      hideTimer = null;
    }
    if (activeTrigger && activeTrigger !== trigger) {
      activeTrigger.removeAttribute('aria-describedby');
    }
    activeTrigger = trigger;
    trigger.setAttribute('aria-describedby', 'devtools-hint-tooltip');

    const title = trigger.getAttribute('data-hint-title') || '';
    titleEl.textContent = title;
    titleEl.hidden = !title;
    bodyEl.textContent = desc;
    tooltipEl.hidden = false;

    const rect = trigger.getBoundingClientRect();
    const tipRect = tooltipEl.getBoundingClientRect();
    const w = tipRect.width || 260;
    const h = tipRect.height || 68;
    const left = Math.min(Math.max(8, rect.left), Math.max(8, window.innerWidth - w - 8));
    const belowTop = rect.bottom + 6;
    const aboveTop = rect.top - h - 6;
    const top =
      belowTop + h <= window.innerHeight - 8 || aboveTop < 8 ? Math.max(8, belowTop) : aboveTop;
    tooltipEl.style.left = `${Math.round(left)}px`;
    tooltipEl.style.top = `${Math.round(top)}px`;
  }

  document.addEventListener('mouseover', (e) => {
    const trigger = e.target instanceof Element ? e.target.closest('[data-hint]') : null;
    if (trigger instanceof HTMLElement) {
      hoveredTrigger = trigger;
      showTooltip(trigger);
    }
  });

  document.addEventListener('mouseout', (e) => {
    const trigger = e.target instanceof Element ? e.target.closest('[data-hint]') : null;
    if (!(trigger instanceof HTMLElement)) return;
    const next = e.relatedTarget instanceof Node ? e.relatedTarget : null;
    if (next && (trigger.contains(next) || tooltipEl.contains(next))) return;
    if (hoveredTrigger === trigger) hoveredTrigger = null;
    scheduleHide();
  });

  document.addEventListener('focusin', (e) => {
    const trigger = e.target instanceof Element ? e.target.closest('[data-hint]') : null;
    if (trigger instanceof HTMLElement) {
      focusedTrigger = trigger;
      showTooltip(trigger);
    }
  });

  document.addEventListener('focusout', (e) => {
    const trigger = e.target instanceof Element ? e.target.closest('[data-hint]') : null;
    if (trigger && focusedTrigger === trigger) focusedTrigger = null;
    const next = e.relatedTarget instanceof Node ? e.relatedTarget : null;
    if (next && tooltipEl.contains(next)) return;
    scheduleHide();
  });

  tooltipEl.addEventListener('mouseenter', () => {
    isOverTooltip = true;
    if (hideTimer !== null) clearTimeout(hideTimer);
  });

  tooltipEl.addEventListener('mouseleave', () => {
    isOverTooltip = false;
    scheduleHide();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !tooltipEl.hidden) {
      hideTooltip();
    }
  });
}

async function runStatesAndApgAudit() {
  const summaryBar = document.getElementById('summary-bar');
  summaryBar.className = 'summary';
  summaryBar.textContent = 'Testando estados dinâmicos e teclado APG...';
  const includeAAA = document.getElementById('opt-aaa').checked;
  const profile = document.getElementById('opt-profile').value;
  try {
    await ensureAuditorLibInjected();
    const optsJson = JSON.stringify({ includeAAA, profile });
    const raw = await evalInPage(
      `JSON.stringify(window.WcagAuditor.runDynamicStateAudit(document, window, ${optsJson}))`,
    );
    const res = JSON.parse(raw);
    summaryBar.className = `summary ${res.passed ? 'pass' : 'fail'}`;
    summaryBar.textContent = res.summaryMessage || 'Auditoria de estados e APG concluída.';
  } catch (err) {
    summaryBar.className = 'summary fail';
    summaryBar.textContent = `Erro em Estados + APG: ${err instanceof Error ? err.message : String(err)}`;
  }
}

initDevtoolsHintTooltip();
document.getElementById('btn-audit').addEventListener('click', () => void runDevtoolsAudit());
document.getElementById('btn-overlay').addEventListener('click', () => void injectPageOverlay());
document
  .getElementById('btn-states-apg')
  .addEventListener('click', () => void runStatesAndApgAudit());
bindRegionToggle('btn-toggle-hdr', 'hdr-controls-region', 'Ocultar opções', 'Mostrar opções');
bindRegionToggle('btn-toggle-filters', 'filters-region', 'Ocultar filtros', 'Mostrar filtros');
document.getElementById('flt-severity').addEventListener('change', renderReport);
document.getElementById('flt-level').addEventListener('change', renderReport);
document.getElementById('flt-disability').addEventListener('change', renderReport);
document.getElementById('flt-confidence').addEventListener('change', renderReport);
document.getElementById('flt-search').addEventListener('input', renderReport);
document.getElementById('opt-profile').addEventListener('change', renderReport);
document.getElementById('exp-html').addEventListener('click', () => void downloadExport('html'));
document.getElementById('exp-json').addEventListener('click', () => void downloadExport('json'));
document.getElementById('exp-sarif').addEventListener('click', () => void downloadExport('sarif'));
document.getElementById('exp-vpat').addEventListener('click', () => void downloadExport('vpat'));
document.getElementById('exp-earl').addEventListener('click', () => void downloadExport('earl'));
document
  .getElementById('exp-evidence-zip')
  .addEventListener('click', () => void downloadExport('evidence-zip'));
