import type { AuditIssue, ReportLocale } from './audit';
import type { DisabilityImpactGroup } from './multi-engine-and-docs';

export type En301549FunctionalStatementCode =
  | '4.2.1'
  | '4.2.2'
  | '4.2.3'
  | '4.2.4'
  | '4.2.5'
  | '4.2.6'
  | '4.2.7'
  | '4.2.8'
  | '4.2.9'
  | '4.2.10'
  | '4.2.11';

export type DisabilityImpactSeverity = 'blocks' | 'hinders' | 'inconveniences';

export type AssistiveTechnologyId =
  | 'screen-reader'
  | 'braille-display'
  | 'screen-magnifier'
  | 'keyboard-only'
  | 'voice-control'
  | 'switch-control'
  | 'captions-transcript'
  | 'high-contrast-mode'
  | 'reduced-motion-os'
  | 'reading-assistant';

export interface DisabilityGroupImpactEntry {
  group: DisabilityImpactGroup;
  intensity: DisabilityImpactSeverity;
  en301549Clause: En301549FunctionalStatementCode;
}

export interface RuleUserImpactProfile {
  affectedUsers: DisabilityGroupImpactEntry[];
  assistiveTechnologies: AssistiveTechnologyId[];
  howItAffects: string;
}

export interface DisabilityGroupMetadata {
  id: DisabilityImpactGroup;
  en301549Code: En301549FunctionalStatementCode;
  icon: string;
  labels: Record<ReportLocale, string>;
  shortLabels: Record<ReportLocale, string>;
  en301549Names: Record<ReportLocale, string>;
}

export interface En301549ClauseSummary {
  clause: En301549FunctionalStatementCode;
  group: DisabilityImpactGroup;
  blocksCount: number;
  hindersCount: number;
  inconveniencesCount: number;
  totalCount: number;
  errorCount: number;
  warningCount: number;
  topRuleIds: string[];
  assistiveTechnologies: AssistiveTechnologyId[];
}

export interface NavItemSnapshot {
  label: string;
  normalizedHref: string;
}

export interface InteractiveComponentSnapshot {
  functionalKey: string;
  accessibleName: string;
  normalizedName: string;
  selector: string;
}

export interface PageConsistencySnapshot {
  url: string;
  pageTitle: string;
  navItems: NavItemSnapshot[];
  components: InteractiveComponentSnapshot[];
}

export interface CrossPageConsistencyReport {
  analyzedPages: number;
  navigationDivergences: number;
  identificationDivergences: number;
  issues: AuditIssue[];
}

export type VoiceControlCommandStatus = 'ok' | 'missing-name' | 'name-mismatch';

export interface VoiceControlCommandItem {
  number: number;
  command: string;
  accessibleName: string;
  visibleLabel: string;
  role: string;
  selector: string;
  status: VoiceControlCommandStatus;
}
