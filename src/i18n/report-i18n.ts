import { ComplianceProfileId, ReportLocale } from '../types/audit';
import { EN_STRINGS } from './locales/en';
import { ES_STRINGS } from './locales/es';
import { PT_BR_STRINGS } from './locales/pt-br';

export interface ReportI18nStrings {
  locale: ReportLocale;
  htmlTitlePrefix: string;
  htmlReportHeading: string;
  pageLabel: string;
  urlLabel: string;
  langLabel: string;
  dateLabel: string;
  profileLabel: string;
  statusPass: string;
  statusFail: (errors: number, warnings: number) => string;
  cardScore: string;
  cardUsabilityScore: string;
  cardSecurityScore: string;
  cardErrors: string;
  cardWarnings: string;
  cardKeyboard: string;
  cardContrast: string;
  cardScreenReader: string;
  secIssues: (count: number) => string;
  filterSeverity: string;
  filterAll: string;
  filterErrors: string;
  filterWarnings: string;
  filterArea: string;
  filterAreaAll: string;
  catKeyboard: string;
  catContrast: string;
  catScreenReader: string;
  catPlainLanguage: string;
  catUsability: string;
  catSecurity: string;
  groupByRule: string;
  colSeverity: string;
  colArea: string;
  colWcag: string;
  colIssue: string;
  colSolution: string;
  colSelector: string;
  colOccurrences: string;
  colRule: string;
  colRecommendation: string;
  colSelectors: string;
  noIssuesFound: string;
  sevError: string;
  sevWarning: string;
  secKeyboard: (count: number) => string;
  colOrder: string;
  colTabIndex: string;
  colRole: string;
  colAccessibleName: string;
  colDisposition: string;
  visualJump: string;
  sequenceOk: string;
  secContrast: (count: number) => string;
  filterStatus: string;
  filterAllFem: string;
  filterFail: string;
  filterManual: string;
  filterPass: string;
  noContrastRecorded: string;
  colStatus: string;
  colRatio: string;
  colFont: string;
  colColors: string;
  colSample: string;
  statusApproved: string;
  statusManual: string;
  statusFailed: string;
  largeText: string;
  normalText: string;
  suggestionLabel: string;
  suggestedColorLabel: string;
  beforeLabel: string;
  afterLabel: string;
  secScreenReader: (count: number) => string;
  colType: string;
  colExpectedAnnouncement: string;
  withFailure: string;
  okLabel: string;
  secLinearFlow: (count: number) => string;
  displayLabel: string;
  spokenLabel: string;
  hiddenLabel: string;
  colState: string;
  colContent: string;
  secManual: (passed: number, total: number) => string;
  colVerification: string;
  colNotes: string;
  noNotes: string;
  secLanguage: (count: number) => string;
  colReasons: string;
  colCurrentVersion: string;
  colSuggestedVersion: string;
  vpatTitlePrefix: string;
  vpatAuditedUrl: string;
  vpatAuditDate: string;
  vpatDocLang: string;
  vpatScore: string;
  vpatAutomatedSummary: string;
  vpatCoverageSummary: (
    automated: number,
    partial: number,
    manual: number,
    notTested: number,
  ) => string;
  vpatTableHeading: string;
  vpatAaaTableHeading: string;
  vpatColCriterion: string;
  vpatColLevel: string;
  vpatColSupport: string;
  vpatColRemarks: string;
  vpatSupportFull: string;
  vpatSupportPartial: string;
  vpatSupportNone: string;
  vpatSupportNa: string;
  vpatSupportPending: string;
  vpatSupportNotEvaluated: string;
  vpatNoAutomatedFail: string;
  vpatNoAutomatedCoverage: string;
  vpatAutomatedPrefix: (errors: number, warnings: number) => string;
  secCoverage: (total: number) => string;
  secInteractionCost: string;
  secSkippedIframes: (count: number) => string;
  ciErrors: string;
  ciWarnings: string;
  ciIgnored: string;
  ciNew: string;
  ciScore: string;
  ciReason: string;
  ciTopRules: string;
  prTitle: string;
  prStatusPassed: string;
  prStatusFailed: string;
  prMetric: string;
  prValue: string;
  prBaselineDiff: (newCount: number, resolvedCount: number) => string;
  catalogTitle: string;
  catalogSubtitle: (count: number) => string;
  colDisabilities: string;
  colAssistiveTech: string;
  colHowItAffects: string;
  filterDisability: string;
  filterDisabilityAll: string;
  secDisabilityImpact: string;
  disabilityChartSubtitle: string;
  vpatEnClause4Heading: string;
  vpatEnClause4ColStatement: string;
  vpatEnClause4ColImpact: string;
}

const DICTIONARY_BY_LOCALE: Readonly<Record<ReportLocale, ReportI18nStrings>> = {
  'pt-BR': PT_BR_STRINGS,
  en: EN_STRINGS,
  es: ES_STRINGS,
};

/**
 * Normaliza uma string de idioma (`pt`, `pt-br`, `en`, `en-us`, `es`, `es-es`) para `ReportLocale`.
 */
export function normalizeLocale(raw?: string): ReportLocale {
  const cleaned = (raw || '').trim().toLowerCase();
  if (cleaned === 'en' || cleaned.startsWith('en-')) {
    return 'en';
  }
  if (cleaned === 'es' || cleaned.startsWith('es-')) {
    return 'es';
  }
  return 'pt-BR';
}

/**
 * Retorna o dicionário de mensagens localizadas para exportação de relatórios e logs de CI.
 */
export function getReportI18n(locale?: ReportLocale): ReportI18nStrings {
  return DICTIONARY_BY_LOCALE[locale ?? 'pt-BR'] ?? PT_BR_STRINGS;
}

/**
 * Retorna o cabeçalho de coluna do perfil secundário para tabelas VPAT/HTML.
 */
export function getProfileColumnHeading(
  profile: ComplianceProfileId = 'emag-3.1',
  locale: ReportLocale = 'pt-BR',
): string {
  if (profile === 'en-301-549') {
    return 'EN 301 549';
  }
  if (profile === 'rgaa-4.1') {
    return 'RGAA 4.1';
  }
  if (profile === 'wcag22-aaa') {
    return locale === 'en'
      ? 'Profile (AAA / eMAG)'
      : locale === 'es'
        ? 'Perfil (AAA / eMAG)'
        : 'eMAG 3.1';
  }
  return 'eMAG 3.1';
}
