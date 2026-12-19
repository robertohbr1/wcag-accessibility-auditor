import { computePortfolioTrend } from '../analyzers/portfolio-aggregator';
import { PortfolioSummaryReport, ReportLocale } from '../types/audit';
import { escapeHtml } from './report-html-template';

/**
 * Gera dashboard HTML autocontido com ranking por unidade/secretaria, nota WCAG,
 * nota de usabilidade e responsáveis do portfólio de portais e intranets.
 */
export function serializePortfolioToHtmlDashboard(
  portfolio: PortfolioSummaryReport,
  locale: ReportLocale = 'pt-BR',
): string {
  const unitRows = portfolio.unitRankings
    .map(
      (u, idx) =>
        `<tr><td>#${idx + 1}</td><td><strong>${escapeHtml(u.unit)}</strong></td>` +
        `<td>${u.sitesCount}</td>` +
        `<td><strong>${u.averageScore}/100 (${escapeHtml(u.grade)})</strong></td>` +
        `<td>${u.averageUsabilityScore}/100</td>` +
        `<td>${u.totalErrors}</td><td>${u.totalWarnings}</td><td>${u.totalUsabilityIssues}</td></tr>`,
    )
    .join('');

  const siteRows = portfolio.sites
    .map(
      (s) =>
        `<tr><td><strong>${escapeHtml(s.name)}</strong><br><code>${escapeHtml(s.url)}</code></td>` +
        `<td>${escapeHtml(s.unit)}</td>` +
        `<td>${escapeHtml(s.owner || '-')}</td>` +
        `<td><strong>${s.score}/100 (${escapeHtml(s.grade)})</strong></td>` +
        `<td>${s.usabilityScore ?? 100}/100</td>` +
        `<td>${s.errorCount}</td><td>${s.warningCount}</td><td>${s.usabilityIssuesCount}</td></tr>`,
    )
    .join('');

  return (
    `<!DOCTYPE html><html lang="${escapeHtml(locale)}"><head><meta charset="UTF-8">` +
    `<meta name="viewport" content="width=device-width,initial-scale=1">` +
    `<title>${escapeHtml(portfolio.title)}</title>` +
    `<style>` +
    `body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#f8fafc;color:#0f172a;margin:0;padding:24px;line-height:1.5}` +
    `main{max-width:1160px;margin:0 auto;background:#fff;padding:28px;border-radius:10px;border:1px solid #cbd5e1}` +
    `h1,h2{margin-top:0}h2{margin-top:26px;border-bottom:2px solid #e2e8f0;padding-bottom:6px}` +
    `.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px;margin:16px 0 24px}` +
    `.card{background:#f1f5f9;border:1px solid #cbd5e1;border-radius:8px;padding:14px}` +
    `.card-num{font-size:24px;font-weight:800}.card-label{font-size:13px;color:#334155}` +
    `table{width:100%;border-collapse:collapse;font-size:13px;margin-top:10px}th,td{border:1px solid #cbd5e1;padding:8px 10px;text-align:left}` +
    `th{background:#f1f5f9}code{background:#f1f5f9;padding:2px 4px;border-radius:4px;font-size:11px}` +
    `</style></head><body><main>` +
    `<h1>${escapeHtml(portfolio.title)}</h1>` +
    `<p>Consolidado em ${escapeHtml(portfolio.generatedAtIso.slice(0, 19).replace('T', ' '))} com <strong>${portfolio.totalSites}</strong> sistema(s).</p>` +
    `<div class="cards">` +
    `<div class="card"><div class="card-num">${portfolio.averageScore}/100</div><div class="card-label">Média WCAG</div></div>` +
    `<div class="card"><div class="card-num">${portfolio.averageUsabilityScore}/100</div><div class="card-label">Média Usabilidade</div></div>` +
    `<div class="card"><div class="card-num">${portfolio.totalErrors}</div><div class="card-label">Erros WCAG</div></div>` +
    `<div class="card"><div class="card-num">${portfolio.totalUsabilityIssues}</div><div class="card-label">Alertas Usabilidade</div></div>` +
    `</div>` +
    `<h2>Ranking por Unidade / Secretaria</h2>` +
    `<table><thead><tr><th scope="col">Pos.</th><th scope="col">Unidade</th><th scope="col">Sites</th><th scope="col">Média WCAG</th><th scope="col">Média Usabilidade</th><th scope="col">Erros</th><th scope="col">Avisos</th><th scope="col">Usabilidade</th></tr></thead><tbody>${unitRows}</tbody></table>` +
    `<h2>Detalhamento por Sistema</h2>` +
    `<table><thead><tr><th scope="col">Sistema / URL</th><th scope="col">Unidade</th><th scope="col">Responsável</th><th scope="col">Nota WCAG</th><th scope="col">Usabilidade</th><th scope="col">Erros</th><th scope="col">Avisos</th><th scope="col">UX</th></tr></thead><tbody>${siteRows}</tbody></table>` +
    `</main></body></html>`
  );
}

function formatSignedDelta(delta: number, suffix = ''): string {
  if (delta > 0) return `+${delta}${suffix}`;
  return `${delta}${suffix}`;
}

/**
 * Gera dashboard HTML autocontido de tendência histórica do portfólio (WCAG e Usabilidade),
 * com gráfico SVG acessível de evolução temporal e comparativo por unidade/secretaria.
 */
export function serializePortfolioTrendToHtmlDashboard(
  snapshots: PortfolioSummaryReport[],
  locale: ReportLocale = 'pt-BR',
): string {
  const trend = computePortfolioTrend(snapshots);
  const w = 760;
  const h = 210;
  const padX = 48;
  const padY = 24;
  const plotW = w - padX * 2;
  const plotH = h - padY * 2;
  const count = trend.points.length;

  const toX = (idx: number): number =>
    count <= 1 ? Math.round(w / 2) : Math.round(padX + (idx / (count - 1)) * plotW);
  const toY = (score: number): number =>
    Math.round(padY + plotH - (Math.max(0, Math.min(100, score)) / 100) * plotH);

  const wcagPoints = trend.points.map((p, idx) => `${toX(idx)},${toY(p.averageScore)}`).join(' ');
  const uxPoints = trend.points
    .map((p, idx) => `${toX(idx)},${toY(p.averageUsabilityScore)}`)
    .join(' ');
  const gridLines = [0, 25, 50, 75, 100]
    .map(
      (val) =>
        `<line x1="${padX}" y1="${toY(val)}" x2="${w - padX}" y2="${toY(val)}" stroke="#e2e8f0" stroke-width="1"/>` +
        `<text x="${padX - 8}" y="${toY(val) + 4}" text-anchor="end" font-size="11" fill="#475569">${val}</text>`,
    )
    .join('');

  const wcagDots = trend.points
    .map(
      (p, idx) =>
        `<circle cx="${toX(idx)}" cy="${toY(p.averageScore)}" r="4" fill="#1d4ed8"><title>${escapeHtml(p.generatedAtIso.slice(0, 10))}: WCAG ${p.averageScore}/100</title></circle>`,
    )
    .join('');
  const uxDots = trend.points
    .map(
      (p, idx) =>
        `<circle cx="${toX(idx)}" cy="${toY(p.averageUsabilityScore)}" r="4" fill="#7c3aed"><title>${escapeHtml(p.generatedAtIso.slice(0, 10))}: UX ${p.averageUsabilityScore}/100</title></circle>`,
    )
    .join('');

  const snapshotRows = trend.points
    .map(
      (p) =>
        `<tr><td>${escapeHtml(p.generatedAtIso.slice(0, 19).replace('T', ' '))}</td>` +
        `<td>${p.totalSites}</td><td><strong>${p.averageScore}/100</strong></td>` +
        `<td>${p.averageUsabilityScore}/100</td><td>${p.totalErrors}</td><td>${p.totalUsabilityIssues}</td></tr>`,
    )
    .join('');

  const unitRows = trend.unitTrends
    .map(
      (u) =>
        `<tr><td><strong>${escapeHtml(u.unit)}</strong></td>` +
        `<td>${u.initialScore} → <strong>${u.latestScore}</strong> (${formatSignedDelta(u.scoreDelta, ' pts')})</td>` +
        `<td>${u.initialUsabilityScore} → <strong>${u.latestUsabilityScore}</strong> (${formatSignedDelta(u.usabilityScoreDelta, ' pts')})</td>` +
        `<td>${u.latestErrors}</td></tr>`,
    )
    .join('');

  const directionLabel =
    trend.direction === 'improving'
      ? 'Em evolução'
      : trend.direction === 'regressing'
        ? 'Em regressão'
        : 'Estável';

  return (
    `<!DOCTYPE html><html lang="${escapeHtml(locale)}"><head><meta charset="UTF-8">` +
    `<meta name="viewport" content="width=device-width,initial-scale=1">` +
    `<title>Tendência — ${escapeHtml(trend.title)}</title>` +
    `<style>` +
    `body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#f8fafc;color:#0f172a;margin:0;padding:24px;line-height:1.5}` +
    `main{max-width:1100px;margin:0 auto;background:#fff;padding:28px;border-radius:10px;border:1px solid #cbd5e1}` +
    `h1,h2{margin-top:0}h2{margin-top:24px;border-bottom:2px solid #e2e8f0;padding-bottom:6px}` +
    `.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px;margin:16px 0 24px}` +
    `.card{background:#f1f5f9;border:1px solid #cbd5e1;border-radius:8px;padding:14px}` +
    `.card-num{font-size:22px;font-weight:800}.card-label{font-size:13px;color:#334155}` +
    `table{width:100%;border-collapse:collapse;font-size:13px;margin-top:10px}th,td{border:1px solid #cbd5e1;padding:8px 10px;text-align:left}` +
    `th{background:#f1f5f9}.legend{display:flex;gap:18px;font-size:13px;margin-bottom:8px}` +
    `.dot{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:6px}` +
    `svg{max-width:100%;height:auto;border:1px solid #e2e8f0;border-radius:8px;background:#fff}` +
    `</style></head><body><main>` +
    `<h1>Tendência de Portfólio — ${escapeHtml(trend.title)}</h1>` +
    `<p>${trend.points.length} snapshot(s) consolidados · Situação: <strong>${directionLabel}</strong>.</p>` +
    `<div class="cards">` +
    `<div class="card"><div class="card-num">${formatSignedDelta(trend.scoreDelta, ' pts')}</div><div class="card-label">Variação Média WCAG</div></div>` +
    `<div class="card"><div class="card-num">${formatSignedDelta(trend.usabilityScoreDelta, ' pts')}</div><div class="card-label">Variação Média Usabilidade</div></div>` +
    `<div class="card"><div class="card-num">${formatSignedDelta(trend.errorDelta)}</div><div class="card-label">Variação Erros WCAG</div></div>` +
    `<div class="card"><div class="card-num">${directionLabel}</div><div class="card-label">Tendência Geral</div></div>` +
    `</div>` +
    `<h2>Evolução Temporal (WCAG vs Usabilidade)</h2>` +
    `<div class="legend"><span><span class="dot" style="background:#1d4ed8"></span>Média WCAG</span>` +
    `<span><span class="dot" style="background:#7c3aed"></span>Média Usabilidade (UX)</span></div>` +
    `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Gráfico de tendência de média WCAG e usabilidade ao longo de ${trend.points.length} snapshots">` +
    `${gridLines}` +
    `${count > 1 ? `<polyline fill="none" stroke="#1d4ed8" stroke-width="2.5" points="${wcagPoints}"/>` : ''}` +
    `${count > 1 ? `<polyline fill="none" stroke="#7c3aed" stroke-width="2.5" stroke-dasharray="6 4" points="${uxPoints}"/>` : ''}` +
    `${wcagDots}${uxDots}</svg>` +
    `<h2>Série Histórica de Snapshots</h2>` +
    `<table><thead><tr><th scope="col">Data</th><th scope="col">Sites</th><th scope="col">Média WCAG</th><th scope="col">Média UX</th><th scope="col">Erros</th><th scope="col">Alertas UX</th></tr></thead><tbody>${snapshotRows}</tbody></table>` +
    `<h2>Evolução por Unidade / Secretaria</h2>` +
    `<table><thead><tr><th scope="col">Unidade</th><th scope="col">WCAG (Inicial → Atual)</th><th scope="col">Usabilidade (Inicial → Atual)</th><th scope="col">Erros Atuais</th></tr></thead><tbody>${unitRows}</tbody></table>` +
    `</main></body></html>`
  );
}
