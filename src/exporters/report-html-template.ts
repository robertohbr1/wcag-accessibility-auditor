import { summarizeManualChecklist } from '../analyzers/manual-checklist';
import {
  AuditIssue,
  AuditReport,
  ManualCheckStatus,
  PlainLanguageFindingKind,
} from '../types/audit';
import { groupIssuesByRule } from './report-comparison';

/**
 * Escapa caracteres especiais HTML para prevenir injeção de marcação nos relatórios exportados.
 */
export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isSafeHttpsUrl(rawUrl: string | undefined): rawUrl is string {
  return Boolean(rawUrl && /^https:\/\//i.test(rawUrl.trim()));
}

function renderCriterionCell(
  criterion: string,
  level: string,
  wcagUrl?: string,
  emagRecommendation?: string,
): string {
  const label = `${escapeHtml(criterion)} (${escapeHtml(level)})`;
  const wcagHtml = !isSafeHttpsUrl(wcagUrl)
    ? label
    : `<a class="wcag-link" href="${escapeHtml(wcagUrl)}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  return emagRecommendation
    ? `${wcagHtml}<br><small>${escapeHtml(emagRecommendation)}</small>`
    : wcagHtml;
}

function renderIssueSolutionCell(issue: AuditIssue): string {
  const parts = [`<div>${escapeHtml(issue.recommendation)}</div>`];

  if (issue.suggestedColorHex) {
    const safeHex = escapeHtml(issue.suggestedColorHex);
    parts.push(
      `<div class="suggested-color">Cor sugerida: <span class="swatch" style="background:${safeHex}"></span> <code>${safeHex}</code></div>`,
    );
  }

  if (issue.fixExample) {
    parts.push(
      `<div class="fix-example">` +
        `<div class="fix-line fix-before"><strong>Antes:</strong> <code>${escapeHtml(issue.fixExample.before)}</code></div>` +
        `<div class="fix-line fix-after"><strong>Depois:</strong> <code>${escapeHtml(issue.fixExample.after)}</code></div>` +
        `</div>`,
    );
  }

  return parts.join('');
}

function renderDetailedIssuesRows(report: AuditReport): string {
  if (report.issues.length === 0) {
    return '<tr><td colspan="6">Nenhum problema encontrado nos critérios avaliados.</td></tr>';
  }
  return report.issues
    .map((issue) => {
      const snippetBlock = issue.snippet
        ? `<div class="snippet-wrap"><code class="snippet-code">${escapeHtml(issue.snippet)}</code></div>`
        : '';
      return (
        `<tr data-severity="${escapeHtml(issue.severity)}" data-category="${escapeHtml(issue.category)}">` +
        `<td><span class="badge badge-${escapeHtml(issue.severity)}">${issue.severity === 'error' ? 'Erro' : 'Aviso'}</span></td>` +
        `<td>${escapeHtml(issue.category)}</td>` +
        `<td>${renderCriterionCell(issue.wcagCriterion, issue.wcagLevel, issue.wcagUrl, issue.emagRecommendation)}</td>` +
        `<td><strong>${escapeHtml(issue.title)}</strong><br><small>${escapeHtml(issue.description)}</small>${snippetBlock}</td>` +
        `<td>${renderIssueSolutionCell(issue)}</td>` +
        `<td><code>${escapeHtml(issue.selector)}</code></td></tr>`
      );
    })
    .join('');
}

function renderGroupedIssuesRows(report: AuditReport): string {
  const buckets = groupIssuesByRule(report.issues);
  if (buckets.length === 0) {
    return '<tr><td colspan="6">Nenhum problema encontrado nos critérios avaliados.</td></tr>';
  }
  return buckets
    .map((bucket) => {
      const selectorsHtml = bucket.issues
        .map((item) => `<code>${escapeHtml(item.selector)}</code>`)
        .join('<br>');
      return (
        `<tr>` +
        `<td><span class="badge badge-${escapeHtml(bucket.severity)}">${bucket.severity === 'error' ? 'Erro' : 'Aviso'}</span></td>` +
        `<td><strong>${bucket.issues.length}×</strong></td>` +
        `<td>${renderCriterionCell(bucket.wcagCriterion, bucket.wcagLevel, bucket.wcagUrl, bucket.emagRecommendation)}</td>` +
        `<td><strong>${escapeHtml(bucket.title)}</strong><br><small>Regra: <code>${escapeHtml(bucket.ruleId)}</code></small></td>` +
        `<td>${escapeHtml(bucket.recommendation)}</td>` +
        `<td>${selectorsHtml}</td></tr>`
      );
    })
    .join('');
}

function renderContrastTableRows(report: AuditReport): string {
  if (report.contrastMeasurements.length === 0) {
    return '<tr><td colspan="5">Nenhuma medição de contraste registrada nesta página.</td></tr>';
  }
  const failedFirst = [...report.contrastMeasurements].sort(
    (a, b) => Number(a.passed) - Number(b.passed),
  );
  return failedFirst
    .map((m) => {
      const statusKey = m.passed ? 'pass' : m.needsManualReview ? 'manual' : 'fail';
      const badgeClass = m.passed
        ? 'badge-ok'
        : m.needsManualReview
          ? 'badge-warning'
          : 'badge-error';
      const badgeLabel = m.passed
        ? 'Aprovado'
        : m.needsManualReview
          ? 'Verificação manual'
          : 'Falha';
      const ratioLabel = m.needsManualReview
        ? `Imagem (mín. ${m.requiredRatio.toFixed(1)}:1)`
        : `<strong>${m.contrastRatio.toFixed(2)}:1</strong> (mín. ${m.requiredRatio.toFixed(1)}:1)`;
      const suggestionHtml =
        !m.passed && m.suggestedForegroundHex
          ? `<div class="suggested-color">Sugestão: <span class="swatch" style="background:${escapeHtml(m.suggestedForegroundHex)}"></span> <code>${escapeHtml(m.suggestedForegroundHex)}</code>` +
            `${m.suggestedContrastRatio ? ` (${m.suggestedContrastRatio.toFixed(2)}:1)` : ''}</div>`
          : '';
      const placeholderBadge =
        m.sourceType === 'placeholder'
          ? '<span class="badge badge-placeholder">placeholder</span> '
          : '';

      return (
        `<tr data-status="${statusKey}"><td><span class="badge ${badgeClass}">${badgeLabel}</span></td>` +
        `<td>${ratioLabel}</td>` +
        `<td>${m.fontSizePx}px / peso ${m.fontWeight} (${m.isLargeText ? 'Grande' : 'Normal'})</td>` +
        `<td><span class="swatch" style="background:${escapeHtml(m.foregroundHex)}"></span> ${escapeHtml(m.foregroundHex)} / ` +
        `<span class="swatch" style="background:${escapeHtml(m.backgroundHex)}"></span> ${escapeHtml(m.backgroundHex)}${suggestionHtml}</td>` +
        `<td>${placeholderBadge}${escapeHtml(m.textSample)}</td></tr>`
      );
    })
    .join('');
}

function renderKeyboardTableRows(report: AuditReport): string {
  return report.keyboardStops
    .map(
      (stop) =>
        `<tr><td>#${stop.order}</td><td>${stop.tabIndex}</td><td>${escapeHtml(stop.role)}</td>` +
        `<td>${escapeHtml(stop.accessibleName)}</td><td>${stop.hasOrderAnomaly ? `<span class="badge badge-error">Salto visual</span> ${escapeHtml(stop.anomalyReason || '')}` : 'Sequência OK'}</td>` +
        `<td><code>${escapeHtml(stop.selector)}</code></td></tr>`,
    )
    .join('');
}

function renderScreenReaderTableRows(report: AuditReport): string {
  return report.screenReaderItems
    .map(
      (item) =>
        `<tr><td>#${item.order}</td><td>${escapeHtml(item.category)}</td><td>${escapeHtml(item.announcementPreview)}</td>` +
        `<td><span class="badge ${item.hasIssue ? 'badge-error' : 'badge-ok'}">${item.hasIssue ? 'Com falha' : 'OK'}</span></td>` +
        `<td><code>${escapeHtml(item.selector)}</code></td></tr>`,
    )
    .join('');
}

function renderLinearReadingSection(report: AuditReport): string {
  const nodes = report.linearReadingFlow;
  if (!nodes || nodes.length === 0) {
    return '';
  }
  const rows = nodes
    .map((node) => {
      const isHidden = node.status === 'aria-hidden';
      const badgeClass = isHidden ? 'badge-hidden' : 'badge-ok';
      const badgeLabel = isHidden ? 'Silenciado (aria-hidden)' : 'Falado';
      return (
        `<tr data-linear-status="${escapeHtml(node.status)}">` +
        `<td>#${node.order}</td>` +
        `<td><span class="badge ${badgeClass}">${badgeLabel}</span></td>` +
        `<td>${escapeHtml(node.kind)} (${escapeHtml(node.role)})</td>` +
        `<td>${escapeHtml(node.text)}</td>` +
        `<td><code>${escapeHtml(node.selector)}</code></td></tr>`
      );
    })
    .join('');

  return (
    `<h3>4.1 Fluxo Linear de Leitura (${nodes.length})</h3>` +
    `<div class="filter-controls">` +
    `<div class="filter-group">Exibição: ` +
    `<button type="button" class="flt-btn" data-linear-filter="all" aria-pressed="true">Todos</button>` +
    `<button type="button" class="flt-btn" data-linear-filter="spoken" aria-pressed="false">Falados</button>` +
    `<button type="button" class="flt-btn" data-linear-filter="aria-hidden" aria-pressed="false">Silenciados (aria-hidden)</button></div>` +
    `</div>` +
    `<table><thead><tr><th>Ordem</th><th>Estado</th><th>Tipo</th><th>Conteúdo</th><th>Seletor</th></tr></thead>` +
    `<tbody id="linear-flow-body">${rows}</tbody></table>`
  );
}

const MANUAL_STATUS_META: Record<ManualCheckStatus, { label: string; cls: string }> = {
  pass: { label: 'OK', cls: 'badge-ok' },
  fail: { label: 'Falha', cls: 'badge-error' },
  'not-applicable': { label: 'N/A', cls: 'badge-placeholder' },
  pending: { label: 'Pendente', cls: 'badge-warning' },
};

function renderManualChecklistSection(report: AuditReport): string {
  const items = report.manualChecklist;
  if (!items || items.length === 0) {
    return '';
  }
  const summary = summarizeManualChecklist(items);
  const rows = items
    .map((item) => {
      const meta = MANUAL_STATUS_META[item.status];
      return (
        `<tr>` +
        `<td><span class="badge ${meta.cls}">${escapeHtml(meta.label)}</span></td>` +
        `<td>${escapeHtml(item.wcagCriterion)} (${escapeHtml(item.wcagLevel)})</td>` +
        `<td><strong>${escapeHtml(item.title)}</strong><br><small>${escapeHtml(item.guidance)}</small></td>` +
        `<td>${item.notes.trim() ? escapeHtml(item.notes) : '<small>(sem observações)</small>'}</td></tr>`
      );
    })
    .join('');

  return (
    `<h2>5. Checklist de Verificação Manual (${summary.passed}/${summary.total} OK)</h2>` +
    `<div class="meta">OK: <strong>${summary.passed}</strong> | Falhas: <strong>${summary.failed}</strong> | N/A: <strong>${summary.notApplicable}</strong> | Pendentes: <strong>${summary.pending}</strong></div>` +
    `<table><thead><tr><th>Status</th><th>Critério WCAG</th><th>Verificação</th><th>Observações</th></tr></thead>` +
    `<tbody>${rows}</tbody></table>`
  );
}

const LANG_KIND_LABELS: Record<PlainLanguageFindingKind, string> = {
  'plain-language': 'Linguagem Simples',
  'gender-neutral': 'Sem Gênero',
  'ambiguous-text': 'Texto Dúbio',
};

function renderPlainLanguageSection(report: AuditReport): string {
  const findings = report.plainLanguageFindings;
  if (!findings || findings.length === 0) {
    return '';
  }
  const rows = findings
    .map((item) => {
      const scoreBadge =
        item.readabilityScore !== undefined
          ? `<br><small>Flesch PT-BR: ${item.readabilityScore}/100</small>`
          : '';
      return (
        `<tr data-lang-kind="${escapeHtml(item.kind)}">` +
        `<td><span class="badge badge-warning">${escapeHtml(LANG_KIND_LABELS[item.kind])}</span>${scoreBadge}</td>` +
        `<td>${escapeHtml(item.reasons.join(' '))}</td>` +
        `<td class="fix-before">${escapeHtml(item.currentText)}</td>` +
        `<td class="fix-after">${escapeHtml(item.suggestedText)}</td>` +
        `<td><code>${escapeHtml(item.selector)}</code></td></tr>`
      );
    })
    .join('');

  return (
    `<h2>6. Análise de Linguagem Simples, Sem Gênero e Clareza (${findings.length})</h2>` +
    `<div class="filter-controls">` +
    `<div class="filter-group">Tipo: ` +
    `<button type="button" class="flt-btn" data-lang-filter="all" aria-pressed="true">Todos</button>` +
    `<button type="button" class="flt-btn" data-lang-filter="plain-language" aria-pressed="false">Linguagem Simples</button>` +
    `<button type="button" class="flt-btn" data-lang-filter="gender-neutral" aria-pressed="false">Sem Gênero</button>` +
    `<button type="button" class="flt-btn" data-lang-filter="ambiguous-text" aria-pressed="false">Texto Dúbio</button></div>` +
    `</div>` +
    `<table><thead><tr><th>Tipo</th><th>Motivos</th><th>Versão Atual</th><th>Versão Sugerida</th><th>Seletor</th></tr></thead>` +
    `<tbody id="lang-findings-body">${rows}</tbody></table>`
  );
}

const REPORT_HTML_STYLE =
  'body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#1e293b;background:#f8fafc;margin:0;padding:24px;line-height:1.5}' +
  '.container{max-width:1240px;margin:0 auto;background:#fff;padding:28px;border-radius:10px;box-shadow:0 2px 12px rgba(0,0,0,.08)}' +
  'h1,h2{color:#0f172a;margin-top:0}h2{margin-top:28px;border-bottom:2px solid #e2e8f0;padding-bottom:6px;font-size:18px}' +
  '.meta{color:#475569;font-size:14px;margin-bottom:18px}.status-banner{padding:12px 16px;border-radius:8px;font-weight:700;margin-bottom:20px}' +
  '.status-pass{background:#dcfce7;color:#166534;border:1px solid #86efac}.status-fail{background:#fee2e2;color:#991b1b;border:1px solid #fca5a5}' +
  '.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;margin-bottom:24px}' +
  '.card{background:#f1f5f9;border-radius:8px;padding:14px;border:1px solid #e2e8f0}.card-num{font-size:24px;font-weight:800;color:#0f172a}.card-label{font-size:13px;color:#475569}' +
  '.filter-controls{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0 12px;padding:10px 12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px}' +
  '.filter-group{display:inline-flex;flex-wrap:wrap;gap:6px;align-items:center;margin-right:10px;font-size:12px;font-weight:700;color:#334155}' +
  '.flt-btn{background:#fff;color:#1e293b;border:1px solid #cbd5e1;border-radius:999px;padding:4px 10px;font-size:12px;font-weight:600;cursor:pointer}' +
  '.flt-btn[aria-pressed="true"]{background:#0f172a;color:#fff;border-color:#0f172a}' +
  'table{width:100%;border-collapse:collapse;font-size:13px;margin-top:10px}th,td{border:1px solid #cbd5e1;padding:8px 10px;text-align:left;vertical-align:top}' +
  'th{background:#f1f5f9;font-weight:700}code{background:#f1f5f9;padding:2px 4px;border-radius:4px;word-break:break-all;font-size:12px}' +
  '.snippet-wrap{margin-top:6px}.snippet-code{display:block;background:#f8fafc;border:1px solid #e2e8f0;padding:4px 6px;color:#0f172a}' +
  '.fix-example{margin-top:6px;border:1px solid #cbd5e1;border-radius:6px;overflow:hidden;font-size:12px}' +
  '.fix-line{padding:4px 7px}.fix-before{background:#fef2f2;color:#7f1d1d}.fix-after{background:#f0fdf4;color:#14532d;border-top:1px solid #dcfce7}' +
  '.suggested-color{margin-top:5px;font-size:12px;font-weight:600}.wcag-link{color:#1d4ed8;font-weight:700;text-decoration:underline}' +
  '.badge{display:inline-block;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700}.badge-error{background:#fee2e2;color:#991b1b}' +
  '.badge-warning{background:#fef3c7;color:#92400e}.badge-ok{background:#dcfce7;color:#166534}.badge-placeholder{background:#e0e7ff;color:#3730a3}.badge-hidden{background:#f3e8ff;color:#6b21a8}' +
  '.swatch{display:inline-block;width:12px;height:12px;border:1px solid #64748b;vertical-align:middle;border-radius:2px}' +
  '[hidden]{display:none!important}@media print{.filter-controls{display:none!important}body{background:#fff;padding:0}.container{box-shadow:none;padding:0}}';

const REPORT_INTERACTIVE_SCRIPT =
  '(function(){' +
  'var sev="all",cat="all",cStatus="all",lStatus="all",langKind="all",grouped=false;' +
  'function setPressed(sel,attr,val){document.querySelectorAll(sel).forEach(function(b){b.setAttribute("aria-pressed",b.getAttribute(attr)===val?"true":"false");});}' +
  'function applyIssueFilters(){document.querySelectorAll("#issues-detailed-body tr[data-severity]").forEach(function(r){' +
  'var okS=sev==="all"||r.getAttribute("data-severity")===sev;' +
  'var okC=cat==="all"||r.getAttribute("data-category")===cat;' +
  'r.hidden=!(okS&&okC);});}' +
  'function applyContrastFilters(){document.querySelectorAll("#contrast-body tr[data-status]").forEach(function(r){' +
  'r.hidden=!(cStatus==="all"||r.getAttribute("data-status")===cStatus);});}' +
  'function applyLinearFilters(){document.querySelectorAll("#linear-flow-body tr[data-linear-status]").forEach(function(r){' +
  'r.hidden=!(lStatus==="all"||r.getAttribute("data-linear-status")===lStatus);});}' +
  'function applyLangFilters(){document.querySelectorAll("#lang-findings-body tr[data-lang-kind]").forEach(function(r){' +
  'r.hidden=!(langKind==="all"||r.getAttribute("data-lang-kind")===langKind);});}' +
  'document.querySelectorAll("[data-issue-sev]").forEach(function(btn){btn.addEventListener("click",function(){' +
  'sev=btn.getAttribute("data-issue-sev")||"all";setPressed("[data-issue-sev]","data-issue-sev",sev);applyIssueFilters();});});' +
  'document.querySelectorAll("[data-issue-cat]").forEach(function(btn){btn.addEventListener("click",function(){' +
  'cat=btn.getAttribute("data-issue-cat")||"all";setPressed("[data-issue-cat]","data-issue-cat",cat);applyIssueFilters();});});' +
  'document.querySelectorAll("[data-contrast-filter]").forEach(function(btn){btn.addEventListener("click",function(){' +
  'cStatus=btn.getAttribute("data-contrast-filter")||"all";setPressed("[data-contrast-filter]","data-contrast-filter",cStatus);applyContrastFilters();});});' +
  'document.querySelectorAll("[data-linear-filter]").forEach(function(btn){btn.addEventListener("click",function(){' +
  'lStatus=btn.getAttribute("data-linear-filter")||"all";setPressed("[data-linear-filter]","data-linear-filter",lStatus);applyLinearFilters();});});' +
  'document.querySelectorAll("[data-lang-filter]").forEach(function(btn){btn.addEventListener("click",function(){' +
  'langKind=btn.getAttribute("data-lang-filter")||"all";setPressed("[data-lang-filter]","data-lang-filter",langKind);applyLangFilters();});});' +
  'var gBtn=document.getElementById("toggle-group-btn");' +
  'if(gBtn){gBtn.addEventListener("click",function(){grouped=!grouped;gBtn.setAttribute("aria-pressed",String(grouped));' +
  'var d=document.getElementById("issues-detailed-wrap"),g=document.getElementById("issues-grouped-wrap");' +
  'if(d&&g){d.hidden=grouped;g.hidden=!grouped;}});}' +
  '})();';

/**
 * Gera um documento HTML autocontido, interativo e imprimível com todo o diagnóstico de acessibilidade.
 */
export function buildInteractiveHtmlReport(report: AuditReport): string {
  const statusText = report.summary.meetsMinimumWcagAPlusContrast
    ? 'APROVADO (Sem erros críticos WCAG A + Contraste 1.4.3)'
    : `REPROVADO (${report.summary.errorCount} erro(s) e ${report.summary.warningCount} aviso(s))`;
  const statusClass = report.summary.meetsMinimumWcagAPlusContrast ? 'status-pass' : 'status-fail';

  return (
    `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8">` +
    `<title>Relatório de Acessibilidade - ${escapeHtml(report.pageTitle)}</title>` +
    `<style>${REPORT_HTML_STYLE}</style></head><body><div class="container">` +
    `<h1>Relatório de Validação de Acessibilidade (WCAG 2.2 A/AA + eMAG 3.1)</h1>` +
    `<div class="meta"><div><strong>Página:</strong> ${escapeHtml(report.pageTitle)}</div>` +
    `<div><strong>URL:</strong> ${escapeHtml(report.url)}</div>` +
    `<div><strong>Idioma (&lt;html lang&gt;):</strong> ${escapeHtml(report.documentLang)} | <strong>Data/Hora:</strong> ${escapeHtml(report.auditedAtIso)}</div></div>` +
    `<div class="status-banner ${statusClass}">${escapeHtml(statusText)}</div>` +
    `<div class="cards">` +
    (report.summary.accessibilityScore
      ? `<div class="card"><div class="card-num">${report.summary.accessibilityScore.score}/100 (${escapeHtml(report.summary.accessibilityScore.grade)})</div><div class="card-label">Pontuação de Acessibilidade</div></div>`
      : '') +
    `<div class="card"><div class="card-num">${report.summary.errorCount}</div><div class="card-label">Erros Críticos</div></div>` +
    `<div class="card"><div class="card-num">${report.summary.warningCount}</div><div class="card-label">Avisos / Verificações</div></div>` +
    `<div class="card"><div class="card-num">${report.summary.totalFocusableElements}</div><div class="card-label">Paradas de Teclado (Tab)</div></div>` +
    `<div class="card"><div class="card-num">${report.summary.passedContrastChecks}/${report.summary.totalContrastChecks}</div><div class="card-label">Contrastes Aprovados</div></div>` +
    `<div class="card"><div class="card-num">${report.summary.totalScreenReaderItems}</div><div class="card-label">Itens de Leitor de Tela</div></div></div>` +
    `<h2>1. Problemas Identificados (${report.issues.length})</h2>` +
    `<div class="filter-controls">` +
    `<div class="filter-group">Severidade: ` +
    `<button type="button" class="flt-btn" data-issue-sev="all" aria-pressed="true">Todos</button>` +
    `<button type="button" class="flt-btn" data-issue-sev="error" aria-pressed="false">Erros</button>` +
    `<button type="button" class="flt-btn" data-issue-sev="warning" aria-pressed="false">Avisos</button></div>` +
    `<div class="filter-group">Área: ` +
    `<button type="button" class="flt-btn" data-issue-cat="all" aria-pressed="true">Todas</button>` +
    `<button type="button" class="flt-btn" data-issue-cat="keyboard" aria-pressed="false">Teclado</button>` +
    `<button type="button" class="flt-btn" data-issue-cat="contrast" aria-pressed="false">Contraste</button>` +
    `<button type="button" class="flt-btn" data-issue-cat="screen-reader" aria-pressed="false">Leitor</button>` +
    `<button type="button" class="flt-btn" data-issue-cat="plain-language" aria-pressed="false">Linguagem</button></div>` +
    `<button type="button" id="toggle-group-btn" class="flt-btn" aria-pressed="false">Agrupar por regra</button>` +
    `</div>` +
    `<div id="issues-detailed-wrap"><table><thead><tr><th>Severidade</th><th>Área</th><th>Critério WCAG</th><th>Problema</th><th>Solução / Recomendação</th><th>Seletor</th></tr></thead>` +
    `<tbody id="issues-detailed-body">${renderDetailedIssuesRows(report)}</tbody></table></div>` +
    `<div id="issues-grouped-wrap" hidden><table><thead><tr><th>Severidade</th><th>Ocorrências</th><th>Critério WCAG</th><th>Regra / Problema</th><th>Recomendação</th><th>Seletores</th></tr></thead>` +
    `<tbody>${renderGroupedIssuesRows(report)}</tbody></table></div>` +
    `<h2>2. Sequência de Navegação por Teclado (${report.keyboardStops.length})</h2>` +
    `<table><thead><tr><th>Ordem</th><th>TabIndex</th><th>Função</th><th>Nome Acessível</th><th>Disposição</th><th>Seletor</th></tr></thead>` +
    `<tbody>${renderKeyboardTableRows(report)}</tbody></table>` +
    `<h2>3. Medições de Contraste por Fonte (${report.contrastMeasurements.length})</h2>` +
    `<div class="filter-controls">` +
    `<div class="filter-group">Status: ` +
    `<button type="button" class="flt-btn" data-contrast-filter="all" aria-pressed="true">Todas</button>` +
    `<button type="button" class="flt-btn" data-contrast-filter="fail" aria-pressed="false">Falhas</button>` +
    `<button type="button" class="flt-btn" data-contrast-filter="manual" aria-pressed="false">Verificação manual</button>` +
    `<button type="button" class="flt-btn" data-contrast-filter="pass" aria-pressed="false">Aprovadas</button></div>` +
    `</div>` +
    `<table><thead><tr><th>Status</th><th>Razão</th><th>Fonte</th><th>Cores (Texto / Fundo)</th><th>Amostra</th></tr></thead>` +
    `<tbody id="contrast-body">${renderContrastTableRows(report)}</tbody></table>` +
    `<h2>4. Prévia de Leitor de Tela (${report.screenReaderItems.length})</h2>` +
    `<table><thead><tr><th>Ordem</th><th>Tipo</th><th>Anúncio Esperado</th><th>Status</th><th>Seletor</th></tr></thead>` +
    `<tbody>${renderScreenReaderTableRows(report)}</tbody></table>` +
    renderLinearReadingSection(report) +
    renderManualChecklistSection(report) +
    renderPlainLanguageSection(report) +
    `<script>${REPORT_INTERACTIVE_SCRIPT}</script>` +
    `</div></body></html>`
  );
}
