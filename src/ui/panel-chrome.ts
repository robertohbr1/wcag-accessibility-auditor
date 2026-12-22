import { generateAccessibilityStatementMarkdown } from '../exporters/accessibility-statement-exporter';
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
import {
  buildAttachmentsAuditBanner,
  buildComparisonBanner,
  buildDynamicFocusBanner,
  buildDynamicStateBanner,
  buildInspectorBanner,
  buildKeyboardRecorderBanner,
  buildLiveFixesBanner,
  buildScopeBanner,
  buildSkippedIframesBanner,
  type KeyboardRecorderBannerContext,
  type LiveFixesBannerContext,
} from './panel-banners';
import type { PageAttachmentsAuditSummary } from './page-attachments-auditor';
import { createUiElement } from './panel-filter-bar';
import { applyControlHint } from './panel-hints';
import type { PanelUiMode } from './panel-layout-preferences';

export type ReportExportFormat =
  | 'html'
  | 'csv'
  | 'json'
  | 'sarif'
  | 'vpat'
  | 'earl'
  | 'evidence-zip'
  | 'statement'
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
  widthBtn: HTMLButtonElement;
  shortcutsBtn: HTMLButtonElement;
}

export interface PanelHeaderOptions {
  uiMode: PanelUiMode;
  isWide: boolean;
  onToggleUiMode: () => void;
  onToggleWidth: () => void;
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
    createUiElement(doc, 'h2', 'panel-title', 'Validador WCAG 2.2 + eMAG + Usabilidade v9.4'),
  );
  titleGroup.appendChild(
    createUiElement(
      doc,
      'span',
      'panel-subtitle',
      'EN 301 549 4.2 · A/AA/AAA · eMAG · RGAA · Cobertura · Revisão',
    ),
  );

  const actions = createUiElement(doc, 'div', 'header-actions');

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

  actions.append(uiModeBtn, widthBtn, shortcutsBtn, dockBtn, minimizeBtn, closeBtn);
  headerEl.append(titleGroup, actions);
  return { headerEl, dockBtn, minimizeBtn, uiModeBtn, widthBtn, shortcutsBtn };
}

/**
 * Constrói a barra de resumo superior de aprovação ou reprovação no painel.
 */
export function buildPanelStatusStrip(
  doc: Document,
  report: AuditReport,
  passedLiveFixCount: number = 0,
): HTMLElement {
  const { summary } = report;
  const passed = summary.meetsMinimumWcagAPlusContrast;
  const strip = createUiElement(doc, 'div', `status-strip ${passed ? 'pass' : 'fail'}`);
  const mainText = passed
    ? `Aprovado no critério mínimo (${summary.warningCount} aviso(s))`
    : `Reprovado: ${summary.errorCount} erro(s) e ${summary.warningCount} aviso(s)`;
  strip.appendChild(doc.createTextNode(mainText));
  if (summary.accessibilityScore) {
    strip.appendChild(
      createUiElement(
        doc,
        'span',
        'score-badge',
        `WCAG ${summary.accessibilityScore.score}/100 (${summary.accessibilityScore.grade})`,
      ),
    );
  }
  if (summary.usabilityScore) {
    strip.appendChild(
      createUiElement(
        doc,
        'span',
        'score-badge usability-score-badge',
        `UX ${summary.usabilityScore.score}/100 (${summary.usabilityScore.grade})`,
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
  return strip;
}

export interface TopBannersContext {
  report: AuditReport;
  inspectedSummary: InspectedElementSummary | null;
  comparisonResult: AuditComparisonResult | null;
  comparisonError: string | null;
  dynamicFocusResult?: DynamicFocusAuditResult | null;
  dynamicStateResult?: DynamicStateAuditReport | null;
  onClearScope: () => void;
  onScopeToInspected: (element: Element) => void;
  onClearInspected: () => void;
  onClearComparison: () => void;
  onClearDynamicFocus?: () => void;
  onClearDynamicState?: () => void;
  onSpeakElement?: (element: Element) => void;
  onPrepareWindowsNarrator?: (element: Element) => void;
  liveFixes?: LiveFixesBannerContext;
  keyboardRecorder?: KeyboardRecorderBannerContext;
  attachmentsAuditSummary?: PageAttachmentsAuditSummary | null;
  onClearAttachmentsAudit?: () => void;
  uiMode?: PanelUiMode;
  onAnnounce: (msg: string) => void;
}

/**
 * Insere os banners de iframes não auditados, escopo ativo, elemento inspecionado,
 * testes dinâmicos e comparação JSON no topo do painel.
 * No modo Simples, quando há 2+ banners secundários, agrupa-os em um disclosure compacto.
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

  const secondaryBanners: HTMLElement[] = [];
  if (ctx.report.skippedIframes && ctx.report.skippedIframes.length > 0) {
    const iframeBanner = buildSkippedIframesBanner(doc, ctx.report.skippedIframes);
    if (iframeBanner) {
      secondaryBanners.push(iframeBanner);
    }
  }
  if (ctx.report.scopedSelector) {
    secondaryBanners.push(buildScopeBanner(doc, ctx.report.scopedSelector, ctx.onClearScope));
  }
  if (ctx.keyboardRecorder) {
    const recorderBanner = buildKeyboardRecorderBanner(doc, ctx.keyboardRecorder);
    if (recorderBanner) {
      secondaryBanners.push(recorderBanner);
    }
  }
  if (ctx.attachmentsAuditSummary && ctx.onClearAttachmentsAudit) {
    secondaryBanners.push(
      buildAttachmentsAuditBanner(
        doc,
        ctx.attachmentsAuditSummary,
        ctx.onClearAttachmentsAudit,
        ctx.onAnnounce,
      ),
    );
  }
  if (ctx.dynamicFocusResult && ctx.onClearDynamicFocus) {
    secondaryBanners.push(
      buildDynamicFocusBanner(doc, ctx.dynamicFocusResult, ctx.onClearDynamicFocus),
    );
  }
  if (ctx.dynamicStateResult && ctx.onClearDynamicState) {
    secondaryBanners.push(
      buildDynamicStateBanner(doc, ctx.dynamicStateResult, ctx.onClearDynamicState),
    );
  }
  if (ctx.inspectedSummary) {
    secondaryBanners.push(
      buildInspectorBanner(doc, ctx.inspectedSummary, {
        onScopeToElement: ctx.onScopeToInspected,
        onClear: ctx.onClearInspected,
        onSpeakElement: ctx.onSpeakElement,
        onPrepareWindowsNarrator: ctx.onPrepareWindowsNarrator,
        onAnnounce: ctx.onAnnounce,
      }),
    );
  }
  if (ctx.comparisonResult || ctx.comparisonError) {
    secondaryBanners.push(
      buildComparisonBanner(doc, ctx.comparisonResult, ctx.comparisonError, ctx.onClearComparison),
    );
  }

  if (secondaryBanners.length === 0) {
    return;
  }
  if (secondaryBanners.length >= 2 && ctx.uiMode === 'simple') {
    const details = createUiElement(doc, 'details', 'session-banners-details');
    details.setAttribute('data-session-banners', 'true');
    details.appendChild(
      createUiElement(
        doc,
        'summary',
        'session-banners-summary',
        `Estado da sessão (${secondaryBanners.length})`,
      ),
    );
    for (const banner of secondaryBanners) {
      details.appendChild(banner);
    }
    bodyEl.appendChild(details);
    return;
  }
  for (const banner of secondaryBanners) {
    bodyEl.appendChild(banner);
  }
}
