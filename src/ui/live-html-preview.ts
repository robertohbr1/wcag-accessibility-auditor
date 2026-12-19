export interface ActiveHtmlEditRecord {
  issueId: string;
  originalElement: Element;
  originalHtml: string;
  appliedHtml: string;
  replacementNodes: Node[];
  primaryElement: Element | null;
}

export type ApplyHtmlEditResult =
  { ok: true; primaryElement: Element | null } | { ok: false; error: string };

const HTML_TAG_PATTERN = /<[a-z][\s\S]*>/i;

/**
 * Resolve o rascunho inicial para o editor de HTML: usa a sugestão `after` se ela contiver
 * uma tag HTML real (ignorando apenas comentários); caso contrário usa o `outerHTML` atual.
 */
export function resolveInitialHtmlDraft(element: Element, suggestedAfter?: string): string {
  if (suggestedAfter) {
    const withoutComments = suggestedAfter.replace(/<!--[\s\S]*?-->/g, '').trim();
    if (HTML_TAG_PATTERN.test(withoutComments)) {
      return suggestedAfter.trim();
    }
  }
  return element.outerHTML;
}

function sanitizePreviewFragment(fragment: DocumentFragment): void {
  fragment.querySelectorAll('script').forEach((node) => node.remove());
  for (const el of Array.from(fragment.querySelectorAll('*'))) {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      if (name.startsWith('on')) {
        el.removeAttribute(attr.name);
        continue;
      }
      if ((name === 'href' || name === 'src') && /^\s*javascript:/i.test(attr.value)) {
        el.removeAttribute(attr.name);
      }
    }
  }
}

/**
 * Controla edições temporárias de HTML sugerido diretamente no DOM da página auditada,
 * preservando a referência ao nó original para restauração com ouvintes intactos.
 */
export class LiveHtmlPreviewController {
  private readonly doc: Document;
  private readonly edits = new Map<string, ActiveHtmlEditRecord>();

  constructor(doc: Document) {
    this.doc = doc;
  }

  /**
   * Aplica o HTML editado no lugar do elemento alvo (ou atualiza uma edição já ativa).
   */
  public applyHtmlEdit(
    issueId: string,
    targetElement: Element,
    editedHtml: string,
  ): ApplyHtmlEditResult {
    const trimmed = editedHtml.trim();
    if (!trimmed) {
      return { ok: false, error: 'Informe um trecho HTML válido antes de aplicar.' };
    }

    const template = this.doc.createElement('template');
    template.innerHTML = trimmed;
    sanitizePreviewFragment(template.content);
    const replacementNodes = Array.from(template.content.childNodes);
    if (replacementNodes.length === 0) {
      return {
        ok: false,
        error: 'O trecho HTML informado não gerou elementos válidos após sanitização.',
      };
    }

    const existing = this.edits.get(issueId);
    let anchorParent: Node | null = null;
    let anchorBefore: Node | null = null;

    if (existing) {
      const firstLive = existing.replacementNodes.find((n) => n.parentNode);
      if (firstLive && firstLive.parentNode) {
        anchorParent = firstLive.parentNode;
        anchorBefore = firstLive;
      }
    } else if (targetElement.parentNode) {
      anchorParent = targetElement.parentNode;
      anchorBefore = targetElement;
    }

    if (!anchorParent || !anchorBefore) {
      return { ok: false, error: 'Elemento original não está mais conectado ao documento.' };
    }

    for (const node of replacementNodes) {
      anchorParent.insertBefore(node, anchorBefore);
    }

    if (existing) {
      for (const oldNode of existing.replacementNodes) {
        oldNode.parentNode?.removeChild(oldNode);
      }
    } else {
      anchorParent.removeChild(targetElement);
    }

    const primaryElement =
      (replacementNodes.find((n) => n.nodeType === 1) as Element | undefined) ?? null;

    this.edits.set(issueId, {
      issueId,
      originalElement: existing ? existing.originalElement : targetElement,
      originalHtml: existing ? existing.originalHtml : targetElement.outerHTML,
      appliedHtml: trimmed,
      replacementNodes,
      primaryElement,
    });

    return { ok: true, primaryElement };
  }

  public restoreEdit(issueId: string): boolean {
    const record = this.edits.get(issueId);
    if (!record) {
      return false;
    }
    const firstLive = record.replacementNodes.find((n) => n.parentNode);
    if (firstLive && firstLive.parentNode) {
      firstLive.parentNode.insertBefore(record.originalElement, firstLive);
    }
    for (const node of record.replacementNodes) {
      node.parentNode?.removeChild(node);
    }
    this.edits.delete(issueId);
    return true;
  }

  public isEditActive(issueId: string): boolean {
    return this.edits.has(issueId);
  }

  public getActiveEdit(issueId: string): ActiveHtmlEditRecord | undefined {
    return this.edits.get(issueId);
  }

  public getActiveCount(): number {
    return this.edits.size;
  }

  public restoreAll(): void {
    for (const issueId of Array.from(this.edits.keys())) {
      this.restoreEdit(issueId);
    }
  }

  public dispose(): void {
    this.restoreAll();
  }
}
