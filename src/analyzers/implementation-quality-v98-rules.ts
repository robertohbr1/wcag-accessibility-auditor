import { computeAccessibleName } from '../dom/accessible-name';
import { findElementByIdInRoot, getOwnerWindow } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isInsideAuditorHost,
} from '../dom/element-inspector';
import { getCachedComputedStyle } from '../dom/layout-snapshot-cache';
import { AuditIssue, IssueSeverity } from '../types/audit';
import { tryParseCssColor } from './color-math';

const GLITCH_SKIP_TAGS = new Set([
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
const SERIALIZATION_GLITCH_RE =
  /\bInvalid Date\b|\b01\/01\/1970\b|\b00\/00\/0000\b|R\$\s*NaN\b|\bNaN%/i;
const EXACT_INFINITY_RE = /^-?Infinity$/;

const PERSONAL_AUTOCOMPLETE_RE =
  /(?:^|[^a-z0-9])(?:email|e-?mail|senha|password|telefone|celular|whatsapp|phone|tel|nome|name|cpf|cnpj|cep|endereco|address|postal|zip|login|usuario|user)(?:$|[^a-z0-9])/i;

const DOWNLOAD_HINT_RE =
  /\b(?:baixar|download|arquivo|pdf|csv|xlsx?|docx?|pptx?|zip|odt|planilha|relat[oó]rio|edital|manual|anexo|comprovante|fatura|boleto|documento)\b/i;

const INTERACTIVE_TARGET_SELECTOR = 'button, a[href], input:not([type="hidden"]), [role="button"]';
const INTERACTIVE_ID_SELECTOR =
  'button[id], a[id], input[id], select[id], textarea[id], form[id], section[id], main[id]';

const MAX_GLITCH_ISSUES = 8;
const MAX_OVERLAY_ISSUES = 4;
const MAX_CROWDED_ISSUES = 8;
const MAX_FIXED_WIDTH_ISSUES = 6;

function makeV98Issue(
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

function getDirectText(el: Element): string {
  const parts: string[] = [];
  for (const node of Array.from(el.childNodes)) {
    if (node.nodeType === 3 && node.nodeValue) {
      parts.push(node.nodeValue);
    }
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

function checkSerializationGlitchValues(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (issues.length >= MAX_GLITCH_ISSUES) {
      break;
    }
    const tag = el.tagName.toLowerCase();
    if (GLITCH_SKIP_TAGS.has(tag) || isInsideAuditorHost(el) || !isElementVisible(el, win)) {
      continue;
    }
    if (el.closest('code, pre, kbd, samp')) {
      continue;
    }
    const text = getDirectText(el);
    if (!text) {
      continue;
    }
    const match = text.match(SERIALIZATION_GLITCH_RE);
    const reason = match ? match[0] : EXACT_INFINITY_RE.test(text) ? text : null;
    if (!reason) {
      continue;
    }
    issueCounter.value += 1;
    issues.push(
      makeV98Issue(
        `v98-glitch-${issueCounter.value}`,
        'usability-serialization-glitch-value',
        '3.1.1 Idioma da Página',
        'A',
        'warning',
        `Valor corrompido ou falha de formatação visível ("${reason}")`,
        `O texto em <${tag}> exibe "${reason}", indicando erro de serialização de data, número ou moeda.`,
        'Trate valores nulos/inválidos antes de renderizar, exibindo um texto claro como "Não informado" ou "—".',
        el,
        win,
      ),
    );
  }
  return issues;
}

function checkInvalidInputConstraints(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (isInsideAuditorHost(el) || !isElementVisible(el, win) || el.hasAttribute('disabled')) {
      continue;
    }
    const tag = el.tagName.toLowerCase();
    if (tag === 'input') {
      const pattern = el.getAttribute('pattern');
      if (pattern !== null && pattern.length > 0) {
        try {
          new RegExp(`^(?:${pattern})$`, 'u');
        } catch {
          issueCounter.value += 1;
          issues.push(
            makeV98Issue(
              `v98-constraint-${issueCounter.value}`,
              'usability-invalid-input-constraints',
              '3.3.2 Rótulos ou Instruções',
              'A',
              'error',
              'Atributo pattern contém expressão regular inválida',
              `O padrão "${pattern.slice(0, 50)}" não compila como RegExp válida, causando comportamento inconsistente na validação.`,
              'Corrija ou remova a expressão regular em pattern e teste contra entradas válidas.',
              el,
              win,
            ),
          );
          continue;
        }
      }

      const rawMin = (el.getAttribute('min') || '').trim();
      const rawMax = (el.getAttribute('max') || '').trim();
      if (rawMin && rawMax) {
        const isIsoDate = /^\d{4}-\d{2}-\d{2}$/.test(rawMin) && /^\d{4}-\d{2}-\d{2}$/.test(rawMax);
        const minNum = Number(rawMin);
        const maxNum = Number(rawMax);
        const invalidRange = isIsoDate
          ? rawMin > rawMax
          : Number.isFinite(minNum) && Number.isFinite(maxNum) && minNum > maxNum;
        if (invalidRange) {
          issueCounter.value += 1;
          issues.push(
            makeV98Issue(
              `v98-constraint-${issueCounter.value}`,
              'usability-invalid-input-constraints',
              '3.3.2 Rótulos ou Instruções',
              'A',
              'error',
              `Restrição impossível: min (${rawMin}) é maior que max (${rawMax})`,
              'Nenhum valor conseguirá satisfazer simultaneamente os atributos min e max definidos no campo.',
              'Ajuste min e max para formar um intervalo válido (min <= max).',
              el,
              win,
            ),
          );
          continue;
        }
      }

      const minLen = Number.parseInt(el.getAttribute('minlength') || '', 10);
      const maxLen = Number.parseInt(el.getAttribute('maxlength') || '', 10);
      if (
        Number.isFinite(minLen) &&
        Number.isFinite(maxLen) &&
        minLen > 0 &&
        maxLen > 0 &&
        minLen > maxLen
      ) {
        issueCounter.value += 1;
        issues.push(
          makeV98Issue(
            `v98-constraint-${issueCounter.value}`,
            'usability-invalid-input-constraints',
            '3.3.2 Rótulos ou Instruções',
            'A',
            'error',
            `Restrição impossível: minlength (${minLen}) > maxlength (${maxLen})`,
            'O usuário não consegue digitar a quantidade mínima exigida porque maxlength trunca antes.',
            'Defina maxlength maior ou igual a minlength.',
            el,
            win,
          ),
        );
      }
      continue;
    }

    if (tag === 'select') {
      const options = Array.from(el.querySelectorAll('option')).filter(
        (opt) => (opt.getAttribute('value') ?? opt.textContent ?? '').trim().length > 0,
      );
      if (options.length >= 2 && options.every((opt) => opt.hasAttribute('disabled'))) {
        issueCounter.value += 1;
        issues.push(
          makeV98Issue(
            `v98-constraint-${issueCounter.value}`,
            'usability-invalid-input-constraints',
            '3.3.2 Rótulos ou Instruções',
            'A',
            'error',
            'Campo <select> com todas as opções válidas desabilitadas',
            'Embora o <select> esteja habilitado, nenhuma opção pode ser selecionada pelo usuário.',
            'Habilite ao menos uma opção válida ou desabilite o <select> com explicação clara.',
            el,
            win,
          ),
        );
      }
    }
  }
  return issues;
}

function checkInvisibleClickBlockerOverlay(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const vw = win.innerWidth || doc.documentElement?.clientWidth || 0;
  const vh = win.innerHeight || doc.documentElement?.clientHeight || 0;
  if (vw <= 0 || vh <= 0) {
    return issues;
  }
  const minArea = vw * vh * 0.25;

  for (const el of elements) {
    if (issues.length >= MAX_OVERLAY_ISSUES) {
      break;
    }
    const tag = el.tagName.toLowerCase();
    if ((tag !== 'div' && tag !== 'section' && tag !== 'aside') || isInsideAuditorHost(el)) {
      continue;
    }
    const style = getCachedComputedStyle(el, getOwnerWindow(el, win));
    if (style.display === 'none' || style.visibility === 'hidden') {
      continue;
    }
    if (style.position !== 'fixed' && style.position !== 'absolute') {
      continue;
    }
    if (style.pointerEvents === 'none') {
      continue;
    }
    const zIndex = Number.parseInt(style.zIndex || '0', 10);
    if (!Number.isFinite(zIndex) || zIndex < 10) {
      continue;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width * rect.height < minArea) {
      continue;
    }

    const opacityZero = Number.parseFloat(style.opacity || '1') === 0;
    const bgParsed = tryParseCssColor(style.backgroundColor || '');
    const bgTransparent = !bgParsed || bgParsed.a === 0;
    const hasBgImage = Boolean(style.backgroundImage && style.backgroundImage !== 'none');
    const hasVisibleContent =
      (el.textContent || '').trim().length > 0 ||
      Boolean(el.querySelector('button, a[href], input, select, textarea, img, svg'));

    if (!opacityZero && !(bgTransparent && !hasBgImage && !hasVisibleContent)) {
      continue;
    }
    issueCounter.value += 1;
    issues.push(
      makeV98Issue(
        `v98-blocker-${issueCounter.value}`,
        'usability-invisible-click-blocker-overlay',
        '2.5.8 Tamanho do Alvo (Mínimo)',
        'AA',
        'error',
        'Overlay invisível bloqueia cliques em grande área da tela',
        `Elemento <${tag}> com position: ${style.position}, z-index: ${zIndex} e sem pointer-events: none cobre ${Math.round(rect.width)}×${Math.round(rect.height)}px mesmo invisível.`,
        'Adicione pointer-events: none ou display: none quando o overlay/backdrop não estiver ativo.',
        el,
        win,
      ),
    );
  }
  return issues;
}

function checkHiddenInternalAnchorTarget(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (el.tagName.toLowerCase() !== 'a' || isInsideAuditorHost(el) || !isElementVisible(el, win)) {
      continue;
    }
    const href = (el.getAttribute('href') || '').trim();
    if (!href.startsWith('#') || href.length <= 1) {
      continue;
    }
    if (
      el.getAttribute('role') === 'tab' ||
      el.hasAttribute('aria-controls') ||
      el.hasAttribute('data-toggle') ||
      el.hasAttribute('data-bs-toggle')
    ) {
      continue;
    }
    const targetId = decodeURIComponent(href.slice(1)).trim();
    if (!targetId) {
      continue;
    }
    const target = findElementByIdInRoot(el, targetId, doc);
    if (!target || isElementVisible(target, win)) {
      continue;
    }
    issueCounter.value += 1;
    issues.push(
      makeV98Issue(
        `v98-hid-anchor-${issueCounter.value}`,
        'usability-hidden-internal-anchor-target',
        '2.4.4 Finalidade do Link (Em Contexto)',
        'A',
        'warning',
        `Link interno "${href}" aponta para elemento oculto`,
        `O alvo #${targetId} existe no DOM, mas está oculto (display: none, hidden ou visibility: hidden). O clique não rola nem revela o conteúdo.`,
        'Revele a seção/aba automaticamente ao acionar o link ou corrija o destino para um bloco visível.',
        el,
        win,
      ),
    );
  }
  return issues;
}

function checkCrowdedInteractiveTargets(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const byParent = new Map<Element, Array<{ el: Element; rect: DOMRect }>>();

  for (const el of elements) {
    if (
      isInsideAuditorHost(el) ||
      !el.matches(INTERACTIVE_TARGET_SELECTOR) ||
      !isElementVisible(el, win)
    ) {
      continue;
    }
    const parent = el.parentElement;
    if (!parent) {
      continue;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      continue;
    }
    const list = byParent.get(parent) ?? [];
    list.push({ el, rect });
    byParent.set(parent, list);
  }

  for (const list of byParent.values()) {
    if (issues.length >= MAX_CROWDED_ISSUES || list.length < 2) {
      continue;
    }
    for (let i = 0; i < list.length - 1; i += 1) {
      if (issues.length >= MAX_CROWDED_ISSUES) {
        break;
      }
      const a = list[i];
      const b = list[i + 1];
      const aSmall = a.rect.width < 32 || a.rect.height < 32;
      const bSmall = b.rect.width < 32 || b.rect.height < 32;
      if (!aSmall || !bSmall) {
        continue;
      }
      const sameRow = Math.min(a.rect.bottom, b.rect.bottom) > Math.max(a.rect.top, b.rect.top);
      const sameCol = Math.min(a.rect.right, b.rect.right) > Math.max(a.rect.left, b.rect.left);
      const horizGap = Math.max(b.rect.left - a.rect.right, a.rect.left - b.rect.right);
      const vertGap = Math.max(b.rect.top - a.rect.bottom, a.rect.top - b.rect.bottom);
      const tooClose =
        (sameRow && horizGap >= -2 && horizGap < 4) || (sameCol && vertGap >= -2 && vertGap < 4);
      if (!tooClose) {
        continue;
      }
      issueCounter.value += 1;
      issues.push(
        makeV98Issue(
          `v98-crowd-${issueCounter.value}`,
          'usability-crowded-interactive-targets',
          '2.5.8 Tamanho do Alvo (Mínimo)',
          'AA',
          'warning',
          'Controles pequenos estão colados sem espaçamento mínimo (4px)',
          'Dois botões/links menores que 32px estão praticamente encostados, aumentando o risco de toque ou clique acidental.',
          'Aumente o tamanho do alvo para >= 24×24px (ideal 44px em mobile) e aplique gap/margin >= 4px.',
          b.el,
          win,
        ),
      );
    }
  }
  return issues;
}

function looksLikePersonalOrAuthField(el: Element): boolean {
  const type = (el.getAttribute('type') || '').toLowerCase();
  if (type === 'search') {
    return false;
  }
  if (el.getAttribute('role') === 'combobox') {
    return false;
  }
  if (type === 'password' || type === 'email' || type === 'tel') {
    return true;
  }
  const haystack = [
    el.getAttribute('name') || '',
    el.getAttribute('id') || '',
    el.getAttribute('placeholder') || '',
    el.getAttribute('aria-label') || '',
  ].join(' ');
  return PERSONAL_AUTOCOMPLETE_RE.test(haystack);
}

function checkAutocompleteOffBlocksAutofill(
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
    const ac = (el.getAttribute('autocomplete') || '').trim().toLowerCase();
    if (ac !== 'off') {
      continue;
    }
    if (tag === 'form') {
      const hasSensitive = Array.from(el.querySelectorAll('input')).some(
        looksLikePersonalOrAuthField,
      );
      if (!hasSensitive) {
        continue;
      }
      issueCounter.value += 1;
      issues.push(
        makeV98Issue(
          `v98-ac-off-${issueCounter.value}`,
          'usability-autocomplete-off-blocks-autofill',
          '1.3.5 Identificar o Propósito da Entrada',
          'AA',
          'warning',
          'Formulário com autocomplete="off" bloqueia autopreenchimento e senhas',
          'O atributo autocomplete="off" em formulários de login ou cadastro dificulta o uso de gerenciadores de senha e preenchimento assistido.',
          'Remova autocomplete="off" ou use tokens semânticos nos campos (email, current-password, name, tel).',
          el,
          win,
        ),
      );
      continue;
    }
    if (tag === 'input' && looksLikePersonalOrAuthField(el)) {
      issueCounter.value += 1;
      issues.push(
        makeV98Issue(
          `v98-ac-off-${issueCounter.value}`,
          'usability-autocomplete-off-blocks-autofill',
          '1.3.5 Identificar o Propósito da Entrada',
          'AA',
          'warning',
          'Campo pessoal/login usa autocomplete="off"',
          'Bloquear o autopreenchimento força digitação repetitiva e prejudica usuários com deficiência motora ou cognitiva.',
          'Use autocomplete="on" ou um token WCAG 1.3.5 adequado (email, tel, current-password, postal-code).',
          el,
          win,
        ),
      );
    }
  }
  return issues;
}

function checkFixedWidthUnresponsiveEmbed(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (issues.length >= MAX_FIXED_WIDTH_ISSUES) {
      break;
    }
    const tag = el.tagName.toLowerCase();
    if (
      (tag !== 'iframe' &&
        tag !== 'video' &&
        tag !== 'embed' &&
        tag !== 'object' &&
        tag !== 'table') ||
      isInsideAuditorHost(el) ||
      !isElementVisible(el, win)
    ) {
      continue;
    }
    const htmlWidth = el.getAttribute('width') || '';
    const numericAttr = /^\d+$/.test(htmlWidth.trim()) ? Number(htmlWidth.trim()) : 0;
    const inlineStyleWidth = (el as HTMLElement).style?.width || '';
    const pxWidth = /px$/i.test(inlineStyleWidth.trim()) ? Number.parseFloat(inlineStyleWidth) : 0;
    const declaredWidth = Math.max(numericAttr, Number.isFinite(pxWidth) ? pxWidth : 0);
    if (declaredWidth <= 360) {
      continue;
    }

    const style = getCachedComputedStyle(el, getOwnerWindow(el, win));
    if (style.maxWidth === '100%') {
      continue;
    }
    const parent = el.parentElement;
    if (parent) {
      const pStyle = getCachedComputedStyle(parent, getOwnerWindow(parent, win));
      if (pStyle.overflowX === 'auto' || pStyle.overflowX === 'scroll') {
        continue;
      }
    }

    issueCounter.value += 1;
    issues.push(
      makeV98Issue(
        `v98-fixed-w-${issueCounter.value}`,
        'usability-fixed-width-unresponsive-embed',
        '1.4.10 Refluxo',
        'AA',
        'warning',
        `<${tag}> possui largura fixa (${Math.round(declaredWidth)}px) sem max-width: 100%`,
        'Larguras fixas maiores que 360px provocam rolagem horizontal e corte de conteúdo em celulares ou zoom 400%.',
        'Aplique max-width: 100%; height: auto; (ou envolva tabelas em um container com overflow-x: auto).',
        el,
        win,
      ),
    );
  }
  return issues;
}

function checkDownloadLinkMissingHint(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const pageOrigin = win.location?.origin || '';

  for (const el of elements) {
    if (
      el.tagName.toLowerCase() !== 'a' ||
      !el.hasAttribute('download') ||
      isInsideAuditorHost(el) ||
      !isElementVisible(el, win)
    ) {
      continue;
    }
    const href = (el.getAttribute('href') || '').trim();
    if (href && /^https?:\/\//i.test(href) && pageOrigin && pageOrigin !== 'null') {
      try {
        const targetOrigin = new URL(href).origin;
        if (targetOrigin !== pageOrigin) {
          issueCounter.value += 1;
          issues.push(
            makeV98Issue(
              `v98-dl-cross-${issueCounter.value}`,
              'usability-download-link-missing-hint',
              '2.4.4 Finalidade do Link (Em Contexto)',
              'A',
              'warning',
              'Atributo download em link cross-origin é ignorado pelo navegador',
              `O link aponta para ${targetOrigin}, diferente da origem atual (${pageOrigin}). Por segurança, navegadores ignoram o atributo download.`,
              'Sirva o arquivo pela mesma origem com Content-Disposition: attachment ou remova o atributo download.',
              el,
              win,
            ),
          );
          continue;
        }
      } catch {
        // URL inválida é tratada por outra regra
      }
    }

    const name = computeAccessibleName(el, doc);
    if (!DOWNLOAD_HINT_RE.test(name)) {
      issueCounter.value += 1;
      issues.push(
        makeV98Issue(
          `v98-dl-hint-${issueCounter.value}`,
          'usability-download-link-missing-hint',
          '2.4.4 Finalidade do Link (Em Contexto)',
          'A',
          'warning',
          'Link de download sem indicação clara no texto/nome acessível',
          `O link possui atributo download, mas o nome "${name || '(vazio)'}" não informa que iniciará o download de um arquivo.`,
          'Indique no rótulo a ação e o formato, por exemplo: "Baixar relatório (PDF)".',
          el,
          win,
        ),
      );
    }
  }
  return issues;
}

function checkDuplicateInteractiveIds(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const seenIds = new Set<string>();

  for (const el of elements) {
    if (isInsideAuditorHost(el) || !el.matches(INTERACTIVE_ID_SELECTOR)) {
      continue;
    }
    const id = (el.getAttribute('id') || '').trim();
    if (!id) {
      continue;
    }
    if (!seenIds.has(id)) {
      seenIds.add(id);
      continue;
    }
    issueCounter.value += 1;
    issues.push(
      makeV98Issue(
        `v98-dup-id-${issueCounter.value}`,
        'usability-duplicate-interactive-id',
        '4.1.2 Nome, Função, Valor',
        'A',
        'error',
        `ID duplicado "${id}" em elemento interativo ou âncora`,
        `Outro elemento já utiliza id="${id}". Isso quebra document.getElementById, <label for>, scripts de máscara e navegação por âncoras.`,
        `Torne cada atributo id único no documento (ex.: "${id}-2").`,
        el,
        win,
      ),
    );
  }
  return issues;
}

/**
 * Executa as 9 regras DOM/CSS de usabilidade e erros reais de implementação introduzidas na v9.8.
 */
export function analyzeV98ImplementationQualityRules(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  return [
    ...checkSerializationGlitchValues(win, elements, issueCounter),
    ...checkInvalidInputConstraints(win, elements, issueCounter),
    ...checkInvisibleClickBlockerOverlay(doc, win, elements, issueCounter),
    ...checkHiddenInternalAnchorTarget(doc, win, elements, issueCounter),
    ...checkCrowdedInteractiveTargets(win, elements, issueCounter),
    ...checkAutocompleteOffBlocksAutofill(win, elements, issueCounter),
    ...checkFixedWidthUnresponsiveEmbed(win, elements, issueCounter),
    ...checkDownloadLinkMissingHint(doc, win, elements, issueCounter),
    ...checkDuplicateInteractiveIds(win, elements, issueCounter),
  ];
}
