import { AuditIssue } from '../types/audit';

export interface LiveFixDraft {
  kind: 'html' | 'css';
  draft: string;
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

function formatOpeningHtmlTag(element: Element): string {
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

function ensureControlId(el: Element, ruleId: string): string {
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

function patchRealElementHtml(element: Element, issue: LiveFixIssueInput): string | null {
  const after = issue.fixExample?.after;
  const tag = element.tagName.toLowerCase();
  const clone = element.cloneNode(true) as Element;
  const ownerDoc = element.ownerDocument;

  switch (issue.ruleId) {
    case 'img-alt-missing':
    case 'img-alt-quality-suspect': {
      clone.setAttribute(
        'alt',
        extractAttrFromExample(after, 'alt') ?? 'Descrição objetiva da imagem',
      );
      return clone.outerHTML;
    }
    case 'button-name-missing':
    case 'link-name-missing':
    case 'role-img-name-missing':
    case 'dialog-missing-label':
    case 'duplicate-landmark-missing-label': {
      const label =
        extractAttrFromExample(after, 'aria-label') ??
        (issue.ruleId === 'button-name-missing'
          ? 'Ação do botão'
          : issue.ruleId === 'link-name-missing'
            ? 'Abrir link'
            : issue.ruleId === 'dialog-missing-label'
              ? 'Janela de diálogo'
              : 'Descrição');
      clone.setAttribute('aria-label', label);
      for (const icon of Array.from(clone.querySelectorAll('svg, i'))) {
        if (!icon.hasAttribute('aria-hidden')) {
          icon.setAttribute('aria-hidden', 'true');
        }
      }
      return clone.outerHTML;
    }
    case 'link-generic-text':
    case 'link-purpose-link-only-aaa': {
      const nextText = extractInnerTextFromExample(after) ?? 'Acessar conteúdo detalhado';
      clone.textContent = nextText;
      return clone.outerHTML;
    }
    case 'link-new-window-without-warning': {
      const rel = new Set((clone.getAttribute('rel') || '').split(/\s+/).filter(Boolean));
      rel.add('noopener');
      rel.add('noreferrer');
      clone.setAttribute('rel', Array.from(rel).join(' '));
      if (!/nova\s+(aba|janela)|new\s+(tab|window)/i.test(clone.textContent || '')) {
        clone.appendChild(ownerDoc.createTextNode(' (abre em nova aba)'));
      }
      return clone.outerHTML;
    }
    case 'linked-document-missing-format-notice': {
      const badge = inferDocumentBadge(clone.getAttribute('href'));
      if (!new RegExp(`\\b${badge}\\b`, 'i').test(clone.textContent || '')) {
        clone.appendChild(ownerDoc.createTextNode(` (${badge})`));
      }
      return clone.outerHTML;
    }
    case 'heading-empty': {
      clone.textContent = extractInnerTextFromExample(after) ?? 'Título da seção';
      return clone.outerHTML;
    }
    case 'heading-order-skip': {
      const match = tag.match(/^h([2-6])$/);
      if (!match) {
        return null;
      }
      const nextLevel = Math.max(2, Number.parseInt(match[1], 10) - 1);
      const renamed = ownerDoc.createElement(`h${nextLevel}`);
      for (const attr of Array.from(clone.attributes)) {
        renamed.setAttribute(attr.name, attr.value);
      }
      renamed.innerHTML = clone.innerHTML;
      return renamed.outerHTML;
    }
    case 'positive-tabindex': {
      clone.setAttribute('tabindex', '0');
      return clone.outerHTML;
    }
    case 'focusable-aria-hidden': {
      clone.removeAttribute('aria-hidden');
      return clone.outerHTML;
    }
    case 'decorative-svg-missing-aria-hidden':
    case 'icon-font-missing-aria-hidden':
    case 'decorative-separator-missing-aria-hidden': {
      clone.setAttribute('aria-hidden', 'true');
      if (tag === 'svg') {
        clone.setAttribute('focusable', 'false');
      }
      return clone.outerHTML;
    }
    case 'redundant-title-attribute': {
      clone.removeAttribute('title');
      return clone.outerHTML;
    }
    case 'iframe-title-missing': {
      clone.setAttribute('title', extractAttrFromExample(after, 'title') ?? 'Conteúdo incorporado');
      return clone.outerHTML;
    }
    case 'html-lang-missing': {
      clone.setAttribute('lang', extractAttrFromExample(after, 'lang') ?? 'pt-BR');
      return formatOpeningHtmlTag(clone);
    }
    case 'document-title-missing': {
      return '<title>Título descritivo da página</title>';
    }
    case 'form-control-label-missing': {
      const id = ensureControlId(clone, issue.ruleId);
      const labelText = clone.getAttribute('placeholder') || clone.getAttribute('name') || 'Campo';
      return `<label for="${id}">${labelText}</label>\n${clone.outerHTML}`;
    }
    case 'input-autocomplete-missing': {
      const auto = extractAttrFromExample(after, 'autocomplete') ?? 'on';
      clone.setAttribute('autocomplete', auto);
      return clone.outerHTML;
    }
    case 'status-message-missing-live-region':
    case 'loading-indicator-not-announced': {
      clone.setAttribute('role', 'status');
      clone.setAttribute('aria-live', 'polite');
      return clone.outerHTML;
    }
    case 'interactive-role-not-focusable':
    case 'clickable-element-not-focusable': {
      if (!clone.hasAttribute('tabindex')) {
        clone.setAttribute('tabindex', '0');
      }
      if (!clone.hasAttribute('role') && tag !== 'button' && tag !== 'a') {
        clone.setAttribute('role', 'button');
      }
      return clone.outerHTML;
    }
    case 'anchor-without-href': {
      if (tag === 'a' && !clone.hasAttribute('href')) {
        clone.setAttribute('href', '#acao');
      }
      return clone.outerHTML;
    }
    case 'usability-icon-only-navigation': {
      const span = ownerDoc.createElement('span');
      span.textContent = clone.getAttribute('aria-label') || 'Rótulo';
      clone.appendChild(ownerDoc.createTextNode(' '));
      clone.appendChild(span);
      return clone.outerHTML;
    }
    case 'usability-generic-error-message': {
      clone.textContent =
        extractInnerTextFromExample(after) ??
        'Valor inválido. Verifique os dados e tente novamente.';
      return clone.outerHTML;
    }
    case 'usability-formatted-input-missing-hint': {
      const id = ensureControlId(clone, issue.ruleId);
      const hintId = `${id}-hint`;
      clone.setAttribute('aria-describedby', hintId);
      return `<small id="${hintId}">Ex.: informe no formato esperado</small>\n${clone.outerHTML}`;
    }
    case 'media-autoplay-without-control': {
      clone.removeAttribute('autoplay');
      clone.setAttribute('controls', '');
      return clone.outerHTML;
    }
    case 'table-complex-missing-scope': {
      for (const th of Array.from(clone.querySelectorAll('thead th, tr:first-child th'))) {
        if (!th.hasAttribute('scope')) {
          th.setAttribute('scope', 'col');
        }
      }
      return clone.outerHTML;
    }
    case 'rich-text-editor-missing-semantics': {
      clone.setAttribute('role', 'textbox');
      clone.setAttribute('aria-multiline', 'true');
      if (!clone.hasAttribute('aria-label')) {
        clone.setAttribute('aria-label', 'Editor de texto');
      }
      return clone.outerHTML;
    }
    default:
      return null;
  }
}

/**
 * Monta o rascunho inicial inteligente para o editor ao vivo:
 * - Para correções de CSS, retorna o CSS pronto com seletor real (para injeção via `<style>`).
 * - Para correções de HTML, aplica o patch sobre o elemento real da página preservando classes,
 *   `href`, `src`, estilos e filhos; usa o exemplo `after` apenas como fallback.
 */
export function buildSuggestedLiveDraft(
  element: Element | null | undefined,
  issue: LiveFixIssueInput,
): LiveFixDraft {
  const after = issue.fixExample?.after?.trim();
  if (after && isCssCodeInput(after)) {
    return {
      kind: 'css',
      draft: normalizeCssForLivePreview(after, issue.selector, false),
    };
  }

  if (element) {
    const patched = patchRealElementHtml(element, issue);
    if (patched) {
      return { kind: 'html', draft: patched };
    }
  }

  if (after) {
    const withoutComments = after.replace(/<!--[\s\S]*?-->/g, '').trim();
    if (HTML_TAG_RE.test(withoutComments)) {
      return { kind: 'html', draft: after };
    }
  }

  return {
    kind: 'html',
    draft: element ? element.outerHTML : issue.snippet || '',
  };
}
