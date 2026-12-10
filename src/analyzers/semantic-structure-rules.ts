import { computeAccessibleName, computeAccessibleRole } from '../dom/accessible-name';
import { findElementByIdInRoot, getOwnerWindow } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isHiddenFromScreenReader,
} from '../dom/element-inspector';
import { AuditIssue } from '../types/audit';
import { parseFontWeightNumber } from './color-math';

const SKIP_LINK_HINT_PATTERN =
  /\b(pular|ir\s+para|saltar|skip|conte[uú]do|conteudo|main|content|navega[çc][ãa]o|rodap[eé])\b/i;

const LIST_CUSTOM_ROLES = new Set([
  'presentation',
  'none',
  'tablist',
  'menu',
  'menubar',
  'tree',
  'listbox',
  'radiogroup',
  'toolbar',
]);

const FAKE_LIST_ITEM_PATTERN = /^(?:[•●○▪▫■□‣⁃◦–—-]|\*(?!\*)|\d{1,2}[.)])\s+\S/u;
const FAKE_HEADING_EXCLUDED_ANCESTORS =
  'h1, h2, h3, h4, h5, h6, [role="heading"], button, a, th, label, legend, caption, nav';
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
  'heading',
  'section',
  'title',
]);

const GENERIC_LABEL_TEXTS = new Set([
  'campo',
  'dado',
  'valor',
  'entrada',
  'input',
  'label',
  'texto',
  'preencha',
  'digite',
  'selecione',
  'opção',
  'opcao',
]);

function makeIssue(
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

function isHiddenDisplayOrVisibility(element: Element, win: Window): boolean {
  const style = getOwnerWindow(element, win).getComputedStyle(element);
  return style.display === 'none' || style.visibility === 'hidden';
}

function checkSkipLinkTargets(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const el of elements) {
    if (el.tagName.toLowerCase() !== 'a') {
      continue;
    }
    const rawHref = (el.getAttribute('href') || '').trim();
    if (!rawHref.startsWith('#') || rawHref.length < 2) {
      continue;
    }
    if (isHiddenDisplayOrVisibility(el, win) || el.closest('[aria-hidden="true"]')) {
      continue;
    }

    const ownerDoc = el.ownerDocument || doc;
    const text = computeAccessibleName(el, ownerDoc);
    const isSkipCandidate = SKIP_LINK_HINT_PATTERN.test(text) || el.classList.contains('skip-link');
    if (!isSkipCandidate) {
      continue;
    }

    let targetId = rawHref.slice(1);
    try {
      targetId = decodeURIComponent(targetId);
    } catch {
      // Mantém identificador literal caso não seja URI válida
    }

    const target = findElementByIdInRoot(el, targetId, ownerDoc);
    const isTargetValid = Boolean(target && !isHiddenDisplayOrVisibility(target, win));
    if (isTargetValid) {
      continue;
    }

    issueCounter.value += 1;
    issues.push(
      makeIssue(
        `sem-skip-target-${issueCounter.value}`,
        'skip-link-broken-target',
        '2.4.1 Ignorar Blocos',
        'A',
        'keyboard',
        'error',
        `Link de salto aponta para alvo inexistente ou oculto ("#${targetId}")`,
        target
          ? `O elemento #${targetId} está oculto (display: none / visibility: hidden), impedindo que o foco salte para o conteúdo.`
          : `Nenhum elemento com id="${targetId}" foi encontrado no documento para receber o salto de teclado.`,
        `Garanta que exista um elemento visível com id="${targetId}" (ex.: <main id="${targetId}" tabindex="-1">).`,
        el,
        win,
      ),
    );
  }

  return issues;
}

function checkDuplicateAccessKeys(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const firstByKey = new Map<string, Element>();

  for (const el of elements) {
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }
    const rawKey = (el.getAttribute('accesskey') || '').trim().toLowerCase();
    if (!rawKey) {
      continue;
    }

    const first = firstByKey.get(rawKey);
    if (!first) {
      firstByKey.set(rawKey, el);
      continue;
    }

    issueCounter.value += 1;
    issues.push(
      makeIssue(
        `sem-accesskey-${issueCounter.value}`,
        'duplicate-accesskey',
        '2.1.1 / 2.4.1 Atalhos de Teclado',
        'A',
        'keyboard',
        'error',
        `Atributo accesskey="${rawKey}" duplicado na página`,
        `O mesmo atalho accesskey="${rawKey}" já está atribuído a ${buildUniqueSelector(first)}, causando conflito de navegação.`,
        'Defina valores únicos para cada accesskey ou remova atalhos conflitantes.',
        el,
        win,
      ),
    );
  }

  return issues;
}

function checkListInvalidChildren(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const el of elements) {
    const tag = el.tagName.toLowerCase();
    if (tag !== 'ul' && tag !== 'ol') {
      continue;
    }
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }
    const role = (el.getAttribute('role') || '').trim().toLowerCase();
    if (role && LIST_CUSTOM_ROLES.has(role)) {
      continue;
    }

    const invalidChildren = Array.from(el.children).filter((child) => {
      const cTag = child.tagName.toLowerCase();
      return cTag !== 'li' && cTag !== 'script' && cTag !== 'template';
    });

    if (invalidChildren.length === 0) {
      continue;
    }

    const badTags = Array.from(
      new Set(invalidChildren.map((c) => `<${c.tagName.toLowerCase()}>`)),
    ).join(', ');
    issueCounter.value += 1;
    issues.push(
      makeIssue(
        `sem-list-child-${issueCounter.value}`,
        'list-invalid-children',
        '1.3.1 Informações e Relações',
        'A',
        'screen-reader',
        'error',
        `Lista <${tag}> contém filhos diretos inválidos (${badTags})`,
        'Listas HTML devem conter apenas elementos <li> como filhos diretos para que leitores de tela contem e naveguem os itens corretamente.',
        'Mova ou envolva os filhos diretos inválidos dentro de elementos <li>.',
        el,
        win,
      ),
    );
  }

  return issues;
}

function checkFakeLists(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const flaggedContainers = new Set<Element>();

  for (const el of elements) {
    const tag = el.tagName.toLowerCase();
    if (tag !== 'p' && tag !== 'div') {
      continue;
    }
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }
    if (el.closest('ul, ol, [role="list"]') || el.querySelector('ul, ol')) {
      continue;
    }

    const lines = (el.innerHTML || '')
      .split(/<br\s*\/?>|\r?\n/i)
      .map((chunk) =>
        chunk
          .replace(/<[^>]+>/g, '')
          .replace(/\s+/g, ' ')
          .trim(),
      )
      .filter(Boolean);

    const bulletLines = lines.filter((line) => FAKE_LIST_ITEM_PATTERN.test(line));
    if (bulletLines.length >= 3) {
      flaggedContainers.add(el);
      issueCounter.value += 1;
      issues.push(
        makeIssue(
          `sem-fake-list-${issueCounter.value}`,
          'fake-list-detected',
          '1.3.1 Informações e Relações',
          'A',
          'screen-reader',
          'warning',
          `Lista simulada em <${tag}> (${bulletLines.length} itens com marcadores manuais)`,
          'Marcadores visuais separados por <br> ou texto não são anunciados como lista por leitores de tela.',
          'Converta os itens em uma lista semântica <ul><li>...</li></ul> ou <ol>.',
          el,
          win,
        ),
      );
    }
  }

  // Também detecta 3+ parágrafos/divs irmãos consecutivos iniciando com marcador
  const checkedParents = new Set<Element>();
  for (const el of elements) {
    const parent = el.parentElement;
    if (!parent || checkedParents.has(parent) || parent.closest('ul, ol, [role="list"]')) {
      continue;
    }
    checkedParents.add(parent);

    let run: Element[] = [];
    for (const child of Array.from(parent.children)) {
      const cTag = child.tagName.toLowerCase();
      const text = (child.textContent || '').replace(/\s+/g, ' ').trim();
      const isBulletSibling =
        (cTag === 'p' || cTag === 'div') &&
        !flaggedContainers.has(child) &&
        isElementVisible(child, win) &&
        !isHiddenFromScreenReader(child, win) &&
        FAKE_LIST_ITEM_PATTERN.test(text);

      if (isBulletSibling) {
        run.push(child);
        continue;
      }

      if (run.length >= 3) {
        issueCounter.value += 1;
        issues.push(
          makeIssue(
            `sem-fake-list-run-${issueCounter.value}`,
            'fake-list-detected',
            '1.3.1 Informações e Relações',
            'A',
            'screen-reader',
            'warning',
            `Sequência de ${run.length} blocos simulando lista sem <ul>/<ol>`,
            'Parágrafos consecutivos iniciados por marcadores ou números formam uma lista visual sem semântica de lista.',
            'Substitua a sequência de blocos por uma lista HTML <ul> ou <ol>.',
            run[0],
            win,
          ),
        );
      }
      run = [];
    }

    if (run.length >= 3) {
      issueCounter.value += 1;
      issues.push(
        makeIssue(
          `sem-fake-list-run-${issueCounter.value}`,
          'fake-list-detected',
          '1.3.1 Informações e Relações',
          'A',
          'screen-reader',
          'warning',
          `Sequência de ${run.length} blocos simulando lista sem <ul>/<ol>`,
          'Parágrafos consecutivos iniciados por marcadores ou números formam uma lista visual sem semântica de lista.',
          'Substitua a sequência de blocos por uma lista HTML <ul> ou <ol>.',
          run[0],
          win,
        ),
      );
    }
  }

  return issues;
}

function checkFakeHeadings(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const bodyFontSizeRaw = doc.body
    ? parseFloat(getOwnerWindow(doc.body, win).getComputedStyle(doc.body).fontSize || '')
    : NaN;
  const baseFontSize = Number.isNaN(bodyFontSizeRaw) || bodyFontSizeRaw <= 0 ? 16 : bodyFontSizeRaw;

  for (const el of elements) {
    const tag = el.tagName.toLowerCase();
    if (tag !== 'p' && tag !== 'div' && tag !== 'span' && tag !== 'strong' && tag !== 'b') {
      continue;
    }
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }
    if (
      el.closest(FAKE_HEADING_EXCLUDED_ANCESTORS) ||
      el.querySelector('h1,h2,h3,h4,h5,h6,p,div,ul,ol,table')
    ) {
      continue;
    }
    if (computeAccessibleRole(el) === 'heading') {
      continue;
    }

    const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (text.length < 3 || text.length > 90 || /[.,;]$/.test(text)) {
      continue;
    }

    const style = getOwnerWindow(el, win).getComputedStyle(el);
    const fontSizePx = parseFloat(style.fontSize || '');
    if (Number.isNaN(fontSizePx) || fontSizePx <= 0) {
      continue;
    }
    const fontWeight = parseFontWeightNumber(style.fontWeight);
    const looksLikeHeading =
      ((fontSizePx >= 20 && fontWeight >= 600) || fontSizePx >= 24) &&
      fontSizePx >= baseFontSize * 1.25;

    if (!looksLikeHeading) {
      continue;
    }

    issueCounter.value += 1;
    issues.push(
      makeIssue(
        `sem-fake-heading-${issueCounter.value}`,
        'fake-heading-detected',
        '1.3.1 Informações e Relações',
        'A',
        'screen-reader',
        'warning',
        `Falso cabeçalho detectado em <${tag}> (${fontSizePx.toFixed(0)}px, peso ${fontWeight})`,
        `O texto "${text.slice(0, 45)}" possui destaque visual de título, mas não usa uma tag <h1>–<h6>.`,
        'Substitua por uma tag semântica <h2>–<h6> respeitando a hierarquia da página.',
        el,
        win,
      ),
    );
  }

  return issues;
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
        makeIssue(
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
          makeIssue(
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
        makeIssue(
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
          makeIssue(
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
      if (text && GENERIC_HEADING_TEXTS.has(text)) {
        issueCounter.value += 1;
        issues.push(
          makeIssue(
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
      if (GENERIC_LABEL_TEXTS.has(text)) {
        issueCounter.value += 1;
        issues.push(
          makeIssue(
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
            makeIssue(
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
 * Avalia integridade de skip links e accesskeys (2.4.1 / 2.1.1), listas/títulos/tabelas semânticas (1.3.1),
 * imagens de texto (1.4.5) e descritividade de cabeçalhos e rótulos (2.4.6).
 */
export function analyzeSemanticStructureRules(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  return [
    ...checkSkipLinkTargets(doc, win, elements, issueCounter),
    ...checkDuplicateAccessKeys(win, elements, issueCounter),
    ...checkListInvalidChildren(win, elements, issueCounter),
    ...checkFakeLists(win, elements, issueCounter),
    ...checkFakeHeadings(doc, win, elements, issueCounter),
    ...checkLayoutTableSemanticConflicts(win, elements, issueCounter),
    ...checkImagesOfText(win, elements, issueCounter),
    ...checkDescriptiveHeadingsAndLabels(doc, win, elements, issueCounter),
  ];
}
