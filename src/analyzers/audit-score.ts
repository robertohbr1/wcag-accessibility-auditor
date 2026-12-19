import {
  AccessibilityScoreSummary,
  AuditIssue,
  AuditReport,
  AuditTrendPoint,
  AuditTrendSummary,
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
 * Ocorrências da categoria `usability` são contabilizadas em `calculateUsabilityScore`
 * para não distorcer a nota de conformidade WCAG.
 */
export function calculateAccessibilityScore(issues: AuditIssue[]): AccessibilityScoreSummary {
  let errorCount = 0;
  let warningCount = 0;

  for (const issue of issues) {
    if (issue.category === 'usability') {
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
 * considerando apenas achados da categoria `usability` (10 pts erro, 4 pts aviso).
 */
export function calculateUsabilityScore(issues: AuditIssue[]): UsabilityScoreSummary {
  let errorCount = 0;
  let warningCount = 0;

  for (const issue of issues) {
    if (issue.category !== 'usability') {
      continue;
    }
    if (issue.severity === 'error') {
      errorCount += 1;
    } else {
      warningCount += 1;
    }
  }

  const penalty = errorCount * 10 + warningCount * 4;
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
