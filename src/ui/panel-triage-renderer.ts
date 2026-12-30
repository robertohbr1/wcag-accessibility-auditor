import {
  formatActionPlanAsMarkdown,
  formatIssueAsMarkdownTicket,
} from '../analyzers/action-plan-builder';
import { resolveRuleUserImpact } from '../analyzers/disability-impact-registry';
import { AccessibilityActionPlan, ActionPlanItem, AuditIssue, AuditReport } from '../types/audit';
import { hasAutoFixCandidate } from './live-fix-draft-builder';
import {
  copyTextWithFeedback,
  createUiElement,
  IssueFilterState,
  IssueSortMode,
  PriorityFocusFilter,
} from './panel-filter-bar';
import { applyControlHint } from './panel-hints';
import { IssueCardActionCallbacks } from './panel-issue-card';
import { buildRegionHeatmapBuckets, renderRegionHeatmapStrip } from './panel-region-heatmap';

export interface TriageStripCallbacks {
  onPriorityFocusChange: (next: PriorityFocusFilter) => void;
  onToggleActionPlanView: () => void;
  onSortChange: (next: IssueSortMode) => void;
  onSelectRegionToken?: (token: string) => void;
  onClose?: () => void;
  onAnnounce: (msg: string) => void;
}

/**
 * Constrói a faixa compacta "Por onde começar" no topo da aba Problemas com filtros 1-clique,
 * ordenação por impacto, alternância para Plano de Ação e cópia do plano completo em Markdown.
 */
export function buildTriageSummaryStrip(
  doc: Document,
  report: AuditReport,
  plan: AccessibilityActionPlan,
  state: IssueFilterState,
  callbacks: TriageStripCallbacks,
): HTMLElement | null {
  if (report.issues.length === 0) {
    return null;
  }

  const strip = createUiElement(doc, 'section', 'triage-summary');
  strip.setAttribute('aria-label', 'Triagem por prioridade e impacto');

  const header = createUiElement(doc, 'div', 'triage-header');
  const titleWrap = createUiElement(doc, 'div', 'triage-title-wrap');
  titleWrap.appendChild(createUiElement(doc, 'strong', 'triage-title', 'Por onde começar'));
  titleWrap.appendChild(
    createUiElement(
      doc,
      'span',
      'triage-projection',
      `Nota ${plan.summary.currentScore}/100 · ${plan.summary.certainCount} certeza`,
    ),
  );
  header.appendChild(titleWrap);

  const copyPlanBtn = createUiElement(doc, 'button', 'copy-btn', 'Copiar Plano (MD)');
  copyPlanBtn.type = 'button';
  copyPlanBtn.setAttribute('data-focus-key', 'triage-copy-plan');
  applyControlHint(copyPlanBtn, 'triage-copy-plan');
  copyPlanBtn.addEventListener('click', () => {
    const md = formatActionPlanAsMarkdown(report, plan);
    copyTextWithFeedback(
      doc,
      copyPlanBtn,
      md,
      'Copiar Plano (MD)',
      'Plano de ação em Markdown copiado para a área de transferência.',
      callbacks.onAnnounce,
    );
  });
  const headerActions = createUiElement(doc, 'div', 'triage-header-actions');
  headerActions.appendChild(copyPlanBtn);
  if (callbacks.onClose) {
    const closeBtn = createUiElement(doc, 'button', 'copy-btn triage-close-btn', '×');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', 'Fechar Por onde começar');
    closeBtn.setAttribute('data-focus-key', 'triage-close');
    applyControlHint(closeBtn, 'triage-close');
    closeBtn.addEventListener('click', () => callbacks.onClose?.());
    headerActions.appendChild(closeBtn);
  }
  header.appendChild(headerActions);
  strip.appendChild(header);

  const chips = createUiElement(doc, 'div', 'triage-chips');
  const activeFocus = state.priorityFocus ?? 'all';

  const quickChips: Array<{
    id: Exclude<PriorityFocusFilter, 'all'>;
    label: string;
    focusKey: string;
    hintKey: 'triage-urgent' | 'triage-quick-wins' | 'triage-template';
  }> = [
    {
      id: 'urgent',
      label:
        plan.summary.urgentScoreGain > 0
          ? `🔥 Urgentes (${plan.summary.urgentCount} · +${plan.summary.urgentScoreGain} pts)`
          : `🔥 Urgentes (${plan.summary.urgentCount})`,
      focusKey: 'triage-urgent',
      hintKey: 'triage-urgent',
    },
    {
      id: 'quick-win',
      label:
        plan.summary.quickWinScoreGain > 0
          ? `⚡ Ganhos Rápidos (${plan.summary.quickWinsCount} · +${plan.summary.quickWinScoreGain} pts)`
          : `⚡ Ganhos Rápidos (${plan.summary.quickWinsCount})`,
      focusKey: 'triage-quick-wins',
      hintKey: 'triage-quick-wins',
    },
    {
      id: 'template',
      label: `🧩 Template Global (${plan.summary.templateIssuesCount})`,
      focusKey: 'triage-template',
      hintKey: 'triage-template',
    },
  ];

  for (const item of quickChips) {
    const isActive = activeFocus === item.id;
    const btn = createUiElement(
      doc,
      'button',
      `triage-chip ${isActive ? 'active' : ''}`,
      item.label,
    );
    btn.type = 'button';
    btn.setAttribute('aria-pressed', String(isActive));
    btn.setAttribute('data-focus-key', item.focusKey);
    applyControlHint(btn, item.hintKey);
    btn.addEventListener('click', () =>
      callbacks.onPriorityFocusChange(isActive ? 'all' : item.id),
    );
    chips.appendChild(btn);
  }
  strip.appendChild(chips);

  const controls = createUiElement(doc, 'div', 'triage-controls');
  const isPlanActive =
    (state.viewMode ?? (state.groupByRule ? 'grouped' : 'detailed')) === 'action-plan';
  const planBtn = createUiElement(
    doc,
    'button',
    `filter-pill ${isPlanActive ? 'active' : ''}`,
    '🎯 Plano de Ação',
  );
  planBtn.type = 'button';
  planBtn.setAttribute('aria-pressed', String(isPlanActive));
  planBtn.setAttribute('data-focus-key', 'triage-view-plan');
  applyControlHint(planBtn, 'triage-view-plan');
  planBtn.addEventListener('click', callbacks.onToggleActionPlanView);
  controls.appendChild(planBtn);

  const sortLabel = createUiElement(doc, 'label', 'vision-label', 'Ordenar:');
  applyControlHint(sortLabel, 'triage-sort');
  const sortSelect = createUiElement(doc, 'select', 'vision-select');
  sortSelect.setAttribute('aria-label', 'Ordenação dos problemas');
  sortSelect.setAttribute('data-focus-key', 'triage-sort');
  applyControlHint(sortSelect, 'triage-sort');
  const sortOptions: Array<{ value: IssueSortMode; label: string }> = [
    { value: 'priority', label: 'Prioridade (Impacto)' },
    { value: 'severity', label: 'Severidade (Erros)' },
    { value: 'dom', label: 'Ordem na Página' },
  ];
  const currentSort = state.sortBy ?? 'priority';
  for (const optDef of sortOptions) {
    const opt = createUiElement(doc, 'option', '', optDef.label);
    opt.value = optDef.value;
    opt.selected = currentSort === optDef.value;
    sortSelect.appendChild(opt);
  }
  sortSelect.addEventListener('change', () =>
    callbacks.onSortChange(sortSelect.value as IssueSortMode),
  );
  sortLabel.appendChild(sortSelect);
  controls.appendChild(sortLabel);
  strip.appendChild(controls);

  if (callbacks.onSelectRegionToken) {
    const heatmapBuckets = buildRegionHeatmapBuckets(report.issues, plan);
    const heatmapEl = renderRegionHeatmapStrip(
      doc,
      heatmapBuckets,
      state.query,
      callbacks.onSelectRegionToken,
    );
    if (heatmapEl) {
      strip.appendChild(heatmapEl);
    }
  }

  return strip;
}

/**
 * Renderiza a visão guiada "Plano de Ação" agrupando as tarefas filtradas por prioridade de impacto real.
 */
export function renderActionPlanView(
  doc: Document,
  container: HTMLElement,
  filteredIssues: AuditIssue[],
  plan: AccessibilityActionPlan,
  callbacks: IssueCardActionCallbacks,
): void {
  const allowedIds = new Set(filteredIssues.map((i) => i.id));
  const filteredPlanItems: Array<ActionPlanItem & { visibleIssues: AuditIssue[] }> = [];

  for (const item of plan.items) {
    const visibleIssues = item.issues.filter((i) => allowedIds.has(i.id));
    if (visibleIssues.length > 0) {
      filteredPlanItems.push({ ...item, visibleIssues });
    }
  }

  if (filteredPlanItems.length === 0) {
    container.appendChild(
      createUiElement(doc, 'div', 'empty-state', 'Nenhuma ação pendente neste filtro.'),
    );
    return;
  }

  if (callbacks.businessMode) {
    container.appendChild(
      createUiElement(
        doc,
        'div',
        'business-mode-banner',
        '💼 Visão Gestor ativa — foco em impacto humano, prioridade e enquadramento legal (seletores e código técnico ocultos).',
      ),
    );
  }

  filteredPlanItems.forEach((item, index) => {
    const isBiz = Boolean(callbacks.businessMode);
    const cardKey = `plan:${item.ruleId}`;
    const isExpanded = callbacks.expandedCardKey === cardKey;
    const card = createUiElement(
      doc,
      'article',
      `item-card severity-${item.severity}${isBiz ? ' business-mode-card' : ''}${isExpanded ? '' : ' card-collapsed'}`,
    );
    const collapsibleBody = createUiElement(doc, 'div', 'card-collapsible-body');
    collapsibleBody.hidden = !isExpanded;

    const meta = createUiElement(doc, 'div', 'card-meta');
    const left = createUiElement(doc, 'div', 'card-meta-badges');
    left.appendChild(
      createUiElement(
        doc,
        'span',
        `pill pill-tier-${item.tier}`,
        `${index + 1}. ${item.tierLabel}`,
      ),
    );
    left.appendChild(
      createUiElement(doc, 'span', 'pill pill-count', `${item.visibleIssues.length}×`),
    );
    left.appendChild(createUiElement(doc, 'span', 'pill pill-effort', item.effortLabel));
    if (item.estimatedScoreGain > 0) {
      left.appendChild(
        createUiElement(doc, 'span', 'pill pill-ok', `+${item.estimatedScoreGain} pts`),
      );
    }
    if (item.isTemplateWide) {
      left.appendChild(
        createUiElement(doc, 'span', 'pill pill-region-template', `🧩 ${item.regionLabel}`),
      );
    }
    meta.appendChild(left);

    const sampleOcc = item.visibleIssues[0];
    const right = createUiElement(doc, 'div', 'card-meta-badges');
    right.appendChild(
      createUiElement(doc, 'span', '', `${item.wcagCriterion} (${item.wcagLevel})`),
    );

    const fixableInItem = item.visibleIssues.filter(
      (occ) => hasAutoFixCandidate(occ) && !callbacks.isHtmlEditActive?.(occ.id),
    );
    if (fixableInItem.length > 0 && callbacks.onApplyBatchFixes) {
      const batchBtn = createUiElement(
        doc,
        'button',
        'copy-btn',
        `⚡ Corrigir todas (${fixableInItem.length}×)`,
      );
      batchBtn.type = 'button';
      batchBtn.setAttribute('data-focus-key', `plan-fix-${item.ruleId}`);
      applyControlHint(batchBtn, 'group-fix-rule');
      batchBtn.addEventListener('click', () => callbacks.onApplyBatchFixes?.(fixableInItem));
      right.appendChild(batchBtn);
    }

    const activeInItem = item.visibleIssues.filter((occ) => callbacks.isHtmlEditActive?.(occ.id));
    if (activeInItem.length > 0 && callbacks.onRestoreBatchFixes) {
      const undoBatchBtn = createUiElement(
        doc,
        'button',
        'copy-btn active-preview-btn',
        `↩ Desfazer (${activeInItem.length}×)`,
      );
      undoBatchBtn.type = 'button';
      undoBatchBtn.setAttribute('data-focus-key', `plan-undo-${item.ruleId}`);
      undoBatchBtn.addEventListener('click', () => callbacks.onRestoreBatchFixes?.(activeInItem));
      right.appendChild(undoBatchBtn);
    }

    if (sampleOcc?.wcagUrl && /^https:\/\//i.test(sampleOcc.wcagUrl.trim())) {
      const wcagLink = createUiElement(doc, 'a', 'wcag-link', 'WCAG ↗');
      wcagLink.href = sampleOcc.wcagUrl;
      wcagLink.target = '_blank';
      wcagLink.rel = 'noopener noreferrer';
      applyControlHint(wcagLink, 'card-wcag-link');
      right.appendChild(wcagLink);
    }
    meta.appendChild(right);
    collapsibleBody.appendChild(meta);

    if (sampleOcc && callbacks.onHoverTarget) {
      card.addEventListener('mouseenter', () =>
        callbacks.onHoverTarget?.(sampleOcc.elementRef, sampleOcc.box),
      );
      card.addEventListener('mouseleave', () => callbacks.onHoverTarget?.(undefined));
      card.addEventListener('focusin', () =>
        callbacks.onHoverTarget?.(sampleOcc.elementRef, sampleOcc.box),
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
    titleBtn.setAttribute('aria-label', `Abrir ou fechar: ${item.title}`);
    titleBtn.addEventListener('click', () => {
      if (sampleOcc) {
        callbacks.onFocusTarget(sampleOcc.elementRef, sampleOcc.box);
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
    titleRow.appendChild(createUiElement(doc, 'div', 'card-title', item.title));
    titleRow.appendChild(createUiElement(doc, 'span', 'card-chevron', isExpanded ? '▾' : '▸'));
    titleBtn.appendChild(titleRow);
    card.appendChild(titleBtn);
    card.appendChild(collapsibleBody);

    if (callbacks.businessMode) {
      const impactText =
        item.howItAffects ||
        resolveRuleUserImpact(item.ruleId, item.wcagCriterion, item.category).howItAffects;
      const legalParts = [
        `${item.wcagCriterion} (Nível ${item.wcagLevel})`,
        ...(sampleOcc?.emagRecommendation ? [`eMAG ${sampleOcc.emagRecommendation}`] : []),
        ...(sampleOcc?.en301549Clause ? [`EN 301 549 ${sampleOcc.en301549Clause}`] : []),
        ...(item.category === 'security' ? ['OWASP / LGPD'] : []),
      ];
      const bizBox = createUiElement(doc, 'div', 'business-impact-box');
      const line1 = createUiElement(doc, 'div', '');
      line1.appendChild(createUiElement(doc, 'strong', '', 'Impacto para o cidadão: '));
      line1.appendChild(doc.createTextNode(impactText));
      const line2 = createUiElement(doc, 'div', '');
      line2.appendChild(createUiElement(doc, 'strong', '', 'Enquadramento legal: '));
      line2.appendChild(doc.createTextNode(legalParts.join(' · ')));
      bizBox.append(line1, line2);
      collapsibleBody.appendChild(bizBox);
    } else if (item.howItAffects) {
      const howBox = createUiElement(doc, 'div', 'impact-how');
      howBox.appendChild(createUiElement(doc, 'strong', '', 'Quem é afetado: '));
      howBox.appendChild(doc.createTextNode(item.howItAffects));
      collapsibleBody.appendChild(howBox);
    }

    collapsibleBody.appendChild(
      createUiElement(doc, 'div', 'card-desc', `O que alterar: ${item.recommendation}`),
    );

    if (item.fixExample) {
      const preview = createUiElement(doc, 'div', 'fix-preview');
      const afterRow = createUiElement(doc, 'div', 'fix-row fix-after');
      afterRow.appendChild(createUiElement(doc, 'strong', '', 'Como corrigir: '));
      afterRow.appendChild(createUiElement(doc, 'code', '', item.fixExample.after));
      preview.appendChild(afterRow);
      collapsibleBody.appendChild(preview);
    }

    const chips = createUiElement(doc, 'div', 'selector-chips');
    for (const occ of item.visibleIssues) {
      const chip = createUiElement(doc, 'button', 'selector-chip', occ.selector);
      chip.type = 'button';
      applyControlHint(chip, 'card-focus-element');
      chip.addEventListener('click', () => callbacks.onFocusTarget(occ.elementRef, occ.box));
      if (callbacks.onHoverTarget) {
        chip.addEventListener('mouseenter', () =>
          callbacks.onHoverTarget?.(occ.elementRef, occ.box),
        );
        chip.addEventListener('mouseleave', () => callbacks.onHoverTarget?.(undefined));
      }
      chips.appendChild(chip);
    }

    const footer = createUiElement(doc, 'div', 'card-footer');
    footer.appendChild(createUiElement(doc, 'code', 'card-code', item.ruleId));
    const actions = createUiElement(doc, 'div', 'card-footer-actions');

    if (sampleOcc) {
      const ticketBtn = createUiElement(doc, 'button', 'copy-btn', 'Copiar tarefa');
      ticketBtn.type = 'button';
      ticketBtn.setAttribute('data-focus-key', 'card-copy-ticket');
      applyControlHint(ticketBtn, 'card-copy-ticket');
      ticketBtn.addEventListener('click', () => {
        const metaEntry = plan.issueMetaById[sampleOcc.id];
        const md = formatIssueAsMarkdownTicket(sampleOcc, metaEntry);
        copyTextWithFeedback(
          doc,
          ticketBtn,
          md,
          'Copiar tarefa',
          'Tarefa em Markdown copiada para a área de transferência.',
          callbacks.onAnnounce,
        );
      });
      actions.appendChild(ticketBtn);
    }

    const muteBtn = createUiElement(doc, 'button', 'copy-btn', 'Silenciar regra');
    muteBtn.type = 'button';
    muteBtn.setAttribute('aria-label', `Silenciar regra ${item.ruleId}`);
    applyControlHint(muteBtn, 'card-mute-rule');
    muteBtn.addEventListener('click', () => callbacks.onMuteRule(item.ruleId));
    actions.appendChild(muteBtn);

    footer.appendChild(actions);
    collapsibleBody.appendChild(chips);
    collapsibleBody.appendChild(footer);
    container.appendChild(card);
  });
}
