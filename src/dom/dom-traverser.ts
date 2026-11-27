import { AUDITOR_HOST_ID } from '../types/audit';

const MAX_BOUNDARY_DEPTH = 6;

export interface CollectElementsOptions {
  scopeRoot?: Element;
  excludedSelectors?: string[];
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

function tryReadIframeBody(
  iframe: HTMLIFrameElement,
  visitedDocs: Set<Document>,
): HTMLElement | null {
  try {
    const frameDoc = iframe.contentDocument;
    if (!frameDoc || !frameDoc.body || visitedDocs.has(frameDoc)) {
      return null;
    }
    visitedDocs.add(frameDoc);
    return frameDoc.body;
  } catch {
    // Iframes cross-origin bloqueiam acesso a contentDocument por segurança do navegador
    return null;
  }
}

/**
 * Coleta todos os elementos auditáveis em ordem de leitura DOM, entrando em Shadow DOM aberto
 * (incluindo nós distribuídos por `<slot>`) e em `<iframe>` de mesma origem até profundidade máxima de 6 fronteiras.
 */
export function collectAuditableElements(
  doc: Document,
  options?: CollectElementsOptions,
): Element[] {
  if (!doc.body && !options?.scopeRoot) {
    return [];
  }

  const collected: Element[] = [];
  const visitedDocs = new Set<Document>([doc]);
  const visitedElements = new Set<Element>();
  const excludedSelectors = (options?.excludedSelectors || [])
    .map((sel) => sel.trim())
    .filter(Boolean);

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

    if (element.tagName.toLowerCase() === 'iframe' && boundaryDepth < MAX_BOUNDARY_DEPTH) {
      const frameBody = tryReadIframeBody(element as HTMLIFrameElement, visitedDocs);
      if (frameBody) {
        walkContainer(frameBody, boundaryDepth + 1, false);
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
    return collected;
  }

  if (doc.body) {
    walkContainer(doc.body, 0, false);
  }
  return collected;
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
