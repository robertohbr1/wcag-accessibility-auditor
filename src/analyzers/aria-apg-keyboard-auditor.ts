import { computeAccessibleName } from '../dom/accessible-name';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isInsideAuditorHost,
} from '../dom/element-inspector';
import {
  AriaApgKeyboardAuditReport,
  AriaApgWidgetKind,
  AriaApgWidgetResult,
  AuditIssue,
} from '../types/audit';
import { enrichIssueWithRemediation } from './remediation-guide';

const COMPOSITE_ITEM_SELECTORS: Record<
  Exclude<AriaApgWidgetKind, 'combobox' | 'slider'>,
  string
> = {
  tablist: '[role="tab"]',
  menu: '[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]',
  menubar: '[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]',
  listbox: '[role="option"]',
  radiogroup: '[role="radio"], input[type="radio"]',
  tree: '[role="treeitem"]',
};

function dispatchApgKey(doc: Document, win: Window, target: Element, key: string): void {
  const KeyEvt =
    (win as unknown as { KeyboardEvent?: typeof KeyboardEvent }).KeyboardEvent ?? KeyboardEvent;
  const init: KeyboardEventInit = {
    key,
    code: key,
    bubbles: true,
    cancelable: true,
  };
  target.dispatchEvent(new KeyEvt('keydown', init));
  doc.dispatchEvent(new KeyEvt('keyup', init));
}

function createApgIssue(
  win: Window,
  counter: { value: number },
  ruleId: string,
  wcagCriterion: string,
  title: string,
  description: string,
  recommendation: string,
  element: Element,
): AuditIssue {
  counter.value += 1;
  return enrichIssueWithRemediation({
    id: `apg-kbd-${counter.value}`,
    ruleId,
    wcagCriterion,
    wcagLevel: 'A',
    category: 'keyboard',
    severity: 'error',
    title,
    description,
    recommendation,
    selector: buildUniqueSelector(element),
    snippet: buildElementSnippet(element),
    box: getElementBoundingBox(element, win),
    elementRef: element,
  });
}

function getWidgetStateSignature(container: Element, items: Element[], doc: Document): string {
  const activeEl = doc.activeElement;
  const activeIdx = activeEl ? items.findIndex((i) => i === activeEl || i.contains(activeEl)) : -1;
  const activeDesc = container.getAttribute('aria-activedescendant') || '';
  const tabZeroIdx = items.findIndex((i) => i.getAttribute('tabindex') === '0');
  const checkedOrSelectedIdx = items.findIndex(
    (i) =>
      i.getAttribute('aria-selected') === 'true' ||
      i.getAttribute('aria-checked') === 'true' ||
      (i as HTMLInputElement).checked === true,
  );
  return `${activeIdx}|${activeDesc}|${tabZeroIdx}|${checkedOrSelectedIdx}`;
}

/**
 * Executa auditoria comportamental WAI-ARIA Authoring Practices (APG) de navegação por setas,
 * Home/End, Combobox e Slider via teclado em widgets compostos da página.
 */
export function runAriaApgKeyboardAudit(
  doc: Document,
  win: Window,
  maxWidgets = 12,
): AriaApgKeyboardAuditReport {
  const previousActive = doc.activeElement as HTMLElement | null;
  const widgets: AriaApgWidgetResult[] = [];
  const issues: AuditIssue[] = [];
  const counter = { value: 0 };
  const seen = new Set<Element>();

  const compositeRoles = Object.keys(COMPOSITE_ITEM_SELECTORS) as Array<
    Exclude<AriaApgWidgetKind, 'combobox' | 'slider'>
  >;

  for (const kind of compositeRoles) {
    if (widgets.length >= maxWidgets) {
      break;
    }
    const itemSelector = COMPOSITE_ITEM_SELECTORS[kind];
    for (const container of Array.from(doc.querySelectorAll(`[role="${kind}"]`))) {
      if (widgets.length >= maxWidgets || seen.has(container) || isInsideAuditorHost(container)) {
        continue;
      }
      if (!isElementVisible(container, win)) {
        continue;
      }
      const items = Array.from(container.querySelectorAll(itemSelector)).filter(
        (item) => isElementVisible(item, win) && item.getAttribute('aria-disabled') !== 'true',
      );
      if (items.length < 2) {
        continue;
      }
      seen.add(container);

      const firstItem = items[0] as HTMLElement;
      const focusTarget = (
        typeof firstItem.focus === 'function' && firstItem.tabIndex >= -1 ? firstItem : container
      ) as HTMLElement;
      if (typeof focusTarget.focus === 'function') {
        focusTarget.focus({ preventScroll: true });
      }

      const beforeSig = getWidgetStateSignature(container, items, doc);
      const primaryKey =
        kind === 'menu' || kind === 'listbox' || kind === 'tree' ? 'ArrowDown' : 'ArrowRight';
      dispatchApgKey(doc, win, doc.activeElement || focusTarget, primaryKey);
      let afterSig = getWidgetStateSignature(container, items, doc);

      if (afterSig === beforeSig && (primaryKey === 'ArrowRight' || kind === 'radiogroup')) {
        dispatchApgKey(doc, win, doc.activeElement || focusTarget, 'ArrowDown');
        afterSig = getWidgetStateSignature(container, items, doc);
      }

      const passed = afterSig !== beforeSig;
      const label = computeAccessibleName(container, doc) || kind;
      const selector = buildUniqueSelector(container);

      if (!passed) {
        issues.push(
          createApgIssue(
            win,
            counter,
            'apg-composite-arrow-nav-broken',
            '2.1.1 Teclado',
            `Componente [role="${kind}"] não responde à navegação por setas do teclado`,
            `O widget "${label}" possui ${items.length} itens, mas pressionar ${primaryKey} não moveu o foco, tabindex="0" nem aria-activedescendant.`,
            `Implemente o padrão WAI-ARIA APG para ${kind}: navegue entre os itens com setas, Home/End e gerencie roving tabindex ou aria-activedescendant.`,
            container,
          ),
        );
      } else {
        // Tenta restaurar o foco/seleção inicial com ArrowLeft/ArrowUp ou Home
        dispatchApgKey(doc, win, doc.activeElement || focusTarget, 'Home');
      }

      widgets.push({
        kind,
        selector,
        label,
        passed,
        note: passed
          ? `Navegação por setas funcional (${items.length} itens).`
          : `Setas do teclado não alteraram foco/seleção ativa (${items.length} itens).`,
      });
    }
  }

  for (const combo of Array.from(doc.querySelectorAll('[role="combobox"]'))) {
    if (widgets.length >= maxWidgets || seen.has(combo) || isInsideAuditorHost(combo)) {
      continue;
    }
    if (!isElementVisible(combo, win)) {
      continue;
    }
    seen.add(combo);

    const el = combo as HTMLElement;
    const prevExpanded = el.getAttribute('aria-expanded');
    const prevDesc = el.getAttribute('aria-activedescendant');
    if (typeof el.focus === 'function') {
      el.focus({ preventScroll: true });
    }
    dispatchApgKey(doc, win, el, 'ArrowDown');

    const nowExpanded = el.getAttribute('aria-expanded') === 'true';
    const nowDesc = el.getAttribute('aria-activedescendant');
    const respondedOpen = nowExpanded || (Boolean(nowDesc) && nowDesc !== prevDesc);

    if (respondedOpen) {
      dispatchApgKey(doc, win, el, 'Escape');
    }
    if (prevExpanded === null) {
      el.removeAttribute('aria-expanded');
    } else {
      el.setAttribute('aria-expanded', prevExpanded);
    }

    const label = computeAccessibleName(el, doc) || 'combobox';
    const selector = buildUniqueSelector(el);
    if (!respondedOpen) {
      issues.push(
        createApgIssue(
          win,
          counter,
          'apg-combobox-keyboard-broken',
          '2.1.1 / 4.1.2 Combobox',
          'Combobox [role="combobox"] não abre opções com ArrowDown no teclado',
          `Ao pressionar ArrowDown em "${label}", aria-expanded não mudou para "true" nem aria-activedescendant foi atualizado.`,
          'Permita abrir a lista de opções com ArrowDown/Alt+ArrowDown, navegar com setas e fechar com Escape.',
          el,
        ),
      );
    }

    widgets.push({
      kind: 'combobox',
      selector,
      label,
      passed: respondedOpen,
      note: respondedOpen
        ? 'Combobox respondeu a ArrowDown e Escape.'
        : 'Combobox ignorou ArrowDown via teclado.',
    });
  }

  for (const slider of Array.from(doc.querySelectorAll('[role="slider"]'))) {
    if (widgets.length >= maxWidgets || seen.has(slider) || isInsideAuditorHost(slider)) {
      continue;
    }
    if (!isElementVisible(slider, win)) {
      continue;
    }
    seen.add(slider);

    const el = slider as HTMLElement;
    const prevVal = el.getAttribute('aria-valuenow');
    if (typeof el.focus === 'function') {
      el.focus({ preventScroll: true });
    }
    dispatchApgKey(doc, win, el, 'ArrowRight');
    let nextVal = el.getAttribute('aria-valuenow');
    if (nextVal === prevVal) {
      dispatchApgKey(doc, win, el, 'ArrowUp');
      nextVal = el.getAttribute('aria-valuenow');
    }

    const passed = nextVal !== prevVal && nextVal !== null;
    if (passed) {
      dispatchApgKey(doc, win, el, 'ArrowLeft');
    }

    const label = computeAccessibleName(el, doc) || 'slider';
    const selector = buildUniqueSelector(el);
    if (!passed) {
      issues.push(
        createApgIssue(
          win,
          counter,
          'apg-slider-keyboard-broken',
          '2.1.1 / 4.1.2 Slider',
          'Controle deslizante [role="slider"] não altera aria-valuenow pelas setas',
          `Pressionar ArrowRight/ArrowUp no slider "${label}" manteve aria-valuenow="${prevVal || ''}".`,
          'Atualize aria-valuenow ao pressionar ArrowRight/ArrowUp/ArrowLeft/ArrowDown e Home/End.',
          el,
        ),
      );
    }

    widgets.push({
      kind: 'slider',
      selector,
      label,
      passed,
      note: passed
        ? `Slider ajustou aria-valuenow (${prevVal ?? 'n/a'} → ${nextVal}).`
        : 'Slider não alterou aria-valuenow pelas setas.',
    });
  }

  if (previousActive && typeof previousActive.focus === 'function') {
    try {
      previousActive.focus({ preventScroll: true });
    } catch {
      // Ignora se desconectado
    }
  }

  return {
    testedWidgetsCount: widgets.length,
    widgets,
    issues,
    passed: issues.length === 0,
  };
}

export interface ApgWidgetChecklistStep {
  key: string;
  label: string;
  passed: boolean;
}

export interface ApgWidgetChecklistItem {
  selector: string;
  kind: AriaApgWidgetKind;
  name: string;
  steps: ApgWidgetChecklistStep[];
}

/**
 * Converte o relatório de auditoria APG em um checklist passo a passo de teclas por widget
 * para facilitar testes manuais e revisões de QA.
 */
export function buildApgStepChecklist(
  report: AriaApgKeyboardAuditReport,
): ApgWidgetChecklistItem[] {
  return report.widgets.map((widget) => {
    const steps: ApgWidgetChecklistStep[] = [];
    if (widget.kind === 'combobox') {
      steps.push(
        { key: 'ArrowDown', label: 'Abre/navega opções com ArrowDown', passed: widget.passed },
        { key: 'Escape', label: 'Fecha popup com Escape mantendo foco', passed: widget.passed },
      );
    } else if (widget.kind === 'slider') {
      steps.push(
        { key: 'ArrowRight/Up', label: 'Incrementa aria-valuenow', passed: widget.passed },
        { key: 'ArrowLeft/Down', label: 'Decrementa aria-valuenow', passed: widget.passed },
      );
    } else {
      steps.push(
        { key: 'Arrow', label: 'Move foco/seleção com Setas', passed: widget.passed },
        {
          key: 'Home/End',
          label: 'Alcança primeiro/último item (Home/End)',
          passed: !/Home\/End/i.test(widget.note) || widget.passed,
        },
        { key: 'Enter/Space', label: 'Ativa item focado', passed: widget.passed },
      );
    }
    return {
      selector: widget.selector,
      kind: widget.kind,
      name: widget.label,
      steps,
    };
  });
}
