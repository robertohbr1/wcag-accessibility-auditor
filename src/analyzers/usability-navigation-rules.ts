import { findElementByIdInRoot, getOwnerWindow } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isHiddenFromScreenReader,
} from '../dom/element-inspector';
import { AuditIssue } from '../types/audit';

const SKIP_LINK_HINT_RE =
  /\b(pular|ir\s+para|saltar|skip|conte[uú]do|conteudo|main|content|navega[çc][ãa]o|rodap[eé])\b/i;
const NAV_TOGGLE_RE =
  /\b(menu|abrir\s+menu|fechar|toggle|hamburger|hamb[uú]rguer|expandir|recolher|close|open)\b/i;
const MAX_TOP_LEVEL_NAV_LINKS = 9;
const MAX_NESTED_NAV_DEPTH = 3;

function makeNavUsabilityIssue(
  id: string,
  ruleId: string,
  wcagCriterion: string,
  wcagLevel: 'A' | 'AA',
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
    category: 'usability',
    severity: 'warning',
    title,
    description,
    recommendation,
    selector: buildUniqueSelector(element),
    snippet: buildElementSnippet(element),
    box: getElementBoundingBox(element, win),
    elementRef: element,
  };
}

function checkBrokenInternalAnchors(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (el.tagName.toLowerCase() !== 'a' || !isElementVisible(el, win)) {
      continue;
    }
    const rawHref = (el.getAttribute('href') || '').trim();
    if (
      !rawHref.startsWith('#') ||
      rawHref.length < 2 ||
      rawHref.startsWith('#!') ||
      rawHref.startsWith('#/')
    ) {
      continue;
    }
    const linkText = (el.textContent || '').trim();
    // Skip-links já são reportados pela regra WCAG 2.4.1 skip-link-broken-target
    if (SKIP_LINK_HINT_RE.test(linkText) || el.classList.contains('skip-link')) {
      continue;
    }
    let targetId = rawHref.slice(1);
    try {
      targetId = decodeURIComponent(targetId);
    } catch {
      // Mantém literal
    }
    if (!targetId || targetId === 'top') {
      continue;
    }
    const ownerDoc = el.ownerDocument || doc;
    const target =
      findElementByIdInRoot(el, targetId, ownerDoc) ||
      ownerDoc.getElementsByName(targetId)[0] ||
      null;
    if (target) {
      continue;
    }
    issueCounter.value += 1;
    issues.push(
      makeNavUsabilityIssue(
        `ux-broken-anchor-${issueCounter.value}`,
        'usability-broken-internal-anchor',
        '2.4.4 Finalidade do Link (Em Contexto)',
        'A',
        `Âncora interna aponta para destino inexistente ("#${targetId}")`,
        `O link "${linkText || rawHref}" referencia #${targetId}, mas nenhum elemento correspondente existe no documento.`,
        `Corrija o href para um id existente ou adicione id="${targetId}" na seção de destino.`,
        el,
        win,
      ),
    );
  }
  return issues;
}

function getVisibleTextWithoutIcons(el: Element): string {
  const clone = el.cloneNode(true) as Element;
  for (const icon of Array.from(
    clone.querySelectorAll('svg, i, img, .sr-only, .visually-hidden'),
  )) {
    icon.remove();
  }
  return (clone.textContent || '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function checkIconOnlyNavigation(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (!el.matches('a[href], button, [role="button"]') || !isElementVisible(el, win)) {
      continue;
    }
    if (!el.closest('nav, [role="navigation"]') || isHiddenFromScreenReader(el, win)) {
      continue;
    }
    const hasIcon = Boolean(el.querySelector('svg, i, img'));
    const rawText = (el.textContent || '').trim();
    const textWithoutIcons = getVisibleTextWithoutIcons(el);
    const isEmojiOnly =
      !hasIcon && /^[\p{Extended_Pictographic}\uFE0F\s]+$/u.test(rawText) && rawText.length > 0;

    if (!hasIcon && !isEmojiOnly) {
      continue;
    }
    if (textWithoutIcons.length > 0 && !isEmojiOnly) {
      continue;
    }
    const ariaLabel = el.getAttribute('aria-label') || '';
    if (NAV_TOGGLE_RE.test(ariaLabel) || NAV_TOGGLE_RE.test(el.getAttribute('title') || '')) {
      continue;
    }
    issueCounter.value += 1;
    issues.push(
      makeNavUsabilityIssue(
        `ux-icon-nav-${issueCounter.value}`,
        'usability-icon-only-navigation',
        '2.4.4 Finalidade do Link (Em Contexto)',
        'A',
        'Item de navegação representado apenas por ícone sem rótulo visível',
        'Menus que usam apenas ícones obrigam o usuário a adivinhar a função de cada item, prejudicando especialmente idosos, baixa visão e deficiência cognitiva.',
        'Exiba um rótulo textual curto ao lado do ícone (ex.: "Início", "Serviços", "Ajuda") para melhorar reconhecimento imediato.',
        el,
        win,
      ),
    );
  }
  return issues;
}

function measureMaxNestedListDepth(root: Element): number {
  let maxDepth = 0;
  for (const list of Array.from(root.querySelectorAll('ul, ol'))) {
    let depth = 1;
    let cursor = list.parentElement;
    while (cursor && cursor !== root) {
      const t = cursor.tagName.toLowerCase();
      if (t === 'ul' || t === 'ol') {
        depth += 1;
      }
      cursor = cursor.parentElement;
    }
    if (depth > maxDepth) {
      maxDepth = depth;
    }
  }
  return maxDepth;
}

function checkOverloadedNavigationMenu(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const seenNavs = new Set<Element>();

  for (const nav of elements) {
    if (!nav.matches('nav, [role="navigation"]') || seenNavs.has(nav)) {
      continue;
    }
    if (!isElementVisible(nav, win) || isHiddenFromScreenReader(nav, win)) {
      continue;
    }
    const navLabel = `${nav.getAttribute('aria-label') || ''} ${nav.getAttribute('class') || ''}`;
    if (/\b(?:breadcrumb|migalha|pagina[cç][aã]o|pagination|rodap[eé]|footer)\b/i.test(navLabel)) {
      continue;
    }
    seenNavs.add(nav);

    const style = getOwnerWindow(nav, win).getComputedStyle(nav);
    if (style.display === 'none') {
      continue;
    }

    const topList = nav.querySelector(':scope > ul, :scope > div > ul');
    const topLevelCount = topList
      ? Array.from(topList.children).filter((child) => child.tagName.toLowerCase() === 'li').length
      : Array.from(nav.querySelectorAll(':scope > a[href]')).length;
    const maxDepth = measureMaxNestedListDepth(nav);

    if (topLevelCount <= MAX_TOP_LEVEL_NAV_LINKS && maxDepth <= MAX_NESTED_NAV_DEPTH) {
      continue;
    }

    const reasons: string[] = [];
    if (topLevelCount > MAX_TOP_LEVEL_NAV_LINKS) {
      reasons.push(`${topLevelCount} itens no 1º nível (recomendado ≤ ${MAX_TOP_LEVEL_NAV_LINKS})`);
    }
    if (maxDepth > MAX_NESTED_NAV_DEPTH) {
      reasons.push(
        `profundidade de ${maxDepth} níveis de submenu (recomendado ≤ ${MAX_NESTED_NAV_DEPTH})`,
      );
    }

    issueCounter.value += 1;
    issues.push(
      makeNavUsabilityIssue(
        `ux-nav-overload-${issueCounter.value}`,
        'usability-overloaded-navigation-menu',
        '2.4.5 Várias Formas',
        'AA',
        'Menu de navegação sobrecarregado ou profundo demais',
        `O menu apresenta ${reasons.join(' e ')}, dificultando varredura visual e navegação por teclado.`,
        'Consolide itens em categorias temáticas (ideal 5–9 no topo) e limite submenus a no máximo 3 níveis, apoiados por busca interna.',
        nav,
        win,
      ),
    );
  }
  return issues;
}

/**
 * Avalia usabilidade da navegação: âncoras internas quebradas, itens apenas com ícone
 * e menus com excesso de itens ou profundidade.
 */
export function analyzeUsabilityNavigationRules(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  return [
    ...checkBrokenInternalAnchors(doc, win, elements, issueCounter),
    ...checkIconOnlyNavigation(win, elements, issueCounter),
    ...checkOverloadedNavigationMenu(win, elements, issueCounter),
  ];
}
