import {
  AccessibilityScoreSummary,
  PortfolioConfigFile,
  PortfolioSiteResult,
  PortfolioSummaryReport,
  PortfolioUnitRanking,
} from '../types/audit';

function averageGrade(avgScore: number, totalErrors: number): AccessibilityScoreSummary['grade'] {
  if (avgScore >= 90 && totalErrors === 0) return 'A';
  if (avgScore >= 75) return 'B';
  if (avgScore >= 60) return 'C';
  if (avgScore >= 40) return 'D';
  return 'F';
}

/**
 * Valida e converte o arquivo JSON de configuração de portfólio (`portfolio.json`).
 */
export function parsePortfolioConfigJson(rawJson: string): PortfolioConfigFile {
  const parsed = JSON.parse(rawJson) as unknown;
  if (typeof parsed !== 'object' || parsed === null) {
    throw new Error('Portfolio config inválido: esperado objeto JSON.');
  }
  const rec = parsed as Record<string, unknown>;
  if (typeof rec.title !== 'string' || !rec.title.trim()) {
    throw new Error('Portfolio config inválido: campo "title" obrigatório.');
  }
  if (!Array.isArray(rec.sites) || rec.sites.length === 0) {
    throw new Error('Portfolio config inválido: campo "sites" deve conter ao menos um item.');
  }
  const sites = rec.sites.map((item, idx) => {
    if (typeof item !== 'object' || item === null) {
      throw new Error(`Site #${idx + 1} inválido no portfólio.`);
    }
    const s = item as Record<string, unknown>;
    if (typeof s.id !== 'string' || typeof s.name !== 'string' || typeof s.unit !== 'string') {
      throw new Error(`Site #${idx + 1} deve possuir "id", "name" e "unit".`);
    }
    if (!s.url && !s.reportPath) {
      throw new Error(`Site "${s.id}" deve informar "url" ou "reportPath".`);
    }
    return {
      id: s.id.trim(),
      name: s.name.trim(),
      unit: s.unit.trim(),
      ...(typeof s.url === 'string' ? { url: s.url.trim() } : {}),
      ...(typeof s.reportPath === 'string' ? { reportPath: s.reportPath.trim() } : {}),
      ...(typeof s.owner === 'string' ? { owner: s.owner.trim() } : {}),
    };
  });
  return { title: rec.title.trim(), sites };
}

/**
 * Agrega os resultados de múltiplos sites/sistemas em ranking consolidado por unidade/secretaria.
 */
export function aggregatePortfolioResults(
  title: string,
  sites: PortfolioSiteResult[],
): PortfolioSummaryReport {
  const unitMap = new Map<string, PortfolioSiteResult[]>();
  for (const site of sites) {
    const list = unitMap.get(site.unit) ?? [];
    list.push(site);
    unitMap.set(site.unit, list);
  }

  const unitRankings: PortfolioUnitRanking[] = [];
  for (const [unit, unitSites] of unitMap.entries()) {
    const count = unitSites.length;
    const avgScore = Math.round(unitSites.reduce((acc, s) => acc + s.score, 0) / count);
    const avgUx = Math.round(
      unitSites.reduce((acc, s) => acc + (s.usabilityScore ?? 100), 0) / count,
    );
    const totalErrors = unitSites.reduce((acc, s) => acc + s.errorCount, 0);
    const totalWarnings = unitSites.reduce((acc, s) => acc + s.warningCount, 0);
    const totalUsabilityIssues = unitSites.reduce((acc, s) => acc + s.usabilityIssuesCount, 0);
    unitRankings.push({
      unit,
      sitesCount: count,
      averageScore: avgScore,
      averageUsabilityScore: avgUx,
      totalErrors,
      totalWarnings,
      totalUsabilityIssues,
      grade: averageGrade(avgScore, totalErrors),
    });
  }

  unitRankings.sort((a, b) => b.averageScore - a.averageScore || a.totalErrors - b.totalErrors);
  const sortedSites = [...sites].sort((a, b) => b.score - a.score || a.errorCount - b.errorCount);

  const totalSites = sites.length;
  const averageScore =
    totalSites > 0 ? Math.round(sites.reduce((acc, s) => acc + s.score, 0) / totalSites) : 0;
  const averageUsabilityScore =
    totalSites > 0
      ? Math.round(sites.reduce((acc, s) => acc + (s.usabilityScore ?? 100), 0) / totalSites)
      : 0;
  const totalErrors = sites.reduce((acc, s) => acc + s.errorCount, 0);
  const totalWarnings = sites.reduce((acc, s) => acc + s.warningCount, 0);
  const totalUsabilityIssues = sites.reduce((acc, s) => acc + s.usabilityIssuesCount, 0);

  return {
    title,
    generatedAtIso: new Date().toISOString(),
    totalSites,
    averageScore,
    averageUsabilityScore,
    totalErrors,
    totalWarnings,
    totalUsabilityIssues,
    sites: sortedSites,
    unitRankings,
  };
}
