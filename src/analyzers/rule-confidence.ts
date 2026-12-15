import { IssueConfidence } from '../types/audit';

/**
 * Conjunto de regras baseadas em heurística ou contexto semântico que exigem confirmação humana
 * (`needs-review`), permitindo separar violações 100% determinísticas (`certain`) no painel e no CI.
 */
export const NEEDS_REVIEW_RULE_IDS: ReadonlySet<string> = new Set([
  'color-contrast-image-manual',
  'image-of-text-suspect',
  'img-alt-quality-suspect',
  'fake-heading-detected',
  'fake-list-detected',
  'destructive-action-missing-confirmation',
  'heading-or-label-not-descriptive',
  'sensory-characteristics-instruction',
  'plain-language-complex-text',
  'gender-neutral-language',
  'ambiguous-text-clarity',
  'css-generated-informative-content',
  'inline-foreign-language-unmarked',
  'caption-missing-non-speech-or-speaker',
  'chart-series-colorblind-indistinguishable',
  'portal-accessibility-statement-missing',
  'unsolicited-interruptive-popup',
  'cookie-consent-banner-inaccessible',
  'loading-indicator-not-announced',
]);

/**
 * Classifica a confiança de uma regra entre determinística (`certain`) e revisão humana (`needs-review`).
 */
export function resolveRuleConfidence(ruleId: string): IssueConfidence {
  return NEEDS_REVIEW_RULE_IDS.has(ruleId) ? 'needs-review' : 'certain';
}
