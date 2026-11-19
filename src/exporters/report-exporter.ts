import { AuditReport } from '../types/audit';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeCsvCell(raw: string): string {
  const normalized = raw.replace(/\r?\n/g, ' ');
  return `"${normalized.replace(/"/g, '""')}"`;
}

/**
 * Serializa o relatório em JSON removendo referências DOM (`elementRef`) para garantir exportação limpa.
 */
export function serializeReportToJson(report: AuditReport): string {
  const cleanPayload = {
    url: report.url,
    pageTitle: report.pageTitle,
    documentLang: report.documentLang,
    auditedAtIso: report.auditedAtIso,
    summary: report.summary,
    issues: report.issues.map(({ elementRef: _ref, ...rest }) => rest),
    keyboardStops: report.keyboardStops.map(({ elementRef: _ref, ...rest }) => rest),
    contrastMeasurements: report.contrastMeasurements.map(({ elementRef: _ref, ...rest }) => rest),
    screenReaderItems: report.screenReaderItems.map(({ elementRef: _ref, ...rest }) => rest),
  };

  return JSON.stringify(cleanPayload, null, 2);
}

/**
 * Gera relatório CSV com BOM UTF-8 compatível com Microsoft Excel para abertura de chamados.
 */
export function serializeReportToCsv(report: AuditReport): string {
  const header = [
    'ID',
    'Categoria',
    'Criterio_WCAG',
    'Nivel',
    'Severidade',
    'Titulo',
    'Descricao',
    'Recomendacao',
    'Seletor_CSS',
    'Trecho_HTML',
  ].join(';');

  const rows = report.issues.map((issue) =>
    [
      escapeCsvCell(issue.id),
      escapeCsvCell(issue.category),
      escapeCsvCell(issue.wcagCriterion),
      escapeCsvCell(issue.wcagLevel),
      escapeCsvCell(issue.severity),
      escapeCsvCell(issue.title),
      escapeCsvCell(issue.description),
      escapeCsvCell(issue.recommendation),
      escapeCsvCell(issue.selector),
      escapeCsvCell(issue.snippet),
    ].join(';'),
  );

  // BOM UTF-8 (\uFEFF) garante acentuação correta ao abrir direto no Excel corporativo em PT-BR
  return `\uFEFF${[header, ...rows].join('\r\n')}`;
}

function renderIssuesTableRows(report: AuditReport): string {
  if (report.issues.length === 0) {
    return '<tr><td colspan="6">Nenhum problema encontrado nos critérios avaliados.</td></tr>';
  }
  return report.issues
    .map(
      (issue) =>
        `<tr><td><span class="badge badge-${issue.severity}">${issue.severity === 'error' ? 'Erro' : 'Aviso'}</span></td>` +
        `<td>${escapeHtml(issue.category)}</td><td>${escapeHtml(issue.wcagCriterion)} (${escapeHtml(issue.wcagLevel)})</td>` +
        `<td><strong>${escapeHtml(issue.title)}</strong><br><small>${escapeHtml(issue.description)}</small></td>` +
        `<td>${escapeHtml(issue.recommendation)}</td><td><code>${escapeHtml(issue.selector)}</code></td></tr>`,
    )
    .join('');
}

function renderContrastTableRows(report: AuditReport): string {
  const failedFirst = [...report.contrastMeasurements].sort(
    (a, b) => Number(a.passed) - Number(b.passed),
  );
  return failedFirst
    .slice(0, 120)
    .map((m) => {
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
      return (
        `<tr><td><span class="badge ${badgeClass}">${badgeLabel}</span></td>` +
        `<td>${ratioLabel}</td>` +
        `<td>${m.fontSizePx}px / peso ${m.fontWeight} (${m.isLargeText ? 'Grande' : 'Normal'})</td>` +
        `<td><span class="swatch" style="background:${escapeHtml(m.foregroundHex)}"></span> ${escapeHtml(m.foregroundHex)} / ` +
        `<span class="swatch" style="background:${escapeHtml(m.backgroundHex)}"></span> ${escapeHtml(m.backgroundHex)}</td>` +
        `<td>${escapeHtml(m.textSample)}</td></tr>`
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

const REPORT_HTML_STYLE =
  'body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#1e293b;background:#f8fafc;margin:0;padding:24px;line-height:1.5}' +
  '.container{max-width:1180px;margin:0 auto;background:#fff;padding:28px;border-radius:10px;box-shadow:0 2px 12px rgba(0,0,0,.08)}' +
  'h1,h2{color:#0f172a;margin-top:0}h2{margin-top:28px;border-bottom:2px solid #e2e8f0;padding-bottom:6px;font-size:18px}' +
  '.meta{color:#475569;font-size:14px;margin-bottom:18px}.status-banner{padding:12px 16px;border-radius:8px;font-weight:700;margin-bottom:20px}' +
  '.status-pass{background:#dcfce7;color:#166534;border:1px solid #86efac}.status-fail{background:#fee2e2;color:#991b1b;border:1px solid #fca5a5}' +
  '.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;margin-bottom:24px}' +
  '.card{background:#f1f5f9;border-radius:8px;padding:14px;border:1px solid #e2e8f0}.card-num{font-size:24px;font-weight:800;color:#0f172a}.card-label{font-size:13px;color:#475569}' +
  'table{width:100%;border-collapse:collapse;font-size:13px;margin-top:10px}th,td{border:1px solid #cbd5e1;padding:8px 10px;text-align:left;vertical-align:top}' +
  'th{background:#f1f5f9;font-weight:700}code{background:#f1f5f9;padding:2px 4px;border-radius:4px;word-break:break-all;font-size:12px}' +
  '.badge{display:inline-block;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700}.badge-error{background:#fee2e2;color:#991b1b}' +
  '.badge-warning{background:#fef3c7;color:#92400e}.badge-ok{background:#dcfce7;color:#166534}' +
  '.swatch{display:inline-block;width:12px;height:12px;border:1px solid #64748b;vertical-align:middle;border-radius:2px}';

/**
 * Gera um documento HTML autocontido e imprimível com todo o diagnóstico de acessibilidade.
 */
export function serializeReportToHtml(report: AuditReport): string {
  const statusText = report.summary.meetsMinimumWcagAPlusContrast
    ? 'APROVADO (Sem erros críticos WCAG A + Contraste 1.4.3)'
    : `REPROVADO (${report.summary.errorCount} erro(s) e ${report.summary.warningCount} aviso(s))`;
  const statusClass = report.summary.meetsMinimumWcagAPlusContrast ? 'status-pass' : 'status-fail';

  return (
    `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8">` +
    `<title>Relatório de Acessibilidade - ${escapeHtml(report.pageTitle)}</title>` +
    `<style>${REPORT_HTML_STYLE}</style></head><body><div class="container">` +
    `<h1>Relatório de Validação de Acessibilidade (WCAG Nível A + Contraste 1.4.3)</h1>` +
    `<div class="meta"><div><strong>Página:</strong> ${escapeHtml(report.pageTitle)}</div>` +
    `<div><strong>URL:</strong> ${escapeHtml(report.url)}</div>` +
    `<div><strong>Idioma (&lt;html lang&gt;):</strong> ${escapeHtml(report.documentLang)} | <strong>Data/Hora:</strong> ${escapeHtml(report.auditedAtIso)}</div></div>` +
    `<div class="status-banner ${statusClass}">${escapeHtml(statusText)}</div>` +
    `<div class="cards">` +
    `<div class="card"><div class="card-num">${report.summary.errorCount}</div><div class="card-label">Erros Críticos</div></div>` +
    `<div class="card"><div class="card-num">${report.summary.warningCount}</div><div class="card-label">Avisos / Verificações</div></div>` +
    `<div class="card"><div class="card-num">${report.summary.totalFocusableElements}</div><div class="card-label">Paradas de Teclado (Tab)</div></div>` +
    `<div class="card"><div class="card-num">${report.summary.passedContrastChecks}/${report.summary.totalContrastChecks}</div><div class="card-label">Contrastes Aprovados</div></div>` +
    `<div class="card"><div class="card-num">${report.summary.totalScreenReaderItems}</div><div class="card-label">Itens de Leitor de Tela</div></div></div>` +
    `<h2>1. Problemas Identificados (${report.issues.length})</h2>` +
    `<table><thead><tr><th>Severidade</th><th>Área</th><th>Critério WCAG</th><th>Problema</th><th>Recomendação</th><th>Seletor</th></tr></thead>` +
    `<tbody>${renderIssuesTableRows(report)}</tbody></table>` +
    `<h2>2. Sequência de Navegação por Teclado (${report.keyboardStops.length})</h2>` +
    `<table><thead><tr><th>Ordem</th><th>TabIndex</th><th>Função</th><th>Nome Acessível</th><th>Disposição</th><th>Seletor</th></tr></thead>` +
    `<tbody>${renderKeyboardTableRows(report)}</tbody></table>` +
    `<h2>3. Medições de Contraste por Fonte (${report.contrastMeasurements.length})</h2>` +
    `<table><thead><tr><th>Status</th><th>Razão</th><th>Fonte</th><th>Cores (Texto / Fundo)</th><th>Amostra</th></tr></thead>` +
    `<tbody>${renderContrastTableRows(report)}</tbody></table>` +
    `<h2>4. Prévia de Leitor de Tela (${report.screenReaderItems.length})</h2>` +
    `<table><thead><tr><th>Ordem</th><th>Tipo</th><th>Anúncio Esperado</th><th>Status</th><th>Seletor</th></tr></thead>` +
    `<tbody>${renderScreenReaderTableRows(report)}</tbody></table></div></body></html>`
  );
}

/**
 * Dispara o download de um arquivo gerado localmente no navegador sem envio para servidores externos.
 */
export function triggerReportDownload(
  filename: string,
  content: string,
  mimeType: string,
  doc: Document,
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = doc.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  doc.body.appendChild(link);
  link.click();
  doc.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
