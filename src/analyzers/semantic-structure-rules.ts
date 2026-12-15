import { computeAccessibleName, computeAccessibleRole } from '../dom/accessible-name';
import { findElementByIdInRoot, getOwnerWindow } from '../dom/dom-traverser';
import {
  buildUniqueSelector,
  isElementVisible,
  isHiddenFromScreenReader,
} from '../dom/element-inspector';
import { AuditIssue } from '../types/audit';
import { parseFontWeightNumber } from './color-math';
import {
  analyzeSemanticTablesMediaAndLabels,
  makeSemanticIssue,
} from './semantic-media-and-table-rules';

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
      makeSemanticIssue(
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
      makeSemanticIssue(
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
      makeSemanticIssue(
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
        makeSemanticIssue(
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
          makeSemanticIssue(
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
        makeSemanticIssue(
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
      makeSemanticIssue(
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
    ...analyzeSemanticTablesMediaAndLabels(doc, win, elements, issueCounter),
  ];
}
