import { AuditIssue, BoundingBox, ManualCheckItem, ManualCheckStatus } from '../types/audit';
import { createUiElement } from './panel-filter-bar';
import { applyControlHint } from './panel-hints';
import { SuppressIssueFormInput } from './panel-issue-card';

export type GuidedReviewStep =
  { kind: 'issue'; issue: AuditIssue } | { kind: 'manual'; item: ManualCheckItem };

export interface GuidedReviewCallbacks {
  onFocusTarget: (element: Element | undefined, box?: BoundingBox) => void;
  onStepChange: (nextIndex: number) => void;
  onExit: () => void;
  onUpdateManualItem: (
    id: string,
    status: ManualCheckStatus,
    notes: string,
    shouldRerender: boolean,
  ) => void;
  onSuppressIssue?: (input: SuppressIssueFormInput) => void;
  onAnnounce?: (msg: string) => void;
}

/**
 * Monta a fila ordenada da Revisão Guiada: primeiro os achados heurísticos (`needs-review`)
 * e em seguida os itens `pending` do checklist manual.
 */
export function buildGuidedReviewSteps(
  needsReviewIssues: AuditIssue[],
  manualChecklist: ManualCheckItem[],
): GuidedReviewStep[] {
  const steps: GuidedReviewStep[] = [];
  for (const issue of needsReviewIssues) {
    steps.push({ kind: 'issue', issue });
  }
  for (const item of manualChecklist) {
    if (item.status === 'pending') {
      steps.push({ kind: 'manual', item });
    }
  }
  return steps;
}

/**
 * Renderiza o assistente passo a passo da Revisão Guiada dentro da aba Manual.
 */
export function renderGuidedReviewPanel(
  doc: Document,
  container: HTMLElement,
  steps: GuidedReviewStep[],
  rawIndex: number,
  callbacks: GuidedReviewCallbacks,
): void {
  const box = createUiElement(doc, 'section', 'guided-review-box');
  box.setAttribute('aria-label', 'Revisão Guiada passo a passo');

  const header = createUiElement(doc, 'div', 'guided-review-header');
  header.appendChild(createUiElement(doc, 'strong', '', '🧭 Revisão Guiada'));

  const exitBtn = createUiElement(doc, 'button', 'copy-btn', 'Sair da revisão');
  exitBtn.type = 'button';
  exitBtn.setAttribute('data-focus-key', 'guided-review-exit');
  applyControlHint(exitBtn, 'guided-review-exit');
  exitBtn.addEventListener('click', callbacks.onExit);
  header.appendChild(exitBtn);
  box.appendChild(header);

  if (steps.length === 0) {
    box.appendChild(
      createUiElement(
        doc,
        'div',
        'empty-state',
        'Nenhum item pendente ou heurístico para revisar nesta página.',
      ),
    );
    container.appendChild(box);
    return;
  }

  const index = Math.min(Math.max(0, rawIndex), steps.length - 1);
  const current = steps[index];

  const progress = createUiElement(
    doc,
    'div',
    'card-desc',
    `Passo ${index + 1} de ${steps.length} · ${current.kind === 'issue' ? 'Achado para Revisar' : 'Critério Manual Pendente'}`,
  );
  box.appendChild(progress);

  if (current.kind === 'issue') {
    const { issue } = current;
    const card = createUiElement(doc, 'article', `item-card severity-${issue.severity}`);
    card.appendChild(
      createUiElement(
        doc,
        'div',
        'card-meta',
        `${issue.wcagCriterion} (${issue.wcagLevel}) · ${issue.ruleId}`,
      ),
    );
    card.appendChild(createUiElement(doc, 'div', 'card-title', issue.title));
    card.appendChild(createUiElement(doc, 'div', 'card-desc', issue.description));
    card.appendChild(createUiElement(doc, 'code', 'card-code', issue.selector));

    const actions = createUiElement(doc, 'div', 'status-btn-group');
    const highlightBtn = createUiElement(doc, 'button', 'copy-btn', 'Destacar na página');
    highlightBtn.type = 'button';
    highlightBtn.addEventListener('click', () =>
      callbacks.onFocusTarget(issue.elementRef, issue.box),
    );
    actions.appendChild(highlightBtn);

    const confirmBtn = createUiElement(doc, 'button', 'action-btn', 'Confirmar falha');
    confirmBtn.type = 'button';
    confirmBtn.addEventListener('click', () => {
      callbacks.onAnnounce?.(`Falha confirmada: ${issue.title}.`);
      if (index + 1 < steps.length) {
        callbacks.onStepChange(index + 1);
      } else {
        callbacks.onExit();
      }
    });
    actions.appendChild(confirmBtn);

    if (callbacks.onSuppressIssue) {
      const fpBtn = createUiElement(doc, 'button', 'copy-btn', 'Marcar falso positivo');
      fpBtn.type = 'button';
      fpBtn.addEventListener('click', () => {
        callbacks.onSuppressIssue?.({
          ruleId: issue.ruleId,
          selector: issue.selector,
          reason: 'Descartado na Revisão Guiada',
        });
      });
      actions.appendChild(fpBtn);
    }

    card.appendChild(actions);
    box.appendChild(card);
  } else {
    const { item } = current;
    const card = createUiElement(doc, 'article', 'item-card severity-warning');
    card.appendChild(
      createUiElement(doc, 'div', 'card-meta', `${item.wcagCriterion} (${item.wcagLevel})`),
    );
    card.appendChild(createUiElement(doc, 'div', 'card-title', item.title));
    card.appendChild(createUiElement(doc, 'div', 'card-desc', item.guidance));

    const statusGroup = createUiElement(doc, 'div', 'status-btn-group');
    const opts: Array<{ status: ManualCheckStatus; label: string }> = [
      { status: 'pass', label: 'OK' },
      { status: 'fail', label: 'Falha' },
      { status: 'not-applicable', label: 'N/A' },
    ];
    for (const opt of opts) {
      const btn = createUiElement(
        doc,
        'button',
        `status-btn ${item.status === opt.status ? 'active' : ''}`,
        opt.label,
      );
      btn.type = 'button';
      btn.addEventListener('click', () => {
        callbacks.onUpdateManualItem(item.id, opt.status, item.notes, true);
      });
      statusGroup.appendChild(btn);
    }
    card.appendChild(statusGroup);

    const notesArea = createUiElement(doc, 'textarea', 'checklist-notes');
    notesArea.rows = 2;
    notesArea.placeholder = 'Observações / evidências...';
    notesArea.value = item.notes;
    notesArea.setAttribute('aria-label', `Observações para ${item.title}`);
    notesArea.addEventListener('input', () =>
      callbacks.onUpdateManualItem(item.id, item.status, notesArea.value, false),
    );
    card.appendChild(notesArea);
    box.appendChild(card);
  }

  const nav = createUiElement(doc, 'div', 'guided-review-nav');
  const prevBtn = createUiElement(doc, 'button', 'copy-btn', '← Anterior');
  prevBtn.type = 'button';
  prevBtn.disabled = index === 0;
  prevBtn.setAttribute('data-focus-key', 'guided-review-prev');
  applyControlHint(prevBtn, 'guided-review-prev');
  prevBtn.addEventListener('click', () => callbacks.onStepChange(Math.max(0, index - 1)));

  const nextBtn = createUiElement(
    doc,
    'button',
    'action-btn',
    index + 1 < steps.length ? 'Próximo →' : 'Concluir revisão',
  );
  nextBtn.type = 'button';
  nextBtn.setAttribute('data-focus-key', 'guided-review-next');
  applyControlHint(nextBtn, 'guided-review-next');
  nextBtn.addEventListener('click', () => {
    if (index + 1 < steps.length) {
      callbacks.onStepChange(index + 1);
    } else {
      callbacks.onExit();
    }
  });

  nav.append(prevBtn, nextBtn);
  box.appendChild(nav);
  container.appendChild(box);
}
