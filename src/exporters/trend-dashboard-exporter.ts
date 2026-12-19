import { computeAuditTrend } from '../analyzers/audit-score';
import {
  formatDisabilityGroupLabel,
  formatDisabilityImpactBadgeText,
} from '../analyzers/disability-impact-metadata';
import { prioritizeAuditIssues } from '../analyzers/impact-prioritizer';
import { AuditReport, ReportLocale, UserTestingSessionSummary } from '../types/audit';
import { escapeHtml } from './report-html-template';

export interface TrendDashboardOptions {
  title?: string;
  locale?: ReportLocale;
  usabilitySessions?: UserTestingSessionSummary[];
}

const DIRECTION_LABELS: Record<'improving' | 'stable' | 'regressing', string> = {
  improving: 'Em melhoria',
  stable: 'Estável',
  regressing: 'Em regressão',
};

function buildScoreChartSvg(
  points: Array<{ auditedAtIso: string; score: number; errorCount: number }>,
): string {
  const width = 760;
  const height = 220;
  const padLeft = 42;
  const padRight = 24;
  const padTop = 20;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const coords = points.map((pt, idx) => {
    const x =
      points.length === 1 ? padLeft + plotW / 2 : padLeft + (idx / (points.length - 1)) * plotW;
    const y = padTop + ((100 - pt.score) / 100) * plotH;
    return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, pt };
  });

  const polyline = coords.map((c) => `${c.x},${c.y}`).join(' ');
  const gridLines = [0, 25, 50, 75, 100]
    .map((val) => {
      const y = Math.round((padTop + ((100 - val) / 100) * plotH) * 10) / 10;
      return (
        `<line x1="${padLeft}" y1="${y}" x2="${width - padRight}" y2="${y}" stroke="#e2e8f0" stroke-width="1" />` +
        `<text x="${padLeft - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="#475569">${val}</text>`
      );
    })
    .join('');

  const dots = coords
    .map(
      (c) =>
        `<circle cx="${c.x}" cy="${c.y}" r="5" fill="#1d4ed8" stroke="#ffffff" stroke-width="2">` +
        `<title>${escapeHtml(c.pt.auditedAtIso.slice(0, 10))}: Nota ${c.pt.score}/100, ${c.pt.errorCount} erro(s)</title>` +
        `</circle>` +
        `<text x="${c.x}" y="${height - 10}" text-anchor="middle" font-size="10" fill="#475569">${escapeHtml(c.pt.auditedAtIso.slice(5, 10))}</text>`,
    )
    .join('');

  return (
    `<svg viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="trend-chart-title trend-chart-desc" class="trend-svg">` +
    `<title id="trend-chart-title">Evolução da pontuação de acessibilidade ao longo do tempo</title>` +
    `<desc id="trend-chart-desc">Gráfico de linha mostrando a nota de 0 a 100 em ${points.length} execuções.</desc>` +
    gridLines +
    (coords.length > 1
      ? `<polyline fill="none" stroke="#1d4ed8" stroke-width="3" points="${polyline}" />`
      : '') +
    dots +
    `</svg>`
  );
}

function buildUsabilitySessionsHtml(sessions: UserTestingSessionSummary[]): string {
  if (sessions.length === 0) {
    return '';
  }
  const rows: string[] = [];
  for (const session of sessions) {
    const susLabel =
      session.susScoreAverage !== undefined
        ? `${session.susScoreAverage}/100 (${escapeHtml(session.susGrade ?? '-')})`
        : 'N/A';
    const seqLabel = session.seqAverage !== undefined ? `${session.seqAverage}/7` : 'N/A';
    const durLabel =
      session.avgDurationSeconds !== undefined ? `${session.avgDurationSeconds}s` : 'N/A';
    rows.push(
      `<tr><td><strong>${escapeHtml(session.protocolId)}</strong> (Geral)</td>` +
        `<td>${Math.round(session.completionRate * 100)}%</td>` +
        `<td>${susLabel}</td><td>${seqLabel}</td><td>${durLabel}</td><td>${session.blockerCount}</td></tr>`,
    );
    for (const [profile, stats] of Object.entries(session.byProfile)) {
      rows.push(
        `<tr><td>↳ ${escapeHtml(profile)}</td>` +
          `<td>${Math.round(stats.completionRate * 100)}%</td>` +
          `<td>${stats.avgSus !== undefined ? `${stats.avgSus}/100` : '-'}</td>` +
          `<td>${stats.avgSeq !== undefined ? `${stats.avgSeq}/7` : '-'}</td>` +
          `<td>${stats.avgDurationSeconds !== undefined ? `${stats.avgDurationSeconds}s` : '-'}</td>` +
          `<td>${stats.blockers}</td></tr>`,
      );
    }
  }
  return (
    `<h2>Usabilidade Real (SUS / SEQ por Perfil de Deficiência)</h2>` +
    `<table><thead><tr><th scope="col">Sessão / Perfil</th><th scope="col">Taxa de Sucesso</th><th scope="col">SUS</th><th scope="col">SEQ</th><th scope="col">Tempo Médio</th><th scope="col">Bloqueadores</th></tr></thead><tbody>${rows.join('')}</tbody></table>`
  );
}

/**
 * Gera um dashboard HTML autocontido e acessível com evolução histórica de pontuação,
 * tendência, regras prioritárias por impacto, sessões reais (SUS/SEQ) e série cronológica completa.
 */
export function serializeTrendToHtmlDashboard(
  reports: AuditReport[],
  options: TrendDashboardOptions = {},
): string {
  const title = options.title || 'Dashboard de Tendência de Acessibilidade';
  const locale = options.locale || 'pt-BR';
  const trend = computeAuditTrend(reports);
  const latest =
    [...reports].sort((a, b) => a.auditedAtIso.localeCompare(b.auditedAtIso)).at(-1) || null;
  const latestImpact = latest ? prioritizeAuditIssues(latest.issues) : null;

  const latestPoint = trend.points[trend.points.length - 1];
  const scoreDeltaStr = trend.scoreDelta > 0 ? `+${trend.scoreDelta}` : String(trend.scoreDelta);
  const errorDeltaStr = trend.errorDelta > 0 ? `+${trend.errorDelta}` : String(trend.errorDelta);

  const historyRows = trend.points
    .map(
      (pt) =>
        `<tr><td>${escapeHtml(pt.auditedAtIso.slice(0, 19).replace('T', ' '))}</td>` +
        `<td><code>${escapeHtml(pt.url || 'local')}</code></td>` +
        `<td><strong>${pt.score}/100 (${escapeHtml(pt.grade)})</strong></td>` +
        `<td>${pt.errorCount}</td><td>${pt.warningCount}</td></tr>`,
    )
    .join('');

  const priorityRows = latestImpact
    ? latestImpact.prioritizedBuckets
        .slice(0, 10)
        .map((b) => {
          const groupText =
            (b.affectedUsers ?? []).length > 0
              ? b.affectedUsers!.map((u) => formatDisabilityImpactBadgeText(u, locale)).join(', ')
              : b.affectedGroups.map((g) => formatDisabilityGroupLabel(g, locale, true)).join(', ');
          return (
            `<tr><td><span class="badge badge-${b.severity}">${escapeHtml(b.tier.toUpperCase())}</span></td>` +
            `<td><strong>${b.impactScore}/100</strong></td>` +
            `<td><code>${escapeHtml(b.ruleId)}</code> (${b.occurrences}×)</td>` +
            `<td>${escapeHtml(b.wcagCriterion)} (${escapeHtml(b.wcagLevel)})</td>` +
            `<td>${escapeHtml(groupText)}</td></tr>`
          );
        })
        .join('')
    : '';

  const usabilitySection = buildUsabilitySessionsHtml(options.usabilitySessions ?? []);

  return (
    `<!DOCTYPE html><html lang="${escapeHtml(locale)}"><head><meta charset="UTF-8">` +
    `<meta name="viewport" content="width=device-width,initial-scale=1">` +
    `<title>${escapeHtml(title)}</title>` +
    `<style>` +
    `body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#f8fafc;color:#0f172a;margin:0;padding:24px;line-height:1.5}` +
    `.skip-link{position:absolute;left:-9999px;top:8px;background:#0f172a;color:#fff;padding:8px 12px;border-radius:6px;text-decoration:none}` +
    `.skip-link:focus{left:16px;z-index:10}` +
    `main{max-width:1100px;margin:0 auto;background:#fff;padding:28px;border-radius:10px;box-shadow:0 2px 12px rgba(15,23,42,.08)}` +
    `h1,h2{margin-top:0;color:#0f172a}h2{margin-top:26px;border-bottom:2px solid #e2e8f0;padding-bottom:6px;font-size:18px}` +
    `.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px;margin:16px 0 24px}` +
    `.card{background:#f1f5f9;border:1px solid #cbd5e1;border-radius:8px;padding:14px}` +
    `.card-num{font-size:24px;font-weight:800}.card-label{font-size:13px;color:#334155}` +
    `.trend-svg{width:100%;height:auto;max-height:240px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px}` +
    `table{width:100%;border-collapse:collapse;font-size:13px;margin-top:10px}th,td{border:1px solid #cbd5e1;padding:8px 10px;text-align:left}` +
    `th{background:#f1f5f9}.badge{display:inline-block;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700}` +
    `.badge-error{background:#fee2e2;color:#991b1b}.badge-warning{background:#fef3c7;color:#92400e}` +
    `code{background:#f1f5f9;padding:2px 4px;border-radius:4px;font-size:12px}` +
    `</style></head><body>` +
    `<a class="skip-link" href="#conteudo-principal">Ir para o conteúdo principal</a>` +
    `<main id="conteudo-principal">` +
    `<h1>${escapeHtml(title)}</h1>` +
    `<p>Série consolidada com <strong>${trend.points.length}</strong> execução(ões). Direção atual: <strong>${escapeHtml(DIRECTION_LABELS[trend.direction])}</strong>.</p>` +
    `<div class="cards">` +
    `<div class="card"><div class="card-num">${latestPoint ? `${latestPoint.score}/100 (${escapeHtml(latestPoint.grade)})` : 'N/A'}</div><div class="card-label">Nota mais recente</div></div>` +
    `<div class="card"><div class="card-num">${escapeHtml(scoreDeltaStr)} pts</div><div class="card-label">Variação de nota</div></div>` +
    `<div class="card"><div class="card-num">${escapeHtml(errorDeltaStr)}</div><div class="card-label">Variação de erros</div></div>` +
    `<div class="card"><div class="card-num">${escapeHtml(DIRECTION_LABELS[trend.direction])}</div><div class="card-label">Tendência</div></div>` +
    `</div>` +
    `<h2>Evolução da Pontuação</h2>` +
    buildScoreChartSvg(trend.points) +
    (priorityRows
      ? `<h2>Prioridades Atuais por Impacto</h2><table><thead><tr><th scope="col">Prioridade</th><th scope="col">Impacto</th><th scope="col">Regra</th><th scope="col">Critério WCAG</th><th scope="col">Grupos Afetados</th></tr></thead><tbody>${priorityRows}</tbody></table>`
      : '') +
    usabilitySection +
    `<h2>Histórico Cronológico</h2>` +
    `<table><thead><tr><th scope="col">Data</th><th scope="col">URL</th><th scope="col">Nota</th><th scope="col">Erros</th><th scope="col">Avisos</th></tr></thead><tbody>${historyRows}</tbody></table>` +
    `</main></body></html>`
  );
}
