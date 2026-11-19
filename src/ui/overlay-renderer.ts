import { getElementBoundingBox } from '../dom/element-inspector';
import { AuditReport, BoundingBox, OverlayVisibilityState } from '../types/audit';

function createOverlayElement(
  doc: Document,
  tag: string,
  className: string,
  text?: string,
): HTMLElement {
  const el = doc.createElement(tag);
  el.className = className;
  if (text !== undefined) {
    el.textContent = text;
  }
  return el;
}

function renderKeyboardTrack(doc: Document, canvas: HTMLElement, report: AuditReport): void {
  const validStops = report.keyboardStops.filter(
    (stop) => stop.box.width > 0 || stop.box.height > 0,
  );
  if (validStops.length === 0) {
    return;
  }

  const maxRight = Math.max(...validStops.map((s) => s.box.right), 100);
  const maxBottom = Math.max(...validStops.map((s) => s.box.bottom), 100);

  const svgNs = 'http://www.w3.org/2000/svg';
  const svg = doc.createElementNS(svgNs, 'svg');
  svg.setAttribute('class', 'overlay-svg');
  svg.setAttribute('width', String(Math.ceil(maxRight + 40)));
  svg.setAttribute('height', String(Math.ceil(maxBottom + 40)));

  for (let i = 1; i < validStops.length; i += 1) {
    const prev = validStops[i - 1];
    const curr = validStops[i];
    const line = doc.createElementNS(svgNs, 'line');
    line.setAttribute('x1', String(prev.box.left + 4));
    line.setAttribute('y1', String(prev.box.top + 4));
    line.setAttribute('x2', String(curr.box.left + 4));
    line.setAttribute('y2', String(curr.box.top + 4));
    line.setAttribute('stroke', curr.hasOrderAnomaly ? '#dc2626' : '#2563eb');
    line.setAttribute('stroke-width', curr.hasOrderAnomaly ? '2.5' : '1.5');
    line.setAttribute('stroke-dasharray', curr.hasOrderAnomaly ? '5 3' : '4 2');
    svg.appendChild(line);
  }
  canvas.appendChild(svg);

  for (const stop of validStops) {
    const badgeClass = stop.hasOrderAnomaly ? 'tab-badge tab-badge-anomaly' : 'tab-badge';
    const badge = createOverlayElement(doc, 'div', badgeClass, String(stop.order));
    badge.style.left = `${stop.box.left + 4}px`;
    badge.style.top = `${stop.box.top + 4}px`;
    canvas.appendChild(badge);
  }
}

function renderIssueBoxes(doc: Document, canvas: HTMLElement, report: AuditReport): void {
  for (const issue of report.issues) {
    const box = issue.box;
    if (!box || (box.width === 0 && box.height === 0)) {
      continue;
    }
    const cls = issue.severity === 'warning' ? 'issue-box issue-box-warning' : 'issue-box';
    const wrapper = createOverlayElement(doc, 'div', cls);
    wrapper.style.left = `${box.left}px`;
    wrapper.style.top = `${box.top}px`;
    wrapper.style.width = `${Math.max(box.width, 16)}px`;
    wrapper.style.height = `${Math.max(box.height, 16)}px`;

    const tagText = `${issue.wcagCriterion.split(' ')[0]} (${issue.wcagLevel})`;
    const tag = createOverlayElement(doc, 'span', 'issue-tag', tagText);
    wrapper.appendChild(tag);
    canvas.appendChild(wrapper);
  }
}

function renderScreenReaderBadges(doc: Document, canvas: HTMLElement, report: AuditReport): void {
  for (const item of report.screenReaderItems) {
    if (item.box.width === 0 && item.box.height === 0) {
      continue;
    }
    const cls = item.hasIssue ? 'sr-badge sr-badge-error' : 'sr-badge';
    const badge = createOverlayElement(
      doc,
      'div',
      cls,
      `#${item.order} ${item.announcementPreview}`,
    );
    badge.style.left = `${item.box.left}px`;
    badge.style.top = `${Math.max(0, item.box.bottom + 2)}px`;
    canvas.appendChild(badge);
  }
}

function renderLandmarksAndHeadings(doc: Document, canvas: HTMLElement, report: AuditReport): void {
  for (const item of report.screenReaderItems) {
    if (item.category !== 'landmark' && item.category !== 'heading') {
      continue;
    }
    if (item.box.width === 0 && item.box.height === 0) {
      continue;
    }

    const isLandmark = item.category === 'landmark';
    const box = createOverlayElement(doc, 'div', isLandmark ? 'landmark-box' : 'heading-box');
    box.style.left = `${item.box.left}px`;
    box.style.top = `${item.box.top}px`;
    box.style.width = `${Math.max(item.box.width, 20)}px`;
    box.style.height = `${Math.max(item.box.height, 20)}px`;

    const labelText = isLandmark
      ? `${item.role}${item.accessibleName ? `: ${item.accessibleName}` : ''}`
      : `H${item.headingLevel ?? '?'}`;
    box.appendChild(
      createOverlayElement(doc, 'span', isLandmark ? 'landmark-tag' : 'heading-tag', labelText),
    );
    canvas.appendChild(box);
  }
}

/**
 * Controla a camada visual desenhada sobre a página auditada dentro do Shadow DOM.
 */
export class VisualOverlayRenderer {
  private readonly doc: Document;
  private readonly win: Window;
  private readonly viewport: HTMLElement;
  private readonly canvas: HTMLElement;
  private spotlightElement: Element | null = null;

  constructor(doc: Document, win: Window, shadowRoot: ShadowRoot) {
    this.doc = doc;
    this.win = win;
    this.viewport = createOverlayElement(doc, 'div', 'overlay-viewport');
    this.canvas = createOverlayElement(doc, 'div', 'overlay-canvas');
    this.viewport.appendChild(this.canvas);
    shadowRoot.appendChild(this.viewport);
    this.syncScrollOffset();
  }

  /**
   * Atualiza o deslocamento do canvas de overlays para acompanhar o scroll da janela sem alterar o DOM alvo.
   */
  public syncScrollOffset(): void {
    const x = this.win.scrollX || 0;
    const y = this.win.scrollY || 0;
    this.canvas.style.transform = `translate(${-x}px, ${-y}px)`;
  }

  /**
   * Desenha as camadas visuais ativas (ordem de Tab, caixas de erro e balões de leitor de tela).
   */
  public render(report: AuditReport, visibility: OverlayVisibilityState): void {
    this.canvas.innerHTML = '';

    if (visibility.showIssueHighlights) {
      renderIssueBoxes(this.doc, this.canvas, report);
    }
    if (visibility.showKeyboardOrder) {
      renderKeyboardTrack(this.doc, this.canvas, report);
    }
    if (visibility.showScreenReaderBadges) {
      renderScreenReaderBadges(this.doc, this.canvas, report);
    }
    if (visibility.showLandmarksAndHeadings) {
      renderLandmarksAndHeadings(this.doc, this.canvas, report);
    }
    if (this.spotlightElement) {
      this.appendSpotlightBox(getElementBoundingBox(this.spotlightElement, this.win));
    }
  }

  /**
   * Rola suavemente até o elemento selecionado e desenha um anel de destaque temporário sobre ele.
   */
  public focusElement(element: Element | undefined, fallbackBox?: BoundingBox): void {
    if (element && typeof (element as HTMLElement).scrollIntoView === 'function') {
      element.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
      this.spotlightElement = element;
    }

    const existing = this.canvas.querySelector('.spotlight-ring');
    if (existing) {
      existing.remove();
    }

    const box = element ? getElementBoundingBox(element, this.win) : fallbackBox;
    if (box && (box.width > 0 || box.height > 0)) {
      this.appendSpotlightBox(box);
    }
    this.syncScrollOffset();
  }

  private appendSpotlightBox(box: BoundingBox): void {
    const ring = createOverlayElement(this.doc, 'div', 'spotlight-ring');
    ring.style.left = `${Math.max(0, box.left - 4)}px`;
    ring.style.top = `${Math.max(0, box.top - 4)}px`;
    ring.style.width = `${Math.max(box.width + 8, 24)}px`;
    ring.style.height = `${Math.max(box.height + 8, 24)}px`;
    this.canvas.appendChild(ring);
  }
}
