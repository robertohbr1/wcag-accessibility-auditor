import { evaluateApcaContrast } from '../analyzers/apca-contrast';
import {
  resolveEffectiveBackground,
  resolveEffectiveElementOpacity,
} from '../analyzers/background-resolver';
import {
  blendColors,
  computeContrastRatio,
  getRequiredContrastRatio,
  parseFontWeightNumber,
  rgbaToHex,
  tryParseCssColor,
} from '../analyzers/color-math';
import {
  computeAccessibleName,
  computeAccessibleNameBreakdown,
  computeAccessibleRole,
} from '../dom/accessible-name';
import { getOwnerWindow, isInertElement } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isInsideAuditorHost,
} from '../dom/element-inspector';
import { BoundingBox, InspectedElementSummary, RgbaColor } from '../types/audit';

function resolveTabIndexAndFocusability(element: Element): {
  tabIndex: number | null;
  isFocusable: boolean;
} {
  if (element.hasAttribute('disabled') || isInertElement(element)) {
    return { tabIndex: null, isFocusable: false };
  }
  const attr = element.getAttribute('tabindex');
  const parsed = attr !== null ? parseInt(attr.trim(), 10) : NaN;
  const tabIndex = Number.isNaN(parsed) ? null : parsed;
  if (tabIndex !== null) {
    return { tabIndex, isFocusable: true };
  }

  const tag = element.tagName.toLowerCase();
  if (tag === 'a' || tag === 'area') {
    return { tabIndex: null, isFocusable: element.hasAttribute('href') };
  }
  if (tag === 'button' || tag === 'select' || tag === 'textarea' || tag === 'iframe') {
    return { tabIndex: null, isFocusable: true };
  }
  if (tag === 'input') {
    const type = ((element as HTMLInputElement).type || '').toLowerCase();
    return { tabIndex: null, isFocusable: type !== 'hidden' };
  }
  if (tag === 'summary') {
    const details = element.closest('details');
    return {
      tabIndex: null,
      isFocusable: Boolean(details && details.querySelector(':scope > summary') === element),
    };
  }
  const editable = element.getAttribute('contenteditable');
  return { tabIndex: null, isFocusable: editable === '' || editable === 'true' };
}

/**
 * Extrai um diagnóstico completo de acessibilidade (Nome Acessível, role, atributos ARIA,
 * focabilidade e contraste calculado) para qualquer elemento inspecionado na página.
 */
export function inspectElementDetails(
  element: Element,
  doc: Document,
  win: Window,
): InspectedElementSummary {
  const ownerDoc = element.ownerDocument || doc;
  const ownerWin = getOwnerWindow(element, win);
  const ariaAttributes = Array.from(element.attributes)
    .filter((attr) => attr.name.toLowerCase().startsWith('aria-'))
    .map((attr) => ({ name: attr.name.toLowerCase(), value: attr.value }));

  const { tabIndex, isFocusable } = resolveTabIndexAndFocusability(element);
  const summary: InspectedElementSummary = {
    selector: buildUniqueSelector(element),
    snippet: buildElementSnippet(element),
    tagName: element.tagName.toLowerCase(),
    accessibleName: computeAccessibleName(element, ownerDoc),
    accessibleNameBreakdown: computeAccessibleNameBreakdown(element, ownerDoc),
    role: computeAccessibleRole(element),
    ariaAttributes,
    tabIndex,
    isFocusable,
    box: getElementBoundingBox(element, win),
    elementRef: element,
  };

  if ((element.textContent || '').trim()) {
    const style = ownerWin.getComputedStyle(element);
    const rawFg = tryParseCssColor(style.color);
    if (rawFg) {
      const bg = resolveEffectiveBackground(element, win);
      const effectiveFg: RgbaColor = {
        ...rawFg,
        a: rawFg.a * resolveEffectiveElementOpacity(element, win),
      };
      const fontSizePx = parseFloat(style.fontSize) || 16;
      const fontWeight = parseFontWeightNumber(style.fontWeight);
      const apca = evaluateApcaContrast(effectiveFg, bg.color, fontSizePx, fontWeight);
      summary.contrastRatio = Math.round(computeContrastRatio(effectiveFg, bg.color) * 100) / 100;
      summary.requiredRatio = getRequiredContrastRatio(fontSizePx, fontWeight);
      summary.apcaLc = apca.apcaLc;
      summary.apcaRequiredLc = apca.apcaRequiredLc;
      summary.foregroundHex = rgbaToHex(blendColors(effectiveFg, bg.color));
      summary.backgroundHex = rgbaToHex(bg.color);
    }
  }

  return summary;
}

/**
 * Controlador de seleção visual ("conta-gotas") para clicar em qualquer elemento da página
 * e inspecionar sua árvore de acessibilidade sem disparar ações do site auditado.
 */
export type PickerHoverElementHandler = (
  box: BoundingBox | null,
  summary: InspectedElementSummary | null,
  point?: { x: number; y: number },
) => void;

export class ElementPickerController {
  private readonly doc: Document;
  private readonly win: Window;
  private readonly onHoverBox: (box: BoundingBox | null) => void;
  private readonly onHoverElement?: PickerHoverElementHandler;
  private active = false;
  private prevBodyCursor = '';
  private lastHoveredElement: Element | null = null;
  private lastHoveredSummary: InspectedElementSummary | null = null;
  private onPickedCallback: ((summary: InspectedElementSummary) => void) | null = null;
  private onCancelCallback: (() => void) | null = null;

  constructor(
    doc: Document,
    win: Window,
    onHoverBox: (box: BoundingBox | null) => void,
    onHoverElement?: PickerHoverElementHandler,
  ) {
    this.doc = doc;
    this.win = win;
    this.onHoverBox = onHoverBox;
    this.onHoverElement = onHoverElement;
  }

  private resolveTargetFromEvent(event: Event): Element | null {
    const target = event.target as Node | null;
    if (!target || target.nodeType !== 1) {
      return null;
    }
    const element = target as Element;
    if (isInsideAuditorHost(element)) {
      return null;
    }
    return element;
  }

  private readonly handleMouseMove = (event: MouseEvent): void => {
    if (!this.active) {
      return;
    }
    const element = this.resolveTargetFromEvent(event);
    const box = element ? getElementBoundingBox(element, this.win) : null;
    this.onHoverBox(box);
    if (this.onHoverElement) {
      if (!element) {
        this.lastHoveredElement = null;
        this.lastHoveredSummary = null;
        this.onHoverElement(null, null);
        return;
      }
      if (element !== this.lastHoveredElement) {
        this.lastHoveredElement = element;
        this.lastHoveredSummary = inspectElementDetails(element, this.doc, this.win);
      }
      this.onHoverElement(box, this.lastHoveredSummary, {
        x: event.clientX,
        y: event.clientY,
      });
    }
  };

  private readonly handleClick = (event: MouseEvent): void => {
    if (!this.active) {
      return;
    }
    const element = this.resolveTargetFromEvent(event);
    if (!element) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();

    const pickedCb = this.onPickedCallback;
    const summary = inspectElementDetails(element, this.doc, this.win);
    this.stop();
    pickedCb?.(summary);
  };

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    if (!this.active || event.key !== 'Escape') {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    const cancelCb = this.onCancelCallback;
    this.stop();
    cancelCb?.();
  };

  /**
   * Indica se o modo inspetor de elementos está ativo.
   */
  public isActive(): boolean {
    return this.active;
  }

  /**
   * Ativa a captura de hover/clique na página para selecionar um elemento.
   */
  public start(onPicked: (summary: InspectedElementSummary) => void, onCancel: () => void): void {
    this.stop();
    this.active = true;
    this.onPickedCallback = onPicked;
    this.onCancelCallback = onCancel;
    if (this.doc.body) {
      this.prevBodyCursor = this.doc.body.style.cursor || '';
      this.doc.body.style.cursor = 'crosshair';
    }
    this.doc.addEventListener('mousemove', this.handleMouseMove, true);
    this.doc.addEventListener('click', this.handleClick, true);
    this.doc.addEventListener('keydown', this.handleKeyDown, true);
  }

  /**
   * Encerra o modo inspetor e restaura o cursor e listeners originais.
   */
  public stop(): void {
    if (!this.active) {
      return;
    }
    this.active = false;
    this.onPickedCallback = null;
    this.onCancelCallback = null;
    this.lastHoveredElement = null;
    this.lastHoveredSummary = null;
    this.onHoverBox(null);
    this.onHoverElement?.(null, null);
    if (this.doc.body) {
      this.doc.body.style.cursor = this.prevBodyCursor;
    }
    this.doc.removeEventListener('mousemove', this.handleMouseMove, true);
    this.doc.removeEventListener('click', this.handleClick, true);
    this.doc.removeEventListener('keydown', this.handleKeyDown, true);
  }

  /**
   * Libera listeners ao fechar o auditor.
   */
  public dispose(): void {
    this.stop();
  }
}
