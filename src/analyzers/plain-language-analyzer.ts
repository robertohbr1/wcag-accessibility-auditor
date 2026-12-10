import { collectAuditableElements } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isHiddenFromScreenReader,
  isVisuallyClippedSrOnly,
} from '../dom/element-inspector';
import {
  AuditIssue,
  AuditRunOptions,
  PlainLanguageFinding,
  PlainLanguageFindingKind,
} from '../types/audit';
import { analyzeAmbiguousText } from './ambiguous-text-rules';
import { analyzeGenderNeutralText } from './gender-neutral-rules';
import { analyzeSensoryCharacteristics } from './sensory-characteristics-rule';
import {
  COMMON_ABBREVIATIONS_ALLOWLIST,
  COMPLEX_EXPRESSION_REPLACEMENTS,
  computePortugueseFleschScore,
  KNOWN_ACRONYM_EXPANSIONS,
  preserveWordCasing,
} from './plain-language-lexicon';

const SKIPPED_TEXT_TAGS = new Set([
  'script',
  'style',
  'noscript',
  'svg',
  'code',
  'pre',
  'kbd',
  'samp',
  'var',
  'input',
  'textarea',
  'select',
  'option',
  'datalist',
  'template',
]);

const PROSE_BLOCK_TAGS = new Set([
  'p',
  'li',
  'dd',
  'dt',
  'blockquote',
  'figcaption',
  'caption',
  'td',
  'th',
  'label',
  'legend',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'button',
  'a',
  'summary',
]);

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
const ACRONYM_PATTERN = /(?<![\p{L}\p{N}_])([A-Z]{3,6})(?![\p{L}\p{N}_])/gu;
const SAFE_SENTENCE_BREAK_PATTERN =
  /(?:;\s+|,\s+(?=bem como\b|sendo que\b|uma vez que\b|visto que\b|portanto\b|entretanto\b|contudo\b|todavia\b))/giu;

export interface PlainLanguageAuditResult {
  issues: AuditIssue[];
  findings: PlainLanguageFinding[];
}

function hasDirectReadableText(element: Element): boolean {
  return Array.from(element.childNodes).some(
    (node) => node.nodeType === 3 && Boolean((node.textContent || '').trim()),
  );
}

function hasProseBlockDescendant(element: Element): boolean {
  for (const child of Array.from(element.children)) {
    const tag = child.tagName.toLowerCase();
    const role = (child.getAttribute('role') || '').trim().toLowerCase();
    if (PROSE_BLOCK_TAGS.has(tag) || role === 'alert' || role === 'status') {
      return true;
    }
    if (hasProseBlockDescendant(child)) {
      return true;
    }
  }
  return false;
}

function hasAlreadyEvaluatedAncestor(element: Element, evaluated: Set<Element>): boolean {
  let cursor = element.parentElement;
  while (cursor !== null) {
    if (evaluated.has(cursor)) {
      return true;
    }
    cursor = cursor.parentElement;
  }
  return false;
}

function isEligibleTextBlock(element: Element, evaluated: Set<Element>): boolean {
  const tag = element.tagName.toLowerCase();
  if (SKIPPED_TEXT_TAGS.has(tag) || hasAlreadyEvaluatedAncestor(element, evaluated)) {
    return false;
  }

  const role = (element.getAttribute('role') || '').trim().toLowerCase();
  const isProseTag = PROSE_BLOCK_TAGS.has(tag) || role === 'alert' || role === 'status';
  if (isProseTag) {
    // Se um container (ex.: <li>) só encapsula outro bloco sem texto próprio, delega ao filho
    return hasDirectReadableText(element) || !hasProseBlockDescendant(element);
  }

  return hasDirectReadableText(element) && !hasProseBlockDescendant(element);
}

function collectDocumentExplainedAcronyms(doc: Document): Set<string> {
  const explained = new Set<string>();
  const bodyText = doc.body?.textContent || '';
  for (const match of bodyText.matchAll(/\(([A-Z]{2,6})\)/g)) {
    explained.add(match[1]);
  }
  for (const abbr of Array.from(doc.querySelectorAll('abbr[title]'))) {
    const code = (abbr.textContent || '').trim().toUpperCase();
    if (code) {
      explained.add(code);
    }
  }
  return explained;
}

function breakLongSentences(text: string): string {
  return text
    .replace(SAFE_SENTENCE_BREAK_PATTERN, '. ')
    .replace(/\.\s+([\p{Ll}])/gu, (_m, ch: string) => {
      return `. ${ch.toUpperCase()}`;
    });
}

function evaluateSimpleLanguage(
  text: string,
  docExplainedAcronyms: Set<string>,
): { isComplex: boolean; suggestedText: string; reasons: string[]; readabilityScore: number } {
  const words = text.match(/[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*/gu) || [];
  const wordCount = words.length;
  const readabilityScore = computePortugueseFleschScore(text);
  const reasons: string[] = [];
  let suggested = text;

  const replacedLabels: string[] = [];
  for (const rule of COMPLEX_EXPRESSION_REPLACEMENTS) {
    if (!rule.pattern.test(suggested)) {
      continue;
    }
    rule.pattern.lastIndex = 0;
    suggested = suggested.replace(rule.pattern, (match) =>
      preserveWordCasing(match, rule.replacement),
    );
    replacedLabels.push(rule.label);
  }
  if (replacedLabels.length > 0) {
    reasons.push(
      `Termo(s) técnico(s)/jurídico(s) pouco acessíveis para não especialistas: ${replacedLabels.slice(0, 3).join(', ')}.`,
    );
  }

  if (wordCount >= 2 && text !== text.toUpperCase()) {
    const seenInBlock = new Set<string>();
    const unexplainedAcronyms: string[] = [];
    suggested = suggested.replace(ACRONYM_PATTERN, (acronym) => {
      if (
        COMMON_ABBREVIATIONS_ALLOWLIST.has(acronym) ||
        ROMAN_NUMERALS.has(acronym) ||
        docExplainedAcronyms.has(acronym) ||
        seenInBlock.has(acronym)
      ) {
        return acronym;
      }
      seenInBlock.add(acronym);
      unexplainedAcronyms.push(acronym);
      return KNOWN_ACRONYM_EXPANSIONS[acronym] || `${acronym} (explicar sigla)`;
    });
    if (unexplainedAcronyms.length > 0) {
      reasons.push(`Sigla(s) sem explicação por extenso: ${unexplainedAcronyms.join(', ')}.`);
    }
  }

  if (wordCount >= 2) {
    const sentences = text
      .split(/[.!?]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const maxSentenceWords = sentences.reduce((max, s) => {
      const count = (s.match(/[\p{L}\p{N}]+/gu) || []).length;
      return Math.max(max, count);
    }, 0);

    if (maxSentenceWords > 25) {
      reasons.push(
        `Frase longa com ${maxSentenceWords} palavras (recomendado até 25 palavras por frase).`,
      );
      suggested = breakLongSentences(suggested);
    }

    if (wordCount >= 18 && readabilityScore < 50) {
      reasons.push(`Índice de legibilidade Flesch PT-BR baixo (${readabilityScore}/100).`);
    }
  }

  if (reasons.length === 0) {
    return { isComplex: false, suggestedText: text, reasons: [], readabilityScore };
  }

  if (suggested === text) {
    suggested = `${text} [Sugestão: reescreva com frases mais curtas de até 25 palavras e termos cotidianos.]`;
  }

  return { isComplex: true, suggestedText: suggested, reasons, readabilityScore };
}

function buildIssueAndFinding(
  kind: PlainLanguageFindingKind,
  ruleId: string,
  wcagCriterion: string,
  wcagLevel: 'A' | 'AA' | 'AAA',
  title: string,
  reasons: string[],
  currentText: string,
  suggestedText: string,
  readabilityScore: number | undefined,
  element: Element,
  win: Window,
  counter: { value: number },
): { issue: AuditIssue; finding: PlainLanguageFinding } {
  counter.value += 1;
  const id = `lang-${kind}-${counter.value}`;
  const selector = buildUniqueSelector(element);
  const snippet = buildElementSnippet(element);
  const box = getElementBoundingBox(element, win);
  const description = reasons.join(' ');
  const recommendation = `Substitua a Versão Atual pela Versão Sugerida: "${suggestedText}"`;

  return {
    finding: {
      id,
      kind,
      ruleId,
      title,
      reasons,
      currentText,
      suggestedText,
      ...(readabilityScore !== undefined ? { readabilityScore } : {}),
      selector,
      snippet,
      box,
      elementRef: element,
    },
    issue: {
      id,
      ruleId,
      wcagCriterion,
      wcagLevel,
      category: 'plain-language',
      severity: 'warning',
      title,
      description,
      recommendation,
      fixExample: {
        before: currentText,
        after: suggestedText,
      },
      selector,
      snippet,
      box,
      elementRef: element,
    },
  };
}

/**
 * Audita blocos de texto visíveis quanto a Linguagem Simples (3.1.5 / 3.1.3 / 3.1.4),
 * linguagem sem gênero (sem gerar dubiedade) e textos dúbios.
 */
export function analyzePlainLanguage(
  doc: Document,
  win: Window,
  options?: AuditRunOptions,
): PlainLanguageAuditResult {
  const issues: AuditIssue[] = [];
  const findings: PlainLanguageFinding[] = [];
  const counter = { value: 0 };
  const evaluated = new Set<Element>();
  const docExplainedAcronyms = collectDocumentExplainedAcronyms(doc);

  const elements = collectAuditableElements(doc, {
    scopeRoot: options?.scopeRoot,
    excludedSelectors: options?.excludedSelectors,
  });

  for (const element of elements) {
    if (
      !isElementVisible(element, win) ||
      isHiddenFromScreenReader(element, win) ||
      isVisuallyClippedSrOnly(element, win) ||
      !isEligibleTextBlock(element, evaluated)
    ) {
      continue;
    }

    const rawText = (element.textContent || '').replace(/\s+/g, ' ').trim();
    if (!rawText) {
      continue;
    }
    evaluated.add(element);

    const simple = evaluateSimpleLanguage(rawText, docExplainedAcronyms);
    if (simple.isComplex) {
      const built = buildIssueAndFinding(
        'plain-language',
        'plain-language-complex-text',
        '3.1.5 / 3.1.3 / 3.1.4 Linguagem Simples',
        'AAA',
        'Texto fora do formato de Linguagem Simples',
        simple.reasons,
        rawText,
        simple.suggestedText,
        simple.readabilityScore,
        element,
        win,
        counter,
      );
      issues.push(built.issue);
      findings.push(built.finding);
    }

    const gender = analyzeGenderNeutralText(rawText);
    if (gender.hasSuggestion && gender.suggestedText !== rawText) {
      const built = buildIssueAndFinding(
        'gender-neutral',
        'gender-neutral-language',
        '3.1.5 Linguagem Sem Gênero',
        'AAA',
        'Sugestão de linguagem sem gênero (masculino genérico)',
        gender.reasons,
        rawText,
        gender.suggestedText,
        undefined,
        element,
        win,
        counter,
      );
      issues.push(built.issue);
      findings.push(built.finding);
    }

    const ambiguous = analyzeAmbiguousText(rawText);
    if (ambiguous.isAmbiguous && ambiguous.suggestedText !== rawText) {
      const built = buildIssueAndFinding(
        'ambiguous-text',
        'ambiguous-text-clarity',
        '3.1.5 Clareza e Texto Sem Dubiedade',
        'AAA',
        'Texto dúbio ou vago detectado',
        ambiguous.reasons,
        rawText,
        ambiguous.suggestedText,
        undefined,
        element,
        win,
        counter,
      );
      issues.push(built.issue);
      findings.push(built.finding);
    }

    const sensory = analyzeSensoryCharacteristics(rawText);
    if (sensory.hasSensoryReference && sensory.suggestedText !== rawText) {
      const built = buildIssueAndFinding(
        'ambiguous-text',
        'sensory-characteristics-instruction',
        '1.3.3 Características Sensoriais',
        'A',
        'Instrução baseada apenas em características sensoriais',
        sensory.reasons,
        rawText,
        sensory.suggestedText,
        undefined,
        element,
        win,
        counter,
      );
      issues.push(built.issue);
      findings.push(built.finding);
    }
  }

  return { issues, findings };
}
