/**
 * Regras que editores de conteúdo / publicadores de CMS conseguem corrigir diretamente
 * sem alterar código-fonte (textos alternativos, títulos, links, linguagem, tabelas, anexos e legendas).
 */
export const CONTENT_EDITOR_RULE_IDS: ReadonlySet<string> = new Set([
  'img-alt-missing',
  'img-alt-quality-suspect',
  'role-img-name-missing',
  'image-of-text-suspect',
  'document-title-missing',
  'page-missing-h1',
  'heading-empty',
  'heading-order-skip',
  'heading-or-label-not-descriptive',
  'section-headings-missing-aaa',
  'link-generic-text',
  'link-new-window-without-warning',
  'link-same-text-different-href',
  'link-purpose-link-only-aaa',
  'linked-document-missing-format-notice',
  'media-captions-missing',
  'media-audio-description-missing',
  'media-track-invalid-or-empty',
  'live-media-missing-captions',
  'video-sign-language-missing-aaa',
  'caption-file-invalid-or-empty',
  'caption-reading-speed-excessive',
  'caption-cue-too-many-lines',
  'caption-missing-non-speech-or-speaker',
  'plain-language-complex-text',
  'gender-neutral-language',
  'ambiguous-text-clarity',
  'sensory-characteristics-instruction',
  'abbreviation-expansion-missing-aaa',
  'reading-level-complex-aaa',
  'unusual-words-without-glossary-aaa',
  'inline-foreign-language-unmarked',
  'table-missing-headers',
  'table-complex-missing-scope',
  'fake-list-detected',
  'fake-heading-detected',
  'usability-generic-error-message',
  'usability-unhelpful-empty-search',
  'usability-broken-internal-anchor',
  'usability-broken-link-http',
  'usability-inconsistent-action-terminology',
  'pdf-untagged-structure',
  'pdf-lang-missing',
  'pdf-title-missing',
  'pdf-figure-alt-missing',
  'pdf-scanned-no-text-layer',
  'office-title-missing',
  'office-lang-missing',
  'office-image-alt-missing',
  'office-generic-link-text',
  'office-pptx-slide-title-missing',
  'office-xlsx-generic-sheet-name',
]);

/**
 * Retorna `true` quando a regra pode ser corrigida por um editor de conteúdo no CMS.
 */
export function isContentEditorRule(ruleId: string): boolean {
  return CONTENT_EDITOR_RULE_IDS.has(ruleId);
}

/**
 * Retorna a lista canônica de IDs de regras voltadas a editores de conteúdo (CMS).
 */
export function getContentEditorRuleIds(): string[] {
  return Array.from(CONTENT_EDITOR_RULE_IDS);
}
