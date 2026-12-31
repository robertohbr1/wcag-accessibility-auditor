import { computeAccessibleName } from '../dom/accessible-name';
import {
  buildUniqueSelector,
  isElementVisible,
  isInsideAuditorHost,
} from '../dom/element-inspector';

export interface HoverContentCheck {
  selector: string;
  label: string;
  shownOnHover: boolean;
  dismissedOnEscape: boolean;
  elementRef?: Element;
}

export interface HoverContentTestReport {
  testedCount: number;
  passedCount: number;
  failedCount: number;
  checks: HoverContentCheck[];
}

const TOOLTIP_TRIGGER_SELECTOR = '[aria-describedby], [data-tooltip], [data-bs-toggle="tooltip"]';

function findVisibleTooltipForTrigger(
  trigger: Element,
  doc: Document,
  win: Window,
): Element | null {
  const describedBy = (trigger.getAttribute('aria-describedby') || '')
    .split(/\s+/)
    .map((id) => id.trim())
    .filter(Boolean);
  for (const id of describedBy) {
    const el = doc.getElementById(id);
    if (el && !isInsideAuditorHost(el) && isElementVisible(el, win)) {
      return el;
    }
  }
  const activeTip = Array.from(doc.querySelectorAll('[role="tooltip"]')).find(
    (el) => !isInsideAuditorHost(el) && isElementVisible(el, win),
  );
  return activeTip ?? null;
}

/**
 * Testa ativamente até 6 gatilhos de tooltip/popover (WCAG 1.4.13):
 * dispara hover/focus, verifica se o conteúdo aparece e se fecha com `Escape`.
 */
export function testHoverDismissibleContent(
  doc: Document,
  win: Window,
  maxTriggers: number = 6,
): HoverContentTestReport {
  const MouseEventCtor =
    (win as unknown as { MouseEvent?: typeof MouseEvent }).MouseEvent ?? MouseEvent;
  const KeyboardEventCtor =
    (win as unknown as { KeyboardEvent?: typeof KeyboardEvent }).KeyboardEvent ?? KeyboardEvent;

  const triggers = Array.from(doc.querySelectorAll(TOOLTIP_TRIGGER_SELECTOR))
    .filter((el) => !isInsideAuditorHost(el) && isElementVisible(el, win))
    .slice(0, maxTriggers);

  const checks: HoverContentCheck[] = [];

  for (const trigger of triggers) {
    const label = computeAccessibleName(trigger, doc).trim() || buildUniqueSelector(trigger);
    try {
      trigger.dispatchEvent(new MouseEventCtor('mouseenter', { bubbles: true }));
      trigger.dispatchEvent(new MouseEventCtor('mouseover', { bubbles: true }));
      if (trigger instanceof (win as unknown as { HTMLElement: typeof HTMLElement }).HTMLElement) {
        trigger.focus();
      }
      const tip = findVisibleTooltipForTrigger(trigger, doc, win);
      const shownOnHover = Boolean(tip);
      let dismissedOnEscape = false;
      if (shownOnHover && tip) {
        trigger.dispatchEvent(
          new KeyboardEventCtor('keydown', { key: 'Escape', code: 'Escape', bubbles: true }),
        );
        doc.dispatchEvent(
          new KeyboardEventCtor('keydown', { key: 'Escape', code: 'Escape', bubbles: true }),
        );
        dismissedOnEscape = !isElementVisible(tip, win);
      }
      checks.push({
        selector: buildUniqueSelector(trigger),
        label,
        shownOnHover,
        dismissedOnEscape,
        elementRef: trigger,
      });
      trigger.dispatchEvent(new MouseEventCtor('mouseleave', { bubbles: true }));
      trigger.dispatchEvent(new MouseEventCtor('mouseout', { bubbles: true }));
    } catch {
      checks.push({
        selector: buildUniqueSelector(trigger),
        label,
        shownOnHover: false,
        dismissedOnEscape: false,
        elementRef: trigger,
      });
    }
  }

  const passedCount = checks.filter((c) => c.shownOnHover && c.dismissedOnEscape).length;
  return {
    testedCount: checks.length,
    passedCount,
    failedCount: checks.length - passedCount,
    checks,
  };
}
