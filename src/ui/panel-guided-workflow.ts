import { AuditReport } from '../types/audit';
import { createUiElement } from './panel-filter-bar';

export interface GuidedWorkflowProgress {
  autoDone: boolean;
  keyboardDone: boolean;
  zoomMatrixDone: boolean;
  formsStatesDone: boolean;
}

export interface GuidedWorkflowCallbacks {
  onRunKeyboardSmoke: () => void;
  onRunQuickMatrix: () => void;
  onRunFormsAndStates: () => void;
  onExportFinalHtml: () => void;
  onExportFinalZip: () => void;
  onClose: () => void;
}

/**
 * Renderiza a trilha "Auditoria Completa em 4 Passos" para guiar quem não audita diariamente.
 */
export function buildGuidedWorkflowBanner(
  doc: Document,
  report: AuditReport,
  progress: GuidedWorkflowProgress,
  callbacks: GuidedWorkflowCallbacks,
): HTMLElement {
  const box = createUiElement(doc, 'section', 'guided-workflow-banner');
  box.setAttribute('aria-label', 'Trilha de auditoria completa em 4 passos');

  const hdr = createUiElement(doc, 'div', 'comparison-header');
  const completedCount = [
    progress.autoDone,
    progress.keyboardDone,
    progress.zoomMatrixDone,
    progress.formsStatesDone,
  ].filter(Boolean).length;
  hdr.appendChild(
    createUiElement(
      doc,
      'strong',
      '',
      `✨ Auditoria Guiada em 4 Passos (${completedCount}/4 concluídos)`,
    ),
  );
  const closeBtn = createUiElement(doc, 'button', 'copy-btn', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Fechar auditoria guiada');
  closeBtn.addEventListener('click', callbacks.onClose);
  hdr.appendChild(closeBtn);
  box.appendChild(hdr);

  const list = createUiElement(doc, 'div', 'guided-workflow-steps');

  const steps: Array<{
    done: boolean;
    label: string;
    detail: string;
    actionLabel?: string;
    onAction?: () => void;
  }> = [
    {
      done: progress.autoDone,
      label: '1. Automático',
      detail: `${report.summary.errorCount} erro(s), ${report.summary.warningCount} aviso(s)`,
    },
    {
      done: progress.keyboardDone,
      label: '2. Teclado (Smoke Test)',
      detail: 'Navegação Tab, Skip Link e teclas livres',
      actionLabel: progress.keyboardDone ? 'Repetir' : 'Iniciar',
      onAction: callbacks.onRunKeyboardSmoke,
    },
    {
      done: progress.zoomMatrixDone,
      label: '3. Refluxo & Zoom',
      detail: '320px + Texto 200% + 1.4.12 + Alto Contraste',
      actionLabel: progress.zoomMatrixDone ? 'Repetir' : 'Executar Matriz',
      onAction: callbacks.onRunQuickMatrix,
    },
    {
      done: progress.formsStatesDone,
      label: '4. Formulários & Estados',
      detail: 'Testar Form + Modais/Abas/APG',
      actionLabel: progress.formsStatesDone ? 'Repetir' : 'Executar',
      onAction: callbacks.onRunFormsAndStates,
    },
  ];

  for (const step of steps) {
    const row = createUiElement(doc, 'div', `guided-step-row ${step.done ? 'done' : ''}`);
    const info = createUiElement(doc, 'span', '');
    info.appendChild(
      createUiElement(doc, 'strong', '', `${step.done ? '✓' : '○'} ${step.label}: `),
    );
    info.appendChild(doc.createTextNode(step.detail));
    row.appendChild(info);
    if (step.actionLabel && step.onAction) {
      const btn = createUiElement(doc, 'button', 'copy-btn', step.actionLabel);
      btn.type = 'button';
      btn.addEventListener('click', step.onAction);
      row.appendChild(btn);
    }
    list.appendChild(row);
  }
  box.appendChild(list);

  const footer = createUiElement(doc, 'div', 'toolbar-row');
  const htmlBtn = createUiElement(doc, 'button', 'action-btn', '⬇ Baixar HTML Final');
  htmlBtn.type = 'button';
  htmlBtn.addEventListener('click', callbacks.onExportFinalHtml);
  const zipBtn = createUiElement(doc, 'button', 'secondary-btn', '📦 Baixar ZIP Evidências');
  zipBtn.type = 'button';
  zipBtn.addEventListener('click', callbacks.onExportFinalZip);
  footer.append(htmlBtn, zipBtn);
  box.appendChild(footer);

  return box;
}
