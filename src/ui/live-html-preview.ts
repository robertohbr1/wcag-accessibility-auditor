import { buildUniqueSelector } from '../dom/element-inspector';
import { isShadowRootNode } from '../dom/dom-traverser';
import { isCssCodeInput, normalizeCssForLivePreview } from './live-fix-draft-builder';

export interface ActiveHtmlEditRecord {
  issueId: string;
  kind: 'replace' | 'attributes' | 'style';
  originalElement: Element;
  originalHtml: string;
  appliedHtml: string;
  replacementNodes: Node[];
  primaryElement: Element | null;
  previousAttributes?: Map<string, string | null>;
  previousHeadTitle?: { element: HTMLTitleElement; text: string };
  insertedChildNodes?: Node[];
  styleElement?: HTMLStyleElement;
  appliedCss?: string;
}

export type ApplyHtmlEditResult =
  | { ok: true; primaryElement: Element | null; mode?: 'html' | 'css' }
  | { ok: false; error: string };

export interface ApplyHtmlEditOptions {
  /**
   * Aplicação silenciosa (digitação ao vivo ou lote): não re-renderiza o painel,
   * não rola a página nem anuncia ao leitor de tela a cada alteração.
   */
  silent?: boolean;
}

export type ApplyHtmlEditHandler = (
  issueId: string,
  element: Element,
  html: string,
  options?: ApplyHtmlEditOptions,
) => ApplyHtmlEditResult;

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

function sanitizePreviewElement(el: Element): void {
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

function sanitizePreviewFragment(root: ParentNode): void {
  root.querySelectorAll('script').forEach((node) => node.remove());
  for (const el of Array.from(root.querySelectorAll('*'))) {
    sanitizePreviewElement(el);
  }
}

function isSafeAttribute(name: string, value: string): boolean {
  const lower = name.toLowerCase();
  if (lower.startsWith('on')) {
    return false;
  }
  if ((lower === 'href' || lower === 'src') && /^\s*javascript:/i.test(value)) {
    return false;
  }
  return true;
}

function parseSanitizedFragment(
  ownerDoc: Document,
  html: string,
): { ok: true; nodes: Node[] } | { ok: false; error: string } {
  try {
    const template = ownerDoc.createElement('template');
    template.innerHTML = html;
    sanitizePreviewFragment(template.content);
    const nodes = Array.from(template.content.childNodes);
    if (nodes.length === 0) {
      return {
        ok: false,
        error: 'O trecho HTML informado não gerou elementos válidos após sanitização.',
      };
    }
    return { ok: true, nodes };
  } catch (templateErr) {
    // Fallback para páginas com CSP Trusted Types estrita onde template.innerHTML lança TypeError.
    try {
      const parser = new DOMParser();
      const parsed = parser.parseFromString(`<!DOCTYPE html><body>${html}</body>`, 'text/html');
      sanitizePreviewFragment(parsed.body);
      const nodes = Array.from(parsed.body.childNodes).map((node) =>
        ownerDoc.importNode(node, true),
      );
      if (nodes.length === 0) {
        return {
          ok: false,
          error: 'O trecho HTML informado não gerou elementos válidos após sanitização.',
        };
      }
      return { ok: true, nodes };
    } catch {
      const msg = templateErr instanceof Error ? templateErr.message : String(templateErr);
      return { ok: false, error: `Falha ao interpretar HTML (CSP/sintaxe): ${msg}` };
    }
  }
}

function parseOpeningTagElement(
  ownerDoc: Document,
  html: string,
  expectedTag: string,
): Element | null {
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    if (expectedTag === 'html') return doc.documentElement;
    if (expectedTag === 'body') return doc.body;
    if (expectedTag === 'head') return doc.head;
    return ownerDoc.body.firstElementChild;
  } catch {
    return null;
  }
}

function syncElementAttributes(
  target: Element,
  source: Element,
  savedMap: Map<string, string | null>,
): void {
  for (const attr of Array.from(source.attributes)) {
    if (!isSafeAttribute(attr.name, attr.value)) {
      continue;
    }
    if (!savedMap.has(attr.name)) {
      savedMap.set(attr.name, target.getAttribute(attr.name));
    }
    target.setAttribute(attr.name, attr.value);
  }
}

export interface InlineDiffToken {
  kind: 'same' | 'added' | 'removed';
  text: string;
}

/**
 * Gera tokens de diff simples por atributo/palavra para exibição colorida inline no editor ao vivo.
 */
export function computeInlineHtmlDiffTokens(before: string, after: string): InlineDiffToken[] {
  const splitTokens = (raw: string): string[] =>
    raw.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const a = splitTokens(before);
  const b = splitTokens(after);
  const result: InlineDiffToken[] = [];
  let i = 0;
  let j = 0;

  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      result.push({ kind: 'same', text: a[i] });
      i += 1;
      j += 1;
      continue;
    }
    const nextInB = b.indexOf(a[i], j + 1);
    const nextInA = a.indexOf(b[j], i + 1);
    if (nextInB !== -1 && (nextInA === -1 || nextInB - j <= nextInA - i)) {
      while (j < nextInB) {
        result.push({ kind: 'added', text: b[j] });
        j += 1;
      }
      continue;
    }
    if (nextInA !== -1) {
      while (i < nextInA) {
        result.push({ kind: 'removed', text: a[i] });
        i += 1;
      }
      continue;
    }
    result.push({ kind: 'removed', text: a[i] });
    result.push({ kind: 'added', text: b[j] });
    i += 1;
    j += 1;
  }
  while (i < a.length) {
    result.push({ kind: 'removed', text: a[i] });
    i += 1;
  }
  while (j < b.length) {
    result.push({ kind: 'added', text: b[j] });
    j += 1;
  }
  return result;
}

interface EditHistoryEntry {
  issueId: string;
  element: Element;
  previousHtml: string | null;
  nextHtml: string | null;
  fallbackSelector?: string;
}

/**
 * Controla edições temporárias de HTML sugerido diretamente no DOM da página auditada,
 * preservando a referência ao nó original para restauração com ouvintes intactos.
 * Suporta elementos comuns, `<html>`, `<head>`, `<body>`, Shadow DOM, iframes, Trusted Types e Undo/Redo.
 */
export class LiveHtmlPreviewController {
  private readonly doc: Document;
  private readonly edits = new Map<string, ActiveHtmlEditRecord>();
  private undoStack: EditHistoryEntry[] = [];
  private redoStack: EditHistoryEntry[] = [];
  private replayingHistory = false;
  private suspendedForComparison = false;
  private suspendedSnapshots = new Map<
    string,
    {
      appliedAttributes?: Map<string, string | null>;
      appliedHeadTitleText?: string;
      insertedNodePositions?: Array<{ node: Node; parent: Node; nextSibling: Node | null }>;
      styleWasDisabled?: boolean;
      replaceAnchor?: { parent: Node; nextSibling: Node | null };
    }
  >();

  constructor(doc: Document) {
    this.doc = doc;
  }

  public isSuspendedForComparison(): boolean {
    return this.suspendedForComparison;
  }

  /**
   * Suspende temporariamente todas as edições aplicadas para permitir comparação instantânea
   * Antes × Depois sem descartar os registros nem o estado de rascunho.
   */
  public suspendAllForComparison(): void {
    if (this.suspendedForComparison || this.edits.size === 0) {
      return;
    }
    this.suspendedSnapshots.clear();
    const list = Array.from(this.edits.values()).reverse();
    for (const record of list) {
      if (record.kind === 'style') {
        const styleWasDisabled = Boolean(record.styleElement?.disabled);
        if (record.styleElement) {
          record.styleElement.disabled = true;
        }
        this.suspendedSnapshots.set(record.issueId, { styleWasDisabled });
        continue;
      }

      if (record.kind === 'attributes') {
        const appliedAttributes = new Map<string, string | null>();
        if (record.previousAttributes) {
          for (const [name, prevVal] of record.previousAttributes.entries()) {
            appliedAttributes.set(name, record.originalElement.getAttribute(name));
            if (prevVal === null) {
              record.originalElement.removeAttribute(name);
            } else {
              record.originalElement.setAttribute(name, prevVal);
            }
          }
        }
        let appliedHeadTitleText: string | undefined;
        if (record.previousHeadTitle) {
          appliedHeadTitleText = record.previousHeadTitle.element.textContent ?? '';
          record.previousHeadTitle.element.textContent = record.previousHeadTitle.text;
        }
        const insertedNodePositions: Array<{ node: Node; parent: Node; nextSibling: Node | null }> =
          [];
        if (record.insertedChildNodes) {
          for (const node of record.insertedChildNodes) {
            if (node.parentNode) {
              insertedNodePositions.push({
                node,
                parent: node.parentNode,
                nextSibling: node.nextSibling,
              });
              node.parentNode.removeChild(node);
            }
          }
        }
        this.suspendedSnapshots.set(record.issueId, {
          appliedAttributes,
          ...(appliedHeadTitleText !== undefined ? { appliedHeadTitleText } : {}),
          insertedNodePositions,
        });
        continue;
      }

      const firstLive = record.replacementNodes.find((n) => n.parentNode);
      if (firstLive && firstLive.parentNode) {
        const parent = firstLive.parentNode;
        const lastLive = [...record.replacementNodes].reverse().find((n) => n.parentNode);
        parent.insertBefore(record.originalElement, firstLive);
        const nextSibling = lastLive ? lastLive.nextSibling : null;
        for (const node of record.replacementNodes) {
          node.parentNode?.removeChild(node);
        }
        this.suspendedSnapshots.set(record.issueId, {
          replaceAnchor: { parent, nextSibling },
        });
      }
    }
    this.suspendedForComparison = true;
  }

  /**
   * Reaplica imediatamente todas as edições que foram suspensas por `suspendAllForComparison()`.
   */
  public resumeSuspendedEdits(): void {
    if (!this.suspendedForComparison) {
      return;
    }
    for (const record of this.edits.values()) {
      const snap = this.suspendedSnapshots.get(record.issueId);
      if (!snap) {
        continue;
      }
      if (record.kind === 'style') {
        if (record.styleElement) {
          record.styleElement.disabled = Boolean(snap.styleWasDisabled);
        }
        continue;
      }
      if (record.kind === 'attributes') {
        if (snap.appliedAttributes) {
          for (const [name, appliedVal] of snap.appliedAttributes.entries()) {
            if (appliedVal === null) {
              record.originalElement.removeAttribute(name);
            } else {
              record.originalElement.setAttribute(name, appliedVal);
            }
          }
        }
        if (record.previousHeadTitle && snap.appliedHeadTitleText !== undefined) {
          record.previousHeadTitle.element.textContent = snap.appliedHeadTitleText;
        }
        if (snap.insertedNodePositions) {
          for (const pos of snap.insertedNodePositions) {
            pos.parent.insertBefore(pos.node, pos.nextSibling);
          }
        }
        continue;
      }
      if (record.originalElement.parentNode) {
        const parent = record.originalElement.parentNode;
        const anchor = record.originalElement;
        for (const node of record.replacementNodes) {
          parent.insertBefore(node, anchor);
        }
        parent.removeChild(record.originalElement);
      } else if (snap.replaceAnchor) {
        for (const node of record.replacementNodes) {
          snap.replaceAnchor.parent.insertBefore(node, snap.replaceAnchor.nextSibling);
        }
      }
    }
    this.suspendedSnapshots.clear();
    this.suspendedForComparison = false;
  }

  private findLiveRecordForElement(targetElement: Element): ActiveHtmlEditRecord | undefined {
    for (const record of this.edits.values()) {
      if (record.originalElement === targetElement) {
        return record;
      }
    }
    return undefined;
  }

  private applyRootOrSpecialEdit(
    issueId: string,
    targetElement: Element,
    targetTag: 'html' | 'head' | 'body',
    trimmed: string,
    ownerDoc: Document,
  ): ApplyHtmlEditResult {
    const existing = this.edits.get(issueId);
    const previousAttributes = existing?.previousAttributes ?? new Map<string, string | null>();
    const insertedChildNodes: Node[] = [];
    let previousHeadTitle = existing?.previousHeadTitle;

    if (targetTag === 'html') {
      const parsedHtml = parseOpeningTagElement(ownerDoc, trimmed, 'html');
      if (!parsedHtml || !/^<html\b/i.test(trimmed)) {
        return {
          ok: false,
          error: 'Para o elemento <html>, informe a tag de abertura (ex.: <html lang="pt-BR">).',
        };
      }
      syncElementAttributes(targetElement, parsedHtml, previousAttributes);
      this.edits.set(issueId, {
        issueId,
        kind: 'attributes',
        originalElement: targetElement,
        originalHtml: existing?.originalHtml ?? targetElement.outerHTML,
        appliedHtml: trimmed,
        replacementNodes: [],
        primaryElement: targetElement,
        previousAttributes,
      });
      return { ok: true, primaryElement: targetElement };
    }

    if (targetTag === 'head') {
      const parser = new DOMParser();
      const parsed = parser.parseFromString(`<!DOCTYPE html><head>${trimmed}</head>`, 'text/html');
      sanitizePreviewFragment(parsed.head);
      const newTitle = parsed.head.querySelector('title');
      if (newTitle) {
        const existingTitle = targetElement.querySelector('title');
        if (existingTitle) {
          if (!previousHeadTitle) {
            previousHeadTitle = {
              element: existingTitle,
              text: existingTitle.textContent ?? '',
            };
          }
          existingTitle.textContent = newTitle.textContent ?? '';
        } else {
          const importedTitle = ownerDoc.importNode(newTitle, true);
          targetElement.appendChild(importedTitle);
          insertedChildNodes.push(importedTitle);
        }
      }
      for (const child of Array.from(parsed.head.children)) {
        if (child.tagName.toLowerCase() === 'title') {
          continue;
        }
        const imported = ownerDoc.importNode(child, true);
        targetElement.appendChild(imported);
        insertedChildNodes.push(imported);
      }
      this.edits.set(issueId, {
        issueId,
        kind: 'attributes',
        originalElement: targetElement,
        originalHtml: existing?.originalHtml ?? targetElement.outerHTML,
        appliedHtml: trimmed,
        replacementNodes: [],
        primaryElement: targetElement,
        previousAttributes,
        ...(previousHeadTitle ? { previousHeadTitle } : {}),
        insertedChildNodes: [...(existing?.insertedChildNodes ?? []), ...insertedChildNodes],
      });
      return { ok: true, primaryElement: targetElement };
    }

    // targetTag === 'body'
    if (/^<body\b/i.test(trimmed)) {
      const parsedBody = parseOpeningTagElement(ownerDoc, trimmed, 'body');
      if (parsedBody) {
        syncElementAttributes(targetElement, parsedBody, previousAttributes);
      }
      this.edits.set(issueId, {
        issueId,
        kind: 'attributes',
        originalElement: targetElement,
        originalHtml: existing?.originalHtml ?? targetElement.outerHTML,
        appliedHtml: trimmed,
        replacementNodes: [],
        primaryElement: targetElement,
        previousAttributes,
        ...(existing?.insertedChildNodes
          ? { insertedChildNodes: existing.insertedChildNodes }
          : {}),
      });
      return { ok: true, primaryElement: targetElement };
    }

    // Snippet comum apontando para <body> (ex.: skip-link): insere no topo sem substituir o <body>.
    const parsedFrag = parseSanitizedFragment(ownerDoc, trimmed);
    if (!parsedFrag.ok) {
      return parsedFrag;
    }
    if (existing?.insertedChildNodes) {
      for (const oldNode of existing.insertedChildNodes) {
        oldNode.parentNode?.removeChild(oldNode);
      }
    }
    const firstChild = targetElement.firstChild;
    for (const node of parsedFrag.nodes) {
      targetElement.insertBefore(node, firstChild);
      insertedChildNodes.push(node);
    }
    const primaryElement =
      (insertedChildNodes.find((n) => n.nodeType === 1) as Element | undefined) ?? targetElement;
    this.edits.set(issueId, {
      issueId,
      kind: 'attributes',
      originalElement: targetElement,
      originalHtml: existing?.originalHtml ?? targetElement.outerHTML,
      appliedHtml: trimmed,
      replacementNodes: [],
      primaryElement,
      previousAttributes,
      insertedChildNodes,
    });
    return { ok: true, primaryElement };
  }

  private applyStyleEdit(
    issueId: string,
    targetElement: Element,
    trimmedCss: string,
    ownerDoc: Document,
    fallbackSelector?: string,
  ): ApplyHtmlEditResult {
    const existing = this.edits.get(issueId);
    if (existing && existing.kind !== 'style') {
      this.restoreEdit(issueId);
    }

    const effectiveSelector = fallbackSelector?.trim() || buildUniqueSelector(targetElement);
    const boostedCss = normalizeCssForLivePreview(trimmedCss, effectiveSelector, true);
    if (!boostedCss) {
      return { ok: false, error: 'Informe uma regra ou declaração CSS válida antes de aplicar.' };
    }

    const prevStyle = this.edits.get(issueId)?.styleElement;
    const styleEl = prevStyle && prevStyle.parentNode ? prevStyle : ownerDoc.createElement('style');
    styleEl.setAttribute('data-wcag-live-css', issueId);
    styleEl.textContent = boostedCss;

    if (!styleEl.parentNode) {
      const root = targetElement.getRootNode();
      const mountTarget = isShadowRootNode(root) ? root : ownerDoc.head || ownerDoc.documentElement;
      mountTarget.appendChild(styleEl);
    }

    this.edits.set(issueId, {
      issueId,
      kind: 'style',
      originalElement: targetElement,
      originalHtml: targetElement.outerHTML,
      appliedHtml: trimmedCss,
      appliedCss: boostedCss,
      styleElement: styleEl,
      replacementNodes: [],
      primaryElement: targetElement,
    });
    return { ok: true, primaryElement: targetElement, mode: 'css' };
  }

  /**
   * Aplica o HTML editado no lugar do elemento alvo ou injeta uma folha `<style>` temporária
   * quando o trecho informado for CSS (permitindo prévia fiel mesmo quando afeta outros pontos da tela).
   */
  public applyHtmlEdit(
    issueId: string,
    targetElement: Element,
    editedHtml: string,
    fallbackSelector?: string,
  ): ApplyHtmlEditResult {
    if (this.suspendedForComparison) {
      this.resumeSuspendedEdits();
    }
    const trimmed = editedHtml.trim();
    if (!trimmed) {
      return { ok: false, error: 'Informe um trecho HTML ou CSS válido antes de aplicar.' };
    }

    const ownerDoc = targetElement.ownerDocument || this.doc;
    const targetTag = targetElement.tagName.toLowerCase();
    const prevRecordBeforeApply = this.edits.get(issueId);
    const previousHtmlForHistory = prevRecordBeforeApply?.appliedHtml ?? null;

    const recordApplyHistory = (res: ApplyHtmlEditResult): ApplyHtmlEditResult => {
      if (res.ok && !this.replayingHistory && previousHtmlForHistory !== trimmed) {
        this.undoStack.push({
          issueId,
          element: targetElement,
          previousHtml: previousHtmlForHistory,
          nextHtml: trimmed,
          fallbackSelector,
        });
        if (this.undoStack.length > 50) {
          this.undoStack.shift();
        }
        this.redoStack = [];
      }
      return res;
    };

    try {
      if (isCssCodeInput(trimmed)) {
        return recordApplyHistory(
          this.applyStyleEdit(issueId, targetElement, trimmed, ownerDoc, fallbackSelector),
        );
      }

      const prevEdit = this.edits.get(issueId);
      if (prevEdit?.kind === 'style') {
        this.restoreEditInternal(issueId);
      }

      if (targetTag === 'html' || targetTag === 'head' || targetTag === 'body') {
        const res = this.applyRootOrSpecialEdit(
          issueId,
          targetElement,
          targetTag,
          trimmed,
          ownerDoc,
        );
        return recordApplyHistory(res.ok ? { ...res, mode: 'html' } : res);
      }

      const parsed = parseSanitizedFragment(ownerDoc, trimmed);
      if (!parsed.ok) {
        return parsed;
      }
      const replacementNodes = parsed.nodes;

      const existing = this.edits.get(issueId);
      const sharedRecord =
        !existing && !targetElement.parentNode
          ? this.findLiveRecordForElement(targetElement)
          : undefined;

      let anchorParent: Node | null = null;
      let anchorBefore: Node | null = null;
      let previousNodesToRemove: Node[] = [];

      if (existing) {
        const firstLive = existing.replacementNodes.find((n) => n.parentNode);
        if (firstLive && firstLive.parentNode) {
          anchorParent = firstLive.parentNode;
          anchorBefore = firstLive;
          previousNodesToRemove = existing.replacementNodes;
        }
      } else if (sharedRecord) {
        const firstLive = sharedRecord.replacementNodes.find((n) => n.parentNode);
        if (firstLive && firstLive.parentNode) {
          anchorParent = firstLive.parentNode;
          anchorBefore = firstLive;
          previousNodesToRemove = sharedRecord.replacementNodes;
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

      if (previousNodesToRemove.length > 0) {
        for (const oldNode of previousNodesToRemove) {
          oldNode.parentNode?.removeChild(oldNode);
        }
      } else {
        anchorParent.removeChild(targetElement);
      }

      const primaryElement =
        (replacementNodes.find((n) => n.nodeType === 1) as Element | undefined) ?? null;

      const updatedRecord: ActiveHtmlEditRecord = {
        issueId,
        kind: 'replace',
        originalElement: existing
          ? existing.originalElement
          : (sharedRecord?.originalElement ?? targetElement),
        originalHtml: existing
          ? existing.originalHtml
          : (sharedRecord?.originalHtml ?? targetElement.outerHTML),
        appliedHtml: trimmed,
        replacementNodes,
        primaryElement,
      };
      this.edits.set(issueId, updatedRecord);
      if (sharedRecord) {
        sharedRecord.replacementNodes = replacementNodes;
        sharedRecord.primaryElement = primaryElement;
      }

      return recordApplyHistory({ ok: true, primaryElement, mode: 'html' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return { ok: false, error: `Não foi possível aplicar a alteração no DOM: ${msg}` };
    }
  }

  public canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  public canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  public undoLastEdit(): boolean {
    const entry = this.undoStack.pop();
    if (!entry) {
      return false;
    }
    this.replayingHistory = true;
    try {
      if (entry.previousHtml === null) {
        this.restoreEditInternal(entry.issueId);
      } else {
        this.applyHtmlEdit(
          entry.issueId,
          entry.element,
          entry.previousHtml,
          entry.fallbackSelector,
        );
      }
      this.redoStack.push(entry);
      return true;
    } finally {
      this.replayingHistory = false;
    }
  }

  public redoLastEdit(): boolean {
    const entry = this.redoStack.pop();
    if (!entry) {
      return false;
    }
    this.replayingHistory = true;
    try {
      if (entry.nextHtml === null) {
        this.restoreEditInternal(entry.issueId);
      } else {
        this.applyHtmlEdit(entry.issueId, entry.element, entry.nextHtml, entry.fallbackSelector);
      }
      this.undoStack.push(entry);
      return true;
    } finally {
      this.replayingHistory = false;
    }
  }

  public restoreEdit(issueId: string): boolean {
    const existing = this.edits.get(issueId);
    const restored = this.restoreEditInternal(issueId);
    if (restored && existing && !this.replayingHistory) {
      this.undoStack.push({
        issueId,
        element: existing.originalElement,
        previousHtml: existing.appliedHtml,
        nextHtml: null,
      });
      if (this.undoStack.length > 50) {
        this.undoStack.shift();
      }
      this.redoStack = [];
    }
    return restored;
  }

  private restoreEditInternal(issueId: string): boolean {
    if (this.suspendedForComparison) {
      this.resumeSuspendedEdits();
    }
    const record = this.edits.get(issueId);
    if (!record) {
      return false;
    }

    if (record.kind === 'style') {
      record.styleElement?.parentNode?.removeChild(record.styleElement);
      this.edits.delete(issueId);
      return true;
    }

    if (record.kind === 'attributes') {
      if (record.previousAttributes) {
        for (const [name, prevVal] of record.previousAttributes.entries()) {
          if (prevVal === null) {
            record.originalElement.removeAttribute(name);
          } else {
            record.originalElement.setAttribute(name, prevVal);
          }
        }
      }
      if (record.previousHeadTitle) {
        record.previousHeadTitle.element.textContent = record.previousHeadTitle.text;
      }
      if (record.insertedChildNodes) {
        for (const node of record.insertedChildNodes) {
          node.parentNode?.removeChild(node);
        }
      }
      this.edits.delete(issueId);
      return true;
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

  /** Lista as edições ativas na ordem em que foram aplicadas (para exportar o patch). */
  public listActiveEdits(): ActiveHtmlEditRecord[] {
    return Array.from(this.edits.values());
  }

  public restoreAll(): void {
    if (this.suspendedForComparison) {
      this.resumeSuspendedEdits();
    }
    for (const issueId of Array.from(this.edits.keys())) {
      this.restoreEditInternal(issueId);
    }
    this.undoStack = [];
    this.redoStack = [];
  }

  public dispose(): void {
    this.restoreAll();
  }
}
