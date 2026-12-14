import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isHiddenFromScreenReader,
} from '../dom/element-inspector';
import { AuditIssue } from '../types/audit';

const TEXT_BLOCK_SELECTOR = 'p, li, blockquote, dd, td, h2, h3, h4, h5, h6';

const STRONG_ENGLISH_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'your',
  'please',
  'click',
  'here',
  'terms',
  'privacy',
  'policy',
  'rights',
  'reserved',
  'powered',
  'read',
  'more',
  'about',
  'welcome',
  'submit',
  'enter',
  'password',
  'username',
  'settings',
  'account',
  'continue',
  'cancel',
  'learn',
  'full',
  'report',
  'next',
  'previous',
  'this',
  'that',
  'from',
  'into',
  'all',
  'our',
  'you',
  'are',
  'have',
  'will',
  'page',
  'not',
  'found',
  'loading',
  'search',
]);

const ENGLISH_SUPPORTING_WORDS = new Set([
  'to',
  'of',
  'in',
  'on',
  'at',
  'by',
  'is',
  'be',
  'as',
  'an',
  'or',
  'if',
  'we',
  'it',
  'my',
  'no',
  'yes',
  'new',
  'old',
  'data',
  'user',
  'name',
  'form',
  'save',
  'help',
  'back',
  'home',
  'menu',
  'view',
  'open',
  'close',
  'send',
  'file',
  'list',
  'only',
  'now',
  'see',
  'use',
  'service',
  'services',
  'access',
  'support',
  'system',
  'portal',
  'update',
  'profile',
  'sign',
  'out',
  'log',
]);

const STRONG_PORTUGUESE_WORDS = new Set([
  'para',
  'com',
  'você',
  'voce',
  'clique',
  'aqui',
  'política',
  'politica',
  'privacidade',
  'serviços',
  'servicos',
  'página',
  'pagina',
  'acessibilidade',
  'conteúdo',
  'conteudo',
  'todos',
  'direitos',
  'reservados',
  'obrigatório',
  'obrigatorio',
  'enviar',
  'formulário',
  'formulario',
  'entrar',
  'sair',
  'usuário',
  'usuario',
  'sistema',
  'relatório',
  'relatorio',
  'bem-vindo',
  'saiba',
  'mais',
  'sobre',
]);

const PORTUGUESE_SUPPORTING_WORDS = new Set([
  'de',
  'da',
  'do',
  'das',
  'dos',
  'em',
  'na',
  'no',
  'os',
  'as',
  'um',
  'uma',
  'por',
  'que',
  'seu',
  'sua',
  'seus',
  'suas',
  'ao',
  'aos',
  'não',
  'nao',
  'sim',
  'ver',
  'abrir',
  'fechar',
  'buscar',
  'dados',
  'ajuda',
]);

function extractOwnLanguageText(el: Element, primaryPrefix: string): string {
  const parts: string[] = [];
  const walk = (node: Node): void => {
    if (node.nodeType === 3) {
      parts.push(node.textContent || '');
      return;
    }
    if (node.nodeType !== 1) {
      return;
    }
    const childEl = node as Element;
    if (childEl !== el) {
      const childLang = (childEl.getAttribute('lang') || '').trim().toLowerCase();
      if (childLang && !childLang.startsWith(primaryPrefix)) {
        return;
      }
      if (childEl.getAttribute('aria-hidden') === 'true') {
        return;
      }
    }
    for (const child of Array.from(node.childNodes)) {
      walk(child);
    }
  };
  walk(el);
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

function findForeignSpan(
  text: string,
  strongSet: Set<string>,
  supportingSet: Set<string>,
): string | null {
  const tokens = text
    .toLowerCase()
    .split(/[^a-záéíóúâêôãõç-]+/i)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);

  let run: string[] = [];
  let strongCount = 0;

  const flushRun = (): string | null => {
    if (run.length >= 4 && strongCount >= 2) {
      return run.slice(0, 8).join(' ');
    }
    run = [];
    strongCount = 0;
    return null;
  };

  for (const token of tokens) {
    if (strongSet.has(token)) {
      run.push(token);
      strongCount += 1;
    } else if (supportingSet.has(token)) {
      run.push(token);
    } else {
      const hit = flushRun();
      if (hit) {
        return hit;
      }
    }
  }
  return flushRun();
}

/**
 * Detecta trechos contíguos em idioma estrangeiro sem atributo `lang` específico (WCAG 3.1.2).
 */
export function analyzeLanguageOfPartsRules(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const htmlLang = (doc.documentElement.getAttribute('lang') || '').trim().toLowerCase();
  if (!htmlLang) {
    return [];
  }

  const isPt = htmlLang.startsWith('pt');
  const isEn = htmlLang.startsWith('en');
  if (!isPt && !isEn) {
    return [];
  }

  const primaryPrefix = isPt ? 'pt' : 'en';
  const expectedLangTag = isPt ? 'en' : 'pt-BR';
  const strongSet = isPt ? STRONG_ENGLISH_WORDS : STRONG_PORTUGUESE_WORDS;
  const supportingSet = isPt ? ENGLISH_SUPPORTING_WORDS : PORTUGUESE_SUPPORTING_WORDS;
  const issues: AuditIssue[] = [];

  for (const el of elements) {
    if (!el.matches(TEXT_BLOCK_SELECTOR)) {
      continue;
    }
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }
    let cursor: Element | null = el;
    let insideForeignAncestor = false;
    while (cursor && cursor.tagName.toLowerCase() !== 'html') {
      const lang = (cursor.getAttribute('lang') || '').trim().toLowerCase();
      if (lang && !lang.startsWith(primaryPrefix)) {
        insideForeignAncestor = true;
        break;
      }
      cursor = cursor.parentElement;
    }
    if (insideForeignAncestor) {
      continue;
    }
    const text = extractOwnLanguageText(el, primaryPrefix);
    if (text.length < 18) {
      continue;
    }

    const matchedSpan = findForeignSpan(text, strongSet, supportingSet);
    if (!matchedSpan) {
      continue;
    }

    issueCounter.value += 1;
    issues.push({
      id: `lang-part-${issueCounter.value}`,
      ruleId: 'inline-foreign-language-unmarked',
      wcagCriterion: '3.1.2 Idioma de Partes',
      wcagLevel: 'AA',
      category: 'screen-reader',
      severity: 'warning',
      title: `Trecho em outro idioma sem marcação lang="${expectedLangTag}" ("${matchedSpan}")`,
      description: `A página declara lang="${htmlLang}", mas contém frase aparente em outro idioma ("${matchedSpan}") sem atributo lang específico.`,
      recommendation: `Envolva o trecho estrangeiro com <span lang="${expectedLangTag}">...</span> para que o leitor de tela ajuste a pronúncia corretamente.`,
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box: getElementBoundingBox(el, win),
      elementRef: el,
    });
  }

  return issues;
}
