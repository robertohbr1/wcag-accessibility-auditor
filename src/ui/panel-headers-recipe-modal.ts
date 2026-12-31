import {
  generateSecurityHeadersRecipe,
  type ServerRecipeTarget,
} from '../exporters/security-headers-recipe';
import type { AuditIssue } from '../types/audit';
import { copyTextWithFeedback, createUiElement } from './panel-filter-bar';

const TARGETS: ReadonlyArray<{ id: ServerRecipeTarget; label: string }> = [
  { id: 'nginx', label: 'Nginx' },
  { id: 'apache', label: 'Apache' },
  { id: 'express', label: 'Express' },
  { id: 'nextjs', label: 'Next.js' },
];

/**
 * Renderiza o modal "Receita de Cabeçalhos HTTP" gerando trechos prontos para
 * Nginx, Apache, Express ou Next.js com botão de cópia em 1 clique.
 */
export function buildSecurityHeadersRecipeModal(
  doc: Document,
  issues: ReadonlyArray<AuditIssue>,
  onClose: () => void,
  onAnnounce?: (message: string) => void,
): HTMLElement {
  let activeTarget: ServerRecipeTarget = 'nginx';
  const modal = createUiElement(doc, 'section', 'calibrator-modal headers-recipe-modal');
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-label', 'Receita de Cabeçalhos HTTP de Segurança');

  const hdr = createUiElement(doc, 'div', 'comparison-header');
  hdr.appendChild(createUiElement(doc, 'strong', '', '🔧 Receita de Cabeçalhos HTTP'));
  const closeBtn = createUiElement(doc, 'button', 'copy-btn', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Fechar receita de cabeçalhos');
  closeBtn.addEventListener('click', onClose);
  hdr.appendChild(closeBtn);
  modal.appendChild(hdr);

  const controls = createUiElement(doc, 'div', 'card-meta');
  const pre = createUiElement(doc, 'pre', 'headers-recipe-pre');
  const renderRecipe = (): void => {
    pre.textContent = generateSecurityHeadersRecipe(issues, activeTarget);
  };

  for (const tgt of TARGETS) {
    const btn = createUiElement(
      doc,
      'button',
      `copy-btn ${tgt.id === activeTarget ? 'active-preview-btn' : ''}`,
      tgt.label,
    );
    btn.type = 'button';
    btn.setAttribute('data-recipe-target', tgt.id);
    btn.addEventListener('click', () => {
      activeTarget = tgt.id;
      for (const sib of Array.from(controls.querySelectorAll('[data-recipe-target]'))) {
        sib.classList.toggle('active-preview-btn', sib === btn);
      }
      renderRecipe();
    });
    controls.appendChild(btn);
  }

  const copyBtn = createUiElement(doc, 'button', 'copy-btn', '📋 Copiar receita');
  copyBtn.type = 'button';
  copyBtn.addEventListener('click', () =>
    copyTextWithFeedback(
      doc,
      copyBtn,
      pre.textContent || '',
      '📋 Copiar receita',
      `Receita ${activeTarget} copiada para a área de transferência.`,
      onAnnounce,
    ),
  );
  controls.appendChild(copyBtn);

  renderRecipe();
  modal.append(controls, pre);
  return modal;
}
