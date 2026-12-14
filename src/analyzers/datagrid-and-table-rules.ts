import { computeAccessibleName } from '../dom/accessible-name';
import { getOwnerWindow } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isHiddenFromScreenReader,
} from '../dom/element-inspector';
import { getCachedComputedStyle } from '../dom/layout-snapshot-cache';
import { AuditIssue } from '../types/audit';

const VALID_ARIA_SORT = new Set(['ascending', 'descending', 'none', 'other']);
const SORT_HINT_RE =
  /\b(?:sort(?:able|ing)?|ordenar|ordena[cç][aã]o|crescente|decrescente|classificar)\b/i;
const PAGINATION_HINT_RE = /\b(?:paginat(?:ion|e)?|pagina[cç][aã]o|pager)\b/i;
const SCROLL_TABLE_CLASS_RE = /\b(?:table-responsive|table-scroll|overflow-x-auto)\b/i;
const VIRTUAL_GRID_CLASS_RE = /\b(?:ag-root|MuiDataGrid|p-datatable-virtual|virtual-grid)\b/i;

function checkSortableHeaders(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const el of elements) {
    if (!el.matches('th, [role="columnheader"]')) {
      continue;
    }
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }

    const rawSort = el.getAttribute('aria-sort');
    if (rawSort !== null) {
      if (!VALID_ARIA_SORT.has(rawSort.trim().toLowerCase())) {
        issueCounter.value += 1;
        issues.push({
          id: `grid-sort-${issueCounter.value}`,
          ruleId: 'datagrid-sortable-header-missing-aria-sort',
          wcagCriterion: '4.1.2 Nome, Função e Valor',
          wcagLevel: 'A',
          category: 'screen-reader',
          severity: 'warning',
          title: `Valor inválido em aria-sort="${rawSort}" no cabeçalho de tabela`,
          description:
            'O atributo aria-sort aceita apenas ascending, descending, none ou other para anunciar corretamente a ordenação.',
          recommendation:
            'Defina aria-sort="none", "ascending" ou "descending" no <th>/[role="columnheader"].',
          selector: buildUniqueSelector(el),
          snippet: buildElementSnippet(el),
          box: getElementBoundingBox(el, win),
          elementRef: el,
        });
      }
      continue;
    }

    const attrHints = `${el.className} ${el.getAttribute('data-sort') || ''} ${el.getAttribute('data-sortable') || ''}`;
    const innerControl = el.querySelector('button, a[href], [role="button"]');
    const controlHint = innerControl
      ? `${innerControl.className} ${computeAccessibleName(innerControl, doc)}`
      : '';
    const isSortable =
      el.hasAttribute('data-sort') ||
      el.hasAttribute('data-sortable') ||
      SORT_HINT_RE.test(attrHints) ||
      SORT_HINT_RE.test(controlHint);

    if (!isSortable) {
      continue;
    }

    issueCounter.value += 1;
    issues.push({
      id: `grid-sort-${issueCounter.value}`,
      ruleId: 'datagrid-sortable-header-missing-aria-sort',
      wcagCriterion: '4.1.2 Nome, Função e Valor',
      wcagLevel: 'A',
      category: 'screen-reader',
      severity: 'warning',
      title: 'Cabeçalho de tabela ordenável sem atributo aria-sort',
      description:
        'Usuários de leitores de tela não conseguem saber se a coluna está ordenada de forma crescente, decrescente ou sem ordenação ativa.',
      recommendation:
        'Adicione aria-sort="none" por padrão no <th>/[role="columnheader"] e atualize para "ascending" ou "descending" ao ordenar.',
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box: getElementBoundingBox(el, win),
      elementRef: el,
    });
  }

  return issues;
}

function checkPaginationCurrentPage(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const seen = new Set<Element>();

  for (const el of elements) {
    if (!el.matches('nav, [role="navigation"], ul, div')) {
      continue;
    }
    if (seen.has(el) || !isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }
    const hint = `${el.getAttribute('aria-label') || ''} ${el.id} ${el.className}`;
    if (!PAGINATION_HINT_RE.test(hint)) {
      continue;
    }
    if (
      el.parentElement &&
      el.parentElement.closest('nav, [role="navigation"]') &&
      el.tagName.toLowerCase() !== 'nav'
    ) {
      continue;
    }
    seen.add(el);

    const numericControls = Array.from(el.querySelectorAll('a[href], button')).filter((ctrl) => {
      const txt = (computeAccessibleName(ctrl, doc) || ctrl.textContent || '').trim();
      return /^\d+$/.test(txt);
    });
    if (numericControls.length < 2) {
      continue;
    }
    const hasCurrentPage = Boolean(el.querySelector('[aria-current="page"]'));
    if (hasCurrentPage) {
      continue;
    }

    issueCounter.value += 1;
    issues.push({
      id: `grid-page-${issueCounter.value}`,
      ruleId: 'pagination-missing-current-page',
      wcagCriterion: '1.3.1 / 4.1.2 Paginação Acessível',
      wcagLevel: 'A',
      category: 'screen-reader',
      severity: 'warning',
      title: 'Componente de paginação sem aria-current="page" na página ativa',
      description:
        'Sem aria-current="page", leitores de tela leem apenas números isolados sem indicar qual página da listagem está selecionada no momento.',
      recommendation:
        'Adicione aria-current="page" ao link ou botão correspondente à página atual na barra de paginação.',
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box: getElementBoundingBox(el, win),
      elementRef: el,
    });
  }

  return issues;
}

function checkScrollableTableContainers(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const seen = new Set<Element>();

  for (const el of elements) {
    const tag = el.tagName.toLowerCase();
    if (tag === 'html' || tag === 'body' || seen.has(el)) {
      continue;
    }
    if (!isElementVisible(el, win) || !el.querySelector(':scope > table, :scope > [role="grid"]')) {
      continue;
    }
    const style = getCachedComputedStyle(el, getOwnerWindow(el, win));
    const hasScrollStyle = style.overflowX === 'auto' || style.overflowX === 'scroll';
    const hasScrollClass = SCROLL_TABLE_CLASS_RE.test(`${el.className} ${el.id}`);
    if (!hasScrollStyle && !hasScrollClass) {
      continue;
    }
    seen.add(el);

    const tabIndex = el.getAttribute('tabindex');
    const isFocusable = tabIndex !== null && tabIndex !== '-1';
    const hasRegionName =
      (el.getAttribute('role') === 'region' || tag === 'section') &&
      Boolean(computeAccessibleName(el, doc));
    if (isFocusable && hasRegionName) {
      continue;
    }

    issueCounter.value += 1;
    issues.push({
      id: `grid-scroll-${issueCounter.value}`,
      ruleId: 'scrollable-table-not-keyboard-focusable',
      wcagCriterion: '2.1.1 Teclado',
      wcagLevel: 'A',
      category: 'keyboard',
      severity: 'warning',
      title: 'Container de tabela com rolagem horizontal sem tabindex="0" e role="region"',
      description:
        'Tabelas largas com overflow-x: auto/scroll que não recebem foco não podem ser roladas horizontalmente usando as setas do teclado.',
      recommendation:
        'Adicione tabindex="0", role="region" e aria-label descritivo (ex.: "Tabela de contratos") ao container com rolagem horizontal.',
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box: getElementBoundingBox(el, win),
      elementRef: el,
    });
  }

  return issues;
}

function checkVirtualizedGrids(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const el of elements) {
    if (!el.matches('[role="grid"], [role="treegrid"], [role="table"]')) {
      continue;
    }
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }
    const hasVirtualHint =
      el.hasAttribute('data-virtual') ||
      el.hasAttribute('data-virtualized') ||
      VIRTUAL_GRID_CLASS_RE.test(el.className) ||
      Boolean(el.querySelector('[aria-rowindex]'));
    if (!hasVirtualHint) {
      continue;
    }

    const missingRowCount = !el.hasAttribute('aria-rowcount');
    const hasColIndex = Boolean(el.querySelector('[aria-colindex]'));
    const missingColCount = hasColIndex && !el.hasAttribute('aria-colcount');
    if (!missingRowCount && !missingColCount) {
      continue;
    }

    issueCounter.value += 1;
    issues.push({
      id: `grid-virt-${issueCounter.value}`,
      ruleId: 'virtualized-grid-missing-aria-counts',
      wcagCriterion: '1.3.1 / 4.1.2 Grid Virtualizado',
      wcagLevel: 'A',
      category: 'screen-reader',
      severity: 'warning',
      title: 'Grid virtualizado sem aria-rowcount / aria-colcount declarados',
      description:
        'Em datagrids virtualizados, apenas as linhas visíveis existem no DOM; sem aria-rowcount/aria-colcount, o leitor de tela anuncia uma contagem falsa de registros.',
      recommendation:
        'Defina aria-rowcount com o total real de linhas (e aria-colcount se colunas forem virtualizadas) no elemento [role="grid"].',
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box: getElementBoundingBox(el, win),
      elementRef: el,
    });
  }

  return issues;
}

/**
 * Analisa datagrids, cabeçalhos ordenáveis (`aria-sort`), paginação (`aria-current="page"`),
 * tabelas com rolagem horizontal via teclado e grids virtualizados.
 */
export function analyzeDatagridAndTableRules(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  return [
    ...checkSortableHeaders(doc, win, elements, issueCounter),
    ...checkPaginationCurrentPage(doc, win, elements, issueCounter),
    ...checkScrollableTableContainers(doc, win, elements, issueCounter),
    ...checkVirtualizedGrids(win, elements, issueCounter),
  ];
}
