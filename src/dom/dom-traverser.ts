import { AUDITOR_HOST_ID } from '../types/audit';

const MAX_BOUNDARY_DEPTH = 6;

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
 * e em `<iframe>` de mesma origem até profundidade máxima de 6 fronteiras.
 */
export function collectAuditableElements(doc: Document): Element[] {
  if (!doc.body) {
    return [];
  }

  const collected: Element[] = [];
  const visitedDocs = new Set<Document>([doc]);

  const walk = (container: Element | ShadowRoot, boundaryDepth: number): void => {
    for (const child of Array.from(container.children)) {
      if (child.id === AUDITOR_HOST_ID) {
        continue;
      }
      collected.push(child);

      if (child.shadowRoot && boundaryDepth < MAX_BOUNDARY_DEPTH) {
        walk(child.shadowRoot, boundaryDepth + 1);
      }

      if (child.tagName.toLowerCase() === 'iframe' && boundaryDepth < MAX_BOUNDARY_DEPTH) {
        const frameBody = tryReadIframeBody(child as HTMLIFrameElement, visitedDocs);
        if (frameBody) {
          walk(frameBody, boundaryDepth + 1);
        }
      }

      walk(child, boundaryDepth);
    }
  };

  walk(doc.body, 0);
  return collected;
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
