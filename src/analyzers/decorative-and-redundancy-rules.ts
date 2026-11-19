import { computeAccessibleName } from '../dom/accessible-name';
import { isElementNode } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isHiddenFromScreenReader,
} from '../dom/element-inspector';
import { AuditIssue } from '../types/audit';

export const PUA_CHAR_PATTERN = /[\uE000-\uF8FF]/;
const ICON_FONT_CLASS_PATTERN =
  /\b(fa|fas|far|fab|fal|fad|fa-[a-z0-9-]+|bi|bi-[a-z0-9-]+|ri-[a-z0-9-]+|mdi|mdi-[a-z0-9-]+|glyphicon|material-icons|material-symbols(?:-outlined|-rounded|-sharp)?|icon-[a-z0-9-]+)\b/i;
const SEPARATOR_LEAF_TAGS = new Set(['span', 'li', 'i', 'div', 'b', 'small']);
const SEPARATOR_SYMBOL_PATTERN = /^[|/\\•·»«›‹→>–—\-*]{1,3}$/;
const TITLE_CHECK_SELECTOR =
  'a[href], button, [role="button"], [role="link"], img[alt], input, select, textarea';

/**
 * Indica se o elemento declara classes típicas de bibliotecas de icon fonts (Font Awesome, Material Icons, Bootstrap Icons etc.).
 */
export function hasIconFontClass(element: Element): boolean {
  const classAttr = element.getAttribute('class') || '';
  return ICON_FONT_CLASS_PATTERN.test(classAttr);
}

function normalizeSimpleText(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().toLowerCase();
}

function collectNonHiddenTextOutsideElement(root: Element, excluded: Element | null): string {
  const chunks: string[] = [];
  const walk = (node: Node): void => {
    if (node === excluded) {
      return;
    }
    if (node.nodeType === 3) {
      if (node.textContent) {
        chunks.push(node.textContent);
      }
      return;
    }
    if (!isElementNode(node) || node.getAttribute('aria-hidden') === 'true') {
      return;
    }
    const tag = node.tagName.toLowerCase();
    if (tag === 'script' || tag === 'style') {
      return;
    }
    for (const child of Array.from(node.childNodes)) {
      walk(child);
    }
  };
  walk(root);
  return chunks.join(' ').replace(/\s+/g, ' ').trim();
}

function checkDecorativeSvg(
  element: Element,
  doc: Document,
  win: Window,
  issueCounter: { value: number },
): AuditIssue | null {
  if (element.tagName.toLowerCase() !== 'svg') {
    return null;
  }
  const role = (element.getAttribute('role') || '').trim().toLowerCase();
  if (
    role === 'img' ||
    element.hasAttribute('aria-label') ||
    element.hasAttribute('aria-labelledby')
  ) {
    return null;
  }
  const titleEl = element.querySelector(':scope > title');
  if (titleEl && (titleEl.textContent || '').trim()) {
    return null;
  }

  const interactiveHost = element.closest('button, a[href], [role="button"], [role="link"]');
  if (!interactiveHost || !computeAccessibleName(interactiveHost, doc)) {
    return null;
  }

  issueCounter.value += 1;
  return {
    id: `sr-dec-svg-${issueCounter.value}`,
    ruleId: 'decorative-svg-missing-aria-hidden',
    wcagCriterion: '1.1.1 Conteúdo Não Textual',
    wcagLevel: 'A',
    category: 'screen-reader',
    severity: 'warning',
    title: 'Ícone <svg> decorativo sem aria-hidden="true"',
    description:
      'Este <svg> acompanha um controle que já possui nome acessível e pode gerar leitura extra ou ruído no leitor de tela.',
    recommendation:
      'Adicione aria-hidden="true" focusable="false" ao <svg> se ele for apenas visual/decorativo.',
    selector: buildUniqueSelector(element),
    snippet: buildElementSnippet(element),
    box: getElementBoundingBox(element, win),
    elementRef: element,
  };
}

function checkIconFontCandidate(
  element: Element,
  doc: Document,
  win: Window,
  issueCounter: { value: number },
): AuditIssue | null {
  const tag = element.tagName.toLowerCase();
  if (tag !== 'i' && tag !== 'span') {
    return null;
  }
  const role = (element.getAttribute('role') || '').trim().toLowerCase();
  if (
    role === 'img' ||
    element.hasAttribute('aria-label') ||
    element.hasAttribute('aria-labelledby')
  ) {
    return null;
  }

  const rawText = (element.textContent || '').trim();
  const hasPua = PUA_CHAR_PATTERN.test(rawText);
  const hasIconClass = hasIconFontClass(element);
  if (!hasPua && !hasIconClass) {
    return null;
  }

  const host = element.closest(
    'button, a[href], [role="button"], [role="link"], h1, h2, h3, h4, h5, h6',
  );
  if (!hasPua) {
    if (!host) {
      return null;
    }
    const hostName = computeAccessibleName(host, doc);
    const hasExplicitLabel =
      host.hasAttribute('aria-label') || host.hasAttribute('aria-labelledby');
    const hostOtherText = collectNonHiddenTextOutsideElement(host, element);
    if (!hostName || (!hasExplicitLabel && !hostOtherText)) {
      return null;
    }
  } else if (host && !computeAccessibleName(host, doc)) {
    return null;
  }

  issueCounter.value += 1;
  return {
    id: `sr-dec-icon-${issueCounter.value}`,
    ruleId: 'icon-font-missing-aria-hidden',
    wcagCriterion: '1.1.1 Conteúdo Não Textual',
    wcagLevel: 'A',
    category: 'screen-reader',
    severity: 'warning',
    title: 'Ícone de fonte candidato a aria-hidden="true"',
    description:
      'Ícones tipográficos ou caracteres PUA sem aria-hidden="true" podem ser pronunciados como caracteres estranhos ou ligaduras pelo leitor de tela.',
    recommendation:
      'Adicione aria-hidden="true" ao elemento do ícone quando houver texto ou aria-label descrevendo o componente.',
    selector: buildUniqueSelector(element),
    snippet: buildElementSnippet(element),
    box: getElementBoundingBox(element, win),
    elementRef: element,
  };
}

function isAdjacentToInteractiveSibling(element: Element): boolean {
  const siblings = [element.previousElementSibling, element.nextElementSibling];
  return siblings.some((sib) =>
    Boolean(sib && sib.matches('a[href], button, [role="button"], [role="link"]')),
  );
}

function checkDecorativeSeparator(
  element: Element,
  win: Window,
  issueCounter: { value: number },
): AuditIssue | null {
  const tag = element.tagName.toLowerCase();
  if (!SEPARATOR_LEAF_TAGS.has(tag) || element.children.length > 0) {
    return null;
  }
  const trimmed = (element.textContent || '').trim();
  if (!SEPARATOR_SYMBOL_PATTERN.test(trimmed)) {
    return null;
  }

  const inNavContext = Boolean(
    element.closest(
      'nav, header, footer, ol, ul, [role="navigation"], [aria-label*="breadcrumb" i]',
    ),
  );
  if (!inNavContext && !isAdjacentToInteractiveSibling(element)) {
    return null;
  }

  issueCounter.value += 1;
  return {
    id: `sr-dec-sep-${issueCounter.value}`,
    ruleId: 'decorative-separator-missing-aria-hidden',
    wcagCriterion: '1.3.1 Informações e Relações',
    wcagLevel: 'A',
    category: 'screen-reader',
    severity: 'warning',
    title: `Separador visual ("${trimmed}") sem aria-hidden="true"`,
    description:
      'Separadores simbólicos em menus ou breadcrumbs são lidos em voz alta repetidamente se não forem ocultados dos leitores de tela.',
    recommendation: `Adicione aria-hidden="true" ao elemento separador "${trimmed}".`,
    selector: buildUniqueSelector(element),
    snippet: buildElementSnippet(element),
    box: getElementBoundingBox(element, win),
    elementRef: element,
  };
}

function hasExplicitOrWrappingLabel(element: Element, doc: Document): boolean {
  if (element.closest('label')) {
    return true;
  }
  if (!element.id) {
    return false;
  }
  return Array.from(doc.querySelectorAll('label[for]')).some(
    (label) => label.getAttribute('for') === element.id,
  );
}

function hasNonTitleNameSource(element: Element, doc: Document): boolean {
  if ((element.getAttribute('aria-labelledby') || '').trim()) {
    return true;
  }
  if ((element.getAttribute('aria-label') || '').trim()) {
    return true;
  }
  const tag = element.tagName.toLowerCase();
  if (tag === 'input' || tag === 'select' || tag === 'textarea') {
    const inputType = ((element as HTMLInputElement).type || '').toLowerCase();
    const hasButtonValue =
      tag === 'input' &&
      (inputType === 'submit' || inputType === 'button' || inputType === 'reset') &&
      Boolean((element.getAttribute('value') || '').trim());
    return hasButtonValue || hasExplicitOrWrappingLabel(element, doc);
  }
  const hasNamedMedia = Boolean(
    element.querySelector('img[alt]:not([alt=""]), svg > title, [aria-label]'),
  );
  if (hasNamedMedia) {
    return true;
  }
  return Boolean(collectNonHiddenTextOutsideElement(element, null));
}

function resolvePrimaryLabelExcludingTitle(element: Element, doc: Document): string {
  if (element.tagName.toLowerCase() === 'img') {
    return normalizeSimpleText(element.getAttribute('alt') || '');
  }
  if (!hasNonTitleNameSource(element, doc)) {
    return '';
  }
  return normalizeSimpleText(computeAccessibleName(element, doc));
}

function checkRedundantTitle(
  element: Element,
  doc: Document,
  win: Window,
  issueCounter: { value: number },
): AuditIssue | null {
  if (!element.matches(TITLE_CHECK_SELECTOR)) {
    return null;
  }
  const rawTitle = element.getAttribute('title');
  const normalizedTitle = normalizeSimpleText(rawTitle || '');
  if (!normalizedTitle) {
    return null;
  }

  const primaryName = resolvePrimaryLabelExcludingTitle(element, doc);
  if (!primaryName || primaryName !== normalizedTitle) {
    return null;
  }

  issueCounter.value += 1;
  return {
    id: `sr-title-dup-${issueCounter.value}`,
    ruleId: 'redundant-title-attribute',
    wcagCriterion: '4.1.2 Nome, Função e Valor',
    wcagLevel: 'A',
    category: 'screen-reader',
    severity: 'warning',
    title: 'Atributo title duplica o nome acessível do elemento',
    description: `O atributo title="${rawTitle?.trim()}" repete exatamente o texto/rótulo já anunciado, fazendo alguns leitores de tela falarem o conteúdo duas vezes.`,
    recommendation:
      'Remova o atributo title redundante ou use-o apenas para informação complementar.',
    selector: buildUniqueSelector(element),
    snippet: buildElementSnippet(element),
    box: getElementBoundingBox(element, win),
    elementRef: element,
  };
}

/**
 * Identifica elementos decorativos candidatos a `aria-hidden="true"` (SVGs, icon fonts, separadores)
 * e atributos `title` redundantes que causam leitura duplicada em leitores de tela.
 */
export function analyzeDecorativeAndRedundancyRules(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const element of elements) {
    if (!isElementVisible(element, win) || isHiddenFromScreenReader(element, win)) {
      continue;
    }

    const svgIssue = checkDecorativeSvg(element, doc, win, issueCounter);
    if (svgIssue) {
      issues.push(svgIssue);
      continue;
    }

    const iconIssue = checkIconFontCandidate(element, doc, win, issueCounter);
    if (iconIssue) {
      issues.push(iconIssue);
      continue;
    }

    const sepIssue = checkDecorativeSeparator(element, win, issueCounter);
    if (sepIssue) {
      issues.push(sepIssue);
      continue;
    }

    const titleIssue = checkRedundantTitle(element, doc, win, issueCounter);
    if (titleIssue) {
      issues.push(titleIssue);
    }
  }

  return issues;
}
