import { analyzeTableHeadersMap } from '../analyzers/table-xray-analyzer';
import { createUiElement } from './panel-filter-bar';

/**
 * Renderiza o modal "Raio-X de Tabelas" listando a associação real entre `<td>` e `<th>`
 * (destacando células órfãs e permitindo focar os cabeçalhos associados na página).
 */
export function buildTableXrayModal(
  doc: Document,
  onClose: () => void,
  onInspectCell?: (cellEl: Element, headerSelectors: string[]) => void,
): HTMLElement {
  const modal = createUiElement(doc, 'section', 'calibrator-modal table-xray-modal');
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-label', 'Raio-X de Tabelas e Cabeçalhos');

  const tables = analyzeTableHeadersMap(doc);
  const totalOrphans = tables.reduce((sum, t) => sum + t.orphanCellCount, 0);

  const hdr = createUiElement(doc, 'div', 'comparison-header');
  hdr.appendChild(
    createUiElement(
      doc,
      'strong',
      '',
      `📊 Raio-X de Tabelas (${tables.length} tabela(s) · ${totalOrphans} célula(s) órfã(s))`,
    ),
  );
  const closeBtn = createUiElement(doc, 'button', 'copy-btn', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Fechar Raio-X de tabelas');
  closeBtn.addEventListener('click', onClose);
  hdr.appendChild(closeBtn);
  modal.appendChild(hdr);

  if (tables.length === 0) {
    modal.appendChild(
      createUiElement(doc, 'p', 'card-desc', 'Nenhuma tabela com células de dados encontrada.'),
    );
    return modal;
  }

  for (const tbl of tables) {
    const section = createUiElement(doc, 'div', 'gallery-item');
    section.appendChild(
      createUiElement(
        doc,
        'strong',
        '',
        `${tbl.caption || tbl.selector} — ${tbl.rowCount}×${tbl.colCount} (${tbl.orphanCellCount} órfã(s))`,
      ),
    );
    const list = createUiElement(doc, 'div', 'xray-cells-list');
    for (const cell of tbl.cells.slice(0, 40)) {
      const btn = createUiElement(
        doc,
        'button',
        `copy-btn xray-cell-btn ${cell.isOrphan ? 'xray-orphan' : ''}`,
        cell.isOrphan
          ? `L${cell.rowIndex + 1}C${cell.colIndex + 1} "${cell.text}" → sem <th>`
          : `L${cell.rowIndex + 1}C${cell.colIndex + 1} "${cell.text}" → [${cell.headers.map((h) => h.text).join(', ')}]`,
      );
      btn.type = 'button';
      btn.addEventListener('click', () =>
        onInspectCell?.(
          cell.elementRef,
          cell.headers.map((h) => h.selector),
        ),
      );
      list.appendChild(btn);
    }
    section.appendChild(list);
    modal.appendChild(section);
  }

  return modal;
}
