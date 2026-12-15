import { computeAccessibleName } from '../dom/accessible-name';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isHiddenFromScreenReader,
  isInsideAuditorHost,
} from '../dom/element-inspector';
import { AuditIssue, AuditRunOptions } from '../types/audit';

const CAROUSEL_SELECTOR =
  '.carousel, .swiper, .slick-slider, .splide, .owl-carousel, [aria-roledescription*="carousel" i], [aria-roledescription*="carrossel" i], [data-bs-ride="carousel"], [data-ride="carousel"], [data-autoplay="true"]';
const CAROUSEL_SLIDE_SELECTOR =
  '.carousel-item, .swiper-slide, .slick-slide, .splide__slide, [role="group"], [aria-roledescription*="slide" i]';
const CAROUSEL_PAUSE_NAME_RE = /\b(pausar|parar|pause|stop|congelar|reproduzir|play)\b/i;

const COOKIE_CONTAINER_SELECTOR =
  '#onetrust-banner-sdk, .cc-window, [id*="cookie" i], [class*="cookie-banner" i], [class*="cookie-consent" i], [id*="lgpd" i], [class*="lgpd" i], [class*="consent-banner" i], [aria-label*="cookie" i]';
const COOKIE_TEXT_RE = /(?:cookie|lgpd|privacidade|consentimento|privacy)/i;
const COOKIE_ACTION_RE =
  /\b(aceitar|recusar|rejeitar|configurar|prefer[eê]ncias|entendi|concordo|accept|reject|decline|manage|settings|ok)\b/i;

const DROPZONE_SELECTOR = '.dropzone, [data-dropzone], [class*="dropzone" i]';
const DROPZONE_TEXT_RE = /(?:arraste.*arquivo|solte.*arquivo|drag.*file|drop.*file)/i;

const LOADING_SELECTOR =
  '.spinner, .loading, .loader, .skeleton, [class*="spinner" i], [class*="skeleton" i], [class*="loading-indicator" i], [role="progressbar"]';

const SEARCH_HINT_RE = /\b(busca|buscar|pesquisa|pesquisar|search|procurar)\b/i;
const LOCAL_TABLE_FILTER_RE =
  /(?:filtrar\s+tabela|filtrar\s+lista|filter\s+rows|filtrar\s+registros)/i;

function isFocusableNativeOrTabindex(el: Element): boolean {
  const tag = el.tagName.toLowerCase();
  if (
    tag === 'button' ||
    tag === 'summary' ||
    tag === 'input' ||
    tag === 'select' ||
    tag === 'textarea'
  ) {
    return !el.hasAttribute('disabled');
  }
  if (tag === 'a' && el.hasAttribute('href')) {
    return true;
  }
  const tabindex = el.getAttribute('tabindex');
  return tabindex !== null && tabindex !== '-1';
}

function isFileInputHiddenFromKeyboard(input: Element, win: Window): boolean {
  if (input.hasAttribute('hidden') || input.hasAttribute('disabled')) {
    return true;
  }
  const tabindex = input.getAttribute('tabindex');
  if (tabindex === '-1') {
    return true;
  }
  const style = win.getComputedStyle(input);
  if (style.display === 'none' || style.visibility === 'hidden') {
    return true;
  }
  const box = getElementBoundingBox(input, win);
  const hasSrOnlyClass = /\b(?:sr-only|visually-hidden)\b/i.test(input.className || '');
  if (box.width <= 1 && box.height <= 1 && !hasSrOnlyClass && style.clipPath === 'none') {
    return true;
  }
  return false;
}

function checkCarouselControls(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const seen = new Set<Element>();

  for (const el of elements) {
    if (!el.matches(CAROUSEL_SELECTOR) || seen.has(el)) {
      continue;
    }
    const ancestorCarousel = el.parentElement?.closest(CAROUSEL_SELECTOR);
    if (ancestorCarousel && seen.has(ancestorCarousel)) {
      continue;
    }
    seen.add(el);

    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }

    const explicitAutoplayOff =
      el.getAttribute('data-autoplay') === 'false' ||
      el.getAttribute('data-bs-ride') === 'false' ||
      el.getAttribute('data-ride') === 'false';
    const explicitAutoplayOn =
      el.getAttribute('data-autoplay') === 'true' ||
      el.getAttribute('data-bs-ride') === 'carousel' ||
      el.getAttribute('data-ride') === 'carousel';
    const slides = el.querySelectorAll(CAROUSEL_SLIDE_SELECTOR);
    if (explicitAutoplayOff || (!explicitAutoplayOn && slides.length < 2)) {
      continue;
    }

    const controls = Array.from(
      el.querySelectorAll('button, [role="button"], a[role="button"]'),
    ).filter((ctrl) => !isInsideAuditorHost(ctrl) && isElementVisible(ctrl, win));
    const hasPauseButton = controls.some((ctrl) =>
      CAROUSEL_PAUSE_NAME_RE.test(computeAccessibleName(ctrl, doc)),
    );
    const unlabeledControl = controls.find((ctrl) => !computeAccessibleName(ctrl, doc).trim());

    if (hasPauseButton && !unlabeledControl) {
      continue;
    }

    const reason = !hasPauseButton
      ? 'Sem botão visível de Pausar/Parar para a rotação automática.'
      : 'Botão de controle do carrossel sem nome acessível (ex.: Anterior/Próximo).';

    issueCounter.value += 1;
    issues.push({
      id: `carousel-a11y-${issueCounter.value}`,
      ruleId: 'carousel-autoplay-missing-controls',
      wcagCriterion: '2.2.2 Pausar, Parar, Ocultar',
      wcagLevel: 'A',
      category: 'keyboard',
      severity: 'warning',
      title: 'Carrossel automático sem controle acessível de pausa ou botões rotulados',
      description: `Carrosséis que avançam sozinhos sem controle claro de pausa/parada ou setas rotuladas impedem a leitura calma e bloqueiam usuários de teclado e leitores de tela. ${reason}`,
      recommendation:
        'Adicione botão <button type="button">Pausar carrossel</button> e garanta aria-label descritivo ("Slide anterior", "Próximo slide") nos controles.',
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box: getElementBoundingBox(el, win),
      elementRef: el,
    });
  }

  return issues;
}

function checkCookieConsentBanners(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const seen = new Set<Element>();

  for (const el of elements) {
    if (!el.matches(COOKIE_CONTAINER_SELECTOR) || seen.has(el)) {
      continue;
    }
    const tag = el.tagName.toLowerCase();
    if (tag === 'a' || tag === 'button' || tag === 'input' || tag === 'span' || tag === 'p') {
      continue;
    }
    const ancestorBanner = el.parentElement?.closest(COOKIE_CONTAINER_SELECTOR);
    if (ancestorBanner && seen.has(ancestorBanner)) {
      continue;
    }
    seen.add(el);

    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }

    const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (text.length < 15 || !COOKIE_TEXT_RE.test(text)) {
      continue;
    }

    const semanticContainer = el.closest(
      'dialog, aside, [role="dialog"], [role="alertdialog"], [role="region"]',
    );
    const hasSemanticContainer = Boolean(
      semanticContainer && computeAccessibleName(semanticContainer, doc).trim(),
    );

    const interactiveDivs = Array.from(el.querySelectorAll('div, span')).filter((node) => {
      const nodeText = (node.textContent || '').trim();
      const hasHandler = node.hasAttribute('onclick') || node.getAttribute('role') === 'button';
      return (
        node.children.length === 0 &&
        COOKIE_ACTION_RE.test(nodeText) &&
        hasHandler &&
        !isFocusableNativeOrTabindex(node)
      );
    });

    const nativeActionControls = Array.from(
      el.querySelectorAll('button, a[href], [role="button"]'),
    ).filter((node) => isElementVisible(node, win) && isFocusableNativeOrTabindex(node));

    if (hasSemanticContainer && interactiveDivs.length === 0 && nativeActionControls.length > 0) {
      continue;
    }

    if (
      nativeActionControls.length === 0 &&
      interactiveDivs.length === 0 &&
      !COOKIE_ACTION_RE.test(text)
    ) {
      continue;
    }

    issueCounter.value += 1;
    issues.push({
      id: `cookie-banner-${issueCounter.value}`,
      ruleId: 'cookie-consent-banner-inaccessible',
      wcagCriterion: '2.1.1 / 4.1.2 Banner LGPD/Cookies',
      wcagLevel: 'A',
      category: 'keyboard',
      severity: 'warning',
      title: 'Banner de cookies/LGPD sem região/diálogo rotulado ou botões acessíveis',
      description:
        'Avisos de consentimento sem role="dialog"/"region" com aria-label ou com ações em <div>/<span> sem teclado ficam invisíveis ou inacessíveis no fluxo de Tab e leitor de tela.',
      recommendation:
        'Envolva o aviso em <section role="dialog" aria-label="Preferências de cookies"> (ou <aside aria-label="...">) e use <button type="button"> reais para Aceitar/Recusar/Configurar.',
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box: getElementBoundingBox(el, win),
      elementRef: el,
    });
  }

  return issues;
}

function hasAccessibleFileTrigger(container: Element, doc: Document, win: Window): boolean {
  const buttons = Array.from(
    container.querySelectorAll('button, [role="button"][tabindex="0"], label[for]'),
  ).filter((ctrl) => !isInsideAuditorHost(ctrl) && isElementVisible(ctrl, win));

  for (const ctrl of buttons) {
    if (ctrl.tagName.toLowerCase() === 'label') {
      const forId = ctrl.getAttribute('for');
      if (forId && doc.getElementById(forId)?.getAttribute('type') === 'file') {
        if ((ctrl.textContent || '').trim() || ctrl.getAttribute('aria-label')) {
          return true;
        }
      }
      continue;
    }
    if (isFocusableNativeOrTabindex(ctrl) && computeAccessibleName(ctrl, doc).trim()) {
      return true;
    }
  }
  return false;
}

function checkFileUploadDropzones(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const reportedContainers = new Set<Element>();

  for (const el of elements) {
    const isFileInput =
      el.tagName.toLowerCase() === 'input' &&
      (el.getAttribute('type') || '').toLowerCase() === 'file';
    const isDropzone =
      el.matches(DROPZONE_SELECTOR) ||
      (el.children.length <= 6 &&
        DROPZONE_TEXT_RE.test((el.textContent || '').replace(/\s+/g, ' ').trim()));

    if (!isFileInput && !isDropzone) {
      continue;
    }

    if (isFileInput) {
      const container =
        el.closest(
          '.dropzone, [data-dropzone], [class*="dropzone" i], [class*="upload" i], label, form',
        ) ||
        el.parentElement ||
        el;
      if (reportedContainers.has(container)) {
        continue;
      }
      if (!isFileInputHiddenFromKeyboard(el, win)) {
        continue;
      }
      if (hasAccessibleFileTrigger(container, doc, win)) {
        continue;
      }
      reportedContainers.add(container);
      issueCounter.value += 1;
      issues.push({
        id: `upload-dropzone-${issueCounter.value}`,
        ruleId: 'file-upload-dropzone-inaccessible',
        wcagCriterion: '2.1.1 / 4.1.2 Upload de Arquivos',
        wcagLevel: 'A',
        category: 'keyboard',
        severity: 'error',
        title: 'Área de upload/dropzone com input[type="file"] oculto e sem acionador de teclado',
        description:
          'O <input type="file"> foi ocultado (display:none/tabindex=-1) sem <button> ou <label for> visível e focável para selecionar arquivos via teclado.',
        recommendation:
          'Forneça um <button type="button">Selecionar arquivo</button> (ou <label for="id-input" tabindex="0"> visível) que acione o seletor de arquivos pelo teclado.',
        selector: buildUniqueSelector(container),
        snippet: buildElementSnippet(container),
        box: getElementBoundingBox(isElementVisible(container, win) ? container : el, win),
        elementRef: isElementVisible(container, win) ? container : el,
      });
      continue;
    }

    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }
    const ancestorDropzone = el.parentElement?.closest(DROPZONE_SELECTOR);
    if (ancestorDropzone && reportedContainers.has(ancestorDropzone)) {
      continue;
    }
    if (reportedContainers.has(el)) {
      continue;
    }

    const nestedFiles = Array.from(el.querySelectorAll('input[type="file"]'));
    const hasFocusableFile = nestedFiles.some((inp) => !isFileInputHiddenFromKeyboard(inp, win));
    if (hasFocusableFile || hasAccessibleFileTrigger(el, doc, win)) {
      continue;
    }

    reportedContainers.add(el);
    issueCounter.value += 1;
    issues.push({
      id: `upload-dropzone-${issueCounter.value}`,
      ruleId: 'file-upload-dropzone-inaccessible',
      wcagCriterion: '2.1.1 / 4.1.2 Upload de Arquivos',
      wcagLevel: 'A',
      category: 'keyboard',
      severity: 'error',
      title: 'Dropzone de arrastar arquivos sem alternativa acessível por teclado',
      description:
        'Áreas de "arraste e solte aqui" sem botão focável nem <input type="file"> acessível bloqueiam usuários de teclado, controle por voz e leitores de tela.',
      recommendation:
        'Inclua um <button type="button">Selecionar arquivo do computador</button> ou associe um <input type="file"> acessível dentro da dropzone.',
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box: getElementBoundingBox(el, win),
      elementRef: el,
    });
  }

  return issues;
}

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
 * Executa regras voltadas a componentes recorrentes de Portais Web e Intranets (v8.0):
 * carrosséis, banners LGPD/cookies, dropzones de upload, editores rich text, loaders e busca global.
 */
export function analyzePortalWidgetRules(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
  options?: AuditRunOptions,
): AuditIssue[] {
  return [
    ...checkCarouselControls(doc, win, elements, issueCounter),
    ...checkCookieConsentBanners(doc, win, elements, issueCounter),
    ...checkFileUploadDropzones(doc, win, elements, issueCounter),
    ...checkRichTextEditors(doc, win, elements, issueCounter),
    ...checkLoadingIndicators(doc, win, elements, issueCounter),
    ...checkPortalSearchLandmark(doc, win, elements, options, issueCounter),
  ];
}
