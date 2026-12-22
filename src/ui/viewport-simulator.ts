import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isInsideAuditorHost,
} from '../dom/element-inspector';
import { collectAuditableElements } from '../dom/dom-traverser';
import { AUDITOR_HOST_ID, TextSpacingClipEntry, ViewportSimulationMode } from '../types/audit';

export const VIEWPORT_SIM_STYLE_ID = 'wcag-viewport-sim';
const MAX_OVERFLOW_CULPRITS = 20;

export const VIEWPORT_SIMULATION_LABELS: Record<ViewportSimulationMode, string> = {
  none: 'Viewport Original',
  'zoom-200': 'Zoom 200%',
  'zoom-400': 'Zoom 400%',
  'mobile-320': 'Refluxo 320px (1.4.10)',
};

export interface ViewportSimulationOutcome {
  mode: ViewportSimulationMode;
  overflowDetected: boolean;
  scrollWidth: number;
  clientWidth: number;
  overflowCulprits: TextSpacingClipEntry[];
}

/**
 * Simula zoom 200%, 400% e viewport estreita de 320px (WCAG 1.4.4 / 1.4.10) nos containers da página,
 * preservando o painel do auditor intacto.
 */
export class ViewportSimulatorController {
  private readonly doc: Document;
  private readonly win: Window;
  private activeMode: ViewportSimulationMode = 'none';

  constructor(doc: Document, win: Window) {
    this.doc = doc;
    this.win = win;
  }

  public getMode(): ViewportSimulationMode {
    return this.activeMode;
  }

  /**
   * Aplica o modo de viewport/zoom e retorna se houve estouro horizontal detectável.
   */
  public apply(mode: ViewportSimulationMode): ViewportSimulationOutcome {
    this.reset();
    this.activeMode = mode;

    if (mode === 'none' || !this.doc.body) {
      return {
        mode: 'none',
        overflowDetected: false,
        scrollWidth: this.doc.documentElement?.scrollWidth || 0,
        clientWidth: this.win.innerWidth || this.doc.documentElement?.clientWidth || 0,
        overflowCulprits: [],
      };
    }

    const scopeSelector = `body > *:not(#${AUDITOR_HOST_ID})`;
    const styleEl = this.doc.createElement('style');
    styleEl.id = VIEWPORT_SIM_STYLE_ID;

    if (mode === 'zoom-200') {
      styleEl.textContent = `${scopeSelector}{zoom:2;max-width:100%!important}`;
    } else if (mode === 'zoom-400') {
      styleEl.textContent = `${scopeSelector}{zoom:4;max-width:320px!important}`;
    } else {
      styleEl.textContent = `${scopeSelector}{width:320px!important;max-width:320px!important;margin-left:auto!important;margin-right:auto!important;box-sizing:border-box!important}`;
    }

    (this.doc.head || this.doc.documentElement).appendChild(styleEl);

    const refWidth = mode === 'mobile-320' ? 320 : this.win.innerWidth || 1280;
    let maxScrollWidth = this.doc.documentElement?.scrollWidth || 0;
    for (const child of Array.from(this.doc.body.children)) {
      if (child.id === AUDITOR_HOST_ID) {
        continue;
      }
      const el = child as HTMLElement;
      if (el.scrollWidth > maxScrollWidth) {
        maxScrollWidth = el.scrollWidth;
      }
    }

    const overflowCulprits = this.findOverflowCulprits(refWidth);

    return {
      mode,
      overflowDetected: maxScrollWidth > refWidth + 4 || overflowCulprits.length > 0,
      scrollWidth: maxScrollWidth,
      clientWidth: refWidth,
      overflowCulprits,
    };
  }

  private findOverflowCulprits(refWidth: number): TextSpacingClipEntry[] {
    const rawCulprits: Element[] = [];
    for (const el of collectAuditableElements(this.doc)) {
      if (isInsideAuditorHost(el) || !isElementVisible(el, this.win)) {
        continue;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) {
        continue;
      }
      if (rect.right > refWidth + 2) {
        rawCulprits.push(el);
      }
    }
    // Prioriza elementos folha (mais específicos) em vez de ancestrais inteiros.
    const culpritSet = new Set(rawCulprits);
    const leafCulprits = rawCulprits.filter(
      (el) => !Array.from(el.children).some((child) => culpritSet.has(child)),
    );
    const selected = (leafCulprits.length > 0 ? leafCulprits : rawCulprits).slice(
      0,
      MAX_OVERFLOW_CULPRITS,
    );
    return selected.map((el) => ({
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      textSample: (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60),
      box: getElementBoundingBox(el, this.win),
      elementRef: el,
    }));
  }

  public reset(): void {
    this.doc.getElementById(VIEWPORT_SIM_STYLE_ID)?.remove();
    this.activeMode = 'none';
  }

  public dispose(): void {
    this.reset();
  }
}
