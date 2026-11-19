import {
  serializeReportToCsv,
  serializeReportToHtml,
  serializeReportToJson,
  triggerReportDownload,
} from '../exporters/report-exporter';
import { AuditReport, OverlayVisibilityState } from '../types/audit';
import { VisualOverlayRenderer } from './overlay-renderer';
import {
  IssueFilter,
  renderContrastTabContent,
  renderIssuesTabContent,
  renderKeyboardTabContent,
  renderScreenReaderTabContent,
} from './panel-list-renderer';

type PanelTab = 'issues' | 'keyboard' | 'contrast' | 'screen-reader';

interface PanelCallbacks {
  onRevalidate: () => void;
  onClose: () => void;
  onVisibilityChange: (nextState: OverlayVisibilityState) => void;
}

function createEl<K extends keyof HTMLElementTagNameMap>(
  doc: Document,
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const el = doc.createElement(tag);
  if (className) {
    el.className = className;
  }
  if (text !== undefined) {
    el.textContent = text;
  }
  return el;
}

function createOverlayToggle(
  doc: Document,
  labelText: string,
  checked: boolean,
  onChange: (isChecked: boolean) => void,
): HTMLLabelElement {
  const label = createEl(doc, 'label', 'toggle-label');
  const checkbox = createEl(doc, 'input');
  checkbox.type = 'checkbox';
  checkbox.checked = checked;
  checkbox.addEventListener('change', () => onChange(checkbox.checked));
  label.appendChild(checkbox);
  label.appendChild(doc.createTextNode(labelText));
  return label;
}

/**
 * Gerencia o painel lateral interativo no Shadow DOM para navegar por falhas,
 * ordem de teclado, medições de contraste e prévia de leitor de tela.
 */
export class AuditorPanelRenderer {
  private readonly doc: Document;
  private readonly overlay: VisualOverlayRenderer;
  private readonly callbacks: PanelCallbacks;
  private readonly panelEl: HTMLElement;
  private readonly bodyEl: HTMLElement;
  private activeTab: PanelTab = 'issues';
  private activeFilter: IssueFilter = 'all';
  private isMinimized = false;
  private currentReport: AuditReport | null = null;
  private visibilityState: OverlayVisibilityState;

  constructor(
    doc: Document,
    shadowRoot: ShadowRoot,
    overlay: VisualOverlayRenderer,
    initialVisibility: OverlayVisibilityState,
    callbacks: PanelCallbacks,
  ) {
    this.doc = doc;
    this.overlay = overlay;
    this.visibilityState = { ...initialVisibility };
    this.callbacks = callbacks;

    this.panelEl = createEl(doc, 'aside', 'auditor-panel');
    this.panelEl.setAttribute('role', 'dialog');
    this.panelEl.setAttribute('aria-label', 'Validador de Acessibilidade WCAG');

    const header = this.buildHeader();
    this.bodyEl = createEl(doc, 'div', 'panel-body');
    this.panelEl.appendChild(header);
    this.panelEl.appendChild(this.bodyEl);
    shadowRoot.appendChild(this.panelEl);
  }

  private buildHeader(): HTMLElement {
    const header = createEl(this.doc, 'div', 'panel-header');
    const titleGroup = createEl(this.doc, 'div', 'panel-title-group');
    titleGroup.appendChild(
      createEl(this.doc, 'h2', 'panel-title', 'Validador WCAG A + Contraste v1.4'),
    );
    titleGroup.appendChild(
      createEl(this.doc, 'span', 'panel-subtitle', 'Teclado · Contraste 1.4.3 · Leitor de Tela'),
    );

    const actions = createEl(this.doc, 'div', 'header-actions');
    const minimizeBtn = createEl(this.doc, 'button', 'icon-btn', '–');
    minimizeBtn.type = 'button';
    minimizeBtn.title = 'Minimizar ou expandir painel';
    minimizeBtn.setAttribute('aria-label', 'Minimizar ou expandir painel');
    minimizeBtn.addEventListener('click', () => {
      this.isMinimized = !this.isMinimized;
      minimizeBtn.textContent = this.isMinimized ? '+' : '–';
      this.bodyEl.style.display = this.isMinimized ? 'none' : 'flex';
      this.panelEl.classList.toggle('minimized', this.isMinimized);
    });

    const closeBtn = createEl(this.doc, 'button', 'icon-btn', '×');
    closeBtn.type = 'button';
    closeBtn.title = 'Fechar validador';
    closeBtn.setAttribute('aria-label', 'Fechar validador');
    closeBtn.addEventListener('click', () => this.callbacks.onClose());

    actions.appendChild(minimizeBtn);
    actions.appendChild(closeBtn);
    header.appendChild(titleGroup);
    header.appendChild(actions);
    return header;
  }

  /**
   * Exibe indicador temporário enquanto imagens de fundo estão sendo carregadas/amostradas.
   */
  public renderLoading(): void {
    this.bodyEl.innerHTML = '';
    this.bodyEl.appendChild(
      createEl(
        this.doc,
        'div',
        'empty-state',
        'Analisando acessibilidade e amostrando imagens de fundo...',
      ),
    );
  }

  /**
   * Atualiza o conteúdo do painel com um novo relatório de auditoria.
   */
  public render(report: AuditReport): void {
    this.currentReport = report;
    this.bodyEl.innerHTML = '';

    this.bodyEl.appendChild(this.buildStatusStrip(report));
    this.bodyEl.appendChild(this.buildToolbar(report));
    this.bodyEl.appendChild(this.buildTabs(report));

    if (this.activeTab === 'issues') {
      this.bodyEl.appendChild(this.buildIssueFilterBar(report));
    }

    const scrollArea = createEl(this.doc, 'div', 'list-scroll');
    this.populateListArea(scrollArea, report);
    this.bodyEl.appendChild(scrollArea);
  }

  private buildStatusStrip(report: AuditReport): HTMLElement {
    const { summary } = report;
    const passed = summary.meetsMinimumWcagAPlusContrast;
    const strip = createEl(this.doc, 'div', `status-strip ${passed ? 'pass' : 'fail'}`);
    strip.textContent = passed
      ? `Aprovado no critério mínimo (${summary.warningCount} aviso(s))`
      : `Reprovado: ${summary.errorCount} erro(s) e ${summary.warningCount} aviso(s)`;
    return strip;
  }

  private buildToolbar(report: AuditReport): HTMLElement {
    const toolbar = createEl(this.doc, 'div', 'toolbar');

    const row1 = createEl(this.doc, 'div', 'toolbar-row');
    const revalidateBtn = createEl(this.doc, 'button', 'action-btn', 'Revalidar Página');
    revalidateBtn.type = 'button';
    revalidateBtn.addEventListener('click', () => this.callbacks.onRevalidate());
    row1.appendChild(revalidateBtn);

    const exportHtmlBtn = createEl(this.doc, 'button', 'secondary-btn', 'Exportar HTML');
    exportHtmlBtn.type = 'button';
    exportHtmlBtn.addEventListener('click', () =>
      triggerReportDownload(
        this.buildFilename('html'),
        serializeReportToHtml(report),
        'text/html;charset=utf-8',
        this.doc,
      ),
    );

    const exportCsvBtn = createEl(this.doc, 'button', 'secondary-btn', 'CSV');
    exportCsvBtn.type = 'button';
    exportCsvBtn.addEventListener('click', () =>
      triggerReportDownload(
        this.buildFilename('csv'),
        serializeReportToCsv(report),
        'text/csv;charset=utf-8',
        this.doc,
      ),
    );

    const exportJsonBtn = createEl(this.doc, 'button', 'secondary-btn', 'JSON');
    exportJsonBtn.type = 'button';
    exportJsonBtn.addEventListener('click', () =>
      triggerReportDownload(
        this.buildFilename('json'),
        serializeReportToJson(report),
        'application/json;charset=utf-8',
        this.doc,
      ),
    );

    row1.appendChild(exportHtmlBtn);
    row1.appendChild(exportCsvBtn);
    row1.appendChild(exportJsonBtn);

    const row2 = createEl(this.doc, 'div', 'toolbar-row');
    row2.appendChild(
      createOverlayToggle(this.doc, 'Ordem Tab', this.visibilityState.showKeyboardOrder, (val) => {
        this.visibilityState.showKeyboardOrder = val;
        this.callbacks.onVisibilityChange({ ...this.visibilityState });
      }),
    );
    row2.appendChild(
      createOverlayToggle(
        this.doc,
        'Destaques Erro',
        this.visibilityState.showIssueHighlights,
        (val) => {
          this.visibilityState.showIssueHighlights = val;
          this.callbacks.onVisibilityChange({ ...this.visibilityState });
        },
      ),
    );
    row2.appendChild(
      createOverlayToggle(
        this.doc,
        'Leitor de Tela',
        this.visibilityState.showScreenReaderBadges,
        (val) => {
          this.visibilityState.showScreenReaderBadges = val;
          this.callbacks.onVisibilityChange({ ...this.visibilityState });
        },
      ),
    );

    toolbar.appendChild(row1);
    toolbar.appendChild(row2);
    return toolbar;
  }

  private buildFilename(ext: string): string {
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    return `acessibilidade-wcag-${stamp}.${ext}`;
  }

  private buildTabs(report: AuditReport): HTMLElement {
    const tabs = createEl(this.doc, 'div', 'tabs');
    tabs.setAttribute('role', 'tablist');

    const definitions: Array<{ id: PanelTab; label: string }> = [
      { id: 'issues', label: `Problemas (${report.summary.totalIssues})` },
      { id: 'keyboard', label: `Teclado (${report.summary.totalFocusableElements})` },
      { id: 'contrast', label: `Contraste (${report.summary.totalContrastChecks})` },
      { id: 'screen-reader', label: `Leitor (${report.summary.totalScreenReaderItems})` },
    ];

    for (const def of definitions) {
      const btn = createEl(
        this.doc,
        'button',
        `tab-btn ${this.activeTab === def.id ? 'active' : ''}`,
        def.label,
      );
      btn.type = 'button';
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(this.activeTab === def.id));
      btn.addEventListener('click', () => {
        this.activeTab = def.id;
        if (this.currentReport) {
          this.render(this.currentReport);
        }
      });
      tabs.appendChild(btn);
    }

    return tabs;
  }

  private buildIssueFilterBar(report: AuditReport): HTMLElement {
    const bar = createEl(this.doc, 'div', 'filter-bar');
    const filters: Array<{ id: IssueFilter; label: string }> = [
      { id: 'all', label: `Todos (${report.summary.totalIssues})` },
      { id: 'keyboard', label: `Teclado (${report.summary.keyboardIssuesCount})` },
      { id: 'contrast', label: `Contraste (${report.summary.contrastIssuesCount})` },
      { id: 'screen-reader', label: `Leitor (${report.summary.screenReaderIssuesCount})` },
    ];

    for (const filter of filters) {
      const pill = createEl(
        this.doc,
        'button',
        `filter-pill ${this.activeFilter === filter.id ? 'active' : ''}`,
        filter.label,
      );
      pill.type = 'button';
      pill.addEventListener('click', () => {
        this.activeFilter = filter.id;
        if (this.currentReport) {
          this.render(this.currentReport);
        }
      });
      bar.appendChild(pill);
    }

    return bar;
  }

  private populateListArea(container: HTMLElement, report: AuditReport): void {
    const focusHandler = (
      el: Element | undefined,
      box?: Parameters<VisualOverlayRenderer['focusElement']>[1],
    ): void => this.overlay.focusElement(el, box);

    if (this.activeTab === 'issues') {
      renderIssuesTabContent(this.doc, container, report, this.activeFilter, focusHandler);
      return;
    }
    if (this.activeTab === 'keyboard') {
      renderKeyboardTabContent(this.doc, container, report, focusHandler);
      return;
    }
    if (this.activeTab === 'contrast') {
      renderContrastTabContent(this.doc, container, report, focusHandler);
      return;
    }
    renderScreenReaderTabContent(this.doc, container, report, focusHandler);
  }
}
