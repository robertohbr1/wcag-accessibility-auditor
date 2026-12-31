import { generateAccessibilityStatementMarkdown } from '../exporters/accessibility-statement-exporter';
import { formatHomologationSignoffMarkdown } from '../exporters/signoff-report-exporter';
import { serializeReportToCsv } from '../exporters/csv-exporter';
import { serializeReportToEarlJsonLd } from '../exporters/earl-exporter';
import { buildAuditEvidenceZip } from '../exporters/evidence-bundle-exporter';
import {
  serializeReportToJson,
  triggerBinaryDownload,
  triggerReportDownload,
} from '../exporters/report-basic-exporters';
import { buildInteractiveHtmlReport } from '../exporters/report-html-template';
import { serializeReportToSarif } from '../exporters/sarif-exporter';
import {
  buildActionableTickets,
  serializeTicketsToAzureDevOpsCsv,
  serializeTicketsToJiraCsv,
} from '../exporters/ticket-exporter';
import { serializeReportToVpatMarkdown } from '../exporters/vpat-exporter';

const serializeReportToHtml = buildInteractiveHtmlReport;
import {
  AuditComparisonResult,
  AuditReport,
  DynamicFocusAuditResult,
  DynamicStateAuditReport,
  InspectedElementSummary,
  ReportExportOptions,
} from '../types/audit';
import type { FormValidationTestReport } from '../analyzers/form-validation-tester';
import type { PrintMediaAuditReport } from '../analyzers/print-media-auditor';
import type { SkipLinkVerificationReport } from '../analyzers/skip-link-verifier';
import type { TolerantFormatTestReport } from '../analyzers/tolerant-format-tester';
import type { SessionTimerDetectorSnapshot } from './session-timer-detector';
import type { ActiveModalAuditReport } from '../analyzers/active-modal-auditor';
import type { FocusStateContrastScanReport } from '../analyzers/focus-state-contrast-scanner';
import type { ReducedMotionAuditReport } from './reduced-motion-verifier';
import type { ReturnFocusAuditReport } from '../analyzers/return-focus-auditor';
import type { HoverContentTestReport } from '../analyzers/hover-content-tester';
import type { ExecutiveCheckupReport } from './executive-checkup-runner';
import {
  buildMiniSparklineSvg,
  computeRouteHistoryDelta,
  type RouteAuditHistoryEntry,
} from '../analyzers/route-audit-history';
import {
  buildActiveModalBanner,
  buildAttachmentsAuditBanner,
  buildComparisonBanner,
  buildDynamicFocusBanner,
  buildDynamicStateBanner,
  buildExecutiveCheckupBanner,
  buildFocusContrastBanner,
  buildFormValidationBanner,
  buildHoverContentBanner,
  buildInspectorBanner,
  buildJourneyAccumulatorBanner,
  buildKeyboardRecorderBanner,
  buildLiveFixesBanner,
  buildPrintAuditBanner,
  buildQuickMatrixBanner,
  buildReducedMotionBanner,
  buildReturnFocusBanner,
  buildRuntimeHealthBanner,
  buildScopeBanner,
  buildSessionTimersBanner,
  buildSimulatorDiffBanner,
  buildSkipLinkVerificationBanner,
  buildSkippedIframesBanner,
  buildTolerantFormatBanner,
  type KeyboardRecorderBannerContext,
  type LiveFixesBannerContext,
} from './panel-banners';
import type { QuickMatrixReport } from './quick-matrix-runner';
import type { PageAttachmentsAuditSummary } from './page-attachments-auditor';
import { createUiElement } from './panel-filter-bar';
import { applyControlHint } from './panel-hints';
import type { PanelPersonaId, PanelThemeMode, PanelUiMode } from './panel-layout-preferences';
import { computeLiveScoreProjection } from './panel-live-projection';
import { PANEL_PERSONAS } from './panel-persona';
import { evaluatePageReadiness } from './panel-readiness';
import type { SimulatorDiffResult } from './panel-simulator-diff';
import type { RuntimeHealthSnapshot } from './runtime-health-monitor';
import type { JourneySummary } from './session-journey-accumulator';

export type ReportExportFormat =
  | 'html'
  | 'csv'
  | 'json'
  | 'sarif'
  | 'vpat'
  | 'earl'
  | 'evidence-zip'
  | 'statement'
  | 'signoff'
  | 'jira-csv'
  | 'azure-csv';

const EXPORT_MIME_TYPES: Record<Exclude<ReportExportFormat, 'evidence-zip'>, string> = {
  html: 'text/html;charset=utf-8',
  csv: 'text/csv;charset=utf-8',
  json: 'application/json;charset=utf-8',
  sarif: 'application/sarif+json;charset=utf-8',
  vpat: 'text/markdown;charset=utf-8',
  earl: 'application/ld+json;charset=utf-8',
  statement: 'text/markdown;charset=utf-8',
  signoff: 'text/markdown;charset=utf-8',
  'jira-csv': 'text/csv;charset=utf-8',
  'azure-csv': 'text/csv;charset=utf-8',
};

/**
 * Serializa e dispara o download local do relatório no formato solicitado.
 */
export function exportPanelReportArtifact(
  doc: Document,
  report: AuditReport,
  format: ReportExportFormat,
  exportOptions?: ReportExportOptions,
): void {
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  if (format === 'evidence-zip') {
    const zipBytes = buildAuditEvidenceZip(report, exportOptions);
    triggerBinaryDownload(
      `evidencias-acessibilidade-${stamp}.zip`,
      zipBytes,
      'application/zip',
      doc,
    );
    return;
  }
  const ext =
    format === 'vpat'
      ? 'vpat.md'
      : format === 'earl'
        ? 'earl.jsonld'
        : format === 'statement'
          ? 'declaracao.md'
          : format === 'signoff'
            ? 'termo-homologacao.md'
            : format === 'jira-csv'
              ? 'jira.csv'
              : format === 'azure-csv'
                ? 'azure-devops.csv'
                : format;
  const filename = `acessibilidade-wcag-${stamp}.${ext}`;
  const content =
    format === 'html'
      ? serializeReportToHtml(report, exportOptions)
      : format === 'csv'
        ? serializeReportToCsv(report)
        : format === 'sarif'
          ? serializeReportToSarif(report)
          : format === 'vpat'
            ? serializeReportToVpatMarkdown(report, undefined, exportOptions)
            : format === 'earl'
              ? serializeReportToEarlJsonLd(report, exportOptions)
              : format === 'statement'
                ? generateAccessibilityStatementMarkdown(report, {
                    organizationName: 'Instituição Responsável',
                    productName: report.pageTitle,
                    locale: exportOptions?.locale,
                  })
                : format === 'signoff'
                  ? formatHomologationSignoffMarkdown(report, report.manualChecklist)
                  : format === 'jira-csv'
                    ? serializeTicketsToJiraCsv(buildActionableTickets(report))
                    : format === 'azure-csv'
                      ? serializeTicketsToAzureDevOpsCsv(buildActionableTickets(report))
                      : serializeReportToJson(report);
  triggerReportDownload(filename, content, EXPORT_MIME_TYPES[format], doc);
}

export interface PanelHeaderElements {
  headerEl: HTMLElement;
  dockBtn: HTMLButtonElement;
  minimizeBtn: HTMLButtonElement;
  uiModeBtn: HTMLButtonElement;
  themeBtn?: HTMLButtonElement;
  widthBtn: HTMLButtonElement;
  manualGuideBtn?: HTMLButtonElement;
  shortcutsBtn: HTMLButtonElement;
  personaSelect?: HTMLSelectElement;
}

export interface PanelHeaderOptions {
  uiMode: PanelUiMode;
  themeMode?: PanelThemeMode;
  isWide: boolean;
  persona?: PanelPersonaId;
  onPersonaChange?: (persona: PanelPersonaId) => void;
  onToggleUiMode: () => void;
  onCycleThemeMode?: () => void;
  onToggleWidth: () => void;
  onToggleManualGuide?: () => void;
  onToggleShortcuts: () => void;
}

/**
 * Constrói o cabeçalho do painel com controles de modo, largura, atalhos, posição, minimizar e fechar.
 */
export function buildPanelHeader(
  doc: Document,
  onToggleDock: () => void,
  onToggleMinimize: () => void,
  onClose: () => void,
  options?: PanelHeaderOptions,
): PanelHeaderElements {
  const headerEl = createUiElement(doc, 'div', 'panel-header');
  const titleGroup = createUiElement(doc, 'div', 'panel-title-group');
  titleGroup.appendChild(
    createUiElement(
      doc,
      'h2',
      'panel-title',
      'Validador WCAG 2.2 + eMAG + Usabilidade + Segurança v17.0',
    ),
  );
  titleGroup.appendChild(
    createUiElement(
      doc,
      'span',
      'panel-subtitle',
      'EN 301 549 4.2 · 449 regras · A/AA/AAA · OWASP/LGPD · Runtime',
    ),
  );

  const actions = createUiElement(doc, 'div', 'header-actions');

  let personaSelect: HTMLSelectElement | undefined;
  if (options?.onPersonaChange) {
    personaSelect = createUiElement(doc, 'select', 'persona-select');
    personaSelect.setAttribute('aria-label', 'Perfil de uso (Persona)');
    personaSelect.setAttribute('data-focus-key', 'persona-select');
    applyControlHint(personaSelect, 'persona-select');
    for (const p of PANEL_PERSONAS) {
      const opt = createUiElement(doc, 'option', '', p.shortLabel);
      opt.value = p.id;
      opt.selected = p.id === (options.persona ?? 'default');
      personaSelect.appendChild(opt);
    }
    personaSelect.addEventListener('change', () =>
      options.onPersonaChange?.(personaSelect!.value as PanelPersonaId),
    );
    actions.appendChild(personaSelect);
  }

  const isAdvanced = options?.uiMode === 'advanced';
  const uiModeBtn = createUiElement(
    doc,
    'button',
    `icon-btn mode-toggle-btn ${isAdvanced ? 'active' : ''}`,
    isAdvanced ? 'Avançado' : 'Simples',
  );
  uiModeBtn.type = 'button';
  uiModeBtn.setAttribute('aria-pressed', String(isAdvanced));
  uiModeBtn.setAttribute('aria-label', `Modo da interface: ${isAdvanced ? 'Avançado' : 'Simples'}`);
  uiModeBtn.setAttribute('data-focus-key', 'panel-ui-mode');
  applyControlHint(uiModeBtn, 'panel-ui-mode');
  uiModeBtn.addEventListener('click', () => options?.onToggleUiMode());

  const widthBtn = createUiElement(doc, 'button', 'icon-btn', '↔');
  widthBtn.type = 'button';
  widthBtn.setAttribute('aria-pressed', String(Boolean(options?.isWide)));
  widthBtn.setAttribute(
    'aria-label',
    options?.isWide ? 'Restaurar largura compacta do painel' : 'Expandir largura do painel',
  );
  widthBtn.setAttribute('data-focus-key', 'panel-width-toggle');
  applyControlHint(widthBtn, 'panel-width-toggle');
  widthBtn.addEventListener('click', () => options?.onToggleWidth());

  let manualGuideBtn: HTMLButtonElement | undefined;
  if (options?.onToggleManualGuide) {
    manualGuideBtn = createUiElement(doc, 'button', 'icon-btn', '📖 Guia');
    manualGuideBtn.type = 'button';
    manualGuideBtn.setAttribute('aria-label', 'Abrir guia rápido de todos os botões');
    manualGuideBtn.setAttribute('data-focus-key', 'panel-manual-guide');
    applyControlHint(manualGuideBtn, 'panel-manual-guide');
    manualGuideBtn.addEventListener('click', () => options.onToggleManualGuide?.());
  }

  const shortcutsBtn = createUiElement(doc, 'button', 'icon-btn', '?');
  shortcutsBtn.type = 'button';
  shortcutsBtn.setAttribute('aria-label', 'Mostrar atalhos de teclado');
  shortcutsBtn.setAttribute('data-focus-key', 'panel-shortcuts-help');
  applyControlHint(shortcutsBtn, 'panel-shortcuts-help');
  shortcutsBtn.addEventListener('click', () => options?.onToggleShortcuts());

  const dockBtn = createUiElement(doc, 'button', 'icon-btn', '⇄');
  dockBtn.type = 'button';
  dockBtn.setAttribute('data-focus-key', 'panel-dock');
  applyControlHint(dockBtn, 'panel-dock');
  dockBtn.addEventListener('click', onToggleDock);

  const minimizeBtn = createUiElement(doc, 'button', 'icon-btn', '–');
  minimizeBtn.type = 'button';
  minimizeBtn.setAttribute('aria-label', 'Minimizar ou expandir painel');
  minimizeBtn.setAttribute('aria-expanded', 'true');
  minimizeBtn.setAttribute('data-focus-key', 'panel-minimize');
  applyControlHint(minimizeBtn, 'panel-minimize');
  minimizeBtn.addEventListener('click', onToggleMinimize);

  const closeBtn = createUiElement(doc, 'button', 'icon-btn', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Fechar validador');
  applyControlHint(closeBtn, 'panel-close');
  closeBtn.addEventListener('click', onClose);

  let themeBtn: HTMLButtonElement | undefined;
  if (options?.onCycleThemeMode) {
    const mode = options.themeMode ?? 'auto';
    const icon = mode === 'dark' ? '🌙' : mode === 'light' ? '☀️' : '🌓';
    themeBtn = createUiElement(doc, 'button', 'icon-btn', icon);
    themeBtn.type = 'button';
    themeBtn.setAttribute('aria-label', `Tema da interface: ${mode}`);
    themeBtn.setAttribute('data-focus-key', 'panel-theme-toggle');
    applyControlHint(themeBtn, 'panel-theme-toggle');
    themeBtn.addEventListener('click', () => options.onCycleThemeMode?.());
  }

  actions.append(uiModeBtn);
  if (themeBtn) {
    actions.append(themeBtn);
  }
  if (manualGuideBtn) {
    actions.append(manualGuideBtn);
  }
  actions.append(widthBtn, shortcutsBtn, dockBtn, minimizeBtn, closeBtn);
  headerEl.append(titleGroup, actions);
  return {
    headerEl,
    dockBtn,
    minimizeBtn,
    uiModeBtn,
    themeBtn,
    widthBtn,
    manualGuideBtn,
    shortcutsBtn,
    personaSelect,
  };
}

export interface StatusStripActions {
  activeDomain?: 'wcag' | 'usability' | 'security' | null;
  onFilterScoreDomain?: (domain: 'wcag' | 'usability' | 'security') => void;
  sessionDiff?: import('../types/audit').SessionBaselineDiff | null;
  onlyNewActive?: boolean;
  onToggleOnlyNew?: () => void;
}

/**
 * Constrói a barra de resumo superior de aprovação ou reprovação no painel.
 */
export function buildPanelStatusStrip(
  doc: Document,
  report: AuditReport,
  passedLiveFixCount: number = 0,
  passedLiveFixIds?: ReadonlySet<string>,
  routeHistory?: ReadonlyArray<RouteAuditHistoryEntry>,
  statusActions?: StatusStripActions,
): HTMLElement {
  const { summary } = report;
  const passed = summary.meetsMinimumWcagAPlusContrast;
  const strip = createUiElement(doc, 'div', `status-strip ${passed ? 'pass' : 'fail'}`);
  const mainText = passed
    ? `Aprovado no critério mínimo (${summary.warningCount} aviso(s))`
    : `Reprovado: ${summary.errorCount} erro(s) e ${summary.warningCount} aviso(s)`;
  strip.appendChild(doc.createTextNode(mainText));

  const projection =
    passedLiveFixIds && passedLiveFixIds.size > 0
      ? computeLiveScoreProjection(report, passedLiveFixIds)
      : null;

  const readiness = evaluatePageReadiness(report, passedLiveFixIds);
  const readinessBadge = createUiElement(
    doc,
    'span',
    `score-badge readiness-badge readiness-${readiness.status}`,
    readiness.badgeText,
  );
  readinessBadge.title = readiness.reason;
  strip.appendChild(readinessBadge);

  const makeScoreChip = (
    domain: 'wcag' | 'usability' | 'security',
    text: string,
    extraClass: string,
  ): HTMLElement => {
    if (statusActions?.onFilterScoreDomain) {
      const btn = createUiElement(
        doc,
        'button',
        `score-badge score-filter-btn ${extraClass}${statusActions.activeDomain === domain ? ' active' : ''}`,
        text,
      );
      btn.type = 'button';
      btn.setAttribute('aria-pressed', String(statusActions.activeDomain === domain));
      btn.setAttribute('data-score-domain', domain);
      applyControlHint(
        btn,
        domain === 'wcag'
          ? 'status-score-wcag'
          : domain === 'usability'
            ? 'status-score-usability'
            : 'status-score-security',
      );
      btn.addEventListener('click', () => statusActions.onFilterScoreDomain?.(domain));
      return btn;
    }
    return createUiElement(doc, 'span', `score-badge ${extraClass}`, text);
  };

  if (summary.accessibilityScore) {
    const wcagText =
      projection && projection.wcagDelta !== 0
        ? `WCAG ${projection.baseWcagScore} → ${projection.projectedWcagScore} (${projection.wcagDelta > 0 ? `+${projection.wcagDelta}` : projection.wcagDelta})`
        : `WCAG ${summary.accessibilityScore.score}/100 (${summary.accessibilityScore.grade})`;
    strip.appendChild(
      makeScoreChip(
        'wcag',
        wcagText,
        projection && projection.wcagDelta > 0 ? 'score-projected-up' : '',
      ),
    );
  }
  if (summary.usabilityScore) {
    const uxText =
      projection && projection.uxDelta !== 0
        ? `UX ${projection.baseUxScore} → ${projection.projectedUxScore} (${projection.uxDelta > 0 ? `+${projection.uxDelta}` : projection.uxDelta})`
        : `UX ${summary.usabilityScore.score}/100 (${summary.usabilityScore.grade})`;
    strip.appendChild(
      makeScoreChip(
        'usability',
        uxText,
        `usability-score-badge ${projection && projection.uxDelta > 0 ? 'score-projected-up' : ''}`,
      ),
    );
  }
  if (summary.securityScore) {
    strip.appendChild(
      makeScoreChip(
        'security',
        `SEC ${summary.securityScore.score}/100 (${summary.securityScore.grade})`,
        'security-score-badge',
      ),
    );
  }
  if (passedLiveFixCount > 0) {
    strip.appendChild(
      createUiElement(
        doc,
        'span',
        'score-badge live-passed-strip-badge',
        `✓ ${passedLiveFixCount} corrigido(s) ao vivo`,
      ),
    );
  }
  const sDiff = statusActions?.sessionDiff;
  if (
    sDiff?.hasBaseline &&
    (sDiff.newIssueIds.length > 0 || sDiff.resolvedCount > 0) &&
    statusActions?.onToggleOnlyNew
  ) {
    const diffBtn = createUiElement(
      doc,
      'button',
      `score-badge score-filter-btn session-diff-pill${statusActions.onlyNewActive ? ' active' : ''}`,
      `🆕 ${sDiff.newIssueIds.length} novo(s) · ✅ ${sDiff.resolvedCount} corrigido(s)`,
    );
    diffBtn.type = 'button';
    diffBtn.setAttribute('aria-pressed', String(Boolean(statusActions.onlyNewActive)));
    diffBtn.setAttribute('data-session-diff-pill', 'true');
    applyControlHint(diffBtn, 'status-session-diff');
    diffBtn.addEventListener('click', () => statusActions.onToggleOnlyNew?.());
    strip.appendChild(diffBtn);
  }
  if (routeHistory && routeHistory.length >= 2) {
    const delta = computeRouteHistoryDelta(routeHistory);
    if (delta) {
      const cls =
        delta.wcagDelta > 0
          ? 'history-delta-up'
          : delta.wcagDelta < 0
            ? 'history-delta-down'
            : 'history-delta-flat';
      const deltaBadge = createUiElement(doc, 'span', `score-badge ${cls}`, delta.summaryLabel);
      deltaBadge.title = `Comparado à auditoria anterior (${delta.previousEntry.auditedAtIso.slice(0, 19).replace('T', ' ')})`;
      const sparkSvg = buildMiniSparklineSvg(routeHistory);
      if (sparkSvg) {
        const sparkWrap = createUiElement(doc, 'span', 'history-sparkline-wrap');
        sparkWrap.innerHTML = sparkSvg;
        deltaBadge.appendChild(sparkWrap);
      }
      strip.appendChild(deltaBadge);
    }
  }
  return strip;
}

export interface TopBannersContext {
  report: AuditReport;
  inspectedSummary: InspectedElementSummary | null;
  comparisonResult: AuditComparisonResult | null;
  comparisonError: string | null;
  dynamicFocusResult?: DynamicFocusAuditResult | null;
  dynamicStateResult?: DynamicStateAuditReport | null;
  formValidationResult?: FormValidationTestReport | null;
  printAuditResult?: PrintMediaAuditReport | null;
  quickMatrixResult?: QuickMatrixReport | null;
  skipLinkResult?: SkipLinkVerificationReport | null;
  tolerantFormatResult?: TolerantFormatTestReport | null;
  sessionTimersSnapshot?: SessionTimerDetectorSnapshot | null;
  activeModalResult?: ActiveModalAuditReport | null;
  focusContrastResult?: FocusStateContrastScanReport | null;
  reducedMotionResult?: ReducedMotionAuditReport | null;
  returnFocusResult?: ReturnFocusAuditReport | null;
  hoverContentResult?: HoverContentTestReport | null;
  executiveCheckupResult?: ExecutiveCheckupReport | null;
  onClearScope: () => void;
  onScopeToInspected: (element: Element) => void;
  onFilterByInspectedElement?: (selector: string) => void;
  onClearInspected: () => void;
  onClearComparison: () => void;
  onClearDynamicFocus?: () => void;
  onClearDynamicState?: () => void;
  onClearFormValidation?: () => void;
  onClearPrintAudit?: () => void;
  onClearQuickMatrix?: () => void;
  onClearSkipLinkResult?: () => void;
  onClearTolerantFormatResult?: () => void;
  onClearSessionTimers?: () => void;
  onClearActiveModal?: () => void;
  onClearFocusContrast?: () => void;
  onClearReducedMotion?: () => void;
  onClearReturnFocus?: () => void;
  onFocusReturnFocusElement?: (element?: Element) => void;
  onClearHoverContent?: () => void;
  onFocusHoverContentElement?: (element?: Element) => void;
  onClearExecutiveCheckup?: () => void;
  onFocusExecutiveBlocker?: (issueId: string) => void;
  onSpeakElement?: (element: Element) => void;
  onPrepareWindowsNarrator?: (element: Element) => void;
  liveFixes?: LiveFixesBannerContext;
  keyboardRecorder?: KeyboardRecorderBannerContext;
  attachmentsAuditSummary?: PageAttachmentsAuditSummary | null;
  onClearAttachmentsAudit?: () => void;
  simulatorDiff?: SimulatorDiffResult | null;
  simulatorDiffFilterActive?: boolean;
  onToggleSimulatorDiffFilter?: () => void;
  onClearSimulatorDiff?: () => void;
  journeySummary?: JourneySummary | null;
  onExportJourneyHtml?: () => void;
  onExportJourneyJson?: () => void;
  onClearJourney?: () => void;
  runtimeHealth?: RuntimeHealthSnapshot | null;
  onClearRuntimeHealth?: () => void;
  uiMode?: PanelUiMode;
  onAnnounce: (msg: string) => void;
}

/**
 * Insere os banners no topo do painel mantendo banners ativos (correções, elemento inspecionado,
 * testes dinâmicos, diff de simulador, runtime e jornada) sempre visíveis e agrupando apenas
 * avisos passivos em um disclosure compacto no modo Simples.
 */
export function appendPanelTopBanners(
  doc: Document,
  bodyEl: HTMLElement,
  ctx: TopBannersContext,
): void {
  if (ctx.liveFixes) {
    const liveFixesBanner = buildLiveFixesBanner(doc, ctx.liveFixes);
    if (liveFixesBanner) {
      bodyEl.appendChild(liveFixesBanner);
    }
  }

  const priorityBanners: HTMLElement[] = [];
  if (ctx.inspectedSummary) {
    priorityBanners.push(
      buildInspectorBanner(doc, ctx.inspectedSummary, {
        onScopeToElement: ctx.onScopeToInspected,
        onFilterByElement: ctx.onFilterByInspectedElement,
        onClear: ctx.onClearInspected,
        onSpeakElement: ctx.onSpeakElement,
        onPrepareWindowsNarrator: ctx.onPrepareWindowsNarrator,
        reportForSrPreview: ctx.report,
        onAnnounce: ctx.onAnnounce,
      }),
    );
  }
  if (ctx.simulatorDiff && ctx.onToggleSimulatorDiffFilter && ctx.onClearSimulatorDiff) {
    priorityBanners.push(
      buildSimulatorDiffBanner(
        doc,
        ctx.simulatorDiff,
        Boolean(ctx.simulatorDiffFilterActive),
        ctx.onToggleSimulatorDiffFilter,
        ctx.onClearSimulatorDiff,
      ),
    );
  }
  if (ctx.runtimeHealth && ctx.onClearRuntimeHealth) {
    const rtBanner = buildRuntimeHealthBanner(doc, ctx.runtimeHealth, ctx.onClearRuntimeHealth);
    if (rtBanner) {
      priorityBanners.push(rtBanner);
    }
  }
  if (
    ctx.journeySummary &&
    ctx.onExportJourneyHtml &&
    ctx.onExportJourneyJson &&
    ctx.onClearJourney
  ) {
    const jBanner = buildJourneyAccumulatorBanner(
      doc,
      ctx.journeySummary,
      ctx.onExportJourneyHtml,
      ctx.onExportJourneyJson,
      ctx.onClearJourney,
    );
    if (jBanner) {
      priorityBanners.push(jBanner);
    }
  }
  if (ctx.dynamicFocusResult && ctx.onClearDynamicFocus) {
    priorityBanners.push(
      buildDynamicFocusBanner(doc, ctx.dynamicFocusResult, ctx.onClearDynamicFocus),
    );
  }
  if (ctx.dynamicStateResult && ctx.onClearDynamicState) {
    priorityBanners.push(
      buildDynamicStateBanner(doc, ctx.dynamicStateResult, ctx.onClearDynamicState),
    );
  }
  if (ctx.formValidationResult && ctx.onClearFormValidation) {
    priorityBanners.push(
      buildFormValidationBanner(doc, ctx.formValidationResult, ctx.onClearFormValidation),
    );
  }
  if (ctx.printAuditResult && ctx.onClearPrintAudit) {
    priorityBanners.push(buildPrintAuditBanner(doc, ctx.printAuditResult, ctx.onClearPrintAudit));
  }
  if (ctx.quickMatrixResult && ctx.onClearQuickMatrix) {
    priorityBanners.push(
      buildQuickMatrixBanner(doc, ctx.quickMatrixResult, ctx.onClearQuickMatrix),
    );
  }
  if (ctx.skipLinkResult && ctx.onClearSkipLinkResult) {
    priorityBanners.push(
      buildSkipLinkVerificationBanner(doc, ctx.skipLinkResult, ctx.onClearSkipLinkResult),
    );
  }
  if (ctx.tolerantFormatResult && ctx.onClearTolerantFormatResult) {
    priorityBanners.push(
      buildTolerantFormatBanner(doc, ctx.tolerantFormatResult, ctx.onClearTolerantFormatResult),
    );
  }
  if (ctx.sessionTimersSnapshot && ctx.onClearSessionTimers) {
    const timersBanner = buildSessionTimersBanner(
      doc,
      ctx.sessionTimersSnapshot,
      ctx.onClearSessionTimers,
    );
    if (timersBanner) {
      priorityBanners.push(timersBanner);
    }
  }
  if (ctx.executiveCheckupResult && ctx.onClearExecutiveCheckup) {
    priorityBanners.push(
      buildExecutiveCheckupBanner(
        doc,
        ctx.executiveCheckupResult,
        (issueId) => ctx.onFocusExecutiveBlocker?.(issueId),
        ctx.onClearExecutiveCheckup,
      ),
    );
  }
  if (ctx.activeModalResult && ctx.onClearActiveModal) {
    priorityBanners.push(
      buildActiveModalBanner(doc, ctx.activeModalResult, ctx.onClearActiveModal),
    );
  }
  if (ctx.focusContrastResult && ctx.onClearFocusContrast) {
    priorityBanners.push(
      buildFocusContrastBanner(doc, ctx.focusContrastResult, ctx.onClearFocusContrast),
    );
  }
  if (ctx.reducedMotionResult && ctx.onClearReducedMotion) {
    priorityBanners.push(
      buildReducedMotionBanner(doc, ctx.reducedMotionResult, ctx.onClearReducedMotion),
    );
  }
  if (ctx.returnFocusResult && ctx.onClearReturnFocus) {
    priorityBanners.push(
      buildReturnFocusBanner(
        doc,
        ctx.returnFocusResult,
        ctx.onClearReturnFocus,
        ctx.onFocusReturnFocusElement,
      ),
    );
  }
  if (ctx.hoverContentResult && ctx.onClearHoverContent) {
    priorityBanners.push(
      buildHoverContentBanner(
        doc,
        ctx.hoverContentResult,
        ctx.onClearHoverContent,
        ctx.onFocusHoverContentElement,
      ),
    );
  }

  for (const banner of priorityBanners) {
    bodyEl.appendChild(banner);
  }

  const passiveBanners: HTMLElement[] = [];
  if (ctx.report.skippedIframes && ctx.report.skippedIframes.length > 0) {
    const iframeBanner = buildSkippedIframesBanner(doc, ctx.report.skippedIframes);
    if (iframeBanner) {
      passiveBanners.push(iframeBanner);
    }
  }
  if (ctx.report.scopedSelector) {
    passiveBanners.push(buildScopeBanner(doc, ctx.report.scopedSelector, ctx.onClearScope));
  }
  if (ctx.keyboardRecorder) {
    const recorderBanner = buildKeyboardRecorderBanner(doc, ctx.keyboardRecorder);
    if (recorderBanner) {
      passiveBanners.push(recorderBanner);
    }
  }
  if (ctx.attachmentsAuditSummary && ctx.onClearAttachmentsAudit) {
    passiveBanners.push(
      buildAttachmentsAuditBanner(
        doc,
        ctx.attachmentsAuditSummary,
        ctx.onClearAttachmentsAudit,
        ctx.onAnnounce,
      ),
    );
  }
  if (ctx.comparisonResult || ctx.comparisonError) {
    passiveBanners.push(
      buildComparisonBanner(doc, ctx.comparisonResult, ctx.comparisonError, ctx.onClearComparison),
    );
  }

  if (passiveBanners.length === 0) {
    return;
  }
  if (passiveBanners.length >= 2 && ctx.uiMode === 'simple') {
    const details = createUiElement(doc, 'details', 'session-banners-details');
    details.setAttribute('data-session-banners', 'true');
    details.appendChild(
      createUiElement(
        doc,
        'summary',
        'session-banners-summary',
        `Estado da sessão (${passiveBanners.length})`,
      ),
    );
    for (const banner of passiveBanners) {
      details.appendChild(banner);
    }
    bodyEl.appendChild(details);
    return;
  }
  for (const banner of passiveBanners) {
    bodyEl.appendChild(banner);
  }
}

export interface MinimizedPillCallbacks {
  onExpand: () => void;
  onRevalidate: () => void;
  onTogglePicker?: () => void;
}

/**
 * Constrói a pílula HUD compacta exibida quando o painel está minimizado,
 * mantendo o semáforo de prontidão, nota e atalhos rápidos acessíveis em 1 clique.
 */
export function buildMinimizedPillBar(
  doc: Document,
  report: AuditReport | null,
  pickerActive: boolean,
  callbacks: MinimizedPillCallbacks,
): HTMLElement {
  const pill = createUiElement(doc, 'div', 'minimized-pill-bar');
  pill.setAttribute('aria-label', 'Resumo compacto do validador minimizado');

  if (report) {
    const readiness = evaluatePageReadiness(report);
    const dot = createUiElement(
      doc,
      'span',
      `minimized-pill-dot readiness-${readiness.status}`,
      '',
    );
    dot.setAttribute('aria-hidden', 'true');
    const score = report.summary.accessibilityScore?.score;
    const labelText =
      score !== undefined
        ? `${score}/100 · ${report.summary.errorCount} erro(s)`
        : `${report.summary.errorCount} erro(s)`;
    const label = createUiElement(doc, 'span', 'minimized-pill-label', labelText);
    label.title = readiness.reason;
    pill.append(dot, label);
  } else {
    pill.appendChild(createUiElement(doc, 'span', 'minimized-pill-label', 'WCAG v11.1'));
  }

  const actions = createUiElement(doc, 'div', 'minimized-pill-actions');
  if (callbacks.onTogglePicker) {
    const pickBtn = createUiElement(
      doc,
      'button',
      `copy-btn ${pickerActive ? 'active-preview-btn' : ''}`,
      '⌖',
    );
    pickBtn.type = 'button';
    pickBtn.title = pickerActive ? 'Cancelar inspetor' : 'Inspecionar elemento';
    pickBtn.setAttribute('aria-label', pickBtn.title);
    pickBtn.setAttribute('data-focus-key', 'pill-picker');
    applyControlHint(pickBtn, 'quick-picker');
    pickBtn.addEventListener('click', callbacks.onTogglePicker);
    actions.appendChild(pickBtn);
  }
  const revalBtn = createUiElement(doc, 'button', 'copy-btn', '↻');
  revalBtn.type = 'button';
  revalBtn.title = 'Revalidar página';
  revalBtn.setAttribute('aria-label', 'Revalidar página');
  revalBtn.setAttribute('data-focus-key', 'pill-revalidate');
  applyControlHint(revalBtn, 'quick-revalidate');
  revalBtn.addEventListener('click', callbacks.onRevalidate);

  const expandBtn = createUiElement(doc, 'button', 'copy-btn', 'Expandir');
  expandBtn.type = 'button';
  expandBtn.setAttribute('data-focus-key', 'pill-expand');
  applyControlHint(expandBtn, 'minimized-pill-expand');
  expandBtn.addEventListener('click', callbacks.onExpand);

  actions.append(revalBtn, expandBtn);
  pill.appendChild(actions);
  return pill;
}
