import { collectAuditableElements, getOwnerWindow } from '../dom/dom-traverser';
import { getCachedComputedStyle } from '../dom/layout-snapshot-cache';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isHiddenFromScreenReader,
  isInsideAuditorHost,
  isVisuallyClippedSrOnly,
} from '../dom/element-inspector';
import { TextSpacingClipEntry } from '../types/audit';

const OVERLAP_CANDIDATE_SELECTOR =
  'a, button, input:not([type="hidden"]), select, textarea, label, h1, h2, h3, h4, h5, h6, p, span, li, strong, small';
const MIN_ELEMENT_SIDE_PX = 8;
const MIN_INTERSECTION_SIDE_PX = 4;
const MIN_OVERLAP_RATIO = 0.35;

function isPositionedOverlay(style: CSSStyleDeclaration): boolean {
  const pos = style.position;
  return pos === 'fixed' || pos === 'sticky' || pos === 'absolute';
}

function hasVisibleLabelOrContent(el: Element): boolean {
  const tag = el.tagName.toLowerCase();
  if (tag === 'input' || tag === 'select' || tag === 'textarea') {
    return true;
  }
  return Boolean((el.textContent || '').replace(/\s+/g, ' ').trim());
}

/**
 * Detecta pares de elementos irmãos visíveis (texto ou controles interativos) com sobreposição
 * visual significativa (>= 35% da área do menor elemento), útil tanto na auditoria estática
 * quanto após aplicar Texto 200% ou Espaçamento 1.4.12.
 */
export function findOverlappingSiblingElements(
  elements: Element[],
  win: Window,
): TextSpacingClipEntry[] {
  const siblingsByParent = new Map<Element, Array<{ el: Element; rect: DOMRect }>>();

  for (const el of elements) {
    if (
      isInsideAuditorHost(el) ||
      !el.parentElement ||
      !el.matches(OVERLAP_CANDIDATE_SELECTOR) ||
      !isElementVisible(el, win) ||
      isHiddenFromScreenReader(el, win) ||
      isVisuallyClippedSrOnly(el, win) ||
      !hasVisibleLabelOrContent(el)
    ) {
      continue;
    }
    const style = getCachedComputedStyle(el, getOwnerWindow(el, win));
    if (isPositionedOverlay(style)) {
      continue;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width < MIN_ELEMENT_SIDE_PX || rect.height < MIN_ELEMENT_SIDE_PX) {
      continue;
    }
    const group = siblingsByParent.get(el.parentElement) ?? [];
    group.push({ el, rect });
    siblingsByParent.set(el.parentElement, group);
  }

  const flagged = new Set<Element>();
  const entries: TextSpacingClipEntry[] = [];

  for (const group of siblingsByParent.values()) {
    if (group.length < 2) {
      continue;
    }
    for (let i = 0; i < group.length; i += 1) {
      const a = group[i];
      for (let j = i + 1; j < group.length; j += 1) {
        const b = group[j];
        if (a.el.contains(b.el) || b.el.contains(a.el)) {
          continue;
        }
        const interW = Math.min(a.rect.right, b.rect.right) - Math.max(a.rect.left, b.rect.left);
        const interH = Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.top, b.rect.top);
        if (interW < MIN_INTERSECTION_SIDE_PX || interH < MIN_INTERSECTION_SIDE_PX) {
          continue;
        }
        const interArea = interW * interH;
        const minArea = Math.min(a.rect.width * a.rect.height, b.rect.width * b.rect.height);
        if (minArea <= 0 || interArea / minArea < MIN_OVERLAP_RATIO) {
          continue;
        }
        if (!flagged.has(b.el)) {
          flagged.add(b.el);
          entries.push({
            selector: buildUniqueSelector(b.el),
            snippet: buildElementSnippet(b.el),
            textSample: (b.el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60),
            box: getElementBoundingBox(b.el, win),
            elementRef: b.el,
          });
        }
      }
    }
  }

  return entries;
}

/**
 * Localiza elementos visíveis (priorizando folhas) que ultrapassam a borda direita da viewport
 * de referência, identificando os culpados diretos de estouro horizontal (WCAG 1.4.10).
 */
export function findHorizontalOverflowCulprits(
  doc: Document,
  win: Window,
  refWidth?: number,
  maxCulprits: number = 20,
): TextSpacingClipEntry[] {
  const effectiveRefWidth =
    refWidth ?? (win.innerWidth || doc.documentElement?.clientWidth || 1280);
  const rawCulprits: Element[] = [];
  for (const el of collectAuditableElements(doc)) {
    if (isInsideAuditorHost(el) || !isElementVisible(el, win)) {
      continue;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      continue;
    }
    if (rect.right > effectiveRefWidth + 2) {
      rawCulprits.push(el);
    }
  }
  const culpritSet = new Set(rawCulprits);
  const leafCulprits = rawCulprits.filter(
    (el) => !Array.from(el.children).some((child) => culpritSet.has(child)),
  );
  const selected = (leafCulprits.length > 0 ? leafCulprits : rawCulprits).slice(0, maxCulprits);
  return selected.map((el) => ({
    selector: buildUniqueSelector(el),
    snippet: buildElementSnippet(el),
    textSample: (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60),
    box: getElementBoundingBox(el, win),
    elementRef: el,
  }));
}
