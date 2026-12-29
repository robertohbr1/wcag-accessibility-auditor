import {
  buildFormAccessibilityGallery,
  type FormGalleryEntry,
} from '../analyzers/form-gallery-analyzer';
import { createUiElement } from './panel-filter-bar';

/**
 * Renderiza o modal "Galeria de Formulários" mostrando o anúncio real de cada campo
 * e permitindo ajustes rápidos inline de `aria-label`, `autocomplete` e `inputmode`.
 */
export function buildFormGalleryModal(
  doc: Document,
  win: Window,
  onClose: () => void,
  onHighlight?: (el: Element) => void,
  onFieldEdited?: (el: Element) => void,
): HTMLElement {
  const modal = createUiElement(doc, 'section', 'calibrator-modal form-gallery-modal');
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-label', 'Galeria de Formulários e Anúncio Assistivo');

  const hdr = createUiElement(doc, 'div', 'comparison-header');
  const entries = buildFormAccessibilityGallery(doc, win);
  const errorCount = entries.filter((e) => e.status === 'error').length;
  hdr.appendChild(
    createUiElement(
      doc,
      'strong',
      '',
      `📝 Galeria de Formulários (${entries.length} campo(s)${errorCount ? ` · ${errorCount} erro(s)` : ''})`,
    ),
  );
  const closeBtn = createUiElement(doc, 'button', 'copy-btn', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Fechar galeria de formulários');
  closeBtn.addEventListener('click', onClose);
  hdr.appendChild(closeBtn);
  modal.appendChild(hdr);

  if (entries.length === 0) {
    modal.appendChild(
      createUiElement(doc, 'p', 'card-desc', 'Nenhum campo de formulário visível nesta página.'),
    );
    return modal;
  }

  const list = createUiElement(doc, 'div', 'media-gallery-list');
  const renderEntryRow = (entry: FormGalleryEntry): HTMLElement => {
    const row = createUiElement(doc, 'div', `gallery-item form-gallery-row status-${entry.status}`);
    const top = createUiElement(doc, 'div', 'comparison-header');
    top.appendChild(
      createUiElement(
        doc,
        'strong',
        '',
        `${entry.status === 'error' ? '🔴' : entry.status === 'warning' ? '🟡' : '🟢'} <${entry.tagName} type="${entry.inputType}"> ${entry.required ? '*' : ''}`,
      ),
    );
    const focusBtn = createUiElement(doc, 'button', 'copy-btn', 'Focar');
    focusBtn.type = 'button';
    focusBtn.addEventListener('click', () => onHighlight?.(entry.elementRef));
    top.appendChild(focusBtn);
    row.appendChild(top);

    const metaParts = [
      `Anúncio: "${entry.accessibleName || '(vazio)'}"`,
      entry.fieldsetLegend ? `Grupo: "${entry.fieldsetLegend}"` : '',
      entry.describedbyText ? `Dica: "${entry.describedbyText}"` : '',
      entry.issues.length > 0 ? `Alertas: ${entry.issues.join(', ')}` : '',
    ].filter(Boolean);
    row.appendChild(createUiElement(doc, 'div', 'card-desc', metaParts.join(' · ')));

    const editRow = createUiElement(doc, 'div', 'toolbar-row');
    const labelInput = createUiElement(doc, 'input', 'search-input');
    labelInput.type = 'text';
    labelInput.value = entry.elementRef.getAttribute('aria-label') || '';
    labelInput.placeholder = 'aria-label (editar)';
    labelInput.setAttribute('aria-label', `Editar aria-label de ${entry.selector}`);

    const acInput = createUiElement(doc, 'input', 'search-input');
    acInput.type = 'text';
    acInput.value = entry.autocomplete;
    acInput.placeholder = 'autocomplete';
    acInput.style.maxWidth = '120px';
    acInput.setAttribute('aria-label', `Editar autocomplete de ${entry.selector}`);

    const imInput = createUiElement(doc, 'input', 'search-input');
    imInput.type = 'text';
    imInput.value = entry.inputmode;
    imInput.placeholder = 'inputmode';
    imInput.style.maxWidth = '100px';
    imInput.setAttribute('aria-label', `Editar inputmode de ${entry.selector}`);

    const applyBtn = createUiElement(doc, 'button', 'copy-btn', 'Aplicar');
    applyBtn.type = 'button';
    applyBtn.addEventListener('click', () => {
      if (labelInput.value.trim()) {
        entry.elementRef.setAttribute('aria-label', labelInput.value.trim());
      }
      if (acInput.value.trim()) {
        entry.elementRef.setAttribute('autocomplete', acInput.value.trim());
      }
      if (imInput.value.trim()) {
        entry.elementRef.setAttribute('inputmode', imInput.value.trim());
      }
      onFieldEdited?.(entry.elementRef);
    });

    editRow.append(labelInput, acInput, imInput, applyBtn);
    row.appendChild(editRow);
    return row;
  };

  for (const entry of entries) {
    list.appendChild(renderEntryRow(entry));
  }
  modal.appendChild(list);
  return modal;
}
