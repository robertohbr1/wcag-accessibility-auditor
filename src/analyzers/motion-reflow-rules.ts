import {
  collectAuditableElements,
  getFrameOffsetInTopWindow,
  getOwnerWindow,
} from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isHiddenFromScreenReader,
  isInsideAuditorHost,
  isVisuallyClippedSrOnly,
} from '../dom/element-inspector';
import { AuditIssue, AuditRunOptions, KeyboardStopItem } from '../types/audit';

interface ViewportRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface FixedOverlayEntry {
  el: Element;
  rect: ViewportRect;
  zIndex: number | null;
}

function toViewportRect(element: Element, topWin: Window): ViewportRect {
  const raw = element.getBoundingClientRect();
  const offset = getFrameOffsetInTopWindow(element, topWin);
  const left = raw.left + offset.x;
  const top = raw.top + offset.y;
  return {
    left,
    top,
    right: left + raw.width,
    bottom: top + raw.height,
    width: raw.width,
    height: raw.height,
  };
}

function parseOptionalZIndex(rawZ: string): number | null {
  const trimmed = (rawZ || '').trim();
  if (!trimmed || trimmed === 'auto') {
    return null;
  }
  const parsed = parseInt(trimmed, 10);
  return Number.isNaN(parsed) ? null : parsed;
}

function collectFixedStickyOverlays(
  doc: Document,
  win: Window,
  elements?: Element[],
): FixedOverlayEntry[] {
  const candidates = elements || collectAuditableElements(doc);
  const overlays: FixedOverlayEntry[] = [];

  for (const el of candidates) {
    if (isInsideAuditorHost(el) || !isElementVisible(el, win)) {
      continue;
    }
    const style = getOwnerWindow(el, win).getComputedStyle(el);
    if (style.position !== 'fixed' && style.position !== 'sticky') {
      continue;
    }
    const rect = toViewportRect(el, win);
    if (rect.width <= 0 || rect.height <= 0) {
      continue;
    }
    overlays.push({
      el,
      rect,
      zIndex: parseOptionalZIndex(style.zIndex),
    });
  }

  return overlays;
}

function doesOverlayObscureTarget(targetRect: ViewportRect, overlayRect: ViewportRect): boolean {
  if (targetRect.width <= 0 || targetRect.height <= 0) {
    return false;
  }
  const interLeft = Math.max(targetRect.left, overlayRect.left);
  const interTop = Math.max(targetRect.top, overlayRect.top);
  const interRight = Math.min(targetRect.right, overlayRect.right);
  const interBottom = Math.min(targetRect.bottom, overlayRect.bottom);
  if (interRight <= interLeft || interBottom <= interTop) {
    return false;
  }
  const interArea = (interRight - interLeft) * (interBottom - interTop);
  const targetArea = targetRect.width * targetRect.height;
  return targetArea > 0 && interArea / targetArea >= 0.85;
}

/**
 * Detecta se um elemento está visualmente encoberto (>= 85% da área) por barra/banner `fixed` ou `sticky` (WCAG 2.4.11).
 */
export function findObscuringFixedElement(
  element: Element,
  win: Window,
  cachedOverlays?: FixedOverlayEntry[],
): Element | null {
  const ownerDoc = element.ownerDocument || win.document;
  const overlays = cachedOverlays ?? collectFixedStickyOverlays(ownerDoc, win);
  if (overlays.length === 0) {
    return null;
  }

  const targetRect = toViewportRect(element, win);
  if (targetRect.width <= 0 || targetRect.height <= 0) {
    return null;
  }

  const targetStyle = getOwnerWindow(element, win).getComputedStyle(element);
  const targetZ = targetStyle.position === 'fixed' ? parseOptionalZIndex(targetStyle.zIndex) : null;

  for (const overlay of overlays) {
    if (overlay.el === element || overlay.el.contains(element) || element.contains(overlay.el)) {
      continue;
    }
    if (targetZ !== null && overlay.zIndex !== null && overlay.zIndex < targetZ) {
      continue;
    }
    if (doesOverlayObscureTarget(targetRect, overlay.rect)) {
      return overlay.el;
    }
  }

  return null;
}

function checkFocusObscuredByFixed(
  doc: Document,
  win: Window,
  elements: Element[],
  keyboardStops: KeyboardStopItem[],
  issueCounter: { value: number },
): AuditIssue[] {
  const overlays = collectFixedStickyOverlays(doc, win, elements);
  if (overlays.length === 0) {
    return [];
  }

  const issues: AuditIssue[] = [];
  for (const stop of keyboardStops) {
    if (!stop.elementRef) {
      continue;
    }
    const blocker = findObscuringFixedElement(stop.elementRef, win, overlays);
    if (!blocker) {
      continue;
    }

    const blockerSelector = buildUniqueSelector(blocker);
    issueCounter.value += 1;
    issues.push({
      id: `kbd-obscured-${issueCounter.value}`,
      ruleId: 'focus-obscured-by-fixed',
      wcagCriterion: '2.4.11 Foco Não Obscurecido (Mínimo)',
      wcagLevel: 'AA',
      category: 'keyboard',
      severity: 'warning',
      title: `Item focável encoberto por elemento fixo/sticky (${blockerSelector})`,
      description: `O controle #${stop.order} fica quase ou totalmente coberto pelo elemento ${blockerSelector} na viewport atual.`,
      recommendation:
        'Adicione scroll-margin-top / scroll-margin-bottom equivalente à altura da barra fixa ou reposicione o cabeçalho/rodapé fixo.',
      selector: stop.selector,
      snippet: stop.snippet,
      box: stop.box,
      elementRef: stop.elementRef,
    });
  }

  return issues;
}

function checkHorizontalReflowOverflow(
  doc: Document,
  win: Window,
  issueCounter: { value: number },
  options?: AuditRunOptions,
): AuditIssue[] {
  if (options?.scopeRoot || win.innerWidth <= 0) {
    return [];
  }
  const root = doc.documentElement;
  if (root.scrollWidth <= win.innerWidth + 4) {
    return [];
  }

  issueCounter.value += 1;
  return [
    {
      id: `reflow-horiz-${issueCounter.value}`,
      ruleId: 'reflow-horizontal-overflow',
      wcagCriterion: '1.4.10 Refluxo',
      wcagLevel: 'AA',
      category: 'contrast',
      severity: 'warning',
      title: `Estouro horizontal na página (${root.scrollWidth}px > ${win.innerWidth}px)`,
      description:
        'A página exige rolagem horizontal na largura atual da janela, dificultando a leitura com zoom ou telas estreitas.',
      recommendation:
        'Substitua larguras fixas por layouts responsivos (max-width: 100%, flex-wrap, grid responsivo) para evitar barra horizontal.',
      selector: 'html',
      snippet: '<html>',
      box: getElementBoundingBox(root, win),
      elementRef: root,
    },
  ];
}

function hasDirectReadableText(element: Element): boolean {
  return Array.from(element.childNodes).some(
    (node) => node.nodeType === 3 && Boolean((node.textContent || '').trim()),
  );
}

function checkClippedTextContainers(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (
      !isElementVisible(el, win) ||
      isHiddenFromScreenReader(el, win) ||
      isVisuallyClippedSrOnly(el, win)
    ) {
      continue;
    }
    if (!hasDirectReadableText(el)) {
      continue;
    }

    const style = getOwnerWindow(el, win).getComputedStyle(el);
    const clipsY =
      style.overflow === 'hidden' ||
      style.overflow === 'clip' ||
      style.overflowY === 'hidden' ||
      style.overflowY === 'clip';
    if (!clipsY) {
      continue;
    }

    const htmlEl = el as HTMLElement;
    if (htmlEl.clientHeight <= 2 || htmlEl.scrollHeight <= htmlEl.clientHeight + 2) {
      continue;
    }

    issueCounter.value += 1;
    issues.push({
      id: `reflow-clip-${issueCounter.value}`,
      ruleId: 'text-overflow-clipped',
      wcagCriterion: '1.4.4 / 1.4.10 Recorte de Texto',
      wcagLevel: 'AA',
      category: 'contrast',
      severity: 'warning',
      title: 'Texto cortado em container com altura fixa e overflow: hidden',
      description: `O container possui altura útil de ${htmlEl.clientHeight}px, mas o conteúdo precisa de ${htmlEl.scrollHeight}px e está sendo recortado.`,
      recommendation:
        'Use min-height em vez de height fixa e evite overflow: hidden em blocos de texto.',
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box: getElementBoundingBox(el, win),
      elementRef: el,
    });
  }
  return issues;
}

function collectReducedMotionSelectors(doc: Document): string[] {
  const selectors: string[] = [];
  for (const sheet of Array.from(doc.styleSheets)) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }
    for (const rule of Array.from(rules)) {
      if (!('media' in rule) || !('cssRules' in rule)) {
        continue;
      }
      const mediaRule = rule as CSSMediaRule;
      if (!/prefers-reduced-motion\s*:\s*reduce/i.test(mediaRule.media.mediaText || '')) {
        continue;
      }
      for (const inner of Array.from(mediaRule.cssRules)) {
        if ('selectorText' in inner && typeof (inner as CSSStyleRule).selectorText === 'string') {
          selectors.push((inner as CSSStyleRule).selectorText);
        }
      }
    }
  }
  return selectors;
}

function checkInfiniteAnimations(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const reducedSelectors = collectReducedMotionSelectors(doc);
  const issues: AuditIssue[] = [];

  for (const el of elements) {
    if (!isElementVisible(el, win)) {
      continue;
    }
    const style = getOwnerWindow(el, win).getComputedStyle(el);
    const iter = (style.animationIterationCount || '').trim().toLowerCase();
    const animName = (style.animationName || '').trim().toLowerCase();
    const animDuration = (style.animationDuration || '').trim().toLowerCase();

    if (
      iter !== 'infinite' ||
      !animName ||
      animName === 'none' ||
      animDuration === '0s' ||
      animDuration === '0ms'
    ) {
      continue;
    }

    const coveredByReducedMotion = reducedSelectors.some((sel) => {
      try {
        return el.matches(sel);
      } catch {
        return false;
      }
    });
    if (coveredByReducedMotion) {
      continue;
    }

    issueCounter.value += 1;
    issues.push({
      id: `motion-reduced-${issueCounter.value}`,
      ruleId: 'animation-ignores-reduced-motion',
      wcagCriterion: '2.2.2 / 2.3.3 Movimento e Animações',
      wcagLevel: 'AA',
      category: 'keyboard',
      severity: 'warning',
      title: 'Animação CSS infinita sem regra prefers-reduced-motion: reduce',
      description: `A animação "${style.animationName}" executa em loop contínuo sem media query para respeitar usuários sensíveis a movimento.`,
      recommendation:
        'Adicione @media (prefers-reduced-motion: reduce) desativando ou reduzindo a animação.',
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box: getElementBoundingBox(el, win),
      elementRef: el,
    });
  }

  return issues;
}

/**
 * Avalia obstrução de foco por barras fixas (2.4.11), refluxo/estouro horizontal e recorte de texto (1.4.4 / 1.4.10)
 * e animações infinitas que ignoram `prefers-reduced-motion` (2.2.2 / 2.3.3).
 */
export function analyzeMotionAndReflowRules(
  doc: Document,
  win: Window,
  elements: Element[],
  keyboardStops: KeyboardStopItem[],
  issueCounter: { value: number },
  options?: AuditRunOptions,
): AuditIssue[] {
  return [
    ...checkFocusObscuredByFixed(doc, win, elements, keyboardStops, issueCounter),
    ...checkHorizontalReflowOverflow(doc, win, issueCounter, options),
    ...checkClippedTextContainers(win, elements, issueCounter),
    ...checkInfiniteAnimations(doc, win, elements, issueCounter),
  ];
}
