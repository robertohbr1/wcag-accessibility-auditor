import {
  AuditIssue,
  AuditReport,
  SessionBaselineDiff,
  SessionBaselineSnapshot,
} from '../types/audit';

const STORAGE_KEY_PREFIX = 'wcag-a11y-session-baseline::';

function resolveDefaultStorage(): Storage | undefined {
  try {
    return typeof globalThis !== 'undefined' && 'localStorage' in globalThis
      ? globalThis.localStorage
      : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Gera uma chave estável por rota (`origin + pathname`) para o baseline da sessão.
 */
export function buildSessionBaselineStorageKey(url: string): string {
  const trimmed = (url || '').trim();
  if (!trimmed) {
    return `${STORAGE_KEY_PREFIX}default`;
  }
  try {
    const parsed = new URL(trimmed);
    const origin = parsed.origin && parsed.origin !== 'null' ? parsed.origin : parsed.protocol;
    return `${STORAGE_KEY_PREFIX}${origin}${parsed.pathname}`;
  } catch {
    const withoutHashOrQuery = trimmed.split('#')[0]?.split('?')[0] || 'default';
    return `${STORAGE_KEY_PREFIX}${withoutHashOrQuery}`;
  }
}

function buildIndexedIssueKeys(issues: AuditIssue[]): Array<{ issue: AuditIssue; key: string }> {
  const occurrenceCounts = new Map<string, number>();
  return issues.map((issue) => {
    const baseKey = `${issue.ruleId}::${issue.selector}`;
    const count = occurrenceCounts.get(baseKey) || 0;
    occurrenceCounts.set(baseKey, count + 1);
    return { issue, key: `${baseKey}::${count}` };
  });
}

/**
 * Constrói um snapshot compacto com as assinaturas estáveis dos achados de um `AuditReport`.
 */
export function buildSessionBaselineSnapshot(report: AuditReport): SessionBaselineSnapshot {
  return {
    url: report.url,
    savedAtIso: report.auditedAtIso || new Date().toISOString(),
    signatures: buildIndexedIssueKeys(report.issues).map((entry) => entry.key),
  };
}

/**
 * Carrega o snapshot de baseline salvo para a rota atual.
 */
export function loadSessionBaseline(
  url: string,
  storage?: Storage,
): SessionBaselineSnapshot | null {
  const targetStorage = storage ?? resolveDefaultStorage();
  if (!targetStorage) {
    return null;
  }
  let raw: string | null = null;
  try {
    raw = targetStorage.getItem(buildSessionBaselineStorageKey(url));
  } catch {
    return null;
  }
  if (!raw) {
    return null;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof parsed !== 'object' || parsed === null) {
    return null;
  }
  const rec = parsed as Record<string, unknown>;
  if (!Array.isArray(rec.signatures) || !rec.signatures.every((s) => typeof s === 'string')) {
    return null;
  }
  return {
    url: typeof rec.url === 'string' ? rec.url : url,
    savedAtIso: typeof rec.savedAtIso === 'string' ? rec.savedAtIso : '',
    signatures: rec.signatures,
  };
}

/**
 * Salva o snapshot de baseline da sessão para a rota informada.
 */
export function saveSessionBaseline(snapshot: SessionBaselineSnapshot, storage?: Storage): void {
  const targetStorage = storage ?? resolveDefaultStorage();
  if (!targetStorage) {
    return;
  }
  try {
    targetStorage.setItem(buildSessionBaselineStorageKey(snapshot.url), JSON.stringify(snapshot));
  } catch {
    // Silencioso quando localStorage está bloqueado ou sem espaço
  }
}

/**
 * Remove o baseline salvo para a rota informada.
 */
export function clearSessionBaseline(url: string, storage?: Storage): void {
  const targetStorage = storage ?? resolveDefaultStorage();
  if (!targetStorage) {
    return;
  }
  try {
    targetStorage.removeItem(buildSessionBaselineStorageKey(url));
  } catch {
    // Ignora falha de acesso ao storage
  }
}

/**
 * Compara o relatório atual contra o baseline da sessão, separando IDs novos, conhecidos e total resolvido.
 */
export function diffReportAgainstSessionBaseline(
  report: AuditReport,
  baseline: SessionBaselineSnapshot | null,
): SessionBaselineDiff {
  if (!baseline) {
    return {
      hasBaseline: false,
      newIssueIds: [],
      knownIssueIds: report.issues.map((i) => i.id),
      resolvedCount: 0,
    };
  }

  const baselineSet = new Set(baseline.signatures);
  const currentKeys = buildIndexedIssueKeys(report.issues);
  const currentSet = new Set(currentKeys.map((k) => k.key));

  const newIssueIds: string[] = [];
  const knownIssueIds: string[] = [];

  for (const { issue, key } of currentKeys) {
    if (baselineSet.has(key)) {
      knownIssueIds.push(issue.id);
    } else {
      newIssueIds.push(issue.id);
    }
  }

  let resolvedCount = 0;
  for (const sig of baseline.signatures) {
    if (!currentSet.has(sig)) {
      resolvedCount += 1;
    }
  }

  return {
    hasBaseline: true,
    baselineSavedAtIso: baseline.savedAtIso,
    newIssueIds,
    knownIssueIds,
    resolvedCount,
  };
}
