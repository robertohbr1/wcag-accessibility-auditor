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
