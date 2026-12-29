import type { AuditIssue, AuditReport } from '../types/audit';
import { computeSimulatorStateDiff } from './panel-simulator-diff';

export type QuickMatrixModeId =
  'mobile-320' | 'text-200' | 'spacing-1412' | 'forced-colors' | 'dark-mode';

export interface QuickMatrixModeResult {
  modeId: QuickMatrixModeId;
  label: string;
  newIssuesCount: number;
  newIssues: AuditIssue[];
}

export interface QuickMatrixReport {
  ranAtIso: string;
  totalNewIssues: number;
  modes: QuickMatrixModeResult[];
}

const MATRIX_MODES: ReadonlyArray<{ id: QuickMatrixModeId; label: string }> = [
  { id: 'mobile-320', label: 'Refluxo 320px' },
  { id: 'text-200', label: 'Texto 200%' },
  { id: 'spacing-1412', label: 'Espaçamento 1.4.12' },
  { id: 'forced-colors', label: 'Alto Contraste' },
  { id: 'dark-mode', label: 'Dark Mode do Site' },
];

/**
 * Executa a matriz rápida de 5 simuladores em sequência (320px, Texto 200%, 1.4.12, Alto Contraste e Dark Mode),
 * isolando apenas as falhas novas introduzidas por cada modo via `computeSimulatorStateDiff`.
 */
export async function runQuickPreferenceMatrix(
  baseReport: AuditReport,
  runModeAudit: (modeId: QuickMatrixModeId) => Promise<AuditReport>,
  cleanup?: () => void,
): Promise<QuickMatrixReport> {
  const modes: QuickMatrixModeResult[] = [];
  try {
    for (const mode of MATRIX_MODES) {
      const simReport = await runModeAudit(mode.id);
      const diff = computeSimulatorStateDiff(baseReport, simReport, mode.label);
      modes.push({
        modeId: mode.id,
        label: mode.label,
        newIssuesCount: diff.newIssues.length,
        newIssues: diff.newIssues,
      });
    }
  } finally {
    cleanup?.();
  }

  const totalNewIssues = modes.reduce((sum, m) => sum + m.newIssuesCount, 0);
  return {
    ranAtIso: new Date().toISOString(),
    totalNewIssues,
    modes,
  };
}
