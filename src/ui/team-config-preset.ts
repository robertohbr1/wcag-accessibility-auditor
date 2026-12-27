import type { ComplianceProfileId, LocalSuppressionEntry, ReportLocale } from '../types/audit';
import type { PanelLayoutPreferences } from './panel-layout-preferences';

export interface TeamConfigPreset {
  schemaVersion: 1;
  exportedAtIso: string;
  layoutPrefs: PanelLayoutPreferences;
  complianceProfile: ComplianceProfileId;
  includeAAA: boolean;
  exportLocale: ReportLocale;
  suppressions: LocalSuppressionEntry[];
}

export type ParseTeamConfigResult =
  { ok: true; preset: TeamConfigPreset } | { ok: false; error: string };

const VALID_PROFILES: ReadonlySet<string> = new Set([
  'wcag22-aa',
  'wcag22-aaa',
  'emag-3.1',
  'en-301-549',
  'rgaa-4.1',
]);

const VALID_LOCALES: ReadonlySet<string> = new Set(['pt-BR', 'en', 'es']);

function sanitizeSuppressions(raw: unknown): LocalSuppressionEntry[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const clean: LocalSuppressionEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') {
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
    clean.push({
      id: rec.id,
      ruleId: rec.ruleId.trim(),
      reason: rec.reason.trim(),
      createdAtIso:
        typeof rec.createdAtIso === 'string' ? rec.createdAtIso : new Date().toISOString(),
      pageUrl: typeof rec.pageUrl === 'string' ? rec.pageUrl : '',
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
  return clean;
}

/**
 * Serializa preferências, filtros salvos, perfil e supressões em um único JSON compartilhável pela equipe.
 */
export function serializeTeamConfigPreset(input: {
  layoutPrefs: PanelLayoutPreferences;
  complianceProfile: ComplianceProfileId;
  includeAAA: boolean;
  exportLocale: ReportLocale;
  suppressions: LocalSuppressionEntry[];
}): string {
  const payload: TeamConfigPreset = {
    schemaVersion: 1,
    exportedAtIso: new Date().toISOString(),
    layoutPrefs: input.layoutPrefs,
    complianceProfile: input.complianceProfile,
    includeAAA: input.includeAAA,
    exportLocale: input.exportLocale,
    suppressions: input.suppressions,
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Valida e converte um JSON de configuração da equipe com checagem estrita de schema.
 */
export function parseTeamConfigPreset(rawJson: string): ParseTeamConfigResult {
  if (!rawJson || !rawJson.trim()) {
    return { ok: false, error: 'Arquivo vazio. Selecione um JSON exportado pelo auditor.' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'JSON inválido. Verifique a formatação do arquivo de preset.' };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Estrutura inválida: esperado um objeto JSON de preset da equipe.' };
  }
  const rec = parsed as Record<string, unknown>;
  if (rec.schemaVersion !== 1) {
    return {
      ok: false,
      error: `Versão de schema não suportada (${String(rec.schemaVersion)}). Esperado schemaVersion: 1.`,
    };
  }
  const profileRaw = typeof rec.complianceProfile === 'string' ? rec.complianceProfile : 'emag-3.1';
  const complianceProfile = (
    VALID_PROFILES.has(profileRaw) ? profileRaw : 'emag-3.1'
  ) as ComplianceProfileId;
  const localeRaw = typeof rec.exportLocale === 'string' ? rec.exportLocale : 'pt-BR';
  const exportLocale = (VALID_LOCALES.has(localeRaw) ? localeRaw : 'pt-BR') as ReportLocale;
  const layoutPrefs =
    rec.layoutPrefs && typeof rec.layoutPrefs === 'object' && !Array.isArray(rec.layoutPrefs)
      ? (rec.layoutPrefs as PanelLayoutPreferences)
      : {};

  return {
    ok: true,
    preset: {
      schemaVersion: 1,
      exportedAtIso:
        typeof rec.exportedAtIso === 'string' ? rec.exportedAtIso : new Date().toISOString(),
      layoutPrefs,
      complianceProfile,
      includeAAA: Boolean(rec.includeAAA),
      exportLocale,
      suppressions: sanitizeSuppressions(rec.suppressions),
    },
  };
}
