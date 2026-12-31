import {
  AuditCategory,
  AuditIssue,
  AuditRunOptions,
  ContrastMeasurement,
  KeyboardStopItem,
} from '../types/audit';
import { BackgroundImageLookup } from './background-image-sampler';
import { analyzeChartColorBlindness } from './chart-colorblind-analyzer';
import { analyzeCssLayoutOrderRules } from './css-layout-order-rules';
import { analyzeDatagridAndTableRules } from './datagrid-and-table-rules';
import { analyzeDatavizAndPortalRules } from './dataviz-and-portal-rules';
import { analyzeDocumentAndMediaRules } from './document-media-rules';
import { analyzeEmagPortalRules } from './emag-portal-rules';
import { analyzeImplementationQualityRules } from './implementation-quality-rules';
import { analyzeLanguageOfPartsRules } from './language-of-parts-rule';
import { analyzeMobileInputRules } from './mobile-and-cognitive-rules';
import { analyzeMotionAndReflowRules } from './motion-reflow-rules';
import { analyzePortalWidgetRules } from './portal-widgets-rules';
import { analyzeSafetyAndPreferencesRules } from './safety-and-preferences-rules';
import { analyzeSemanticStructureRules } from './semantic-structure-rules';
import { analyzeTextSpacingAndLiveMediaRules } from './text-spacing-and-media-rules';
import { analyzeTimingAndSessionRules } from './timing-and-session-rules';
import { analyzeContentLanguageMismatch } from './content-language-mismatch-rule';
import { analyzeSecurityFrontendRules } from './security-frontend-rules';
import { analyzeUiColorOnlyDistinction } from './ui-color-distinction-rule';
import { analyzeUsabilityHeuristicsRules } from './usability-heuristics-rules';
import { analyzeUsabilityNavigationRules } from './usability-navigation-rules';
import { analyzeWcagAaaRules } from './wcag-aaa-rules';
import { analyzeWcag22AndInteractionRules } from './wcag22-interaction-rules';
import { analyzeWebComponentsRules } from './web-components-rules';

export interface AnalyzerContext {
  doc: Document;
  win: Window;
  auditableElements: Element[];
  keyboardStops: KeyboardStopItem[];
  contrastMeasurements: ContrastMeasurement[];
  sharedCounter: { value: number };
  options?: AuditRunOptions;
  imageLookup?: BackgroundImageLookup;
}

export interface AnalyzerDefinition {
  id: string;
  category: AuditCategory | 'multi';
  ruleIds: ReadonlyArray<string>;
  isAaaOnly?: boolean;
  isFastModeEligible?: boolean;
  run: (ctx: AnalyzerContext) => AuditIssue[];
}

/**
 * Mede o timestamp em milissegundos usando `performance.now()` quando disponível (fallback `Date.now()`).
 */
export function measureDurationMs(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

export const PRIMARY_ANALYZER_RULE_IDS: Readonly<{
  keyboard: ReadonlyArray<string>;
  contrast: ReadonlyArray<string>;
  screenReader: ReadonlyArray<string>;
  plainLanguage: ReadonlyArray<string>;
}> = {
  keyboard: [
    'anchor-without-href',
    'interactive-role-not-focusable',
    'bypass-blocks-missing',
    'focus-order-visual-jump',
    'positive-tabindex',
    'focus-outline-suppressed',
    'focus-indicator-low-contrast',
    'clickable-element-not-focusable',
    'dialog-missing-label',
    'dialog-missing-modal-trap',
    'target-size-minimum',
  ],
  contrast: [
    'color-contrast-minimum',
    'color-contrast-placeholder',
    'color-contrast-image-manual',
    'link-color-distinction',
    'non-text-contrast-border',
    'non-text-contrast-icon',
  ],
  screenReader: [
    'document-title-missing',
    'html-lang-missing',
    'duplicate-accessibility-id',
    'focusable-aria-hidden',
    'img-alt-missing',
    'role-img-name-missing',
    'link-name-missing',
    'link-generic-text',
    'heading-empty',
    'heading-order-skip',
    'form-control-label-missing',
    'button-name-missing',
    'table-missing-headers',
    'broken-aria-reference',
    'invalid-aria-role',
    'aria-required-attr-missing',
    'invalid-aria-attribute',
    'label-in-name-mismatch',
    'invalid-aria-attribute-value',
    'aria-required-parent-missing',
    'nested-interactive-control',
    'media-autoplay-without-control',
    'meta-refresh-or-obsolete-motion',
    'img-alt-quality-suspect',
    'link-new-window-without-warning',
    'link-same-text-different-href',
    'decorative-svg-missing-aria-hidden',
    'icon-font-missing-aria-hidden',
    'decorative-separator-missing-aria-hidden',
    'redundant-title-attribute',
    'input-autocomplete-missing',
    'status-message-missing-live-region',
    'inline-lang-invalid',
    'table-complex-missing-scope',
    'form-required-indicator-missing',
    'form-error-not-announced-live',
    'viewport-zoom-disabled',
    'iframe-title-missing',
    'media-captions-missing',
    'radio-checkbox-group-missing-fieldset',
    'aria-invalid-missing-error-message',
    'duplicate-landmark-missing-label',
    'multiple-main-landmarks',
    'page-missing-h1',
  ],
  plainLanguage: [
    'plain-language-complex-text',
    'gender-neutral-language',
    'ambiguous-text-clarity',
    'sensory-characteristics-instruction',
  ],
};

/**
 * Registro centralizado dos analisadores secundários do núcleo WCAG, com categoria,
 * catálogo de `ruleIds` suportados e elegibilidade para execução seletiva / modo rápido.
 */
export const CORE_ANALYZER_REGISTRY: ReadonlyArray<AnalyzerDefinition> = [
  {
    id: 'motion-reflow',
    category: 'keyboard',
    isFastModeEligible: true,
    ruleIds: [
      'focus-obscured-by-fixed',
      'reflow-horizontal-overflow',
      'text-overflow-clipped',
      'animation-ignores-reduced-motion',
    ],
    run: (ctx) =>
      analyzeMotionAndReflowRules(
        ctx.doc,
        ctx.win,
        ctx.auditableElements,
        ctx.keyboardStops,
        ctx.sharedCounter,
        ctx.options,
      ),
  },
  {
    id: 'wcag22-interaction',
    category: 'multi',
    isFastModeEligible: true,
    ruleIds: [
      'auth-paste-blocked-or-no-autocomplete',
      'redundant-entry-duplicate-field',
      'dragging-without-alternative',
      'consistent-help-missing-contact',
      'hover-focus-content-not-dismissible',
      'pointer-down-event-cancellation',
      'pointer-gesture-without-alternative',
      'unexpected-context-change-on-focus-or-input',
      'orientation-lock-detected',
      'form-error-suggestion-missing',
      'destructive-action-missing-confirmation',
    ],
    run: (ctx) =>
      analyzeWcag22AndInteractionRules(
        ctx.doc,
        ctx.win,
        ctx.auditableElements,
        ctx.sharedCounter,
        ctx.options,
      ),
  },
  {
    id: 'semantic-structure',
    category: 'multi',
    isFastModeEligible: true,
    ruleIds: [
      'skip-link-broken-target',
      'duplicate-accesskey',
      'list-invalid-children',
      'fake-list-detected',
      'fake-heading-detected',
      'layout-table-semantic-conflict',
      'image-of-text-suspect',
      'heading-or-label-not-descriptive',
    ],
    run: (ctx) =>
      analyzeSemanticStructureRules(ctx.doc, ctx.win, ctx.auditableElements, ctx.sharedCounter),
  },
  {
    id: 'document-media',
    category: 'screen-reader',
    isFastModeEligible: true,
    ruleIds: [
      'linked-document-missing-format-notice',
      'media-autoplay-extended-or-embed',
      'media-track-invalid-or-empty',
      'media-audio-description-missing',
    ],
    run: (ctx) =>
      analyzeDocumentAndMediaRules(ctx.doc, ctx.win, ctx.auditableElements, ctx.sharedCounter),
  },
  {
    id: 'safety-preferences',
    category: 'keyboard',
    isFastModeEligible: true,
    ruleIds: [
      'flashing-animation-seizure-risk',
      'single-char-shortcut-risk',
      'motion-actuation-no-ui-fallback',
      'forced-colors-outline-none',
    ],
    run: (ctx) =>
      analyzeSafetyAndPreferencesRules(ctx.doc, ctx.win, ctx.auditableElements, ctx.sharedCounter),
  },
  {
    id: 'timing-session',
    category: 'keyboard',
    isFastModeEligible: true,
    ruleIds: ['session-timeout-without-extension'],
    run: (ctx) =>
      analyzeTimingAndSessionRules(ctx.doc, ctx.win, ctx.auditableElements, ctx.sharedCounter),
  },
  {
    id: 'css-layout-order',
    category: 'screen-reader',
    isFastModeEligible: true,
    ruleIds: [
      'css-visual-order-mismatch',
      'css-generated-informative-content',
      'font-size-fixed-px-root',
    ],
    run: (ctx) =>
      analyzeCssLayoutOrderRules(ctx.doc, ctx.win, ctx.auditableElements, ctx.sharedCounter),
  },
  {
    id: 'dataviz-portal',
    category: 'screen-reader',
    isFastModeEligible: true,
    ruleIds: [
      'chart-canvas-missing-alternative',
      'chart-svg-missing-accessible-summary',
      'interactive-map-accessibility-barrier',
      'portal-accessibility-statement-missing',
      'third-party-overlay-conflict',
    ],
    run: (ctx) =>
      analyzeDatavizAndPortalRules(
        ctx.doc,
        ctx.win,
        ctx.auditableElements,
        ctx.sharedCounter,
        ctx.options,
      ),
  },
  {
    id: 'language-of-parts',
    category: 'screen-reader',
    isFastModeEligible: false,
    ruleIds: ['inline-foreign-language-unmarked'],
    run: (ctx) =>
      analyzeLanguageOfPartsRules(ctx.doc, ctx.win, ctx.auditableElements, ctx.sharedCounter),
  },
  {
    id: 'datagrid-tables',
    category: 'multi',
    isFastModeEligible: true,
    ruleIds: [
      'datagrid-sortable-header-missing-aria-sort',
      'pagination-missing-current-page',
      'scrollable-table-not-keyboard-focusable',
      'virtualized-grid-missing-aria-counts',
    ],
    run: (ctx) =>
      analyzeDatagridAndTableRules(ctx.doc, ctx.win, ctx.auditableElements, ctx.sharedCounter),
  },
  {
    id: 'web-components',
    category: 'screen-reader',
    isFastModeEligible: true,
    ruleIds: [
      'shadow-dom-cross-root-aria-broken',
      'popover-trigger-missing-accessible-state',
      'custom-element-interactive-no-semantics',
    ],
    run: (ctx) =>
      analyzeWebComponentsRules(ctx.doc, ctx.win, ctx.auditableElements, ctx.sharedCounter),
  },
  {
    id: 'chart-colorblind',
    category: 'contrast',
    isFastModeEligible: false,
    ruleIds: ['chart-series-colorblind-indistinguishable'],
    run: (ctx) =>
      analyzeChartColorBlindness(ctx.doc, ctx.win, ctx.auditableElements, ctx.sharedCounter),
  },
  {
    id: 'mobile-inputs',
    category: 'screen-reader',
    isFastModeEligible: true,
    ruleIds: ['mobile-input-missing-inputmode'],
    run: (ctx) =>
      analyzeMobileInputRules(ctx.doc, ctx.win, ctx.auditableElements, ctx.sharedCounter),
  },
  {
    id: 'portal-widgets',
    category: 'multi',
    isFastModeEligible: true,
    ruleIds: [
      'carousel-autoplay-missing-controls',
      'cookie-consent-banner-inaccessible',
      'file-upload-dropzone-inaccessible',
      'rich-text-editor-missing-semantics',
      'loading-indicator-not-announced',
      'portal-search-missing-landmark',
    ],
    run: (ctx) =>
      analyzePortalWidgetRules(
        ctx.doc,
        ctx.win,
        ctx.auditableElements,
        ctx.sharedCounter,
        ctx.options,
      ),
  },
  {
    id: 'text-spacing-live-media',
    category: 'multi',
    isFastModeEligible: true,
    ruleIds: ['text-spacing-content-clipped', 'live-media-missing-captions'],
    run: (ctx) =>
      analyzeTextSpacingAndLiveMediaRules(
        ctx.doc,
        ctx.win,
        ctx.auditableElements,
        ctx.sharedCounter,
      ),
  },
  {
    id: 'emag-portal',
    category: 'keyboard',
    isFastModeEligible: true,
    ruleIds: ['emag-access-bar-missing', 'emag-accesskey-target-missing'],
    run: (ctx) =>
      analyzeEmagPortalRules(
        ctx.doc,
        ctx.win,
        ctx.auditableElements,
        ctx.sharedCounter,
        ctx.options,
      ),
  },
  {
    id: 'usability-heuristics',
    category: 'usability',
    isFastModeEligible: true,
    ruleIds: [
      'usability-generic-error-message',
      'usability-form-missing-error-summary',
      'usability-long-form-without-steps',
      'usability-formatted-input-missing-hint',
      'usability-competing-primary-actions',
      'usability-unhelpful-empty-search',
      'usability-long-table-missing-controls',
    ],
    run: (ctx) =>
      analyzeUsabilityHeuristicsRules(ctx.doc, ctx.win, ctx.auditableElements, ctx.sharedCounter),
  },
  {
    id: 'usability-navigation',
    category: 'usability',
    isFastModeEligible: true,
    ruleIds: [
      'usability-broken-internal-anchor',
      'usability-icon-only-navigation',
      'usability-overloaded-navigation-menu',
    ],
    run: (ctx) =>
      analyzeUsabilityNavigationRules(ctx.doc, ctx.win, ctx.auditableElements, ctx.sharedCounter),
  },
  {
    id: 'implementation-quality',
    category: 'usability',
    isFastModeEligible: true,
    ruleIds: [
      'usability-interactive-control-obscured',
      'usability-button-missing-type-in-form',
      'usability-dead-hash-link',
      'usability-truncated-text-no-tooltip',
      'usability-broken-or-distorted-image',
      'usability-disabled-submit-without-explanation',
      'usability-sibling-visual-overlap',
      'usability-label-for-broken',
      'usability-nested-or-broken-form',
      'usability-broken-select-or-datalist',
      'usability-mask-maxlength-conflict',
      'usability-false-affordance-pointer',
      'usability-icon-font-unloaded-tofu',
      'usability-sticky-header-excessive-height',
      'usability-horizontal-overflow-culprits',
      'usability-unsafe-blank-or-mixed-content',
      'usability-duplicate-form-field-name',
      'usability-broken-svg-zero-size',
      'usability-password-no-visibility-toggle',
      'usability-input-generic-text-type',
      'usability-tiny-font-size',
      'usability-long-all-caps-text',
      'usability-infinite-css-animation',
      'usability-unrendered-template-or-i18n-key',
      'usability-hidden-required-blocks-submit',
      'usability-orphan-submit-or-broken-form-attr',
      'usability-body-scroll-locked-no-modal',
      'usability-number-input-for-identifier',
      'usability-malformed-link-href',
      'usability-placeholder-as-only-label',
      'usability-unbreakable-text-overflow',
      'usability-clipped-scrollable-container',
      'usability-serialization-glitch-value',
      'usability-invalid-input-constraints',
      'usability-invisible-click-blocker-overlay',
      'usability-hidden-internal-anchor-target',
      'usability-crowded-interactive-targets',
      'usability-autocomplete-off-blocks-autofill',
      'usability-fixed-width-unresponsive-embed',
      'usability-download-link-missing-hint',
      'usability-duplicate-interactive-id',
      'usability-clickable-table-row-no-keyboard',
      'usability-reset-button-near-submit',
      'usability-negative-tabindex-on-visible-cta',
      'usability-empty-or-self-reload-link',
      'usability-readonly-styled-as-editable',
      'usability-select-single-or-huge-unsearchable',
      'usability-form-missing-submit-control',
      'usability-modal-behind-fixed-header',
      'usability-sticky-footer-obscures-controls',
      'usability-ambiguous-repeated-button-names',
      'css-hover-only-reveal-no-focus',
      'usability-placeholder-lorem-ipsum-content',
      'usability-generic-document-title',
      'usability-restrictive-maxlength',
      'usability-text-selection-or-copy-blocked',
      'usability-scroll-jacking',
      'usability-oversized-image-asset',
      'usability-empty-table-without-message',
      'usability-paste-blocked-on-input',
      'usability-broken-sticky-by-ancestor-overflow',
      'usability-checkbox-radio-label-not-clickable',
      'usability-duplicate-accesskey',
      'usability-image-missing-dimensions-cls',
      'usability-100vh-mobile-clipping',
      'usability-file-input-missing-constraints',
      'usability-dev-url-leaked-in-assets',
      'usability-spa-nav-blocks-new-tab',
      'usability-undefined-css-custom-property',
      'usability-font-display-missing-foit',
      'usability-lazy-image-above-the-fold',
      'usability-excessive-dom-size-or-depth',
      'usability-nested-scroll-container-trap',
      'usability-ambiguous-date-or-currency-format',
      'usability-long-form-without-draft-or-leave-guard',
      'usability-wall-of-text-cognitive',
      'usability-details-missing-summary',
      'usability-touch-action-blocks-scroll-or-zoom',
      'usability-missing-color-scheme-for-dark-theme',
      'usability-smooth-scroll-ignores-reduced-motion',
      'usability-extreme-z-index-layering',
      'usability-missing-charset-or-duplicate-viewport',
      'usability-oversized-inline-svg-bloat',
      'a11y-aria-roledescription-or-keyshortcuts-misuse',
      'usability-tabindex-zero-on-non-interactive',
      'usability-textarea-resize-disabled',
      'usability-bloated-base64-inline-image',
      'usability-insecure-http-link-on-https-page',
      'usability-broken-svg-use-reference',
      'usability-missing-mobile-inputmode-or-autocapitalize',
      'usability-form-double-submit-risk',
      'a11y-progress-or-meter-missing-label',
      'a11y-popover-or-dialog-top-layer-misuse',
      'a11y-responsive-table-role-lost',
      'usability-nested-form-or-button-missing-type',
      'usability-viewport-unit-font-lock',
      'usability-placeholder-indistinguishable-from-value',
      'usability-broken-internal-anchor-link',
      'a11y-aria-owns-invalid-or-circular',
      'a11y-captcha-missing-accessible-alternative',
      'a11y-aria-live-assertive-abuse',
      'a11y-accessible-name-polluted-by-badge',
      'a11y-math-or-abbr-missing-description',
      'usability-focus-ring-clipped-by-overflow',
      'usability-skeleton-or-spinner-not-announced',
      'usability-duplicate-select-options-or-broken-datalist',
      'usability-debug-artifacts-in-production',
      'a11y-dialog-missing-close-control',
      'a11y-aria-current-multiple-in-nav',
      'a11y-aria-describedby-excessive-length',
      'a11y-tabindex-negative-on-interactive-visible',
      'usability-time-element-missing-datetime',
      'usability-input-number-for-identifier',
      'usability-sticky-chrome-excessive-height',
      'usability-fieldset-missing-legend',
    ],
    run: (ctx) =>
      analyzeImplementationQualityRules(ctx.doc, ctx.win, ctx.auditableElements, ctx.sharedCounter),
  },
  {
    id: 'security-frontend',
    category: 'security',
    isFastModeEligible: true,
    ruleIds: [
      'security-insecure-form-action',
      'security-password-in-get-form',
      'security-third-party-script-missing-sri',
      'security-iframe-missing-sandbox',
      'security-inline-event-handler-csp',
      'security-sensitive-data-in-dom-or-url',
      'security-sensitive-data-in-web-storage',
      'security-weak-meta-csp-or-referrer',
      'security-form-missing-csrf-hint',
      'security-mixed-active-content',
      'security-unsafe-referrer-or-opener-link',
      'security-open-redirect-url-param',
      'security-pii-in-url-or-title',
      'security-third-party-script-on-sensitive-page',
      'security-insecure-websocket-ws',
      'security-dom-clobbering-or-unsafe-base',
      'security-exposed-sourcemap',
      'security-iframe-excessive-allow-permissions',
      'security-mixed-passive-content',
      'security-unsafe-file-upload-accept',
      'security-otp-input-missing-safeguards',
      'security-dangerous-data-or-blob-url',
      'security-cross-origin-form-exfiltration',
      'security-deprecated-document-domain-or-window-name',
      'security-preload-script-missing-crossorigin-or-sri',
      'security-possible-browser-fingerprinting-script',
      'security-vulnerable-js-library-version',
      'security-oauth-token-in-url-hash',
      'security-insecure-meta-refresh-redirect',
      'security-weak-js-frame-busting',
      'security-sensitive-field-autocomplete-misconfig',
      'security-unpinned-cdn-latest-version',
      'security-jsonp-callback-injection-risk',
      'security-exposed-html-comments-internals',
      'security-webrtc-or-geolocation-auto-invoke',
      'security-external-module-script-without-crossorigin',
      'security-inline-svg-script-or-event-handler',
      'security-unbounded-post-text-input',
      'security-unprompted-notification-or-insecure-sw',
      'security-inline-credentials-in-data-attributes',
    ],
    run: (ctx) =>
      analyzeSecurityFrontendRules(ctx.doc, ctx.win, ctx.auditableElements, ctx.sharedCounter),
  },
  {
    id: 'content-language-mismatch',
    category: 'screen-reader',
    isFastModeEligible: true,
    ruleIds: ['html-lang-content-mismatch'],
    run: (ctx) => analyzeContentLanguageMismatch(ctx.doc, ctx.win, ctx.sharedCounter),
  },
  {
    id: 'ui-color-distinction',
    category: 'contrast',
    isFastModeEligible: true,
    ruleIds: ['ui-state-color-only-distinction'],
    run: (ctx) =>
      analyzeUiColorOnlyDistinction(ctx.doc, ctx.win, ctx.auditableElements, ctx.sharedCounter),
  },
  {
    id: 'wcag-aaa',
    category: 'multi',
    isAaaOnly: true,
    isFastModeEligible: false,
    ruleIds: [
      'contrast-enhanced-aaa',
      'target-size-enhanced-aaa',
      'section-headings-missing-aaa',
      'abbreviation-expansion-missing-aaa',
      'reading-level-complex-aaa',
      'focus-appearance-aaa',
      'timeout-data-loss-warning-missing-aaa',
      'purpose-not-programmatically-determinable-aaa',
      'auth-cognitive-test-no-exception-aaa',
      'web-visual-presentation-aaa',
      'video-sign-language-missing-aaa',
      'breadcrumb-missing-current-page',
      'focus-partially-obscured-aaa',
      'unsolicited-interruptive-popup',
      'concurrent-input-locked-aaa',
      'context-change-on-request-aaa',
      'unusual-words-without-glossary-aaa',
      'contextual-help-missing-aaa',
      'link-purpose-link-only-aaa',
      'reauthentication-data-loss-aaa',
      'background-audio-not-controllable-aaa',
    ],
    run: (ctx) =>
      analyzeWcagAaaRules(
        ctx.doc,
        ctx.win,
        ctx.auditableElements,
        ctx.contrastMeasurements,
        ctx.sharedCounter,
        ctx.options,
      ),
  },
];

/**
 * Avalia se um analisador deve ser pulado com base em AAA, modo rápido, categorias,
 * `onlyRuleIds` ou quando todas as suas regras foram ignoradas em `ignoredRuleIds`.
 */
export function evaluateAnalyzerSkipReason(
  def: Pick<AnalyzerDefinition, 'category' | 'ruleIds' | 'isAaaOnly' | 'isFastModeEligible'>,
  options: AuditRunOptions | undefined,
  ignoredRules: ReadonlySet<string>,
  onlyRuleIdsSet?: ReadonlySet<string>,
): string | undefined {
  const aaaEnabled = Boolean(options?.includeAAA) || options?.profile === 'wcag22-aaa';
  if (def.isAaaOnly && !aaaEnabled) {
    return 'aaa-disabled';
  }
  if (def.category === 'usability' && options?.includeUsability === false) {
    return 'usability-disabled';
  }
  if (def.category === 'security' && options?.includeSecurity === false) {
    return 'security-disabled';
  }
  if (options?.fastMode && def.isFastModeEligible === false) {
    return 'fast-mode';
  }
  if (
    options?.onlyCategories &&
    options.onlyCategories.length > 0 &&
    def.category !== 'multi' &&
    !options.onlyCategories.includes(def.category)
  ) {
    return 'category-filter';
  }
  if (onlyRuleIdsSet && onlyRuleIdsSet.size > 0) {
    const hasMatch = def.ruleIds.some((id) => onlyRuleIdsSet.has(id));
    if (!hasMatch) {
      return 'only-rules-filter';
    }
  }
  if (
    ignoredRules.size > 0 &&
    def.ruleIds.length > 0 &&
    def.ruleIds.every((id) => ignoredRules.has(id))
  ) {
    return 'all-rules-ignored';
  }
  return undefined;
}
