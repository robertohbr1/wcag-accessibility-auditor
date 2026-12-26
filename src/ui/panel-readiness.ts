import { AuditReport } from '../types/audit';

export type PageReadinessStatus = 'ready' | 'caution' | 'blocked';

export interface PageReadinessVerdict {
  status: PageReadinessStatus;
  badgeText: string;
  label: string;
  reason: string;
  remainingErrors: number;
  remainingWarnings: number;
  pendingManualCount: number;
  failedManualCount: number;
}

/**
 * Calcula o veredito objetivo ("Semáforo de Publicação") em linguagem simples,
 * já descontando ocorrências validadas como corrigidas ao vivo na sessão.
 */
export function evaluatePageReadiness(
  report: AuditReport,
  passedLiveFixIds?: ReadonlySet<string>,
): PageReadinessVerdict {
  const remainingIssues = passedLiveFixIds?.size
    ? report.issues.filter((i) => !passedLiveFixIds.has(i.id))
    : report.issues;

  const remainingErrors = remainingIssues.filter((i) => i.severity === 'error').length;
  const remainingWarnings = remainingIssues.filter((i) => i.severity === 'warning').length;
  const manualItems = report.manualChecklist ?? [];
  const pendingManualCount = manualItems.filter((m) => m.status === 'pending').length;
  const failedManualCount = manualItems.filter((m) => m.status === 'fail').length;

  if (remainingErrors > 0 || failedManualCount > 0) {
    const parts: string[] = [];
    if (remainingErrors > 0) {
      parts.push(`${remainingErrors} erro(s) automático(s)`);
    }
    if (failedManualCount > 0) {
      parts.push(`${failedManualCount} falha(s) manual(is)`);
    }
    return {
      status: 'blocked',
      badgeText: '🔴 Bloqueada',
      label: 'Bloqueada para publicação',
      reason: `Corrija ${parts.join(' e ')} antes de publicar.`,
      remainingErrors,
      remainingWarnings,
      pendingManualCount,
      failedManualCount,
    };
  }

  if (remainingWarnings > 0 || pendingManualCount > 0) {
    const parts: string[] = [];
    if (remainingWarnings > 0) {
      parts.push(`${remainingWarnings} aviso(s)`);
    }
    if (pendingManualCount > 0) {
      parts.push(`${pendingManualCount} verificação(ões) manual(is) pendente(s)`);
    }
    return {
      status: 'caution',
      badgeText: '🟡 Com ressalvas',
      label: 'Publicável com ressalvas',
      reason: `Sem erros críticos, mas restam ${parts.join(' e ')}.`,
      remainingErrors,
      remainingWarnings,
      pendingManualCount,
      failedManualCount,
    };
  }

  return {
    status: 'ready',
    badgeText: '🟢 Pronta',
    label: 'Pronta para publicação',
    reason: 'Nenhum erro, aviso ou falha manual restante.',
    remainingErrors: 0,
    remainingWarnings: 0,
    pendingManualCount: 0,
    failedManualCount: 0,
  };
}
