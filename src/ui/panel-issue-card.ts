import { formatIssueAsMarkdownTicket } from '../analyzers/action-plan-builder';
import {
  formatComponentGroupAsAiFixPrompt,
  formatIssueAsAiFixPrompt,
  formatIssueEvidenceCardMarkdown,
} from '../exporters/quick-share-exporter';
import {
  DISABILITY_GROUP_METADATA,
  formatAssistiveTechLabel,
  formatDisabilityImpactBadgeText,
} from '../analyzers/disability-impact-metadata';
import { resolveRuleUserImpact } from '../analyzers/disability-impact-registry';
import { findMatchingLocalSuppression } from '../analyzers/local-suppressions';
import { findManualItemsForIssue } from '../analyzers/manual-checklist';
import { resolveRuleConfidence } from '../analyzers/rule-confidence';
import { buildIssueReproductionSteps } from '../analyzers/reproduction-steps-builder';
import { groupIssuesByRule } from '../exporters/report-comparison';
import { groupIssuesByComponent } from './panel-filter-engine';
import { isSafeHttpsUrl } from '../exporters/report-html-template';
import {
  AssistiveTechnologyId,
  AuditCategory,
  AuditIssue,
  BoundingBox,
  DisabilityGroupImpactEntry,
  IssuePriorityMeta,
  LocalSuppressionEntry,
  ManualCheckItem,
} from '../types/audit';
import { hasAutoFixCandidate } from './live-fix-draft-builder';
import type { ApplyHtmlEditHandler } from './live-html-preview';
import type { LiveRuleVerificationResult } from './live-rule-verifier';
import {
  appendCardEvidenceControls,
  appendCardLiveHtmlEditorControls,
} from './panel-card-interactive-tools';
import {
  appendPanelTopBanners,
  buildPanelHeader,
  buildPanelStatusStrip,
  exportPanelReportArtifact,
  type PanelHeaderElements,
  type ReportExportFormat,
  type TopBannersContext,
} from './panel-chrome';
import { copyTextWithFeedback, createUiElement } from './panel-filter-bar';
import { applyControlHint, applyRawHint } from './panel-hints';
import type { PanelUiMode } from './panel-layout-preferences';

export {
  appendPanelTopBanners,
  buildPanelHeader,
  buildPanelStatusStrip,
  exportPanelReportArtifact,
  type PanelHeaderElements,
  type ReportExportFormat,
  type TopBannersContext,
};

export interface SuppressIssueFormInput {
  ruleId: string;
  selector: string;
  reason: string;
  owner?: string;
  expiresAt?: string;
}

export interface IssueCardActionCallbacks {
  onFocusTarget: (element: Element | undefined, box?: BoundingBox) => void;
  onHoverTarget?: (element: Element | undefined, box?: BoundingBox) => void;
  onApplyBatchFixes?: (issues: AuditIssue[]) => void;
  onRestoreBatchFixes?: (issues: AuditIssue[]) => void;
  onToggleIssueHighlight?: (issueId: string, element?: Element, box?: BoundingBox) => void;
  isIssueUnmarked?: (issueId: string) => boolean;
  uiMode?: PanelUiMode;
  activeIssueId?: string | null;
  onMuteRule: (ruleId: string) => void;
  onSuppressIssue?: (input: SuppressIssueFormInput) => void;
  onRemoveSuppression?: (id: string) => void;
  isIssueReviewed?: (issue: AuditIssue) => boolean;
  onToggleReviewedIssue?: (issue: AuditIssue) => void;
  businessMode?: boolean;
  expandedCardKey?: string | null;
  onToggleExpandedCard?: (cardKey: string) => void;
  onOpenManualChecklistItem?: (manualItemId?: string) => void;
  newIssueIds?: ReadonlySet<string>;
  localSuppressions?: LocalSuppressionEntry[];
  manualChecklist?: ManualCheckItem[];
  onToggleColorPreview?: (element: Element, ruleId: string, suggestedHex: string) => void;
  isColorPreviewActive?: (element: Element | undefined, ruleId: string) => boolean;
  onSpeakElement?: (element: Element) => void;
  onPrepareWindowsNarrator?: (element: Element) => void;
  onApplyHtmlEdit?: ApplyHtmlEditHandler;
  onRestoreHtmlEdit?: (issueId: string) => void;
  isHtmlEditActive?: (issueId: string) => boolean;
  getHtmlEditDraft?: (issueId: string) => string | undefined;
  onSetHtmlEditDraft?: (issueId: string, draft: string) => void;
  getHtmlEditStatus?: (issueId: string) => { ok: boolean; message: string } | undefined;
  openHtmlEditorIssueId?: string | null;
  onToggleHtmlEditor?: (issueId: string) => void;
  openContrastTunerIssueId?: string | null;
  onToggleContrastTuner?: (issueId: string) => void;
  getLiveRuleVerification?: (issueId: string) => LiveRuleVerificationResult | undefined;
  onSetIssueScreenshot?: (issueId: string, dataUrl: string | null) => void;
  getIssueScreenshot?: (issueId: string) => string | undefined;
  pageUrl?: string;
  onAnnounce?: (message: string) => void;
}

function createWcagAnchor(doc: Document, url: string): HTMLAnchorElement {
  const link = createUiElement(doc, 'a', 'wcag-link', 'WCAG ↗');
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  applyControlHint(link, 'card-wcag-link');
  return link;
}

function defaultExpiryDateIso(daysAhead: number = 90): string {
  const target = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  return target.toISOString().slice(0, 10);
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

  const steps = buildIssueReproductionSteps(issue);
  if (steps.length > 0) {
    const reproBox = createUiElement(doc, 'div', 'repro-steps-box');
    reproBox.appendChild(createUiElement(doc, 'strong', '', 'Como reproduzir (30s):'));
    const ol = createUiElement(doc, 'ol', '');
    for (const step of steps) {
      ol.appendChild(createUiElement(doc, 'li', '', step));
    }
    reproBox.appendChild(ol);
    parent.appendChild(reproBox);
  }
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

function buildInlineSuppressionForm(
  doc: Document,
  issue: AuditIssue,
  onSubmit: (input: SuppressIssueFormInput) => void,
  onCancel: () => void,
): HTMLFormElement {
  const form = createUiElement(doc, 'form', 'suppression-inline-form');

  const reasonInput = createUiElement(doc, 'input', 'search-input');
  reasonInput.type = 'text';
  reasonInput.required = true;
  reasonInput.placeholder = 'Justificativa (ex.: componente decorativo ou falso positivo)';
  reasonInput.setAttribute('aria-label', `Motivo da supressão para ${issue.ruleId}`);

  const metaRow = createUiElement(doc, 'div', 'suppression-form-row');
  const ownerInput = createUiElement(doc, 'input', 'search-input');
  ownerInput.type = 'text';
  ownerInput.placeholder = 'Responsável (opcional)';
  ownerInput.setAttribute('aria-label', 'Responsável pela revisão');

  const expiryInput = createUiElement(doc, 'input', 'search-input');
  expiryInput.type = 'date';
  expiryInput.value = defaultExpiryDateIso(90);
  expiryInput.setAttribute('aria-label', 'Validade da supressão');
  metaRow.append(ownerInput, expiryInput);

  const btnRow = createUiElement(doc, 'div', 'card-footer-actions');
  const confirmBtn = createUiElement(doc, 'button', 'action-btn', 'Confirmar supressão');
  confirmBtn.type = 'submit';
  applyRawHint(
    confirmBtn,
    'Salva a marcação de falso positivo localmente para esta rota.',
    'Confirmar supressão',
  );
  const cancelBtn = createUiElement(doc, 'button', 'copy-btn', 'Cancelar');
  cancelBtn.type = 'button';
  applyRawHint(cancelBtn, 'Fecha este formulário sem suprimir o item.', 'Cancelar');
  cancelBtn.addEventListener('click', onCancel);
  btnRow.append(confirmBtn, cancelBtn);

  form.append(reasonInput, metaRow, btnRow);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const reason = reasonInput.value.trim();
    if (!reason) {
      reasonInput.focus();
      return;
    }
    const owner = ownerInput.value.trim();
    const expiresAt = expiryInput.value.trim();
    onSubmit({
      ruleId: issue.ruleId,
      selector: issue.selector,
      reason,
      ...(owner ? { owner } : {}),
      ...(expiresAt ? { expiresAt } : {}),
    });
  });

  return form;
}

/**
 * Renderiza a lista detalhada de problemas com selo NOVO, supressão inline,
 * atalho para Checklist Manual, prévia Antes/Depois e teste de cor.
 */
export function renderDetailedIssuesList(
  doc: Document,
  container: HTMLElement,
  filtered: AuditIssue[],
  callbacks: IssueCardActionCallbacks,
  issueMetaById?: Record<string, IssuePriorityMeta>,
): void {
  const localSuppressions = callbacks.localSuppressions ?? [];
  const checklist = callbacks.manualChecklist ?? [];

  const toggleStandaloneAccordion = (
    targetCard: HTMLElement,
    triggerBtn: HTMLButtonElement,
  ): void => {
    const currentlyCollapsed = targetCard.classList.contains('card-collapsed');
    for (const sibling of Array.from(container.querySelectorAll('.item-card'))) {
      sibling.classList.add('card-collapsed');
      const sibBody = sibling.querySelector('.card-collapsible-body') as HTMLElement | null;
      if (sibBody) sibBody.hidden = true;
      const sibBtn = sibling.querySelector('.card-focus-btn') as HTMLButtonElement | null;
      if (sibBtn) sibBtn.setAttribute('aria-expanded', 'false');
      const sibChev = sibling.querySelector('.card-chevron');
      if (sibChev) sibChev.textContent = '▸';
    }
    if (currentlyCollapsed) {
      targetCard.classList.remove('card-collapsed');
      const body = targetCard.querySelector('.card-collapsible-body') as HTMLElement | null;
      if (body) body.hidden = false;
      triggerBtn.setAttribute('aria-expanded', 'true');
      const chev = targetCard.querySelector('.card-chevron');
      if (chev) chev.textContent = '▾';
    }
  };

  for (const issue of filtered) {
    const isActiveStep = Boolean(callbacks.activeIssueId && callbacks.activeIssueId === issue.id);
    const isBiz = Boolean(callbacks.businessMode);
    const isExpanded =
      callbacks.expandedCardKey === issue.id ||
      callbacks.openHtmlEditorIssueId === issue.id ||
      callbacks.openContrastTunerIssueId === issue.id;
    const card = createUiElement(
      doc,
      'article',
      `item-card severity-${issue.severity}${isActiveStep ? ' item-card-active' : ''}${isBiz ? ' business-mode-card' : ''}${isExpanded ? '' : ' card-collapsed'}`,
    );
    card.setAttribute('data-issue-id', issue.id);
    if (callbacks.onHoverTarget) {
      card.addEventListener('mouseenter', () =>
        callbacks.onHoverTarget?.(issue.elementRef, issue.box),
      );
      card.addEventListener('mouseleave', () => callbacks.onHoverTarget?.(undefined));
      card.addEventListener('focusin', () =>
        callbacks.onHoverTarget?.(issue.elementRef, issue.box),
      );
      card.addEventListener('focusout', (event) => {
        const nextTarget = (event as FocusEvent).relatedTarget as Node | null;
        if (nextTarget && card.contains(nextTarget)) {
          return;
        }
        callbacks.onHoverTarget?.(undefined);
      });
    }
    const priorityMeta = issueMetaById?.[issue.id];
    const matchedSuppression =
      localSuppressions.length > 0
        ? findMatchingLocalSuppression(issue, localSuppressions)
        : undefined;
    const isNew = Boolean(callbacks.newIssueIds?.has(issue.id));

    const focusBtn = createUiElement(doc, 'button', 'card-focus-btn');
    focusBtn.type = 'button';
    applyControlHint(focusBtn, 'card-toggle-accordion');
    focusBtn.setAttribute('aria-expanded', String(isExpanded));
    focusBtn.addEventListener('click', () => {
      callbacks.onFocusTarget(issue.elementRef, issue.box);
      if (callbacks.onToggleExpandedCard) {
        callbacks.onToggleExpandedCard(issue.id);
      } else {
        toggleStandaloneAccordion(card, focusBtn);
      }
    });

    const collapsibleBody = createUiElement(doc, 'div', 'card-collapsible-body');
    collapsibleBody.hidden = !isExpanded;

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
    if (isNew) {
      leftMeta.appendChild(createUiElement(doc, 'span', 'pill pill-new', '🆕 NOVO'));
    }
    if (matchedSuppression) {
      leftMeta.appendChild(createUiElement(doc, 'span', 'pill pill-suppressed', 'SUPRIMIDO'));
    }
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

    const titleRow = createUiElement(doc, 'div', 'card-title-row');
    titleRow.appendChild(createUiElement(doc, 'div', 'card-title', issue.title));
    const titleBadges = createUiElement(doc, 'span', 'card-title-badges');
    const sevDot = createUiElement(
      doc,
      'span',
      'card-mini-badge',
      issue.severity === 'error' ? '🔴' : '🟡',
    );
    sevDot.setAttribute('aria-hidden', 'true');
    titleBadges.appendChild(sevDot);
    if (hasAutoFixCandidate(issue)) {
      const fixBadge = createUiElement(doc, 'span', 'card-mini-badge', '⚡');
      fixBadge.title = 'Correção automática 1-clique disponível';
      fixBadge.setAttribute('aria-label', 'Correção rápida disponível');
      titleBadges.appendChild(fixBadge);
    }
    if (callbacks.isIssueReviewed?.(issue)) {
      const revBadge = createUiElement(doc, 'span', 'card-mini-badge', '✓');
      revBadge.title = 'Marcado como revisado';
      revBadge.setAttribute('aria-label', 'Revisado');
      titleBadges.appendChild(revBadge);
    }
    titleRow.appendChild(titleBadges);
    titleRow.appendChild(createUiElement(doc, 'span', 'card-chevron', isExpanded ? '▾' : '▸'));
    focusBtn.appendChild(titleRow);
    card.appendChild(focusBtn);
    collapsibleBody.appendChild(meta);
    card.appendChild(collapsibleBody);
    const cardBodyTarget = collapsibleBody;

    if (isBiz) {
      const impactText =
        issue.userImpactSummary ||
        resolveRuleUserImpact(issue.ruleId, issue.wcagCriterion, issue.category).howItAffects;
      const legalParts = [
        `${issue.wcagCriterion} (Nível ${issue.wcagLevel})`,
        ...(issue.emagRecommendation ? [`eMAG ${issue.emagRecommendation}`] : []),
        ...(issue.en301549Clause ? [`EN 301 549 ${issue.en301549Clause}`] : []),
        ...(issue.category === 'security' ? ['OWASP / LGPD'] : []),
      ];
      const bizBox = createUiElement(doc, 'div', 'business-impact-box');
      const impactLine = createUiElement(doc, 'div', '');
      impactLine.appendChild(createUiElement(doc, 'strong', '', 'Impacto para o cidadão: '));
      impactLine.appendChild(doc.createTextNode(impactText));
      const legalLine = createUiElement(doc, 'div', '');
      legalLine.appendChild(createUiElement(doc, 'strong', '', 'Enquadramento legal: '));
      legalLine.appendChild(doc.createTextNode(legalParts.join(' · ')));
      bizBox.append(impactLine, legalLine);
      cardBodyTarget.appendChild(bizBox);
    }

    if (matchedSuppression) {
      cardBodyTarget.appendChild(
        createUiElement(
          doc,
          'div',
          'card-desc',
          `Motivo da supressão: ${matchedSuppression.reason}${matchedSuppression.owner ? ` (${matchedSuppression.owner})` : ''}`,
        ),
      );
    }

    cardBodyTarget.appendChild(
      createUiElement(doc, 'div', 'card-desc', `Ação: ${issue.recommendation}`),
    );

    if (issue.suggestedColorHex) {
      appendColorSuggestion(doc, cardBodyTarget, 'Cor sugerida:', issue.suggestedColorHex);
    }

    const detailsDisclosure = createUiElement(doc, 'details', 'card-details-disclosure');
    detailsDisclosure.open = callbacks.uiMode === 'advanced';
    detailsDisclosure.appendChild(
      createUiElement(doc, 'summary', 'card-details-summary', 'Detalhes, impacto e exemplo'),
    );
    const detailsBody = createUiElement(doc, 'div', 'card-details-body');
    detailsBody.appendChild(createUiElement(doc, 'div', 'card-desc', issue.description));
    appendUserImpactSection(
      doc,
      detailsBody,
      issue.ruleId,
      issue.wcagCriterion,
      issue.category,
      issue.affectedDisabilities,
      issue.assistiveTechnologies,
      issue.userImpactSummary,
    );
    if (issue.snippet) {
      detailsBody.appendChild(createUiElement(doc, 'code', 'card-snippet', issue.snippet));
    }
    appendFixPreview(doc, detailsBody, issue);
    detailsDisclosure.appendChild(detailsBody);
    cardBodyTarget.appendChild(detailsDisclosure);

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

    if (issue.elementRef && callbacks.onSpeakElement) {
      const speakBtn = createUiElement(doc, 'button', 'copy-btn', '🔊 Ouvir');
      speakBtn.type = 'button';
      speakBtn.setAttribute('data-focus-key', `speak-${issue.id}`);
      applyControlHint(speakBtn, 'card-speak-element');
      speakBtn.addEventListener('click', () => callbacks.onSpeakElement?.(issue.elementRef!));
      actions.appendChild(speakBtn);
    }

    if (callbacks.onToggleReviewedIssue) {
      const isReviewed = Boolean(callbacks.isIssueReviewed?.(issue));
      const revBtn = createUiElement(
        doc,
        'button',
        `copy-btn ${isReviewed ? 'active-preview-btn' : ''}`,
        isReviewed ? '✓ Revisado' : '○ Revisado',
      );
      revBtn.type = 'button';
      revBtn.setAttribute('aria-pressed', String(isReviewed));
      revBtn.setAttribute('data-focus-key', `card-reviewed-${issue.id}`);
      applyControlHint(revBtn, 'card-toggle-reviewed');
      revBtn.addEventListener('click', () => callbacks.onToggleReviewedIssue?.(issue));
      actions.appendChild(revBtn);
    }

    appendCardLiveHtmlEditorControls(doc, card, actions, issue, callbacks);

    const moreDetails = createUiElement(doc, 'details', 'card-more-menu');
    moreDetails.open = callbacks.uiMode === 'advanced';
    const moreSummary = createUiElement(doc, 'summary', 'copy-btn card-more-summary', '⋯ Mais');
    moreSummary.setAttribute('data-focus-key', `card-more-${issue.id}`);
    applyControlHint(moreSummary, 'card-more-menu');
    const secondaryActions = createUiElement(doc, 'div', 'card-more-actions');

    if (issue.elementRef && callbacks.onPrepareWindowsNarrator) {
      const winBtn = createUiElement(doc, 'button', 'copy-btn', '🎯 Narrador Win');
      winBtn.type = 'button';
      winBtn.setAttribute('data-focus-key', `win-narrator-${issue.id}`);
      applyControlHint(winBtn, 'card-win-narrator');
      winBtn.addEventListener('click', () =>
        callbacks.onPrepareWindowsNarrator?.(issue.elementRef!),
      );
      secondaryActions.appendChild(winBtn);
    }

    appendCardEvidenceControls(
      doc,
      card,
      secondaryActions,
      issue,
      callbacks.pageUrl ?? '',
      callbacks,
    );

    let activeForm: HTMLFormElement | null = null;
    if (matchedSuppression && callbacks.onRemoveSuppression) {
      const unSuppressBtn = createUiElement(doc, 'button', 'copy-btn', 'Remover supressão');
      unSuppressBtn.type = 'button';
      applyRawHint(
        unSuppressBtn,
        'Remove a marcação de falso positivo para que o problema volte a contar na lista.',
        'Remover supressão',
      );
      unSuppressBtn.addEventListener('click', () =>
        callbacks.onRemoveSuppression?.(matchedSuppression.id),
      );
      secondaryActions.appendChild(unSuppressBtn);
    } else if (callbacks.onSuppressIssue) {
      const suppressBtn = createUiElement(doc, 'button', 'copy-btn', 'Falso positivo');
      suppressBtn.type = 'button';
      suppressBtn.setAttribute('data-focus-key', `suppress-${issue.id}`);
      applyControlHint(suppressBtn, 'card-suppress-issue');
      suppressBtn.addEventListener('click', () => {
        if (activeForm) {
          activeForm.remove();
          activeForm = null;
          return;
        }
        activeForm = buildInlineSuppressionForm(
          doc,
          issue,
          (input) => {
            callbacks.onSuppressIssue?.(input);
          },
          () => {
            activeForm?.remove();
            activeForm = null;
            suppressBtn.focus();
          },
        );
        card.appendChild(activeForm);
        const firstInput = activeForm.querySelector('input');
        firstInput?.focus();
      });
      secondaryActions.appendChild(suppressBtn);
    }

    const matchingManual = findManualItemsForIssue(issue, checklist);
    if (
      callbacks.onOpenManualChecklistItem &&
      (confidence === 'needs-review' || matchingManual.length > 0)
    ) {
      const manualBtn = createUiElement(doc, 'button', 'copy-btn', 'Checklist manual');
      manualBtn.type = 'button';
      manualBtn.setAttribute('data-focus-key', `goto-manual-${issue.id}`);
      applyControlHint(manualBtn, 'card-goto-manual');
      manualBtn.addEventListener('click', () =>
        callbacks.onOpenManualChecklistItem?.(matchingManual[0]?.id),
      );
      secondaryActions.appendChild(manualBtn);
    }

    const muteBtn = createUiElement(doc, 'button', 'copy-btn', 'Silenciar regra');
    muteBtn.type = 'button';
    muteBtn.setAttribute('aria-label', `Silenciar regra ${issue.ruleId}`);
    applyControlHint(muteBtn, 'card-mute-rule');
    muteBtn.addEventListener('click', () => callbacks.onMuteRule(issue.ruleId));
    secondaryActions.appendChild(muteBtn);

    const copyTicketBtn = createUiElement(doc, 'button', 'copy-btn', 'Copiar tarefa');
    copyTicketBtn.type = 'button';
    copyTicketBtn.setAttribute('data-focus-key', `card-copy-ticket-${issue.id}`);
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
    secondaryActions.appendChild(copyTicketBtn);

    const aiPromptBtn = createUiElement(doc, 'button', 'copy-btn', '🤖 Prompt IA');
    aiPromptBtn.type = 'button';
    aiPromptBtn.setAttribute('data-focus-key', `card-copy-ai-prompt-${issue.id}`);
    applyControlHint(aiPromptBtn, 'card-copy-ai-prompt');
    aiPromptBtn.addEventListener('click', () =>
      copyTextWithFeedback(
        doc,
        aiPromptBtn,
        formatIssueAsAiFixPrompt(issue),
        '🤖 Prompt IA',
        'Prompt pronto para IA copiado para a área de transferência.',
        callbacks.onAnnounce,
      ),
    );
    secondaryActions.appendChild(aiPromptBtn);

    const evidenceBtn = createUiElement(doc, 'button', 'copy-btn', '📋 Evidência');
    evidenceBtn.type = 'button';
    evidenceBtn.setAttribute('data-focus-key', `card-copy-evidence-${issue.id}`);
    applyControlHint(evidenceBtn, 'card-copy-evidence');
    evidenceBtn.addEventListener('click', () =>
      copyTextWithFeedback(
        doc,
        evidenceBtn,
        formatIssueEvidenceCardMarkdown(issue, callbacks.pageUrl),
        '📋 Evidência',
        'Cartão de evidência Markdown copiado.',
        callbacks.onAnnounce,
      ),
    );
    secondaryActions.appendChild(evidenceBtn);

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
    secondaryActions.appendChild(copyBtn);

    if (isSafeHttpsUrl(issue.wcagUrl)) {
      secondaryActions.appendChild(createWcagAnchor(doc, issue.wcagUrl));
    }

    moreDetails.append(moreSummary, secondaryActions);
    actions.appendChild(moreDetails);
    footer.appendChild(actions);
    collapsibleBody.appendChild(footer);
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
    const isBiz = Boolean(callbacks.businessMode);
    const cardKey = `group:${bucket.ruleId}`;
    const isExpanded = callbacks.expandedCardKey === cardKey;
    const card = createUiElement(
      doc,
      'article',
      `item-card severity-${bucket.severity}${isBiz ? ' business-mode-card' : ''}${isExpanded ? '' : ' card-collapsed'}`,
    );
    const collapsibleBody = createUiElement(doc, 'div', 'card-collapsible-body');
    collapsibleBody.hidden = !isExpanded;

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

    const fixableInBucket = bucket.issues.filter(
      (item) => hasAutoFixCandidate(item) && !callbacks.isHtmlEditActive?.(item.id),
    );
    if (fixableInBucket.length > 0 && callbacks.onApplyBatchFixes) {
      const batchBtn = createUiElement(
        doc,
        'button',
        'copy-btn',
        `⚡ Corrigir todas (${fixableInBucket.length}×)`,
      );
      batchBtn.type = 'button';
      batchBtn.setAttribute('data-focus-key', `group-fix-${bucket.ruleId}`);
      applyControlHint(batchBtn, 'group-fix-rule');
      batchBtn.addEventListener('click', () => callbacks.onApplyBatchFixes?.(fixableInBucket));
      rightGroup.appendChild(batchBtn);
    }

    const activeInBucket = bucket.issues.filter((item) => callbacks.isHtmlEditActive?.(item.id));
    if (activeInBucket.length > 0 && callbacks.onRestoreBatchFixes) {
      const undoBatchBtn = createUiElement(
        doc,
        'button',
        'copy-btn active-preview-btn',
        `↩ Desfazer (${activeInBucket.length}×)`,
      );
      undoBatchBtn.type = 'button';
      undoBatchBtn.setAttribute('data-focus-key', `group-undo-${bucket.ruleId}`);
      undoBatchBtn.addEventListener('click', () => callbacks.onRestoreBatchFixes?.(activeInBucket));
      rightGroup.appendChild(undoBatchBtn);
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

    const sampleIssue = bucket.issues[0];
    if (sampleIssue && callbacks.onHoverTarget) {
      card.addEventListener('mouseenter', () =>
        callbacks.onHoverTarget?.(sampleIssue.elementRef, sampleIssue.box),
      );
      card.addEventListener('mouseleave', () => callbacks.onHoverTarget?.(undefined));
      card.addEventListener('focusin', () =>
        callbacks.onHoverTarget?.(sampleIssue.elementRef, sampleIssue.box),
      );
      card.addEventListener('focusout', (event) => {
        const nextTarget = (event as FocusEvent).relatedTarget as Node | null;
        if (nextTarget && card.contains(nextTarget)) {
          return;
        }
        callbacks.onHoverTarget?.(undefined);
      });
    }

    const titleBtn = createUiElement(doc, 'button', 'card-focus-btn');
    titleBtn.type = 'button';
    titleBtn.setAttribute('aria-expanded', String(isExpanded));
    titleBtn.setAttribute('aria-label', `Abrir ou fechar: ${bucket.title}`);
    titleBtn.addEventListener('click', () => {
      if (sampleIssue) {
        callbacks.onFocusTarget(sampleIssue.elementRef, sampleIssue.box);
      }
      if (callbacks.onToggleExpandedCard) {
        callbacks.onToggleExpandedCard(cardKey);
      } else {
        const openNow = card.classList.contains('card-collapsed');
        for (const sib of Array.from(container.querySelectorAll('.item-card'))) {
          sib.classList.add('card-collapsed');
          const b = sib.querySelector('.card-collapsible-body') as HTMLElement | null;
          if (b) b.hidden = true;
          const btn = sib.querySelector('.card-focus-btn') as HTMLButtonElement | null;
          if (btn) btn.setAttribute('aria-expanded', 'false');
          const c = sib.querySelector('.card-chevron');
          if (c) c.textContent = '▸';
        }
        if (openNow) {
          card.classList.remove('card-collapsed');
          collapsibleBody.hidden = false;
          titleBtn.setAttribute('aria-expanded', 'true');
          const c = card.querySelector('.card-chevron');
          if (c) c.textContent = '▾';
        }
      }
    });
    const titleRow = createUiElement(doc, 'div', 'card-title-row');
    titleRow.appendChild(
      createUiElement(doc, 'div', 'card-title', `${bucket.title} (${bucket.issues.length}×)`),
    );
    titleRow.appendChild(createUiElement(doc, 'span', 'card-chevron', isExpanded ? '▾' : '▸'));
    titleBtn.appendChild(titleRow);
    card.appendChild(titleBtn);
    collapsibleBody.appendChild(meta);
    card.appendChild(collapsibleBody);
    appendUserImpactSection(
      doc,
      collapsibleBody,
      bucket.ruleId,
      bucket.wcagCriterion,
      bucket.category,
      bucket.affectedDisabilities,
      bucket.assistiveTechnologies,
      bucket.userImpactSummary,
    );
    collapsibleBody.appendChild(
      createUiElement(doc, 'div', 'card-desc', `Ação: ${bucket.recommendation}`),
    );

    if (sampleIssue) {
      appendFixPreview(doc, collapsibleBody, sampleIssue);
    }

    const chips = createUiElement(doc, 'div', 'selector-chips');
    for (const item of bucket.issues) {
      const chip = createUiElement(doc, 'button', 'selector-chip', item.selector);
      chip.type = 'button';
      applyControlHint(chip, 'card-focus-element');
      chip.addEventListener('click', () => callbacks.onFocusTarget(item.elementRef, item.box));
      if (callbacks.onHoverTarget) {
        chip.addEventListener('mouseenter', () =>
          callbacks.onHoverTarget?.(item.elementRef, item.box),
        );
        chip.addEventListener('mouseleave', () => callbacks.onHoverTarget?.(undefined));
      }
      chips.appendChild(chip);
    }

    collapsibleBody.appendChild(chips);
    container.appendChild(card);
  }
}

/**
 * Renderiza ocorrências agrupadas por padrão estrutural de componente (causa-raiz),
 * destacando quantas instâncias podem ser resolvidas em 1 ajuste no componente compartilhado.
 */
export function renderComponentGroupedIssuesList(
  doc: Document,
  container: HTMLElement,
  issues: AuditIssue[],
  callbacks: IssueCardActionCallbacks,
): void {
  const buckets = groupIssuesByComponent(issues);
  for (const bucket of buckets) {
    const hasError = bucket.issues.some((i) => i.severity === 'error');
    const isBiz = Boolean(callbacks.businessMode);
    const cardKey = `component:${bucket.pattern}`;
    const isExpanded = callbacks.expandedCardKey === cardKey;
    const card = createUiElement(
      doc,
      'article',
      `item-card component-group-card ${hasError ? 'severity-error' : 'severity-warning'}${isBiz ? ' business-mode-card' : ''}${isExpanded ? '' : ' card-collapsed'}`,
    );
    const collapsibleBody = createUiElement(doc, 'div', 'card-collapsible-body');
    collapsibleBody.hidden = !isExpanded;

    const meta = createUiElement(doc, 'div', 'card-meta');
    const leftGroup = createUiElement(doc, 'div', 'card-meta-left');
    leftGroup.appendChild(
      createUiElement(
        doc,
        'span',
        `pill ${hasError ? 'pill-error' : 'pill-warn'}`,
        `${bucket.count} ocorrência(s) · ${bucket.ruleIds.length} regra(s)`,
      ),
    );
    meta.appendChild(leftGroup);

    const rightGroup = createUiElement(doc, 'div', 'card-meta-right');
    const groupAiBtn = createUiElement(doc, 'button', 'copy-btn', '🤖 Prompt IA (grupo)');
    groupAiBtn.type = 'button';
    applyControlHint(groupAiBtn, 'card-group-ai-prompt');
    groupAiBtn.addEventListener('click', () =>
      copyTextWithFeedback(
        doc,
        groupAiBtn,
        formatComponentGroupAsAiFixPrompt(bucket.pattern, bucket.issues),
        '🤖 Prompt IA (grupo)',
        `Prompt consolidado do componente "${bucket.pattern}" copiado.`,
        callbacks.onAnnounce,
      ),
    );
    rightGroup.appendChild(groupAiBtn);

    const fixable = bucket.issues.filter(
      (item) => hasAutoFixCandidate(item) && !callbacks.isHtmlEditActive?.(item.id),
    );
    if (fixable.length > 0 && callbacks.onApplyBatchFixes) {
      const batchBtn = createUiElement(
        doc,
        'button',
        'copy-btn',
        `⚡ Corrigir todas (${fixable.length}×)`,
      );
      batchBtn.type = 'button';
      applyControlHint(batchBtn, 'group-fix-rule');
      batchBtn.addEventListener('click', () => callbacks.onApplyBatchFixes?.(fixable));
      rightGroup.appendChild(batchBtn);
    }
    meta.appendChild(rightGroup);

    const sampleIssue = bucket.issues[0];
    const titleBtn = createUiElement(doc, 'button', 'card-focus-btn');
    titleBtn.type = 'button';
    titleBtn.setAttribute('aria-expanded', String(isExpanded));
    titleBtn.setAttribute('aria-label', `Abrir ou fechar: ${bucket.pattern}`);
    titleBtn.addEventListener('click', () => {
      if (sampleIssue) {
        callbacks.onFocusTarget(sampleIssue.elementRef, sampleIssue.box);
      }
      if (callbacks.onToggleExpandedCard) {
        callbacks.onToggleExpandedCard(cardKey);
      } else {
        const openNow = card.classList.contains('card-collapsed');
        for (const sib of Array.from(container.querySelectorAll('.item-card'))) {
          sib.classList.add('card-collapsed');
          const b = sib.querySelector('.card-collapsible-body') as HTMLElement | null;
          if (b) b.hidden = true;
          const btn = sib.querySelector('.card-focus-btn') as HTMLButtonElement | null;
          if (btn) btn.setAttribute('aria-expanded', 'false');
          const c = sib.querySelector('.card-chevron');
          if (c) c.textContent = '▸';
        }
        if (openNow) {
          card.classList.remove('card-collapsed');
          collapsibleBody.hidden = false;
          titleBtn.setAttribute('aria-expanded', 'true');
          const c = card.querySelector('.card-chevron');
          if (c) c.textContent = '▾';
        }
      }
    });
    const titleRow = createUiElement(doc, 'div', 'card-title-row');
    titleRow.appendChild(createUiElement(doc, 'div', 'card-title', `🧩 ${bucket.pattern}`));
    titleRow.appendChild(createUiElement(doc, 'span', 'card-chevron', isExpanded ? '▾' : '▸'));
    titleBtn.appendChild(titleRow);
    card.appendChild(titleBtn);

    collapsibleBody.appendChild(meta);
    collapsibleBody.appendChild(
      createUiElement(
        doc,
        'div',
        'card-desc',
        bucket.count > 1
          ? `1 ajuste neste componente pode resolver ${bucket.count} ocorrências (${bucket.ruleIds.slice(0, 4).join(', ')}).`
          : `Regra: ${bucket.ruleIds.join(', ')}.`,
      ),
    );

    const chips = createUiElement(doc, 'div', 'selector-chips');
    for (const item of bucket.issues) {
      const chip = createUiElement(
        doc,
        'button',
        'selector-chip',
        `${item.ruleId} · ${item.selector}`,
      );
      chip.type = 'button';
      chip.addEventListener('click', () => callbacks.onFocusTarget(item.elementRef, item.box));
      chips.appendChild(chip);
    }
    collapsibleBody.appendChild(chips);
    card.appendChild(collapsibleBody);
    container.appendChild(card);
  }
}
