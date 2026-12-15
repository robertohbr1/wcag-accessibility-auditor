let latestReport = null;
let latestActionPlan = null;
let latestPlanMarkdown = '';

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
    const rawPayload = await evalInPage(
      `(async function(){ var r = await window.WcagAuditor.runAccessibilityAuditAsync(document, window, ${optsJson}); var p = window.WcagAuditor.buildActionPlan(r); return JSON.stringify({ report: JSON.parse(window.WcagAuditor.serializeReportToJson(r)), plan: { summary: p.summary, issueMetaById: p.issueMetaById }, planMarkdown: window.WcagAuditor.formatActionPlanAsMarkdown(r, p) }); })()`,
    );
    const parsed = JSON.parse(rawPayload);
    latestReport = parsed.report;
    latestActionPlan = parsed.plan;
    latestPlanMarkdown = parsed.planMarkdown || '';
    renderTriageBar();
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

function copyTextToClipboard(text, btn, restLabel) {
  const markCopied = () => {
    btn.textContent = 'Copiado!';
    setTimeout(() => {
      btn.textContent = restLabel;
    }, 1400);
  };
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    navigator.clipboard
      .writeText(text)
      .then(markCopied)
      .catch(() => {});
  } else {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    markCopied();
  }
}

function formatTicketMarkdownLocal(issue, meta) {
  const lines = [
    `### [Acessibilidade] ${issue.title}`,
    '',
    `- **Regra:** \`${issue.ruleId}\` | **Critério:** ${issue.wcagCriterion} (Nível ${issue.wcagLevel})`,
    ...(meta
      ? [
          `- **Prioridade:** ${meta.tierLabel} (Impacto ${meta.impactScore}/100) | **Esforço:** ${meta.effortLabel}`,
          `- **Região:** ${meta.isTemplateWide ? `${meta.regionLabel} (Template Global)` : meta.regionLabel}`,
        ]
      : []),
    ...(issue.userImpactSummary ? [`- **Como afeta:** ${issue.userImpactSummary}`] : []),
    `- **O que alterar:** ${issue.recommendation}`,
    `- **Seletor CSS:** \`${issue.selector}\``,
    ...(issue.suggestedColorHex ? [`- **Cor sugerida:** \`${issue.suggestedColorHex}\``] : []),
  ];
  if (issue.snippet) {
    lines.push('', '**Trecho atual:**', '```html', issue.snippet, '```');
  }
  if (issue.fixExample) {
    lines.push(
      '',
      '**Antes / Depois sugerido:**',
      '```html',
      `<!-- Antes -->\n${issue.fixExample.before}\n\n<!-- Depois -->\n${issue.fixExample.after}`,
      '```',
    );
  }
  return lines.join('\n');
}

function renderTriageBar() {
  const triageBar = document.getElementById('triage-bar');
  if (!triageBar || !latestActionPlan || !latestReport || latestReport.issues.length === 0) {
    if (triageBar) triageBar.hidden = true;
    return;
  }
  triageBar.hidden = false;
  const s = latestActionPlan.summary;
  const projEl = document.getElementById('triage-projection');
  if (projEl) {
    projEl.textContent = `Nota ${s.currentScore}/100 · ${s.certainCount} certeza`;
  }

  const priority = document.getElementById('flt-priority').value;
  const chipConfigs = [
    {
      id: 'chip-urgent',
      mode: 'urgent',
      label:
        s.urgentScoreGain > 0
          ? `🔥 Urgentes (${s.urgentCount} · +${s.urgentScoreGain} pts)`
          : `🔥 Urgentes (${s.urgentCount})`,
    },
    {
      id: 'chip-quick-wins',
      mode: 'quick-win',
      label:
        s.quickWinScoreGain > 0
          ? `⚡ Ganhos Rápidos (${s.quickWinsCount} · +${s.quickWinScoreGain} pts)`
          : `⚡ Ganhos Rápidos (${s.quickWinsCount})`,
    },
    {
      id: 'chip-template',
      mode: 'template',
      label: `🧩 Template Global (${s.templateIssuesCount})`,
    },
  ];
  for (const cfg of chipConfigs) {
    const chip = document.getElementById(cfg.id);
    if (!chip) continue;
    const isActive = priority === cfg.mode;
    chip.textContent = cfg.label;
    chip.classList.toggle('active', isActive);
    chip.setAttribute('aria-pressed', String(isActive));
  }
}

function appendFixPreviewAndColor(card, issue) {
  if (issue.suggestedColorHex) {
    const colorRow = document.createElement('div');
    colorRow.className = 'suggested-chip';
    const swatch = document.createElement('span');
    swatch.className = 'color-swatch';
    swatch.style.backgroundColor = issue.suggestedColorHex;
    colorRow.append(
      document.createTextNode('Cor sugerida: '),
      swatch,
      document.createTextNode(` ${issue.suggestedColorHex}`),
    );
    card.appendChild(colorRow);
  }
  if (issue.fixExample) {
    const box = document.createElement('div');
    box.className = 'fix-preview';
    const before = document.createElement('div');
    before.className = 'fix-row fix-before';
    const bStrong = document.createElement('strong');
    bStrong.textContent = 'Antes: ';
    const bCode = document.createElement('code');
    bCode.textContent = issue.fixExample.before;
    before.append(bStrong, bCode);

    const after = document.createElement('div');
    after.className = 'fix-row fix-after';
    const aStrong = document.createElement('strong');
    aStrong.textContent = 'Depois: ';
    const aCode = document.createElement('code');
    aCode.textContent = issue.fixExample.after;
    after.append(aStrong, aCode);

    box.append(before, after);
    card.appendChild(box);
  }
}

function renderReport() {
  const summaryBar = document.getElementById('summary-bar');
  const resultsEl = document.getElementById('results');
  if (!latestReport) {
    return;
  }

  renderTriageBar();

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
  const priority = document.getElementById('flt-priority').value;
  const sortBy = document.getElementById('flt-sort').value;
  const groupByRule = document.getElementById('opt-group-rule').checked;
  const query = document.getElementById('flt-search').value.trim().toLowerCase();
  const profile = document.getElementById('opt-profile').value;
  const metaMap = (latestActionPlan && latestActionPlan.issueMetaById) || {};

  const hasActiveFilters =
    sev !== 'all' ||
    lvl !== 'all' ||
    disability !== 'all' ||
    confidence !== 'all' ||
    priority !== 'all' ||
    Boolean(query) ||
    groupByRule;
  const clearBtn = document.getElementById('btn-clear-filters');
  if (clearBtn) {
    clearBtn.hidden = !hasActiveFilters;
  }

  const filtered = latestReport.issues.filter((issue) => {
    if (sev !== 'all' && issue.severity !== sev) return false;
    if (lvl !== 'all' && issue.wcagLevel !== lvl) return false;
    const issueConfidence = issue.confidence || 'certain';
    if (confidence !== 'all' && issueConfidence !== confidence) return false;
    if (priority !== 'all') {
      const meta = metaMap[issue.id];
      if (!meta) return false;
      if (priority === 'urgent' && meta.tier !== 'blocker' && meta.tier !== 'critical')
        return false;
      if (priority === 'quick-win' && meta.tier !== 'quick-win' && meta.effort !== 'low')
        return false;
      if (priority === 'template' && !meta.isTemplateWide) return false;
    }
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

  if (sortBy === 'priority') {
    filtered.sort((a, b) => {
      const sa = metaMap[a.id] ? metaMap[a.id].impactScore : 0;
      const sb = metaMap[b.id] ? metaMap[b.id].impactScore : 0;
      if (sb !== sa) return sb - sa;
      if (a.severity === b.severity) return 0;
      return a.severity === 'error' ? -1 : 1;
    });
  } else if (sortBy === 'severity') {
    filtered.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === 'error' ? -1 : 1));
  }

  resultsEl.innerHTML = '';
  if (filtered.length === 0) {
    resultsEl.textContent = 'Nenhum problema corresponde aos filtros selecionados.';
    return;
  }

  if (groupByRule) {
    const groups = new Map();
    for (const issue of filtered) {
      const list = groups.get(issue.ruleId) || [];
      list.push(issue);
      groups.set(issue.ruleId, list);
    }
    for (const [, list] of groups.entries()) {
      const sample = list[0];
      const sampleMeta = metaMap[sample.id];
      const card = document.createElement('article');
      card.className = `card ${sample.severity === 'warning' ? 'warning' : ''}`;

      const metaEl = document.createElement('div');
      metaEl.className = 'card-meta';
      const sevPill = document.createElement('span');
      sevPill.className = 'pill';
      sevPill.textContent = sample.severity === 'error' ? 'ERRO' : 'AVISO';
      const cntPill = document.createElement('span');
      cntPill.className = 'pill pill-effort';
      cntPill.textContent = `${list.length}×`;
      metaEl.append(sevPill, cntPill);
      if (sampleMeta) {
        const tierPill = document.createElement('span');
        tierPill.className = `pill pill-tier-${sampleMeta.tier}`;
        tierPill.textContent = sampleMeta.tierLabel;
        const effPill = document.createElement('span');
        effPill.className = 'pill pill-effort';
        effPill.textContent = sampleMeta.effortLabel;
        metaEl.append(tierPill, effPill);
      }
      metaEl.appendChild(document.createTextNode(`${sample.wcagCriterion} (${sample.wcagLevel})`));

      const title = document.createElement('div');
      title.className = 'card-title';
      title.textContent = sample.title;
      const desc = document.createElement('div');
      desc.className = 'card-desc';
      desc.textContent = `Ação: ${sample.recommendation}`;
      card.append(metaEl, title, desc);
      if (sample.userImpactSummary) {
        const howEl = document.createElement('div');
        howEl.className = 'impact-how';
        const strong = document.createElement('strong');
        strong.textContent = 'Como isso afeta: ';
        howEl.append(strong, document.createTextNode(sample.userImpactSummary));
        card.appendChild(howEl);
      }
      appendFixPreviewAndColor(card, sample);

      const chips = document.createElement('div');
      chips.className = 'selector-chips';
      for (const occ of list) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'selector-chip';
        chip.textContent = occ.selector;
        chip.addEventListener('click', () => {
          void evalInPage(`inspect(document.querySelector(${JSON.stringify(occ.selector)}))`);
        });
        chips.appendChild(chip);
      }
      card.appendChild(chips);
      resultsEl.appendChild(card);
    }
    return;
  }

  for (const issue of filtered) {
    const card = document.createElement('article');
    card.className = `card ${issue.severity === 'warning' ? 'warning' : ''}`;
    const priorityMeta = metaMap[issue.id];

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
    if (priorityMeta) {
      const tierPill = document.createElement('span');
      tierPill.className = `pill pill-tier-${priorityMeta.tier}`;
      tierPill.textContent = priorityMeta.tierLabel;
      const effPill = document.createElement('span');
      effPill.className = 'pill pill-effort';
      effPill.textContent = priorityMeta.effortLabel;
      meta.append(tierPill, effPill);
      if (priorityMeta.isTemplateWide) {
        const regPill = document.createElement('span');
        regPill.className = 'pill pill-region-template';
        regPill.textContent = `🧩 ${priorityMeta.regionLabel}`;
        meta.appendChild(regPill);
      }
    }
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

    card.append(desc);
    appendFixPreviewAndColor(card, issue);

    const footer = document.createElement('div');
    footer.className = 'card-footer';
    const code = document.createElement('code');
    code.textContent = issue.selector;

    const actions = document.createElement('div');
    actions.className = 'card-actions';

    const ticketBtn = document.createElement('button');
    ticketBtn.type = 'button';
    ticketBtn.className = 'btn-sec';
    ticketBtn.textContent = 'Copiar tarefa';
    ticketBtn.setAttribute('data-hint-title', 'Copiar tarefa em Markdown');
    ticketBtn.setAttribute(
      'data-hint',
      'Copia um chamado estruturado com prioridade, quem é afetado, o que alterar e exemplo Antes/Depois.',
    );
    ticketBtn.addEventListener('click', () => {
      copyTextToClipboard(
        formatTicketMarkdownLocal(issue, priorityMeta),
        ticketBtn,
        'Copiar tarefa',
      );
    });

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

    actions.append(ticketBtn, inspectBtn);
    footer.append(code, actions);
    card.append(footer);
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

const HINT_MODE_STORAGE_KEY = 'wcag-auditor-hint-mode';
const HINT_AUTO_HIDE_MS = 3000;

function loadDevtoolsHintMode() {
  try {
    const saved = localStorage.getItem(HINT_MODE_STORAGE_KEY);
    return saved === 'off' || saved === 'auto-3s' || saved === 'sticky' ? saved : 'auto-3s';
  } catch {
    return 'auto-3s';
  }
}

function saveDevtoolsHintMode(mode) {
  try {
    localStorage.setItem(HINT_MODE_STORAGE_KEY, mode);
  } catch {}
}

function initDevtoolsHintTooltip() {
  const tooltipEl = document.getElementById('devtools-hint-tooltip');
  if (!tooltipEl) return;

  const titleEl = document.createElement('div');
  titleEl.className = 'hint-tooltip-title';
  const bodyEl = document.createElement('div');
  bodyEl.className = 'hint-tooltip-body';
  tooltipEl.append(titleEl, bodyEl);

  let hintMode = loadDevtoolsHintMode();
  const hintsSelect = document.getElementById('opt-hints');
  if (hintsSelect) {
    hintsSelect.value = hintMode;
  }

  let activeTrigger = null;
  let hoveredTrigger = null;
  let focusedTrigger = null;
  let isOverTooltip = false;
  let hideTimer = null;
  let autoHideTimer = null;

  function cancelAutoHide() {
    if (autoHideTimer !== null) {
      clearTimeout(autoHideTimer);
      autoHideTimer = null;
    }
  }

  function scheduleAutoHide() {
    cancelAutoHide();
    if (hintMode !== 'auto-3s') return;
    autoHideTimer = setTimeout(() => {
      autoHideTimer = null;
      if (hintMode === 'auto-3s' && !isOverTooltip) {
        hideTooltip();
      }
    }, HINT_AUTO_HIDE_MS);
  }

  function hideTooltip() {
    if (hideTimer !== null) {
      clearTimeout(hideTimer);
      hideTimer = null;
    }
    cancelAutoHide();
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
    if (hintMode === 'off') return;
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

    if (hintMode === 'auto-3s') {
      scheduleAutoHide();
    } else {
      cancelAutoHide();
    }
  }

  if (hintsSelect) {
    hintsSelect.addEventListener('change', () => {
      const next = hintsSelect.value;
      hintMode = next === 'off' || next === 'auto-3s' || next === 'sticky' ? next : 'auto-3s';
      saveDevtoolsHintMode(hintMode);
      if (hintMode === 'off') {
        hideTooltip();
      } else if (hintMode === 'sticky') {
        cancelAutoHide();
      } else if (!tooltipEl.hidden && !isOverTooltip) {
        scheduleAutoHide();
      }
    });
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
    cancelAutoHide();
  });

  tooltipEl.addEventListener('mouseleave', () => {
    isOverTooltip = false;
    scheduleHide();
    if (!tooltipEl.hidden && (hoveredTrigger || focusedTrigger)) {
      scheduleAutoHide();
    }
  });

  document.addEventListener('click', (e) => {
    if (e.target instanceof Node && tooltipEl.contains(e.target)) return;
    const trigger = e.target instanceof Element ? e.target.closest('[data-hint]') : null;
    if (trigger && !tooltipEl.hidden) {
      hideTooltip();
    }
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
document.getElementById('flt-priority').addEventListener('change', renderReport);
document.getElementById('flt-sort').addEventListener('change', renderReport);
document.getElementById('opt-group-rule').addEventListener('change', renderReport);
document.getElementById('flt-search').addEventListener('input', renderReport);
document.getElementById('btn-clear-filters').addEventListener('click', () => {
  document.getElementById('flt-severity').value = 'all';
  document.getElementById('flt-level').value = 'all';
  document.getElementById('flt-disability').value = 'all';
  document.getElementById('flt-confidence').value = 'all';
  document.getElementById('flt-priority').value = 'all';
  document.getElementById('flt-sort').value = 'priority';
  document.getElementById('opt-group-rule').checked = false;
  document.getElementById('flt-search').value = '';
  renderReport();
});
for (const [chipId, mode] of [
  ['chip-urgent', 'urgent'],
  ['chip-quick-wins', 'quick-win'],
  ['chip-template', 'template'],
]) {
  document.getElementById(chipId).addEventListener('click', () => {
    const sel = document.getElementById('flt-priority');
    sel.value = sel.value === mode ? 'all' : mode;
    renderReport();
  });
}
document.getElementById('btn-copy-plan').addEventListener('click', () => {
  if (!latestPlanMarkdown) return;
  copyTextToClipboard(
    latestPlanMarkdown,
    document.getElementById('btn-copy-plan'),
    '📋 Copiar Plano (MD)',
  );
});
document.getElementById('opt-profile').addEventListener('change', renderReport);
document.getElementById('exp-html').addEventListener('click', () => void downloadExport('html'));
document.getElementById('exp-json').addEventListener('click', () => void downloadExport('json'));
document.getElementById('exp-sarif').addEventListener('click', () => void downloadExport('sarif'));
document.getElementById('exp-vpat').addEventListener('click', () => void downloadExport('vpat'));
document.getElementById('exp-earl').addEventListener('click', () => void downloadExport('earl'));
document
  .getElementById('exp-evidence-zip')
  .addEventListener('click', () => void downloadExport('evidence-zip'));
