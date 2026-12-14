/**
 * Cache efêmero de estilos computados e retângulos de layout por execução de auditoria,
 * reduzindo reflows forçados sem reter referências DOM após o término do ciclo.
 */
export class LayoutSnapshotCache {
  private readonly styles = new WeakMap<Element, CSSStyleDeclaration>();
  private readonly rects = new WeakMap<Element, DOMRect>();

  public getComputedStyle(element: Element, win: Window): CSSStyleDeclaration {
    const cached = this.styles.get(element);
    if (cached) {
      return cached;
    }
    const computed = win.getComputedStyle(element);
    this.styles.set(element, computed);
    return computed;
  }

  public getBoundingClientRect(element: Element): DOMRect {
    const cached = this.rects.get(element);
    if (cached) {
      return cached;
    }
    const rect = element.getBoundingClientRect();
    this.rects.set(element, rect);
    return rect;
  }
}

let activeCache: LayoutSnapshotCache | null = null;

/**
 * Executa uma função síncrona com cache compartilhado de `getComputedStyle` e `getBoundingClientRect`.
 */
export function withLayoutSnapshotCache<T>(fn: () => T): T {
  if (activeCache) {
    return fn();
  }
  activeCache = new LayoutSnapshotCache();
  try {
    return fn();
  } finally {
    activeCache = null;
  }
}

/**
 * Retorna `CSSStyleDeclaration` usando o cache da auditoria ativa, quando houver.
 */
export function getCachedComputedStyle(element: Element, win: Window): CSSStyleDeclaration {
  return activeCache ? activeCache.getComputedStyle(element, win) : win.getComputedStyle(element);
}

/**
 * Retorna `DOMRect` usando o cache da auditoria ativa, quando houver.
 */
export function getCachedBoundingClientRect(element: Element): DOMRect {
  return activeCache ? activeCache.getBoundingClientRect(element) : element.getBoundingClientRect();
}
