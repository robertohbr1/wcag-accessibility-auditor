import type { AuditIssue, BoundingBox } from '../types/audit';
import { createUiElement } from './panel-filter-bar';
import { applyControlHint } from './panel-hints';

export interface IssueStepperCallbacks {
  onStepChange: (nextIndex: number, issue: AuditIssue) => void;
  onFocusTarget: (element: Element | undefined, box?: BoundingBox) => void;
  onQuickFix?: (issue: AuditIssue) => void;
  canQuickFix?: (issue: AuditIssue) => boolean;
  isFixed?: (issueId: string) => boolean;
  focusModeActive?: boolean;
  onToggleFocusMode?: () => void;
}

function truncateTitle(title: string, maxLen: number = 46): string {
  const clean = title.trim();
  if (clean.length <= maxLen) {
    return clean;
  }
  return `${clean.slice(0, maxLen - 1).trimEnd()}…`;
}

/**
 * Renderiza a barra de navegação passo a passo (`←` / `→` / `🎯 Focar` / `⚡ Corrigir`)
 * para percorrer os problemas filtrados sem perder o contexto na página.
 */
export function buildIssueStepperBar(
  doc: Document,
  filteredIssues: AuditIssue[],
  rawIndex: number,
  callbacks: IssueStepperCallbacks,
): HTMLElement | null {
  if (filteredIssues.length === 0) {
    return null;
  }
  const total = filteredIssues.length;
  const index = Math.min(Math.max(0, rawIndex), total - 1);
  const current = filteredIssues[index];

  const bar = createUiElement(doc, 'div', 'issue-stepper');
  bar.setAttribute('aria-label', 'Navegação passo a passo nos problemas');

  const info = createUiElement(doc, 'div', 'issue-stepper-info');
  info.appendChild(
    createUiElement(doc, 'strong', 'issue-stepper-count', `Erro ${index + 1} de ${total}`),
  );
  info.appendChild(
    createUiElement(doc, 'span', 'issue-stepper-title', truncateTitle(current.title)),
  );

  const actions = createUiElement(doc, 'div', 'issue-stepper-actions');

  const prevBtn = createUiElement(doc, 'button', 'copy-btn', '←');
  prevBtn.type = 'button';
  prevBtn.disabled = index === 0;
  prevBtn.setAttribute('aria-label', 'Ir para o erro anterior');
  prevBtn.setAttribute('data-focus-key', 'stepper-prev');
  applyControlHint(prevBtn, 'stepper-prev');
  prevBtn.addEventListener('click', () => {
    const nextIdx = Math.max(0, index - 1);
    callbacks.onStepChange(nextIdx, filteredIssues[nextIdx]);
  });

  const nextBtn = createUiElement(doc, 'button', 'copy-btn', '→');
  nextBtn.type = 'button';
  nextBtn.disabled = index >= total - 1;
  nextBtn.setAttribute('aria-label', 'Ir para o próximo erro');
  nextBtn.setAttribute('data-focus-key', 'stepper-next');
  applyControlHint(nextBtn, 'stepper-next');
  nextBtn.addEventListener('click', () => {
    const nextIdx = Math.min(total - 1, index + 1);
    callbacks.onStepChange(nextIdx, filteredIssues[nextIdx]);
  });

  const focusBtn = createUiElement(doc, 'button', 'copy-btn', '🎯 Focar');
  focusBtn.type = 'button';
  focusBtn.setAttribute('data-focus-key', 'stepper-focus');
  applyControlHint(focusBtn, 'stepper-focus');
  focusBtn.addEventListener('click', () =>
    callbacks.onFocusTarget(current.elementRef, current.box),
  );

  actions.append(prevBtn, nextBtn, focusBtn);

  const isFixed = Boolean(callbacks.isFixed?.(current.id));
  const canFix = Boolean(callbacks.onQuickFix && (isFixed || callbacks.canQuickFix?.(current)));
  if (canFix && callbacks.onQuickFix) {
    const fixBtn = createUiElement(
      doc,
      'button',
      `copy-btn ${isFixed ? 'active-preview-btn' : ''}`,
      isFixed ? '↩ Desfazer' : '⚡ Corrigir',
    );
    fixBtn.type = 'button';
    fixBtn.setAttribute('data-focus-key', 'stepper-fix');
    applyControlHint(fixBtn, 'stepper-fix');
    fixBtn.addEventListener('click', () => callbacks.onQuickFix?.(current));
    actions.appendChild(fixBtn);
  }

  if (callbacks.onToggleFocusMode) {
    const modeBtn = createUiElement(
      doc,
      'button',
      `copy-btn ${callbacks.focusModeActive ? 'active-preview-btn' : ''}`,
      callbacks.focusModeActive ? '↩ Ver lista' : '🎯 Modo Foco',
    );
    modeBtn.type = 'button';
    modeBtn.setAttribute('aria-pressed', String(Boolean(callbacks.focusModeActive)));
    modeBtn.setAttribute('data-focus-key', 'stepper-focus-mode');
    applyControlHint(modeBtn, 'stepper-focus-mode');
    modeBtn.addEventListener('click', () => callbacks.onToggleFocusMode?.());
    actions.appendChild(modeBtn);
  }

  bar.append(info, actions);
  if (callbacks.focusModeActive) {
    const legend = createUiElement(
      doc,
      'div',
      'stepper-hotkey-legend',
      'Atalhos: J/K navegar · H destacar · F corrigir · X falso positivo · C copiar IA',
    );
    bar.appendChild(legend);
  }
  return bar;
}
