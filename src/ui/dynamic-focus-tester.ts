import { AUDITOR_HOST_ID, DynamicFocusAuditResult, KeyboardStopItem } from '../types/audit';

function getDeepActiveElement(doc: Document): Element | null {
  let current: Element | null = doc.activeElement;
  while (current && current.shadowRoot && current.shadowRoot.activeElement) {
    current = current.shadowRoot.activeElement;
  }
  return current;
}

/**
 * Executa um teste dinâmico percorrendo os alvos focáveis da página para detectar armadilhas de
 * teclado (WCAG 2.1.2) ou perda de foco para o `<body>`, restaurando o foco original ao final.
 */
export function runDynamicFocusTrapTest(
  doc: Document,
  _win: Window,
  stops: KeyboardStopItem[],
): DynamicFocusAuditResult {
  const previousActive = getDeepActiveElement(doc) as HTMLElement | null;
  const testableStops = stops
    .filter((stop) => stop.elementRef && !stop.selector.includes(AUDITOR_HOST_ID))
    .slice(0, 60);

  const trappedSelectors: string[] = [];
  let lostFocusSteps = 0;

  for (const stop of testableStops) {
    const el = stop.elementRef as HTMLElement;
    if (typeof el.focus !== 'function') {
      continue;
    }

    try {
      el.focus({ preventScroll: true });
    } catch {
      continue;
    }

    const activeAfterFocus = getDeepActiveElement(doc);
    if (
      !activeAfterFocus ||
      activeAfterFocus === doc.body ||
      activeAfterFocus === doc.documentElement
    ) {
      lostFocusSteps += 1;
      continue;
    }

    const tabEvent = new KeyboardEvent('keydown', {
      key: 'Tab',
      code: 'Tab',
      bubbles: true,
      cancelable: true,
    });
    const notCancelled = el.dispatchEvent(tabEvent);

    // Se um script interceptou Tab com preventDefault() fora de um modal explícito, sinaliza possível armadilha
    const insideExplicitModal = Boolean(
      el.closest('dialog[open], [role="dialog"][aria-modal="true"]'),
    );
    if ((!notCancelled || tabEvent.defaultPrevented) && !insideExplicitModal) {
      trappedSelectors.push(stop.selector);
    }
  }

  if (previousActive && typeof previousActive.focus === 'function') {
    try {
      previousActive.focus({ preventScroll: true });
    } catch {
      // Ignora caso o elemento original tenha sido desconectado
    }
  }

  const passed = trappedSelectors.length === 0 && lostFocusSteps === 0;
  const summaryMessage = passed
    ? `Teste dinâmico de foco aprovado em ${testableStops.length} parada(s): nenhuma armadilha ou perda de foco detectada.`
    : `Teste dinâmico detectou ${trappedSelectors.length} possível(is) armadilha(s) de Tab e ${lostFocusSteps} perda(s) de foco em ${testableStops.length} parada(s).`;

  return {
    testedStopsCount: testableStops.length,
    trappedSelectors,
    lostFocusSteps,
    passed,
    summaryMessage,
  };
}
