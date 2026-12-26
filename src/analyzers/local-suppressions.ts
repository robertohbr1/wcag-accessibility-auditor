import { AuditIssue, GovernedSuppressionEntry, LocalSuppressionEntry } from '../types/audit';
import { computeResilientIssueFingerprint } from './issue-fingerprint';

const STORAGE_KEY_PREFIX = 'wcag-a11y-local-suppressions::';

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
 * Gera uma chave de armazenamento estável por rota (`origin + pathname`) para supressões locais.
 */
export function buildLocalSuppressionsStorageKey(url: string): string {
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

/**
 * Carrega as supressões locais persistidas para a rota atual.
 */
export function loadLocalSuppressions(url: string, storage?: Storage): LocalSuppressionEntry[] {
  const targetStorage = storage ?? resolveDefaultStorage();
  if (!targetStorage) {
    return [];
  }
  let raw: string | null = null;
  try {
    raw = targetStorage.getItem(buildLocalSuppressionsStorageKey(url));
  } catch {
    return [];
  }
  if (!raw) {
    return [];
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) {
    return [];
  }

  const entries: LocalSuppressionEntry[] = [];
  for (const item of parsed) {
    if (typeof item !== 'object' || item === null) {
      continue;
    }
    const rec = item as Record<string, unknown>;
    if (
      typeof rec.id !== 'string' ||
      typeof rec.ruleId !== 'string' ||
      !rec.ruleId.trim() ||
      typeof rec.reason !== 'string' ||
      !rec.reason.trim()
    ) {
      continue;
    }
    entries.push({
      id: rec.id,
      ruleId: rec.ruleId.trim(),
      reason: rec.reason.trim(),
      createdAtIso:
        typeof rec.createdAtIso === 'string' ? rec.createdAtIso : new Date().toISOString(),
      pageUrl: typeof rec.pageUrl === 'string' ? rec.pageUrl : url,
      ...(typeof rec.selector === 'string' && rec.selector.trim()
        ? { selector: rec.selector.trim() }
        : {}),
      ...(typeof rec.owner === 'string' && rec.owner.trim() ? { owner: rec.owner.trim() } : {}),
      ...(typeof rec.expiresAt === 'string' && rec.expiresAt.trim()
        ? { expiresAt: rec.expiresAt.trim() }
        : {}),
      ...(typeof rec.fingerprint === 'string' && rec.fingerprint.trim()
        ? { fingerprint: rec.fingerprint.trim() }
        : {}),
    });
  }
  return entries;
}

/**
 * Persiste as supressões locais no armazenamento local para a rota informada.
 */
export function saveLocalSuppressions(
  url: string,
  entries: LocalSuppressionEntry[],
  storage?: Storage,
): void {
  const targetStorage = storage ?? resolveDefaultStorage();
  if (!targetStorage) {
    return;
  }
  try {
    targetStorage.setItem(buildLocalSuppressionsStorageKey(url), JSON.stringify(entries));
  } catch {
    // Silencioso quando o navegador bloqueia ou esgota localStorage
  }
}

export interface AddLocalSuppressionInput {
  ruleId: string;
  selector: string;
  reason: string;
  owner?: string;
  expiresAt?: string;
  fingerprint?: string;
  pageUrl: string;
}

/**
 * Adiciona (ou substitui para o mesmo `ruleId` + `selector`) uma supressão local.
 */
export function addLocalSuppression(
  entries: LocalSuppressionEntry[],
  input: AddLocalSuppressionInput,
): LocalSuppressionEntry[] {
  const ruleId = input.ruleId.trim();
  const selector = input.selector.trim();
  const reason = input.reason.trim();
  if (!ruleId || !reason) {
    return entries;
  }

  const normalizedOwner = input.owner?.trim();
  const normalizedExpiresAt = input.expiresAt?.trim();
  const normalizedFingerprint = input.fingerprint?.trim();
  const filtered = entries.filter(
    (entry) => !(entry.ruleId === ruleId && (entry.selector || '') === selector),
  );
  const nextEntry: LocalSuppressionEntry = {
    id: `sup-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    ruleId,
    ...(selector ? { selector } : {}),
    reason,
    ...(normalizedOwner ? { owner: normalizedOwner } : {}),
    ...(normalizedExpiresAt ? { expiresAt: normalizedExpiresAt } : {}),
    ...(normalizedFingerprint ? { fingerprint: normalizedFingerprint } : {}),
    createdAtIso: new Date().toISOString(),
    pageUrl: input.pageUrl,
  };
  return [...filtered, nextEntry];
}

/**
 * Remove uma supressão local pelo `id`.
 */
export function removeLocalSuppression(
  entries: LocalSuppressionEntry[],
  id: string,
): LocalSuppressionEntry[] {
  return entries.filter((entry) => entry.id !== id);
}

/**
 * Retorna a primeira supressão local ativa (não expirada) que corresponde ao `AuditIssue`,
 * usando match por `selector` exato e fallback resiliente por `fingerprint` (SPAs).
 */
export function findMatchingLocalSuppression(
  issue: Pick<AuditIssue, 'ruleId' | 'selector'> &
    Partial<Pick<AuditIssue, 'snippet' | 'elementRef' | 'fingerprint'>>,
  entries: LocalSuppressionEntry[],
  nowMs: number = Date.now(),
): LocalSuppressionEntry | undefined {
  let issueFingerprint: string | undefined;
  let fingerprintFallbackMatch: LocalSuppressionEntry | undefined;

  for (const sup of entries) {
    if (sup.ruleId !== issue.ruleId) {
      continue;
    }
    if (sup.expiresAt) {
      const expMs = Date.parse(sup.expiresAt);
      if (!Number.isNaN(expMs) && expMs < nowMs) {
        continue;
      }
    }
    if (!sup.selector || issue.selector === sup.selector) {
      return sup;
    }
    if (!fingerprintFallbackMatch && sup.fingerprint) {
      if (issueFingerprint === undefined) {
        issueFingerprint =
          issue.fingerprint ||
          computeResilientIssueFingerprint({
            ruleId: issue.ruleId,
            selector: issue.selector,
            snippet: issue.snippet || '',
            elementRef: issue.elementRef,
          });
      }
      if (sup.fingerprint === issueFingerprint) {
        fingerprintFallbackMatch = sup;
      }
    }
  }
  return fingerprintFallbackMatch;
}

/**
 * Gera um trecho JSON compatível com `.a11yrc.json` contendo as supressões governadas ativas.
 */
export function formatSuppressionsForA11yRc(entries: LocalSuppressionEntry[]): string {
  const suppressions: GovernedSuppressionEntry[] = entries.map((entry) => ({
    ruleId: entry.ruleId,
    ...(entry.selector ? { selector: entry.selector } : {}),
    reason: entry.reason,
    ...(entry.owner ? { owner: entry.owner } : {}),
    ...(entry.expiresAt ? { expiresAt: entry.expiresAt } : {}),
  }));
  return JSON.stringify({ suppressions }, null, 2);
}
