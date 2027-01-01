import {
  AccessibilityScoreSummary,
  AuditIssue,
  AuditReport,
  AuditSummary,
  AuditTrendPoint,
  AuditTrendSummary,
  SecurityScoreSummary,
  UsabilityScoreSummary,
} from '../types/audit';

function scoreToGrade(score: number, errorCount: number): AccessibilityScoreSummary['grade'] {
  if (score >= 90 && errorCount === 0) {
    return 'A';
  }
  if (score >= 75) {
    return 'B';
  }
  if (score >= 60) {
    return 'C';
  }
  if (score >= 40) {
    return 'D';
  }
  return 'F';
}

/**
 * Calcula a pontuação de acessibilidade WCAG (0 a 100) e o conceito (`A` a `F`) com base nas
 * ocorrências técnicas de acessibilidade (10 pontos por erro, 2 pontos por aviso).
 * Ocorrências das categorias `usability` e `security` são contabilizadas em pontuações separadas
 * para não distorcer a nota de conformidade WCAG.
 */
export function calculateAccessibilityScore(issues: AuditIssue[]): AccessibilityScoreSummary {
  let errorCount = 0;
  let warningCount = 0;

  for (const issue of issues) {
    if (issue.category === 'usability' || issue.category === 'security') {
      continue;
    }
    if (issue.severity === 'error') {
      errorCount += 1;
    } else {
      warningCount += 1;
    }
  }

  const errorPenalty = errorCount * 10;
  const warningPenalty = warningCount * 2;
  const score = Math.max(0, Math.min(100, 100 - errorPenalty - warningPenalty));
  const grade = scoreToGrade(score, errorCount);

  return {
    score,
    grade,
    errorPenalty,
    warningPenalty,
  };
}

/**
 * Calcula a pontuação separada de usabilidade / heurísticas (0 a 100, conceito `A` a `F`)
 * considerando apenas achados da categoria `usability`, com retorno decrescente e teto por regra
 * para que repetições de um mesmo aviso não zerem a nota (erro: 10 pts + 4 pts/extra, teto 25;
 * aviso: 4 pts + 2 pts/extra, teto 14).
 */
export function calculateUsabilityScore(issues: AuditIssue[]): UsabilityScoreSummary {
  let errorCount = 0;
  let warningCount = 0;
  const countsByRule = new Map<string, { errors: number; warnings: number }>();

  for (const issue of issues) {
    if (issue.category !== 'usability') {
      continue;
    }
    const entry = countsByRule.get(issue.ruleId) ?? { errors: 0, warnings: 0 };
    if (issue.severity === 'error') {
      errorCount += 1;
      entry.errors += 1;
    } else {
      warningCount += 1;
      entry.warnings += 1;
    }
    countsByRule.set(issue.ruleId, entry);
  }

  let penalty = 0;
  for (const counts of countsByRule.values()) {
    if (counts.errors > 0) {
      penalty += Math.min(25, 10 + (counts.errors - 1) * 4);
    }
    if (counts.warnings > 0) {
      penalty += Math.min(14, 4 + (counts.warnings - 1) * 2);
    }
  }
  penalty = Math.round(penalty);
  const score = Math.max(0, Math.min(100, 100 - penalty));
  const grade = scoreToGrade(score, errorCount);

  return {
    score,
    grade,
    issueCount: errorCount + warningCount,
    errorCount,
    warningCount,
    penalty,
  };
}

/**
 * Calcula a pontuação separada de segurança frontend (0 a 100, conceito `A` a `F`)
 * considerando apenas achados da categoria `security`, com retorno decrescente e teto por regra
 * (erro: 14 pts + 5 pts/extra, teto 30; aviso: 5 pts + 2 pts/extra, teto 15).
 */
export function calculateSecurityScore(issues: AuditIssue[]): SecurityScoreSummary {
  let errorCount = 0;
  let warningCount = 0;
  const countsByRule = new Map<string, { errors: number; warnings: number }>();

  for (const issue of issues) {
    if (issue.category !== 'security') {
      continue;
    }
    const entry = countsByRule.get(issue.ruleId) ?? { errors: 0, warnings: 0 };
    if (issue.severity === 'error') {
      errorCount += 1;
      entry.errors += 1;
    } else {
      warningCount += 1;
      entry.warnings += 1;
    }
    countsByRule.set(issue.ruleId, entry);
  }

  let penalty = 0;
  for (const counts of countsByRule.values()) {
    if (counts.errors > 0) {
      penalty += Math.min(30, 14 + (counts.errors - 1) * 5);
    }
    if (counts.warnings > 0) {
      penalty += Math.min(15, 5 + (counts.warnings - 1) * 2);
    }
  }
  penalty = Math.round(penalty);
  const score = Math.max(0, Math.min(100, 100 - penalty));
  const grade = scoreToGrade(score, errorCount);

  return {
    score,
    grade,
    issueCount: errorCount + warningCount,
    errorCount,
    warningCount,
    penalty,
  };
}

/**
 * Consolida a série histórica de relatórios em ordem cronológica para acompanhamento de tendência.
 */
export function computeAuditTrend(reports: AuditReport[]): AuditTrendSummary {
  const sorted = [...reports].sort((a, b) => a.auditedAtIso.localeCompare(b.auditedAtIso));

  const points: AuditTrendPoint[] = sorted.map((report) => {
    const computedScore =
      report.summary.accessibilityScore ?? calculateAccessibilityScore(report.issues);
    return {
      auditedAtIso: report.auditedAtIso,
      url: report.url,
      score: computedScore.score,
      grade: computedScore.grade,
      errorCount: report.summary.errorCount,
      warningCount: report.summary.warningCount,
    };
  });

  if (points.length < 2) {
    return {
      points,
      scoreDelta: 0,
      errorDelta: 0,
      warningDelta: 0,
      direction: 'stable',
    };
  }

  const first = points[0];
  const last = points[points.length - 1];
  const scoreDelta = last.score - first.score;
  const errorDelta = last.errorCount - first.errorCount;
  const warningDelta = last.warningCount - first.warningCount;

  let direction: AuditTrendSummary['direction'] = 'stable';
  if (scoreDelta > 0 || (scoreDelta === 0 && errorDelta < 0)) {
    direction = 'improving';
  } else if (scoreDelta < 0 || (scoreDelta === 0 && errorDelta > 0)) {
    direction = 'regressing';
  }

  return {
    points,
    scoreDelta,
    errorDelta,
    warningDelta,
    direction,
  };
}

/**
 * Consolida contagens por severidade/categoria e notas WCAG, UX e Segurança em um `AuditSummary`.
 */
export function buildAuditSummary(
  issues: AuditIssue[],
  totalFocusableElements: number,
  contrastPassed: number,
  contrastTotal: number,
  totalScreenReaderItems: number,
  totalPlainLanguageFindings: number = 0,
): AuditSummary {
  let errorCount = 0;
  let warningCount = 0;
  let keyboardIssuesCount = 0;
  let contrastIssuesCount = 0;
  let screenReaderIssuesCount = 0;
  let plainLanguageIssuesCount = 0;
  let usabilityIssuesCount = 0;
  let securityIssuesCount = 0;

  for (const issue of issues) {
    if (issue.category === 'usability') {
      usabilityIssuesCount += 1;
      continue;
    }
    if (issue.category === 'security') {
      securityIssuesCount += 1;
      continue;
    }
    if (issue.severity === 'error') {
      errorCount += 1;
    } else {
      warningCount += 1;
    }
    if (issue.category === 'keyboard') {
      keyboardIssuesCount += 1;
    } else if (issue.category === 'contrast') {
      contrastIssuesCount += 1;
    } else if (issue.category === 'screen-reader') {
      screenReaderIssuesCount += 1;
    } else {
      plainLanguageIssuesCount += 1;
    }
  }

  return {
    totalIssues: issues.length,
    errorCount,
    warningCount,
    keyboardIssuesCount,
    contrastIssuesCount,
    screenReaderIssuesCount,
    plainLanguageIssuesCount,
    usabilityIssuesCount,
    securityIssuesCount,
    totalFocusableElements,
    totalContrastChecks: contrastTotal,
    passedContrastChecks: contrastPassed,
    totalScreenReaderItems,
    totalPlainLanguageFindings,
    meetsMinimumWcagAPlusContrast: errorCount === 0,
    accessibilityScore: calculateAccessibilityScore(issues),
    usabilityScore: calculateUsabilityScore(issues),
    securityScore: calculateSecurityScore(issues),
  };
}
