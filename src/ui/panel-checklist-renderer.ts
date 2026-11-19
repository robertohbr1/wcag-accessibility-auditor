import { summarizeManualChecklist } from '../analyzers/manual-checklist';
import { BoundingBox, LinearReadingNode, ManualCheckItem, ManualCheckStatus } from '../types/audit';

export type LinearFlowFilter = 'components' | 'linear-all' | 'linear-hidden';

type FocusTargetHandler = (element: Element | undefined, box?: BoundingBox) => void;

export type ManualItemUpdateHandler = (
  itemId: string,
  nextStatus: ManualCheckStatus,
  nextNotes: string,
  shouldRerender: boolean,
) => void;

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
      createEl(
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
    const card = createEl(
      doc,
      'button',
      `item-card ${isHidden ? 'severity-warning' : 'severity-ok'}`,
    );
    card.type = 'button';
    card.addEventListener('click', () => onFocusTarget(node.elementRef, node.box));

    const meta = createEl(doc, 'div', 'card-meta');
    meta.appendChild(
      createEl(
        doc,
        'span',
        `pill ${isHidden ? 'pill-hidden' : 'pill-ok'}`,
        isHidden ? 'SILENCIADO (aria-hidden)' : 'FALADO',
      ),
    );
    meta.appendChild(createEl(doc, 'span', '', `#${node.order} ${node.kind} · role=${node.role}`));

    card.appendChild(meta);
    card.appendChild(createEl(doc, 'div', 'card-title', node.text));
    card.appendChild(createEl(doc, 'code', 'card-code', node.selector));
    container.appendChild(card);
  }
}

const STATUS_BUTTON_OPTIONS: Array<{ status: ManualCheckStatus; label: string }> = [
  { status: 'pending', label: 'Pendente' },
  { status: 'pass', label: 'OK' },
  { status: 'fail', label: 'Falha' },
  { status: 'not-applicable', label: 'N/A' },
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
 * Renderiza a aba interativa do Checklist Manual Guiado com status e anotações do avaliador.
 */
export function renderManualChecklistTab(
  doc: Document,
  container: HTMLElement,
  items: ManualCheckItem[],
  onUpdateItem: ManualItemUpdateHandler,
): void {
  const summary = summarizeManualChecklist(items);
  const summaryBar = createEl(doc, 'div', 'checklist-summary');
  summaryBar.appendChild(createEl(doc, 'span', 'pill pill-ok', `OK: ${summary.passed}`));
  summaryBar.appendChild(createEl(doc, 'span', 'pill pill-error', `Falhas: ${summary.failed}`));
  summaryBar.appendChild(createEl(doc, 'span', 'pill pill-count', `N/A: ${summary.notApplicable}`));
  summaryBar.appendChild(
    createEl(doc, 'span', 'pill pill-warning', `Pendentes: ${summary.pending}`),
  );
  container.appendChild(summaryBar);

  for (const item of items) {
    const card = createEl(
      doc,
      'article',
      `item-card checklist-card ${resolveChecklistCardClass(item.status)}`,
    );

    const meta = createEl(doc, 'div', 'card-meta');
    meta.appendChild(
      createEl(doc, 'span', 'pill pill-count', `${item.wcagCriterion} (${item.wcagLevel})`),
    );
    const activeLabel =
      STATUS_BUTTON_OPTIONS.find((opt) => opt.status === item.status)?.label || item.status;
    meta.appendChild(createEl(doc, 'span', '', activeLabel));

    card.appendChild(meta);
    card.appendChild(createEl(doc, 'div', 'card-title', item.title));
    card.appendChild(createEl(doc, 'div', 'card-desc', item.guidance));

    const btnGroup = createEl(doc, 'div', 'status-btn-group');
    for (const opt of STATUS_BUTTON_OPTIONS) {
      const btn = createEl(
        doc,
        'button',
        `status-btn ${item.status === opt.status ? 'active' : ''}`,
        opt.label,
      );
      btn.type = 'button';
      btn.setAttribute('aria-pressed', String(item.status === opt.status));
      btn.addEventListener('click', () => onUpdateItem(item.id, opt.status, item.notes, true));
      btnGroup.appendChild(btn);
    }
    card.appendChild(btnGroup);

    const notesArea = createEl(doc, 'textarea', 'checklist-notes');
    notesArea.rows = 2;
    notesArea.placeholder = 'Observações / evidências manuais...';
    notesArea.value = item.notes;
    notesArea.setAttribute('aria-label', `Observações para ${item.title}`);
    notesArea.addEventListener('input', () =>
      onUpdateItem(item.id, item.status, notesArea.value, false),
    );
    card.appendChild(notesArea);

    container.appendChild(card);
  }
}
