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
  'live-media-missing-captions',
  'emag-access-bar-missing',
  'usability-generic-error-message',
  'usability-form-missing-error-summary',
  'usability-long-form-without-steps',
  'usability-formatted-input-missing-hint',
  'usability-competing-primary-actions',
  'usability-unhelpful-empty-search',
  'usability-long-table-missing-controls',
  'usability-icon-only-navigation',
  'usability-overloaded-navigation-menu',
  'usability-inconsistent-action-terminology',
  'unusual-words-without-glossary-aaa',
  'contextual-help-missing-aaa',
  'link-purpose-link-only-aaa',
  'reauthentication-data-loss-aaa',
  'background-audio-not-controllable-aaa',
  'usability-dead-hash-link',
  'usability-truncated-text-no-tooltip',
  'usability-disabled-submit-without-explanation',
  'usability-sibling-visual-overlap',
  'usability-mask-maxlength-conflict',
  'usability-false-affordance-pointer',
  'usability-icon-font-unloaded-tofu',
  'usability-sticky-header-excessive-height',
  'usability-dropdown-or-modal-clipped',
  'src-dead-hash-link',
  'src-label-for-missing-target',
  'usability-password-no-visibility-toggle',
  'usability-input-generic-text-type',
  'usability-tiny-font-size',
  'usability-long-all-caps-text',
  'usability-infinite-css-animation',
  'usability-dead-button-no-listener',
  'usability-unrendered-template-or-i18n-key',
  'usability-number-input-for-identifier',
  'usability-placeholder-as-only-label',
  'usability-unbreakable-text-overflow',
  'usability-clipped-scrollable-container',
  'usability-invisible-click-blocker-overlay',
  'usability-crowded-interactive-targets',
  'usability-autocomplete-off-blocks-autofill',
  'usability-fixed-width-unresponsive-embed',
  'usability-download-link-missing-hint',
]);

/**
 * Classifica a confiança de uma regra entre determinística (`certain`) e revisão humana (`needs-review`).
 */
export function resolveRuleConfidence(ruleId: string): IssueConfidence {
  return NEEDS_REVIEW_RULE_IDS.has(ruleId) ? 'needs-review' : 'certain';
}
