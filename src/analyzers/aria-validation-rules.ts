import { computeAccessibleName } from '../dom/accessible-name';
import { findElementByIdInRoot, isElementNode } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isHiddenFromScreenReader,
  isVisuallyClippedSrOnly,
} from '../dom/element-inspector';
import { AuditIssue, IssueSeverity } from '../types/audit';
import { analyzeAriaStructureRules } from './aria-structure-rules';
import { hasIconFontClass, PUA_CHAR_PATTERN } from './decorative-and-redundancy-rules';

const IDREF_ARIA_ATTRS = [
  'aria-labelledby',
  'aria-describedby',
  'aria-controls',
  'aria-errormessage',
];

const VALID_CONCRETE_ARIA_ROLES = new Set([
  'alert',
  'alertdialog',
  'application',
  'article',
  'banner',
  'blockquote',
  'button',
  'caption',
  'cell',
  'checkbox',
  'code',
  'columnheader',
  'combobox',
  'complementary',
  'contentinfo',
  'definition',
  'deletion',
  'dialog',
  'directory',
  'document',
  'emphasis',
  'feed',
  'figure',
  'form',
  'generic',
  'grid',
  'gridcell',
  'group',
  'heading',
  'img',
  'insertion',
  'link',
  'list',
  'listbox',
  'listitem',
  'log',
  'main',
  'mark',
  'marquee',
  'math',
  'menu',
  'menubar',
  'menuitem',
  'menuitemcheckbox',
  'menuitemradio',
  'meter',
  'navigation',
  'none',
  'note',
  'option',
  'paragraph',
  'presentation',
  'progressbar',
  'radio',
  'radiogroup',
  'region',
  'row',
  'rowgroup',
  'rowheader',
  'scrollbar',
  'search',
  'searchbox',
  'separator',
  'slider',
  'spinbutton',
  'status',
  'strong',
  'subscript',
  'superscript',
  'switch',
  'tab',
  'table',
  'tablist',
  'tabpanel',
  'term',
  'textbox',
  'time',
  'timer',
  'toolbar',
  'tooltip',
  'tree',
  'treegrid',
  'treeitem',
]);

const VALID_ARIA_ATTRIBUTES = new Set([
  'aria-activedescendant',
  'aria-atomic',
  'aria-autocomplete',
  'aria-braillelabel',
  'aria-brailleroledescription',
  'aria-busy',
  'aria-checked',
  'aria-colcount',
  'aria-colindex',
  'aria-colindextext',
  'aria-colspan',
  'aria-controls',
  'aria-current',
  'aria-describedby',
  'aria-description',
  'aria-details',
  'aria-disabled',
  'aria-dropeffect',
  'aria-errormessage',
  'aria-expanded',
  'aria-flowto',
  'aria-grabbed',
  'aria-haspopup',
  'aria-hidden',
  'aria-invalid',
  'aria-keyshortcuts',
  'aria-label',
  'aria-labelledby',
  'aria-level',
  'aria-live',
  'aria-modal',
  'aria-multiline',
  'aria-multiselectable',
  'aria-orientation',
  'aria-owns',
  'aria-placeholder',
  'aria-posinset',
  'aria-pressed',
  'aria-readonly',
  'aria-relevant',
  'aria-required',
  'aria-roledescription',
  'aria-rowcount',
  'aria-rowindex',
  'aria-rowindextext',
  'aria-rowspan',
  'aria-selected',
  'aria-setsize',
  'aria-sort',
  'aria-valuemax',
  'aria-valuemin',
  'aria-valuenow',
  'aria-valuetext',
]);

interface RequiredAttrSpec {
  attrs: string[];
  severity: IssueSeverity;
  isNativelySatisfied?: (el: Element) => boolean;
}

const REQUIRED_ATTRS_BY_ROLE: Record<string, RequiredAttrSpec> = {
  checkbox: {
    attrs: ['aria-checked'],
    severity: 'error',
    isNativelySatisfied: (el) =>
      el.tagName.toLowerCase() === 'input' &&
      (el as HTMLInputElement).type.toLowerCase() === 'checkbox',
  },
  switch: {
    attrs: ['aria-checked'],
    severity: 'error',
    isNativelySatisfied: (el) =>
      el.tagName.toLowerCase() === 'input' &&
      (el as HTMLInputElement).type.toLowerCase() === 'checkbox',
  },
  radio: {
    attrs: ['aria-checked'],
    severity: 'error',
    isNativelySatisfied: (el) =>
      el.tagName.toLowerCase() === 'input' &&
      (el as HTMLInputElement).type.toLowerCase() === 'radio',
  },
  combobox: {
    attrs: ['aria-expanded'],
    severity: 'error',
    isNativelySatisfied: (el) => el.tagName.toLowerCase() === 'select',
  },
  slider: {
    attrs: ['aria-valuenow'],
    severity: 'error',
    isNativelySatisfied: (el) =>
      el.tagName.toLowerCase() === 'input' &&
      (el as HTMLInputElement).type.toLowerCase() === 'range',
  },
  meter: {
    attrs: ['aria-valuenow'],
    severity: 'error',
    isNativelySatisfied: (el) => el.tagName.toLowerCase() === 'meter',
  },
  scrollbar: {
    attrs: ['aria-controls', 'aria-valuenow'],
    severity: 'error',
  },
  heading: {
    attrs: ['aria-level'],
    severity: 'error',
    isNativelySatisfied: (el) => /^h[1-6]$/i.test(el.tagName),
  },
  tab: {
    attrs: ['aria-selected'],
    severity: 'warning',
  },
};

const LABEL_IN_NAME_SELECTOR =
  'a[href], button, [role="button"], [role="link"], [role="menuitem"], [role="tab"]';

function normalizeVoiceText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function collectVisibleTextForVoice(node: Node, win: Window): string {
  if (node.nodeType === 3) {
    return (node.textContent || '').replace(PUA_CHAR_PATTERN, ' ');
  }
  if (!isElementNode(node)) {
    return '';
  }
  if (node.getAttribute('aria-hidden') === 'true') {
    return '';
  }
  const tag = node.tagName.toLowerCase();
  if (tag === 'script' || tag === 'style' || tag === 'noscript' || tag === 'svg') {
    return '';
  }
  if (hasIconFontClass(node) || isVisuallyClippedSrOnly(node, win)) {
    return '';
  }
  if (tag === 'img') {
    return node.getAttribute('alt') || '';
  }
  return Array.from(node.childNodes)
    .map((child) => collectVisibleTextForVoice(child, win))
    .join(' ');
}

function checkBrokenReferences(
  element: Element,
  doc: Document,
  win: Window,
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const attrsToCheck: Array<{ attr: string; tokens: string[] }> = [];

  if (element.tagName.toLowerCase() === 'label') {
    const forId = (element.getAttribute('for') || '').trim();
    if (forId) {
      attrsToCheck.push({ attr: 'for', tokens: [forId] });
    }
  }

  for (const attrName of IDREF_ARIA_ATTRS) {
    const raw = (element.getAttribute(attrName) || '').trim();
    if (raw) {
      attrsToCheck.push({ attr: attrName, tokens: raw.split(/\s+/).filter(Boolean) });
    }
  }

  for (const entry of attrsToCheck) {
    const missingIds = entry.tokens.filter((id) => !findElementByIdInRoot(element, id, doc));
    if (missingIds.length === 0) {
      continue;
    }
    issueCounter.value += 1;
    issues.push({
      id: `aria-broken-ref-${issueCounter.value}`,
      ruleId: 'broken-aria-reference',
      wcagCriterion: '1.3.1 / 4.1.2 Referência ARIA/Label Quebrada',
      wcagLevel: 'A',
      category: 'screen-reader',
      severity: 'error',
      title: `Atributo ${entry.attr} aponta para ID inexistente (${missingIds.join(', ')})`,
      description: `O atributo ${entry.attr} referencia ID(s) não encontrados no DOM atual: ${missingIds.join(', ')}.`,
      recommendation: `Corrija o ID em ${entry.attr} para apontar para um elemento existente ou adicione o id correspondente ao alvo.`,
      selector: buildUniqueSelector(element),
      snippet: buildElementSnippet(element),
      box: getElementBoundingBox(element, win),
      elementRef: element,
    });
  }

  return issues;
}

function checkAriaRoleAndAttributes(
  element: Element,
  win: Window,
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const selector = buildUniqueSelector(element);
  const snippet = buildElementSnippet(element);
  const box = getElementBoundingBox(element, win);

  if (element.hasAttribute('role')) {
    const rawRole = (element.getAttribute('role') || '').trim();
    const tokens = rawRole.toLowerCase().split(/\s+/).filter(Boolean);
    const validToken = tokens.find((token) => VALID_CONCRETE_ARIA_ROLES.has(token));

    if (!validToken) {
      issueCounter.value += 1;
      issues.push({
        id: `aria-role-${issueCounter.value}`,
        ruleId: 'invalid-aria-role',
        wcagCriterion: '4.1.2 Nome, Função e Valor',
        wcagLevel: 'A',
        category: 'screen-reader',
        severity: 'error',
        title: `Valor de role WAI-ARIA inválido ou abstrato ("${rawRole}")`,
        description: `O atributo role="${rawRole}" não corresponde a uma função concreta válida na especificação WAI-ARIA 1.2.`,
        recommendation:
          'Substitua por uma role WAI-ARIA concreta válida ou use a tag HTML semântica nativa.',
        selector,
        snippet,
        box,
        elementRef: element,
      });
    } else {
      const reqSpec = REQUIRED_ATTRS_BY_ROLE[validToken];
      if (reqSpec && !reqSpec.isNativelySatisfied?.(element)) {
        const missing = reqSpec.attrs.filter((attr) => !(element.getAttribute(attr) || '').trim());
        if (missing.length > 0) {
          issueCounter.value += 1;
          issues.push({
            id: `aria-req-${issueCounter.value}`,
            ruleId: 'aria-required-attr-missing',
            wcagCriterion: '4.1.2 Nome, Função e Valor',
            wcagLevel: 'A',
            category: 'screen-reader',
            severity: reqSpec.severity,
            title: `role="${validToken}" sem atributo obrigatório (${missing.join(', ')})`,
            description: `Componentes com role="${validToken}" exigem ${missing.join(', ')} para informar seu estado aos leitores de tela.`,
            recommendation: `Adicione ${missing.join(', ')} ao elemento ou prefira o componente HTML nativo correspondente.`,
            selector,
            snippet,
            box,
            elementRef: element,
          });
        }
      }
    }
  }

  const invalidAriaAttrs = Array.from(element.attributes)
    .map((attr) => attr.name.toLowerCase())
    .filter((name) => name.startsWith('aria-') && !VALID_ARIA_ATTRIBUTES.has(name));

  if (invalidAriaAttrs.length > 0) {
    issueCounter.value += 1;
    issues.push({
      id: `aria-attr-${issueCounter.value}`,
      ruleId: 'invalid-aria-attribute',
      wcagCriterion: '4.1.2 Nome, Função e Valor',
      wcagLevel: 'A',
      category: 'screen-reader',
      severity: 'error',
      title: `Atributo ARIA desconhecido (${invalidAriaAttrs.join(', ')})`,
      description: `O(s) atributo(s) ${invalidAriaAttrs.join(', ')} não pertencem à especificação WAI-ARIA 1.2 e são ignorados por leitores de tela.`,
      recommendation: 'Corrija a grafia do atributo aria-* ou remova o atributo inválido.',
      selector,
      snippet,
      box,
      elementRef: element,
    });
  }

  return issues;
}

function checkLabelInName(
  element: Element,
  doc: Document,
  win: Window,
  issueCounter: { value: number },
): AuditIssue | null {
  if (!isElementVisible(element, win) || !element.matches(LABEL_IN_NAME_SELECTOR)) {
    return null;
  }
  if (!element.hasAttribute('aria-label') && !element.hasAttribute('aria-labelledby')) {
    return null;
  }

  const rawVisible = collectVisibleTextForVoice(element, win);
  const visibleNormalized = normalizeVoiceText(rawVisible);
  if (visibleNormalized.replace(/\s+/g, '').length < 2) {
    return null;
  }

  const accessibleName = computeAccessibleName(element, element.ownerDocument || doc);
  const accessibleNormalized = normalizeVoiceText(accessibleName);
  if (!accessibleNormalized || accessibleNormalized.includes(visibleNormalized)) {
    return null;
  }

  issueCounter.value += 1;
  return {
    id: `aria-label-name-${issueCounter.value}`,
    ruleId: 'label-in-name-mismatch',
    wcagCriterion: '2.5.3 Rótulo no Nome',
    wcagLevel: 'A',
    category: 'screen-reader',
    severity: 'error',
    title: 'Nome acessível não contém o texto visível do controle',
    description: `O texto visível ("${rawVisible.trim()}") não aparece no nome acessível ("${accessibleName}"), impedindo a ativação por comando de voz.`,
    recommendation: `Inclua "${rawVisible.trim()}" no início do aria-label/aria-labelledby ou remova o aria-label se o texto visível já bastar.`,
    selector: buildUniqueSelector(element),
    snippet: buildElementSnippet(element),
    box: getElementBoundingBox(element, win),
    elementRef: element,
  };
}

/**
 * Executa validações WAI-ARIA (referências quebradas, roles/atributos válidos, estados obrigatórios)
 * e conformidade de Rótulo no Nome (WCAG 2.5.3) sobre os elementos visíveis/acessíveis.
 */
export function analyzeAriaValidationRules(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const accessibleElements = elements.filter((el) => !isHiddenFromScreenReader(el, win));

  for (const element of accessibleElements) {
    issues.push(...checkBrokenReferences(element, doc, win, issueCounter));
    issues.push(...checkAriaRoleAndAttributes(element, win, issueCounter));

    const labelInNameIssue = checkLabelInName(element, doc, win, issueCounter);
    if (labelInNameIssue) {
      issues.push(labelInNameIssue);
    }
  }

  issues.push(...analyzeAriaStructureRules(doc, win, accessibleElements, issueCounter));
  return issues;
}
