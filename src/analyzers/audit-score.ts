import {
  AccessibilityScoreSummary,
  AuditIssue,
  AuditReport,
  AuditTrendPoint,
  AuditTrendSummary,
} from '../types/audit';

/**
 * Calcula a pontuação de acessibilidade (0 a 100) e o conceito (`A` a `F`) com base nas
 * ocorrências detectadas (10 pontos por erro, 2 pontos por aviso).
 */
export function calculateAccessibilityScore(issues: AuditIssue[]): AccessibilityScoreSummary {
  let errorCount = 0;
  let warningCount = 0;

  for (const issue of issues) {
    if (issue.severity === 'error') {
      errorCount += 1;
    } else {
      warningCount += 1;
    }
  }

  const errorPenalty = errorCount * 10;
  const warningPenalty = warningCount * 2;
  const score = Math.max(0, Math.min(100, 100 - errorPenalty - warningPenalty));

  let grade: AccessibilityScoreSummary['grade'];
  if (score >= 90 && errorCount === 0) {
    grade = 'A';
  } else if (score >= 75) {
    grade = 'B';
  } else if (score >= 60) {
    grade = 'C';
  } else if (score >= 40) {
    grade = 'D';
  } else {
    grade = 'F';
  }

  return {
    score,
    grade,
    errorPenalty,
    warningPenalty,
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
