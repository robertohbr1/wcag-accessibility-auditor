import { getElementBoundingBox } from '../dom/element-inspector';
import {
  AuditIssue,
  AuditReport,
  BoundingBox,
  InspectedElementSummary,
  OverlayVisibilityState,
  PanelDockPosition,
  TextSpacingClipEntry,
} from '../types/audit';
import { renderErrorMinimap } from './overlay-minimap';

export interface OverlayRenderOptions {
  filteredIssues?: AuditIssue[];
  passedIssueIds?: ReadonlySet<string>;
  hiddenIssueIds?: ReadonlySet<string>;
}

export interface IssueOverlayCallbacks {
  onSelectIssue?: (issueId: string) => void;
  onQuickFixIssue?: (issue: AuditIssue) => void;
  canQuickFixIssue?: (issue: AuditIssue) => boolean;
  isIssueFixed?: (issueId: string) => boolean;
}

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

function appendArrowMarkerDefs(doc: Document, svg: SVGSVGElement): void {
  const svgNs = 'http://www.w3.org/2000/svg';
  const defs = doc.createElementNS(svgNs, 'defs');

  const specs: Array<{ id: string; color: string }> = [
    { id: 'wcag-arrow-ok', color: '#2563eb' },
    { id: 'wcag-arrow-anomaly', color: '#dc2626' },
  ];

  for (const spec of specs) {
    const marker = doc.createElementNS(svgNs, 'marker');
    marker.setAttribute('id', spec.id);
    marker.setAttribute('viewBox', '0 0 10 10');
    marker.setAttribute('refX', '8');
    marker.setAttribute('refY', '5');
    marker.setAttribute('markerWidth', '6');
    marker.setAttribute('markerHeight', '6');
    marker.setAttribute('orient', 'auto-start-reverse');

    const path = doc.createElementNS(svgNs, 'path');
    path.setAttribute('d', 'M 0 1 L 10 5 L 0 9 z');
    path.setAttribute('fill', spec.color);
    marker.appendChild(path);
    defs.appendChild(marker);
  }

  svg.appendChild(defs);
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
  appendArrowMarkerDefs(doc, svg);

  for (let i = 1; i < validStops.length; i += 1) {
    const prev = validStops[i - 1];
    const curr = validStops[i];
    const x1 = prev.box.left + 4;
    const y1 = prev.box.top + 4;
    const x2 = curr.box.left + 4;
    const y2 = curr.box.top + 4;

    if (curr.hasOrderAnomaly) {
      const mx = (x1 + x2) / 2;
      const my = Math.min(y1, y2) - 24;
      const path = doc.createElementNS(svgNs, 'path');
      path.setAttribute('d', `M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`);
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', '#dc2626');
      path.setAttribute('stroke-width', '2.5');
      path.setAttribute('stroke-dasharray', '5 3');
      path.setAttribute('marker-end', 'url(#wcag-arrow-anomaly)');
      svg.appendChild(path);

      const jumpLabel = createOverlayElement(
        doc,
        'div',
        'tab-jump-label',
        y2 < y1 - 60 ? '↑ salto' : '← recuo',
      );
      jumpLabel.style.left = `${mx}px`;
      jumpLabel.style.top = `${Math.max(4, my)}px`;
      canvas.appendChild(jumpLabel);
    } else {
      const line = doc.createElementNS(svgNs, 'line');
      line.setAttribute('x1', String(x1));
      line.setAttribute('y1', String(y1));
      line.setAttribute('x2', String(x2));
      line.setAttribute('y2', String(y2));
      line.setAttribute('stroke', '#2563eb');
      line.setAttribute('stroke-width', '1.75');
      line.setAttribute('stroke-dasharray', '4 2');
      line.setAttribute('marker-end', 'url(#wcag-arrow-ok)');
      svg.appendChild(line);
    }
  }
  canvas.appendChild(svg);

  for (const stop of validStops) {
    const badgeClass = stop.hasOrderAnomaly ? 'tab-badge tab-badge-anomaly' : 'tab-badge';
    const badge = createOverlayElement(doc, 'div', badgeClass, String(stop.order));
    badge.title = `#${stop.order} (tabindex=${stop.tabIndex}) — ${stop.role}: ${stop.accessibleName || stop.selector}`;
    badge.style.left = `${stop.box.left + 4}px`;
    badge.style.top = `${stop.box.top + 4}px`;
    canvas.appendChild(badge);
  }

  // Destaca zonas clicáveis que ficam fora da sequência de Tab como marcadores tracejados roxos.
  const deadZoneRules = new Set([
    'clickable-element-not-focusable',
    'interactive-role-not-focusable',
    'anchor-without-href',
    'usability-false-affordance-pointer',
  ]);
  for (const issue of report.issues) {
    if (!deadZoneRules.has(issue.ruleId) || !issue.box) {
      continue;
    }
    if (issue.box.width <= 0 && issue.box.height <= 0) {
      continue;
    }
    const deadEl = createOverlayElement(doc, 'div', 'kb-dead-zone-box');
    deadEl.style.left = `${issue.box.left}px`;
    deadEl.style.top = `${issue.box.top}px`;
    deadEl.style.width = `${Math.max(issue.box.width, 20)}px`;
    deadEl.style.height = `${Math.max(issue.box.height, 20)}px`;
    deadEl.title = `Zona morta de teclado: ${issue.title}`;
    deadEl.appendChild(createOverlayElement(doc, 'span', 'kb-dead-zone-tag', '⌨ Sem Tab'));
    canvas.appendChild(deadEl);
  }
}

function renderIssueBoxes(
  doc: Document,
  canvas: HTMLElement,
  issues: AuditIssue[],
  passedIssueIds: ReadonlySet<string> | undefined,
  onTagClick: (issue: AuditIssue, box: BoundingBox, triggerBtn: HTMLButtonElement) => void,
): void {
  for (const issue of issues) {
    const box = issue.box;
    if (!box || (box.width === 0 && box.height === 0)) {
      continue;
    }
    const isPassed = Boolean(passedIssueIds?.has(issue.id));
    const cls = isPassed
      ? 'issue-box issue-box-passed'
      : issue.severity === 'warning'
        ? 'issue-box issue-box-warning'
        : 'issue-box';
    const wrapper = createOverlayElement(doc, 'div', cls);
    wrapper.style.left = `${box.left}px`;
    wrapper.style.top = `${box.top}px`;
    wrapper.style.width = `${Math.max(box.width, 16)}px`;
    wrapper.style.height = `${Math.max(box.height, 16)}px`;

    const baseTag = `${issue.wcagCriterion.split(' ')[0]} (${issue.wcagLevel})`;
    const tagText = isPassed ? `✓ ${baseTag}` : baseTag;
    const tag = createOverlayElement(doc, 'button', 'issue-tag', tagText) as HTMLButtonElement;
    tag.type = 'button';
    tag.setAttribute('data-issue-tag-id', issue.id);
    tag.setAttribute('aria-label', `Ver falha: ${issue.title} (${issue.wcagCriterion})`);
    tag.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      onTagClick(issue, box, tag);
    });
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

function renderTargetAreas(doc: Document, canvas: HTMLElement, report: AuditReport): void {
  const validStops = report.keyboardStops.filter(
    (stop) => stop.box.width > 0 && stop.box.height > 0,
  );
  const svgNs = 'http://www.w3.org/2000/svg';
  const spacingSvg =
    validStops.length > 1 ? (doc.createElementNS(svgNs, 'svg') as SVGSVGElement) : null;
  if (spacingSvg) {
    const maxRight = Math.max(...validStops.map((s) => s.box.right), 100);
    const maxBottom = Math.max(...validStops.map((s) => s.box.bottom), 100);
    spacingSvg.setAttribute('class', 'overlay-svg');
    spacingSvg.setAttribute('width', String(Math.ceil(maxRight + 40)));
    spacingSvg.setAttribute('height', String(Math.ceil(maxBottom + 40)));
  }

  let hasSpacingLine = false;
  for (let i = 0; i < validStops.length; i += 1) {
    const stop = validStops[i];
    const minDim = Math.min(stop.box.width, stop.box.height);
    const levelClass =
      minDim < 24 ? 'target-area-small' : minDim < 44 ? 'target-area-aa' : 'target-area-ok';
    const boxEl = createOverlayElement(doc, 'div', `target-area-box ${levelClass}`);
    const drawW = Math.max(stop.box.width, 24);
    const drawH = Math.max(stop.box.height, 24);
    boxEl.style.left = `${stop.box.left}px`;
    boxEl.style.top = `${stop.box.top}px`;
    boxEl.style.width = `${drawW}px`;
    boxEl.style.height = `${drawH}px`;
    boxEl.appendChild(
      createOverlayElement(
        doc,
        'span',
        'target-area-tag',
        `${Math.round(stop.box.width)}×${Math.round(stop.box.height)}px`,
      ),
    );
    canvas.appendChild(boxEl);

    if (spacingSvg && minDim < 24) {
      const cx1 = stop.box.left + stop.box.width / 2;
      const cy1 = stop.box.top + stop.box.height / 2;
      for (let j = i + 1; j < validStops.length; j += 1) {
        const other = validStops[j];
        const cx2 = other.box.left + other.box.width / 2;
        const cy2 = other.box.top + other.box.height / 2;
        const dist = Math.hypot(cx2 - cx1, cy2 - cy1);
        if (dist > 0 && dist < 24) {
          hasSpacingLine = true;
          const line = doc.createElementNS(svgNs, 'line');
          line.setAttribute('x1', String(cx1));
          line.setAttribute('y1', String(cy1));
          line.setAttribute('x2', String(cx2));
          line.setAttribute('y2', String(cy2));
          line.setAttribute('stroke', '#dc2626');
          line.setAttribute('stroke-width', '2');
          line.setAttribute('stroke-dasharray', '3 2');
          spacingSvg.appendChild(line);

          const label = createOverlayElement(
            doc,
            'span',
            'target-spacing-label',
            `${Math.round(dist)}px < 24px`,
          );
          label.style.left = `${(cx1 + cx2) / 2}px`;
          label.style.top = `${(cy1 + cy2) / 2}px`;
          canvas.appendChild(label);
        }
      }
    }
  }
  if (spacingSvg && hasSpacingLine) {
    canvas.appendChild(spacingSvg);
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
  private readonly auditLayer: HTMLElement;
  private readonly clippedLayer: HTMLElement;
  private readonly liveFocusLayer: HTMLElement;
  private readonly hoverLayer: HTMLElement;
  private readonly popoverViewport: HTMLElement;
  private issueOverlayCallbacks: IssueOverlayCallbacks = {};
  private spotlightElement: Element | null = null;
  private lastPopoverTrigger: HTMLButtonElement | null = null;
  private popoverEscapeHandler: ((event: KeyboardEvent) => void) | null = null;
  private popoverOutsideHandler: ((event: Event) => void) | null = null;
  private dockPosition: PanelDockPosition = 'right';

  constructor(doc: Document, win: Window, shadowRoot: ShadowRoot) {
    this.doc = doc;
    this.win = win;
    this.viewport = createOverlayElement(doc, 'div', 'overlay-viewport');
    this.canvas = createOverlayElement(doc, 'div', 'overlay-canvas');
    this.auditLayer = createOverlayElement(doc, 'div', 'overlay-layer');
    this.clippedLayer = createOverlayElement(doc, 'div', 'overlay-layer');
    this.liveFocusLayer = createOverlayElement(doc, 'div', 'overlay-layer');
    this.hoverLayer = createOverlayElement(doc, 'div', 'overlay-layer');
    this.popoverViewport = createOverlayElement(doc, 'div', 'overlay-popover-viewport');
    this.canvas.append(this.auditLayer, this.clippedLayer, this.liveFocusLayer, this.hoverLayer);
    this.viewport.appendChild(this.canvas);
    shadowRoot.append(this.viewport, this.popoverViewport);
    this.syncScrollOffset();
  }

  /**
   * Oculta ou reexibe todas as camadas visuais do overlay instantaneamente para comparação
   * Antes × Depois sem recalcular ou perder o estado das marcações.
   */
  public setComparisonCleanView(active: boolean): void {
    this.viewport.style.visibility = active ? 'hidden' : '';
    if (active) {
      this.closePopover(false);
    }
  }

  /**
   * Configura callbacks para interação bidirecional entre marcadores de erro na página e o painel.
   */
  public setIssueOverlayCallbacks(callbacks: IssueOverlayCallbacks): void {
    this.issueOverlayCallbacks = callbacks;
  }

  /**
   * Fecha o mini-popover aberto a partir de um marcador de erro na página.
   */
  public closePopover(restoreFocus: boolean = false): void {
    this.popoverViewport.innerHTML = '';
    if (this.popoverEscapeHandler) {
      this.doc.removeEventListener('keydown', this.popoverEscapeHandler, true);
      this.popoverEscapeHandler = null;
    }
    if (this.popoverOutsideHandler) {
      this.doc.removeEventListener('pointerdown', this.popoverOutsideHandler, true);
      this.popoverOutsideHandler = null;
    }
    if (restoreFocus && this.lastPopoverTrigger?.isConnected) {
      this.lastPopoverTrigger.focus();
    }
    this.lastPopoverTrigger = null;
  }

  private openIssuePopover(
    issue: AuditIssue,
    box: BoundingBox,
    triggerBtn?: HTMLButtonElement,
  ): void {
    this.closePopover(false);
    this.lastPopoverTrigger = triggerBtn ?? null;
    const popover = createOverlayElement(this.doc, 'div', 'overlay-popover');
    popover.setAttribute('role', 'dialog');
    popover.setAttribute('aria-label', `Detalhes do erro: ${issue.title}`);
    popover.setAttribute('data-popover-issue-id', issue.id);

    const vw = this.win.innerWidth || this.doc.documentElement?.clientWidth || 1280;
    const vh = this.win.innerHeight || this.doc.documentElement?.clientHeight || 800;
    const popoverWidth = 290;
    const estimatedHeight = 165;
    const rawLeft = box.left - (this.win.scrollX || 0);
    const rawTop = box.top - (this.win.scrollY || 0) + Math.max(box.height, 16) + 6;
    const clampedLeft = Math.min(Math.max(8, rawLeft), Math.max(8, vw - popoverWidth - 8));
    const clampedTop = Math.min(Math.max(8, rawTop), Math.max(8, vh - estimatedHeight - 8));
    popover.style.left = `${clampedLeft}px`;
    popover.style.top = `${clampedTop}px`;

    const header = createOverlayElement(this.doc, 'div', 'overlay-popover-header');
    header.appendChild(
      createOverlayElement(
        this.doc,
        'span',
        `pill pill-${issue.severity}`,
        `${issue.wcagCriterion.split(' ')[0]} (${issue.wcagLevel})`,
      ),
    );
    const closeBtn = createOverlayElement(this.doc, 'button', 'copy-btn', '×') as HTMLButtonElement;
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', 'Fechar resumo do erro');
    closeBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      this.closePopover(true);
    });
    header.appendChild(closeBtn);

    popover.appendChild(header);
    popover.appendChild(createOverlayElement(this.doc, 'div', 'card-title', issue.title));
    popover.appendChild(
      createOverlayElement(this.doc, 'div', 'card-desc', `Ação: ${issue.recommendation}`),
    );

    const actions = createOverlayElement(this.doc, 'div', 'overlay-popover-actions');
    const isFixed = Boolean(this.issueOverlayCallbacks.isIssueFixed?.(issue.id));
    const canFix = Boolean(
      this.issueOverlayCallbacks.onQuickFixIssue &&
      (isFixed || this.issueOverlayCallbacks.canQuickFixIssue?.(issue)),
    );
    if (canFix && this.issueOverlayCallbacks.onQuickFixIssue) {
      const fixBtn = createOverlayElement(
        this.doc,
        'button',
        `copy-btn ${isFixed ? 'active-preview-btn' : ''}`,
        isFixed ? '↩ Desfazer' : '⚡ Corrigir',
      ) as HTMLButtonElement;
      fixBtn.type = 'button';
      fixBtn.setAttribute('data-overlay-action', 'quick-fix');
      fixBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        this.issueOverlayCallbacks.onQuickFixIssue?.(issue);
        this.closePopover(false);
      });
      actions.appendChild(fixBtn);
    }

    const openPanelBtn = createOverlayElement(
      this.doc,
      'button',
      'action-btn',
      'Ver no painel',
    ) as HTMLButtonElement;
    openPanelBtn.type = 'button';
    openPanelBtn.setAttribute('data-overlay-action', 'open-panel');
    openPanelBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      this.issueOverlayCallbacks.onSelectIssue?.(issue.id);
      this.closePopover(false);
    });
    actions.appendChild(openPanelBtn);

    popover.appendChild(actions);
    this.popoverViewport.appendChild(popover);

    this.popoverEscapeHandler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        this.closePopover(true);
      }
    };
    this.popoverOutsideHandler = (event: Event) => {
      const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
      if (path.includes(popover) || (triggerBtn && path.includes(triggerBtn))) {
        return;
      }
      this.closePopover(false);
    };
    this.doc.addEventListener('keydown', this.popoverEscapeHandler, true);
    this.doc.addEventListener('pointerdown', this.popoverOutsideHandler, true);
    closeBtn.focus();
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
  public render(
    report: AuditReport,
    visibility: OverlayVisibilityState,
    options?: OverlayRenderOptions,
  ): void {
    this.auditLayer.innerHTML = '';
    this.closePopover(false);

    if (visibility.showIssueHighlights) {
      const baseIssues = options?.filteredIssues ?? report.issues;
      const issuesToRender =
        options?.hiddenIssueIds && options.hiddenIssueIds.size > 0
          ? baseIssues.filter((issue) => !options.hiddenIssueIds!.has(issue.id))
          : baseIssues;
      renderIssueBoxes(
        this.doc,
        this.auditLayer,
        issuesToRender,
        options?.passedIssueIds,
        (issue, box, triggerBtn) => this.openIssuePopover(issue, box, triggerBtn),
      );
      renderErrorMinimap(this.doc, this.win, this.popoverViewport, issuesToRender, {
        dockPosition: this.dockPosition,
        passedIssueIds: options?.passedIssueIds,
        onSelectIssue: (issue) => {
          this.focusElement(issue.elementRef, issue.box);
          this.issueOverlayCallbacks.onSelectIssue?.(issue.id);
        },
      });
    } else {
      this.popoverViewport.querySelector('.error-minimap')?.remove();
    }
    if (visibility.showKeyboardOrder) {
      renderKeyboardTrack(this.doc, this.auditLayer, report);
    }
    if (visibility.showScreenReaderBadges) {
      renderScreenReaderBadges(this.doc, this.auditLayer, report);
    }
    if (visibility.showLandmarksAndHeadings) {
      renderLandmarksAndHeadings(this.doc, this.auditLayer, report);
    }
    if (visibility.showTargetAreas) {
      renderTargetAreas(this.doc, this.auditLayer, report);
    }
    if (this.spotlightElement) {
      this.appendSpotlightBox(getElementBoundingBox(this.spotlightElement, this.win));
    }
  }

  /**
   * Atualiza o lado em que o painel está ancorado para posicionar o minimapa no lado oposto.
   */
  public setDockPosition(dockPosition: PanelDockPosition): void {
    this.dockPosition = dockPosition;
    const minimap = this.popoverViewport.querySelector('.error-minimap');
    if (minimap) {
      minimap.classList.toggle('minimap-right', dockPosition === 'left');
      minimap.classList.toggle('minimap-left', dockPosition !== 'left');
    }
  }

  /**
   * Exibe tooltip "Raio-X ao Vivo" junto ao cursor durante o hover do `ElementPicker`.
   */
  public showPickerHoverHud(
    summary: InspectedElementSummary | null,
    matchingIssueCount: number,
    point?: { x: number; y: number },
  ): void {
    this.popoverViewport.querySelector('.picker-hover-hud')?.remove();
    if (!summary || !point) {
      return;
    }
    const vw = this.win.innerWidth || this.doc.documentElement?.clientWidth || 1280;
    const vh = this.win.innerHeight || this.doc.documentElement?.clientHeight || 800;
    const hudW = 260;
    const hudH = 120;
    const left = Math.min(Math.max(8, point.x + 14), Math.max(8, vw - hudW - 8));
    const top = Math.min(Math.max(8, point.y + 14), Math.max(8, vh - hudH - 8));

    const hud = createOverlayElement(this.doc, 'div', 'picker-hover-hud');
    hud.style.left = `${left}px`;
    hud.style.top = `${top}px`;

    const head = createOverlayElement(this.doc, 'div', 'picker-hud-head');
    head.appendChild(
      createOverlayElement(
        this.doc,
        'strong',
        '',
        `<${summary.tagName}>${summary.role ? ` · ${summary.role}` : ''}`,
      ),
    );
    const issueBadge = createOverlayElement(
      this.doc,
      'span',
      `pill ${matchingIssueCount > 0 ? 'pill-error' : 'pill-ok'}`,
      matchingIssueCount > 0 ? `${matchingIssueCount} alerta(s)` : '✓ OK',
    );
    head.appendChild(issueBadge);
    hud.appendChild(head);

    hud.appendChild(
      createOverlayElement(
        this.doc,
        'div',
        'picker-hud-row',
        summary.accessibleName
          ? `Nome: "${summary.accessibleName.slice(0, 48)}"`
          : 'Nome acessível: (vazio)',
      ),
    );

    if (summary.contrastRatio !== undefined && summary.requiredRatio !== undefined) {
      const ok = summary.contrastRatio >= summary.requiredRatio;
      const apcaText = summary.apcaLc !== undefined ? ` · APCA Lc ${summary.apcaLc}` : '';
      const row = createOverlayElement(
        this.doc,
        'div',
        `picker-hud-row ${ok ? 'hud-ok' : 'hud-fail'}`,
        `Contraste: ${summary.contrastRatio.toFixed(2)}:1${apcaText}`,
      );
      hud.appendChild(row);
    }

    const w = Math.round(summary.box.width);
    const h = Math.round(summary.box.height);
    const smallTarget = summary.isFocusable && (w < 24 || h < 24);
    hud.appendChild(
      createOverlayElement(
        this.doc,
        'div',
        `picker-hud-row ${smallTarget ? 'hud-fail' : ''}`,
        `Tamanho: ${w}×${h}px${smallTarget ? ' (< 24px!)' : ''}`,
      ),
    );

    this.popoverViewport.appendChild(hud);
  }

  /**
   * Destaca uma caixa temporária sob o cursor durante o modo conta-gotas (`ElementPicker`).
   */
  public highlightHoverBox(box: BoundingBox | null): void {
    this.hoverLayer.innerHTML = '';
    if (!box || (box.width === 0 && box.height === 0)) {
      return;
    }
    const hoverEl = createOverlayElement(this.doc, 'div', 'hover-box');
    hoverEl.style.left = `${box.left}px`;
    hoverEl.style.top = `${box.top}px`;
    hoverEl.style.width = `${Math.max(box.width, 16)}px`;
    hoverEl.style.height = `${Math.max(box.height, 16)}px`;
    this.hoverLayer.appendChild(hoverEl);
  }

  /**
   * Destaca temporariamente um elemento a partir de hover/foco no card do painel (sem rolar a página).
   */
  public highlightHoverElement(element: Element | undefined, fallbackBox?: BoundingBox): void {
    if (!element && !fallbackBox) {
      this.highlightHoverBox(null);
      return;
    }
    const box = element ? getElementBoundingBox(element, this.win) : fallbackBox;
    const valid = box && (box.width > 0 || box.height > 0) ? box : fallbackBox ? fallbackBox : null;
    this.highlightHoverBox(valid);
  }

  /**
   * Destaca em tempo real o elemento atualmente focado durante a navegação com `Tab`.
   */
  public highlightLiveFocus(element: Element | null): void {
    this.liveFocusLayer.innerHTML = '';
    if (!element) {
      return;
    }
    const box = getElementBoundingBox(element, this.win);
    if (box.width === 0 && box.height === 0) {
      return;
    }
    const ring = createOverlayElement(this.doc, 'div', 'live-focus-ring');
    ring.style.left = `${Math.max(0, box.left - 3)}px`;
    ring.style.top = `${Math.max(0, box.top - 3)}px`;
    ring.style.width = `${Math.max(box.width + 6, 20)}px`;
    ring.style.height = `${Math.max(box.height + 6, 20)}px`;
    this.liveFocusLayer.appendChild(ring);
  }

  /**
   * Destaca containers cujo conteúdo foi recortado durante a simulação WCAG 1.4.12 (Espaçamento de Texto).
   */
  public highlightClippedElements(entries: TextSpacingClipEntry[]): void {
    this.clippedLayer.innerHTML = '';
    for (const entry of entries) {
      const box = entry.box;
      if (box.width === 0 && box.height === 0) {
        continue;
      }
      const wrapper = createOverlayElement(this.doc, 'div', 'clip-box');
      wrapper.style.left = `${box.left}px`;
      wrapper.style.top = `${box.top}px`;
      wrapper.style.width = `${Math.max(box.width, 16)}px`;
      wrapper.style.height = `${Math.max(box.height, 16)}px`;
      wrapper.appendChild(createOverlayElement(this.doc, 'span', 'clip-tag', '1.4.12 Recorte'));
      this.clippedLayer.appendChild(wrapper);
    }
  }

  /**
   * Remove o anel de destaque azul (`spotlight-ring`) e o contorno de hover da página.
   */
  public clearSpotlight(): void {
    this.spotlightElement = null;
    const existing = this.auditLayer.querySelector('.spotlight-ring');
    if (existing) {
      existing.remove();
    }
    this.hoverLayer.innerHTML = '';
  }

  /**
   * Retorna o elemento atualmente destacado com `.spotlight-ring`, se houver.
   */
  public getSpotlightElement(): Element | null {
    return this.spotlightElement;
  }

  /**
   * Alterna o destaque do elemento: se já estiver destacado, remove a marcação; senão, foca e destaca.
   */
  public toggleFocusElement(element: Element | undefined, fallbackBox?: BoundingBox): boolean {
    if (element && this.spotlightElement === element) {
      this.clearSpotlight();
      return false;
    }
    this.focusElement(element, fallbackBox);
    return true;
  }

  /**
   * Rola suavemente até o elemento sem desenhar `.spotlight-ring` sobre ele, ideal após aplicar
   * uma correção ao vivo para inspecionar o visual limpo da alteração.
   */
  public scrollElementIntoViewClean(element: Element | undefined): void {
    if (this.spotlightElement === element || this.spotlightElement === null) {
      this.clearSpotlight();
    }
    if (element && typeof (element as HTMLElement).scrollIntoView === 'function') {
      element.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
    }
    this.syncScrollOffset();
  }

  /**
   * Rola suavemente até o elemento selecionado e desenha um anel de destaque temporário sobre ele.
   */
  public focusElement(element: Element | undefined, fallbackBox?: BoundingBox): void {
    this.spotlightElement = element ?? null;
    if (element && typeof (element as HTMLElement).scrollIntoView === 'function') {
      element.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
    }

    const existing = this.auditLayer.querySelector('.spotlight-ring');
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
    this.auditLayer.appendChild(ring);
  }

  /**
   * Desenha uma trilha visual (setas tracejadas) ligando os últimos 5 elementos focados ao vivo.
   */
  public renderFocusTrail(elements: ReadonlyArray<Element>): void {
    this.liveFocusLayer
      .querySelectorAll('.focus-trail-svg, .focus-trail-step')
      .forEach((n) => n.remove());
    if (elements.length < 2) {
      return;
    }
    const boxes = elements
      .map((el) => getElementBoundingBox(el, this.win))
      .filter((b) => b.width > 0 || b.height > 0);
    if (boxes.length < 2) {
      return;
    }
    const svgNs = 'http://www.w3.org/2000/svg';
    const maxRight = Math.max(...boxes.map((b) => b.right), 100);
    const maxBottom = Math.max(...boxes.map((b) => b.bottom), 100);
    const svg = this.doc.createElementNS(svgNs, 'svg');
    svg.setAttribute('class', 'overlay-svg focus-trail-svg');
    svg.setAttribute('width', String(Math.ceil(maxRight + 40)));
    svg.setAttribute('height', String(Math.ceil(maxBottom + 40)));
    appendArrowMarkerDefs(this.doc, svg);
    for (let i = 1; i < boxes.length; i += 1) {
      const prev = boxes[i - 1];
      const curr = boxes[i];
      const line = this.doc.createElementNS(svgNs, 'line');
      line.setAttribute('x1', String(prev.left + prev.width / 2));
      line.setAttribute('y1', String(prev.top + prev.height / 2));
      line.setAttribute('x2', String(curr.left + curr.width / 2));
      line.setAttribute('y2', String(curr.top + curr.height / 2));
      line.setAttribute('stroke', '#7c3aed');
      line.setAttribute('stroke-width', '2');
      line.setAttribute('stroke-dasharray', '4 3');
      line.setAttribute('marker-end', 'url(#wcag-arrow-ok)');
      svg.appendChild(line);
    }
    this.liveFocusLayer.appendChild(svg);
    boxes.forEach((box, idx) => {
      const step = createOverlayElement(
        this.doc,
        'span',
        'tab-badge focus-trail-step',
        String(idx + 1),
      );
      step.style.left = `${box.left + 2}px`;
      step.style.top = `${box.top + 2}px`;
      this.liveFocusLayer.appendChild(step);
    });
  }

  /**
   * Desenha marcadores laranjas sobre elementos cuja ordem visual diverge da ordem DOM (WCAG 1.3.2).
   */
  public renderVisualOrderMismatches(
    mismatches: ReadonlyArray<{
      domIndex: number;
      visualIndex: number;
      selector: string;
      elementRef?: Element;
    }>,
  ): void {
    this.auditLayer.querySelectorAll('.visual-order-badge').forEach((n) => n.remove());
    for (const item of mismatches) {
      if (!item.elementRef) continue;
      const box = getElementBoundingBox(item.elementRef, this.win);
      if (box.width <= 0 && box.height <= 0) continue;
      const badge = createOverlayElement(
        this.doc,
        'span',
        'visual-order-badge',
        `DOM #${item.domIndex} ≠ Visual #${item.visualIndex}`,
      );
      badge.style.left = `${Math.max(0, box.left)}px`;
      badge.style.top = `${Math.max(0, box.top - 16)}px`;
      badge.title = item.selector;
      this.auditLayer.appendChild(badge);
    }
  }
}
