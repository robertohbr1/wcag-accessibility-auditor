import { computeAccessibleName } from '../dom/accessible-name';
import { getOwnerWindow } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isHiddenFromScreenReader,
  isInsideAuditorHost,
} from '../dom/element-inspector';
import { getCachedComputedStyle } from '../dom/layout-snapshot-cache';
import { AuditIssue, IssueSeverity } from '../types/audit';
import { tryParseCssColor } from './color-math';

const COMPOSITE_ROVING_SELECTOR =
  '[role="tablist"], [role="menu"], [role="menubar"], [role="listbox"], [role="radiogroup"], [role="tree"], [role="grid"], [role="toolbar"]';

const ROW_INTERACTIVE_SELECTOR =
  'a[href], button:not([disabled]), input:not([type="hidden"]):not([disabled]), select:not([disabled]), [role="button"], [role="link"]';

const EDITABLE_FIELD_SELECTOR =
  'input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="reset"]):not([type="image"]), select, textarea';

const READONLY_HINT_RE =
  /\b(?:somente\s+leitura|read[\s-]?only|apenas\s+leitura|n[ãa]o\s+edit[áa]vel|bloquead[oa]|campo\s+fixo|autom[áa]tic[oa])\b/i;

const MAX_PER_RULE = 8;

function makeV99Issue(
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

function getEffectiveZIndex(el: Element, win: Window): number {
  let cursor: Element | null = el;
  let maxZ = 0;
  while (cursor && cursor.tagName.toLowerCase() !== 'html') {
    const style = getCachedComputedStyle(cursor, getOwnerWindow(cursor, win));
    const parsed = parseInt(style.zIndex || '', 10);
    if (!Number.isNaN(parsed) && parsed > maxZ) {
      maxZ = parsed;
    }
    cursor = cursor.parentElement;
  }
  return maxZ;
}

function rectsOverlap(a: DOMRect, b: DOMRect): boolean {
  const overlapW = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const overlapH = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return overlapW > 2 && overlapH > 2;
}

function intersectionArea(a: DOMRect, b: DOMRect): number {
  const overlapW = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
  const overlapH = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  return overlapW * overlapH;
}

function hasKeyboardHandler(el: Element): boolean {
  const htmlEl = el as HTMLElement & {
    onkeydown?: unknown;
    onkeyup?: unknown;
    onkeypress?: unknown;
  };
  return Boolean(
    el.hasAttribute('onkeydown') ||
    el.hasAttribute('onkeyup') ||
    el.hasAttribute('onkeypress') ||
    typeof htmlEl.onkeydown === 'function' ||
    typeof htmlEl.onkeyup === 'function' ||
    typeof htmlEl.onkeypress === 'function',
  );
}

function checkClickableTableRows(
  win: Window,
  elements: Element[],
  counter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (issues.length >= MAX_PER_RULE) break;
    if (
      el.tagName.toLowerCase() !== 'tr' ||
      isInsideAuditorHost(el) ||
      !isElementVisible(el, win)
    ) {
      continue;
    }
    const ownerWin = getOwnerWindow(el, win);
    const htmlEl = el as HTMLElement & { onclick?: unknown };
    const hasClick = el.hasAttribute('onclick') || typeof htmlEl.onclick === 'function';
    const isPointer = getCachedComputedStyle(el, ownerWin).cursor === 'pointer';
    if (!hasClick && !isPointer) {
      continue;
    }
    const tabIndexAttr = parseInt(el.getAttribute('tabindex') || '', 10);
    const rowAccessible =
      !Number.isNaN(tabIndexAttr) && tabIndexAttr >= 0 && hasKeyboardHandler(el);
    if (rowAccessible) {
      continue;
    }
    const innerControl = Array.from(el.querySelectorAll(ROW_INTERACTIVE_SELECTOR)).find((child) =>
      isElementVisible(child, ownerWin),
    );
    if (innerControl) {
      continue;
    }
    counter.value += 1;
    issues.push(
      makeV99Issue(
        `v99-row-${counter.value}`,
        'usability-clickable-table-row-no-keyboard',
        '2.1.1 Teclado',
        'A',
        'warning',
        'Linha de tabela clicável (<tr>) sem suporte de teclado nem link/botão interno',
        'A linha <tr> reage a clique ou exibe cursor pointer, mas usuários de teclado não conseguem focá-la nem ativá-la.',
        'Coloque um <a href> ou <button> na célula principal da linha, ou adicione tabindex="0", role e handler de Enter/Espaço.',
        el,
        win,
      ),
    );
  }
  return issues;
}

function checkResetButtonsNearSubmit(
  win: Window,
  elements: Element[],
  counter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const form of elements) {
    if (issues.length >= MAX_PER_RULE) break;
    if (
      form.tagName.toLowerCase() !== 'form' ||
      isInsideAuditorHost(form) ||
      !isElementVisible(form, win)
    ) {
      continue;
    }
    const editableCount = Array.from(form.querySelectorAll(EDITABLE_FIELD_SELECTOR)).filter((f) =>
      isElementVisible(f, win),
    ).length;
    if (editableCount < 2) {
      continue;
    }
    const resetButtons = Array.from(
      form.querySelectorAll('button[type="reset"], input[type="reset"]'),
    ).filter((btn) => isElementVisible(btn, win));
    for (const resetBtn of resetButtons) {
      if (issues.length >= MAX_PER_RULE) break;
      const onclickAttr = resetBtn.getAttribute('onclick') || '';
      const hasConfirm =
        resetBtn.hasAttribute('data-confirm') || /\bconfirm\s*\(/i.test(onclickAttr);
      const cls = (resetBtn.getAttribute('class') || '').toLowerCase();
      const hasDangerSeparation =
        /\b(?:danger|destructive|separated|reset-safe)\b/.test(cls) &&
        resetBtn.hasAttribute('aria-describedby');
      if (hasConfirm || hasDangerSeparation) {
        continue;
      }
      counter.value += 1;
      issues.push(
        makeV99Issue(
          `v99-reset-${counter.value}`,
          'usability-reset-button-near-submit',
          '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
          'AA',
          'warning',
          'Botão de limpar (type="reset") em formulário sem confirmação nem separação segura',
          'Um clique acidental em type="reset" apaga imediatamente todos os campos preenchidos pelo usuário.',
          'Remova o botão reset quando não for essencial, separe-o visualmente do botão Enviar ou exija confirmação antes de limpar.',
          resetBtn,
          win,
        ),
      );
    }
  }
  return issues;
}

function checkNegativeTabindexOnVisibleCta(
  win: Window,
  elements: Element[],
  counter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (issues.length >= MAX_PER_RULE) break;
    const tag = el.tagName.toLowerCase();
    if (
      (tag !== 'button' && !(tag === 'a' && el.hasAttribute('href'))) ||
      isInsideAuditorHost(el) ||
      !isElementVisible(el, win) ||
      isHiddenFromScreenReader(el, win)
    ) {
      continue;
    }
    if ((el as HTMLButtonElement).disabled || el.getAttribute('aria-disabled') === 'true') {
      continue;
    }
    const rawTab = (el.getAttribute('tabindex') || '').trim();
    if (rawTab !== '-1') {
      continue;
    }
    if (el.closest(COMPOSITE_ROVING_SELECTOR)) {
      continue;
    }
    counter.value += 1;
    issues.push(
      makeV99Issue(
        `v99-neg-tab-${counter.value}`,
        'usability-negative-tabindex-on-visible-cta',
        '2.1.1 Teclado',
        'A',
        'error',
        'Controle visível (<button>/<a>) removido da ordem de Tab com tabindex="-1"',
        `O elemento <${tag}> está visível e habilitado, mas tabindex="-1" impede que seja alcançado pela tecla Tab.`,
        'Remova tabindex="-1" (ou altere para tabindex="0") caso este controle não pertença a um widget composto com roving tabindex.',
        el,
        win,
      ),
    );
  }
  return issues;
}

function normalizeHttpUrlWithoutHash(raw: string): string | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    parsed.hash = '';
    return parsed.href;
  } catch {
    return null;
  }
}

function checkEmptyOrSelfReloadLinks(
  doc: Document,
  win: Window,
  elements: Element[],
  counter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const currentRaw = win.location?.href || doc.URL || '';
  const currentNormalized = normalizeHttpUrlWithoutHash(currentRaw);

  for (const el of elements) {
    if (issues.length >= MAX_PER_RULE) break;
    if (
      el.tagName.toLowerCase() !== 'a' ||
      !el.hasAttribute('href') ||
      isInsideAuditorHost(el) ||
      !isElementVisible(el, win)
    ) {
      continue;
    }
    if (
      el.getAttribute('aria-current') === 'page' ||
      el.hasAttribute('download') ||
      (el.getAttribute('target') || '').toLowerCase() === '_blank'
    ) {
      continue;
    }
    const rawHref = (el.getAttribute('href') || '').trim();
    if (rawHref === '') {
      counter.value += 1;
      issues.push(
        makeV99Issue(
          `v99-self-link-${counter.value}`,
          'usability-empty-or-self-reload-link',
          '2.4.4 Finalidade do Link (Em Contexto)',
          'A',
          'warning',
          'Link com href="" vazio causa recarregamento inesperado da página atual',
          'Um atributo href vazio aponta para a própria URL e provoca reload completo, perdendo foco e estado do usuário.',
          'Forneça o destino real do link ou substitua por <button type="button"> se for uma ação local.',
          el,
          win,
        ),
      );
      continue;
    }
    if (
      !currentNormalized ||
      rawHref.startsWith('#') ||
      /^(?:mailto|tel|javascript):/i.test(rawHref)
    ) {
      continue;
    }
    let resolvedHref = '';
    try {
      resolvedHref = new URL(rawHref, currentRaw).href;
    } catch {
      continue;
    }
    if (
      resolvedHref === currentNormalized ||
      (resolvedHref.split('#')[0] === currentNormalized && !rawHref.includes('#'))
    ) {
      counter.value += 1;
      issues.push(
        makeV99Issue(
          `v99-self-link-${counter.value}`,
          'usability-empty-or-self-reload-link',
          '2.4.4 Finalidade do Link (Em Contexto)',
          'A',
          'warning',
          'Link aponta para a própria URL atual sem aria-current="page"',
          'Clicar neste link apenas recarrega a mesma página sem indicar ao leitor de tela que já é a página ativa.',
          'Adicione aria-current="page" em itens de navegação ativos ou remova a ação redundante.',
          el,
          win,
        ),
      );
    }
  }
  return issues;
}

function isPlainWhiteOrTransparent(cssColor: string): boolean {
  const parsed = tryParseCssColor(cssColor);
  if (!parsed) {
    return true;
  }
  if (parsed.a <= 0.05) {
    return true;
  }
  return parsed.r >= 248 && parsed.g >= 248 && parsed.b >= 248;
}

function hasReadonlyTextHint(el: Element, doc: Document): boolean {
  const placeholder = el.getAttribute('placeholder') || '';
  const title = el.getAttribute('title') || '';
  const ariaLabel = el.getAttribute('aria-label') || '';
  const describedBy = (el.getAttribute('aria-describedby') || '')
    .split(/\s+/)
    .filter(Boolean)
    .map((id) => doc.getElementById(id)?.textContent || '')
    .join(' ');
  const id = el.getAttribute('id');
  const labelText = id ? doc.querySelector(`label[for="${id}"]`)?.textContent || '' : '';
  return READONLY_HINT_RE.test(`${placeholder} ${title} ${ariaLabel} ${describedBy} ${labelText}`);
}

function checkReadonlyStyledAsEditable(
  doc: Document,
  win: Window,
  elements: Element[],
  counter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (issues.length >= MAX_PER_RULE) break;
    const tag = el.tagName.toLowerCase();
    if (
      (tag !== 'input' && tag !== 'textarea') ||
      !el.hasAttribute('readonly') ||
      (el as HTMLInputElement).disabled ||
      isInsideAuditorHost(el) ||
      !isElementVisible(el, win)
    ) {
      continue;
    }
    if ((el.getAttribute('type') || '').toLowerCase() === 'hidden') {
      continue;
    }
    const style = getCachedComputedStyle(el, getOwnerWindow(el, win));
    if (style.cursor === 'not-allowed' || style.cursor === 'default') {
      continue;
    }
    if (!isPlainWhiteOrTransparent(style.backgroundColor)) {
      continue;
    }
    if (hasReadonlyTextHint(el, el.ownerDocument || doc)) {
      continue;
    }
    counter.value += 1;
    issues.push(
      makeV99Issue(
        `v99-ro-${counter.value}`,
        'usability-readonly-styled-as-editable',
        '3.3.2 Rótulos ou Instruções',
        'A',
        'warning',
        'Campo readonly com aparência visual idêntica a um campo editável',
        'O campo possui readonly, mas fundo claro/cursor editável e nenhum aviso explicando que não pode ser alterado.',
        'Diferencie o fundo/cursor (ex.: background-color neutro e cursor: default) e inclua uma dica "Somente leitura" no rótulo ou aria-describedby.',
        el,
        win,
      ),
    );
  }
  return issues;
}

function checkSelectSingleOrHuge(
  win: Window,
  elements: Element[],
  counter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (issues.length >= MAX_PER_RULE) break;
    if (
      el.tagName.toLowerCase() !== 'select' ||
      isInsideAuditorHost(el) ||
      !isElementVisible(el, win)
    ) {
      continue;
    }
    const options = Array.from(el.querySelectorAll('option'));
    if (options.length === 1) {
      counter.value += 1;
      issues.push(
        makeV99Issue(
          `v99-sel-${counter.value}`,
          'usability-select-single-or-huge-unsearchable',
          '3.3.2 Rótulos ou Instruções',
          'A',
          'warning',
          'Campo <select> com apenas 1 opção disponível',
          'Um menu suspenso com uma única opção não oferece escolha real e gera fricção desnecessária.',
          'Exiba o valor fixo como texto informativo somente leitura (com input hidden se necessário) ou carregue as demais opções.',
          el,
          win,
        ),
      );
      continue;
    }
    const hasGroups = el.querySelectorAll('optgroup').length > 0;
    const hasSearchSupport =
      el.getAttribute('role') === 'combobox' ||
      el.hasAttribute('data-search') ||
      el.hasAttribute('aria-autocomplete');
    if (options.length > 40 && !hasGroups && !hasSearchSupport) {
      counter.value += 1;
      issues.push(
        makeV99Issue(
          `v99-sel-${counter.value}`,
          'usability-select-single-or-huge-unsearchable',
          '3.3.2 Rótulos ou Instruções',
          'A',
          'warning',
          `Campo <select> com ${options.length} opções sem busca nem agrupamento (<optgroup>)`,
          'Listas extensas em <select> nativo dificultam a localização rápida em teclado, mobile e leitores de tela.',
          'Agrupe itens relacionados com <optgroup> ou adote um combobox pesquisável acessível (<datalist> ou ARIA combobox).',
          el,
          win,
        ),
      );
    }
  }
  return issues;
}

function checkFormMissingSubmitControl(
  doc: Document,
  win: Window,
  elements: Element[],
  counter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const form of elements) {
    if (issues.length >= MAX_PER_RULE) break;
    if (
      form.tagName.toLowerCase() !== 'form' ||
      isInsideAuditorHost(form) ||
      !isElementVisible(form, win)
    ) {
      continue;
    }
    if (
      (form.getAttribute('role') || '').toLowerCase() === 'search' ||
      form.hasAttribute('data-autosave')
    ) {
      continue;
    }
    const editableFields = Array.from(form.querySelectorAll(EDITABLE_FIELD_SELECTOR)).filter((f) =>
      isElementVisible(f, win),
    );
    if (editableFields.length < 2) {
      continue;
    }
    const ownerDoc = form.ownerDocument || doc;
    const formId = form.getAttribute('id');
    const internalSubmits = Array.from(
      form.querySelectorAll('button, input[type="submit"], input[type="image"]'),
    ).filter((btn) => {
      if (!isElementVisible(btn, win)) return false;
      if (btn.tagName.toLowerCase() === 'input') return true;
      const type = (btn.getAttribute('type') || 'submit').toLowerCase();
      return type === 'submit';
    });
    const externalSubmits = formId
      ? Array.from(
          ownerDoc.querySelectorAll(
            `button[form="${formId}"], input[type="submit"][form="${formId}"], input[type="image"][form="${formId}"]`,
          ),
        ).filter((btn) => isElementVisible(btn, win))
      : [];
    if (internalSubmits.length > 0 || externalSubmits.length > 0) {
      continue;
    }
    counter.value += 1;
    issues.push(
      makeV99Issue(
        `v99-nosub-${counter.value}`,
        'usability-form-missing-submit-control',
        '3.3.2 Rótulos ou Instruções',
        'A',
        'warning',
        `Formulário com ${editableFields.length} campos visíveis sem botão de envio (submit)`,
        'Não foi encontrado nenhum botão visível de envio dentro do <form> nem vinculado externamente via atributo form="id".',
        'Inclua um <button type="submit"> visível e descritivo ou indique claramente quando o formulário salva automaticamente.',
        form,
        win,
      ),
    );
  }
  return issues;
}

function checkModalBehindFixedHeader(
  doc: Document,
  win: Window,
  elements: Element[],
  counter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const fixedElements = elements.filter((el) => {
    if (isInsideAuditorHost(el) || !isElementVisible(el, win)) return false;
    const pos = getCachedComputedStyle(el, getOwnerWindow(el, win)).position;
    return pos === 'fixed' || pos === 'sticky';
  });
  if (fixedElements.length === 0) {
    return issues;
  }

  for (const el of elements) {
    if (issues.length >= MAX_PER_RULE) break;
    if (isInsideAuditorHost(el) || !isElementVisible(el, win)) continue;
    const isDialog =
      el.getAttribute('role') === 'dialog' ||
      el.getAttribute('role') === 'alertdialog' ||
      el.getAttribute('aria-modal') === 'true' ||
      (el.tagName.toLowerCase() === 'dialog' && el.hasAttribute('open'));
    if (!isDialog) {
      continue;
    }
    const modalRect = el.getBoundingClientRect();
    if (modalRect.width < 40 || modalRect.height < 40) {
      continue;
    }
    const modalZ = getEffectiveZIndex(el, win);
    for (const fixedEl of fixedElements) {
      if (fixedEl === el || el.contains(fixedEl) || fixedEl.contains(el)) {
        continue;
      }
      const fixedZ = getEffectiveZIndex(fixedEl, win);
      if (fixedZ <= modalZ) {
        continue;
      }
      const fixedRect = fixedEl.getBoundingClientRect();
      if (!rectsOverlap(modalRect, fixedRect)) {
        continue;
      }
      const modalName = computeAccessibleName(el, doc) || buildUniqueSelector(el);
      counter.value += 1;
      issues.push(
        makeV99Issue(
          `v99-zidx-${counter.value}`,
          'usability-modal-behind-fixed-header',
          '2.4.11 Foco Não Obscurecido (Mínimo)',
          'AA',
          'error',
          `Modal/diálogo "${modalName.slice(0, 32)}" atrás de elemento fixo (z-index ${modalZ} < ${fixedZ})`,
          'Um cabeçalho ou barra fixa possui z-index maior e se sobrepõe ao modal aberto, podendo esconder título ou botão Fechar.',
          'Eleve o z-index do modal/overlay acima das barras fixas ou renderize-o com <dialog>.showModal() (top-layer nativo).',
          el,
          win,
        ),
      );
      break;
    }
  }
  return issues;
}

function checkStickyFooterObscuresControls(
  doc: Document,
  win: Window,
  elements: Element[],
  counter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const vw = win.innerWidth || doc.documentElement?.clientWidth || 1280;
  const vh = win.innerHeight || doc.documentElement?.clientHeight || 800;
  const interactive = elements.filter(
    (el) =>
      !isInsideAuditorHost(el) &&
      el.matches('button, a[href], input:not([type="hidden"]), [role="button"]') &&
      isElementVisible(el, win),
  );

  for (const el of elements) {
    if (issues.length >= MAX_PER_RULE) break;
    if (isInsideAuditorHost(el) || !isElementVisible(el, win)) continue;
    const pos = getCachedComputedStyle(el, getOwnerWindow(el, win)).position;
    if (pos !== 'fixed' && pos !== 'sticky') {
      continue;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 24) {
      continue;
    }
    const isInBottomHalf = rect.top >= vh * 0.45 && rect.bottom >= vh - 80;
    if (!isInBottomHalf) {
      continue;
    }
    const coversLargeArea = rect.width >= vw * 0.5 && rect.height > vh * 0.2;
    let obscuredCount = 0;
    if (!coversLargeArea) {
      for (const ctrl of interactive) {
        if (ctrl === el || el.contains(ctrl) || ctrl.contains(el)) continue;
        const cRect = ctrl.getBoundingClientRect();
        const cArea = cRect.width * cRect.height;
        if (cArea <= 0) continue;
        if (intersectionArea(rect, cRect) / cArea > 0.3) {
          obscuredCount += 1;
        }
      }
    }
    if (!coversLargeArea && obscuredCount === 0) {
      continue;
    }
    counter.value += 1;
    issues.push(
      makeV99Issue(
        `v99-sticky-bot-${counter.value}`,
        'usability-sticky-footer-obscures-controls',
        '2.4.11 Foco Não Obscurecido (Mínimo)',
        'AA',
        'warning',
        coversLargeArea
          ? `Barra fixa inferior ocupa ${Math.round((rect.height / vh) * 100)}% da altura da tela`
          : `Widget/barra fixa inferior cobre ${obscuredCount} controle(s) interativo(s)`,
        'Elementos fixos na parte inferior (rodapé, cookies ou chat flutuante) podem ocultar botões, links ou o foco de teclado.',
        'Reduza a altura do elemento fixo, adicione padding-bottom equivalente ao conteúdo principal e use scroll-padding-bottom.',
        el,
        win,
      ),
    );
  }
  return issues;
}

/**
 * Executa as 9 regras v9.9 de usabilidade e erros reais de implementação DOM/CSS.
 */
export function analyzeV99ImplementationQualityRules(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  return [
    ...checkClickableTableRows(win, elements, issueCounter),
    ...checkResetButtonsNearSubmit(win, elements, issueCounter),
    ...checkNegativeTabindexOnVisibleCta(win, elements, issueCounter),
    ...checkEmptyOrSelfReloadLinks(doc, win, elements, issueCounter),
    ...checkReadonlyStyledAsEditable(doc, win, elements, issueCounter),
    ...checkSelectSingleOrHuge(win, elements, issueCounter),
    ...checkFormMissingSubmitControl(doc, win, elements, issueCounter),
    ...checkModalBehindFixedHeader(doc, win, elements, issueCounter),
    ...checkStickyFooterObscuresControls(doc, win, elements, issueCounter),
  ];
}
