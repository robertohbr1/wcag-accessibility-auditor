import {
  AuditIssue,
  AuditReport,
  TemplateDeduplicationReport,
  TemplateIssueCluster,
  TemplateShellRegion,
} from '../types/audit';

function inferShellRegion(selector: string): TemplateShellRegion {
  const s = selector.toLowerCase();
  if (/(?:^|>|\s)(?:header|#header|\.site-header|\.cabecalho|\.topo)\b/.test(s)) {
    return 'header';
  }
  if (/(?:^|>|\s)(?:nav|#nav|\.navbar|\.menu-principal|\[role="navigation"\])/.test(s)) {
    return 'nav';
  }
  if (/(?:^|>|\s)(?:footer|#footer|\.site-footer|\.rodape)\b/.test(s)) {
    return 'footer';
  }
  if (/(?:^|>|\s)(?:aside|#sidebar|\.sidebar)\b/.test(s)) {
    return 'aside';
  }
  if (/(?:^|>|\s)(?:main|#main|#conteudo)\b/.test(s)) {
    return 'main';
  }
  return 'unknown';
}

function normalizeTemplateSelector(selector: string): string {
  return selector
    .replace(/:nth-(?:child|of-type)\(\d+\)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Agrupa e deduplica ocorrências repetidas de template/shell (`header`, `nav`, `footer`, ou seletor idêntico
 * repetido em >= 2 páginas) separando o que é problema de template global do que é específico de cada página.
 */
export function deduplicateMultipageIssues(
  pages: Array<{ url: string; report: AuditReport }>,
): TemplateDeduplicationReport {
  let totalRawIssues = 0;
  const clusterMap = new Map<
    string,
    {
      issue: AuditIssue;
      region: TemplateShellRegion;
      normalizedSelector: string;
      urls: Set<string>;
      rawOccurrences: number;
    }
  >();

  for (const page of pages) {
    for (const issue of page.report.issues) {
      totalRawIssues += 1;
      const region = inferShellRegion(issue.selector);
      const normalizedSelector = normalizeTemplateSelector(issue.selector);
      const key = `${issue.ruleId}::${region}::${normalizedSelector}`;
      let entry = clusterMap.get(key);
      if (!entry) {
        entry = {
          issue,
          region,
          normalizedSelector,
          urls: new Set<string>(),
          rawOccurrences: 0,
        };
        clusterMap.set(key, entry);
      }
      entry.urls.add(page.url);
      entry.rawOccurrences += 1;
    }
  }

  const templateFindings: TemplateIssueCluster[] = [];
  const pageSpecificFindings: TemplateDeduplicationReport['pageSpecificFindings'] = [];
  let deduplicatedTemplateOccurrences = 0;

  for (const [key, entry] of clusterMap.entries()) {
    const affectedUrls = Array.from(entry.urls);
    const isShellRegion =
      entry.region === 'header' || entry.region === 'nav' || entry.region === 'footer';
    const isSharedTemplate = affectedUrls.length >= 2 && (isShellRegion || entry.region !== 'main');

    if (isSharedTemplate) {
      deduplicatedTemplateOccurrences += entry.rawOccurrences;
      templateFindings.push({
        key,
        ruleId: entry.issue.ruleId,
        title: entry.issue.title,
        severity: entry.issue.severity,
        wcagCriterion: entry.issue.wcagCriterion,
        region: entry.region,
        normalizedSelector: entry.normalizedSelector,
        affectedPagesCount: affectedUrls.length,
        affectedUrls,
        impactStatement: `1 correção no template (${entry.region}) resolve ${affectedUrls.length} página(s)`,
      });
    } else {
      for (const url of affectedUrls) {
        pageSpecificFindings.push({
          url,
          ruleId: entry.issue.ruleId,
          selector: entry.issue.selector,
          title: entry.issue.title,
          severity: entry.issue.severity,
        });
      }
    }
  }

  templateFindings.sort((a, b) => b.affectedPagesCount - a.affectedPagesCount);
  const uniqueTotalAfterDedup = templateFindings.length + pageSpecificFindings.length;
  const deduplicationSavingsPercent =
    totalRawIssues > 0
      ? Math.max(0, Math.round(((totalRawIssues - uniqueTotalAfterDedup) / totalRawIssues) * 100))
      : 0;

  return {
    totalRawIssues,
    uniqueTemplateClustersCount: templateFindings.length,
    deduplicatedTemplateOccurrences,
    pageSpecificIssuesCount: pageSpecificFindings.length,
    deduplicationSavingsPercent,
    templateFindings,
    pageSpecificFindings,
  };
}
