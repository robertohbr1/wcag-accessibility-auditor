import { findIssuesForManualItem, summarizeManualChecklist } from '../analyzers/manual-checklist';
import {
  AuditIssue,
  BoundingBox,
  LinearReadingNode,
  ManualCheckItem,
  ManualCheckStatus,
} from '../types/audit';
import { createUiElement } from './panel-filter-bar';
import { applyControlHint, PanelHintKey } from './panel-hints';

export type LinearFlowFilter = 'components' | 'linear-all' | 'linear-hidden';

type FocusTargetHandler = (element: Element | undefined, box?: BoundingBox) => void;

export type ManualItemUpdateHandler = (
  itemId: string,
  nextStatus: ManualCheckStatus,
  nextNotes: string,
  shouldRerender: boolean,
) => void;

export interface ManualChecklistRenderOptions {
  issues?: AuditIssue[];
  highlightedItemId?: string | null;
  onFocusTarget?: FocusTargetHandler;
  onFilterByCriterion?: (wcagCode: string) => void;
  onStartGuidedReview?: () => void;
}

/**
 * Renderiza o fluxo linear sequencial da página diferenciando itens falados e blocos `aria-hidden="true"`.
 */
export function renderLinearReadingContent(
  doc: Document,
  container: HTMLElement,
  nodes: LinearReadingNode[],
  filter: LinearFlowFilter,
  onFocusTarget: FocusTargetHandler,
): void {
  const filtered =
    filter === 'linear-hidden' ? nodes.filter((node) => node.status === 'aria-hidden') : nodes;

  if (filtered.length === 0) {
    container.appendChild(
      createUiElement(
        doc,
        'div',
        'empty-state',
        filter === 'linear-hidden'
          ? 'Nenhum conteúdo visível marcado com aria-hidden="true" foi encontrado.'
          : 'Nenhum nó de leitura linear encontrado nesta página.',
      ),
    );
    return;
  }

  for (const node of filtered) {
    const isHidden = node.status === 'aria-hidden';
    const card = createUiElement(
      doc,
      'button',
      `item-card ${isHidden ? 'severity-warning' : 'severity-ok'}`,
    );
    card.type = 'button';
    card.addEventListener('click', () => onFocusTarget(node.elementRef, node.box));

    const meta = createUiElement(doc, 'div', 'card-meta');
    meta.appendChild(
      createUiElement(
        doc,
        'span',
        `pill ${isHidden ? 'pill-hidden' : 'pill-ok'}`,
        isHidden ? 'SILENCIADO (aria-hidden)' : 'FALADO',
      ),
    );
    meta.appendChild(
      createUiElement(doc, 'span', '', `#${node.order} ${node.kind} · role=${node.role}`),
    );

    card.appendChild(meta);
    card.appendChild(createUiElement(doc, 'div', 'card-title', node.text));
    card.appendChild(createUiElement(doc, 'code', 'card-code', node.selector));
    container.appendChild(card);
  }
}

const STATUS_BUTTON_OPTIONS: Array<{
  status: ManualCheckStatus;
  label: string;
  hintKey: PanelHintKey;
}> = [
  { status: 'pending', label: 'Pendente', hintKey: 'manual-status-pending' },
  { status: 'pass', label: 'OK', hintKey: 'manual-status-pass' },
  { status: 'fail', label: 'Falha', hintKey: 'manual-status-fail' },
  { status: 'not-applicable', label: 'N/A', hintKey: 'manual-status-not-applicable' },
];

function resolveChecklistCardClass(status: ManualCheckStatus): string {
  if (status === 'pass') {
    return 'severity-ok';
  }
  if (status === 'fail') {
    return 'severity-error';
  }
  if (status === 'pending') {
    return 'severity-warning';
  }
  return '';
}

/**
 * Renderiza a aba interativa do Checklist Manual Guiado com status, anotações,
 * vínculo com achados automatizados/heurísticos e atalho para Revisão Guiada.
 */
export function renderManualChecklistTab(
  doc: Document,
  container: HTMLElement,
  items: ManualCheckItem[],
  onUpdateItem: ManualItemUpdateHandler,
  options?: ManualChecklistRenderOptions,
): void {
  const summary = summarizeManualChecklist(items);
  const summaryBar = createUiElement(doc, 'div', 'checklist-summary');
  summaryBar.appendChild(createUiElement(doc, 'span', 'pill pill-ok', `OK: ${summary.passed}`));
  summaryBar.appendChild(
    createUiElement(doc, 'span', 'pill pill-error', `Falhas: ${summary.failed}`),
  );
  summaryBar.appendChild(
    createUiElement(doc, 'span', 'pill pill-count', `N/A: ${summary.notApplicable}`),
  );
  summaryBar.appendChild(
    createUiElement(doc, 'span', 'pill pill-warning', `Pendentes: ${summary.pending}`),
  );

  if (options?.onStartGuidedReview) {
    const startBtn = createUiElement(doc, 'button', 'action-btn', '🧭 Revisão Guiada');
    startBtn.type = 'button';
    startBtn.setAttribute('data-focus-key', 'guided-review-start');
    applyControlHint(startBtn, 'guided-review-start');
    startBtn.addEventListener('click', options.onStartGuidedReview);
    summaryBar.appendChild(startBtn);
  }
  container.appendChild(summaryBar);

  const reportIssues = options?.issues ?? [];

  for (const item of items) {
    const isHighlighted = options?.highlightedItemId === item.id;
    const card = createUiElement(
      doc,
      'article',
      `item-card checklist-card ${resolveChecklistCardClass(item.status)}${isHighlighted ? ' checklist-highlighted' : ''}`,
    );
    card.setAttribute('data-manual-item-id', item.id);

    const meta = createUiElement(doc, 'div', 'card-meta');
    meta.appendChild(
      createUiElement(doc, 'span', 'pill pill-count', `${item.wcagCriterion} (${item.wcagLevel})`),
    );
    const activeLabel =
      STATUS_BUTTON_OPTIONS.find((opt) => opt.status === item.status)?.label || item.status;
    meta.appendChild(createUiElement(doc, 'span', '', activeLabel));

    card.appendChild(meta);
    card.appendChild(createUiElement(doc, 'div', 'card-title', item.title));
    card.appendChild(createUiElement(doc, 'div', 'card-desc', item.guidance));

    const relatedIssues =
      reportIssues.length > 0 ? findIssuesForManualItem(item, reportIssues) : [];
    if (relatedIssues.length > 0) {
      const relBox = createUiElement(doc, 'div', 'checklist-related-box');
      const relHeader = createUiElement(doc, 'div', 'card-meta');
      relHeader.appendChild(
        createUiElement(
          doc,
          'span',
          'pill pill-count',
          `${relatedIssues.length} achado(s) relacionado(s)`,
        ),
      );
      if (options?.onFilterByCriterion) {
        const firstCode = item.wcagCriterion.match(/\b\d+\.\d+\.\d+\b/)?.[0] || item.wcagCriterion;
        const viewBtn = createUiElement(doc, 'button', 'copy-btn', 'Ver em Problemas');
        viewBtn.type = 'button';
        viewBtn.addEventListener('click', () => options.onFilterByCriterion?.(firstCode));
        relHeader.appendChild(viewBtn);
      }
      relBox.appendChild(relHeader);

      const chips = createUiElement(doc, 'div', 'selector-chips');
      for (const rel of relatedIssues.slice(0, 4)) {
        const chip = createUiElement(
          doc,
          'button',
          'selector-chip',
          `${rel.ruleId}: ${rel.selector}`,
        );
        chip.type = 'button';
        chip.addEventListener('click', () => options?.onFocusTarget?.(rel.elementRef, rel.box));
        chips.appendChild(chip);
      }
      relBox.appendChild(chips);
      card.appendChild(relBox);
    }

    const btnGroup = createUiElement(doc, 'div', 'status-btn-group');
    for (const opt of STATUS_BUTTON_OPTIONS) {
      const btn = createUiElement(
        doc,
        'button',
        `status-btn ${item.status === opt.status ? 'active' : ''}`,
        opt.label,
      );
      btn.type = 'button';
      btn.setAttribute('aria-pressed', String(item.status === opt.status));
      btn.setAttribute('data-focus-key', `manual-${item.id}-${opt.status}`);
      applyControlHint(btn, opt.hintKey);
      btn.addEventListener('click', () => onUpdateItem(item.id, opt.status, item.notes, true));
      btnGroup.appendChild(btn);
    }
    card.appendChild(btnGroup);

    const notesArea = createUiElement(doc, 'textarea', 'checklist-notes');
    notesArea.rows = 2;
    notesArea.placeholder = 'Observações / evidências manuais...';
    notesArea.value = item.notes;
    notesArea.setAttribute('aria-label', `Observações para ${item.title}`);
    notesArea.setAttribute('data-focus-key', `manual-notes-${item.id}`);
    notesArea.addEventListener('input', () =>
      onUpdateItem(item.id, item.status, notesArea.value, false),
    );
    card.appendChild(notesArea);

    container.appendChild(card);
  }
}
