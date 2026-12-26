import { findElementByIdInRoot, getOwnerWindow } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isInsideAuditorHost,
  isVisuallyClippedSrOnly,
} from '../dom/element-inspector';
import { getCachedComputedStyle } from '../dom/layout-snapshot-cache';
import { AuditIssue, IssueSeverity } from '../types/audit';

const TEMPLATE_SKIP_TAGS = new Set([
  'code',
  'pre',
  'kbd',
  'samp',
  'script',
  'style',
  'noscript',
  'svg',
  'path',
  'textarea',
]);

const MUSTACHE_OR_INTERPOLATION_RE = /\{\{[^{}\n]{1,60}\}\}|\$\{[^}\n]{1,60}\}|\[object Object\]/;
const LOREM_IPSUM_RE = /\blorem\s+ipsum\b/i;
const EXACT_BROKEN_LITERAL_RE = /^(?:undefined|NaN|null)$/;
const RAW_I18N_KEY_RE = /\b[a-z][a-z0-9_-]{1,20}(?:\.[a-z0-9_-]{2,30}){2,}\b/g;
const IGNORED_I18N_SUFFIX_RE =
  /\.(?:com|org|net|gov|edu|br|io|dev|app|local|pdf|docx?|xlsx?|pptx?|png|jpe?g|svg|webp|gif|js|mjs|ts|tsx|jsx|css|html?|json|xml|zip|csv|vtt|srt)$/i;

const IDENTIFIER_NAME_RE =
  /(?:^|[^a-z0-9])(?:cpf|cnpj|cep|telefone|celular|whatsapp|fone|phone|mobile|protocolo|matricula|cartao|card|conta|agencia|nis|pis|titulo|rg|zip|postal)(?:$|[^a-z0-9])/i;

const TEXT_LIKE_INPUT_TYPES = new Set([
  'text',
  'email',
  'tel',
  'search',
  'password',
  'url',
  'number',
  'date',
  '',
]);

const OVERFLOW_CHECK_TAGS = new Set(['td', 'th', 'p', 'a', 'span', 'div', 'li']);
const CLIPPED_CONTAINER_TAGS = new Set([
  'div',
  'section',
  'article',
  'aside',
  'main',
  'form',
  'ul',
  'ol',
]);
const EXPAND_CONTROL_RE =
  /ver\s+mais|mostrar\s+mais|ler\s+mais|expandir|carregar\s+mais|show\s+more|read\s+more|expand/i;

const MAX_TEMPLATE_ISSUES = 8;
const MAX_OVERFLOW_ISSUES = 8;
const MAX_CLIPPED_ISSUES = 6;

function makeV97Issue(
  id: string,
  ruleId: string,
  wcagCriterion: string,
  wcagLevel: 'A' | 'AA',
  severity: IssueSeverity,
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

function getDirectTextContent(el: Element): string {
  const parts: string[] = [];
  for (const node of Array.from(el.childNodes)) {
    if (node.nodeType === 3 && node.nodeValue) {
      parts.push(node.nodeValue);
    }
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

function findRawI18nKey(text: string): string | null {
  RAW_I18N_KEY_RE.lastIndex = 0;
  let match: RegExpExecArray | null = RAW_I18N_KEY_RE.exec(text);
  while (match !== null) {
    const candidate = match[0];
    const startIdx = match.index;
    const beforeChar = startIdx > 0 ? text[startIdx - 1] : '';
    const afterChar = text[startIdx + candidate.length] || '';
    const looksLikeUrlOrEmail =
      beforeChar === '/' || beforeChar === '@' || afterChar === '@' || afterChar === '/';
    const looksLikeVersion = /^v?\d+\.\d+\.\d+$/i.test(candidate);
    if (
      !looksLikeUrlOrEmail &&
      !looksLikeVersion &&
      !candidate.startsWith('www.') &&
      !IGNORED_I18N_SUFFIX_RE.test(candidate) &&
      /[a-z]/.test(candidate)
    ) {
      return candidate;
    }
    match = RAW_I18N_KEY_RE.exec(text);
  }
  return null;
}

function detectUnrenderedTemplateReason(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed) {
    return null;
  }
  if (EXACT_BROKEN_LITERAL_RE.test(trimmed)) {
    return `literal "${trimmed}"`;
  }
  const tplMatch = trimmed.match(MUSTACHE_OR_INTERPOLATION_RE);
  if (tplMatch) {
    return `expressão não renderizada "${tplMatch[0]}"`;
  }
  if (LOREM_IPSUM_RE.test(trimmed)) {
    return 'texto de exemplo "Lorem ipsum"';
  }
  const i18nKey = findRawI18nKey(trimmed);
  if (i18nKey) {
    return `chave de tradução crua "${i18nKey}"`;
  }
  return null;
}

function checkUnrenderedTemplateOrI18nKey(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (issues.length >= MAX_TEMPLATE_ISSUES) {
      break;
    }
    const tag = el.tagName.toLowerCase();
    if (TEMPLATE_SKIP_TAGS.has(tag) || isInsideAuditorHost(el) || !isElementVisible(el, win)) {
      continue;
    }
    if (el.closest('code, pre, kbd, samp')) {
      continue;
    }

    const candidates: Array<{ label: string; value: string }> = [
      { label: 'texto visível', value: getDirectTextContent(el) },
      { label: 'aria-label', value: el.getAttribute('aria-label') || '' },
      { label: 'placeholder', value: el.getAttribute('placeholder') || '' },
    ];
    for (const candidate of candidates) {
      const reason = detectUnrenderedTemplateReason(candidate.value);
      if (!reason) {
        continue;
      }
      issueCounter.value += 1;
      issues.push(
        makeV97Issue(
          `v97-tpl-${issueCounter.value}`,
          'usability-unrendered-template-or-i18n-key',
          '3.1.1 Idioma da Página',
          'A',
          'warning',
          `Possível template ou chave i18n não renderizada (${candidate.label})`,
          `Foi encontrado ${reason} em <${tag}>, indicando falha de interpolação, tradução ausente ou conteúdo provisório em produção.`,
          'Verifique a variável/chave de internacionalização e substitua placeholders provisórios por texto final.',
          el,
          win,
        ),
      );
      break;
    }
  }
  return issues;
}

function checkHiddenRequiredBlocksSubmit(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const seenForms = new Set<Element>();

  for (const el of elements) {
    if (el.tagName.toLowerCase() !== 'form' || seenForms.has(el) || isInsideAuditorHost(el)) {
      continue;
    }
    seenForms.add(el);
    if (el.hasAttribute('novalidate') || !isElementVisible(el, win)) {
      continue;
    }
    const controls = Array.from(
      el.querySelectorAll(
        'input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled])',
      ),
    );
    for (const ctrl of controls) {
      if (isInsideAuditorHost(ctrl)) {
        continue;
      }
      const hasConstraint =
        ctrl.hasAttribute('required') ||
        ctrl.hasAttribute('pattern') ||
        ctrl.hasAttribute('min') ||
        ctrl.hasAttribute('max');
      if (!hasConstraint || isElementVisible(ctrl, win)) {
        continue;
      }
      issueCounter.value += 1;
      const nameOrId = ctrl.getAttribute('name') || ctrl.getAttribute('id') || ctrl.tagName;
      issues.push(
        makeV97Issue(
          `v97-hidreq-${issueCounter.value}`,
          'usability-hidden-required-blocks-submit',
          '3.3.2 Rótulos ou Instruções',
          'A',
          'error',
          `Campo obrigatório oculto pode travar o envio do formulário (${nameOrId})`,
          'O controle possui validação nativa (required/pattern/min/max), está habilitado e oculto dentro de um <form> sem novalidate. Navegadores bloqueiam o submit com "invalid form control is not focusable".',
          'Desabilite campos em etapas/abas ocultas (disabled), remova required enquanto ocultos ou use validação customizada acessível com novalidate.',
          ctrl,
          win,
        ),
      );
    }
  }
  return issues;
}

function checkOrphanSubmitOrBrokenFormAttr(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (isInsideAuditorHost(el) || !isElementVisible(el, win)) {
      continue;
    }
    const tag = el.tagName.toLowerCase();
    const type = (el.getAttribute('type') || '').trim().toLowerCase();
    const isExplicitSubmit = (tag === 'button' || tag === 'input') && type === 'submit';
    if (!isExplicitSubmit) {
      continue;
    }

    const formAttr = (el.getAttribute('form') || '').trim();
    if (formAttr) {
      const target = findElementByIdInRoot(el, formAttr, doc);
      if (!target || target.tagName.toLowerCase() !== 'form') {
        issueCounter.value += 1;
        issues.push(
          makeV97Issue(
            `v97-orphan-sub-${issueCounter.value}`,
            'usability-orphan-submit-or-broken-form-attr',
            '4.1.2 Nome, Função, Valor',
            'A',
            'error',
            `Botão submit aponta para form="${formAttr}" inexistente`,
            `O atributo form="${formAttr}" não corresponde a nenhum elemento <form id="${formAttr}"> na página, tornando o envio inoperante.`,
            'Corrija o id no atributo form, mova o botão para dentro do <form> ou altere para type="button" se for ação JS.',
            el,
            win,
          ),
        );
      }
      continue;
    }

    if (!el.closest('form')) {
      issueCounter.value += 1;
      issues.push(
        makeV97Issue(
          `v97-orphan-sub-${issueCounter.value}`,
          'usability-orphan-submit-or-broken-form-attr',
          '4.1.2 Nome, Função, Valor',
          'A',
          'error',
          'Botão type="submit" está fora de qualquer <form>',
          'Um controle de envio sem <form> ancestral e sem atributo form="id" válido não dispara submissão nativa.',
          'Envolva o botão no <form> correspondente, associe via form="id" ou troque para type="button".',
          el,
          win,
        ),
      );
    }
  }
  return issues;
}

function hasVisibleModal(doc: Document, win: Window): boolean {
  const candidates = doc.querySelectorAll(
    'dialog[open], [role="dialog"], [role="alertdialog"], [aria-modal="true"]',
  );
  for (const el of Array.from(candidates)) {
    if (isInsideAuditorHost(el)) {
      continue;
    }
    if (isElementVisible(el, win)) {
      return true;
    }
  }
  return false;
}

function checkBodyScrollLockedNoModal(
  doc: Document,
  win: Window,
  issueCounter: { value: number },
): AuditIssue[] {
  const body = doc.body;
  const html = doc.documentElement;
  if (!body || !html) {
    return [];
  }
  const ownerWin = getOwnerWindow(body, win);
  const bodyStyle = getCachedComputedStyle(body, ownerWin);
  const htmlStyle = getCachedComputedStyle(html, ownerWin);

  const isLocked =
    bodyStyle.overflow === 'hidden' ||
    bodyStyle.overflow === 'clip' ||
    bodyStyle.overflowY === 'hidden' ||
    bodyStyle.overflowY === 'clip' ||
    htmlStyle.overflow === 'hidden' ||
    htmlStyle.overflow === 'clip' ||
    htmlStyle.overflowY === 'hidden' ||
    htmlStyle.overflowY === 'clip' ||
    bodyStyle.position === 'fixed';

  if (!isLocked) {
    return [];
  }
  const maxScroll = Math.max(body.scrollHeight || 0, html.scrollHeight || 0);
  const clientH = html.clientHeight || win.innerHeight || 0;
  if (clientH <= 0 || maxScroll <= clientH + 40) {
    return [];
  }
  if (hasVisibleModal(doc, win)) {
    return [];
  }

  issueCounter.value += 1;
  return [
    makeV97Issue(
      `v97-scroll-lock-${issueCounter.value}`,
      'usability-body-scroll-locked-no-modal',
      '1.4.10 Refluxo',
      'AA',
      'warning',
      'Rolagem da página travada (overflow: hidden / position: fixed) sem modal aberto',
      'O elemento html ou body bloqueia a rolagem vertical embora a página tenha conteúdo acima da dobra e nenhum diálogo modal esteja visível.',
      'Restaure overflow: auto / position: static no fechamento de modais e menus mobile.',
      body,
      win,
    ),
  ];
}

function getAssociatedLabels(el: Element, doc: Document): Element[] {
  const labels: Element[] = [];
  const id = (el.getAttribute('id') || '').trim();
  if (id) {
    const escaped =
      typeof CSS !== 'undefined' && typeof CSS.escape === 'function' ? CSS.escape(id) : id;
    const explicit = doc.querySelector(`label[for="${escaped}"]`);
    if (explicit) {
      labels.push(explicit);
    }
  }
  const wrapping = el.closest('label');
  if (wrapping && !labels.includes(wrapping)) {
    labels.push(wrapping);
  }
  return labels;
}

function checkNumberInputForIdentifier(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (el.tagName.toLowerCase() !== 'input' || isInsideAuditorHost(el)) {
      continue;
    }
    const type = (el.getAttribute('type') || '').trim().toLowerCase();
    if (type !== 'number' || !isElementVisible(el, win)) {
      continue;
    }
    const labelText = getAssociatedLabels(el, doc)
      .map((l) => l.textContent || '')
      .join(' ');
    const haystack = [
      labelText,
      el.getAttribute('aria-label') || '',
      el.getAttribute('placeholder') || '',
      el.getAttribute('name') || '',
      el.getAttribute('id') || '',
    ]
      .join(' ')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();

    if (!IDENTIFIER_NAME_RE.test(haystack)) {
      continue;
    }
    issueCounter.value += 1;
    issues.push(
      makeV97Issue(
        `v97-num-id-${issueCounter.value}`,
        'usability-number-input-for-identifier',
        '3.3.2 Rótulos ou Instruções',
        'A',
        'warning',
        'Campo identificador/documento usa input type="number"',
        'Campos como CPF, CEP, telefone ou protocolo em type="number" perdem zeros à esquerda, aceitam "e"/"+"/"-" e podem mudar de valor ao rolar o mouse.',
        'Substitua por type="text" inputmode="numeric" (com pattern/máscara quando aplicável).',
        el,
        win,
      ),
    );
  }
  return issues;
}

function isLocalHostname(hostname: string, protocol: string): boolean {
  const h = hostname.toLowerCase();
  return !h || h === 'localhost' || h === '127.0.0.1' || protocol === 'file:';
}

function checkMalformedLinkHref(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const currentHost = win.location?.hostname || '';
  const currentProtocol = (win.location?.protocol || '').toLowerCase();
  const runningLocally = isLocalHostname(currentHost, currentProtocol);

  for (const el of elements) {
    if (el.tagName.toLowerCase() !== 'a' || isInsideAuditorHost(el) || !isElementVisible(el, win)) {
      continue;
    }
    const rawHref = (el.getAttribute('href') || '').trim();
    if (!rawHref) {
      continue;
    }

    let reason: string | null = null;
    if (/(?:\/|[?&=])(?:undefined|null|NaN)(?:[/?&#]|$)/i.test(rawHref)) {
      reason = `URL contém valor inválido ("${rawHref.slice(0, 80)}")`;
    } else if (/^mailto:/i.test(rawHref)) {
      const addr = rawHref.slice('mailto:'.length).split('?')[0].trim();
      if (!addr || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr)) {
        reason = `link mailto: vazio ou inválido ("${rawHref.slice(0, 60)}")`;
      }
    } else if (/^tel:/i.test(rawHref)) {
      const digits = rawHref.slice('tel:'.length).replace(/\D/g, '');
      if (digits.length < 3) {
        reason = `link tel: sem número válido ("${rawHref.slice(0, 60)}")`;
      }
    } else if (
      !runningLocally &&
      (/^file:\/\/\//i.test(rawHref) ||
        /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?(?:\/|$)/i.test(rawHref))
    ) {
      reason = `link aponta para endereço local/file:// em página não local ("${rawHref.slice(0, 80)}")`;
    }

    if (!reason) {
      continue;
    }
    issueCounter.value += 1;
    issues.push(
      makeV97Issue(
        `v97-bad-href-${issueCounter.value}`,
        'usability-malformed-link-href',
        '2.4.4 Finalidade do Link (Em Contexto)',
        'A',
        'error',
        'Link com href malformado ou inválido',
        `O atributo href apresenta problema estrutural: ${reason}.`,
        'Corrija a construção da URL e garanta que valores nulos ou endereços locais não cheguem à interface.',
        el,
        win,
      ),
    );
  }
  return issues;
}

function hasVisibleProgrammaticLabel(el: Element, doc: Document, win: Window): boolean {
  for (const label of getAssociatedLabels(el, doc)) {
    const txt = (label.textContent || '').replace(/\s+/g, ' ').trim();
    if (txt && isElementVisible(label, win) && !isVisuallyClippedSrOnly(label, win)) {
      return true;
    }
  }
  const labelledBy = (el.getAttribute('aria-labelledby') || '').trim();
  if (labelledBy) {
    for (const refId of labelledBy.split(/\s+/)) {
      const target = findElementByIdInRoot(el, refId, doc);
      if (
        target &&
        (target.textContent || '').trim() &&
        isElementVisible(target, win) &&
        !isVisuallyClippedSrOnly(target, win)
      ) {
        return true;
      }
    }
  }
  return false;
}

function checkPlaceholderAsOnlyLabel(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (isInsideAuditorHost(el) || !isElementVisible(el, win)) {
      continue;
    }
    const tag = el.tagName.toLowerCase();
    if (tag !== 'input' && tag !== 'textarea') {
      continue;
    }
    if (tag === 'input') {
      const type = (el.getAttribute('type') || 'text').trim().toLowerCase();
      if (!TEXT_LIKE_INPUT_TYPES.has(type)) {
        continue;
      }
    }
    const placeholder = (el.getAttribute('placeholder') || '').trim();
    if (!placeholder) {
      continue;
    }
    if (hasVisibleProgrammaticLabel(el, doc, win)) {
      continue;
    }
    issueCounter.value += 1;
    issues.push(
      makeV97Issue(
        `v97-ph-label-${issueCounter.value}`,
        'usability-placeholder-as-only-label',
        '3.3.2 Rótulos ou Instruções',
        'A',
        'warning',
        'Campo usa apenas placeholder sem <label> visível associado',
        `O placeholder "${placeholder.slice(0, 40)}" desaparece ao digitar ou usar autopreenchimento, deixando o usuário sem referência do que preencher.`,
        'Adicione um <label for="..."> visível acima ou ao lado do campo e reserve o placeholder apenas para exemplos curtos.',
        el,
        win,
      ),
    );
  }
  return issues;
}

function checkUnbreakableTextOverflow(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (issues.length >= MAX_OVERFLOW_ISSUES) {
      break;
    }
    const tag = el.tagName.toLowerCase();
    if (!OVERFLOW_CHECK_TAGS.has(tag) || isInsideAuditorHost(el) || !isElementVisible(el, win)) {
      continue;
    }
    const directText = getDirectTextContent(el);
    if (!directText || !/\S{24,}/.test(directText)) {
      continue;
    }
    const htmlEl = el as HTMLElement;
    const cw = htmlEl.clientWidth || 0;
    const sw = htmlEl.scrollWidth || 0;
    if (cw <= 0 || sw <= cw + 4) {
      continue;
    }
    const style = getCachedComputedStyle(el, getOwnerWindow(el, win));
    if (
      style.overflowX === 'auto' ||
      style.overflowX === 'scroll' ||
      style.textOverflow === 'ellipsis' ||
      style.overflowWrap === 'anywhere' ||
      style.overflowWrap === 'break-word' ||
      style.wordBreak === 'break-all'
    ) {
      continue;
    }
    issueCounter.value += 1;
    issues.push(
      makeV97Issue(
        `v97-unbreak-${issueCounter.value}`,
        'usability-unbreakable-text-overflow',
        '1.4.10 Refluxo',
        'AA',
        'warning',
        'Texto longo sem quebra causa estouro horizontal no container',
        `O conteúdo sem espaços extrapola a largura útil (${sw}px > ${cw}px) sem overflow-wrap: anywhere ou rolagem.`,
        'Aplique overflow-wrap: anywhere (ou overflow-x: auto em tabelas) para evitar corte ou sobreposição.',
        el,
        win,
      ),
    );
  }
  return issues;
}

function hasNearbyExpandControl(el: Element): boolean {
  const inside = el.querySelector('button, a');
  if (inside && EXPAND_CONTROL_RE.test(inside.textContent || '')) {
    return true;
  }
  const next = el.nextElementSibling;
  if (next && EXPAND_CONTROL_RE.test(next.textContent || '')) {
    return true;
  }
  return false;
}

function checkClippedScrollableContainer(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (issues.length >= MAX_CLIPPED_ISSUES) {
      break;
    }
    const tag = el.tagName.toLowerCase();
    if (
      !CLIPPED_CONTAINER_TAGS.has(tag) ||
      isInsideAuditorHost(el) ||
      !isElementVisible(el, win) ||
      isVisuallyClippedSrOnly(el, win)
    ) {
      continue;
    }
    const htmlEl = el as HTMLElement;
    const ch = htmlEl.clientHeight || 0;
    const sh = htmlEl.scrollHeight || 0;
    if (ch < 40 || sh <= ch + 16) {
      continue;
    }
    const style = getCachedComputedStyle(el, getOwnerWindow(el, win));
    if (
      (style.overflowY !== 'hidden' && style.overflowY !== 'clip') ||
      style.textOverflow === 'ellipsis' ||
      (style.webkitLineClamp && style.webkitLineClamp !== 'none')
    ) {
      continue;
    }
    const hasInteractive = Boolean(el.querySelector('button, a[href], input, select, textarea'));
    const textLen = (el.textContent || '').trim().length;
    if (!hasInteractive && textLen <= 60) {
      continue;
    }
    if (hasNearbyExpandControl(el)) {
      continue;
    }
    issueCounter.value += 1;
    issues.push(
      makeV97Issue(
        `v97-clipped-${issueCounter.value}`,
        'usability-clipped-scrollable-container',
        '1.4.10 Refluxo',
        'AA',
        'warning',
        'Container com overflow: hidden corta conteúdo verticalmente',
        `A altura real do conteúdo (${sh}px) ultrapassa a área visível (${ch}px) com overflow oculto, sem botão "Ver mais" nem barra de rolagem.`,
        'Remova a altura fixa / overflow: hidden, troque por overflow-y: auto ou adicione controle explícito para expandir.',
        el,
        win,
      ),
    );
  }
  return issues;
}

/**
 * Executa as 9 regras DOM/CSS de qualidade de implementação e usabilidade introduzidas na v9.7.
 */
export function analyzeV97ImplementationQualityRules(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  return [
    ...checkUnrenderedTemplateOrI18nKey(win, elements, issueCounter),
    ...checkHiddenRequiredBlocksSubmit(win, elements, issueCounter),
    ...checkOrphanSubmitOrBrokenFormAttr(doc, win, elements, issueCounter),
    ...checkBodyScrollLockedNoModal(doc, win, issueCounter),
    ...checkNumberInputForIdentifier(doc, win, elements, issueCounter),
    ...checkMalformedLinkHref(win, elements, issueCounter),
    ...checkPlaceholderAsOnlyLabel(doc, win, elements, issueCounter),
    ...checkUnbreakableTextOverflow(win, elements, issueCounter),
    ...checkClippedScrollableContainer(win, elements, issueCounter),
  ];
}
