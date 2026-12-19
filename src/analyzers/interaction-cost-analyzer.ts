import { InteractionCostMetrics, KeyboardStopItem, ScreenReaderItem } from '../types/audit';

function findStopOrderForElement(
  stops: KeyboardStopItem[],
  predicate: (stop: KeyboardStopItem) => boolean,
): number | null {
  const match = stops.find(predicate);
  return match ? match.order : null;
}

function findSrOrderForElement(
  items: ScreenReaderItem[],
  predicate: (item: ScreenReaderItem) => boolean,
): number | null {
  const match = items.find(predicate);
  return match ? match.order : null;
}

/**
 * Calcula o custo objetivo de interação por persona (teclado, leitor de tela e distância estimada de ponteiro)
 * a partir da sequência real de Tab e itens semânticos da página.
 */
export function analyzeInteractionCost(
  doc: Document,
  _win: Window,
  keyboardStops: KeyboardStopItem[],
  screenReaderItems: ScreenReaderItem[],
  targetSelector?: string,
): InteractionCostMetrics {
  const mainEl = doc.querySelector('main, [role="main"]');
  const formFieldSelector =
    'input:not([type="hidden"]):not([type="submit"]):not([type="button"]), select, textarea';
  const firstFormFieldEl =
    mainEl?.querySelector(formFieldSelector) || doc.querySelector(formFieldSelector);

  let targetEl: Element | null = null;
  if (targetSelector) {
    try {
      targetEl = doc.querySelector(targetSelector);
    } catch {
      targetEl = null;
    }
  }

  const tabStopsToMain = mainEl
    ? findStopOrderForElement(keyboardStops, (stop) =>
        Boolean(
          stop.elementRef && (stop.elementRef === mainEl || mainEl.contains(stop.elementRef)),
        ),
      )
    : null;

  const tabStopsToFirstFormField = firstFormFieldEl
    ? findStopOrderForElement(keyboardStops, (stop) =>
        Boolean(
          stop.elementRef &&
          (stop.elementRef === firstFormFieldEl || firstFormFieldEl.contains(stop.elementRef)),
        ),
      )
    : findStopOrderForElement(
        keyboardStops,
        (stop) =>
          stop.tagName === 'input' || stop.tagName === 'select' || stop.tagName === 'textarea',
      );

  const tabStopsToTarget = targetEl
    ? findStopOrderForElement(keyboardStops, (stop) =>
        Boolean(
          stop.elementRef && (stop.elementRef === targetEl || targetEl.contains(stop.elementRef)),
        ),
      )
    : undefined;

  const screenReaderStopsToMain = findSrOrderForElement(
    screenReaderItems,
    (item) =>
      item.role === 'main' ||
      Boolean(
        mainEl &&
        item.elementRef &&
        (item.elementRef === mainEl || mainEl.contains(item.elementRef)),
      ),
  );

  const screenReaderStopsToFirstFormField = firstFormFieldEl
    ? findSrOrderForElement(
        screenReaderItems,
        (item) =>
          item.category === 'form-control' ||
          Boolean(item.elementRef && item.elementRef === firstFormFieldEl),
      )
    : findSrOrderForElement(screenReaderItems, (item) => item.category === 'form-control');

  let estimatedPointerDistancePx = 0;
  for (let i = 1; i < keyboardStops.length; i += 1) {
    const prev = keyboardStops[i - 1].box;
    const curr = keyboardStops[i].box;
    const dx = curr.left + curr.width / 2 - (prev.left + prev.width / 2);
    const dy = curr.top + curr.height / 2 - (prev.top + prev.height / 2);
    estimatedPointerDistancePx += Math.hypot(dx, dy);
  }

  return {
    totalTabStops: keyboardStops.length,
    tabStopsToMain,
    tabStopsToFirstFormField,
    ...(targetSelector ? { targetSelector, tabStopsToTarget: tabStopsToTarget ?? null } : {}),
    screenReaderStopsToMain,
    screenReaderStopsToFirstFormField,
    estimatedPointerDistancePx: Math.round(estimatedPointerDistancePx),
  };
}
