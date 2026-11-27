export interface AuditConfigFile {
  maxErrors?: number;
  maxWarnings?: number;
  ignoredRuleIds?: string[];
  excludedSelectors?: string[];
  failOnNew?: boolean;
  url?: string;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseOptionalNonNegativeInt(
  record: Record<string, unknown>,
  field: 'maxErrors' | 'maxWarnings',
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
  const ignoredRuleIds = parseOptionalStringArray(parsed, 'ignoredRuleIds');
  const excludedSelectors = parseOptionalStringArray(parsed, 'excludedSelectors');

  let failOnNew: boolean | undefined;
  if (parsed.failOnNew !== undefined) {
    if (typeof parsed.failOnNew !== 'boolean') {
      throw new Error(
        `Invalid config field "failOnNew" (${String(parsed.failOnNew)}). Expected a boolean.`,
      );
    }
    failOnNew = parsed.failOnNew;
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
    ...(ignoredRuleIds ? { ignoredRuleIds } : {}),
    ...(excludedSelectors ? { excludedSelectors } : {}),
    ...(failOnNew !== undefined ? { failOnNew } : {}),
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

  return {
    maxErrors: cliOverrides.maxErrors ?? fileConfig.maxErrors,
    maxWarnings: cliOverrides.maxWarnings ?? fileConfig.maxWarnings,
    failOnNew: cliOverrides.failOnNew ?? fileConfig.failOnNew,
    url: cliOverrides.url ?? fileConfig.url,
    ...(ignoredRuleIds.length > 0 ? { ignoredRuleIds } : {}),
    ...(excludedSelectors.length > 0 ? { excludedSelectors } : {}),
  };
}
