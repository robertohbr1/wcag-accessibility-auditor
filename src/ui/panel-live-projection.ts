import { calculateAccessibilityScore, calculateUsabilityScore } from '../analyzers/audit-score';
import type { AuditReport } from '../types/audit';
import type { LiveFixExportEntry } from './live-fix-export';

export interface LiveScoreProjection {
  baseWcagScore: number;
  baseWcagGrade: string;
  projectedWcagScore: number;
  projectedWcagGrade: string;
  wcagDelta: number;
  baseUxScore: number;
  baseUxGrade: string;
  projectedUxScore: number;
  projectedUxGrade: string;
  uxDelta: number;
  resolvedCount: number;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Calcula a projeção em tempo real das notas WCAG e UX excluindo os problemas já corrigidos
 * e validados ao vivo na sessão.
 */
export function computeLiveScoreProjection(
  report: AuditReport,
  passedLiveFixIds: ReadonlySet<string>,
): LiveScoreProjection {
  const baseWcag = report.summary.accessibilityScore ?? calculateAccessibilityScore(report.issues);
  const baseUx = report.summary.usabilityScore ?? calculateUsabilityScore(report.issues);

  if (passedLiveFixIds.size === 0) {
    return {
      baseWcagScore: baseWcag.score,
      baseWcagGrade: baseWcag.grade,
      projectedWcagScore: baseWcag.score,
      projectedWcagGrade: baseWcag.grade,
      wcagDelta: 0,
      baseUxScore: baseUx.score,
      baseUxGrade: baseUx.grade,
      projectedUxScore: baseUx.score,
      projectedUxGrade: baseUx.grade,
      uxDelta: 0,
      resolvedCount: 0,
    };
  }

  const remainingIssues = report.issues.filter((issue) => !passedLiveFixIds.has(issue.id));
  const resolvedCount = report.issues.length - remainingIssues.length;
  const nextWcag = calculateAccessibilityScore(remainingIssues);
  const nextUx = calculateUsabilityScore(remainingIssues);

  return {
    baseWcagScore: baseWcag.score,
    baseWcagGrade: baseWcag.grade,
    projectedWcagScore: nextWcag.score,
    projectedWcagGrade: nextWcag.grade,
    wcagDelta: nextWcag.score - baseWcag.score,
    baseUxScore: baseUx.score,
    baseUxGrade: baseUx.grade,
    projectedUxScore: nextUx.score,
    projectedUxGrade: nextUx.grade,
    uxDelta: nextUx.score - baseUx.score,
    resolvedCount,
  };
}

/**
 * Gera um relatório HTML autocontido comparando o estado original vs. as correções validadas
 * ao vivo na sessão atual.
 */
export function buildBeforeAfterSessionReportHtml(
  report: AuditReport,
  fixes: LiveFixExportEntry[],
  passedLiveFixIds: ReadonlySet<string>,
): string {
  const projection = computeLiveScoreProjection(report, passedLiveFixIds);
  const fixRows = fixes
    .map(
      (fix) => `<tr>
        <td><code>${escapeHtml(fix.ruleId)}</code></td>
        <td>${escapeHtml(fix.title)}</td>
        <td><code>${escapeHtml(fix.selector)}</code></td>
        <td><pre>${escapeHtml(fix.beforeHtml)}</pre></td>
        <td><pre>${escapeHtml(fix.appliedCode)}</pre></td>
      </tr>`,
    )
    .join('\n');

  const wcagDeltaText =
    projection.wcagDelta >= 0 ? `+${projection.wcagDelta}` : `${projection.wcagDelta}`;
  const uxDeltaText = projection.uxDelta >= 0 ? `+${projection.uxDelta}` : `${projection.uxDelta}`;

  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <title>Relatório Antes × Depois — ${escapeHtml(report.pageTitle)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 1100px; margin: 24px auto; padding: 0 20px; color: #0f172a; background: #f8fafc; }
    h1 { margin-bottom: 4px; }
    .meta { color: #475569; font-size: 14px; margin-bottom: 20px; }
    .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; margin-bottom: 24px; }
    .card { background: #fff; border: 1px solid #cbd5e1; border-radius: 10px; padding: 14px 16px; }
    .val { font-size: 26px; font-weight: 800; color: #1d4ed8; margin: 6px 0; }
    .delta { color: #15803d; font-weight: 700; font-size: 14px; }
    table { width: 100%; border-collapse: collapse; background: #fff; border: 1px solid #cbd5e1; }
    th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; vertical-align: top; font-size: 13px; }
    th { background: #e2e8f0; }
    pre { margin: 0; white-space: pre-wrap; word-break: break-word; font-size: 12px; background: #f1f5f9; padding: 6px; border-radius: 4px; }
  </style>
</head>
<body>
  <h1>Relatório Antes × Depois (Sessão ao Vivo)</h1>
  <div class="meta">${escapeHtml(report.pageTitle)} · ${escapeHtml(report.url)} · ${escapeHtml(report.auditedAtIso)}</div>
  <div class="cards">
    <div class="card">
      <div>Nota WCAG</div>
      <div class="val">${projection.baseWcagScore} → ${projection.projectedWcagScore}</div>
      <div class="delta">${wcagDeltaText} pts (${escapeHtml(projection.baseWcagGrade)} → ${escapeHtml(projection.projectedWcagGrade)})</div>
    </div>
    <div class="card">
      <div>Nota UX (Usabilidade)</div>
      <div class="val">${projection.baseUxScore} → ${projection.projectedUxScore}</div>
      <div class="delta">${uxDeltaText} pts (${escapeHtml(projection.baseUxGrade)} → ${escapeHtml(projection.projectedUxGrade)})</div>
    </div>
    <div class="card">
      <div>Correções validadas ao vivo</div>
      <div class="val">${projection.resolvedCount}</div>
      <div>${fixes.length} alteração(ões) registrada(s)</div>
    </div>
  </div>
  <h2>Alterações aplicadas</h2>
  ${
    fixes.length === 0
      ? '<p>Nenhuma alteração aplicada nesta sessão.</p>'
      : `<table>
    <thead><tr><th>Regra</th><th>Problema</th><th>Seletor</th><th>Antes</th><th>Depois</th></tr></thead>
    <tbody>${fixRows}</tbody>
  </table>`
  }
</body>
</html>`;
}
