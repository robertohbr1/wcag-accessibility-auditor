import { isInsideAuditorHost } from '../dom/element-inspector';

export type QuickFieldDynamicSuggestionsKind =
  'form-control-ids' | 'section-anchor-ids' | 'form-ids';

export interface QuickFieldSpec {
  fieldId: string;
  label: string;
  placeholder: string;
  kind: 'attribute' | 'text' | 'head-title' | 'label-for' | 'describedby-hint';
  attrName?: string;
  allowEmpty?: boolean;
  suggestions?: readonly string[];
  dynamicSuggestionsKind?: QuickFieldDynamicSuggestionsKind;
}

const IMG_ALT_SPEC: QuickFieldSpec = {
  fieldId: 'img-alt',
  label: 'Texto alternativo (alt):',
  placeholder: 'Descreva a imagem ou deixe vazio se decorativa',
  kind: 'attribute',
  attrName: 'alt',
  allowEmpty: true,
  suggestions: [''],
};

const ARIA_LABEL_SPEC: QuickFieldSpec = {
  fieldId: 'aria-label',
  label: 'Nome acessível (aria-label):',
  placeholder: 'Ex.: Abrir menu, Pesquisar, Fechar janela',
  kind: 'attribute',
  attrName: 'aria-label',
};

const LINK_TEXT_SPEC: QuickFieldSpec = {
  fieldId: 'link-text',
  label: 'Texto descritivo do link:',
  placeholder: 'Ex.: Consultar edital completo',
  kind: 'text',
};

const QUICK_FIELD_SPECS: Readonly<Record<string, QuickFieldSpec>> = {
  'img-alt-missing': IMG_ALT_SPEC,
  'img-alt-quality-suspect': IMG_ALT_SPEC,
  'button-name-missing': ARIA_LABEL_SPEC,
  'link-name-missing': ARIA_LABEL_SPEC,
  'role-img-name-missing': ARIA_LABEL_SPEC,
  'dialog-missing-label': ARIA_LABEL_SPEC,
  'duplicate-landmark-missing-label': ARIA_LABEL_SPEC,
  'iframe-title-missing': {
    fieldId: 'iframe-title',
    label: 'Título do iframe (title):',
    placeholder: 'Ex.: Mapa da unidade ou vídeo institucional',
    kind: 'attribute',
    attrName: 'title',
  },
  'html-lang-missing': {
    fieldId: 'html-lang',
    label: 'Idioma da página (lang):',
    placeholder: 'Ex.: pt-BR',
    kind: 'attribute',
    attrName: 'lang',
    suggestions: ['pt-BR', 'en', 'es'],
  },
  'document-title-missing': {
    fieldId: 'document-title',
    label: 'Título da página (<title>):',
    placeholder: 'Ex.: Serviços ao Cidadão — Portal Oficial',
    kind: 'head-title',
  },
  'link-generic-text': LINK_TEXT_SPEC,
  'link-purpose-link-only-aaa': LINK_TEXT_SPEC,
  'heading-empty': {
    fieldId: 'heading-text',
    label: 'Texto do título:',
    placeholder: 'Ex.: Documentos necessários',
    kind: 'text',
  },
  'input-autocomplete-missing': {
    fieldId: 'input-autocomplete',
    label: 'Atributo autocomplete:',
    placeholder: 'Ex.: email, name, tel',
    kind: 'attribute',
    attrName: 'autocomplete',
    suggestions: ['name', 'email', 'tel', 'postal-code', 'street-address', 'organization'],
  },
  'form-control-label-missing': {
    fieldId: 'form-label',
    label: 'Rótulo visível (<label>):',
    placeholder: 'Ex.: CPF, Nome completo, E-mail',
    kind: 'label-for',
  },
  'usability-label-for-broken': {
    fieldId: 'label-for-target',
    label: 'Campo de destino (for):',
    placeholder: 'Escolha ou digite o id do campo',
    kind: 'attribute',
    attrName: 'for',
    dynamicSuggestionsKind: 'form-control-ids',
  },
  'usability-broken-internal-anchor': {
    fieldId: 'anchor-href',
    label: 'Âncora de destino (#id):',
    placeholder: 'Ex.: #conteudo-principal',
    kind: 'attribute',
    attrName: 'href',
    dynamicSuggestionsKind: 'section-anchor-ids',
  },
  'mobile-input-missing-inputmode': {
    fieldId: 'input-mode',
    label: 'Teclado mobile (inputmode):',
    placeholder: 'numeric, tel, email...',
    kind: 'attribute',
    attrName: 'inputmode',
    suggestions: ['numeric', 'tel', 'email', 'decimal', 'url', 'search'],
  },
  'usability-generic-error-message': {
    fieldId: 'generic-error-text',
    label: 'Mensagem de erro específica:',
    placeholder: 'Ex.: Informe um CPF válido com 11 dígitos',
    kind: 'text',
  },
  'usability-formatted-input-missing-hint': {
    fieldId: 'formatted-input-hint',
    label: 'Dica de formato (aria-describedby):',
    placeholder: 'Ex.: Formato: 000.000.000-00',
    kind: 'describedby-hint',
    suggestions: [
      'Formato: 000.000.000-00',
      'Formato: dd/mm/aaaa',
      'Formato: (00) 00000-0000',
      'Formato: 00000-000',
    ],
  },
  'usability-malformed-link-href': {
    fieldId: 'malformed-link-href',
    label: 'URL corrigida (href):',
    placeholder: 'Ex.: /processo/12345 ou https://...',
    kind: 'attribute',
    attrName: 'href',
  },
  'usability-orphan-submit-or-broken-form-attr': {
    fieldId: 'orphan-submit-form',
    label: 'ID do formulário (form):',
    placeholder: 'Escolha ou digite o id do <form>',
    kind: 'attribute',
    attrName: 'form',
    dynamicSuggestionsKind: 'form-ids',
  },
  'usability-placeholder-as-only-label': {
    fieldId: 'placeholder-visible-label',
    label: 'Rótulo visível (<label>):',
    placeholder: 'Ex.: E-mail institucional',
    kind: 'label-for',
  },
};

/**
 * Resolve sugestões estáticas ou dinâmicas (IDs reais de campos e seções do documento)
 * para alimentar chips clicáveis e `<datalist>` nos campos rápidos.
 */
export function resolveQuickFieldSuggestions(element: Element, spec: QuickFieldSpec): string[] {
  if (!spec.dynamicSuggestionsKind) {
    return spec.suggestions ? [...spec.suggestions] : [];
  }
  const ownerDoc = element.ownerDocument;
  const seen = new Set<string>();
  const results: string[] = [];

  if (spec.dynamicSuggestionsKind === 'form-control-ids') {
    const controls = ownerDoc.querySelectorAll(
      'input:not([type="hidden"])[id], select[id], textarea[id], button[id]',
    );
    for (const ctrl of Array.from(controls)) {
      if (results.length >= 12 || isInsideAuditorHost(ctrl)) {
        continue;
      }
      const id = ctrl.id.trim();
      if (id && !seen.has(id)) {
        seen.add(id);
        results.push(id);
      }
    }
    return results;
  }

  if (spec.dynamicSuggestionsKind === 'form-ids') {
    const forms = ownerDoc.querySelectorAll('form[id]');
    for (const form of Array.from(forms)) {
      if (results.length >= 12 || isInsideAuditorHost(form)) {
        continue;
      }
      const id = form.id.trim();
      if (id && !seen.has(id)) {
        seen.add(id);
        results.push(id);
      }
    }
    return results;
  }

  const prioritized = ownerDoc.querySelectorAll(
    'main[id], section[id], article[id], h1[id], h2[id], h3[id], [id]',
  );
  for (const node of Array.from(prioritized)) {
    if (results.length >= 12 || isInsideAuditorHost(node)) {
      continue;
    }
    const id = node.id.trim();
    if (id && !seen.has(id)) {
      seen.add(id);
      results.push(`#${id}`);
    }
  }
  return results;
}

function escapeHtmlText(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatOpeningHtmlTag(element: Element): string {
  const tag = element.tagName.toLowerCase();
  const attrs = Array.from(element.attributes)
    .map((attr) => `${attr.name}="${attr.value.replace(/"/g, '&quot;')}"`)
    .join(' ');
  return attrs ? `<${tag} ${attrs}>` : `<${tag}>`;
}

function extractAttrFromDraft(draft: string | undefined, attrName: string): string | null {
  if (!draft) {
    return null;
  }
  const escaped = attrName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = draft.match(new RegExp(`\\b${escaped}\\s*=\\s*"([^"]*)"`, 'i'));
  return match ? match[1] : null;
}

function extractTagInnerText(draft: string | undefined, tagName?: string): string | null {
  if (!draft) {
    return null;
  }
  const cleaned = draft.replace(/<!--[\s\S]*?-->/g, '').trim();
  const pattern = tagName
    ? new RegExp(`<${tagName}\\b[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i')
    : /^<[a-z0-9-]+\b[^>]*>([\s\S]*?)<\/[a-z0-9-]+>$/i;
  const match = cleaned.match(pattern);
  if (!match) {
    return null;
  }
  const text = match[1].replace(/<[^>]+>/g, '').trim();
  return text || null;
}

function ensureControlId(el: Element, ruleId: string): string {
  if (el.id) {
    return el.id;
  }
  const rawName = (el.getAttribute('name') || el.getAttribute('type') || ruleId)
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-');
  const generated = `wcag-${rawName || 'campo'}`;
  el.setAttribute('id', generated);
  return generated;
}

/**
 * Retorna a definição do campo rápido para a regra informada, ou `null` se a regra
 * não possui edição direta por atributo/texto simples.
 */
export function getQuickFieldSpecForRule(ruleId: string): QuickFieldSpec | null {
  return QUICK_FIELD_SPECS[ruleId] ?? null;
}

/**
 * Lê o valor inicial do campo rápido a partir do elemento real ou, se vazio, do rascunho sugerido.
 */
export function readQuickFieldValue(
  element: Element,
  spec: QuickFieldSpec,
  suggestedDraft?: string,
): string {
  if (spec.kind === 'head-title') {
    const current = element.querySelector('title')?.textContent?.trim() ?? '';
    return current || extractTagInnerText(suggestedDraft, 'title') || '';
  }
  if (spec.kind === 'attribute' && spec.attrName) {
    const current = element.getAttribute(spec.attrName);
    if (current !== null && current.length > 0) {
      return current;
    }
    if (current === '' && spec.allowEmpty) {
      return '';
    }
    return extractAttrFromDraft(suggestedDraft, spec.attrName) ?? '';
  }
  if (spec.kind === 'describedby-hint') {
    const describedBy = (element.getAttribute('aria-describedby') || '').trim();
    if (describedBy) {
      const firstId = describedBy.split(/\s+/)[0];
      const existing = element.ownerDocument.getElementById(firstId);
      const text = existing?.textContent?.trim();
      if (text) {
        return text;
      }
    }
    return extractTagInnerText(suggestedDraft, 'small') || '';
  }
  if (spec.kind === 'label-for') {
    const id = element.id;
    if (id) {
      const existingLabel = element.ownerDocument.querySelector(
        `label[for="${CSS.escape ? CSS.escape(id) : id}"]`,
      );
      const text = existingLabel?.textContent?.trim();
      if (text) {
        return text;
      }
    }
    return (
      element.getAttribute('placeholder')?.trim() ||
      element.getAttribute('name')?.trim() ||
      extractTagInnerText(suggestedDraft, 'label') ||
      ''
    );
  }
  return element.textContent?.trim() || extractTagInnerText(suggestedDraft) || '';
}

/**
 * Gera o trecho HTML completo a partir do valor digitado no campo rápido,
 * preservando classes, atributos e filhos do elemento original.
 */
export function buildHtmlFromQuickFieldValue(
  element: Element,
  spec: QuickFieldSpec,
  value: string,
  ruleId: string,
): string {
  if (spec.kind === 'head-title') {
    return `<title>${escapeHtmlText(value)}</title>`;
  }

  const clone = element.cloneNode(true) as Element;
  const tag = element.tagName.toLowerCase();

  if (spec.kind === 'attribute' && spec.attrName) {
    clone.setAttribute(spec.attrName, value);
    if (spec.attrName === 'aria-label') {
      // Oculta ícones decorativos internos para não competir com o nome acessível.
      for (const icon of Array.from(clone.querySelectorAll('svg, i'))) {
        if (!icon.hasAttribute('aria-hidden')) {
          icon.setAttribute('aria-hidden', 'true');
        }
      }
    }
    if (tag === 'html') {
      return formatOpeningHtmlTag(clone);
    }
    return clone.outerHTML;
  }

  if (spec.kind === 'label-for') {
    const id = ensureControlId(clone, ruleId);
    return `<label for="${escapeHtmlText(id)}">${escapeHtmlText(value)}</label>\n${clone.outerHTML}`;
  }

  if (spec.kind === 'describedby-hint') {
    const id = ensureControlId(clone, ruleId);
    const hintId = `${id}-hint`;
    const tokens = new Set(
      (clone.getAttribute('aria-describedby') || '')
        .split(/\s+/)
        .map((t) => t.trim())
        .filter(Boolean),
    );
    tokens.add(hintId);
    clone.setAttribute('aria-describedby', Array.from(tokens).join(' '));
    return `${clone.outerHTML}\n<small id="${escapeHtmlText(hintId)}">${escapeHtmlText(value)}</small>`;
  }

  clone.textContent = value;
  return clone.outerHTML;
}
