import {
  createDefaultManualChecklist,
  summarizeManualChecklist,
} from '../analyzers/manual-checklist';
import { compareAuditReports, parseAuditReportJson } from '../exporters/report-comparison';
import {
  serializeReportToCsv,
  serializeReportToHtml,
  serializeReportToJson,
  triggerReportDownload,
} from '../exporters/report-exporter';
import {
  AuditComparisonResult,
  AuditReport,
  ManualCheckItem,
  ManualCheckStatus,
  OverlayVisibilityState,
  VisionSimulationMode,
} from '../types/audit';
import { VisualOverlayRenderer } from './overlay-renderer';
import {
  LinearFlowFilter,
  renderLinearReadingContent,
  renderManualChecklistTab,
} from './panel-checklist-renderer';
import {
  IssueFilter,
  renderContrastTabContent,
  renderIssuesTabContent,
  renderKeyboardTabContent,
  renderScreenReaderTabContent,
} from './panel-list-renderer';
import { buildComparisonBanner, buildPanelToolbar } from './panel-toolbar-builder';

type PanelTab = 'issues' | 'keyboard' | 'contrast' | 'screen-reader' | 'manual';

interface PanelCallbacks {
  onRevalidate: () => void;
  onClose: () => void;
  onVisibilityChange: (nextState: OverlayVisibilityState) => void;
  onVisionModeChange: (mode: VisionSimulationMode) => void;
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

/**
 * Gerencia o painel lateral interativo no Shadow DOM para navegar por falhas,
 * ordem de teclado, medições de contraste, fluxo de leitor de tela e checklist manual.
 */
export class AuditorPanelRenderer {
  private readonly doc: Document;
  private readonly overlay: VisualOverlayRenderer;
  private readonly callbacks: PanelCallbacks;
  private readonly panelEl: HTMLElement;
  private readonly bodyEl: HTMLElement;
  private activeTab: PanelTab = 'issues';
  private activeFilter: IssueFilter = 'all';
  private linearFlowFilter: LinearFlowFilter = 'components';
  private groupIssuesByRule = false;
  private isMinimized = false;
  private currentReport: AuditReport | null = null;
  private baselineReport: AuditReport | null = null;
  private comparisonResult: AuditComparisonResult | null = null;
  private comparisonError: string | null = null;
  private manualChecklistState: ManualCheckItem[] = createDefaultManualChecklist();
  private visionMode: VisionSimulationMode = 'none';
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
      createEl(this.doc, 'h2', 'panel-title', 'Validador WCAG A + Contraste v1.8'),
    );
    titleGroup.appendChild(
      createEl(this.doc, 'span', 'panel-subtitle', 'Teclado · Contraste · Leitor · Manual'),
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

  private buildExportableReport(report: AuditReport): AuditReport {
    return {
      ...report,
      manualChecklist: this.manualChecklistState.map((item) => ({ ...item })),
    };
  }

  /**
   * Atualiza o conteúdo do painel com um novo relatório de auditoria.
   */
  public render(report: AuditReport): void {
    this.currentReport = report;
    if (this.baselineReport) {
      this.comparisonResult = compareAuditReports(this.baselineReport, report);
    }

    this.bodyEl.innerHTML = '';
    this.bodyEl.appendChild(this.buildStatusStrip(report));

    if (this.comparisonError || this.comparisonResult) {
      this.bodyEl.appendChild(
        buildComparisonBanner(this.doc, this.comparisonResult, this.comparisonError, () => {
          this.baselineReport = null;
          this.comparisonResult = null;
          this.comparisonError = null;
          if (this.currentReport) {
            this.render(this.currentReport);
          }
        }),
      );
    }

    this.bodyEl.appendChild(
      buildPanelToolbar(this.doc, this.visibilityState, this.visionMode, {
        onRevalidate: () => this.callbacks.onRevalidate(),
        onExportHtml: () =>
          triggerReportDownload(
            this.buildFilename('html'),
            serializeReportToHtml(this.buildExportableReport(report)),
            'text/html;charset=utf-8',
            this.doc,
          ),
        onExportCsv: () =>
          triggerReportDownload(
            this.buildFilename('csv'),
            serializeReportToCsv(report),
            'text/csv;charset=utf-8',
            this.doc,
          ),
        onExportJson: () =>
          triggerReportDownload(
            this.buildFilename('json'),
            serializeReportToJson(this.buildExportableReport(report)),
            'application/json;charset=utf-8',
            this.doc,
          ),
        onCompareFile: (file) => void this.handleCompareFileSelected(file, report),
        onVisibilityChange: (nextState) => {
          this.visibilityState = nextState;
          this.callbacks.onVisibilityChange(nextState);
        },
        onVisionModeChange: (mode) => {
          this.visionMode = mode;
          this.callbacks.onVisionModeChange(mode);
        },
      }),
    );

    this.bodyEl.appendChild(this.buildTabs(report));
    if (this.activeTab === 'issues') {
      this.bodyEl.appendChild(this.buildIssueFilterBar(report));
    } else if (this.activeTab === 'screen-reader') {
      this.bodyEl.appendChild(this.buildLinearFilterBar(report));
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

  private async handleCompareFileSelected(file: File, report: AuditReport): Promise<void> {
    try {
      const rawText = await file.text();
      const baseline = parseAuditReportJson(rawText);
      this.baselineReport = baseline;
      this.comparisonError = null;
      this.comparisonResult = compareAuditReports(baseline, report);
    } catch (err) {
      this.baselineReport = null;
      this.comparisonResult = null;
      this.comparisonError = err instanceof Error ? err.message : String(err);
    }
    this.render(report);
  }

  private buildFilename(ext: string): string {
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    return `acessibilidade-wcag-${stamp}.${ext}`;
  }

  private buildTabs(report: AuditReport): HTMLElement {
    const tabs = createEl(this.doc, 'div', 'tabs');
    tabs.setAttribute('role', 'tablist');
    const manualSummary = summarizeManualChecklist(this.manualChecklistState);

    const definitions: Array<{ id: PanelTab; label: string }> = [
      { id: 'issues', label: `Problemas (${report.summary.totalIssues})` },
      { id: 'keyboard', label: `Teclado (${report.summary.totalFocusableElements})` },
      { id: 'contrast', label: `Contraste (${report.summary.totalContrastChecks})` },
      { id: 'screen-reader', label: `Leitor (${report.summary.totalScreenReaderItems})` },
      { id: 'manual', label: `Manual (${manualSummary.passed}/${manualSummary.total})` },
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

    const groupPill = createEl(
      this.doc,
      'button',
      `filter-pill ${this.groupIssuesByRule ? 'active' : ''}`,
      'Agrupar por regra',
    );
    groupPill.type = 'button';
    groupPill.setAttribute('aria-pressed', String(this.groupIssuesByRule));
    groupPill.addEventListener('click', () => {
      this.groupIssuesByRule = !this.groupIssuesByRule;
      if (this.currentReport) {
        this.render(this.currentReport);
      }
    });
    bar.appendChild(groupPill);

    return bar;
  }

  private buildLinearFilterBar(report: AuditReport): HTMLElement {
    const bar = createEl(this.doc, 'div', 'filter-bar');
    const nodes = report.linearReadingFlow || [];
    const hiddenCount = nodes.filter((n) => n.status === 'aria-hidden').length;

    const options: Array<{ id: LinearFlowFilter; label: string }> = [
      { id: 'components', label: `Componentes (${report.screenReaderItems.length})` },
      { id: 'linear-all', label: `Fluxo Linear (${nodes.length})` },
      { id: 'linear-hidden', label: `Só aria-hidden (${hiddenCount})` },
    ];

    for (const opt of options) {
      const pill = createEl(
        this.doc,
        'button',
        `filter-pill ${this.linearFlowFilter === opt.id ? 'active' : ''}`,
        opt.label,
      );
      pill.type = 'button';
      pill.addEventListener('click', () => {
        this.linearFlowFilter = opt.id;
        if (this.currentReport) {
          this.render(this.currentReport);
        }
      });
      bar.appendChild(pill);
    }

    return bar;
  }

  private updateManualItem(
    itemId: string,
    nextStatus: ManualCheckStatus,
    nextNotes: string,
    shouldRerender: boolean,
  ): void {
    this.manualChecklistState = this.manualChecklistState.map((item) =>
      item.id === itemId ? { ...item, status: nextStatus, notes: nextNotes } : item,
    );
    if (shouldRerender && this.currentReport) {
      this.render(this.currentReport);
    }
  }

  private populateListArea(container: HTMLElement, report: AuditReport): void {
    const focusHandler = (
      el: Element | undefined,
      box?: Parameters<VisualOverlayRenderer['focusElement']>[1],
    ): void => this.overlay.focusElement(el, box);

    if (this.activeTab === 'issues') {
      renderIssuesTabContent(
        this.doc,
        container,
        report,
        this.activeFilter,
        focusHandler,
        this.groupIssuesByRule,
      );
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
    if (this.activeTab === 'manual') {
      renderManualChecklistTab(
        this.doc,
        container,
        this.manualChecklistState,
        (id, st, notes, rr) => this.updateManualItem(id, st, notes, rr),
      );
      return;
    }
    if (this.linearFlowFilter === 'components') {
      renderScreenReaderTabContent(this.doc, container, report, focusHandler);
      return;
    }
    renderLinearReadingContent(
      this.doc,
      container,
      report.linearReadingFlow || [],
      this.linearFlowFilter,
      focusHandler,
    );
  }
}
