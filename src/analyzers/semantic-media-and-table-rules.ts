import { computeAccessibleName, computeAccessibleRole } from '../dom/accessible-name';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isHiddenFromScreenReader,
} from '../dom/element-inspector';
import { AuditIssue } from '../types/audit';

const TEXT_IMAGE_NAME_PATTERN =
  /(banner[-_ ]?texto|text[-_ ]?img|texto[-_ ]?imagem|btn[-_ ]|botao[-_ ]|titulo[-_ ]|headline[-_ ])/i;
const LOGO_EXEMPT_PATTERN = /\b(logo|logotipo|brand|marca|bras[aã]o|emblema)\b/i;

const GENERIC_HEADING_TEXTS = new Set([
  'título',
  'titulo',
  'cabeçalho',
  'cabecalho',
  'seção',
  'secao',
  'bloco',
  'texto',
  'item',
  'outros',
  'dados',
  'informações',
  'informacoes',
  'detalhes',
  'geral',
  'heading',
  'section',
  'title',
  'details',
  'info',
]);

const GENERIC_LABEL_TEXTS = new Set([
  'campo',
  'dado',
  'dados',
  'valor',
  'entrada',
  'input',
  'label',
  'texto',
  'informações',
  'informacoes',
  'preencha',
  'digite',
  'selecione',
  'opção',
  'opcao',
]);

const NUMBERED_GENERIC_PATTERN =
  /^(?:campo|field|se[cç][aã]o|bloco|item|dado|dados|informa[cç][õo]es|informacoes|detalhes|geral|outros)(?:\s+\d+)?$/i;

/**
 * Helper compartilhado para criar achados de estrutura semântica.
 */
export function makeSemanticIssue(
  id: string,
  ruleId: string,
  wcagCriterion: string,
  wcagLevel: 'A' | 'AA',
  category: 'keyboard' | 'contrast' | 'screen-reader',
  severity: 'error' | 'warning',
  title: string,
  description: string,
  recommendation: string,
  element: Element,
  win: Window,
): AuditIssue {
  return {
    id,
    ruleId,
    wcagCriterion,
    wcagLevel,
    category,
    severity,
    title,
    description,
    recommendation,
    selector: buildUniqueSelector(element),
    snippet: buildElementSnippet(element),
    box: getElementBoundingBox(element, win),
    elementRef: element,
  };
}

function checkLayoutTableSemanticConflicts(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const table of elements) {
    if (table.tagName.toLowerCase() !== 'table') {
      continue;
    }
    if (!isElementVisible(table, win) || isHiddenFromScreenReader(table, win)) {
      continue;
    }

    const role = (table.getAttribute('role') || '').trim().toLowerCase();
    const isPresentation = role === 'presentation' || role === 'none';
    const hasDataSemantics = Boolean(table.querySelector('th, caption, thead, tfoot, td[headers]'));

    if (isPresentation && hasDataSemantics) {
      issueCounter.value += 1;
      issues.push(
        makeSemanticIssue(
          `sem-layout-table-${issueCounter.value}`,
          'layout-table-semantic-conflict',
          '1.3.1 Informações e Relações',
          'A',
          'screen-reader',
          'warning',
          'Tabela com role="presentation" contém elementos semânticos de dados (<th>/<caption>)',
          'Definir role="presentation" ou "none" remove a semântica da tabela, entrando em conflito com cabeçalhos <th> ou <caption>.',
          'Se for tabela de dados, remova role="presentation"; se for layout, remova <th>, <thead> e <caption>.',
          table,
          win,
        ),
      );
      continue;
    }

    if (!isPresentation && !hasDataSemantics) {
      const hasNestedTableOrControls = Boolean(
        table.querySelector('table, input:not([type="hidden"]), select, textarea'),
      );
      const rowCount = table.querySelectorAll('tr').length;
      if (hasNestedTableOrControls && rowCount <= 4) {
        issueCounter.value += 1;
        issues.push(
          makeSemanticIssue(
            `sem-layout-table-${issueCounter.value}`,
            'layout-table-semantic-conflict',
            '1.3.1 Informações e Relações',
            'A',
            'screen-reader',
            'warning',
            'Tabela aparente de layout/formulário sem role="presentation"',
            'Tabelas usadas apenas para diagramação com campos ou tabelas aninhadas confundem leitores de tela ao anunciar linhas e colunas.',
            'Substitua por CSS Grid/Flexbox ou adicione role="presentation" se a tabela for puramente visual.',
            table,
            win,
          ),
        );
      }
    }
  }

  return issues;
}

function checkImagesOfText(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const el of elements) {
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }
    const tag = el.tagName.toLowerCase();

    if (tag === 'img') {
      const alt = (el.getAttribute('alt') || '').replace(/\s+/g, ' ').trim();
      if (!alt) {
        continue;
      }
      const src = el.getAttribute('src') || '';
      const cls = el.getAttribute('class') || '';
      if (LOGO_EXEMPT_PATTERN.test(`${src} ${cls} ${alt}`)) {
        continue;
      }

      const words = alt.split(/\s+/).filter(Boolean).length;
      const box = getElementBoundingBox(el, win);
      const isWideTextBanner =
        words >= 12 && box.width > 0 && box.height > 0 && box.width / box.height >= 2.5;
      const hasTextImagePattern = TEXT_IMAGE_NAME_PATTERN.test(`${src} ${cls}`);

      if (!hasTextImagePattern && !isWideTextBanner) {
        continue;
      }

      issueCounter.value += 1;
      issues.push(
        makeSemanticIssue(
          `sem-img-text-${issueCounter.value}`,
          'image-of-text-suspect',
          '1.4.5 Imagens de Texto',
          'AA',
          'contrast',
          'warning',
          'Possível imagem de texto utilizada no lugar de texto HTML/CSS',
          `A imagem possui indícios de conter texto rasterizado ("${alt.slice(0, 50)}"), o que prejudica ampliação, alto contraste e seleção.`,
          'Renderize o texto com HTML e CSS reais (exceto logotipos essenciais).',
          el,
          win,
        ),
      );
      continue;
    }

    if (tag === 'svg') {
      const svgText = Array.from(el.querySelectorAll('text, tspan'))
        .map((n) => (n.textContent || '').trim())
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      const words = svgText ? svgText.split(/\s+/).length : 0;
      if (svgText.length >= 45 && words >= 7) {
        issueCounter.value += 1;
        issues.push(
          makeSemanticIssue(
            `sem-svg-text-${issueCounter.value}`,
            'image-of-text-suspect',
            '1.4.5 Imagens de Texto',
            'AA',
            'contrast',
            'warning',
            'Bloco extenso de texto renderizado dentro de <svg>',
            'Parágrafos ou avisos longos dentro de <svg> não acompanham ajuste de espaçamento de texto (1.4.12) nem fluxo responsivo.',
            'Substitua o bloco textual por elementos HTML semânticos (<p>, <h2>) estilizados via CSS.',
            el,
            win,
          ),
        );
      }
    }
  }

  return issues;
}

function checkDescriptiveHeadingsAndLabels(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const labelsByForm = new Map<Element | string, Map<string, number>>();

  for (const el of elements) {
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }
    const tag = el.tagName.toLowerCase();
    const role = computeAccessibleRole(el);
    const ownerDoc = el.ownerDocument || doc;

    if (role === 'heading') {
      const text = computeAccessibleName(el, ownerDoc).replace(/\s+/g, ' ').trim().toLowerCase();
      if (text && (GENERIC_HEADING_TEXTS.has(text) || NUMBERED_GENERIC_PATTERN.test(text))) {
        issueCounter.value += 1;
        issues.push(
          makeSemanticIssue(
            `sem-heading-desc-${issueCounter.value}`,
            'heading-or-label-not-descriptive',
            '2.4.6 Cabeçalhos e Rótulos',
            'AA',
            'screen-reader',
            'warning',
            `Cabeçalho pouco descritivo ("${text}")`,
            'Cabeçalhos genéricos não explicam o conteúdo da seção para quem navega por títulos.',
            'Escreva um título específico que resuma o tema ou tarefa da seção.',
            el,
            win,
          ),
        );
      }
      continue;
    }

    if (tag === 'label') {
      const text = (el.textContent || '')
        .replace(/[*:\s]+/g, ' ')
        .trim()
        .toLowerCase();
      if (!text) {
        continue;
      }
      if (GENERIC_LABEL_TEXTS.has(text) || NUMBERED_GENERIC_PATTERN.test(text)) {
        issueCounter.value += 1;
        issues.push(
          makeSemanticIssue(
            `sem-label-desc-${issueCounter.value}`,
            'heading-or-label-not-descriptive',
            '2.4.6 Cabeçalhos e Rótulos',
            'AA',
            'screen-reader',
            'warning',
            `Rótulo <label> genérico ("${text}")`,
            'Rótulos genéricos não esclarecem qual informação deve ser preenchida no campo.',
            'Descreva claramente o dado esperado e o formato, quando necessário.',
            el,
            win,
          ),
        );
        continue;
      }

      const form = el.closest('form');
      if (form) {
        let counts = labelsByForm.get(form);
        if (!counts) {
          counts = new Map<string, number>();
          labelsByForm.set(form, counts);
        }
        const prevCount = counts.get(text) || 0;
        counts.set(text, prevCount + 1);
        if (prevCount >= 1) {
          issueCounter.value += 1;
          issues.push(
            makeSemanticIssue(
              `sem-label-dup-${issueCounter.value}`,
              'heading-or-label-not-descriptive',
              '2.4.6 Cabeçalhos e Rótulos',
              'AA',
              'screen-reader',
              'warning',
              `Rótulo <label> duplicado no mesmo formulário ("${text}")`,
              'Dois campos distintos com exatamente o mesmo rótulo no mesmo formulário geram ambiguidade.',
              'Diferencie cada rótulo para indicar a qual item ou contexto o campo pertence.',
              el,
              win,
            ),
          );
        }
      }
    }
  }

  return issues;
}

/**
 * Avalia conflitos semânticos de tabelas de layout (1.3.1), imagens de texto (1.4.5)
 * e descritividade de cabeçalhos e rótulos (2.4.6).
 */
export function analyzeSemanticTablesMediaAndLabels(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  return [
    ...checkLayoutTableSemanticConflicts(win, elements, issueCounter),
    ...checkImagesOfText(win, elements, issueCounter),
    ...checkDescriptiveHeadingsAndLabels(doc, win, elements, issueCounter),
  ];
}
