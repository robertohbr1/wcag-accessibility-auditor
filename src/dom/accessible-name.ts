import { findElementByIdInRoot, isElementNode } from './dom-traverser';

function isInsideSectioningContent(element: Element): boolean {
  return Boolean(element.closest('article, aside, nav, section'));
}

/**
 * Determina a função (role) explícita ou implícita WAI-ARIA de um elemento HTML.
 */
export function computeAccessibleRole(element: Element): string {
  const explicitRole = element.getAttribute('role');
  if (explicitRole) {
    const firstToken = explicitRole.trim().split(/\s+/)[0]?.toLowerCase();
    if (firstToken) {
      return firstToken;
    }
  }

  const tag = element.tagName.toLowerCase();
  switch (tag) {
    case 'a':
    case 'area':
      return element.hasAttribute('href') ? 'link' : tag;
    case 'button':
    case 'summary':
      return 'button';
    case 'select':
      return element.hasAttribute('multiple') ? 'listbox' : 'combobox';
    case 'textarea':
      return 'textbox';
    case 'input':
      return resolveInputRole((element as HTMLInputElement).type);
    case 'img':
      return element.getAttribute('alt') === '' ? 'presentation' : 'img';
    case 'h1':
    case 'h2':
    case 'h3':
    case 'h4':
    case 'h5':
    case 'h6':
      return 'heading';
    case 'nav':
      return 'navigation';
    case 'main':
      return 'main';
    case 'aside':
      return 'complementary';
    case 'header':
      return isInsideSectioningContent(element) ? 'header' : 'banner';
    case 'footer':
      return isInsideSectioningContent(element) ? 'footer' : 'contentinfo';
    case 'section':
      return element.hasAttribute('aria-label') || element.hasAttribute('aria-labelledby')
        ? 'region'
        : 'section';
    case 'form':
      return element.hasAttribute('aria-label') || element.hasAttribute('aria-labelledby')
        ? 'form'
        : 'form-unlabeled';
    case 'table':
      return 'table';
    default:
      return tag;
  }
}

function resolveInputRole(rawType: string): string {
  const type = (rawType || 'text').toLowerCase();
  if (type === 'button' || type === 'submit' || type === 'reset' || type === 'image') {
    return 'button';
  }
  if (type === 'checkbox') {
    return 'checkbox';
  }
  if (type === 'radio') {
    return 'radio';
  }
  if (type === 'range') {
    return 'slider';
  }
  if (type === 'number') {
    return 'spinbutton';
  }
  if (type === 'search') {
    return 'searchbox';
  }
  return 'textbox';
}

function collectSubtreeText(node: Node, doc: Document, visited: Set<Element>): string {
  if (node.nodeType === 3) {
    return node.textContent || '';
  }
  if (!isElementNode(node)) {
    return '';
  }
  if (node.getAttribute('aria-hidden') === 'true') {
    return '';
  }

  const tag = node.tagName.toLowerCase();
  if (tag === 'script' || tag === 'style' || tag === 'noscript') {
    return '';
  }
  if (tag === 'img' || tag === 'area') {
    return node.getAttribute('alt') || '';
  }
  if (tag === 'svg') {
    const svgAria = node.getAttribute('aria-label');
    if (svgAria) {
      return svgAria;
    }
    const svgTitle = node.querySelector(':scope > title');
    return svgTitle?.textContent || '';
  }

  const childAriaLabel = node.getAttribute('aria-label');
  if (childAriaLabel && childAriaLabel.trim()) {
    return childAriaLabel;
  }

  const parts: string[] = [];
  for (const child of Array.from(node.childNodes)) {
    const text = collectSubtreeText(child, doc, visited);
    if (text) {
      parts.push(text);
    }
  }
  return parts.join(' ');
}

function resolveLabelledByText(element: Element, doc: Document, visited: Set<Element>): string {
  const rawIds = element.getAttribute('aria-labelledby');
  if (!rawIds) {
    return '';
  }
  const tokens = rawIds.trim().split(/\s+/).filter(Boolean);
  const parts: string[] = [];

  for (const id of tokens) {
    const refElement = findElementByIdInRoot(element, id, doc);
    if (!refElement || visited.has(refElement)) {
      continue;
    }
    const labelText = computeAccessibleNameInternal(
      refElement,
      refElement.ownerDocument || doc,
      visited,
      true,
    );
    if (labelText) {
      parts.push(labelText);
    }
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

function resolveNativeFormLabel(element: Element, doc: Document, visited: Set<Element>): string {
  const tag = element.tagName.toLowerCase();
  if (tag === 'input') {
    const input = element as HTMLInputElement;
    const type = (input.type || 'text').toLowerCase();
    if (type === 'submit' || type === 'button' || type === 'reset') {
      const valueAttr = element.getAttribute('value');
      if (valueAttr !== null && valueAttr.trim()) {
        return valueAttr.trim();
      }
      if (type === 'submit') {
        return 'Submit';
      }
      if (type === 'reset') {
        return 'Reset';
      }
      return '';
    }
    if (type === 'image') {
      return (
        (element.getAttribute('alt') || '').trim() ||
        (element.getAttribute('value') || '').trim() ||
        (element.getAttribute('title') || '').trim()
      );
    }
  }

  if (element.id) {
    const rootNode = element.getRootNode();
    const queryRoot =
      rootNode && 'querySelectorAll' in rootNode
        ? (rootNode as Document | ShadowRoot)
        : element.ownerDocument || doc;
    const explicitLabels = Array.from(queryRoot.querySelectorAll('label[for]')).filter(
      (label) => label.getAttribute('for') === element.id,
    );
    if (explicitLabels.length > 0) {
      const texts = explicitLabels
        .map((label) => collectSubtreeText(label, doc, visited))
        .map((txt) => txt.replace(/\s+/g, ' ').trim())
        .filter(Boolean);
      if (texts.length > 0) {
        return texts.join(' ');
      }
    }
  }

  const wrappingLabel = element.closest('label');
  if (wrappingLabel) {
    const cloneParts: string[] = [];
    for (const child of Array.from(wrappingLabel.childNodes)) {
      if (child === element || (isElementNode(child) && child.contains(element))) {
        continue;
      }
      cloneParts.push(collectSubtreeText(child, doc, visited));
    }
    const wrappedText = cloneParts.join(' ').replace(/\s+/g, ' ').trim();
    if (wrappedText) {
      return wrappedText;
    }
  }

  return '';
}

function computeAccessibleNameInternal(
  element: Element,
  doc: Document,
  visited: Set<Element>,
  allowHiddenSubtree: boolean,
): string {
  if (visited.has(element)) {
    return '';
  }
  visited.add(element);

  if (!allowHiddenSubtree) {
    const labelledBy = resolveLabelledByText(element, doc, visited);
    if (labelledBy) {
      return labelledBy;
    }
  }

  const ariaLabel = element.getAttribute('aria-label');
  if (ariaLabel && ariaLabel.trim()) {
    return ariaLabel.replace(/\s+/g, ' ').trim();
  }

  const tag = element.tagName.toLowerCase();
  if (
    tag === 'input' ||
    tag === 'select' ||
    tag === 'textarea' ||
    tag === 'meter' ||
    tag === 'output' ||
    tag === 'progress'
  ) {
    const formLabel = resolveNativeFormLabel(element, doc, visited);
    if (formLabel) {
      return formLabel;
    }
    return (element.getAttribute('title') || '').replace(/\s+/g, ' ').trim();
  }

  if (tag === 'img' || tag === 'area') {
    const alt = element.getAttribute('alt');
    if (alt !== null) {
      return alt.replace(/\s+/g, ' ').trim();
    }
    return (element.getAttribute('title') || '').replace(/\s+/g, ' ').trim();
  }

  if (tag === 'fieldset') {
    const legend = element.querySelector(':scope > legend');
    if (legend) {
      return collectSubtreeText(legend, doc, visited).replace(/\s+/g, ' ').trim();
    }
  }

  if (tag === 'table') {
    const caption = element.querySelector(':scope > caption');
    if (caption) {
      return collectSubtreeText(caption, doc, visited).replace(/\s+/g, ' ').trim();
    }
  }

  if (tag === 'svg') {
    const svgTitle = element.querySelector(':scope > title');
    if (svgTitle?.textContent) {
      return svgTitle.textContent.replace(/\s+/g, ' ').trim();
    }
  }

  const subtreeText = collectSubtreeText(element, doc, visited).replace(/\s+/g, ' ').trim();
  if (subtreeText) {
    return subtreeText;
  }

  return (element.getAttribute('title') || '').replace(/\s+/g, ' ').trim();
}

/**
 * Calcula o Nome Acessível (Accessible Name) conforme prioridade WAI-ARIA / HTML-AAM.
 */
export function computeAccessibleName(element: Element, doc: Document): string {
  return computeAccessibleNameInternal(element, doc, new Set<Element>(), false);
}

export type AccessibleNameSource =
  | 'aria-labelledby'
  | 'aria-label'
  | 'label-for'
  | 'label-wrap'
  | 'alt'
  | 'legend'
  | 'caption'
  | 'svg-title'
  | 'subtree-text'
  | 'title'
  | 'none';

export interface AccessibleNameBreakdown {
  name: string;
  source: AccessibleNameSource;
  sourceDetail: string;
  visibleText: string;
  divergesFromVisibleText: boolean;
}

function normalizeForLabelComparison(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Explica a origem exata do Nome Acessível calculado (AccName 1.2) e sinaliza
 * divergências em relação ao texto visível (WCAG 2.5.3 Label in Name).
 */
export function computeAccessibleNameBreakdown(
  element: Element,
  doc: Document,
): AccessibleNameBreakdown {
  const visibleText = (element.textContent || '').replace(/\s+/g, ' ').trim();
  const buildResult = (
    name: string,
    source: AccessibleNameSource,
    sourceDetail: string,
  ): AccessibleNameBreakdown => {
    const normVisible = normalizeForLabelComparison(visibleText);
    const normName = normalizeForLabelComparison(name);
    const divergesFromVisibleText = Boolean(
      normVisible.length >= 2 && normName.length > 0 && !normName.includes(normVisible),
    );
    return { name, source, sourceDetail, visibleText, divergesFromVisibleText };
  };

  const labelledBy = resolveLabelledByText(element, doc, new Set<Element>());
  if (labelledBy) {
    const ids = (element.getAttribute('aria-labelledby') || '').trim();
    return buildResult(labelledBy, 'aria-labelledby', `aria-labelledby="${ids}"`);
  }

  const ariaLabel = element.getAttribute('aria-label');
  if (ariaLabel && ariaLabel.trim()) {
    return buildResult(ariaLabel.replace(/\s+/g, ' ').trim(), 'aria-label', 'atributo aria-label');
  }

  const tag = element.tagName.toLowerCase();
  if (
    tag === 'input' ||
    tag === 'select' ||
    tag === 'textarea' ||
    tag === 'meter' ||
    tag === 'output' ||
    tag === 'progress'
  ) {
    if (element.id) {
      const rootNode = element.getRootNode();
      const queryRoot =
        rootNode && 'querySelectorAll' in rootNode
          ? (rootNode as Document | ShadowRoot)
          : element.ownerDocument || doc;
      const explicitLabels = Array.from(queryRoot.querySelectorAll('label[for]')).filter(
        (label) => label.getAttribute('for') === element.id,
      );
      if (explicitLabels.length > 0) {
        const joined = explicitLabels
          .map((l) => collectSubtreeText(l, doc, new Set<Element>()).replace(/\s+/g, ' ').trim())
          .filter(Boolean)
          .join(' ');
        if (joined) {
          return buildResult(joined, 'label-for', `<label for="${element.id}">`);
        }
      }
    }
    const wrappingLabel = element.closest('label');
    if (wrappingLabel) {
      const wrapped = resolveNativeFormLabel(element, doc, new Set<Element>());
      if (wrapped) {
        return buildResult(wrapped, 'label-wrap', '<label> envolvente');
      }
    }
    const fallbackForm = resolveNativeFormLabel(element, doc, new Set<Element>());
    if (fallbackForm) {
      return buildResult(fallbackForm, 'subtree-text', 'valor/atributo nativo do campo');
    }
    const titleFallback = (element.getAttribute('title') || '').replace(/\s+/g, ' ').trim();
    if (titleFallback) {
      return buildResult(titleFallback, 'title', 'atributo title (fallback)');
    }
    return buildResult('', 'none', 'ausente (sem rótulo programático)');
  }

  if (tag === 'img' || tag === 'area') {
    const alt = element.getAttribute('alt');
    if (alt !== null) {
      const trimmed = alt.replace(/\s+/g, ' ').trim();
      return buildResult(trimmed, 'alt', trimmed === '' ? 'alt="" (decorativa)' : 'atributo alt');
    }
    const imgTitle = (element.getAttribute('title') || '').replace(/\s+/g, ' ').trim();
    if (imgTitle) {
      return buildResult(imgTitle, 'title', 'atributo title (fallback)');
    }
    return buildResult('', 'none', 'ausente (sem alt)');
  }

  if (tag === 'fieldset') {
    const legend = element.querySelector(':scope > legend');
    if (legend) {
      const text = collectSubtreeText(legend, doc, new Set<Element>()).replace(/\s+/g, ' ').trim();
      if (text) return buildResult(text, 'legend', '<legend>');
    }
  }

  if (tag === 'table') {
    const caption = element.querySelector(':scope > caption');
    if (caption) {
      const text = collectSubtreeText(caption, doc, new Set<Element>()).replace(/\s+/g, ' ').trim();
      if (text) return buildResult(text, 'caption', '<caption>');
    }
  }

  if (tag === 'svg') {
    const svgTitle = element.querySelector(':scope > title');
    if (svgTitle?.textContent?.trim()) {
      return buildResult(
        svgTitle.textContent.replace(/\s+/g, ' ').trim(),
        'svg-title',
        '<title> dentro do <svg>',
      );
    }
  }

  const subtreeText = collectSubtreeText(element, doc, new Set<Element>())
    .replace(/\s+/g, ' ')
    .trim();
  if (subtreeText) {
    return buildResult(subtreeText, 'subtree-text', 'texto interno');
  }

  const titleAttr = (element.getAttribute('title') || '').replace(/\s+/g, ' ').trim();
  if (titleAttr) {
    return buildResult(titleAttr, 'title', 'atributo title (fallback)');
  }

  return buildResult('', 'none', 'ausente');
}
