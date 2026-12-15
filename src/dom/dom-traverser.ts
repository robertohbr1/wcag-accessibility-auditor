import { AUDITOR_HOST_ID, SkippedIframeInfo, SkippedIframeReason } from '../types/audit';

const MAX_BOUNDARY_DEPTH = 6;

export interface CollectElementsOptions {
  scopeRoot?: Element;
  excludedSelectors?: string[];
}

export interface CollectElementsResult {
  elements: Element[];
  skippedIframes: SkippedIframeInfo[];
}

/**
 * Verifica de forma segura entre Realms (Node/JSDOM/iframes) se um nó é um `Element`.
 */
export function isElementNode(node: Node | null | undefined): node is Element {
  return Boolean(node && node.nodeType === 1);
}

/**
 * Indica se um nó corresponde a um `ShadowRoot` anexado a um elemento host.
 */
export function isShadowRootNode(node: Node | null): node is ShadowRoot {
  return Boolean(
    node && node.nodeType === 11 && 'host' in node && isElementNode((node as ShadowRoot).host),
  );
}

function isSelfOrAncestorAuditorHost(element: Element): boolean {
  let current: Element | null = element;
  while (current !== null) {
    if (current.id === AUDITOR_HOST_ID) {
      return true;
    }
    current = getComposedParentElement(current);
  }
  return false;
}

function matchesExcludedSelectors(element: Element, selectors: string[]): boolean {
  for (const selector of selectors) {
    try {
      if (element.matches(selector)) {
        return true;
      }
    } catch {
      // Ignora seletor CSS inválido fornecido externamente
    }
  }
  return false;
}

function resolveUrlOrigin(rawUrl: string, baseHref: string): string {
  if (!rawUrl) {
    return '(desconhecida)';
  }
  try {
    return new URL(rawUrl, baseHref || 'http://localhost').origin;
  } catch {
    return '(desconhecida)';
  }
}

function buildIframeSelector(iframe: Element): string {
  const id = (iframe.getAttribute('id') || '').trim();
  if (id) {
    return `#${id}`;
  }
  const name = (iframe.getAttribute('name') || '').trim();
  if (name) {
    return `iframe[name="${name.replace(/"/g, '\\"')}"]`;
  }
  const src = (iframe.getAttribute('src') || '').trim();
  if (src) {
    return `iframe[src="${src.slice(0, 80).replace(/"/g, '\\"')}"]`;
  }
  const parent = iframe.parentElement;
  if (parent) {
    const siblings = Array.from(parent.children).filter(
      (child) => child.tagName.toLowerCase() === 'iframe',
    );
    const idx = siblings.indexOf(iframe);
    if (idx >= 0) {
      return `iframe:nth-of-type(${idx + 1})`;
    }
  }
  return 'iframe';
}

function classifyInaccessibleIframe(
  iframe: HTMLIFrameElement,
  hostDoc: Document,
  boundaryDepth: number,
  visitedDocs: Set<Document>,
): { body: HTMLElement | null; skippedReason?: SkippedIframeReason } {
  if (boundaryDepth >= MAX_BOUNDARY_DEPTH) {
    return { body: null, skippedReason: 'max-depth' };
  }

  const sandboxAttr = iframe.getAttribute('sandbox');
  const rawSrc = (iframe.getAttribute('src') || '').trim();

  try {
    const frameDoc = iframe.contentDocument;
    if (frameDoc && frameDoc.body) {
      if (visitedDocs.has(frameDoc)) {
        return { body: null };
      }
      visitedDocs.add(frameDoc);
      return { body: frameDoc.body };
    }
  } catch {
    return { body: null, skippedReason: 'cross-origin' };
  }

  if (sandboxAttr !== null) {
    const tokens = sandboxAttr.toLowerCase().split(/\s+/).filter(Boolean);
    if (!tokens.includes('allow-same-origin')) {
      return { body: null, skippedReason: 'sandboxed' };
    }
  }

  if (rawSrc && /^https?:\/\//i.test(rawSrc)) {
    const hostHref = hostDoc.defaultView?.location?.href || hostDoc.URL || 'http://localhost';
    const hostOrigin = resolveUrlOrigin(hostHref, 'http://localhost');
    const iframeOrigin = resolveUrlOrigin(rawSrc, hostHref);
    if (
      iframeOrigin !== '(desconhecida)' &&
      hostOrigin !== '(desconhecida)' &&
      iframeOrigin !== hostOrigin
    ) {
      return { body: null, skippedReason: 'cross-origin' };
    }
  }

  return { body: null };
}

/**
 * Coleta elementos auditáveis em ordem DOM e registra metadados de `<iframe>` que não puderam
 * ser inspecionados (cross-origin, sandboxed sem `allow-same-origin` ou profundidade máxima).
 */
export function collectAuditableElementsWithMeta(
  doc: Document,
  options?: CollectElementsOptions,
): CollectElementsResult {
  if (!doc.body && !options?.scopeRoot) {
    return { elements: [], skippedIframes: [] };
  }

  const collected: Element[] = [];
  const skippedIframes: SkippedIframeInfo[] = [];
  const visitedDocs = new Set<Document>([doc]);
  const visitedElements = new Set<Element>();
  const recordedSkipped = new Set<Element>();
  const excludedSelectors = (options?.excludedSelectors || [])
    .map((sel) => sel.trim())
    .filter(Boolean);
  const hostHref = doc.defaultView?.location?.href || doc.URL || 'http://localhost';

  const recordSkippedIframe = (iframe: Element, reason: SkippedIframeReason): void => {
    if (recordedSkipped.has(iframe)) {
      return;
    }
    recordedSkipped.add(iframe);
    const src = (iframe.getAttribute('src') || '').trim();
    const title = (iframe.getAttribute('title') || iframe.getAttribute('aria-label') || '').trim();
    skippedIframes.push({
      selector: buildIframeSelector(iframe),
      src,
      origin: resolveUrlOrigin(src, hostHref),
      title,
      reason,
    });
  };

  const visitElement = (element: Element, boundaryDepth: number, inShadowRoot: boolean): void => {
    if (
      element.id === AUDITOR_HOST_ID ||
      visitedElements.has(element) ||
      matchesExcludedSelectors(element, excludedSelectors)
    ) {
      return;
    }

    visitedElements.add(element);
    collected.push(element);

    if (element.shadowRoot && boundaryDepth < MAX_BOUNDARY_DEPTH) {
      walkContainer(element.shadowRoot, boundaryDepth + 1, true);
    }

    if (element.tagName.toLowerCase() === 'iframe') {
      const outcome = classifyInaccessibleIframe(
        element as HTMLIFrameElement,
        doc,
        boundaryDepth,
        visitedDocs,
      );
      if (outcome.body) {
        walkContainer(outcome.body, boundaryDepth + 1, false);
      } else if (outcome.skippedReason) {
        recordSkippedIframe(element, outcome.skippedReason);
      }
    }

    if (inShadowRoot && element.tagName.toLowerCase() === 'slot') {
      const slotEl = element as HTMLSlotElement;
      if (typeof slotEl.assignedElements === 'function') {
        const assigned = slotEl.assignedElements({ flatten: true });
        if (assigned.length > 0) {
          for (const assignedEl of assigned) {
            visitElement(assignedEl, boundaryDepth, false);
          }
          return;
        }
      }
    }

    walkContainer(element, boundaryDepth, inShadowRoot);
  };

  const walkContainer = (
    container: Element | ShadowRoot,
    boundaryDepth: number,
    inShadowRoot: boolean,
  ): void => {
    for (const child of Array.from(container.children)) {
      visitElement(child, boundaryDepth, inShadowRoot);
    }
  };

  if (options?.scopeRoot) {
    if (!isSelfOrAncestorAuditorHost(options.scopeRoot)) {
      visitElement(options.scopeRoot, 0, false);
    }
    return { elements: collected, skippedIframes };
  }

  if (doc.body) {
    walkContainer(doc.body, 0, false);
  }
  return { elements: collected, skippedIframes };
}

/**
 * Coleta todos os elementos auditáveis em ordem de leitura DOM, entrando em Shadow DOM aberto
 * (incluindo nós distribuídos por `<slot>`) e em `<iframe>` de mesma origem até profundidade máxima de 6 fronteiras.
 */
export function collectAuditableElements(
  doc: Document,
  options?: CollectElementsOptions,
): Element[] {
  return collectAuditableElementsWithMeta(doc, options).elements;
}

/**
 * Indica se o elemento ou algum ancestral composto possui o atributo `inert`.
 */
export function isInertElement(element: Element): boolean {
  let current: Element | null = element;
  while (current !== null) {
    if (current.hasAttribute('inert')) {
      return true;
    }
    current = getComposedParentElement(current);
  }
  return false;
}

/**
 * Retorna a `Window` dona do documento de `element` (ex.: janela do iframe ou janela principal).
 */
export function getOwnerWindow(element: Element, fallbackWin: Window): Window {
  return element.ownerDocument?.defaultView || fallbackWin;
}

/**
 * Retorna o pai lógico composto, atravessando limites de `ShadowRoot` até seu elemento `host`.
 */
export function getComposedParentElement(element: Element): Element | null {
  if (element.parentElement) {
    return element.parentElement;
  }
  const parent = element.parentNode;
  return isShadowRootNode(parent) ? parent.host : null;
}

/**
 * Calcula o deslocamento acumulado (`left`, `top`) de um elemento dentro de iframes de mesma origem
 * em relação à viewport da janela principal (`topWin`).
 */
export function getFrameOffsetInTopWindow(
  element: Element,
  topWin: Window,
): { x: number; y: number } {
  if (!element.ownerDocument || element.ownerDocument === topWin.document) {
    return { x: 0, y: 0 };
  }

  let x = 0;
  let y = 0;
  let currentWin: Window | null = element.ownerDocument.defaultView;
  let hops = 0;

  while (currentWin && currentWin !== topWin && hops < MAX_BOUNDARY_DEPTH) {
    let frameEl: Element | null = null;
    try {
      frameEl = currentWin.frameElement;
    } catch {
      break;
    }
    if (!frameEl) {
      break;
    }
    const rect = frameEl.getBoundingClientRect();
    x += rect.left;
    y += rect.top;
    currentWin = frameEl.ownerDocument?.defaultView || null;
    hops += 1;
  }

  return { x, y };
}

/**
 * Busca um elemento pelo `id` dentro da raiz local (`ShadowRoot` ou `Document` de iframe),
 * com fallback para o documento de origem ou documento principal.
 */
export function findElementByIdInRoot(
  contextElement: Element,
  id: string,
  fallbackDoc: Document,
): HTMLElement | null {
  const normalized = id.trim();
  if (!normalized) {
    return null;
  }
  const root = contextElement.getRootNode();
  if (root && typeof (root as ShadowRoot | Document).getElementById === 'function') {
    const localMatch = (root as ShadowRoot | Document).getElementById(normalized);
    if (localMatch) {
      return localMatch as HTMLElement;
    }
  }
  return (contextElement.ownerDocument || fallbackDoc).getElementById(normalized);
}
