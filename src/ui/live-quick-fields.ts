export interface QuickFieldSpec {
  fieldId: string;
  label: string;
  placeholder: string;
  kind: 'attribute' | 'text' | 'head-title' | 'label-for';
  attrName?: string;
  allowEmpty?: boolean;
  suggestions?: readonly string[];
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
};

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

  clone.textContent = value;
  return clone.outerHTML;
}
