import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { normalizeLocale } from '../../src/i18n/report-i18n';
import {
  AuditCategory,
  AuditIssue,
  AuditPerformanceProfile,
  AuditReport,
  ComplianceProfileId,
  SkippedIframeInfo,
  WcagCoverageMatrix,
} from '../../src/types/audit';
import { AccessibilityGrade } from '../../src/analyzers/ci-gate';

export { AccessibilityGrade };

export const VALID_PROFILES = new Set<ComplianceProfileId>([
  'wcag22-aa',
  'wcag22-aaa',
  'emag-3.1',
  'en-301-549',
  'rgaa-4.1',
]);

export const VALID_AUDIT_CATEGORIES = new Set<AuditCategory>([
  'keyboard',
  'contrast',
  'screen-reader',
  'plain-language',
  'usability',
  'security',
]);

export function requireFlagValue(argv: string[], index: number, flag: string): string {
  const next = argv[index + 1];
  if (!next || next.startsWith('--')) {
    throw new Error(`Missing value for flag "${flag}". Expected an explicit argument value.`);
  }
  return next;
}

export function parseNonNegativeIntArg(raw: string, flag: string): number {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    throw new Error(`Invalid integer "${raw}" for ${flag}. Expected a non-negative integer.`);
  }
  return parseInt(trimmed, 10);
}

export function parseFloatArg(raw: string, flag: string, min: number, max: number): number {
  const parsed = Number(raw.trim());
  if (Number.isNaN(parsed) || parsed < min || parsed > max) {
    throw new Error(
      `Invalid number "${raw}" for ${flag}. Expected a number between ${min} and ${max}.`,
    );
  }
  return parsed;
}

export function parseBudgetPairs<K extends string>(
  raw: string,
  flag: string,
  allowedKeys?: Set<K>,
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const part of raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) {
      throw new Error(`Invalid budget pair "${part}" for ${flag}. Expected "key=count".`);
    }
    const key = part.slice(0, eqIdx).trim();
    const val = parseNonNegativeIntArg(part.slice(eqIdx + 1), `${flag}:${key}`);
    if (allowedKeys && !allowedKeys.has(key as K)) {
      throw new Error(`Invalid key "${key}" for ${flag}.`);
    }
    out[key] = val;
  }
  return out;
}

export function parseProfileArg(raw: string): ComplianceProfileId {
  const val = raw.trim() as ComplianceProfileId;
  if (!VALID_PROFILES.has(val)) {
    throw new Error(
      `Invalid profile "${raw}". Expected wcag22-aa, wcag22-aaa, emag-3.1, en-301-549, or rgaa-4.1.`,
    );
  }
  return val;
}

export function parseCategoryListArg(raw: string, flag: string): AuditCategory[] {
  const items = raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  if (items.length === 0) {
    throw new Error(`Missing category list for ${flag}.`);
  }
  const out: AuditCategory[] = [];
  for (const item of items) {
    if (!VALID_AUDIT_CATEGORIES.has(item as AuditCategory)) {
      throw new Error(
        `Invalid category "${item}" for ${flag}. Expected keyboard, contrast, screen-reader, plain-language, or usability.`,
      );
    }
    out.push(item as AuditCategory);
  }
  return out;
}

export function parseCsvList(raw: string): string[] {
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

export function parseHeaderArg(raw: string, target: Record<string, string>): void {
  const colonIdx = raw.indexOf(':');
  if (colonIdx <= 0) {
    throw new Error('Invalid --header value. Expected "Name: Value".');
  }
  const key = raw.slice(0, colonIdx).trim();
  const value = raw.slice(colonIdx + 1).trim();
  if (!key) {
    throw new Error('Invalid --header name.');
  }
  target[key] = value;
}

export function normalizeLocaleArg(raw: string) {
  return normalizeLocale(raw);
}

export async function writeReportOutput(
  targetPath: string,
  content: string | Uint8Array,
): Promise<void> {
  const resolved = resolve(targetPath);
  await mkdir(dirname(resolved), { recursive: true });
  await writeFile(resolved, content);
}

export function buildPseudoSarifReport(
  url: string,
  title: string,
  lang: string,
  issues: AuditIssue[],
  score: AuditReport['summary']['accessibilityScore'],
  contrastIssuesCount = 0,
): AuditReport {
  const errors = issues.filter((i) => i.severity === 'error').length;
  return {
    url,
    pageTitle: title,
    documentLang: lang,
    auditedAtIso: new Date().toISOString(),
    summary: {
      totalIssues: issues.length,
      errorCount: errors,
      warningCount: issues.length - errors,
      keyboardIssuesCount: issues.filter((i) => i.category === 'keyboard').length,
      contrastIssuesCount,
      screenReaderIssuesCount: issues.filter((i) => i.category === 'screen-reader').length,
      totalFocusableElements: 0,
      totalContrastChecks: 0,
      passedContrastChecks: 0,
      totalScreenReaderItems: 0,
      meetsMinimumWcagAPlusContrast: errors === 0,
      accessibilityScore: score,
    },
    issues,
    keyboardStops: [],
    contrastMeasurements: [],
    screenReaderItems: [],
  };
}

export function formatSkippedIframesCliSummary(
  skippedIframes?: SkippedIframeInfo[],
): string | null {
  if (!skippedIframes || skippedIframes.length === 0) {
    return null;
  }
  const preview = skippedIframes
    .slice(0, 3)
    .map((item) => `${item.selector} (${item.reason})`)
    .join(', ');
  const suffix = skippedIframes.length > 3 ? `, +${skippedIframes.length - 3}` : '';
  return `Iframes não auditados (${skippedIframes.length}): ${preview}${suffix}`;
}

export function formatCoverageMatrixCliSummary(matrix?: WcagCoverageMatrix): string | null {
  if (!matrix) {
    return null;
  }
  const { summary } = matrix;
  return `Cobertura WCAG (${summary.totalCriteria} critérios): automatizados=${summary.automatedCount}, parciais=${summary.partialCount}, manuais=${summary.manualOnlyCount}, pendentes=${summary.manualPendingCount}`;
}

export function formatTimingsCliLines(profile?: AuditPerformanceProfile): string[] {
  if (!profile) {
    return [];
  }
  const lines = [
    `Tempos de execução (total=${profile.totalDurationMs.toFixed(2)}ms | analisadores=${profile.analyzers.length} | pulados=${profile.skippedCount}):`,
  ];
  const sorted = [...profile.analyzers].sort((a, b) => b.durationMs - a.durationMs);
  for (const item of sorted) {
    const status = item.skipped
      ? `pulado:${item.skipReason || 'skip'}`
      : `${item.issueCount} achado(s)`;
    lines.push(`  - ${item.analyzerId}: ${item.durationMs.toFixed(2)}ms (${status})`);
  }
  return lines;
}
