import {
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isInsideAuditorHost,
} from '../dom/element-inspector';
import { BoundingBox } from '../types/audit';

export interface VisualDomOrderMismatch {
  selector: string;
  containerSelector: string;
  reason: string;
  domIndex: number;
  visualIndex: number;
  elementRef?: Element;
  box?: BoundingBox;
}

const MAX_VISUAL_ORDER_MISMATCHES = 20;

/**
 * Detecta divergências confiáveis entre a ordem visual e a ordem do DOM/teclado em
 * containers `flex` ou `grid` (`flex-direction: *-reverse` ou `order` CSS fora de sequência).
 */
export function detectVisualVsDomOrderMismatches(
  doc: Document,
  win: Window,
): VisualDomOrderMismatch[] {
  const results: VisualDomOrderMismatch[] = [];
  const all = doc.querySelectorAll('*');

  for (const container of Array.from(all)) {
    if (results.length >= MAX_VISUAL_ORDER_MISMATCHES) {
      break;
    }
    if (isInsideAuditorHost(container) || !isElementVisible(container, win)) {
      continue;
    }
    const style = win.getComputedStyle(container);
    const display = (style.display || '').toLowerCase();
    const isFlex = display === 'flex' || display === 'inline-flex';
    const isGrid = display === 'grid' || display === 'inline-grid';
    if (!isFlex && !isGrid) {
      continue;
    }

    const visibleChildren = Array.from(container.children).filter(
      (child) => !isInsideAuditorHost(child) && isElementVisible(child, win),
    );
    if (visibleChildren.length < 2) {
      continue;
    }

    const containerSelector = buildUniqueSelector(container);
    const flexDir = (style.flexDirection || '').toLowerCase();
    if (isFlex && (flexDir === 'row-reverse' || flexDir === 'column-reverse')) {
      visibleChildren.forEach((child, domIdx) => {
        if (results.length >= MAX_VISUAL_ORDER_MISMATCHES) {
          return;
        }
        const visualIdx = visibleChildren.length - 1 - domIdx;
        if (visualIdx === domIdx) {
          return;
        }
        results.push({
          selector: buildUniqueSelector(child),
          containerSelector,
          reason: `flex-direction: ${flexDir}`,
          domIndex: domIdx + 1,
          visualIndex: visualIdx + 1,
          elementRef: child,
          box: getElementBoundingBox(child, win),
        });
      });
      continue;
    }

    const indexed = visibleChildren.map((child, domIdx) => {
      const childStyle = win.getComputedStyle(child);
      const parsedOrder = parseInt(childStyle.order || '0', 10);
      return {
        child,
        domIdx,
        order: Number.isFinite(parsedOrder) ? parsedOrder : 0,
      };
    });
    const visualSorted = [...indexed].sort((a, b) => a.order - b.order || a.domIdx - b.domIdx);
    visualSorted.forEach((entry, visualIdx) => {
      if (results.length >= MAX_VISUAL_ORDER_MISMATCHES || entry.domIdx === visualIdx) {
        return;
      }
      results.push({
        selector: buildUniqueSelector(entry.child),
        containerSelector,
        reason: `CSS order: ${entry.order}`,
        domIndex: entry.domIdx + 1,
        visualIndex: visualIdx + 1,
        elementRef: entry.child,
        box: getElementBoundingBox(entry.child, win),
      });
    });
  }

  return results;
}
