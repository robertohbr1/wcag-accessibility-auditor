import { buildUniqueSelector, isInsideAuditorHost } from '../dom/element-inspector';

export interface TableCellAssociation {
  selector: string;
  rowIndex: number;
  colIndex: number;
  text: string;
  headers: Array<{ text: string; selector: string }>;
  isOrphan: boolean;
  elementRef: Element;
}

export interface TableXrayReport {
  selector: string;
  caption: string;
  rowCount: number;
  colCount: number;
  orphanCellCount: number;
  cells: TableCellAssociation[];
}

/**
 * Calcula para cada célula `<td>` os cabeçalhos `<th>` efetivamente associados
 * (suportando `headers`, `scope="col|row"`, `colspan` e `rowspan`) para o Raio-X de Tabelas.
 */
export function analyzeTableHeadersMap(doc: Document): TableXrayReport[] {
  const reports: TableXrayReport[] = [];

  for (const table of Array.from(doc.querySelectorAll('table'))) {
    if (isInsideAuditorHost(table)) {
      continue;
    }
    const rows = Array.from(table.querySelectorAll('tr'));
    if (rows.length === 0) {
      continue;
    }

    const colHeaders = new Map<number, Element[]>();
    const rowHeaders = new Map<number, Element[]>();
    const occupied: Array<Array<Element | undefined>> = [];
    const dataCells: Array<{
      el: Element;
      rowIndex: number;
      colIndex: number;
      colSpan: number;
      rowSpan: number;
    }> = [];
    let maxCol = 0;

    rows.forEach((tr, rIdx) => {
      if (!occupied[rIdx]) occupied[rIdx] = [];
      let cIdx = 0;
      for (const cell of Array.from(tr.children)) {
        const tag = cell.tagName.toLowerCase();
        if (tag !== 'td' && tag !== 'th') {
          continue;
        }
        while (occupied[rIdx][cIdx]) {
          cIdx += 1;
        }
        const colSpan = Math.max(1, parseInt(cell.getAttribute('colspan') || '1', 10) || 1);
        const rowSpan = Math.max(1, parseInt(cell.getAttribute('rowspan') || '1', 10) || 1);
        for (let r = rIdx; r < rIdx + rowSpan; r += 1) {
          if (!occupied[r]) occupied[r] = [];
          for (let c = cIdx; c < cIdx + colSpan; c += 1) {
            occupied[r][c] = cell;
            if (c + 1 > maxCol) maxCol = c + 1;
          }
        }
        if (tag === 'th') {
          const scope = (cell.getAttribute('scope') || '').toLowerCase();
          if (scope === 'row' || scope === 'rowgroup') {
            for (let r = rIdx; r < rIdx + rowSpan; r += 1) {
              const bucket = rowHeaders.get(r) ?? [];
              bucket.push(cell);
              rowHeaders.set(r, bucket);
            }
          } else {
            for (let c = cIdx; c < cIdx + colSpan; c += 1) {
              const bucket = colHeaders.get(c) ?? [];
              bucket.push(cell);
              colHeaders.set(c, bucket);
            }
          }
        } else {
          dataCells.push({ el: cell, rowIndex: rIdx, colIndex: cIdx, colSpan, rowSpan });
        }
        cIdx += colSpan;
      }
    });

    if (dataCells.length === 0) {
      continue;
    }

    const cells: TableCellAssociation[] = [];
    let orphanCellCount = 0;

    for (const item of dataCells) {
      const explicitIds = (item.el.getAttribute('headers') || '').split(/\s+/).filter(Boolean);
      const assocEls = new Set<Element>();
      if (explicitIds.length > 0) {
        for (const id of explicitIds) {
          const target = doc.getElementById(id);
          if (target) assocEls.add(target);
        }
      } else {
        for (let c = item.colIndex; c < item.colIndex + item.colSpan; c += 1) {
          for (const h of colHeaders.get(c) ?? []) assocEls.add(h);
        }
        for (const h of rowHeaders.get(item.rowIndex) ?? []) assocEls.add(h);
      }

      const headers = Array.from(assocEls).map((h) => ({
        text: (h.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60),
        selector: buildUniqueSelector(h),
      }));
      const isOrphan = headers.length === 0;
      if (isOrphan) orphanCellCount += 1;
      cells.push({
        selector: buildUniqueSelector(item.el),
        rowIndex: item.rowIndex,
        colIndex: item.colIndex,
        text: (item.el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60),
        headers,
        isOrphan,
        elementRef: item.el,
      });
    }

    reports.push({
      selector: buildUniqueSelector(table),
      caption: table.querySelector('caption')?.textContent?.trim() || '',
      rowCount: rows.length,
      colCount: maxCol,
      orphanCellCount,
      cells,
    });
  }

  return reports;
}
