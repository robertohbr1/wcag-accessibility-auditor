import { computeAccessibleName } from '../dom/accessible-name';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isHiddenFromScreenReader,
} from '../dom/element-inspector';
import { AuditIssue, AuditRunOptions } from '../types/audit';

const LOADING_SELECTOR =
  '.spinner, .loading, .loader, .skeleton, [class*="spinner" i], [class*="skeleton" i], [class*="loading-indicator" i], [role="progressbar"]';

const SEARCH_HINT_RE = /\b(busca|buscar|pesquisa|pesquisar|search|procurar)\b/i;
const LOCAL_TABLE_FILTER_RE =
  /(?:filtrar\s+tabela|filtrar\s+lista|filter\s+rows|filtrar\s+registros)/i;

function checkRichTextEditors(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const seen = new Set<Element>();

  for (const el of elements) {
    if (!el.hasAttribute('contenteditable')) {
      continue;
    }
    const rawVal = (el.getAttribute('contenteditable') || '').trim().toLowerCase();
    if (rawVal !== '' && rawVal !== 'true' && rawVal !== 'plaintext-only') {
      continue;
    }
    if (el.parentElement?.closest('[contenteditable="true"], [contenteditable=""]')) {
      continue;
    }
    if (seen.has(el)) {
      continue;
    }
    seen.add(el);

    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }

    const role = (el.getAttribute('role') || '').toLowerCase();
    const hasTextboxRole = role === 'textbox' || role === 'combobox' || role === 'searchbox';
    const accName = computeAccessibleName(el, doc).trim();
    const box = getElementBoundingBox(el, win);
    const isLikelyMultiline =
      box.height >= 48 ||
      Boolean(el.querySelector('p, div, br')) ||
      /\b(?:ql-editor|ProseMirror|ck-editor__editable|tox-edit-area)\b/.test(el.className || '');
    const hasMultilineAttr = el.getAttribute('aria-multiline') === 'true';

    if (hasTextboxRole && accName && (!isLikelyMultiline || hasMultilineAttr)) {
      continue;
    }

    issueCounter.value += 1;
    issues.push({
      id: `richtext-${issueCounter.value}`,
      ruleId: 'rich-text-editor-missing-semantics',
      wcagCriterion: '4.1.2 / 1.3.1 Editor de Texto Rico',
      wcagLevel: 'A',
      category: 'screen-reader',
      severity: 'error',
      title: 'Editor contenteditable sem role="textbox", nome acessível ou aria-multiline',
      description:
        'Campos editáveis criados com contenteditable="true" sem role="textbox" e aria-label/aria-labelledby não anunciam papel nem rótulo corretos no leitor de tela.',
      recommendation:
        'Defina role="textbox", aria-multiline="true" e aria-label (ou aria-labelledby apontando para o título do campo) no elemento contenteditable.',
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box,
      elementRef: el,
    });
  }

  return issues;
}

function hasLiveOrBusyAncestor(el: Element): boolean {
  return Boolean(
    el.closest(
      '[role="status"], [role="alert"], [aria-live="polite"], [aria-live="assertive"], [aria-busy="true"]',
    ),
  );
}

function checkLoadingIndicators(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const reportedRoots = new Set<Element>();

  for (const el of elements) {
    if (!el.matches(LOADING_SELECTOR)) {
      continue;
    }
    const parentLoader = el.parentElement?.closest(LOADING_SELECTOR);
    if (parentLoader && reportedRoots.has(parentLoader)) {
      continue;
    }
    const groupContainer = el.parentElement || el;
    if (reportedRoots.has(groupContainer) && !el.matches('[role="progressbar"]')) {
      continue;
    }

    if (!isElementVisible(el, win)) {
      continue;
    }

    // Padrão recomendado: spinner decorativo (aria-hidden) acompanhado de container com aria-busy/live region
    if (isHiddenFromScreenReader(el, win)) {
      if (
        hasLiveOrBusyAncestor(el) ||
        el.parentElement?.querySelector('[role="status"], [aria-live]')
      ) {
        continue;
      }
      continue;
    }

    if (el.getAttribute('role') === 'progressbar') {
      const hasName = Boolean(computeAccessibleName(el, doc).trim());
      if (hasName || hasLiveOrBusyAncestor(el)) {
        continue;
      }
    } else {
      if (hasLiveOrBusyAncestor(el)) {
        continue;
      }
      const textInside = (el.textContent || '').trim();
      const hasStatusRole =
        el.getAttribute('role') === 'status' ||
        el.getAttribute('role') === 'alert' ||
        el.hasAttribute('aria-live');
      if (hasStatusRole && (textInside || computeAccessibleName(el, doc).trim())) {
        continue;
      }
    }

    reportedRoots.add(el);
    reportedRoots.add(groupContainer);
    issueCounter.value += 1;
    issues.push({
      id: `loading-a11y-${issueCounter.value}`,
      ruleId: 'loading-indicator-not-announced',
      wcagCriterion: '4.1.3 Mensagens de Status',
      wcagLevel: 'AA',
      category: 'screen-reader',
      severity: 'warning',
      title: 'Indicador de carregamento (spinner/skeleton/progressbar) sem anúncio acessível',
      description:
        'Spinners e placeholders skeleton apenas visuais não avisam usuários de leitores de tela que a página ou tabela está carregando dados.',
      recommendation:
        'Adicione role="status" com texto acessível (ex.: <span class="sr-only">Carregando resultados...</span>) ou aria-busy="true" no container atualizado e aria-label no progressbar.',
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box: getElementBoundingBox(el, win),
      elementRef: el,
    });
  }

  return issues;
}

function checkPortalSearchLandmark(
  doc: Document,
  win: Window,
  elements: Element[],
  options: AuditRunOptions | undefined,
  issueCounter: { value: number },
): AuditIssue[] {
  if (options?.scopeRoot) {
    return [];
  }
  const issues: AuditIssue[] = [];
  const seenTargets = new Set<Element>();

  for (const el of elements) {
    if (el.tagName.toLowerCase() !== 'input') {
      continue;
    }
    const inputType = (el.getAttribute('type') || 'text').toLowerCase();
    if (inputType !== 'search' && inputType !== 'text') {
      continue;
    }
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }

    const hintStr = [
      el.getAttribute('name') || '',
      el.id || '',
      el.getAttribute('placeholder') || '',
      el.getAttribute('aria-label') || '',
      computeAccessibleName(el, doc),
    ].join(' ');

    if (LOCAL_TABLE_FILTER_RE.test(hintStr)) {
      continue;
    }

    const inGlobalRegion = Boolean(el.closest('header, nav, [role="banner"], [role="navigation"]'));
    const looksLikeSearch =
      inputType === 'search' || (inGlobalRegion && SEARCH_HINT_RE.test(hintStr));
    if (!looksLikeSearch) {
      continue;
    }

    if (el.closest('search, [role="search"]')) {
      continue;
    }

    const target = el.closest('form') || el;
    if (seenTargets.has(target)) {
      continue;
    }
    seenTargets.add(target);

    issueCounter.value += 1;
    issues.push({
      id: `portal-search-${issueCounter.value}`,
      ruleId: 'portal-search-missing-landmark',
      wcagCriterion: '1.3.1 / 2.4.1 Região de Busca',
      wcagLevel: 'A',
      category: 'screen-reader',
      severity: 'warning',
      title: 'Busca do portal/intranet fora de landmark <search> ou role="search"',
      description:
        'Campos de pesquisa global sem <search> ou role="search" impedem que usuários de leitor de tela saltem diretamente para a busca pelo menu de regiões (landmarks).',
      recommendation:
        'Use a tag semântica <search> ou adicione role="search" e aria-label="Buscar no portal" no <form> da pesquisa.',
      selector: buildUniqueSelector(target),
      snippet: buildElementSnippet(target),
      box: getElementBoundingBox(target, win),
      elementRef: target,
    });
  }

  return issues;
}

/**
 * Avalia editores rich text (`contenteditable`), indicadores de carregamento e busca global em portais.
 */
export function analyzePortalContentAndSearchRules(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
  options?: AuditRunOptions,
): AuditIssue[] {
  return [
    ...checkRichTextEditors(doc, win, elements, issueCounter),
    ...checkLoadingIndicators(doc, win, elements, issueCounter),
    ...checkPortalSearchLandmark(doc, win, elements, options, issueCounter),
  ];
}
