import { computeAccessibleName, computeAccessibleRole } from '../dom/accessible-name';
import { collectAuditableElements } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isHiddenFromScreenReader,
} from '../dom/element-inspector';
import {
  AuditIssue,
  AuditRunOptions,
  ScreenReaderCategory,
  ScreenReaderItem,
} from '../types/audit';
import { analyzeAriaValidationRules } from './aria-validation-rules';
import { analyzeContentAndMediaQualityRules } from './content-media-quality-rules';
import { analyzeDecorativeAndRedundancyRules } from './decorative-and-redundancy-rules';
import { analyzeFormsAndStatusRules } from './forms-status-rules';
import {
  checkDocumentLevelRequirements,
  checkDuplicateReferencedIds,
  checkFocusableAriaHiddenConflict,
  validateScreenReaderItem,
} from './screen-reader-rules';
import { analyzeSemanticsAndMediaRules } from './semantics-media-rules';

const ROLE_LABELS_PT: Record<string, string> = {
  main: 'Conteúdo Principal (main)',
  navigation: 'Navegação (nav)',
  banner: 'Cabeçalho da Página (banner)',
  contentinfo: 'Rodapé (contentinfo)',
  complementary: 'Conteúdo Complementar (aside)',
  region: 'Região',
  search: 'Busca',
  form: 'Formulário',
  textbox: 'Texto',
  searchbox: 'Campo de Busca',
  combobox: 'Lista Suspensa',
  listbox: 'Lista de Seleção',
  checkbox: 'Caixa de Seleção',
  radio: 'Botão de Opção',
  slider: 'Controle Deslizante',
  spinbutton: 'Seletor Numérico',
};

const LANDMARK_ROLES = new Set([
  'main',
  'navigation',
  'banner',
  'contentinfo',
  'complementary',
  'region',
  'search',
  'form',
]);

const FORM_CONTROL_ROLES = new Set([
  'textbox',
  'searchbox',
  'combobox',
  'listbox',
  'checkbox',
  'radio',
  'slider',
  'spinbutton',
]);

function classifyElementForScreenReader(
  element: Element,
  role: string,
): ScreenReaderCategory | null {
  const tag = element.tagName.toLowerCase();
  if (role === 'img' || tag === 'img') {
    return 'image';
  }
  if (role === 'heading') {
    return 'heading';
  }
  if (role === 'link') {
    return 'link';
  }
  if (role === 'button') {
    return 'button';
  }
  if (FORM_CONTROL_ROLES.has(role)) {
    return 'form-control';
  }
  if (LANDMARK_ROLES.has(role)) {
    return 'landmark';
  }
  if (
    (tag === 'table' || role === 'table' || role === 'grid') &&
    role !== 'presentation' &&
    role !== 'none'
  ) {
    return 'table';
  }
  return null;
}

function resolveHeadingLevel(element: Element): number | undefined {
  const match = element.tagName.match(/^H([1-6])$/i);
  if (match) {
    return parseInt(match[1], 10);
  }
  const ariaLevel = element.getAttribute('aria-level');
  if (!ariaLevel) {
    return undefined;
  }
  const parsed = parseInt(ariaLevel, 10);
  return Number.isNaN(parsed) ? undefined : parsed;
}

function buildAnnouncementPreview(
  category: ScreenReaderCategory,
  role: string,
  name: string,
  headingLevel?: number,
): string {
  const safeName = name ? `"${name}"` : '(sem nome acessível)';
  switch (category) {
    case 'landmark':
      return `Região ${ROLE_LABELS_PT[role] || role}${name ? `: "${name}"` : ''}`;
    case 'heading':
      return `Cabeçalho nível ${headingLevel ?? '?'}: ${safeName}`;
    case 'link':
      return `Link: ${safeName}`;
    case 'button':
      return `Botão: ${safeName}`;
    case 'form-control':
      return `Campo (${ROLE_LABELS_PT[role] || role}): ${safeName}`;
    case 'image':
      return `Imagem: ${name ? `"${name}"` : '(sem alt)'}`;
    case 'table':
      return `Tabela${name ? `: "${name}"` : ''}`;
  }
}

export interface ScreenReaderAuditResult {
  issues: AuditIssue[];
  items: ScreenReaderItem[];
}

/**
 * Simula a leitura sequencial de componentes por leitores de tela e valida critérios WCAG Nível A
 * (1.1.1, 1.3.1, 2.4.2, 2.4.4, 3.1.1, 3.3.2 e 4.1.2).
 */
export function analyzeScreenReaderSupport(
  doc: Document,
  win: Window,
  options?: AuditRunOptions,
): ScreenReaderAuditResult {
  const isScoped = Boolean(options?.scopeRoot);
  const issueCounter = { value: 0 };
  const issues: AuditIssue[] = [
    ...(isScoped ? [] : checkDocumentLevelRequirements(doc, win, issueCounter)),
    ...checkDuplicateReferencedIds(doc, win, issueCounter),
  ];

  const items: ScreenReaderItem[] = [];
  const previousHeadingLevel: { value: number | null } = { value: null };
  const bodyElements = collectAuditableElements(doc, {
    scopeRoot: options?.scopeRoot,
    excludedSelectors: options?.excludedSelectors,
  });

  for (const element of bodyElements) {
    const hiddenFocusConflict = checkFocusableAriaHiddenConflict(element, win, issueCounter);
    if (hiddenFocusConflict) {
      issues.push(hiddenFocusConflict);
    }

    if (isHiddenFromScreenReader(element, win)) {
      continue;
    }

    const role = computeAccessibleRole(element);
    if (role === 'presentation' || role === 'none') {
      continue;
    }

    const category = classifyElementForScreenReader(element, role);
    if (!category) {
      continue;
    }

    const accessibleName = computeAccessibleName(element, element.ownerDocument || doc);
    const headingLevel = category === 'heading' ? resolveHeadingLevel(element) : undefined;
    const selector = buildUniqueSelector(element);
    const snippet = buildElementSnippet(element);

    const elementIssues = validateScreenReaderItem(
      element,
      category,
      role,
      accessibleName,
      headingLevel,
      previousHeadingLevel,
      win,
      selector,
      snippet,
      issueCounter,
    );
    issues.push(...elementIssues);

    items.push({
      order: items.length + 1,
      category,
      role,
      headingLevel,
      accessibleName,
      announcementPreview: buildAnnouncementPreview(category, role, accessibleName, headingLevel),
      selector,
      snippet,
      box: getElementBoundingBox(element, win),
      hasIssue: elementIssues.length > 0,
      elementRef: element,
    });
  }

  issues.push(
    ...analyzeAriaValidationRules(doc, win, bodyElements, issueCounter),
    ...analyzeDecorativeAndRedundancyRules(doc, win, bodyElements, issueCounter),
    ...analyzeSemanticsAndMediaRules(doc, win, bodyElements, issueCounter, isScoped),
    ...analyzeFormsAndStatusRules(doc, win, bodyElements, issueCounter),
    ...analyzeContentAndMediaQualityRules(doc, win, bodyElements, issueCounter, options),
  );

  return { issues, items };
}
