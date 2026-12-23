import { getOwnerWindow } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isHiddenFromScreenReader,
  isInactiveUiComponent,
  isInsideAuditorHost,
} from '../dom/element-inspector';
import { getCachedComputedStyle } from '../dom/layout-snapshot-cache';
import { AuditIssue } from '../types/audit';

const IGNORED_DUP_NAME_TYPES = new Set([
  'radio',
  'checkbox',
  'hidden',
  'submit',
  'button',
  'reset',
]);

const PASSWORD_TOGGLE_RE =
  /mostrar|ocultar|exibir|esconder|visualizar|ver\s*senha|show|hide|toggle.*pass|password.*toggle|eye|olho/i;

const TINY_FONT_SKIP_TAGS = new Set([
  'sub',
  'sup',
  'code',
  'kbd',
  'samp',
  'abbr',
  'script',
  'style',
  'svg',
  'path',
  'noscript',
]);

const ALL_CAPS_TAGS = new Set(['p', 'div', 'li', 'blockquote', 'td', 'dd', 'figcaption', 'span']);

const MAX_TINY_FONT_ISSUES = 8;
const MAX_ALL_CAPS_ISSUES = 8;
const MAX_INFINITE_ANIM_ISSUES = 6;
const MIN_ALL_CAPS_CHARS = 120;
const MIN_ALL_CAPS_WORDS = 15;
const MIN_ALL_CAPS_LETTERS = 60;
const MIN_ALL_CAPS_RATIO = 0.85;

export interface InferredInputTypeSuggestion {
  suggestedType: 'email' | 'tel' | 'url' | 'search' | 'date';
  reasonLabel: string;
}

function makeV96Issue(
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

function getAssociatedLabelText(el: Element, doc: Document): string {
  const id = (el.getAttribute('id') || '').trim();
  const parts: string[] = [];
  if (id) {
    const escaped =
      typeof CSS !== 'undefined' && typeof CSS.escape === 'function' ? CSS.escape(id) : id;
    const lbl = doc.querySelector(`label[for="${escaped}"]`);
    if (lbl?.textContent) {
      parts.push(lbl.textContent);
    }
  }
  const wrappingLabel = el.closest('label');
  if (wrappingLabel?.textContent) {
    parts.push(wrappingLabel.textContent);
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

/**
 * Infere um atributo `type` HTML mais semântico (`email`, `tel`, `url`, `search`, `date`)
 * para um `<input>` genérico com base em nome, id, placeholder, aria-label e rótulo associado.
 */
export function inferSemanticInputType(
  el: Element,
  doc: Document,
): InferredInputTypeSuggestion | null {
  const rawType = (el.getAttribute('type') || 'text').trim().toLowerCase();
  if (rawType && rawType !== 'text') {
    return null;
  }
  if (el.getAttribute('role') === 'combobox' || el.hasAttribute('list')) {
    return null;
  }

  const labelText = getAssociatedLabelText(el, doc);
  const nameAttr = el.getAttribute('name') || '';
  const idAttr = el.getAttribute('id') || '';
  const placeholder = el.getAttribute('placeholder') || '';
  const ariaLabel = el.getAttribute('aria-label') || '';
  const haystack = `${labelText} ${ariaLabel} ${placeholder} ${nameAttr} ${idAttr}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  const inputMode = (el.getAttribute('inputmode') || '').trim().toLowerCase();
  if (/(?:^|[^a-z0-9])e-?mail(?:$|[^a-z0-9])/i.test(haystack) && inputMode !== 'email') {
    return { suggestedType: 'email', reasonLabel: 'e-mail' };
  }
  if (
    /(?:^|[^a-z0-9])(?:telefone|celular|whatsapp|fone|phone|mobile|tel)(?:$|[^a-z0-9])/i.test(
      haystack,
    ) &&
    inputMode !== 'tel'
  ) {
    return { suggestedType: 'tel', reasonLabel: 'telefone' };
  }
  if (
    /(?:^|[^a-z0-9])(?:url|website|site|homepage|linkedin|github)(?:$|[^a-z0-9])/i.test(haystack) &&
    inputMode !== 'url'
  ) {
    return { suggestedType: 'url', reasonLabel: 'URL' };
  }
  if (
    /(?:^|[^a-z0-9])(?:busca|buscar|pesquisa|pesquisar|search|procurar)(?:$|[^a-z0-9])/i.test(
      haystack,
    ) &&
    inputMode !== 'search'
  ) {
    return { suggestedType: 'search', reasonLabel: 'busca' };
  }
  const hasExplicitDateMask =
    el.hasAttribute('data-mask') ||
    el.hasAttribute('imask') ||
    /(?:^|[^a-z0-9])(?:dd\/mm|00\/00)/i.test(`${placeholder} ${el.getAttribute('pattern') || ''}`);
  if (
    /(?:^|[^a-z0-9])(?:data|nascimento|birth|date)(?:$|[^a-z0-9])/i.test(haystack) &&
    !hasExplicitDateMask
  ) {
    return { suggestedType: 'date', reasonLabel: 'data' };
  }
  return null;
}

function checkDuplicateFormFieldNames(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const seenForms = new Set<Element>();

  for (const el of elements) {
    if (el.tagName.toLowerCase() !== 'form' || seenForms.has(el) || !isElementVisible(el, win)) {
      continue;
    }
    seenForms.add(el);
    const byName = new Map<string, Element[]>();
    const controls = Array.from(el.querySelectorAll('input, select, textarea'));
    for (const ctrl of controls) {
      if (isInsideAuditorHost(ctrl)) {
        continue;
      }
      const tag = ctrl.tagName.toLowerCase();
      if (tag === 'input') {
        const type = (ctrl.getAttribute('type') || 'text').trim().toLowerCase();
        if (IGNORED_DUP_NAME_TYPES.has(type)) {
          continue;
        }
      }
      const name = (ctrl.getAttribute('name') || '').trim();
      if (!name || name.endsWith('[]')) {
        continue;
      }
      const list = byName.get(name) ?? [];
      list.push(ctrl);
      byName.set(name, list);
    }

    for (const [name, list] of byName.entries()) {
      if (list.length < 2) {
        continue;
      }
      for (let i = 1; i < list.length; i += 1) {
        const dup = list[i];
        issueCounter.value += 1;
        issues.push(
          makeV96Issue(
            `v96-dup-name-${issueCounter.value}`,
            'usability-duplicate-form-field-name',
            '4.1.2 Nome, Função, Valor',
            'A',
            `Campo com atributo name="${name}" duplicado no mesmo <form>`,
            `${list.length} campos neste formulário compartilham name="${name}" (exceto radio/checkbox/array []). No envio, um valor pode sobrescrever silenciosamente o outro no backend.`,
            `Atribua nomes únicos a cada campo ou utilize sufixo de array "${name}[]" se o envio múltiplo for intencional.`,
            dup,
            win,
          ),
        );
      }
    }
  }
  return issues;
}

function hasPositiveSvgSizeAttr(svg: Element): boolean {
  const viewBox = (svg.getAttribute('viewBox') || '').trim();
  if (viewBox) {
    const parts = viewBox.split(/[\s,]+/).map(Number);
    if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
      return true;
    }
  }
  const w = parseFloat(svg.getAttribute('width') || '');
  const h = parseFloat(svg.getAttribute('height') || '');
  return Number.isFinite(w) && w > 0 && Number.isFinite(h) && h > 0;
}

function checkBrokenSvgZeroSize(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (el.tagName.toLowerCase() !== 'svg' || isInsideAuditorHost(el)) {
      continue;
    }
    const control = el.closest('button, a[href], [role="button"], [role="link"]');
    if (!control || !isElementVisible(control, win) || isHiddenFromScreenReader(control, win)) {
      continue;
    }
    // Só sinaliza quando o controle depende do SVG (sem texto visível próprio).
    if ((control.textContent || '').replace(/\s+/g, '').length > 0) {
      continue;
    }

    const ownerWin = getOwnerWindow(el, win);
    const style = getCachedComputedStyle(el, ownerWin);
    if (style.display === 'none' || style.visibility === 'hidden') {
      continue;
    }

    const attrW = (el.getAttribute('width') || '').trim();
    const attrH = (el.getAttribute('height') || '').trim();
    const explicitZero =
      attrW === '0' ||
      attrH === '0' ||
      attrW === '0px' ||
      attrH === '0px' ||
      style.width === '0px' ||
      style.height === '0px';

    const svgRect = el.getBoundingClientRect();
    const ctrlRect = control.getBoundingClientRect();
    const collapsedInRenderedControl =
      ctrlRect.width > 0 && ctrlRect.height > 0 && (svgRect.width === 0 || svgRect.height === 0);
    const missingDimensionsAndViewBox =
      svgRect.width === 0 && svgRect.height === 0 && !hasPositiveSvgSizeAttr(el);

    if (!explicitZero && !collapsedInRenderedControl && !missingDimensionsAndViewBox) {
      continue;
    }

    issueCounter.value += 1;
    issues.push(
      makeV96Issue(
        `v96-svg-zero-${issueCounter.value}`,
        'usability-broken-svg-zero-size',
        '1.1.1 Conteúdo Não Textual',
        'A',
        'Ícone <svg> em controle sem texto está com dimensões 0×0 ou sem viewBox',
        'O botão/link não possui texto visível e seu único ícone <svg> foi renderizado com área zero ou sem viewBox/width/height válidos, ficando invisível na tela.',
        'Defina viewBox, width e height positivos (ex.: width="20" height="20" viewBox="0 0 24 24") ou inclua texto visível no controle.',
        el,
        win,
      ),
    );
  }
  return issues;
}

function elementLooksLikePasswordToggle(candidate: Element, passwordId: string): boolean {
  if (passwordId) {
    const controls = (candidate.getAttribute('aria-controls') || '').split(/\s+/);
    if (controls.includes(passwordId)) {
      return true;
    }
  }
  const blob = [
    candidate.textContent || '',
    candidate.getAttribute('aria-label') || '',
    candidate.getAttribute('title') || '',
    candidate.getAttribute('id') || '',
    typeof candidate.className === 'string' ? candidate.className : '',
    candidate.getAttribute('data-action') || '',
    candidate.getAttribute('data-toggle') || '',
  ].join(' ');
  return PASSWORD_TOGGLE_RE.test(blob);
}

function checkPasswordNoVisibilityToggle(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (
      el.tagName.toLowerCase() !== 'input' ||
      (el.getAttribute('type') || '').trim().toLowerCase() !== 'password' ||
      !isElementVisible(el, win) ||
      isInactiveUiComponent(el)
    ) {
      continue;
    }
    const passwordId = (el.getAttribute('id') || '').trim();
    const containers: Element[] = [];
    if (el.parentElement) containers.push(el.parentElement);
    if (el.parentElement?.parentElement) containers.push(el.parentElement.parentElement);
    const ownerForm = el.closest('form');
    if (ownerForm && !containers.includes(ownerForm)) containers.push(ownerForm);

    const hasToggle = containers.some((container) => {
      const candidates = Array.from(
        container.querySelectorAll('button, [role="button"], input[type="checkbox"], label'),
      );
      return candidates.some((cand) => {
        if (cand === el || isInsideAuditorHost(cand)) {
          return false;
        }
        return elementLooksLikePasswordToggle(cand, passwordId);
      });
    });

    if (!hasToggle) {
      issueCounter.value += 1;
      const hintRef = passwordId ? ` para "${passwordId}"` : '';
      issues.push(
        makeV96Issue(
          `v96-pwd-toggle-${issueCounter.value}`,
          'usability-password-no-visibility-toggle',
          '3.3.3 Sugestão de Erro',
          'AA',
          `Campo de senha${hintRef} sem botão para mostrar/ocultar`,
          'Permitir visualizar a senha digitada reduz erros de digitação, especialmente em dispositivos móveis e para usuários com dificuldades motoras ou cognitivas.',
          'Adicione um <button type="button" aria-label="Mostrar senha" aria-pressed="false"> adjacente que alterne type entre "password" e "text".',
          el,
          win,
        ),
      );
    }
  }
  return issues;
}

function checkGenericTextInputTypes(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (
      el.tagName.toLowerCase() !== 'input' ||
      !isElementVisible(el, win) ||
      isInactiveUiComponent(el)
    ) {
      continue;
    }
    const suggestion = inferSemanticInputType(el, el.ownerDocument || doc);
    if (!suggestion) {
      continue;
    }
    issueCounter.value += 1;
    issues.push(
      makeV96Issue(
        `v96-generic-type-${issueCounter.value}`,
        'usability-input-generic-text-type',
        '1.3.5 Identificar o Propósito da Entrada',
        'AA',
        `Campo de ${suggestion.reasonLabel} usa type="text" genérico em vez de type="${suggestion.suggestedType}"`,
        `Usar type="${suggestion.suggestedType}" habilita teclado apropriado em celulares, validação nativa e melhor preenchimento automático.`,
        `Altere o atributo para type="${suggestion.suggestedType}" (e adicione autocomplete adequado quando aplicável).`,
        el,
        win,
      ),
    );
  }
  return issues;
}

function getDirectOwnText(el: Element): string {
  let out = '';
  for (const node of Array.from(el.childNodes)) {
    if (node.nodeType === 3 && node.textContent) {
      out += node.textContent;
    }
  }
  return out.replace(/\s+/g, ' ').trim();
}

function checkTinyFontSize(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (issues.length >= MAX_TINY_FONT_ISSUES) {
      break;
    }
    const tag = el.tagName.toLowerCase();
    if (TINY_FONT_SKIP_TAGS.has(tag) || isInsideAuditorHost(el) || !isElementVisible(el, win)) {
      continue;
    }
    const ownText = getDirectOwnText(el);
    if (ownText.length < 6) {
      continue;
    }
    const ownerWin = getOwnerWindow(el, win);
    const style = getCachedComputedStyle(el, ownerWin);
    const rawFontSize = (style.fontSize || '').trim();
    // JSDOM pode retornar unidades relativas (ex.: "2em" para <h1>) em vez de pixels computados.
    if (!/px$/i.test(rawFontSize)) {
      continue;
    }
    const fontSizePx = parseFloat(rawFontSize);
    if (!Number.isFinite(fontSizePx) || fontSizePx <= 0 || fontSizePx >= 12) {
      continue;
    }
    issueCounter.value += 1;
    issues.push(
      makeV96Issue(
        `v96-tiny-font-${issueCounter.value}`,
        'usability-tiny-font-size',
        '1.4.4 Redimensionar Texto',
        'AA',
        `Texto com fonte muito pequena (${fontSizePx.toFixed(1).replace(/\.0$/, '')}px)`,
        `O trecho "${ownText.slice(0, 48)}" está renderizado abaixo de 12px, prejudicando a legibilidade para pessoas com baixa visão, fadiga visual ou em telas menores.`,
        'Use no mínimo 12px para legendas auxiliares e 14px–16px para corpo de texto e mensagens de erro.',
        el,
        win,
      ),
    );
  }
  return issues;
}

function checkLongAllCapsText(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const reported = new Set<Element>();

  for (const el of elements) {
    if (issues.length >= MAX_ALL_CAPS_ISSUES) {
      break;
    }
    const tag = el.tagName.toLowerCase();
    if (!ALL_CAPS_TAGS.has(tag) || isInsideAuditorHost(el) || !isElementVisible(el, win)) {
      continue;
    }
    const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (text.length < MIN_ALL_CAPS_CHARS) {
      continue;
    }
    const words = text.split(' ').filter(Boolean);
    if (words.length < MIN_ALL_CAPS_WORDS) {
      continue;
    }
    // Evita duplicar ancestral e filho que carregam o mesmo bloco de texto.
    if (Array.from(reported).some((prev) => el.contains(prev) || prev.contains(el))) {
      continue;
    }

    const ownerWin = getOwnerWindow(el, win);
    const style = getCachedComputedStyle(el, ownerWin);
    const isCssUppercase = style.textTransform === 'uppercase';
    let isMostlyUpper = false;
    if (!isCssUppercase) {
      const letters = text.match(/\p{L}/gu) || [];
      if (letters.length >= MIN_ALL_CAPS_LETTERS) {
        const upperCount = letters.filter(
          (ch) => ch === ch.toUpperCase() && ch !== ch.toLowerCase(),
        ).length;
        isMostlyUpper = upperCount / letters.length >= MIN_ALL_CAPS_RATIO;
      }
    }
    if (!isCssUppercase && !isMostlyUpper) {
      continue;
    }

    reported.add(el);
    issueCounter.value += 1;
    issues.push(
      makeV96Issue(
        `v96-allcaps-${issueCounter.value}`,
        'usability-long-all-caps-text',
        '3.1.5 Nível de Leitura',
        'AA',
        `Bloco longo de texto (${text.length} caracteres) inteiramente em caixa alta`,
        'Textos extensos em MAIÚSCULAS reduzem a velocidade de leitura (especialmente para dislexia) e podem fazer leitores de tela soletrarem palavras como siglas.',
        'Remova text-transform: uppercase ou reescreva em caixa de sentença normal, reservando caixa alta apenas para siglas e rótulos curtos.',
        el,
        win,
      ),
    );
  }
  return issues;
}

function hasPauseOrStopControl(doc: Document, el: Element): boolean {
  const scope = el.closest('section, article, header, aside, main') ?? doc;
  const controls = Array.from(scope.querySelectorAll('button, [role="button"]'));
  return controls.some((btn) => {
    if (isInsideAuditorHost(btn)) {
      return false;
    }
    const label = `${btn.textContent || ''} ${btn.getAttribute('aria-label') || ''} ${btn.getAttribute('title') || ''}`;
    return /\b(?:pausar|parar|pause|stop|congelar|desativar\s+anima)/i.test(label);
  });
}

function checkInfiniteCssAnimation(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (issues.length >= MAX_INFINITE_ANIM_ISSUES) {
      break;
    }
    if (isInsideAuditorHost(el) || !isElementVisible(el, win)) {
      continue;
    }
    const role = (el.getAttribute('role') || '').toLowerCase();
    const cls = typeof el.className === 'string' ? el.className : '';
    if (
      role === 'progressbar' ||
      el.getAttribute('aria-busy') === 'true' ||
      /spinner|loader|loading|skeleton/i.test(cls)
    ) {
      continue;
    }
    const ownerWin = getOwnerWindow(el, win);
    const style = getCachedComputedStyle(el, ownerWin);
    const animName = (style.animationName || '').trim().toLowerCase();
    const animIter = (style.animationIterationCount || '').trim().toLowerCase();
    const animState = (style.animationPlayState || '').trim().toLowerCase();
    if (
      !animName ||
      animName === 'none' ||
      !animIter.includes('infinite') ||
      animState === 'paused'
    ) {
      continue;
    }
    if (hasPauseOrStopControl(doc, el)) {
      continue;
    }
    issueCounter.value += 1;
    issues.push(
      makeV96Issue(
        `v96-inf-anim-${issueCounter.value}`,
        'usability-infinite-css-animation',
        '2.2.2 Pausar, Parar, Ocultar',
        'A',
        `Animação CSS infinita ("${style.animationName}") sem controle de pausa`,
        'Movimento contínuo sem opção de pausar ou parar prejudica pessoas com transtornos de atenção, dislexia ou sensibilidade vestibular.',
        'Ofereça um botão de Pausar/Parar, reduza para execução finita ou respeite prefers-reduced-motion: reduce.',
        el,
        win,
      ),
    );
  }
  return issues;
}

/**
 * Executa as 7 regras DOM/CSS de qualidade de implementação e usabilidade adicionadas na v9.6.
 */
export function analyzeV96ImplementationQualityRules(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  return [
    ...checkDuplicateFormFieldNames(win, elements, issueCounter),
    ...checkBrokenSvgZeroSize(win, elements, issueCounter),
    ...checkPasswordNoVisibilityToggle(win, elements, issueCounter),
    ...checkGenericTextInputTypes(doc, win, elements, issueCounter),
    ...checkTinyFontSize(win, elements, issueCounter),
    ...checkLongAllCapsText(win, elements, issueCounter),
    ...checkInfiniteCssAnimation(doc, win, elements, issueCounter),
  ];
}
