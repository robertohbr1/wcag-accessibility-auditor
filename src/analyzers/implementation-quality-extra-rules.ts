import { findElementByIdInRoot, getOwnerWindow } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isHiddenFromScreenReader,
  isInsideAuditorHost,
} from '../dom/element-inspector';
import { getCachedComputedStyle } from '../dom/layout-snapshot-cache';
import { AuditIssue } from '../types/audit';
import { findHorizontalOverflowCulprits } from './layout-overlap-detector';

const LABELABLE_TAGS = new Set([
  'input',
  'select',
  'textarea',
  'meter',
  'output',
  'progress',
  'button',
]);

const INTERACTIVE_ANCESTOR_SELECTOR =
  'a[href], button, label, summary, [role="button"], [role="link"], [onclick]';

const FALSE_AFFORDANCE_TAGS = 'div, span, p, img, li, h1, h2, h3, h4, h5, h6';

const GENERIC_FONT_FAMILIES = new Set([
  'serif',
  'sans-serif',
  'monospace',
  'cursive',
  'fantasy',
  'system-ui',
  'ui-sans-serif',
  'ui-serif',
  'ui-monospace',
  'inherit',
  'initial',
  'unset',
]);

const NON_NAME_INPUT_TYPES = new Set(['button', 'submit', 'reset', 'image', 'search', 'hidden']);

const PUA_CHAR_RE = /[\uE000-\uF8FF]/;
const MAX_OVERFLOW_ISSUES = 5;
const MAX_FIXED_HEIGHT_RATIO = 0.3;

interface MaskFormatSpec {
  id: string;
  label: string;
  pattern: RegExp;
  expectedMaskedLength: number;
}

const MASK_FORMAT_SPECS: ReadonlyArray<MaskFormatSpec> = [
  {
    id: 'cnpj',
    label: 'CNPJ',
    pattern: /\bcnpj\b|00\.000\.000\/0000-00/i,
    expectedMaskedLength: 18,
  },
  { id: 'cpf', label: 'CPF', pattern: /\bcpf\b|000\.000\.000-00/i, expectedMaskedLength: 14 },
  { id: 'cep', label: 'CEP', pattern: /\bcep\b|00000-000/i, expectedMaskedLength: 9 },
  {
    id: 'date',
    label: 'data (dd/mm/aaaa)',
    pattern: /\bdd\/mm\/(?:aaaa|yyyy)\b/i,
    expectedMaskedLength: 10,
  },
  {
    id: 'phone',
    label: 'telefone',
    pattern: /\(\d{2}\)\s*9?\d{4}-\d{4}/,
    expectedMaskedLength: 14,
  },
];

function makeExtraQualityIssue(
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

function checkBrokenLabelFor(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (el.tagName.toLowerCase() !== 'label' || !isElementVisible(el, win)) {
      continue;
    }
    const forId = (el.getAttribute('for') || '').trim();
    if (!forId) {
      continue;
    }
    const ownerDoc = el.ownerDocument || doc;
    const target = findElementByIdInRoot(el, forId, ownerDoc);
    if (!target) {
      issueCounter.value += 1;
      issues.push(
        makeExtraQualityIssue(
          `iq-label-for-${issueCounter.value}`,
          'usability-label-for-broken',
          '1.3.1 Informações e Relações',
          'A',
          `Atributo for="${forId}" em <label> não encontra elemento correspondente`,
          `Nenhum elemento com id="${forId}" existe no documento/escopo. Clicar no rótulo não foca o campo e leitores de tela perdem a associação.`,
          `Crie o campo com id="${forId}" ou corrija o atributo for do <label>.`,
          el,
          win,
        ),
      );
      continue;
    }
    const targetTag = target.tagName.toLowerCase();
    const isHiddenInput =
      targetTag === 'input' && (target.getAttribute('type') || '').toLowerCase() === 'hidden';
    if (!LABELABLE_TAGS.has(targetTag) || isHiddenInput) {
      issueCounter.value += 1;
      issues.push(
        makeExtraQualityIssue(
          `iq-label-target-${issueCounter.value}`,
          'usability-label-for-broken',
          '1.3.1 Informações e Relações',
          'A',
          `Atributo for="${forId}" aponta para <${targetTag}> que não é um campo rotulável`,
          `Em HTML, <label for> deve referenciar input (não hidden), select, textarea, button, output, meter ou progress.`,
          'Associe o atributo for ao id do controle de formulário real.',
          el,
          win,
        ),
      );
    }
  }
  return issues;
}

function checkNestedOrBrokenForms(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const radiosByFormAndName = new Map<Element, Map<string, Element[]>>();

  for (const el of elements) {
    if (isInsideAuditorHost(el) || !isElementVisible(el, win)) {
      continue;
    }
    const tag = el.tagName.toLowerCase();
    if (tag === 'form' && el.parentElement?.closest('form')) {
      issueCounter.value += 1;
      issues.push(
        makeExtraQualityIssue(
          `iq-nested-form-${issueCounter.value}`,
          'usability-nested-or-broken-form',
          '3.3.2 Rótulos ou Instruções',
          'A',
          'Formulário <form> aninhado dentro de outro <form>',
          'HTML proíbe <form> dentro de <form>; o navegador ignora ou quebra o fechamento, causando envio incorreto dos dados.',
          'Mova o formulário interno para fora ou use atributo form="id" nos campos associados.',
          el,
          win,
        ),
      );
      continue;
    }

    if (tag === 'input' && (el.getAttribute('type') || '').toLowerCase() === 'radio') {
      const form = el.closest('form');
      if (form) {
        const nameKey = (el.getAttribute('name') || '').trim();
        const formMap = radiosByFormAndName.get(form) ?? new Map<string, Element[]>();
        const list = formMap.get(nameKey) ?? [];
        list.push(el);
        formMap.set(nameKey, list);
        radiosByFormAndName.set(form, formMap);
      }
    }

    if (tag === 'input' || tag === 'select' || tag === 'textarea') {
      const inputType = (el.getAttribute('type') || 'text').toLowerCase();
      if (tag === 'input' && NON_NAME_INPUT_TYPES.has(inputType)) {
        continue;
      }
      if ((el.getAttribute('name') || '').trim()) {
        continue;
      }
      const form = el.closest('form');
      if (!form) {
        continue;
      }
      const hasAction = Boolean((form.getAttribute('action') || '').trim());
      const hasJsHandler = form.hasAttribute('onsubmit') || form.hasAttribute('data-js-submit');
      if (hasAction && !hasJsHandler) {
        issueCounter.value += 1;
        issues.push(
          makeExtraQualityIssue(
            `iq-form-no-name-${issueCounter.value}`,
            'usability-nested-or-broken-form',
            '3.3.2 Rótulos ou Instruções',
            'A',
            'Campo dentro de <form action> sem atributo name',
            'Campos sem name não são enviados em submissões HTML tradicionais, perdendo silenciosamente o valor digitado pelo usuário.',
            'Adicione um atributo name descritivo ao campo ou gerencie o envio explicitamente via JavaScript.',
            el,
            win,
          ),
        );
      }
    }
  }

  for (const [form, groupMap] of radiosByFormAndName.entries()) {
    for (const [nameKey, radios] of groupMap.entries()) {
      if (radios.length === 1 && !form.hasAttribute('data-single-radio-ok')) {
        const target = radios[0];
        issueCounter.value += 1;
        issues.push(
          makeExtraQualityIssue(
            `iq-lone-radio-${issueCounter.value}`,
            'usability-nested-or-broken-form',
            '3.3.2 Rótulos ou Instruções',
            'A',
            nameKey
              ? `Botão de rádio solitário no grupo "${nameKey}"`
              : 'Botão de rádio solitário sem atributo name',
            'Um único <input type="radio"> não pode ser desmarcado pelo usuário após selecionado; use checkbox para escolha única binária.',
            'Agrupe pelo menos dois radios com o mesmo name ou substitua por <input type="checkbox">.',
            target,
            win,
          ),
        );
      }
    }
  }

  return issues;
}

function checkBrokenSelectOrDatalist(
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
    if (tag === 'select') {
      const options = Array.from(el.querySelectorAll('option'));
      const validOptions = options.filter(
        (opt) => !opt.hasAttribute('disabled') && Boolean((opt.textContent || '').trim()),
      );
      if (options.length === 0 || validOptions.length === 0) {
        issueCounter.value += 1;
        issues.push(
          makeExtraQualityIssue(
            `iq-empty-select-${issueCounter.value}`,
            'usability-broken-select-or-datalist',
            '3.3.2 Rótulos ou Instruções',
            'A',
            'Campo <select> sem opções válidas selecionáveis',
            'O menu suspenso está vazio ou contém apenas opções desabilitadas/sem texto, impedindo a escolha pelo usuário.',
            'Popule o <select> com elementos <option> habilitados ou exiba estado de carregamento/erro claro.',
            el,
            win,
          ),
        );
      }
    } else if (tag === 'input') {
      const listId = (el.getAttribute('list') || '').trim();
      if (!listId) {
        continue;
      }
      const ownerDoc = el.ownerDocument || doc;
      const target = findElementByIdInRoot(el, listId, ownerDoc);
      if (!target || target.tagName.toLowerCase() !== 'datalist') {
        issueCounter.value += 1;
        issues.push(
          makeExtraQualityIssue(
            `iq-broken-datalist-${issueCounter.value}`,
            'usability-broken-select-or-datalist',
            '3.3.2 Rótulos ou Instruções',
            'A',
            `Atributo list="${listId}" não aponta para um <datalist> existente`,
            `O campo referencia <datalist id="${listId}">, mas esse elemento não existe no documento, desativando as sugestões.`,
            `Adicione <datalist id="${listId}"> com <option> válidas ou remova o atributo list.`,
            el,
            win,
          ),
        );
      }
    }
  }
  return issues;
}

function collectInputFormatContextText(doc: Document, input: Element): string {
  const parts: string[] = [
    input.getAttribute('placeholder') || '',
    input.getAttribute('aria-label') || '',
    input.getAttribute('title') || '',
    input.getAttribute('name') || '',
  ];
  const ownerDoc = input.ownerDocument || doc;
  const id = (input.getAttribute('id') || '').trim();
  if (id) {
    const label = ownerDoc.querySelector(`label[for="${id.replace(/"/g, '\\"')}"]`);
    if (label?.textContent) {
      parts.push(label.textContent);
    }
  }
  const describedBy = (input.getAttribute('aria-describedby') || '').trim();
  if (describedBy) {
    for (const refId of describedBy.split(/\s+/)) {
      const refEl = findElementByIdInRoot(input, refId, ownerDoc);
      if (refEl?.textContent) {
        parts.push(refEl.textContent);
      }
    }
  }
  return parts.join(' ');
}

function checkMaskMaxlengthConflict(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (
      isInsideAuditorHost(el) ||
      el.tagName.toLowerCase() !== 'input' ||
      !isElementVisible(el, win)
    ) {
      continue;
    }
    const rawMax = el.getAttribute('maxlength');
    if (!rawMax) {
      continue;
    }
    const maxLen = parseInt(rawMax, 10);
    if (Number.isNaN(maxLen) || maxLen <= 0) {
      continue;
    }
    const contextText = collectInputFormatContextText(doc, el);
    for (const spec of MASK_FORMAT_SPECS) {
      if (!spec.pattern.test(contextText)) {
        continue;
      }
      const hasPunctuationExample =
        /[.\-/()]/.test(el.getAttribute('placeholder') || '') ||
        /[.\-/()]/.test(contextText.match(spec.pattern)?.[0] || '');
      if (hasPunctuationExample && maxLen < spec.expectedMaskedLength) {
        issueCounter.value += 1;
        issues.push(
          makeExtraQualityIssue(
            `iq-mask-maxlen-${issueCounter.value}`,
            'usability-mask-maxlength-conflict',
            '3.3.2 Rótulos ou Instruções',
            'A',
            `maxlength="${maxLen}" pode truncar o formato mascarado de ${spec.label} (${spec.expectedMaskedLength} caracteres)`,
            `O campo indica máscara/formato de ${spec.label} com pontuação, mas maxlength="${maxLen}" corta os últimos dígitos ao colar ou digitar com separadores.`,
            `Ajuste maxlength para pelo menos ${spec.expectedMaskedLength} (ou remova o limite e normalize os dígitos ao validar).`,
            el,
            win,
          ),
        );
        break;
      }
    }
  }
  return issues;
}

function checkFalseAffordancePointer(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (
      isInsideAuditorHost(el) ||
      !el.matches(FALSE_AFFORDANCE_TAGS) ||
      !isElementVisible(el, win) ||
      isHiddenFromScreenReader(el, win)
    ) {
      continue;
    }
    if (
      el.hasAttribute('role') ||
      el.hasAttribute('tabindex') ||
      el.hasAttribute('onclick') ||
      el.hasAttribute('contenteditable') ||
      el.hasAttribute('data-action') ||
      el.hasAttribute('data-toggle') ||
      el.hasAttribute('data-bs-toggle')
    ) {
      continue;
    }
    if (el.closest(INTERACTIVE_ANCESTOR_SELECTOR)) {
      continue;
    }
    const style = getCachedComputedStyle(el, getOwnerWindow(el, win));
    if (style.cursor !== 'pointer') {
      continue;
    }
    issueCounter.value += 1;
    issues.push(
      makeExtraQualityIssue(
        `iq-false-pointer-${issueCounter.value}`,
        'usability-false-affordance-pointer',
        '3.2.4 Identificação Consistente',
        'AA',
        `Elemento <${el.tagName.toLowerCase()}> exibe cursor: pointer sem semântica interativa`,
        'O cursor de mãozinha sugere clique, mas o elemento não é link/botão nem possui role/tabindex/onclick, confundindo usuários de mouse e teclado.',
        'Use <button type="button"> ou <a href="..."> se for clicável, ou remova cursor: pointer se for apenas decorativo.',
        el,
        win,
      ),
    );
  }
  return issues;
}

function checkUnloadedIconFontTofu(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const loadedFonts = new Set<string>();
  const fontsApi = (
    doc as Document & { fonts?: { forEach?: (cb: (f: FontFace) => void) => void; size?: number } }
  ).fonts;
  const hasFontFaceSet = Boolean(
    fontsApi && typeof fontsApi.forEach === 'function' && (fontsApi.size ?? 0) > 0,
  );
  if (hasFontFaceSet && fontsApi?.forEach) {
    fontsApi.forEach((fontFace) => {
      if (fontFace.status === 'loaded') {
        loadedFonts.add(fontFace.family.replace(/["']/g, '').trim().toLowerCase());
      }
    });
  }

  for (const el of elements) {
    if (isInsideAuditorHost(el) || !isElementVisible(el, win)) {
      continue;
    }
    const directText = Array.from(el.childNodes)
      .filter((n) => n.nodeType === 3)
      .map((n) => n.textContent || '')
      .join('');
    if (!directText || !PUA_CHAR_RE.test(directText)) {
      continue;
    }
    const style = getCachedComputedStyle(el, getOwnerWindow(el, win));
    const firstFamily = (style.fontFamily || '')
      .split(',')[0]
      .replace(/["']/g, '')
      .trim()
      .toLowerCase();
    const isGenericFallback = !firstFamily || GENERIC_FONT_FAMILIES.has(firstFamily);
    const isDeclaredFontUnloaded =
      hasFontFaceSet && !isGenericFallback && !loadedFonts.has(firstFamily);
    if (!isGenericFallback && !isDeclaredFontUnloaded) {
      continue;
    }
    issueCounter.value += 1;
    issues.push(
      makeExtraQualityIssue(
        `iq-tofu-icon-${issueCounter.value}`,
        'usability-icon-font-unloaded-tofu',
        '1.1.1 Conteúdo Não Textual',
        'A',
        'Ícone de fonte (Private Use Area) possivelmente não carregado ("tofu" □)',
        `O elemento contém glifo especial em "${firstFamily || 'fonte padrão'}", que é genérica ou não está carregada em document.fonts.`,
        'Carregue a webfont correta (ou prefira SVG inline) e forneça texto acessível para a ação.',
        el,
        win,
      ),
    );
  }
  return issues;
}

function checkExcessiveStickyHeaderHeight(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const vw = win.innerWidth || doc.documentElement?.clientWidth || 1280;
  const vh = win.innerHeight || doc.documentElement?.clientHeight || 800;
  if (vh < 320) {
    return [];
  }
  const bars: Array<{ el: Element; height: number }> = [];
  let totalHeight = 0;

  for (const el of elements) {
    if (isInsideAuditorHost(el) || !isElementVisible(el, win)) {
      continue;
    }
    const style = getCachedComputedStyle(el, getOwnerWindow(el, win));
    if (style.position !== 'fixed' && style.position !== 'sticky') {
      continue;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width < vw * 0.6 || rect.height <= 0 || rect.height >= vh * 0.9) {
      continue;
    }
    if (bars.some((b) => b.el.contains(el))) {
      continue;
    }
    bars.push({ el, height: rect.height });
    totalHeight += rect.height;
  }

  if (bars.length === 0 || totalHeight <= vh * MAX_FIXED_HEIGHT_RATIO) {
    return [];
  }
  const pct = Math.round((totalHeight / vh) * 100);
  const largest = bars.reduce((prev, curr) => (curr.height > prev.height ? curr : prev));
  issueCounter.value += 1;
  return [
    makeExtraQualityIssue(
      `iq-sticky-height-${issueCounter.value}`,
      'usability-sticky-header-excessive-height',
      '1.4.10 Refluxo',
      'AA',
      `Barras fixas/sticky ocupam ${pct}% da altura da tela (acima de 30%)`,
      `A soma das barras fixas/sticky (${Math.round(totalHeight)}px em viewport de ${vh}px) reduz drasticamente a área útil de leitura, especialmente em notebooks ou zoom 200%.`,
      'Reduza a altura, recolha barras secundárias ao rolar ou troque position: fixed/sticky por static em telas menores.',
      largest.el,
      win,
    ),
  ];
}

function checkHorizontalOverflowCulprits(
  doc: Document,
  win: Window,
  issueCounter: { value: number },
): AuditIssue[] {
  const vw = win.innerWidth || doc.documentElement?.clientWidth || 1280;
  const scrollWidth = doc.documentElement?.scrollWidth || 0;
  if (scrollWidth <= vw + 4) {
    return [];
  }
  const culprits = findHorizontalOverflowCulprits(doc, win, vw, MAX_OVERFLOW_ISSUES);
  const issues: AuditIssue[] = [];
  for (const culprit of culprits) {
    if (!culprit.elementRef) {
      continue;
    }
    issueCounter.value += 1;
    issues.push(
      makeExtraQualityIssue(
        `iq-h-overflow-${issueCounter.value}`,
        'usability-horizontal-overflow-culprits',
        '1.4.10 Refluxo',
        'AA',
        `Elemento ultrapassa a largura da viewport (${scrollWidth}px > ${vw}px)`,
        `O elemento "${culprit.textSample || culprit.selector}" extrapola a borda direita e provoca rolagem horizontal indesejada.`,
        'Aplique max-width: 100%, overflow-x: auto em tabelas/códigos ou ajuste larguras fixas.',
        culprit.elementRef,
        win,
      ),
    );
  }
  return issues;
}

function checkUnsafeBlankOrMixedContent(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const pageProtocol = (win.location?.protocol || doc.location?.protocol || '').toLowerCase();
  const isHttpsPage = pageProtocol === 'https:';

  for (const el of elements) {
    if (isInsideAuditorHost(el)) {
      continue;
    }
    const tag = el.tagName.toLowerCase();
    if (tag === 'a' && isElementVisible(el, win)) {
      const target = (el.getAttribute('target') || '').trim().toLowerCase();
      const href = (el.getAttribute('href') || '').trim();
      if (target === '_blank' && /^https?:\/\//i.test(href)) {
        const relTokens = (el.getAttribute('rel') || '').toLowerCase().split(/\s+/).filter(Boolean);
        if (!relTokens.includes('noopener')) {
          issueCounter.value += 1;
          issues.push(
            makeExtraQualityIssue(
              `iq-blank-noopener-${issueCounter.value}`,
              'usability-unsafe-blank-or-mixed-content',
              '2.4.4 Finalidade do Link (Em Contexto)',
              'A',
              'Link externo target="_blank" sem rel="noopener"',
              `O link "${href.slice(0, 70)}" abre nova aba sem rel="noopener", permitindo risco de tabnabbing em navegadores antigos.`,
              'Adicione rel="noopener noreferrer" ao link e informe ao usuário que abre em nova aba.',
              el,
              win,
            ),
          );
        }
      }
    }

    if (isHttpsPage && (tag === 'img' || tag === 'script' || tag === 'iframe' || tag === 'link')) {
      const attr = tag === 'link' ? 'href' : 'src';
      const urlVal = (el.getAttribute(attr) || '').trim();
      if (/^http:\/\//i.test(urlVal)) {
        issueCounter.value += 1;
        issues.push(
          makeExtraQualityIssue(
            `iq-mixed-content-${issueCounter.value}`,
            'usability-unsafe-blank-or-mixed-content',
            '2.4.4 Finalidade do Link (Em Contexto)',
            'A',
            `Conteúdo misto inseguro (http:// em página https://) em <${tag}>`,
            `O recurso "${urlVal.slice(0, 70)}" usa HTTP simples e pode ser bloqueado silenciosamente pelo navegador.`,
            `Atualize o atributo ${attr} para HTTPS ou use caminho relativo seguro.`,
            el,
            win,
          ),
        );
      }
    }
  }
  return issues;
}

/**
 * Executa as 9 regras extras da v9.5 de qualidade de implementação e usabilidade prática.
 */
export function analyzeExtraImplementationQualityRules(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  return [
    ...checkBrokenLabelFor(doc, win, elements, issueCounter),
    ...checkNestedOrBrokenForms(win, elements, issueCounter),
    ...checkBrokenSelectOrDatalist(doc, win, elements, issueCounter),
    ...checkMaskMaxlengthConflict(doc, win, elements, issueCounter),
    ...checkFalseAffordancePointer(win, elements, issueCounter),
    ...checkUnloadedIconFontTofu(doc, win, elements, issueCounter),
    ...checkExcessiveStickyHeaderHeight(doc, win, elements, issueCounter),
    ...checkHorizontalOverflowCulprits(doc, win, issueCounter),
    ...checkUnsafeBlankOrMixedContent(doc, win, elements, issueCounter),
  ];
}
