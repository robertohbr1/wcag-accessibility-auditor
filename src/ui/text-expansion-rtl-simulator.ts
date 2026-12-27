import { isElementVisible, isInsideAuditorHost } from '../dom/element-inspector';

export type TextExpansionRtlMode = 'off' | 'expand-35' | 'rtl' | 'both';

export const TEXT_EXPANSION_RTL_LABELS: Record<TextExpansionRtlMode, string> = {
  off: 'Normal',
  'expand-35': '+35% Texto',
  rtl: 'RTL (dir="rtl")',
  both: '+35% + RTL',
};

export interface TextExpansionRtlResult {
  mode: TextExpansionRtlMode;
  modifiedTextNodes: number;
  overflowElements: Element[];
}

const SKIP_TEXT_TAGS = new Set(['script', 'style', 'noscript', 'code', 'pre', 'textarea', 'svg']);
const UI_OVERFLOW_SELECTOR =
  'button, a, label, th, td, h1, h2, h3, [role="tab"], [role="button"], nav a';

function expandTextBy35Percent(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) {
    return raw;
  }
  const extraLen = Math.max(4, Math.round(trimmed.length * 0.35));
  const words = trimmed.split(/\s+/);
  let suffix = '';
  let idx = 0;
  while (suffix.length < extraLen && idx < 40) {
    suffix = suffix ? `${suffix} ${words[idx % words.length]}` : words[idx % words.length];
    idx += 1;
  }
  const leading = raw.match(/^\s*/)?.[0] || '';
  const trailing = raw.match(/\s*$/)?.[0] || '';
  return `${leading}${trimmed} ${suffix.slice(0, extraLen).trimEnd()}${trailing}`;
}

/**
 * Simulador reversível de expansão de texto (+35%, pseudo-localização) e direção RTL (`dir="rtl"`),
 * identificando botões, abas, links e cabeçalhos que sofrem corte ou estouro de layout.
 */
export class TextExpansionRtlSimulatorController {
  private readonly doc: Document;
  private readonly win: Window;
  private mode: TextExpansionRtlMode = 'off';
  private originalTextNodes = new Map<Text, string>();
  private originalDir: string | null = null;
  private lastOverflowElements: Element[] = [];

  constructor(doc: Document, win: Window) {
    this.doc = doc;
    this.win = win;
  }

  public getMode(): TextExpansionRtlMode {
    return this.mode;
  }

  public getOverflowElements(): Element[] {
    return [...this.lastOverflowElements];
  }

  public apply(mode: TextExpansionRtlMode): TextExpansionRtlResult {
    this.reset();
    if (mode === 'off') {
      return { mode: 'off', modifiedTextNodes: 0, overflowElements: [] };
    }

    this.mode = mode;
    const htmlEl = this.doc.documentElement;
    this.originalDir = htmlEl.getAttribute('dir');

    let modifiedTextNodes = 0;
    if (mode === 'expand-35' || mode === 'both') {
      modifiedTextNodes = this.expandVisibleTextNodes();
    }
    if (mode === 'rtl' || mode === 'both') {
      htmlEl.setAttribute('dir', 'rtl');
    }

    this.lastOverflowElements = this.detectOverflowElements();
    return {
      mode,
      modifiedTextNodes,
      overflowElements: [...this.lastOverflowElements],
    };
  }

  public reset(): void {
    for (const [node, originalValue] of this.originalTextNodes.entries()) {
      try {
        node.nodeValue = originalValue;
      } catch {
        // Nó removido do DOM
      }
    }
    this.originalTextNodes.clear();

    if (this.mode !== 'off') {
      const htmlEl = this.doc.documentElement;
      if (this.originalDir === null) {
        htmlEl.removeAttribute('dir');
      } else {
        htmlEl.setAttribute('dir', this.originalDir);
      }
    }
    this.originalDir = null;
    this.lastOverflowElements = [];
    this.mode = 'off';
  }

  public dispose(): void {
    this.reset();
  }

  private expandVisibleTextNodes(): number {
    if (!this.doc.body || typeof this.doc.createTreeWalker !== 'function') {
      return 0;
    }
    const walker = this.doc.createTreeWalker(this.doc.body, 4 /* NodeFilter.SHOW_TEXT */);
    let count = 0;
    let current = walker.nextNode();
    while (current) {
      const textNode = current as Text;
      current = walker.nextNode();
      const parent = textNode.parentElement;
      if (!parent || isInsideAuditorHost(parent)) {
        continue;
      }
      if (SKIP_TEXT_TAGS.has(parent.tagName.toLowerCase()) || parent.closest('code, pre, svg')) {
        continue;
      }
      const value = textNode.nodeValue || '';
      if (value.trim().length < 2) {
        continue;
      }
      if (!isElementVisible(parent, this.win)) {
        continue;
      }
      this.originalTextNodes.set(textNode, value);
      textNode.nodeValue = expandTextBy35Percent(value);
      count += 1;
      if (count >= 600) {
        break;
      }
    }
    return count;
  }

  private detectOverflowElements(): Element[] {
    const found: Element[] = [];
    const candidates = Array.from(this.doc.querySelectorAll(UI_OVERFLOW_SELECTOR));
    for (const el of candidates) {
      if (isInsideAuditorHost(el) || !isElementVisible(el, this.win)) {
        continue;
      }
      const style = this.win.getComputedStyle(el);
      const htmlEl = el as HTMLElement;
      const clipsX = style.overflowX === 'hidden' || style.overflowX === 'clip';
      const clipsY = style.overflowY === 'hidden' || style.overflowY === 'clip';
      const overflowsX = clipsX && htmlEl.scrollWidth > htmlEl.clientWidth + 2;
      const overflowsY = clipsY && htmlEl.scrollHeight > htmlEl.clientHeight + 2;
      if (overflowsX || overflowsY) {
        found.push(el);
      }
    }
    return found;
  }
}
