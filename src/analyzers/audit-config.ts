import { normalizeLocale } from '../i18n/report-i18n';
import {
  AuditCategory,
  ComplianceProfileId,
  GovernedSuppressionEntry,
  ReportLocale,
  WcagLevel,
  WebVitalsBudgets,
} from '../types/audit';
import { AccessibilityGrade } from './ci-gate';

export interface AuditConfigFile {
  maxErrors?: number;
  maxWarnings?: number;
  minScore?: number;
  minGrade?: AccessibilityGrade;
  minUsabilityScore?: number;
  maxUsabilityIssues?: number;
  minSecurityScore?: number;
  maxSecurityIssues?: number;
  maxTabStops?: number;
  includeUsability?: boolean;
  includeSecurity?: boolean;
  webVitalsBudgets?: WebVitalsBudgets;
  maxByCategory?: Partial<Record<AuditCategory, number>>;
  maxByRule?: Record<string, number>;
  maxByLevel?: Partial<Record<WcagLevel, number>>;
  ignoredRuleIds?: string[];
  excludedSelectors?: string[];
  suppressions?: GovernedSuppressionEntry[];
  onlyCertain?: boolean;
  failOnNew?: boolean;
  failOnlyOnNewIssues?: boolean;
  includeAAA?: boolean;
  locale?: ReportLocale;
  profile?: ComplianceProfileId;
  url?: string;
}

const VALID_CATEGORIES = new Set<AuditCategory>([
  'keyboard',
  'contrast',
  'screen-reader',
  'plain-language',
  'usability',
  'security',
]);
const VALID_LEVELS = new Set<WcagLevel>(['A', 'AA', 'AAA']);
const VALID_PROFILES = new Set<ComplianceProfileId>([
  'wcag22-aa',
  'wcag22-aaa',
  'emag-3.1',
  'en-301-549',
  'rgaa-4.1',
]);

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseOptionalNonNegativeInt(
  record: Record<string, unknown>,
  field: 'maxErrors' | 'maxWarnings' | 'maxUsabilityIssues' | 'maxSecurityIssues' | 'maxTabStops',
): number | undefined {
  const val = record[field];
  if (val === undefined) {
    return undefined;
  }
  if (typeof val !== 'number' || !Number.isInteger(val) || val < 0) {
    throw new Error(
      `Invalid config field "${field}" (${String(val)}). Expected a non-negative integer.`,
    );
  }
  return val;
}

function parseOptionalBoolean(
  record: Record<string, unknown>,
  field:
    | 'failOnNew'
    | 'failOnlyOnNewIssues'
    | 'includeAAA'
    | 'onlyCertain'
    | 'includeUsability'
    | 'includeSecurity',
): boolean | undefined {
  const val = record[field];
  if (val === undefined) {
    return undefined;
  }
  if (typeof val !== 'boolean') {
    throw new Error(`Invalid config field "${field}" (${String(val)}). Expected a boolean.`);
  }
  return val;
}

function parseOptionalStringArray(
  record: Record<string, unknown>,
  field: 'ignoredRuleIds' | 'excludedSelectors',
): string[] | undefined {
  const val = record[field];
  if (val === undefined) {
    return undefined;
  }
  if (!Array.isArray(val) || !val.every((item) => typeof item === 'string' && item.trim() !== '')) {
    throw new Error(`Invalid config field "${field}". Expected an array of non-empty strings.`);
  }
  return val.map((item) => item.trim());
}

function parseOptionalIntBudgetMap<K extends string>(
  record: Record<string, unknown>,
  field: 'maxByCategory' | 'maxByRule' | 'maxByLevel',
  allowedKeys?: Set<K>,
): Record<string, number> | undefined {
  const val = record[field];
  if (val === undefined) {
    return undefined;
  }
  if (!isPlainRecord(val)) {
    throw new Error(`Invalid config field "${field}". Expected an object mapping keys to limits.`);
  }
  const result: Record<string, number> = {};
  for (const [key, limit] of Object.entries(val)) {
    if (allowedKeys && !allowedKeys.has(key as K)) {
      throw new Error(`Invalid key "${key}" in config field "${field}".`);
    }
    if (typeof limit !== 'number' || !Number.isInteger(limit) || limit < 0) {
      throw new Error(
        `Invalid limit "${String(limit)}" for "${field}.${key}". Expected a non-negative integer.`,
      );
    }
    result[key] = limit;
  }
  return result;
}

/**
 * Faz o parsing e valida o arquivo de configuração `.a11yrc.json`.
 */
export function parseAuditConfigJson(rawJson: string): AuditConfigFile {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Invalid .a11yrc.json syntax (${msg}). Expected a valid JSON object.`);
  }

  if (!isPlainRecord(parsed)) {
    throw new Error(
      `Invalid config root type "${typeof parsed}". Expected a JSON object with audit options.`,
    );
  }

  const maxErrors = parseOptionalNonNegativeInt(parsed, 'maxErrors');
  const maxWarnings = parseOptionalNonNegativeInt(parsed, 'maxWarnings');
  const maxUsabilityIssues = parseOptionalNonNegativeInt(parsed, 'maxUsabilityIssues');
  const maxSecurityIssues = parseOptionalNonNegativeInt(parsed, 'maxSecurityIssues');
  const maxTabStops = parseOptionalNonNegativeInt(parsed, 'maxTabStops');
  const ignoredRuleIds = parseOptionalStringArray(parsed, 'ignoredRuleIds');
  const excludedSelectors = parseOptionalStringArray(parsed, 'excludedSelectors');
  const failOnNew = parseOptionalBoolean(parsed, 'failOnNew');
  const failOnlyOnNewIssues = parseOptionalBoolean(parsed, 'failOnlyOnNewIssues');
  const includeAAA = parseOptionalBoolean(parsed, 'includeAAA');
  const onlyCertain = parseOptionalBoolean(parsed, 'onlyCertain');
  const includeUsability = parseOptionalBoolean(parsed, 'includeUsability');
  const includeSecurity = parseOptionalBoolean(parsed, 'includeSecurity');

  let suppressions: GovernedSuppressionEntry[] | undefined;
  if (parsed.suppressions !== undefined) {
    if (!Array.isArray(parsed.suppressions)) {
      throw new Error(
        'Invalid config field "suppressions". Expected an array of suppression objects.',
      );
    }
    suppressions = parsed.suppressions.map((entry, idx) => {
      if (!isPlainRecord(entry)) {
        throw new Error(`Invalid suppressions[${idx}]. Expected an object.`);
      }
      if (typeof entry.ruleId !== 'string' || !entry.ruleId.trim()) {
        throw new Error(`Invalid suppressions[${idx}].ruleId. Expected a non-empty string.`);
      }
      if (typeof entry.reason !== 'string' || !entry.reason.trim()) {
        throw new Error(`Invalid suppressions[${idx}].reason. Expected a non-empty justification.`);
      }
      if (
        entry.selector !== undefined &&
        (typeof entry.selector !== 'string' || !entry.selector.trim())
      ) {
        throw new Error(`Invalid suppressions[${idx}].selector. Expected a non-empty string.`);
      }
      if (entry.owner !== undefined && (typeof entry.owner !== 'string' || !entry.owner.trim())) {
        throw new Error(`Invalid suppressions[${idx}].owner. Expected a non-empty string.`);
      }
      if (entry.expiresAt !== undefined) {
        if (typeof entry.expiresAt !== 'string' || Number.isNaN(Date.parse(entry.expiresAt))) {
          throw new Error(`Invalid suppressions[${idx}].expiresAt. Expected a valid ISO date.`);
        }
      }
      return {
        ruleId: entry.ruleId.trim(),
        reason: entry.reason.trim(),
        ...(typeof entry.selector === 'string' ? { selector: entry.selector.trim() } : {}),
        ...(typeof entry.owner === 'string' ? { owner: entry.owner.trim() } : {}),
        ...(typeof entry.expiresAt === 'string' ? { expiresAt: entry.expiresAt.trim() } : {}),
      };
    });
  }

  let minScore: number | undefined;
  if (parsed.minScore !== undefined) {
    if (
      typeof parsed.minScore !== 'number' ||
      Number.isNaN(parsed.minScore) ||
      parsed.minScore < 0 ||
      parsed.minScore > 100
    ) {
      throw new Error(
        `Invalid config field "minScore" (${String(parsed.minScore)}). Expected 0..100.`,
      );
    }
    minScore = parsed.minScore;
  }

  let minUsabilityScore: number | undefined;
  if (parsed.minUsabilityScore !== undefined) {
    if (
      typeof parsed.minUsabilityScore !== 'number' ||
      Number.isNaN(parsed.minUsabilityScore) ||
      parsed.minUsabilityScore < 0 ||
      parsed.minUsabilityScore > 100
    ) {
      throw new Error(
        `Invalid config field "minUsabilityScore" (${String(parsed.minUsabilityScore)}). Expected 0..100.`,
      );
    }
    minUsabilityScore = parsed.minUsabilityScore;
  }

  let minSecurityScore: number | undefined;
  if (parsed.minSecurityScore !== undefined) {
    if (
      typeof parsed.minSecurityScore !== 'number' ||
      Number.isNaN(parsed.minSecurityScore) ||
      parsed.minSecurityScore < 0 ||
      parsed.minSecurityScore > 100
    ) {
      throw new Error(
        `Invalid config field "minSecurityScore" (${String(parsed.minSecurityScore)}). Expected 0..100.`,
      );
    }
    minSecurityScore = parsed.minSecurityScore;
  }

  let webVitalsBudgets: WebVitalsBudgets | undefined;
  if (parsed.webVitalsBudgets !== undefined) {
    if (!isPlainRecord(parsed.webVitalsBudgets)) {
      throw new Error(
        'Invalid config field "webVitalsBudgets". Expected an object with maxCls/maxLcpMs/maxTransferBytes.',
      );
    }
    const rawBudgets = parsed.webVitalsBudgets;
    const parsedBudgets: WebVitalsBudgets = {};
    for (const key of ['maxCls', 'maxLcpMs', 'maxTransferBytes'] as const) {
      const value = rawBudgets[key];
      if (value === undefined) {
        continue;
      }
      if (typeof value !== 'number' || Number.isNaN(value) || value < 0) {
        throw new Error(
          `Invalid config field "webVitalsBudgets.${key}" (${String(value)}). Expected a non-negative number.`,
        );
      }
      parsedBudgets[key] = value;
    }
    webVitalsBudgets = parsedBudgets;
  }

  let minGrade: AccessibilityGrade | undefined;
  if (parsed.minGrade !== undefined) {
    if (
      parsed.minGrade !== 'A' &&
      parsed.minGrade !== 'B' &&
      parsed.minGrade !== 'C' &&
      parsed.minGrade !== 'D' &&
      parsed.minGrade !== 'F'
    ) {
      throw new Error(
        `Invalid config field "minGrade" (${String(parsed.minGrade)}). Expected A, B, C, D, or F.`,
      );
    }
    minGrade = parsed.minGrade;
  }

  const maxByCategory = parseOptionalIntBudgetMap(parsed, 'maxByCategory', VALID_CATEGORIES) as
    Partial<Record<AuditCategory, number>> | undefined;
  const maxByLevel = parseOptionalIntBudgetMap(parsed, 'maxByLevel', VALID_LEVELS) as
    Partial<Record<WcagLevel, number>> | undefined;
  const maxByRule = parseOptionalIntBudgetMap(parsed, 'maxByRule');

  let locale: ReportLocale | undefined;
  if (parsed.locale !== undefined) {
    if (typeof parsed.locale !== 'string' || !parsed.locale.trim()) {
      throw new Error(`Invalid config field "locale". Expected pt-BR, en, or es.`);
    }
    locale = normalizeLocale(parsed.locale);
  }

  let profile: ComplianceProfileId | undefined;
  if (parsed.profile !== undefined) {
    if (
      typeof parsed.profile !== 'string' ||
      !VALID_PROFILES.has(parsed.profile as ComplianceProfileId)
    ) {
      throw new Error(
        `Invalid config field "profile" (${String(parsed.profile)}). Expected wcag22-aa, wcag22-aaa, emag-3.1, en-301-549, or rgaa-4.1.`,
      );
    }
    profile = parsed.profile as ComplianceProfileId;
  }

  let url: string | undefined;
  if (parsed.url !== undefined) {
    if (typeof parsed.url !== 'string' || !parsed.url.trim()) {
      throw new Error(
        `Invalid config field "url" (${String(parsed.url)}). Expected a non-empty string.`,
      );
    }
    url = parsed.url.trim();
  }

  return {
    ...(maxErrors !== undefined ? { maxErrors } : {}),
    ...(maxWarnings !== undefined ? { maxWarnings } : {}),
    ...(minScore !== undefined ? { minScore } : {}),
    ...(minGrade !== undefined ? { minGrade } : {}),
    ...(minUsabilityScore !== undefined ? { minUsabilityScore } : {}),
    ...(maxUsabilityIssues !== undefined ? { maxUsabilityIssues } : {}),
    ...(minSecurityScore !== undefined ? { minSecurityScore } : {}),
    ...(maxSecurityIssues !== undefined ? { maxSecurityIssues } : {}),
    ...(maxTabStops !== undefined ? { maxTabStops } : {}),
    ...(includeUsability !== undefined ? { includeUsability } : {}),
    ...(includeSecurity !== undefined ? { includeSecurity } : {}),
    ...(webVitalsBudgets ? { webVitalsBudgets } : {}),
    ...(maxByCategory ? { maxByCategory } : {}),
    ...(maxByRule ? { maxByRule } : {}),
    ...(maxByLevel ? { maxByLevel } : {}),
    ...(ignoredRuleIds ? { ignoredRuleIds } : {}),
    ...(excludedSelectors ? { excludedSelectors } : {}),
    ...(suppressions ? { suppressions } : {}),
    ...(onlyCertain !== undefined ? { onlyCertain } : {}),
    ...(failOnNew !== undefined ? { failOnNew } : {}),
    ...(failOnlyOnNewIssues !== undefined ? { failOnlyOnNewIssues } : {}),
    ...(includeAAA !== undefined ? { includeAAA } : {}),
    ...(locale ? { locale } : {}),
    ...(profile ? { profile } : {}),
    ...(url ? { url } : {}),
  };
}

/**
 * Mescla as opções do arquivo `.a11yrc.json` com sobrescritas fornecidas via linha de comando.
 */
export function mergeAuditConfig(
  fileConfig: AuditConfigFile,
  cliOverrides: Partial<AuditConfigFile>,
): AuditConfigFile {
  const ignoredRuleIds = Array.from(
    new Set([...(fileConfig.ignoredRuleIds || []), ...(cliOverrides.ignoredRuleIds || [])]),
  );
  const excludedSelectors = Array.from(
    new Set([...(fileConfig.excludedSelectors || []), ...(cliOverrides.excludedSelectors || [])]),
  );

  const mergedCategory =
    fileConfig.maxByCategory || cliOverrides.maxByCategory
      ? { ...fileConfig.maxByCategory, ...cliOverrides.maxByCategory }
      : undefined;
  const mergedRule =
    fileConfig.maxByRule || cliOverrides.maxByRule
      ? { ...fileConfig.maxByRule, ...cliOverrides.maxByRule }
      : undefined;
  const mergedLevel =
    fileConfig.maxByLevel || cliOverrides.maxByLevel
      ? { ...fileConfig.maxByLevel, ...cliOverrides.maxByLevel }
      : undefined;

  const mergedWebVitals =
    fileConfig.webVitalsBudgets || cliOverrides.webVitalsBudgets
      ? { ...fileConfig.webVitalsBudgets, ...cliOverrides.webVitalsBudgets }
      : undefined;

  const suppressions = [...(fileConfig.suppressions || []), ...(cliOverrides.suppressions || [])];

  return {
    maxErrors: cliOverrides.maxErrors ?? fileConfig.maxErrors,
    maxWarnings: cliOverrides.maxWarnings ?? fileConfig.maxWarnings,
    ...(cliOverrides.minScore !== undefined || fileConfig.minScore !== undefined
      ? { minScore: cliOverrides.minScore ?? fileConfig.minScore }
      : {}),
    ...(cliOverrides.minGrade !== undefined || fileConfig.minGrade !== undefined
      ? { minGrade: cliOverrides.minGrade ?? fileConfig.minGrade }
      : {}),
    ...(cliOverrides.minUsabilityScore !== undefined || fileConfig.minUsabilityScore !== undefined
      ? { minUsabilityScore: cliOverrides.minUsabilityScore ?? fileConfig.minUsabilityScore }
      : {}),
    ...(cliOverrides.maxUsabilityIssues !== undefined || fileConfig.maxUsabilityIssues !== undefined
      ? { maxUsabilityIssues: cliOverrides.maxUsabilityIssues ?? fileConfig.maxUsabilityIssues }
      : {}),
    ...(cliOverrides.minSecurityScore !== undefined || fileConfig.minSecurityScore !== undefined
      ? { minSecurityScore: cliOverrides.minSecurityScore ?? fileConfig.minSecurityScore }
      : {}),
    ...(cliOverrides.maxSecurityIssues !== undefined || fileConfig.maxSecurityIssues !== undefined
      ? { maxSecurityIssues: cliOverrides.maxSecurityIssues ?? fileConfig.maxSecurityIssues }
      : {}),
    ...(cliOverrides.maxTabStops !== undefined || fileConfig.maxTabStops !== undefined
      ? { maxTabStops: cliOverrides.maxTabStops ?? fileConfig.maxTabStops }
      : {}),
    ...(cliOverrides.includeUsability !== undefined || fileConfig.includeUsability !== undefined
      ? { includeUsability: cliOverrides.includeUsability ?? fileConfig.includeUsability }
      : {}),
    ...(cliOverrides.includeSecurity !== undefined || fileConfig.includeSecurity !== undefined
      ? { includeSecurity: cliOverrides.includeSecurity ?? fileConfig.includeSecurity }
      : {}),
    ...(mergedWebVitals ? { webVitalsBudgets: mergedWebVitals } : {}),
    ...(mergedCategory ? { maxByCategory: mergedCategory } : {}),
    ...(mergedRule ? { maxByRule: mergedRule } : {}),
    ...(mergedLevel ? { maxByLevel: mergedLevel } : {}),
    failOnNew: cliOverrides.failOnNew ?? fileConfig.failOnNew,
    ...(cliOverrides.failOnlyOnNewIssues !== undefined ||
    fileConfig.failOnlyOnNewIssues !== undefined
      ? { failOnlyOnNewIssues: cliOverrides.failOnlyOnNewIssues ?? fileConfig.failOnlyOnNewIssues }
      : {}),
    ...(cliOverrides.includeAAA !== undefined || fileConfig.includeAAA !== undefined
      ? { includeAAA: cliOverrides.includeAAA ?? fileConfig.includeAAA }
      : {}),
    ...(cliOverrides.onlyCertain !== undefined || fileConfig.onlyCertain !== undefined
      ? { onlyCertain: cliOverrides.onlyCertain ?? fileConfig.onlyCertain }
      : {}),
    ...(cliOverrides.locale !== undefined || fileConfig.locale !== undefined
      ? { locale: cliOverrides.locale ?? fileConfig.locale }
      : {}),
    ...(cliOverrides.profile !== undefined || fileConfig.profile !== undefined
      ? { profile: cliOverrides.profile ?? fileConfig.profile }
      : {}),
    url: cliOverrides.url ?? fileConfig.url,
    ...(ignoredRuleIds.length > 0 ? { ignoredRuleIds } : {}),
    ...(excludedSelectors.length > 0 ? { excludedSelectors } : {}),
    ...(suppressions.length > 0 ? { suppressions } : {}),
  };
}
