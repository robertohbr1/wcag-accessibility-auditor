import type { PagePaletteMatrixReport, PaletteMatrixCell } from '../analyzers/page-palette-matrix';
import { createUiElement } from './panel-filter-bar';

const LEVEL_LABELS: Record<PaletteMatrixCell['level'], string> = {
  AAA: 'AAA',
  AA: 'AA',
  'AA-large': 'AAg',
  fail: '✗',
};

/**
 * Constrói o modal interativo com a matriz cruzada de contraste (WCAG 2.2 + APCA)
 * entre as cores de texto e fundo extraídas automaticamente da página.
 */
export function buildPaletteMatrixModal(
  doc: Document,
  matrix: PagePaletteMatrixReport,
  onClose: () => void,
): HTMLElement {
  let onlyFailed = false;

  const backdrop = createUiElement(doc, 'div', 'shortcuts-modal-backdrop palette-matrix-backdrop');
  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) {
      onClose();
    }
  });

  const modal = createUiElement(doc, 'div', 'shortcuts-modal palette-matrix-modal');
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', 'Matriz de Contraste da Paleta de Cores');

  const header = createUiElement(doc, 'div', 'shortcuts-modal-header');
  header.appendChild(createUiElement(doc, 'h3', '', 'Matriz Visual da Paleta (WCAG + APCA)'));
  const closeBtn = createUiElement(doc, 'button', 'icon-btn', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Fechar matriz de paleta');
  closeBtn.setAttribute('data-focus-key', 'palette-matrix-close');
  closeBtn.addEventListener('click', onClose);
  header.appendChild(closeBtn);
  modal.appendChild(header);

  const toolbar = createUiElement(doc, 'div', 'palette-matrix-toolbar');
  const summary = createUiElement(
    doc,
    'span',
    'palette-matrix-summary',
    `${matrix.totalPairs} combinações · ${matrix.passedAAACount} AAA · ${matrix.passedAACount} AA+ · ${matrix.failedCount} reprovadas`,
  );
  const filterBtn = createUiElement(doc, 'button', 'copy-btn', 'Mostrar só reprovados');
  filterBtn.type = 'button';
  filterBtn.setAttribute('aria-pressed', 'false');
  toolbar.append(summary, filterBtn);
  modal.appendChild(toolbar);

  const gridWrap = createUiElement(doc, 'div', 'palette-matrix-wrap');
  modal.appendChild(gridWrap);

  const cellMap = new Map<string, PaletteMatrixCell>();
  for (const cell of matrix.cells) {
    cellMap.set(`${cell.fgHex}|${cell.bgHex}`, cell);
  }

  const renderGrid = (): void => {
    gridWrap.innerHTML = '';
    const table = createUiElement(doc, 'table', 'palette-matrix-table');
    const thead = createUiElement(doc, 'thead', '');
    const headRow = createUiElement(doc, 'tr', '');
    headRow.appendChild(createUiElement(doc, 'th', '', 'Texto \\ Fundo'));
    for (const bg of matrix.backgrounds) {
      const th = createUiElement(doc, 'th', 'palette-swatch-head');
      const dot = createUiElement(doc, 'span', 'palette-swatch-dot');
      dot.style.backgroundColor = bg.hex;
      th.append(dot, createUiElement(doc, 'span', '', bg.hex));
      headRow.appendChild(th);
    }
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = createUiElement(doc, 'tbody', '');
    for (const fg of matrix.foregrounds) {
      const row = createUiElement(doc, 'tr', '');
      const rowHead = createUiElement(doc, 'th', 'palette-swatch-head');
      const dot = createUiElement(doc, 'span', 'palette-swatch-dot');
      dot.style.backgroundColor = fg.hex;
      rowHead.append(dot, createUiElement(doc, 'span', '', fg.hex));
      row.appendChild(rowHead);

      for (const bg of matrix.backgrounds) {
        const cell = cellMap.get(`${fg.hex}|${bg.hex}`);
        const td = createUiElement(
          doc,
          'td',
          `palette-cell palette-level-${cell?.level ?? 'fail'}`,
        );
        if (!cell || (onlyFailed && (cell.level === 'AA' || cell.level === 'AAA'))) {
          td.classList.add('palette-cell-dimmed');
          td.textContent = '—';
        } else {
          const preview = createUiElement(doc, 'div', 'palette-cell-preview', 'Aa');
          preview.style.color = cell.fgHex;
          preview.style.backgroundColor = cell.bgHex;
          const badge = createUiElement(
            doc,
            'span',
            'palette-cell-badge',
            `${LEVEL_LABELS[cell.level]} ${cell.wcagRatio}:1`,
          );
          const apca = createUiElement(doc, 'span', 'palette-cell-apca', `Lc ${cell.apcaLc}`);
          td.title = `Texto ${cell.fgHex} em ${cell.bgHex}: ${cell.wcagRatio}:1 (${LEVEL_LABELS[cell.level]}) · APCA Lc ${cell.apcaLc}`;
          td.append(preview, badge, apca);
        }
        row.appendChild(td);
      }
      tbody.appendChild(row);
    }
    table.appendChild(tbody);
    gridWrap.appendChild(table);
  };

  filterBtn.addEventListener('click', () => {
    onlyFailed = !onlyFailed;
    filterBtn.setAttribute('aria-pressed', String(onlyFailed));
    filterBtn.textContent = onlyFailed ? 'Mostrar todas' : 'Mostrar só reprovados';
    renderGrid();
  });

  renderGrid();
  backdrop.appendChild(modal);
  return backdrop;
}
