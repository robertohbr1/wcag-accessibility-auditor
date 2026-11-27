import { computeAccessibleRole } from '../dom/accessible-name';
import { getComposedParentElement } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
} from '../dom/element-inspector';
import { AuditIssue } from '../types/audit';

const BOOLEAN_ARIA_ATTRS = new Set([
  'aria-atomic',
  'aria-busy',
  'aria-disabled',
  'aria-expanded',
  'aria-hidden',
  'aria-modal',
  'aria-multiline',
  'aria-multiselectable',
  'aria-readonly',
  'aria-required',
  'aria-selected',
]);

const TRISTATE_ARIA_ATTRS = new Set(['aria-checked', 'aria-pressed']);

const ENUM_ARIA_ATTRS: Record<string, Set<string>> = {
  'aria-live': new Set(['off', 'polite', 'assertive']),
  'aria-invalid': new Set(['true', 'false', 'grammar', 'spelling']),
  'aria-autocomplete': new Set(['inline', 'list', 'both', 'none']),
  'aria-haspopup': new Set(['true', 'false', 'menu', 'listbox', 'tree', 'grid', 'dialog']),
  'aria-orientation': new Set(['horizontal', 'vertical', 'undefined']),
  'aria-sort': new Set(['ascending', 'descending', 'none', 'other']),
  'aria-current': new Set(['page', 'step', 'location', 'date', 'time', 'true', 'false']),
};

const RELEVANT_ARIA_TOKENS = new Set(['additions', 'removals', 'text', 'all']);
const POSITIVE_INT_ARIA_ATTRS = new Set([
  'aria-level',
  'aria-posinset',
  'aria-colindex',
  'aria-rowindex',
  'aria-colspan',
  'aria-rowspan',
]);
const MINUS_ONE_INT_ARIA_ATTRS = new Set(['aria-setsize', 'aria-colcount', 'aria-rowcount']);
const NUMBER_ARIA_ATTRS = new Set(['aria-valuemin', 'aria-valuemax', 'aria-valuenow']);

const REQUIRED_PARENT_ROLES: Record<string, Set<string>> = {
  tab: new Set(['tablist']),
  option: new Set(['listbox', 'combobox']),
  listitem: new Set(['list', 'directory']),
  menuitem: new Set(['menu', 'menubar']),
  menuitemcheckbox: new Set(['menu', 'menubar']),
  menuitemradio: new Set(['menu', 'menubar']),
  treeitem: new Set(['tree']),
  row: new Set(['table', 'grid', 'treegrid', 'rowgroup']),
  cell: new Set(['row']),
  gridcell: new Set(['row']),
  columnheader: new Set(['row']),
  rowheader: new Set(['row']),
};

const TRANSPARENT_ANCESTOR_ROLES = new Set([
  'none',
  'presentation',
  'generic',
  'group',
  'div',
  'span',
  'p',
]);

const INTERACTIVE_CHILD_SELECTOR =
  'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="link"], [role="checkbox"], [role="radio"], [role="tab"], [role="menuitem"], [role="switch"]';
const INTERACTIVE_ANCESTOR_SELECTOR =
  'a[href], button, [role="button"], [role="link"], [role="tab"], [role="menuitem"], summary';

function validateAriaAttributeValue(attrName: string, rawValue: string): string | null {
  const trimmed = rawValue.trim().toLowerCase();
  if (!trimmed) {
    return null;
  }

  if (BOOLEAN_ARIA_ATTRS.has(attrName)) {
    return trimmed === 'true' || trimmed === 'false' ? null : 'true ou false';
  }
  if (TRISTATE_ARIA_ATTRS.has(attrName)) {
    return trimmed === 'true' || trimmed === 'false' || trimmed === 'mixed'
      ? null
      : 'true, false ou mixed';
  }
  const enumSet = ENUM_ARIA_ATTRS[attrName];
  if (enumSet) {
    return enumSet.has(trimmed) ? null : Array.from(enumSet).join(', ');
  }
  if (attrName === 'aria-relevant') {
    const tokens = trimmed.split(/\s+/).filter(Boolean);
    const valid = tokens.length > 0 && tokens.every((token) => RELEVANT_ARIA_TOKENS.has(token));
    return valid ? null : 'combinação de additions, removals, text, all';
  }
  if (POSITIVE_INT_ARIA_ATTRS.has(attrName)) {
    const valid = /^\d+$/.test(trimmed) && parseInt(trimmed, 10) >= 1;
    return valid ? null : 'inteiro >= 1';
  }
  if (MINUS_ONE_INT_ARIA_ATTRS.has(attrName)) {
    const valid = /^-?\d+$/.test(trimmed) && parseInt(trimmed, 10) >= -1;
    return valid ? null : 'inteiro >= -1';
  }
  if (NUMBER_ARIA_ATTRS.has(attrName)) {
    const num = Number(trimmed);
    return Number.isFinite(num) ? null : 'número válido';
  }
  return null;
}

function resolveSemanticRoleForHierarchy(element: Element): string {
  const explicit = (element.getAttribute('role') || '').trim().split(/\s+/)[0]?.toLowerCase();
  if (explicit) {
    return explicit;
  }
  const tag = element.tagName.toLowerCase();
  if (tag === 'ul' || tag === 'ol' || tag === 'menu') {
    return 'list';
  }
  if (tag === 'li') {
    return 'listitem';
  }
  if (tag === 'tr') {
    return 'row';
  }
  if (tag === 'tbody' || tag === 'thead' || tag === 'tfoot') {
    return 'rowgroup';
  }
  if (tag === 'td') {
    return 'cell';
  }
  if (tag === 'th') {
    return 'columnheader';
  }
  if (tag === 'optgroup') {
    return 'group';
  }
  if (tag === 'datalist') {
    return 'listbox';
  }
  return computeAccessibleRole(element);
}

function indexAriaOwnersById(elements: Element[]): Map<string, Element[]> {
  const owners = new Map<string, Element[]>();
  for (const el of elements) {
    const rawOwns = (el.getAttribute('aria-owns') || '').trim();
    if (!rawOwns) {
      continue;
    }
    for (const id of rawOwns.split(/\s+/).filter(Boolean)) {
      const list = owners.get(id) || [];
      list.push(el);
      owners.set(id, list);
    }
  }
  return owners;
}

function hasRequiredAncestor(
  element: Element,
  allowedParents: Set<string>,
  ariaOwnersById: Map<string, Element[]>,
  visited = new Set<Element>(),
): boolean {
  let cursor = getComposedParentElement(element);
  while (cursor !== null && cursor.tagName !== 'BODY' && cursor.tagName !== 'HTML') {
    if (visited.has(cursor)) {
      break;
    }
    visited.add(cursor);
    const parentRole = resolveSemanticRoleForHierarchy(cursor);
    if (allowedParents.has(parentRole)) {
      return true;
    }
    if (!TRANSPARENT_ANCESTOR_ROLES.has(parentRole)) {
      break;
    }
    cursor = getComposedParentElement(cursor);
  }

  const elementId = element.id.trim();
  if (!elementId) {
    return false;
  }
  const owners = ariaOwnersById.get(elementId) || [];
  for (const owner of owners) {
    if (visited.has(owner)) {
      continue;
    }
    visited.add(owner);
    const ownerRole = resolveSemanticRoleForHierarchy(owner);
    if (allowedParents.has(ownerRole)) {
      return true;
    }
    if (
      TRANSPARENT_ANCESTOR_ROLES.has(ownerRole) &&
      hasRequiredAncestor(owner, allowedParents, ariaOwnersById, visited)
    ) {
      return true;
    }
  }

  return false;
}

function checkAttributeValues(
  element: Element,
  win: Window,
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const attr of Array.from(element.attributes)) {
    const attrName = attr.name.toLowerCase();
    if (!attrName.startsWith('aria-')) {
      continue;
    }
    const expected = validateAriaAttributeValue(attrName, attr.value);
    if (!expected) {
      continue;
    }
    issueCounter.value += 1;
    issues.push({
      id: `aria-val-${issueCounter.value}`,
      ruleId: 'invalid-aria-attribute-value',
      wcagCriterion: '4.1.2 Nome, Função e Valor',
      wcagLevel: 'A',
      category: 'screen-reader',
      severity: 'error',
      title: `Valor inválido em ${attrName}="${attr.value}"`,
      description: `O atributo ${attrName} recebeu "${attr.value}", mas a especificação WAI-ARIA 1.2 espera: ${expected}.`,
      recommendation: `Ajuste ${attrName} para um valor válido (${expected}).`,
      selector: buildUniqueSelector(element),
      snippet: buildElementSnippet(element),
      box: getElementBoundingBox(element, win),
      elementRef: element,
    });
  }
  return issues;
}

function checkRequiredParentRole(
  element: Element,
  win: Window,
  ariaOwnersById: Map<string, Element[]>,
  issueCounter: { value: number },
): AuditIssue | null {
  const explicitRole = (element.getAttribute('role') || '').trim().split(/\s+/)[0]?.toLowerCase();
  if (!explicitRole) {
    return null;
  }
  const allowedParents = REQUIRED_PARENT_ROLES[explicitRole];
  if (!allowedParents || hasRequiredAncestor(element, allowedParents, ariaOwnersById)) {
    return null;
  }

  const expectedList = Array.from(allowedParents).join(' ou ');
  issueCounter.value += 1;
  return {
    id: `aria-parent-${issueCounter.value}`,
    ruleId: 'aria-required-parent-missing',
    wcagCriterion: '1.3.1 / 4.1.2 Hierarquia ARIA',
    wcagLevel: 'A',
    category: 'screen-reader',
    severity: 'error',
    title: `role="${explicitRole}" fora de container pai obrigatório (${expectedList})`,
    description: `Elementos com role="${explicitRole}" precisam estar contidos em ${expectedList} (ou referenciados via aria-owns) para que leitores de tela naveguem no grupo.`,
    recommendation: `Envolva o componente em um container com role="${Array.from(allowedParents)[0]}" ou use o elemento HTML nativo equivalente.`,
    selector: buildUniqueSelector(element),
    snippet: buildElementSnippet(element),
    box: getElementBoundingBox(element, win),
    elementRef: element,
  };
}

function checkNestedInteractiveControl(
  element: Element,
  win: Window,
  issueCounter: { value: number },
): AuditIssue | null {
  if (!isElementVisible(element, win) || !element.matches(INTERACTIVE_CHILD_SELECTOR)) {
    return null;
  }

  let ancestor = getComposedParentElement(element);
  while (ancestor !== null && ancestor.tagName !== 'BODY' && ancestor.tagName !== 'HTML') {
    if (
      ancestor.tagName.toLowerCase() !== 'label' &&
      ancestor.matches(INTERACTIVE_ANCESTOR_SELECTOR)
    ) {
      issueCounter.value += 1;
      return {
        id: `aria-nested-int-${issueCounter.value}`,
        ruleId: 'nested-interactive-control',
        wcagCriterion: '4.1.2 Nome, Função e Valor',
        wcagLevel: 'A',
        category: 'screen-reader',
        severity: 'error',
        title: `Controle interativo <${element.tagName.toLowerCase()}> aninhado dentro de <${ancestor.tagName.toLowerCase()}>`,
        description:
          'Controles interativos dentro de outros controles interativos causam conflitos de ativação por teclado e leitores de tela.',
        recommendation:
          'Separe os dois controles como elementos irmãos no DOM ou mantenha apenas um único elemento clicável.',
        selector: buildUniqueSelector(element),
        snippet: buildElementSnippet(element),
        box: getElementBoundingBox(element, win),
        elementRef: element,
      };
    }
    ancestor = getComposedParentElement(ancestor);
  }

  return null;
}

/**
 * Valida valores de atributos ARIA, hierarquia pai/filho obrigatória e controles interativos aninhados.
 */
export function analyzeAriaStructureRules(
  _doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const ariaOwnersById = indexAriaOwnersById(elements);

  for (const element of elements) {
    issues.push(...checkAttributeValues(element, win, issueCounter));

    const parentIssue = checkRequiredParentRole(element, win, ariaOwnersById, issueCounter);
    if (parentIssue) {
      issues.push(parentIssue);
    }

    const nestedIssue = checkNestedInteractiveControl(element, win, issueCounter);
    if (nestedIssue) {
      issues.push(nestedIssue);
    }
  }

  return issues;
}
