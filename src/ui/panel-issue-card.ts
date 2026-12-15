import { formatIssueAsMarkdownTicket } from '../analyzers/action-plan-builder';
import {
  DISABILITY_GROUP_METADATA,
  formatAssistiveTechLabel,
  formatDisabilityImpactBadgeText,
} from '../analyzers/disability-impact-metadata';
import { resolveRuleUserImpact } from '../analyzers/disability-impact-registry';
import { resolveRuleConfidence } from '../analyzers/rule-confidence';
import { groupIssuesByRule } from '../exporters/report-comparison';
import {
  buildAuditEvidenceZip,
  serializeReportToCsv,
  serializeReportToEarlJsonLd,
  serializeReportToHtml,
  serializeReportToJson,
  serializeReportToSarif,
  serializeReportToVpatMarkdown,
  triggerBinaryDownload,
  triggerReportDownload,
} from '../exporters/report-exporter';
import {
  AssistiveTechnologyId,
  AuditCategory,
  AuditComparisonResult,
  AuditIssue,
  AuditReport,
  BoundingBox,
  DisabilityGroupImpactEntry,
  DynamicFocusAuditResult,
  DynamicStateAuditReport,
  InspectedElementSummary,
  IssuePriorityMeta,
  ReportExportOptions,
} from '../types/audit';
import { copyTextWithFeedback, createUiElement } from './panel-filter-bar';
import { applyControlHint, applyRawHint } from './panel-hints';
import {
  buildComparisonBanner,
  buildDynamicFocusBanner,
  buildDynamicStateBanner,
  buildInspectorBanner,
  buildScopeBanner,
} from './panel-toolbar-builder';

export interface IssueCardActionCallbacks {
  onFocusTarget: (element: Element | undefined, box?: BoundingBox) => void;
  onMuteRule: (ruleId: string) => void;
  onToggleColorPreview?: (element: Element, ruleId: string, suggestedHex: string) => void;
  isColorPreviewActive?: (element: Element | undefined, ruleId: string) => boolean;
  onAnnounce?: (message: string) => void;
}

function isSafeHttpsUrl(rawUrl: string | undefined): rawUrl is string {
  return Boolean(rawUrl && /^https:\/\//i.test(rawUrl.trim()));
}

function createWcagAnchor(doc: Document, url: string): HTMLAnchorElement {
  const link = createUiElement(doc, 'a', 'wcag-link', 'WCAG ↗');
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  applyControlHint(link, 'card-wcag-link');
  return link;
}

/**
 * Renderiza o chip visual com a cor sugerida em `#HEX` e a razão de contraste estimada.
 */
export function appendColorSuggestion(
  doc: Document,
  parent: HTMLElement,
  labelPrefix: string,
  hex: string,
  ratio?: number,
): void {
  const row = createUiElement(doc, 'div', 'card-desc suggested-chip');
  const swatch = createUiElement(doc, 'span', 'color-swatch');
  swatch.style.backgroundColor = hex;
  const ratioText = ratio !== undefined ? ` (${ratio.toFixed(2)}:1)` : '';
  row.appendChild(doc.createTextNode(`${labelPrefix} `));
  row.appendChild(swatch);
  row.appendChild(doc.createTextNode(` ${hex}${ratioText}`));
  parent.appendChild(row);
}

function appendUserImpactSection(
  doc: Document,
  parent: HTMLElement,
  ruleId: string,
  wcagCriterion: string,
  category: AuditCategory,
  explicitDisabilities?: DisabilityGroupImpactEntry[],
  explicitTechs?: AssistiveTechnologyId[],
  explicitHowItAffects?: string,
): void {
  const fallback = resolveRuleUserImpact(ruleId, wcagCriterion, category);
  const disabilities = explicitDisabilities ?? fallback.affectedUsers;
  const techs = explicitTechs ?? fallback.assistiveTechnologies;
  const howItAffects = explicitHowItAffects ?? fallback.howItAffects;

  if (disabilities.length > 0) {
    const strip = createUiElement(doc, 'div', 'impact-strip');
    for (const entry of disabilities) {
      const meta = DISABILITY_GROUP_METADATA[entry.group];
      const badge = createUiElement(
        doc,
        'span',
        `pill pill-impact-${entry.intensity}`,
        formatDisabilityImpactBadgeText(entry, 'pt-BR'),
      );
      applyRawHint(
        badge,
        meta ? `${meta.en301549Names['pt-BR']} — ${meta.labels['pt-BR']}` : entry.en301549Clause,
        `EN 301 549 ${entry.en301549Clause}`,
      );
      strip.appendChild(badge);
    }
    parent.appendChild(strip);
  }

  if (techs.length > 0) {
    const techNames = techs.map((t) => formatAssistiveTechLabel(t, 'pt-BR')).join(' · ');
    parent.appendChild(
      createUiElement(doc, 'div', 'impact-at', `Tecnologias assistivas: ${techNames}`),
    );
  }

  if (howItAffects) {
    const box = createUiElement(doc, 'div', 'impact-how');
    box.appendChild(createUiElement(doc, 'strong', '', 'Como isso afeta: '));
    box.appendChild(doc.createTextNode(howItAffects));
    parent.appendChild(box);
  }
}

function appendFixPreview(doc: Document, parent: HTMLElement, issue: AuditIssue): void {
  if (!issue.fixExample) {
    return;
  }
  const preview = createUiElement(doc, 'div', 'fix-preview');

  const beforeRow = createUiElement(doc, 'div', 'fix-row fix-before');
  beforeRow.appendChild(createUiElement(doc, 'strong', '', 'Antes: '));
  beforeRow.appendChild(createUiElement(doc, 'code', '', issue.fixExample.before));

  const afterRow = createUiElement(doc, 'div', 'fix-row fix-after');
  afterRow.appendChild(createUiElement(doc, 'strong', '', 'Depois: '));
  afterRow.appendChild(createUiElement(doc, 'code', '', issue.fixExample.after));

  preview.appendChild(beforeRow);
  preview.appendChild(afterRow);
  parent.appendChild(preview);
}

/**
 * Renderiza um botão de pré-visualização de cor sugerida na página quando houver alvo e cor `#HEX`.
 */
export function createColorPreviewButton(
  doc: Document,
  element: Element,
  ruleId: string,
  suggestedHex: string,
  focusKey: string,
  callbacks: Pick<IssueCardActionCallbacks, 'onToggleColorPreview' | 'isColorPreviewActive'>,
): HTMLButtonElement | null {
  if (!callbacks.onToggleColorPreview) {
    return null;
  }
  const isActive = Boolean(callbacks.isColorPreviewActive?.(element, ruleId));
  const btn = createUiElement(
    doc,
    'button',
    `copy-btn ${isActive ? 'active-preview-btn' : ''}`,
    isActive ? 'Restaurar cor' : 'Testar cor',
  );
  btn.type = 'button';
  btn.setAttribute('aria-pressed', String(isActive));
  btn.setAttribute('data-focus-key', focusKey);
  applyControlHint(btn, isActive ? 'card-restore-color' : 'card-test-color');
  btn.addEventListener('click', () =>
    callbacks.onToggleColorPreview?.(element, ruleId, suggestedHex),
  );
  return btn;
}

/**
 * Renderiza a lista detalhada de problemas com prévia Antes/Depois, teste de cor e silenciamento de regra.
 */
export function renderDetailedIssuesList(
  doc: Document,
  container: HTMLElement,
  filtered: AuditIssue[],
  callbacks: IssueCardActionCallbacks,
  issueMetaById?: Record<string, IssuePriorityMeta>,
): void {
  for (const issue of filtered) {
    const card = createUiElement(doc, 'article', `item-card severity-${issue.severity}`);
    const priorityMeta = issueMetaById?.[issue.id];

    const focusBtn = createUiElement(doc, 'button', 'card-focus-btn');
    focusBtn.type = 'button';
    focusBtn.addEventListener('click', () => callbacks.onFocusTarget(issue.elementRef, issue.box));

    const meta = createUiElement(doc, 'div', 'card-meta');
    const leftMeta = createUiElement(doc, 'div', 'card-meta-badges');
    leftMeta.appendChild(
      createUiElement(
        doc,
        'span',
        `pill pill-${issue.severity}`,
        issue.severity === 'error' ? 'ERRO' : 'AVISO',
      ),
    );
    if (priorityMeta) {
      leftMeta.appendChild(
        createUiElement(doc, 'span', `pill pill-tier-${priorityMeta.tier}`, priorityMeta.tierLabel),
      );
      leftMeta.appendChild(
        createUiElement(doc, 'span', 'pill pill-effort', priorityMeta.effortLabel),
      );
      if (priorityMeta.isTemplateWide) {
        leftMeta.appendChild(
          createUiElement(
            doc,
            'span',
            'pill pill-region-template',
            `🧩 ${priorityMeta.regionLabel}`,
          ),
        );
      }
    }
    const confidence = issue.confidence ?? resolveRuleConfidence(issue.ruleId);
    if (confidence === 'needs-review') {
      leftMeta.appendChild(createUiElement(doc, 'span', 'pill pill-count', 'Revisar'));
    }
    meta.appendChild(leftMeta);

    const rightMeta = createUiElement(doc, 'div', 'card-meta-badges');
    rightMeta.appendChild(
      createUiElement(doc, 'span', '', `${issue.wcagCriterion} (${issue.wcagLevel})`),
    );
    if (issue.emagRecommendation) {
      rightMeta.appendChild(
        createUiElement(
          doc,
          'span',
          'pill emag-pill',
          issue.emagRecommendation.split(' ').slice(0, 2).join(' '),
        ),
      );
    }
    meta.appendChild(rightMeta);

    focusBtn.appendChild(meta);
    focusBtn.appendChild(createUiElement(doc, 'div', 'card-title', issue.title));
    focusBtn.appendChild(createUiElement(doc, 'div', 'card-desc', issue.description));
    card.appendChild(focusBtn);

    appendUserImpactSection(
      doc,
      card,
      issue.ruleId,
      issue.wcagCriterion,
      issue.category,
      issue.affectedDisabilities,
      issue.assistiveTechnologies,
      issue.userImpactSummary,
    );

    if (issue.snippet) {
      card.appendChild(createUiElement(doc, 'code', 'card-snippet', issue.snippet));
    }

    card.appendChild(createUiElement(doc, 'div', 'card-desc', `Ação: ${issue.recommendation}`));

    if (issue.suggestedColorHex) {
      appendColorSuggestion(doc, card, 'Cor sugerida:', issue.suggestedColorHex);
    }
    appendFixPreview(doc, card, issue);

    const footer = createUiElement(doc, 'div', 'card-footer');
    footer.appendChild(createUiElement(doc, 'code', 'card-code', issue.selector));

    const actions = createUiElement(doc, 'div', 'card-footer-actions');
    if (issue.suggestedColorHex && issue.elementRef) {
      const previewBtn = createColorPreviewButton(
        doc,
        issue.elementRef,
        issue.ruleId,
        issue.suggestedColorHex,
        `preview-issue-${issue.id}`,
        callbacks,
      );
      if (previewBtn) {
        actions.appendChild(previewBtn);
      }
    }

    const muteBtn = createUiElement(doc, 'button', 'copy-btn', 'Silenciar regra');
    muteBtn.type = 'button';
    muteBtn.setAttribute('aria-label', `Silenciar regra ${issue.ruleId}`);
    applyControlHint(muteBtn, 'card-mute-rule');
    muteBtn.addEventListener('click', () => callbacks.onMuteRule(issue.ruleId));
    actions.appendChild(muteBtn);

    const copyTicketBtn = createUiElement(doc, 'button', 'copy-btn', 'Copiar tarefa');
    copyTicketBtn.type = 'button';
    copyTicketBtn.setAttribute('data-focus-key', 'card-copy-ticket');
    applyControlHint(copyTicketBtn, 'card-copy-ticket');
    copyTicketBtn.addEventListener('click', () =>
      copyTextWithFeedback(
        doc,
        copyTicketBtn,
        formatIssueAsMarkdownTicket(issue, priorityMeta),
        'Copiar tarefa',
        'Tarefa em Markdown copiada para a área de transferência.',
        callbacks.onAnnounce,
      ),
    );
    actions.appendChild(copyTicketBtn);

    const copyBtn = createUiElement(doc, 'button', 'copy-btn', 'Copiar seletor');
    copyBtn.type = 'button';
    applyControlHint(copyBtn, 'card-copy-selector');
    copyBtn.addEventListener('click', () =>
      copyTextWithFeedback(
        doc,
        copyBtn,
        issue.selector,
        'Copiar seletor',
        'Seletor copiado para a área de transferência.',
        callbacks.onAnnounce,
      ),
    );
    actions.appendChild(copyBtn);

    if (isSafeHttpsUrl(issue.wcagUrl)) {
      actions.appendChild(createWcagAnchor(doc, issue.wcagUrl));
    }

    footer.appendChild(actions);
    card.appendChild(footer);
    container.appendChild(card);
  }
}

/**
 * Renderiza a lista de problemas agrupada por `ruleId`, com chips clicáveis de localização e silenciamento.
 */
export function renderGroupedIssuesList(
  doc: Document,
  container: HTMLElement,
  filtered: AuditIssue[],
  callbacks: IssueCardActionCallbacks,
): void {
  const buckets = groupIssuesByRule(filtered);
  for (const bucket of buckets) {
    const card = createUiElement(doc, 'article', `item-card severity-${bucket.severity}`);

    const meta = createUiElement(doc, 'div', 'card-meta');
    const leftGroup = createUiElement(doc, 'div', 'card-meta-badges');
    leftGroup.appendChild(
      createUiElement(
        doc,
        'span',
        `pill pill-${bucket.severity}`,
        bucket.severity === 'error' ? 'ERRO' : 'AVISO',
      ),
    );
    leftGroup.appendChild(
      createUiElement(doc, 'span', 'pill pill-count', `${bucket.issues.length}×`),
    );
    meta.appendChild(leftGroup);

    const rightGroup = createUiElement(doc, 'div', 'card-meta-badges');
    rightGroup.appendChild(
      createUiElement(doc, 'span', '', `${bucket.wcagCriterion} (${bucket.wcagLevel})`),
    );
    if (bucket.emagRecommendation) {
      rightGroup.appendChild(
        createUiElement(
          doc,
          'span',
          'pill emag-pill',
          bucket.emagRecommendation.split(' ').slice(0, 2).join(' '),
        ),
      );
    }

    const muteBtn = createUiElement(doc, 'button', 'copy-btn', 'Silenciar regra');
    muteBtn.type = 'button';
    muteBtn.setAttribute('aria-label', `Silenciar regra ${bucket.ruleId}`);
    applyControlHint(muteBtn, 'card-mute-rule');
    muteBtn.addEventListener('click', () => callbacks.onMuteRule(bucket.ruleId));
    rightGroup.appendChild(muteBtn);

    if (isSafeHttpsUrl(bucket.wcagUrl)) {
      rightGroup.appendChild(createWcagAnchor(doc, bucket.wcagUrl));
    }
    meta.appendChild(rightGroup);

    card.appendChild(meta);
    card.appendChild(createUiElement(doc, 'div', 'card-title', bucket.title));
    appendUserImpactSection(
      doc,
      card,
      bucket.ruleId,
      bucket.wcagCriterion,
      bucket.category,
      bucket.affectedDisabilities,
      bucket.assistiveTechnologies,
      bucket.userImpactSummary,
    );
    card.appendChild(createUiElement(doc, 'div', 'card-desc', `Ação: ${bucket.recommendation}`));

    const sampleIssue = bucket.issues[0];
    if (sampleIssue) {
      appendFixPreview(doc, card, sampleIssue);
    }

    const chips = createUiElement(doc, 'div', 'selector-chips');
    for (const item of bucket.issues) {
      const chip = createUiElement(doc, 'button', 'selector-chip', item.selector);
      chip.type = 'button';
      applyControlHint(chip, 'card-focus-element');
      chip.addEventListener('click', () => callbacks.onFocusTarget(item.elementRef, item.box));
      chips.appendChild(chip);
    }

    card.appendChild(chips);
    container.appendChild(card);
  }
}

export type ReportExportFormat =
  'html' | 'csv' | 'json' | 'sarif' | 'vpat' | 'earl' | 'evidence-zip';

const EXPORT_MIME_TYPES: Record<Exclude<ReportExportFormat, 'evidence-zip'>, string> = {
  html: 'text/html;charset=utf-8',
  csv: 'text/csv;charset=utf-8',
  json: 'application/json;charset=utf-8',
  sarif: 'application/sarif+json;charset=utf-8',
  vpat: 'text/markdown;charset=utf-8',
  earl: 'application/ld+json;charset=utf-8',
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
  const ext = format === 'vpat' ? 'vpat.md' : format === 'earl' ? 'earl.jsonld' : format;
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
              : serializeReportToJson(report);
  triggerReportDownload(filename, content, EXPORT_MIME_TYPES[format], doc);
}

export interface PanelHeaderElements {
  headerEl: HTMLElement;
  dockBtn: HTMLButtonElement;
  minimizeBtn: HTMLButtonElement;
}

/**
 * Constrói o cabeçalho do painel com título v1.10 e botões de posição, minimizar e fechar.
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
    createUiElement(doc, 'h2', 'panel-title', 'Validador WCAG 2.2 + eMAG + Perfis v8.0'),
  );
  titleGroup.appendChild(
    createUiElement(
      doc,
      'span',
      'panel-subtitle',
      'EN 301 549 4.2 · A/AA/AAA · eMAG · RGAA · Simuladores · Manual',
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
        `${summary.accessibilityScore.score}/100 (${summary.accessibilityScore.grade})`,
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
  onAnnounce: (msg: string) => void;
}

/**
 * Insere os banners de escopo ativo, elemento inspecionado, teste dinâmico de foco e comparação JSON no topo do painel.
 */
export function appendPanelTopBanners(
  doc: Document,
  bodyEl: HTMLElement,
  ctx: TopBannersContext,
): void {
  if (ctx.report.scopedSelector) {
    bodyEl.appendChild(buildScopeBanner(doc, ctx.report.scopedSelector, ctx.onClearScope));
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
        onAnnounce: ctx.onAnnounce,
      }),
    );
  }
  if (ctx.comparisonError || ctx.comparisonResult) {
    bodyEl.appendChild(
      buildComparisonBanner(doc, ctx.comparisonResult, ctx.comparisonError, ctx.onClearComparison),
    );
  }
}
