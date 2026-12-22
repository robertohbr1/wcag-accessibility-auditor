import { calculateAccessibilityScore, calculateUsabilityScore } from '../analyzers/audit-score';
import { deduplicateMultipageIssues } from '../analyzers/template-deduplicator';
import type { AuditReport, TemplateDeduplicationReport } from '../types/audit';

export interface JourneyScreenSnapshot {
  url: string;
  pageTitle: string;
  auditedAtIso: string;
  wcagScore: number;
  uxScore: number;
  errorCount: number;
  warningCount: number;
  report: AuditReport;
}

export interface JourneySummary {
  screenCount: number;
  rawIssueCount: number;
  uniqueIssueCount: number;
  templateClusterCount: number;
  deduplicatedOccurrences: number;
  avgWcagScore: number;
  avgUxScore: number;
  screens: JourneyScreenSnapshot[];
  deduplication: TemplateDeduplicationReport;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Acumula relatórios de múltiplas telas/rotas visitadas na mesma sessão, deduplicando
 * problemas de Template Global (cabeçalho, menu, rodapé) e exportando resumo consolidado.
 */
export class SessionJourneyAccumulator {
  private readonly screensByUrl = new Map<string, JourneyScreenSnapshot>();

  public addScreen(report: AuditReport): JourneySummary {
    const key = (report.url || report.pageTitle || 'pagina').split('#')[0];
    const wcagScore =
      report.summary.accessibilityScore?.score ?? calculateAccessibilityScore(report.issues).score;
    const uxScore =
      report.summary.usabilityScore?.score ?? calculateUsabilityScore(report.issues).score;

    this.screensByUrl.set(key, {
      url: report.url,
      pageTitle: report.pageTitle,
      auditedAtIso: report.auditedAtIso,
      wcagScore,
      uxScore,
      errorCount: report.summary.errorCount,
      warningCount: report.summary.warningCount,
      report,
    });
    return this.getSummary();
  }

  public getScreenCount(): number {
    return this.screensByUrl.size;
  }

  public clear(): void {
    this.screensByUrl.clear();
  }

  public getSummary(): JourneySummary {
    const screens = Array.from(this.screensByUrl.values());
    const deduplication = deduplicateMultipageIssues(
      screens.map((s) => ({ url: s.url, report: s.report })),
    );
    const rawIssueCount = screens.reduce((acc, s) => acc + s.report.issues.length, 0);
    const uniqueIssueCount =
      deduplication.templateFindings.length + deduplication.pageSpecificFindings.length;
    const avgWcagScore =
      screens.length > 0
        ? Math.round(screens.reduce((acc, s) => acc + s.wcagScore, 0) / screens.length)
        : 100;
    const avgUxScore =
      screens.length > 0
        ? Math.round(screens.reduce((acc, s) => acc + s.uxScore, 0) / screens.length)
        : 100;

    return {
      screenCount: screens.length,
      rawIssueCount,
      uniqueIssueCount,
      templateClusterCount: deduplication.templateFindings.length,
      deduplicatedOccurrences: deduplication.deduplicatedTemplateOccurrences,
      avgWcagScore,
      avgUxScore,
      screens,
      deduplication,
    };
  }

  public serializeToJson(): string {
    const summary = this.getSummary();
    return JSON.stringify(
      {
        exportedAtIso: new Date().toISOString(),
        screenCount: summary.screenCount,
        avgWcagScore: summary.avgWcagScore,
        avgUxScore: summary.avgUxScore,
        rawIssueCount: summary.rawIssueCount,
        uniqueIssueCount: summary.uniqueIssueCount,
        templateFindings: summary.deduplication.templateFindings,
        pageSpecificFindings: summary.deduplication.pageSpecificFindings,
        screens: summary.screens.map((s) => ({
          url: s.url,
          pageTitle: s.pageTitle,
          auditedAtIso: s.auditedAtIso,
          wcagScore: s.wcagScore,
          uxScore: s.uxScore,
          errorCount: s.errorCount,
          warningCount: s.warningCount,
        })),
      },
      null,
      2,
    );
  }

  public serializeToHtml(): string {
    const summary = this.getSummary();
    const screenRows = summary.screens
      .map(
        (s) => `<tr>
          <td>${escapeHtml(s.pageTitle)}</td>
          <td><code>${escapeHtml(s.url)}</code></td>
          <td>${s.wcagScore}/100</td>
          <td>${s.uxScore}/100</td>
          <td>${s.errorCount} erro(s) / ${s.warningCount} aviso(s)</td>
        </tr>`,
      )
      .join('\n');
    const tplRows = summary.deduplication.templateFindings
      .map(
        (f) => `<tr>
          <td><code>${escapeHtml(f.ruleId)}</code></td>
          <td>${escapeHtml(f.region)}</td>
          <td>${f.affectedUrls.length} tela(s)</td>
          <td><code>${escapeHtml(f.normalizedSelector)}</code></td>
        </tr>`,
      )
      .join('\n');

    return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <title>Relatório de Jornada Multi-Tela (${summary.screenCount} telas)</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 1080px; margin: 24px auto; padding: 0 20px; color: #0f172a; background: #f8fafc; }
    .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 12px; margin: 18px 0 24px; }
    .card { background: #fff; border: 1px solid #cbd5e1; border-radius: 10px; padding: 12px 14px; }
    .val { font-size: 24px; font-weight: 800; color: #1d4ed8; }
    table { width: 100%; border-collapse: collapse; background: #fff; border: 1px solid #cbd5e1; margin-bottom: 24px; }
    th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; font-size: 13px; }
    th { background: #e2e8f0; }
  </style>
</head>
<body>
  <h1>Jornada de Acessibilidade Multi-Tela</h1>
  <div class="cards">
    <div class="card"><div>Telas</div><div class="val">${summary.screenCount}</div></div>
    <div class="card"><div>Média WCAG</div><div class="val">${summary.avgWcagScore}/100</div></div>
    <div class="card"><div>Média UX</div><div class="val">${summary.avgUxScore}/100</div></div>
    <div class="card"><div>Achados únicos</div><div class="val">${summary.uniqueIssueCount}</div><div>de ${summary.rawIssueCount} bruto(s)</div></div>
  </div>
  <h2>Telas acumuladas</h2>
  <table><thead><tr><th>Título</th><th>URL</th><th>WCAG</th><th>UX</th><th>Resumo</th></tr></thead><tbody>${screenRows}</tbody></table>
  <h2>Template Global deduplicado (${summary.templateClusterCount})</h2>
  ${
    summary.templateClusterCount === 0
      ? '<p>Nenhum problema repetido de template global encontrado entre as telas.</p>'
      : `<table><thead><tr><th>Regra</th><th>Região</th><th>Telas afetadas</th><th>Seletor</th></tr></thead><tbody>${tplRows}</tbody></table>`
  }
</body>
</html>`;
  }
}
