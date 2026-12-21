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
}

/**
 * Constrói o cabeçalho do painel com botões de posição, minimizar e fechar.
 */
export function buildPanelHeader(
  doc: Document,
  onToggleDock: () => void,
  onToggleMinimize: () => void,
  onClose: () => void,
): PanelHeaderElements {
  const headerEl = createUiElement(doc, 'div', 'panel-header');
  const titleGroup = createUiElement(doc, 'div', 'panel-title-group');
  titleGroup.appendChild(
    createUiElement(doc, 'h2', 'panel-title', 'Validador WCAG 2.2 + eMAG + Usabilidade v9.2'),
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

  actions.append(dockBtn, minimizeBtn, closeBtn);
  headerEl.append(titleGroup, actions);
  return { headerEl, dockBtn, minimizeBtn };
}

/**
 * Constrói a barra de resumo superior de aprovação ou reprovação no painel.
 */
export function buildPanelStatusStrip(doc: Document, report: AuditReport): HTMLElement {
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
  onAnnounce: (msg: string) => void;
}

/**
 * Insere os banners de iframes não auditados, escopo ativo, elemento inspecionado,
 * testes dinâmicos e comparação JSON no topo do painel.
 */
export function appendPanelTopBanners(
  doc: Document,
  bodyEl: HTMLElement,
  ctx: TopBannersContext,
): void {
  if (ctx.report.skippedIframes && ctx.report.skippedIframes.length > 0) {
    const iframeBanner = buildSkippedIframesBanner(doc, ctx.report.skippedIframes);
    if (iframeBanner) {
      bodyEl.appendChild(iframeBanner);
    }
  }
  if (ctx.report.scopedSelector) {
    bodyEl.appendChild(buildScopeBanner(doc, ctx.report.scopedSelector, ctx.onClearScope));
  }
  if (ctx.liveFixes) {
    const liveFixesBanner = buildLiveFixesBanner(doc, ctx.liveFixes);
    if (liveFixesBanner) {
      bodyEl.appendChild(liveFixesBanner);
    }
  }
  if (ctx.keyboardRecorder) {
    const recorderBanner = buildKeyboardRecorderBanner(doc, ctx.keyboardRecorder);
    if (recorderBanner) {
      bodyEl.appendChild(recorderBanner);
    }
  }
  if (ctx.attachmentsAuditSummary && ctx.onClearAttachmentsAudit) {
    bodyEl.appendChild(
      buildAttachmentsAuditBanner(
        doc,
        ctx.attachmentsAuditSummary,
        ctx.onClearAttachmentsAudit,
        ctx.onAnnounce,
      ),
    );
  }
  if (ctx.dynamicFocusResult && ctx.onClearDynamicFocus) {
    bodyEl.appendChild(
      buildDynamicFocusBanner(doc, ctx.dynamicFocusResult, ctx.onClearDynamicFocus),
    );
  }
  if (ctx.dynamicStateResult && ctx.onClearDynamicState) {
    bodyEl.appendChild(
      buildDynamicStateBanner(doc, ctx.dynamicStateResult, ctx.onClearDynamicState),
    );
  }
  if (ctx.inspectedSummary) {
    bodyEl.appendChild(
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
    bodyEl.appendChild(
      buildComparisonBanner(doc, ctx.comparisonResult, ctx.comparisonError, ctx.onClearComparison),
    );
  }
}
