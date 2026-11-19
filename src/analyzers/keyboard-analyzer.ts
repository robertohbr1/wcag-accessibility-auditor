import { computeAccessibleName, computeAccessibleRole } from '../dom/accessible-name';
import { collectAuditableElements, getOwnerWindow } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
} from '../dom/element-inspector';
import { AuditIssue, BoundingBox, KeyboardStopItem } from '../types/audit';
import { analyzeInteractionRules, hasUtilityFocusOutlineSuppression } from './interaction-rules';

const INTERACTIVE_ROLES = new Set([
  'link',
  'button',
  'menuitem',
  'tab',
  'checkbox',
  'radio',
  'switch',
  'slider',
  'combobox',
  'textbox',
]);

function isNativelyDisabled(element: Element): boolean {
  if (element.hasAttribute('disabled')) {
    return true;
  }
  const fieldset = element.closest('fieldset[disabled]');
  if (!fieldset) {
    return false;
  }
  const firstLegend = fieldset.querySelector(':scope > legend');
  return !(firstLegend && firstLegend.contains(element));
}

function getExplicitTabIndex(element: Element): number | null {
  const attr = element.getAttribute('tabindex');
  if (attr === null) {
    return null;
  }
  const parsed = parseInt(attr.trim(), 10);
  return Number.isNaN(parsed) ? null : parsed;
}

function isNativelyTabbable(element: Element): boolean {
  const tag = element.tagName.toLowerCase();
  if (tag === 'a' || tag === 'area') {
    return element.hasAttribute('href');
  }
  if (tag === 'button' || tag === 'select' || tag === 'textarea') {
    return !isNativelyDisabled(element);
  }
  if (tag === 'input') {
    const input = element as HTMLInputElement;
    return (input.type || '').toLowerCase() !== 'hidden' && !isNativelyDisabled(element);
  }
  if (tag === 'summary') {
    const details = element.closest('details');
    return Boolean(details && details.querySelector(':scope > summary') === element);
  }
  if (tag === 'iframe') {
    return true;
  }
  const contentEditable = element.getAttribute('contenteditable');
  return contentEditable === '' || contentEditable === 'true';
}

function resolveTabIndexForOrder(element: Element): number | null {
  if (isNativelyDisabled(element)) {
    return null;
  }
  const explicit = getExplicitTabIndex(element);
  if (explicit !== null) {
    return explicit >= 0 ? explicit : null;
  }
  return isNativelyTabbable(element) ? 0 : null;
}

function sortElementsInBrowserTabOrder(
  entries: Array<{ element: Element; tabIndex: number; domOrder: number }>,
): Array<{ element: Element; tabIndex: number; domOrder: number }> {
  // Navegadores percorrem primeiro tabindex > 0 em ordem crescente, e depois tabindex === 0 na ordem do DOM
  return [...entries].sort((a, b) => {
    const aIsPositive = a.tabIndex > 0;
    const bIsPositive = b.tabIndex > 0;
    if (aIsPositive && bIsPositive) {
      return a.tabIndex !== b.tabIndex ? a.tabIndex - b.tabIndex : a.domOrder - b.domOrder;
    }
    if (aIsPositive !== bIsPositive) {
      return aIsPositive ? -1 : 1;
    }
    return a.domOrder - b.domOrder;
  });
}

function hasUsableLayoutDimensions(box: BoundingBox): boolean {
  return box.width > 0 || box.height > 0;
}

function detectSpatialOrderAnomaly(
  prev: KeyboardStopItem,
  curr: KeyboardStopItem,
  isRtlDocument: boolean,
): string | null {
  if (!hasUsableLayoutDimensions(prev.box) || !hasUsableLayoutDimensions(curr.box)) {
    return null;
  }

  // Salto vertical significativo para cima indica ordem DOM/tabindex incoerente com o layout visual
  if (curr.box.top < prev.box.top - 60) {
    const verticalJump = Math.round(prev.box.top - curr.box.top);
    return `O foco saltou ${verticalJump}px para cima do item #${prev.order} para o item #${curr.order}.`;
  }

  const sameVisualRow = Math.abs(curr.box.top - prev.box.top) <= 20;
  if (!sameVisualRow) {
    return null;
  }

  if (!isRtlDocument && curr.box.left < prev.box.left - 80) {
    const horizontalJump = Math.round(prev.box.left - curr.box.left);
    return `Na mesma linha visual, o foco recuou ${horizontalJump}px para a esquerda do item #${prev.order} para o #${curr.order}.`;
  }

  if (isRtlDocument && curr.box.left > prev.box.left + 80) {
    const horizontalJump = Math.round(curr.box.left - prev.box.left);
    return `Na mesma linha RTL, o foco saltou ${horizontalJump}px para a direita do item #${prev.order} para o #${curr.order}.`;
  }

  return null;
}

function isCssStyleRule(rule: CSSRule): rule is CSSStyleRule {
  return 'selectorText' in rule && 'style' in rule;
}

function collectOutlineSuppressionSelectors(doc: Document): string[] {
  const selectors: string[] = [];
  for (const sheet of Array.from(doc.styleSheets)) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      // Folhas de estilo cross-origin bloqueiam leitura via cssRules por CORS
      continue;
    }
    for (const rule of Array.from(rules)) {
      if (!isCssStyleRule(rule)) {
        continue;
      }
      if (!rule.selectorText.includes(':focus')) {
        continue;
      }
      const outlineColor = (rule.style.outlineColor || '').trim().toLowerCase();
      const isTransparentOutline =
        outlineColor === 'transparent' || /rgba\([^)]*,\s*0(?:\.0+)?\s*\)/i.test(outlineColor);
      const hasZeroOutline =
        rule.style.outline === 'none' ||
        rule.style.outline === '0' ||
        rule.style.outlineStyle === 'none' ||
        rule.style.outlineWidth === '0px' ||
        isTransparentOutline;
      const hasAlternativeIndicator =
        Boolean(rule.style.boxShadow && rule.style.boxShadow !== 'none') ||
        Boolean(rule.style.borderColor);
      if (hasZeroOutline && !hasAlternativeIndicator) {
        selectors.push(rule.selectorText);
      }
    }
  }
  return selectors;
}

function matchesSuppressedFocusRule(element: Element, focusSelectors: string[]): boolean {
  for (const rawSelector of focusSelectors) {
    const baseSelector = rawSelector
      .split(',')
      .map((part) => part.replace(/:focus-visible|:focus-within|:focus/g, '').trim() || '*')
      .join(',');
    try {
      if (element.matches(baseSelector)) {
        return true;
      }
    } catch {
      continue;
    }
  }
  return false;
}

function checkUnreachableInteractiveElements(
  allElements: Element[],
  win: Window,
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const element of allElements) {
    if (!isElementVisible(element, win)) {
      continue;
    }

    const explicitTabIndex = getExplicitTabIndex(element);
    if (explicitTabIndex !== null && explicitTabIndex >= 0) {
      continue;
    }

    const tag = element.tagName.toLowerCase();
    const isAnchorWithoutHref = tag === 'a' && !element.hasAttribute('href');
    const explicitRole = (element.getAttribute('role') || '').trim().toLowerCase();
    const hasInteractiveRole = INTERACTIVE_ROLES.has(explicitRole) && !isNativelyTabbable(element);

    if (isAnchorWithoutHref) {
      const hasActionOrContent =
        Boolean((element.textContent || '').trim()) ||
        element.hasAttribute('onclick') ||
        getOwnerWindow(element, win).getComputedStyle(element).cursor === 'pointer';

      if (!hasActionOrContent) {
        continue;
      }

      issueCounter.value += 1;
      issues.push({
        id: `keyboard-link-nohref-${issueCounter.value}`,
        ruleId: 'anchor-without-href',
        wcagCriterion: '2.1.1 Teclado',
        wcagLevel: 'A',
        category: 'keyboard',
        severity: 'error',
        title: 'Link <a> sem atributo href inacessível via teclado',
        description:
          'Elemento <a> com conteúdo ou clique sem atributo href não entra na sequência de Tab do navegador.',
        recommendation:
          'Adicione um href válido (se navegar) ou substitua por <button type="button"> se executar uma ação na mesma página.',
        selector: buildUniqueSelector(element),
        snippet: buildElementSnippet(element),
        box: getElementBoundingBox(element, win),
        elementRef: element,
      });
      continue;
    }

    if (hasInteractiveRole) {
      issueCounter.value += 1;
      issues.push({
        id: `keyboard-role-not-focusable-${issueCounter.value}`,
        ruleId: 'interactive-role-not-focusable',
        wcagCriterion: '2.1.1 Teclado',
        wcagLevel: 'A',
        category: 'keyboard',
        severity: 'error',
        title: `Elemento com role="${explicitRole}" inacessível por teclado`,
        description: `O elemento declara role="${explicitRole}", mas não é nativamente focável e não possui tabindex="0".`,
        recommendation:
          'Prefira elementos nativos (<button>, <a href>) ou adicione tabindex="0" e suporte às teclas Enter/Espaço.',
        selector: buildUniqueSelector(element),
        snippet: buildElementSnippet(element),
        box: getElementBoundingBox(element, win),
        elementRef: element,
      });
    }
  }

  return issues;
}

function checkBypassBlocksMechanism(
  doc: Document,
  win: Window,
  stops: KeyboardStopItem[],
  issueCounter: { value: number },
): AuditIssue | null {
  if (stops.length < 5) {
    return null;
  }

  const hasMainLandmark = Boolean(doc.querySelector('main, [role="main"]'));
  const earlySkipLink = stops.slice(0, 4).find((stop) => {
    const el = stop.elementRef;
    if (!el || el.tagName.toLowerCase() !== 'a') {
      return false;
    }
    const href = el.getAttribute('href') || '';
    const text = stop.accessibleName.toLowerCase();
    return (
      href.startsWith('#') &&
      href.length > 1 &&
      /(pular|ir para|saltar|skip|conteúdo|conteudo|main|content)/.test(text)
    );
  });

  if (earlySkipLink || hasMainLandmark) {
    return null;
  }

  issueCounter.value += 1;
  const fallbackAnchor = doc.body || doc.documentElement;
  return {
    id: `keyboard-bypass-${issueCounter.value}`,
    ruleId: 'bypass-blocks-missing',
    wcagCriterion: '2.4.1 Ignorar Blocos',
    wcagLevel: 'A',
    category: 'keyboard',
    severity: 'error',
    title: 'Ausência de mecanismo para pular blocos de navegação',
    description:
      'A página possui múltiplos elementos focáveis, mas não apresenta região <main>/role="main" nem link inicial "Ir para o conteúdo principal".',
    recommendation:
      'Envolva o conteúdo principal em <main id="conteudo"> e adicione um link de salto como primeiro item focável da página.',
    selector: buildUniqueSelector(fallbackAnchor),
    snippet: buildElementSnippet(fallbackAnchor),
    box: getElementBoundingBox(fallbackAnchor, win),
    elementRef: fallbackAnchor,
  };
}

export interface KeyboardAuditResult {
  issues: AuditIssue[];
  stops: KeyboardStopItem[];
}

/**
 * Mapeia a ordem real de navegação por teclado (Tab) e identifica falhas de disposição visual,
 * tabindex positivo, controles inacessíveis e ausência de atalho de salto (WCAG 2.1.1, 2.4.1, 2.4.3).
 */
export function analyzeKeyboardNavigation(doc: Document, win: Window): KeyboardAuditResult {
  const issues: AuditIssue[] = [];
  const stops: KeyboardStopItem[] = [];
  const issueCounter = { value: 0 };

  const allElements = collectAuditableElements(doc);

  const tabbableEntries: Array<{ element: Element; tabIndex: number; domOrder: number }> = [];
  allElements.forEach((element, domOrder) => {
    if (!isElementVisible(element, win)) {
      return;
    }
    const tabIndex = resolveTabIndexForOrder(element);
    if (tabIndex === null) {
      return;
    }
    tabbableEntries.push({ element, tabIndex, domOrder });
  });

  const sortedEntries = sortElementsInBrowserTabOrder(tabbableEntries);
  const focusOutlineSuppressionSelectors = collectOutlineSuppressionSelectors(doc);
  const isRtlDocument = (doc.documentElement.getAttribute('dir') || '').toLowerCase() === 'rtl';

  sortedEntries.forEach((entry, index) => {
    const { element, tabIndex } = entry;
    const selector = buildUniqueSelector(element);
    const snippet = buildElementSnippet(element);
    const box = getElementBoundingBox(element, win);
    const role = computeAccessibleRole(element);
    const accessibleName = computeAccessibleName(element, element.ownerDocument || doc);
    const hasFocusIndicatorWarning =
      matchesSuppressedFocusRule(element, focusOutlineSuppressionSelectors) ||
      hasUtilityFocusOutlineSuppression(element);

    const stop: KeyboardStopItem = {
      order: index + 1,
      tabIndex,
      tagName: element.tagName.toLowerCase(),
      role,
      accessibleName: accessibleName || `(sem texto visível - <${element.tagName.toLowerCase()}>)`,
      selector,
      snippet,
      box,
      hasOrderAnomaly: false,
      hasFocusIndicatorWarning,
      elementRef: element,
    };

    if (index > 0) {
      const anomalyReason = detectSpatialOrderAnomaly(stops[index - 1], stop, isRtlDocument);
      if (anomalyReason) {
        stop.hasOrderAnomaly = true;
        stop.anomalyReason = anomalyReason;
        issueCounter.value += 1;
        issues.push({
          id: `keyboard-order-${issueCounter.value}`,
          ruleId: 'focus-order-visual-jump',
          wcagCriterion: '2.4.3 Ordem do Foco',
          wcagLevel: 'A',
          category: 'keyboard',
          severity: 'error',
          title: `Quebra na disposição visual da ordem de Tab (passo #${stop.order})`,
          description: anomalyReason,
          recommendation:
            'Alinhe a ordem dos elementos no HTML com o fluxo visual de leitura (esquerda-para-direita, topo-para-baixo) e remova reposicionamentos CSS que invertam a sequência.',
          selector,
          snippet,
          box,
          elementRef: element,
        });
      }
    }

    if (tabIndex > 0) {
      issueCounter.value += 1;
      issues.push({
        id: `keyboard-positive-tabindex-${issueCounter.value}`,
        ruleId: 'positive-tabindex',
        wcagCriterion: '2.4.3 Ordem do Foco',
        wcagLevel: 'A',
        category: 'keyboard',
        severity: 'warning',
        title: `Uso de tabindex="${tabIndex}" positivo altera a ordem natural`,
        description:
          'Valores de tabindex maiores que 0 forçam saltos artificiais na navegação por Tab e dificultam a manutenção da página.',
        recommendation:
          'Substitua por tabindex="0" e organize o elemento na posição correta do DOM.',
        selector,
        snippet,
        box,
        elementRef: element,
      });
    }

    if (hasFocusIndicatorWarning) {
      issueCounter.value += 1;
      issues.push({
        id: `keyboard-focus-outline-${issueCounter.value}`,
        ruleId: 'focus-outline-suppressed',
        wcagCriterion: '2.4.7 Foco Visível',
        wcagLevel: 'AA',
        category: 'keyboard',
        severity: 'warning',
        title: 'Regra CSS remove outline de foco sem substituto evidente',
        description:
          'Foi detectada uma regra :focus com outline: none/0 aplicada a este seletor, podendo tornar o cursor de teclado invisível.',
        recommendation:
          'Mantenha o outline padrão do navegador ou forneça estilo :focus-visible de alto contraste.',
        selector,
        snippet,
        box,
        elementRef: element,
      });
    }

    stops.push(stop);
  });

  const unreachableIssues = checkUnreachableInteractiveElements(allElements, win, issueCounter);
  issues.push(...unreachableIssues);

  const bypassIssue = checkBypassBlocksMechanism(doc, win, stops, issueCounter);
  if (bypassIssue) {
    issues.push(bypassIssue);
  }

  issues.push(...analyzeInteractionRules(doc, win, allElements, issueCounter));

  return { issues, stops };
}
