import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isHiddenFromScreenReader,
  isInactiveUiComponent,
  isVisuallyClippedSrOnly,
} from '../dom/element-inspector';
import { AuditIssue, AuditRunOptions, ContrastMeasurement } from '../types/audit';
import { tryParseCssColor } from './color-math';
import { suggestAccessibleForegroundColor } from './color-suggestions';
import { checkWebVisualPresentationAaa } from './css-layout-order-rules';
import { checkVideoSignLanguageAaa } from './dataviz-and-portal-rules';
import { isInlineProseLink } from './link-distinction-rule';
import { checkMobileAndCognitiveAaaRules } from './mobile-and-cognitive-rules';
import {
  COMMON_ABBREVIATIONS_ALLOWLIST,
  computePortugueseFleschScore,
} from './plain-language-lexicon';
import { checkFocusAppearanceAaa } from './safety-and-preferences-rules';
import {
  checkAccessibleAuthEnhancedAaa,
  checkProgrammaticPurposeAaa,
  checkTimeoutDataLossWarningAaa,
} from './wcag-aaa-cognitive-rules';
import { analyzeWcagAaaExtraRules } from './wcag-aaa-extra-rules';

const AAA_TARGET_SELECTOR =
  'a[href], button, input:not([type="hidden"]), select, summary, [role="button"], [role="link"], [role="checkbox"], [role="radio"], [role="tab"], [role="switch"]';
const AAA_MIN_TARGET_PX = 44;
const SECTION_CONTAINER_SELECTOR = 'main, section, article';
const ACRONYM_PATTERN = /(?<![\p{L}\p{N}_])([A-Z]{3,6})(?![\p{L}\p{N}_])/gu;
const ROMAN_NUMERALS = new Set([
  'III',
  'IV',
  'VI',
  'VII',
  'VIII',
  'IX',
  'XI',
  'XII',
  'XIV',
  'XV',
  'XVI',
  'XX',
  'XXI',
]);

function checkEnhancedContrastAaa(
  measurements: ContrastMeasurement[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const m of measurements) {
    if (m.needsManualReview || m.sourceType === 'placeholder' || !m.passed) {
      continue;
    }
    const requiredAaa = m.isLargeText ? 4.5 : 7.0;
    if (m.contrastRatio >= requiredAaa) {
      continue;
    }

    const fgColor = tryParseCssColor(m.foregroundHex);
    const bgColor = tryParseCssColor(m.backgroundHex);
    const suggestion =
      fgColor && bgColor ? suggestAccessibleForegroundColor(fgColor, bgColor, requiredAaa) : null;

    issueCounter.value += 1;
    issues.push({
      id: `aaa-contrast-${issueCounter.value}`,
      ruleId: 'contrast-enhanced-aaa',
      wcagCriterion: '1.4.6 Contraste (Aprimorado)',
      wcagLevel: 'AAA',
      category: 'contrast',
      severity: 'warning',
      title: `Contraste AAA insuficiente (${m.contrastRatio.toFixed(2)}:1 — recomendado ${requiredAaa.toFixed(1)}:1)`,
      description: `O texto "${m.textSample.slice(0, 45)}" atinge o nível AA, mas fica abaixo do nível aprimorado AAA (${requiredAaa.toFixed(1)}:1 para ${m.isLargeText ? 'texto grande' : 'texto normal'}).`,
      recommendation: suggestion
        ? `Ajuste a cor do texto de ${m.foregroundHex} para ${suggestion.hex} (atinge ${suggestion.contrastRatio.toFixed(2)}:1 sobre ${m.backgroundHex}).`
        : `Ajuste a cor do texto (${m.foregroundHex}) ou fundo (${m.backgroundHex}) para atingir pelo menos ${requiredAaa.toFixed(1)}:1.`,
      ...(suggestion ? { suggestedColorHex: suggestion.hex } : {}),
      selector: m.elementSelector,
      snippet: m.elementSnippet,
      box: m.box,
      elementRef: m.elementRef,
    });
  }

  return issues;
}

function checkEnhancedTargetSizeAaa(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const el of elements) {
    if (
      !el.matches(AAA_TARGET_SELECTOR) ||
      !isElementVisible(el, win) ||
      isInactiveUiComponent(el)
    ) {
      continue;
    }
    if (isInlineProseLink(el)) {
      continue;
    }
    const box = getElementBoundingBox(el, win);
    if (box.width <= 0 || box.height <= 0) {
      continue;
    }
    if (box.width >= AAA_MIN_TARGET_PX && box.height >= AAA_MIN_TARGET_PX) {
      continue;
    }

    const w = Math.round(box.width);
    const h = Math.round(box.height);
    issueCounter.value += 1;
    issues.push({
      id: `aaa-target-${issueCounter.value}`,
      ruleId: 'target-size-enhanced-aaa',
      wcagCriterion: '2.5.5 Tamanho do Alvo (Aprimorado)',
      wcagLevel: 'AAA',
      category: 'keyboard',
      severity: 'warning',
      title: `Alvo interativo menor que 44×44px (${w}×${h}px — AAA)`,
      description: `O controle mede ${w}×${h}px, abaixo dos 44×44px recomendados pelo critério WCAG 2.5.5 (Nível AAA) para usuários com mobilidade reduzida ou telas sensíveis ao toque.`,
      recommendation:
        'Expanda min-width e min-height (ou padding) do controle para pelo menos 44×44px.',
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box,
      elementRef: el,
    });
  }

  return issues;
}

function checkSectionHeadingsAaa(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const el of elements) {
    if (
      !el.matches(SECTION_CONTAINER_SELECTOR) ||
      !isElementVisible(el, win) ||
      isHiddenFromScreenReader(el, win)
    ) {
      continue;
    }
    if (el.querySelector('h1, h2, h3, h4, h5, h6, [role="heading"]')) {
      continue;
    }
    const paragraphs = el.querySelectorAll('p').length;
    const words = ((el.textContent || '').match(/[\p{L}\p{N}]+/gu) || []).length;
    if (paragraphs < 3 && words < 180) {
      continue;
    }

    const tag = el.tagName.toLowerCase();
    issueCounter.value += 1;
    issues.push({
      id: `aaa-sec-heading-${issueCounter.value}`,
      ruleId: 'section-headings-missing-aaa',
      wcagCriterion: '2.4.10 Cabeçalhos de Seção',
      wcagLevel: 'AAA',
      category: 'screen-reader',
      severity: 'warning',
      title: `Seção extensa <${tag}> sem cabeçalho estrutural (2.4.10 AAA)`,
      description: `O bloco <${tag}> possui ${words} palavras (${paragraphs} parágrafos) sem nenhum título <h2>–<h6> para estruturar a leitura.`,
      recommendation:
        'Divida o conteúdo em subseções com cabeçalhos descritivos (<h2>–<h6>) que resumam cada bloco.',
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box: getElementBoundingBox(el, win),
      elementRef: el,
    });
  }

  return issues;
}

function checkAbbreviationsAaa(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const explainedInDoc = new Set<string>();
  const bodyText = doc.body?.textContent || '';
  for (const match of bodyText.matchAll(/\(([A-Z]{2,6})\)/g)) {
    explainedInDoc.add(match[1]);
  }
  for (const abbr of Array.from(doc.querySelectorAll('abbr[title]'))) {
    const code = (abbr.textContent || '').trim().toUpperCase();
    if (code && (abbr.getAttribute('title') || '').trim()) {
      explainedInDoc.add(code);
    }
  }

  const flaggedCodes = new Set<string>();
  for (const el of elements) {
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }
    const tag = el.tagName.toLowerCase();
    if (tag === 'abbr') {
      const title = (el.getAttribute('title') || '').trim();
      const abbrText = (el.textContent || '').trim();
      if (!title && abbrText) {
        issueCounter.value += 1;
        issues.push({
          id: `aaa-abbr-empty-${issueCounter.value}`,
          ruleId: 'abbreviation-expansion-missing-aaa',
          wcagCriterion: '3.1.4 Abreviações',
          wcagLevel: 'AAA',
          category: 'plain-language',
          severity: 'warning',
          title: `Tag <abbr> para "${abbrText}" sem atributo title explicativo`,
          description:
            'Elementos <abbr> devem fornecer a forma expandida da sigla/abreviação no atributo title ou no texto adjacente.',
          recommendation: `Adicione title="Forma por extenso de ${abbrText}" à tag <abbr>.`,
          selector: buildUniqueSelector(el),
          snippet: buildElementSnippet(el),
          box: getElementBoundingBox(el, win),
          elementRef: el,
        });
      }
      continue;
    }

    if (tag !== 'p' && tag !== 'li' && tag !== 'td' && tag !== 'dd') {
      continue;
    }
    const rawText = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (!rawText || rawText === rawText.toUpperCase()) {
      continue;
    }

    const unknown: string[] = [];
    for (const m of rawText.matchAll(ACRONYM_PATTERN)) {
      const code = m[1];
      if (
        COMMON_ABBREVIATIONS_ALLOWLIST.has(code) ||
        ROMAN_NUMERALS.has(code) ||
        explainedInDoc.has(code) ||
        flaggedCodes.has(code)
      ) {
        continue;
      }
      flaggedCodes.add(code);
      unknown.push(code);
    }

    if (unknown.length > 0) {
      issueCounter.value += 1;
      issues.push({
        id: `aaa-abbr-${issueCounter.value}`,
        ruleId: 'abbreviation-expansion-missing-aaa',
        wcagCriterion: '3.1.4 Abreviações',
        wcagLevel: 'AAA',
        category: 'plain-language',
        severity: 'warning',
        title: `Sigla(s) sem expansão definida: ${unknown.join(', ')}`,
        description: `As siglas ${unknown.join(', ')} aparecem sem definição por extenso entre parênteses nem marcação <abbr title="..."> na página.`,
        recommendation:
          'Apresente o significado por extenso na primeira ocorrência ou utilize <abbr title="...">.',
        selector: buildUniqueSelector(el),
        snippet: buildElementSnippet(el),
        box: getElementBoundingBox(el, win),
        elementRef: el,
      });
    }
  }

  return issues;
}

function checkReadingLevelAaa(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const el of elements) {
    const tag = el.tagName.toLowerCase();
    if (tag !== 'p' && tag !== 'li' && tag !== 'blockquote') {
      continue;
    }
    if (
      !isElementVisible(el, win) ||
      isHiddenFromScreenReader(el, win) ||
      isVisuallyClippedSrOnly(el, win)
    ) {
      continue;
    }

    const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
    const words = text.match(/[\p{L}\p{N}]+/gu) || [];
    if (words.length < 40) {
      continue;
    }

    const flesch = computePortugueseFleschScore(text);
    const sentences = text
      .split(/[.!?]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const avgWordsPerSentence =
      sentences.length > 0 ? words.length / sentences.length : words.length;

    if (flesch >= 45 && avgWordsPerSentence <= 25) {
      continue;
    }

    issueCounter.value += 1;
    issues.push({
      id: `aaa-read-${issueCounter.value}`,
      ruleId: 'reading-level-complex-aaa',
      wcagCriterion: '3.1.5 Nível de Leitura',
      wcagLevel: 'AAA',
      category: 'plain-language',
      severity: 'warning',
      title: `Nível de leitura complexo (Flesch PT-BR ${flesch}/100, média ${Math.round(avgWordsPerSentence)} palavras/frase)`,
      description:
        'O bloco exige nível educacional avançado para compreensão rápida; recomenda-se texto mais direto (3.1.5 Nível de Leitura — AAA).',
      recommendation:
        'Divida frases acima de 25 palavras, prefira voz ativa e substitua termos técnicos por vocabulário cotidiano ou ofereça resumo simplificado.',
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box: getElementBoundingBox(el, win),
      elementRef: el,
    });
  }

  return issues;
}

/**
 * Executa regras seletivas do nível WCAG 2.2 AAA (`1.4.6`, `2.5.5`, `2.4.10`, `3.1.4` e `3.1.5`)
 * quando habilitado via `options.includeAAA` ou `options.profile === 'wcag22-aaa'`.
 */
export function analyzeWcagAaaRules(
  doc: Document,
  win: Window,
  elements: Element[],
  contrastMeasurements: ContrastMeasurement[],
  issueCounter: { value: number },
  options?: AuditRunOptions,
): AuditIssue[] {
  const enabled = Boolean(options?.includeAAA) || options?.profile === 'wcag22-aaa';
  if (!enabled) {
    return [];
  }

  return [
    ...checkEnhancedContrastAaa(contrastMeasurements, issueCounter),
    ...checkEnhancedTargetSizeAaa(win, elements, issueCounter),
    ...checkSectionHeadingsAaa(win, elements, issueCounter),
    ...checkAbbreviationsAaa(doc, win, elements, issueCounter),
    ...checkReadingLevelAaa(win, elements, issueCounter),
    ...checkFocusAppearanceAaa(doc, win, elements, issueCounter),
    ...checkTimeoutDataLossWarningAaa(win, elements, issueCounter),
    ...checkProgrammaticPurposeAaa(doc, win, elements, issueCounter),
    ...checkAccessibleAuthEnhancedAaa(doc, win, elements, issueCounter),
    ...checkWebVisualPresentationAaa(win, elements, issueCounter),
    ...checkVideoSignLanguageAaa(doc, win, elements, issueCounter),
    ...checkMobileAndCognitiveAaaRules(doc, win, elements, issueCounter),
    ...analyzeWcagAaaExtraRules(doc, win, elements, issueCounter),
  ];
}
