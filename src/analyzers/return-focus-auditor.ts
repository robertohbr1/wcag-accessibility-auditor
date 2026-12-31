import { computeAccessibleName } from '../dom/accessible-name';
import {
  buildUniqueSelector,
  isElementVisible,
  isInsideAuditorHost,
} from '../dom/element-inspector';

export interface ReturnFocusTriggerCheck {
  selector: string;
  label: string;
  returnedToTrigger: boolean;
  activeAfterEscapeSelector: string;
  elementRef?: Element;
}

export interface ReturnFocusAuditReport {
  testedCount: number;
  passedCount: number;
  failedCount: number;
  checks: ReturnFocusTriggerCheck[];
}

const TRIGGER_SELECTOR =
  'button[aria-haspopup="dialog"], button[popovertarget], button[data-bs-toggle="modal"], button[aria-controls][aria-expanded]';

/**
 * Testa ativamente até 5 disparadores de modal/popover/disclosure para verificar
 * se, após abrir e pressionar `Escape`, o foco retorna corretamente ao disparador (WCAG 2.4.3).
 */
export function auditReturnFocusOnClose(
  doc: Document,
  win: Window,
  maxTriggers: number = 5,
): ReturnFocusAuditReport {
  const previousActive = doc.activeElement as HTMLElement | null;
  const triggers = Array.from(doc.querySelectorAll(TRIGGER_SELECTOR))
    .filter(
      (el): el is HTMLButtonElement =>
        !isInsideAuditorHost(el) &&
        isElementVisible(el, win) &&
        !(el as HTMLButtonElement).disabled,
    )
    .slice(0, maxTriggers);

  const checks: ReturnFocusTriggerCheck[] = [];

  for (const trigger of triggers) {
    const label = computeAccessibleName(trigger, doc).trim() || buildUniqueSelector(trigger);
    const wasExpanded = trigger.getAttribute('aria-expanded') === 'true';
    const popoverId = trigger.getAttribute('popovertarget');
    const popoverTarget = popoverId ? doc.getElementById(popoverId) : null;

    try {
      trigger.focus();
      trigger.click();
      const afterOpenActive = doc.activeElement;
      const escTarget = afterOpenActive && afterOpenActive !== doc.body ? afterOpenActive : trigger;
      const KeyboardEventCtor =
        (win as unknown as { KeyboardEvent?: typeof KeyboardEvent }).KeyboardEvent ?? KeyboardEvent;
      escTarget.dispatchEvent(
        new KeyboardEventCtor('keydown', {
          key: 'Escape',
          code: 'Escape',
          bubbles: true,
          cancelable: true,
        }),
      );
      doc.dispatchEvent(
        new KeyboardEventCtor('keydown', {
          key: 'Escape',
          code: 'Escape',
          bubbles: true,
          cancelable: true,
        }),
      );

      const afterEscActive = doc.activeElement;
      const returnedToTrigger = Boolean(
        afterEscActive && (afterEscActive === trigger || trigger.contains(afterEscActive)),
      );
      const activeAfterEscapeSelector = afterEscActive
        ? buildUniqueSelector(afterEscActive)
        : '(nenhum)';

      checks.push({
        selector: buildUniqueSelector(trigger),
        label,
        returnedToTrigger,
        activeAfterEscapeSelector,
        elementRef: trigger,
      });

      // Restaura estado caso o controle continue aberto após o Escape
      const nowExpanded = trigger.getAttribute('aria-expanded') === 'true';
      if (nowExpanded !== wasExpanded) {
        trigger.click();
      }
      if (popoverTarget && popoverTarget.hasAttribute('data-open-temp')) {
        popoverTarget.removeAttribute('data-open-temp');
      }
    } catch {
      checks.push({
        selector: buildUniqueSelector(trigger),
        label,
        returnedToTrigger: false,
        activeAfterEscapeSelector: '(erro ao testar)',
        elementRef: trigger,
      });
    }
  }

  try {
    if (previousActive && previousActive.isConnected) {
      previousActive.focus();
    }
  } catch {
    // ignora ambientes sem suporte a restauração de foco
  }

  const passedCount = checks.filter((c) => c.returnedToTrigger).length;
  return {
    testedCount: checks.length,
    passedCount,
    failedCount: checks.length - passedCount,
    checks,
  };
}
