import { inferSemanticInputType } from '../analyzers/implementation-quality-v96-rules';
import { AuditIssue } from '../types/audit';

export interface LiveFixDraft {
  kind: 'html' | 'css';
  draft: string;
  /** `auto`: correção confiável aplicável em 1 clique; `manual`: exige revisão no editor. */
  confidence: 'auto' | 'manual';
}

export type LiveFixIssueInput = Pick<
  AuditIssue,
  'ruleId' | 'selector' | 'snippet' | 'suggestedColorHex' | 'fixExample'
>;

const HTML_TAG_RE = /<[a-z][\s\S]*?>/i;
const STYLE_WRAPPER_RE = /^\s*<style\b[^>]*>([\s\S]*?)<\/style>\s*$/i;
const CSS_BLOCK_RE = /[^{}]+\{[^{}]*\}/;
const BARE_CSS_DECL_RE = /^[a-zA-Z-]+\s*:\s*[^;{}]+;?$/;

function stripCommentsAndStyleWrapper(raw: string): string {
  const wrapperMatch = raw.match(STYLE_WRAPPER_RE);
  const inner = wrapperMatch ? wrapperMatch[1] : raw;
  return inner
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .trim();
}

/**
 * Indica se o texto informado pelo usuário/regra representa código CSS (regras `{ ... }`,
 * declarações isoladas como `color: #334155;` ou bloco `<style>...</style>`) em vez de HTML.
 */
export function isCssCodeInput(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) {
    return false;
  }
  if (STYLE_WRAPPER_RE.test(trimmed)) {
    return true;
  }
  const stripped = stripCommentsAndStyleWrapper(trimmed);
  if (!stripped) {
    return false;
  }
  // Qualquer tag HTML real (ex.: <p style="color:red">) deve ser tratada como HTML.
  if (HTML_TAG_RE.test(stripped)) {
    return false;
  }
  if (CSS_BLOCK_RE.test(stripped)) {
    return true;
  }
  const lines = stripped
    .split(/\r?\n|;/)
    .map((line) => line.trim())
    .filter(Boolean);
  return lines.length > 0 && lines.every((line) => BARE_CSS_DECL_RE.test(line));
}

function addImportantToDeclarationBlock(blockBody: string): string {
  return blockBody
    .split(';')
    .map((rawDecl) => {
      const decl = rawDecl.trim();
      if (!decl) {
        return '';
      }
      const colonIdx = decl.indexOf(':');
      if (colonIdx === -1) {
        return decl;
      }
      const prop = decl.slice(0, colonIdx).trim();
      const val = decl.slice(colonIdx + 1).trim();
      if (!prop || !val || prop.startsWith('--') || /!important\s*$/i.test(val)) {
        return `${prop}: ${val}`;
      }
      return `${prop}: ${val} !important`;
    })
    .filter(Boolean)
    .join('; ');
}

function boostCssImportance(css: string): string {
  // Evita transformar blocos aninhados de @media/@supports incorretamente processando apenas blocos folha.
  return css.replace(/\{([^{}]*)\}/g, (_match, body: string) => {
    const boosted = addImportantToDeclarationBlock(body);
    return boosted ? `{ ${boosted}; }` : '{}';
  });
}

/**
 * Normaliza um trecho CSS para injeção segura via `<style>`: remove `<style>` e comentários,
 * envolve declarações soltas no `fallbackSelector` e opcionalmente aplica `!important`
 * para sobrescrever folhas de estilo existentes na prévia ao vivo.
 */
export function normalizeCssForLivePreview(
  rawCss: string,
  fallbackSelector?: string,
  boostImportance: boolean = true,
): string {
  const stripped = stripCommentsAndStyleWrapper(rawCss);
  if (!stripped) {
    return '';
  }
  const wrapped = CSS_BLOCK_RE.test(stripped)
    ? stripped
    : `${fallbackSelector?.trim() || '*'} {\n  ${stripped
        .split(/\r?\n|;/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => (line.endsWith(';') ? line : `${line};`))
        .join('\n  ')}\n}`;
  return boostImportance ? boostCssImportance(wrapped) : wrapped;
}

function extractAttrFromExample(afterText: string | undefined, attrName: string): string | null {
  if (!afterText) {
    return null;
  }
  const escaped = attrName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = afterText.match(new RegExp(`\\b${escaped}\\s*=\\s*"([^"]*)"`, 'i'));
  return match ? match[1] : null;
}

function extractInnerTextFromExample(afterText: string | undefined): string | null {
  if (!afterText) {
    return null;
  }
  const cleaned = afterText.replace(/<!--[\s\S]*?-->/g, '').trim();
  const match = cleaned.match(/^<[a-z0-9-]+\b[^>]*>([\s\S]*?)<\/[a-z0-9-]+>$/i);
  if (!match) {
    return null;
  }
  const text = match[1].replace(/<[^>]+>/g, '').trim();
  return text || null;
}

export function formatOpeningHtmlTag(element: Element): string {
  const tag = element.tagName.toLowerCase();
  const attrs = Array.from(element.attributes)
    .map((attr) => `${attr.name}="${attr.value.replace(/"/g, '&quot;')}"`)
    .join(' ');
  return attrs ? `<${tag} ${attrs}>` : `<${tag}>`;
}

function inferDocumentBadge(href: string | null): string {
  if (!href) {
    return 'documento';
  }
  const match = href.match(/\.(pdf|docx?|xlsx?|pptx?|odt|ods|odp|csv|zip)(?:$|[?#])/i);
  if (!match) {
    return 'documento';
  }
  return match[1].toUpperCase();
}

export function ensureControlId(el: Element, ruleId: string): string {
  if (el.id) {
    return el.id;
  }
  const nameAttr = (el.getAttribute('name') || el.getAttribute('type') || ruleId)
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-');
  const generated = `wcag-${nameAttr || 'campo'}`;
  el.setAttribute('id', generated);
  return generated;
}

interface RulePatchContext {
  element: Element;
  clone: Element;
  tag: string;
  ownerDoc: Document;
  after: string | undefined;
  ruleId: string;
}

/** Retorna o HTML corrigido a partir do clone do elemento real, ou `null` se não se aplica. */
type RulePatcher = (ctx: RulePatchContext) => string | null;

function setAttrAndSerialize(ctx: RulePatchContext, name: string, value: string): string {
  ctx.clone.setAttribute(name, value);
  return ctx.clone.outerHTML;
}

function removeAttrAndSerialize(ctx: RulePatchContext, name: string): string {
  ctx.clone.removeAttribute(name);
  return ctx.clone.outerHTML;
}

const ACCESSIBLE_NAME_FALLBACKS: Readonly<Record<string, string>> = {
  'button-name-missing': 'Ação do botão',
  'link-name-missing': 'Abrir link',
  'dialog-missing-label': 'Janela de diálogo',
};

const patchImgAlt: RulePatcher = (ctx) =>
  setAttrAndSerialize(
    ctx,
    'alt',
    extractAttrFromExample(ctx.after, 'alt') ?? 'Descrição objetiva da imagem',
  );

const patchAccessibleName: RulePatcher = (ctx) => {
  const label =
    extractAttrFromExample(ctx.after, 'aria-label') ??
    ACCESSIBLE_NAME_FALLBACKS[ctx.ruleId] ??
    'Descrição';
  ctx.clone.setAttribute('aria-label', label);
  // Ícones internos devem ser ocultados para não competir com o nome acessível.
  for (const icon of Array.from(ctx.clone.querySelectorAll('svg, i'))) {
    if (!icon.hasAttribute('aria-hidden')) {
      icon.setAttribute('aria-hidden', 'true');
    }
  }
  return ctx.clone.outerHTML;
};

const patchLinkText: RulePatcher = (ctx) => {
  ctx.clone.textContent = extractInnerTextFromExample(ctx.after) ?? 'Acessar conteúdo detalhado';
  return ctx.clone.outerHTML;
};

const patchDecorativeHidden: RulePatcher = (ctx) => {
  ctx.clone.setAttribute('aria-hidden', 'true');
  if (ctx.tag === 'svg') {
    ctx.clone.setAttribute('focusable', 'false');
  }
  return ctx.clone.outerHTML;
};

const patchLiveRegion: RulePatcher = (ctx) => {
  ctx.clone.setAttribute('role', 'status');
  ctx.clone.setAttribute('aria-live', 'polite');
  return ctx.clone.outerHTML;
};

const patchFocusableInteractive: RulePatcher = (ctx) => {
  if (!ctx.clone.hasAttribute('tabindex')) {
    ctx.clone.setAttribute('tabindex', '0');
  }
  if (!ctx.clone.hasAttribute('role') && ctx.tag !== 'button' && ctx.tag !== 'a') {
    ctx.clone.setAttribute('role', 'button');
  }
  return ctx.clone.outerHTML;
};

/**
 * Correções automáticas confiáveis por regra. É a fonte única de verdade para decidir se uma
 * ocorrência pode ser corrigida em 1 clique (ver `hasAutoFixCandidate`).
 */
const RULE_PATCHERS: Readonly<Record<string, RulePatcher>> = {
  'img-alt-missing': patchImgAlt,
  'img-alt-quality-suspect': patchImgAlt,
  'button-name-missing': patchAccessibleName,
  'link-name-missing': patchAccessibleName,
  'role-img-name-missing': patchAccessibleName,
  'dialog-missing-label': patchAccessibleName,
  'duplicate-landmark-missing-label': patchAccessibleName,
  'link-generic-text': patchLinkText,
  'link-purpose-link-only-aaa': patchLinkText,
  'link-new-window-without-warning': (ctx) => {
    const rel = new Set((ctx.clone.getAttribute('rel') || '').split(/\s+/).filter(Boolean));
    rel.add('noopener');
    rel.add('noreferrer');
    ctx.clone.setAttribute('rel', Array.from(rel).join(' '));
    if (!/nova\s+(aba|janela)|new\s+(tab|window)/i.test(ctx.clone.textContent || '')) {
      ctx.clone.appendChild(ctx.ownerDoc.createTextNode(' (abre em nova aba)'));
    }
    return ctx.clone.outerHTML;
  },
  'linked-document-missing-format-notice': (ctx) => {
    const badge = inferDocumentBadge(ctx.clone.getAttribute('href'));
    if (!new RegExp(`\\b${badge}\\b`, 'i').test(ctx.clone.textContent || '')) {
      ctx.clone.appendChild(ctx.ownerDoc.createTextNode(` (${badge})`));
    }
    return ctx.clone.outerHTML;
  },
  'heading-empty': (ctx) => {
    ctx.clone.textContent = extractInnerTextFromExample(ctx.after) ?? 'Título da seção';
    return ctx.clone.outerHTML;
  },
  'heading-order-skip': (ctx) => {
    const match = ctx.tag.match(/^h([2-6])$/);
    if (!match) {
      return null;
    }
    const nextLevel = Math.max(2, Number.parseInt(match[1], 10) - 1);
    const renamed = ctx.ownerDoc.createElement(`h${nextLevel}`);
    for (const attr of Array.from(ctx.clone.attributes)) {
      renamed.setAttribute(attr.name, attr.value);
    }
    renamed.innerHTML = ctx.clone.innerHTML;
    return renamed.outerHTML;
  },
  'positive-tabindex': (ctx) => setAttrAndSerialize(ctx, 'tabindex', '0'),
  'focusable-aria-hidden': (ctx) => removeAttrAndSerialize(ctx, 'aria-hidden'),
  'decorative-svg-missing-aria-hidden': patchDecorativeHidden,
  'icon-font-missing-aria-hidden': patchDecorativeHidden,
  'decorative-separator-missing-aria-hidden': patchDecorativeHidden,
  'redundant-title-attribute': (ctx) => removeAttrAndSerialize(ctx, 'title'),
  'iframe-title-missing': (ctx) =>
    setAttrAndSerialize(
      ctx,
      'title',
      extractAttrFromExample(ctx.after, 'title') ?? 'Conteúdo incorporado',
    ),
  'html-lang-missing': (ctx) => {
    ctx.clone.setAttribute('lang', extractAttrFromExample(ctx.after, 'lang') ?? 'pt-BR');
    return formatOpeningHtmlTag(ctx.clone);
  },
  'document-title-missing': () => '<title>Título descritivo da página</title>',
  'form-control-label-missing': (ctx) => {
    const id = ensureControlId(ctx.clone, ctx.ruleId);
    const labelText =
      ctx.clone.getAttribute('placeholder') || ctx.clone.getAttribute('name') || 'Campo';
    return `<label for="${id}">${labelText}</label>\n${ctx.clone.outerHTML}`;
  },
  'input-autocomplete-missing': (ctx) =>
    setAttrAndSerialize(
      ctx,
      'autocomplete',
      extractAttrFromExample(ctx.after, 'autocomplete') ?? 'on',
    ),
  'status-message-missing-live-region': patchLiveRegion,
  'loading-indicator-not-announced': patchLiveRegion,
  'interactive-role-not-focusable': patchFocusableInteractive,
  'clickable-element-not-focusable': patchFocusableInteractive,
  'anchor-without-href': (ctx) => {
    if (ctx.tag === 'a' && !ctx.clone.hasAttribute('href')) {
      ctx.clone.setAttribute('href', '#acao');
    }
    return ctx.clone.outerHTML;
  },
  'usability-icon-only-navigation': (ctx) => {
    const span = ctx.ownerDoc.createElement('span');
    span.textContent = ctx.clone.getAttribute('aria-label') || 'Rótulo';
    ctx.clone.appendChild(ctx.ownerDoc.createTextNode(' '));
    ctx.clone.appendChild(span);
    return ctx.clone.outerHTML;
  },
  'usability-generic-error-message': (ctx) => {
    ctx.clone.textContent =
      extractInnerTextFromExample(ctx.after) ??
      'Valor inválido. Verifique os dados e tente novamente.';
    return ctx.clone.outerHTML;
  },
  'usability-formatted-input-missing-hint': (ctx) => {
    const id = ensureControlId(ctx.clone, ctx.ruleId);
    const hintId = `${id}-hint`;
    ctx.clone.setAttribute('aria-describedby', hintId);
    return `<small id="${hintId}">Ex.: informe no formato esperado</small>\n${ctx.clone.outerHTML}`;
  },
  'media-autoplay-without-control': (ctx) => {
    ctx.clone.removeAttribute('autoplay');
    ctx.clone.setAttribute('controls', '');
    return ctx.clone.outerHTML;
  },
  'table-complex-missing-scope': (ctx) => {
    for (const th of Array.from(ctx.clone.querySelectorAll('thead th, tr:first-child th'))) {
      if (!th.hasAttribute('scope')) {
        th.setAttribute('scope', 'col');
      }
    }
    return ctx.clone.outerHTML;
  },
  'rich-text-editor-missing-semantics': (ctx) => {
    ctx.clone.setAttribute('role', 'textbox');
    ctx.clone.setAttribute('aria-multiline', 'true');
    if (!ctx.clone.hasAttribute('aria-label')) {
      ctx.clone.setAttribute('aria-label', 'Editor de texto');
    }
    return ctx.clone.outerHTML;
  },
  'usability-button-missing-type-in-form': (ctx) => setAttrAndSerialize(ctx, 'type', 'button'),
  'usability-unsafe-blank-or-mixed-content': (ctx) => {
    if ((ctx.clone.getAttribute('target') || '').toLowerCase() === '_blank') {
      const tokens = new Set(
        (ctx.clone.getAttribute('rel') || '')
          .split(/\s+/)
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean),
      );
      tokens.add('noopener');
      tokens.add('noreferrer');
      ctx.clone.setAttribute('rel', Array.from(tokens).join(' '));
    }
    for (const attr of ['href', 'src']) {
      const val = ctx.clone.getAttribute(attr);
      if (val && /^http:\/\//i.test(val.trim())) {
        ctx.clone.setAttribute(attr, val.trim().replace(/^http:\/\//i, 'https://'));
      }
    }
    return ctx.clone.outerHTML;
  },
  'usability-mask-maxlength-conflict': (ctx) => {
    const labelText = ctx.element.id
      ? ctx.ownerDoc.querySelector(`label[for="${ctx.element.id}"]`)?.textContent || ''
      : '';
    const blob = [
      ctx.clone.getAttribute('placeholder') || '',
      ctx.clone.getAttribute('name') || '',
      ctx.clone.getAttribute('id') || '',
      ctx.clone.getAttribute('aria-label') || '',
      labelText,
    ]
      .join(' ')
      .toLowerCase();
    let expected = 0;
    if (/\bcnpj\b|00\.000\.000\/0000-00/.test(blob)) expected = 18;
    else if (/\bcpf\b|000\.000\.000-00/.test(blob)) expected = 14;
    else if (/\bcep\b|00000-000/.test(blob)) expected = 9;
    else if (/\bdd\/mm\/(?:aaaa|yyyy)\b/.test(blob)) expected = 10;
    else if (/\(\d{2}\)\s*9?\d{4}-\d{4}|\btelefone\b|\bcelular\b/.test(blob)) expected = 15;
    if (expected === 0) {
      return null;
    }
    ctx.clone.setAttribute('maxlength', String(expected));
    return ctx.clone.outerHTML;
  },
  'usability-truncated-text-no-tooltip': (ctx) => {
    const fullText = (ctx.element.textContent || '').replace(/\s+/g, ' ').trim();
    if (!fullText) {
      return null;
    }
    ctx.clone.setAttribute('title', fullText);
    return ctx.clone.outerHTML;
  },
  'usability-dead-hash-link': (ctx) => {
    if (ctx.tag !== 'a') {
      return null;
    }
    const btn = ctx.ownerDoc.createElement('button');
    btn.setAttribute('type', 'button');
    for (const attr of Array.from(ctx.clone.attributes)) {
      const lower = attr.name.toLowerCase();
      if (lower === 'href' || lower === 'target' || lower === 'rel' || lower === 'download') {
        continue;
      }
      btn.setAttribute(attr.name, attr.value);
    }
    btn.innerHTML = ctx.clone.innerHTML;
    return btn.outerHTML;
  },
  'usability-input-generic-text-type': (ctx) => {
    const inferred = inferSemanticInputType(ctx.element, ctx.ownerDoc);
    if (!inferred) {
      return null;
    }
    ctx.clone.setAttribute('type', inferred.suggestedType);
    return ctx.clone.outerHTML;
  },
  'usability-number-input-for-identifier': (ctx) => {
    if (ctx.tag !== 'input') {
      return null;
    }
    ctx.clone.setAttribute('type', 'text');
    ctx.clone.setAttribute('inputmode', 'numeric');
    return ctx.clone.outerHTML;
  },
  'usability-hidden-required-blocks-submit': (ctx) => {
    if (ctx.tag !== 'input' && ctx.tag !== 'select' && ctx.tag !== 'textarea') {
      return null;
    }
    ctx.clone.setAttribute('disabled', '');
    return ctx.clone.outerHTML;
  },
  'usability-orphan-submit-or-broken-form-attr': (ctx) => {
    if (ctx.tag !== 'button' && ctx.tag !== 'input') {
      return null;
    }
    const existingForm = ctx.ownerDoc.querySelector('form[id]');
    if (existingForm?.id) {
      ctx.clone.setAttribute('form', existingForm.id);
      return ctx.clone.outerHTML;
    }
    if (ctx.tag === 'button') {
      ctx.clone.setAttribute('type', 'button');
      ctx.clone.removeAttribute('form');
      return ctx.clone.outerHTML;
    }
    return null;
  },
  'usability-placeholder-as-only-label': (ctx) => {
    if (ctx.tag !== 'input' && ctx.tag !== 'textarea') {
      return null;
    }
    const labelText = (
      ctx.element.getAttribute('aria-label') ||
      ctx.element.getAttribute('placeholder') ||
      ctx.element.getAttribute('name') ||
      'Campo'
    ).trim();
    const id =
      ctx.clone.getAttribute('id') ||
      `wcag-${(ctx.clone.getAttribute('name') || 'campo').toLowerCase().replace(/[^a-z0-9_-]/g, '-')}`;
    ctx.clone.setAttribute('id', id);
    const safeText = labelText.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const safeId = id.replace(/"/g, '&quot;');
    return `<label for="${safeId}">${safeText}</label>\n${ctx.clone.outerHTML}`;
  },
  'usability-autocomplete-off-blocks-autofill': (ctx) => {
    const type = (ctx.element.getAttribute('type') || '').toLowerCase();
    const nextVal =
      ctx.tag === 'input' && type === 'email'
        ? 'email'
        : ctx.tag === 'input' && type === 'password'
          ? 'current-password'
          : ctx.tag === 'input' && type === 'tel'
            ? 'tel'
            : 'on';
    ctx.clone.setAttribute('autocomplete', nextVal);
    return ctx.clone.outerHTML;
  },
  'usability-duplicate-interactive-id': (ctx) => {
    const oldId = ctx.clone.getAttribute('id');
    if (!oldId) {
      return null;
    }
    let suffix = 2;
    while (ctx.ownerDoc.getElementById(`${oldId}-${suffix}`)) {
      suffix += 1;
    }
    ctx.clone.setAttribute('id', `${oldId}-${suffix}`);
    return ctx.clone.outerHTML;
  },
  'usability-negative-tabindex-on-visible-cta': (ctx) => removeAttrAndSerialize(ctx, 'tabindex'),
  'usability-empty-or-self-reload-link': (ctx) => {
    const rawHref = (ctx.clone.getAttribute('href') || '').trim();
    if (rawHref === '') {
      ctx.clone.setAttribute('href', '#conteudo');
    } else {
      ctx.clone.setAttribute('aria-current', 'page');
    }
    return ctx.clone.outerHTML;
  },
  'usability-clickable-table-row-no-keyboard': (ctx) => {
    if (!ctx.clone.hasAttribute('tabindex')) {
      ctx.clone.setAttribute('tabindex', '0');
    }
    if (!ctx.clone.hasAttribute('role')) {
      ctx.clone.setAttribute('role', 'button');
    }
    return ctx.clone.outerHTML;
  },
  'usability-readonly-styled-as-editable': (ctx) => {
    ctx.clone.setAttribute('aria-readonly', 'true');
    if (!ctx.clone.hasAttribute('title')) {
      ctx.clone.setAttribute('title', 'Campo somente leitura');
    }
    return ctx.clone.outerHTML;
  },
  'html-lang-content-mismatch': (ctx) => {
    ctx.clone.setAttribute('lang', extractAttrFromExample(ctx.after, 'lang') ?? 'pt-BR');
    return formatOpeningHtmlTag(ctx.clone);
  },
  'usability-restrictive-maxlength': (ctx) => {
    ctx.clone.removeAttribute('maxlength');
    return ctx.clone.outerHTML;
  },
  'security-password-in-get-form': (ctx) => {
    ctx.clone.setAttribute('method', 'post');
    return ctx.clone.outerHTML;
  },
  'security-iframe-missing-sandbox': (ctx) => {
    ctx.clone.setAttribute('sandbox', 'allow-scripts');
    return ctx.clone.outerHTML;
  },
  'security-unsafe-referrer-or-opener-link': (ctx) => {
    const relTokens = new Set(
      (ctx.clone.getAttribute('rel') || '').toLowerCase().split(/\s+/).filter(Boolean),
    );
    relTokens.add('noopener');
    relTokens.add('noreferrer');
    if (ctx.tag === 'a' || ctx.tag === 'area' || ctx.tag === 'form') {
      ctx.clone.setAttribute('rel', Array.from(relTokens).join(' '));
    }
    if ((ctx.clone.getAttribute('referrerpolicy') || '').toLowerCase() === 'unsafe-url') {
      ctx.clone.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    }
    return ctx.clone.outerHTML;
  },
  'usability-paste-blocked-on-input': (ctx) => removeAttrAndSerialize(ctx, 'onpaste'),
  'usability-checkbox-radio-label-not-clickable': (ctx) => {
    const id = ensureControlId(ctx.clone, ctx.ruleId);
    const labelText = (
      ctx.element.nextElementSibling?.textContent ||
      ctx.element.nextSibling?.nodeValue ||
      'Opção'
    ).trim();
    return `<label for="${id}">${ctx.clone.outerHTML} ${labelText}</label>`;
  },
  'usability-image-missing-dimensions-cls': (ctx) => {
    const img = ctx.element as HTMLImageElement;
    const nw = img.naturalWidth > 0 ? img.naturalWidth : 300;
    const nh = img.naturalHeight > 0 ? img.naturalHeight : 200;
    if (!ctx.clone.hasAttribute('width')) {
      ctx.clone.setAttribute('width', String(nw));
    }
    if (!ctx.clone.hasAttribute('height')) {
      ctx.clone.setAttribute('height', String(nh));
    }
    return ctx.clone.outerHTML;
  },
};

type CssRulePatcher = (element: Element, selector: string) => string | null;

const CSS_RULE_PATCHERS: Readonly<Record<string, CssRulePatcher>> = {
  'usability-broken-or-distorted-image': (el, selector) => {
    if (el.tagName.toLowerCase() !== 'img') {
      return null;
    }
    const img = el as HTMLImageElement;
    if (!img.naturalWidth || img.naturalWidth <= 0) {
      return null;
    }
    return `${selector} { object-fit: contain !important; height: auto !important; }`;
  },
  'usability-false-affordance-pointer': (_el, selector) =>
    `${selector} { cursor: default !important; }`,
  'usability-interactive-control-obscured': (_el, selector) =>
    `${selector} { pointer-events: auto !important; position: relative !important; z-index: 10 !important; }`,
  'usability-horizontal-overflow-culprits': (_el, selector) =>
    `${selector} { max-width: 100% !important; box-sizing: border-box !important; overflow-x: auto !important; }`,
  'usability-tiny-font-size': (_el, selector) => `${selector} { font-size: 14px !important; }`,
  'usability-long-all-caps-text': (_el, selector) =>
    `${selector} { text-transform: none !important; }`,
  'usability-infinite-css-animation': (_el, selector) =>
    `${selector} { animation-iteration-count: 1 !important; animation-play-state: paused !important; }`,
  'usability-body-scroll-locked-no-modal': (_el, selector) =>
    `${selector} { overflow: auto !important; overflow-y: auto !important; position: static !important; }`,
  'usability-unbreakable-text-overflow': (_el, selector) =>
    `${selector} { overflow-wrap: anywhere !important; word-break: break-word !important; }`,
  'usability-clipped-scrollable-container': (_el, selector) =>
    `${selector} { overflow-y: auto !important; max-height: none !important; }`,
  'usability-fixed-width-unresponsive-embed': (_el, selector) =>
    `${selector} { max-width: 100% !important; height: auto !important; }`,
  'usability-invisible-click-blocker-overlay': (_el, selector) =>
    `${selector} { pointer-events: none !important; }`,
  'usability-crowded-interactive-targets': (_el, selector) =>
    `${selector} { margin: 4px !important; }`,
  'usability-text-selection-or-copy-blocked': (_el, selector) =>
    `${selector} { user-select: text !important; -webkit-user-select: text !important; }`,
  'usability-scroll-jacking': (_el, selector) =>
    `${selector} { scroll-snap-type: none !important; }`,
};

function patchRealElementHtml(element: Element, issue: LiveFixIssueInput): string | null {
  const patcher = RULE_PATCHERS[issue.ruleId];
  if (!patcher) {
    return null;
  }
  return patcher({
    element,
    clone: element.cloneNode(true) as Element,
    tag: element.tagName.toLowerCase(),
    ownerDoc: element.ownerDocument,
    after: issue.fixExample?.after,
    ruleId: issue.ruleId,
  });
}

/**
 * Indica, sem montar o rascunho, se a ocorrência tem uma correção automática confiável
 * (patch por regra sobre o elemento real ou CSS sugerido). Usado para oferecer o botão
 * de 1 clique e a contagem do "Aplicar todas".
 */
export function hasAutoFixCandidate(
  issue: LiveFixIssueInput & { elementRef?: Element | null },
): boolean {
  if (!issue.elementRef) {
    return false;
  }
  if (Object.prototype.hasOwnProperty.call(RULE_PATCHERS, issue.ruleId)) {
    return true;
  }
  if (Object.prototype.hasOwnProperty.call(CSS_RULE_PATCHERS, issue.ruleId)) {
    return Boolean(CSS_RULE_PATCHERS[issue.ruleId](issue.elementRef, issue.selector));
  }
  const after = issue.fixExample?.after?.trim();
  return Boolean(after && isCssCodeInput(after));
}

/**
 * Monta o rascunho inicial inteligente para o editor ao vivo:
 * - Para correções de CSS, retorna o CSS pronto com seletor real (para injeção via `<style>`).
 * - Para correções de HTML, aplica o patch sobre o elemento real da página preservando classes,
 *   `href`, `src`, estilos e filhos; usa o exemplo `after` apenas como fallback.
 *
 * `confidence: 'auto'` significa que o rascunho pode ser aplicado sem revisão (1 clique);
 * `'manual'` indica exemplo genérico/HTML atual que exige ajuste humano antes de aplicar.
 */
export function buildSuggestedLiveDraft(
  element: Element | null | undefined,
  issue: LiveFixIssueInput,
): LiveFixDraft {
  if (element && Object.prototype.hasOwnProperty.call(CSS_RULE_PATCHERS, issue.ruleId)) {
    const cssPatch = CSS_RULE_PATCHERS[issue.ruleId](element, issue.selector);
    if (cssPatch) {
      return { kind: 'css', draft: cssPatch, confidence: 'auto' };
    }
  }

  const after = issue.fixExample?.after?.trim();
  if (after && isCssCodeInput(after)) {
    return {
      kind: 'css',
      draft: normalizeCssForLivePreview(after, issue.selector, false),
      confidence: 'auto',
    };
  }

  if (element) {
    const patched = patchRealElementHtml(element, issue);
    if (patched) {
      return { kind: 'html', draft: patched, confidence: 'auto' };
    }
  }

  if (after) {
    const withoutComments = after.replace(/<!--[\s\S]*?-->/g, '').trim();
    if (HTML_TAG_RE.test(withoutComments)) {
      return { kind: 'html', draft: after, confidence: 'manual' };
    }
  }

  return {
    kind: 'html',
    draft: element ? element.outerHTML : issue.snippet || '',
    confidence: 'manual',
  };
}
