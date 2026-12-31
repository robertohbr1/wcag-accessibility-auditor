import { MANUAL_PANEL_ENTRIES } from '../docs/manual-panel-entries';
import { createUiElement } from './panel-filter-bar';
import { applyRawHint } from './panel-hints';

/**
 * Renderiza o modal pesquisável "Guia Rápido dos Botões" dentro do Painel Flutuante,
 * exibindo nome, onde fica, o que faz, objetivo e como o resultado é apresentado.
 */
export function buildManualGuideModal(doc: Document, onClose: () => void): HTMLElement {
  const modal = createUiElement(doc, 'section', 'calibrator-modal manual-guide-modal');
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-label', 'Guia rápido de todos os botões');

  const hdr = createUiElement(doc, 'div', 'comparison-header');
  hdr.appendChild(
    createUiElement(
      doc,
      'strong',
      '',
      `📖 Guia Rápido dos Botões (${MANUAL_PANEL_ENTRIES.length} controles)`,
    ),
  );
  const closeBtn = createUiElement(doc, 'button', 'copy-btn', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Fechar guia rápido');
  applyRawHint(closeBtn, 'Fechar guia', 'Fecha o guia rápido dos botões e retorna o foco.');
  closeBtn.addEventListener('click', onClose);
  hdr.appendChild(closeBtn);
  modal.appendChild(hdr);

  const note = createUiElement(
    doc,
    'p',
    'card-desc',
    'Versão completa imprimível em PDF (Painel + DevTools + Atalhos): docs/manual-interface.html no repositório.',
  );
  modal.appendChild(note);

  const search = createUiElement(doc, 'input', 'search-input');
  search.type = 'search';
  search.placeholder = 'Buscar botão, função ou objetivo (ex.: contraste, LGPD, export)...';
  search.setAttribute('aria-label', 'Buscar no guia rápido dos botões');
  modal.appendChild(search);

  const countEl = createUiElement(doc, 'div', 'card-desc', '');
  countEl.setAttribute('aria-live', 'polite');
  modal.appendChild(countEl);

  const list = createUiElement(doc, 'div', 'calibrator-list');
  list.style.maxHeight = '48vh';
  list.style.overflowY = 'auto';

  const renderEntries = (query: string): void => {
    const q = query.trim().toLowerCase();
    const filtered = !q
      ? MANUAL_PANEL_ENTRIES
      : MANUAL_PANEL_ENTRIES.filter((entry) =>
          [
            entry.label,
            entry.section,
            entry.pillar,
            entry.whatItDoes,
            entry.objective,
            entry.resultPresentation,
            entry.shortcut ?? '',
          ]
            .join(' ')
            .toLowerCase()
            .includes(q),
        );
    countEl.textContent = `Mostrando ${filtered.length} de ${MANUAL_PANEL_ENTRIES.length} controle(s).`;
    list.innerHTML = '';
    for (const entry of filtered) {
      const row = createUiElement(doc, 'div', 'calibrator-row');
      const top = createUiElement(doc, 'div', 'calibrator-row-top');
      top.appendChild(createUiElement(doc, 'strong', '', entry.label));
      top.appendChild(
        createUiElement(
          doc,
          'span',
          'pill pill-count',
          entry.shortcut ? `${entry.pillar} · ${entry.shortcut}` : entry.pillar,
        ),
      );
      row.appendChild(top);
      row.appendChild(createUiElement(doc, 'div', 'card-desc', `Onde fica: ${entry.section}`));
      row.appendChild(createUiElement(doc, 'div', 'card-desc', `O que faz: ${entry.whatItDoes}`));
      row.appendChild(createUiElement(doc, 'div', 'card-desc', `Objetivo: ${entry.objective}`));
      row.appendChild(
        createUiElement(doc, 'div', 'card-desc', `Resultado: ${entry.resultPresentation}`),
      );
      list.appendChild(row);
    }
  };

  search.addEventListener('input', () => renderEntries(search.value));
  renderEntries('');
  modal.appendChild(list);
  return modal;
}
