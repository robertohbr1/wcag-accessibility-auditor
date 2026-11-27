import { isElementNode } from '../dom/dom-traverser';
import { isInsideAuditorHost } from '../dom/element-inspector';
import { AUDITOR_HOST_ID } from '../types/audit';

const WATCHED_ATTRIBUTES = [
  'class',
  'style',
  'hidden',
  'open',
  'aria-hidden',
  'aria-invalid',
  'aria-expanded',
  'disabled',
  'inert',
];

function isAuditorAuxiliaryNode(node: Node | null): boolean {
  if (!node) {
    return false;
  }
  if (isInsideAuditorHost(node)) {
    return true;
  }
  let cursor: Node | null = node;
  while (cursor !== null) {
    if (isElementNode(cursor) && (cursor.id === AUDITOR_HOST_ID || cursor.id.startsWith('wcag-'))) {
      return true;
    }
    cursor = cursor.parentNode;
  }
  return false;
}

function isInternalAuditorMutation(mutation: MutationRecord): boolean {
  if (isAuditorAuxiliaryNode(mutation.target)) {
    return true;
  }
  if (mutation.type !== 'childList') {
    return false;
  }
  const changedNodes = [...Array.from(mutation.addedNodes), ...Array.from(mutation.removedNodes)];
  return changedNodes.length > 0 && changedNodes.every((node) => isAuditorAuxiliaryNode(node));
}

/**
 * Observa mutações relevantes do DOM em aplicações SPA para disparar revalidação automática
 * com debounce, ignorando qualquer nó ou atributo pertencente ao próprio validador.
 */
export class SpaMutationWatcher {
  private readonly doc: Document;
  private readonly onRelevantMutation: () => void;
  private readonly debounceMs: number;
  private observer: MutationObserver | null = null;
  private debounceTimer: ReturnType<typeof setTimeout> | undefined;
  private enabled = false;

  constructor(doc: Document, onRelevantMutation: () => void, debounceMs = 500) {
    this.doc = doc;
    this.onRelevantMutation = onRelevantMutation;
    this.debounceMs = debounceMs;
  }

  private scheduleCallback(): void {
    if (this.debounceTimer !== undefined) {
      clearTimeout(this.debounceTimer);
    }
    this.debounceTimer = setTimeout(() => {
      this.debounceTimer = undefined;
      if (this.enabled) {
        this.onRelevantMutation();
      }
    }, this.debounceMs);
  }

  /**
   * Retorna `true` quando o monitoramento automático de SPA está ativo.
   */
  public isEnabled(): boolean {
    return this.enabled;
  }

  /**
   * Liga ou desliga a observação de mutações no `<body>`.
   */
  public setEnabled(enabled: boolean): void {
    if (this.enabled === enabled) {
      return;
    }
    this.enabled = enabled;

    if (!enabled) {
      this.observer?.disconnect();
      this.observer = null;
      if (this.debounceTimer !== undefined) {
        clearTimeout(this.debounceTimer);
        this.debounceTimer = undefined;
      }
      return;
    }

    if (!this.doc.body || typeof MutationObserver === 'undefined') {
      return;
    }

    this.observer = new MutationObserver((records) => {
      if (!this.enabled) {
        return;
      }
      const hasExternalChange = records.some((record) => !isInternalAuditorMutation(record));
      if (hasExternalChange) {
        this.scheduleCallback();
      }
    });

    this.observer.observe(this.doc.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: WATCHED_ATTRIBUTES,
    });
  }

  /**
   * Desconecta o observador e cancela timers pendentes.
   */
  public dispose(): void {
    this.setEnabled(false);
  }
}
