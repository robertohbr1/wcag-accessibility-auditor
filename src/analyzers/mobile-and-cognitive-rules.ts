import { computeAccessibleName } from '../dom/accessible-name';
import { getOwnerWindow } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isHiddenFromScreenReader,
} from '../dom/element-inspector';
import { getCachedBoundingClientRect, getCachedComputedStyle } from '../dom/layout-snapshot-cache';
import { AuditIssue } from '../types/audit';

const NUMERIC_INPUT_RE =
  /\b(?:cpf|cnpj|cep|cart[aã]o|cc-number|otp|c[oó]digo|pin|matr[ií]cula|one-time-code)\b/i;
const TEL_INPUT_RE = /\b(?:telefone|celular|whatsapp|fone|phone|mobile|tel)\b/i;
const DECIMAL_INPUT_RE = /\b(?:valor|pre[cç]o|sal[aá]rio|moeda|amount|price)\b/i;
const BREADCRUMB_RE = /\b(?:breadcrumb|migalha|caminho|trilha|voc[eê]\s+est[aá])\b/i;
const PROMO_POPUP_RE =
  /\b(?:newsletter|promo[cç][aã]o|inscreva-se|oferta|desconto|receba\s+novidades)\b/i;
const ESSENTIAL_DIALOG_RE =
  /\b(?:cookie|lgpd|privacidade|sess[aã]o|expirar|erro|confirma[cç][aã]o)\b/i;

/**
 * Verifica campos numéricos/telefone/monetários em formulários sem atributo `inputmode` para teclado virtual mobile.
 */
export function analyzeMobileInputRules(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const el of elements) {
    if (el.tagName.toLowerCase() !== 'input') {
      continue;
    }
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }
    const input = el as HTMLInputElement;
    const inputType = (input.getAttribute('type') || 'text').trim().toLowerCase();
    if (inputType !== 'text' && inputType !== '') {
      continue;
    }
    if (input.hasAttribute('inputmode')) {
      continue;
    }

    const hint = `${input.id} ${input.name} ${input.getAttribute('autocomplete') || ''} ${input.getAttribute('placeholder') || ''} ${computeAccessibleName(input, doc)}`;
    let expectedMode: 'numeric' | 'tel' | 'decimal' | null = null;
    if (TEL_INPUT_RE.test(hint)) {
      expectedMode = 'tel';
    } else if (DECIMAL_INPUT_RE.test(hint)) {
      expectedMode = 'decimal';
    } else if (NUMERIC_INPUT_RE.test(hint)) {
      expectedMode = 'numeric';
    }
    if (!expectedMode) {
      continue;
    }

    issueCounter.value += 1;
    issues.push({
      id: `mob-input-${issueCounter.value}`,
      ruleId: 'mobile-input-missing-inputmode',
      wcagCriterion: '1.3.5 / 3.3.2 Teclado Virtual Mobile',
      wcagLevel: 'AA',
      category: 'keyboard',
      severity: 'warning',
      title: `Campo numérico/telefone sem inputmode="${expectedMode}"`,
      description:
        'Sem o atributo inputmode, dispositivos móveis exibem o teclado alfabético completo em vez do teclado numérico/telefônico adequado.',
      recommendation: `Adicione inputmode="${expectedMode}" ao campo <input> para acelerar a digitação e reduzir erros em celulares e tablets.`,
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box: getElementBoundingBox(el, win),
      elementRef: el,
    });
  }

  return issues;
}

function checkBreadcrumbsAaa(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const seen = new Set<Element>();

  for (const el of elements) {
    if (!el.matches('nav, [role="navigation"], ol, ul, div')) {
      continue;
    }
    if (seen.has(el) || !isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }
    const hint = `${el.getAttribute('aria-label') || ''} ${el.className} ${el.id}`;
    if (!BREADCRUMB_RE.test(hint)) {
      continue;
    }
    if (el.parentElement?.closest('nav[aria-label*="breadcrumb" i], .breadcrumb')) {
      continue;
    }
    seen.add(el);
    if (el.querySelector('[aria-current="page"]')) {
      continue;
    }

    issueCounter.value += 1;
    issues.push({
      id: `aaa-bc-${issueCounter.value}`,
      ruleId: 'breadcrumb-missing-current-page',
      wcagCriterion: '2.4.8 Localização',
      wcagLevel: 'AAA',
      category: 'screen-reader',
      severity: 'warning',
      title: 'Trilha de navegação (breadcrumb) sem aria-current="page"',
      description:
        'Sem aria-current="page" no último item do breadcrumb, usuários de leitor de tela não distinguem rapidamente a página atual dos níveis anteriores.',
      recommendation: 'Marque o item atual da trilha com aria-current="page".',
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box: getElementBoundingBox(el, win),
      elementRef: el,
    });
  }

  return issues;
}

function checkFocusPartiallyObscuredAaa(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const fixedOverlays: Array<{ el: Element; rect: DOMRect }> = [];
  for (const el of elements) {
    if (!isElementVisible(el, win)) {
      continue;
    }
    const style = getCachedComputedStyle(el, getOwnerWindow(el, win));
    if (style.position !== 'fixed' && style.position !== 'sticky') {
      continue;
    }
    const rect = getCachedBoundingClientRect(el);
    if (rect.width > 0 && rect.height > 0) {
      fixedOverlays.push({ el, rect });
    }
  }
  if (fixedOverlays.length === 0) {
    return [];
  }

  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (
      !el.matches(
        'a[href], button, input:not([type="hidden"]), select, textarea, [tabindex="0"]',
      ) ||
      !isElementVisible(el, win)
    ) {
      continue;
    }
    const targetRect = getCachedBoundingClientRect(el);
    const targetArea = targetRect.width * targetRect.height;
    if (targetArea <= 0) {
      continue;
    }

    const blocker = fixedOverlays.find(({ el: ov, rect: ovRect }) => {
      if (ov === el || ov.contains(el) || el.contains(ov)) {
        return false;
      }
      const interW = Math.max(
        0,
        Math.min(targetRect.right, ovRect.right) - Math.max(targetRect.left, ovRect.left),
      );
      const interH = Math.max(
        0,
        Math.min(targetRect.bottom, ovRect.bottom) - Math.max(targetRect.top, ovRect.top),
      );
      const ratio = (interW * interH) / targetArea;
      return ratio >= 0.1 && ratio < 0.85;
    });

    if (!blocker) {
      continue;
    }

    issueCounter.value += 1;
    issues.push({
      id: `aaa-part-obsc-${issueCounter.value}`,
      ruleId: 'focus-partially-obscured-aaa',
      wcagCriterion: '2.4.12 Foco Não Obscurecido (Aprimorado)',
      wcagLevel: 'AAA',
      category: 'keyboard',
      severity: 'warning',
      title: 'Elemento focável parcialmente encoberto por barra fixa/sticky (2.4.12 AAA)',
      description:
        'Parte do elemento focado fica escondida sob uma barra fixa ou sticky; no nível AAA (2.4.12), nenhuma porção do item com foco deve ficar encoberta.',
      recommendation:
        'Defina scroll-padding-top / scroll-padding-bottom no container rolável para manter o elemento focado 100% visível.',
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box: getElementBoundingBox(el, win),
      elementRef: el,
    });
  }

  return issues;
}

function checkUnsolicitedPopupsAaa(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const el of elements) {
    if (!el.matches('dialog[open], [role="dialog"], [data-auto-popup]')) {
      continue;
    }
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }
    const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (!PROMO_POPUP_RE.test(text) || ESSENTIAL_DIALOG_RE.test(text)) {
      continue;
    }

    issueCounter.value += 1;
    issues.push({
      id: `aaa-popup-${issueCounter.value}`,
      ruleId: 'unsolicited-interruptive-popup',
      wcagCriterion: '2.2.4 Interrupções',
      wcagLevel: 'AAA',
      category: 'keyboard',
      severity: 'warning',
      title:
        'Popup promocional/newsletter exibido automaticamente interrompendo a leitura (2.2.4 AAA)',
      description:
        'Popups abertos automaticamente no carregamento da página quebram a concentração cognitiva e desviam o foco de leitores de tela.',
      recommendation:
        'Substitua popups automáticos por chamada discreta na própria página ou exiba apenas mediante clique explícito do usuário.',
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box: getElementBoundingBox(el, win),
      elementRef: el,
    });
  }

  return issues;
}

function checkConcurrentInputLockedAaa(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const el of elements) {
    if (
      !el.matches('a[href], button, [role="button"], input:not([type="hidden"]), select') ||
      !isElementVisible(el, win) ||
      el.hasAttribute('disabled') ||
      el.getAttribute('aria-disabled') === 'true'
    ) {
      continue;
    }
    const style = getCachedComputedStyle(el, getOwnerWindow(el, win));
    const pointerBlocked = style.pointerEvents === 'none';
    const touchOnly =
      el.hasAttribute('ontouchstart') &&
      !el.hasAttribute('onclick') &&
      !el.hasAttribute('onkeydown');
    if (!pointerBlocked && !touchOnly) {
      continue;
    }

    issueCounter.value += 1;
    issues.push({
      id: `aaa-input-lock-${issueCounter.value}`,
      ruleId: 'concurrent-input-locked-aaa',
      wcagCriterion: '2.5.6 Mecanismos de Entrada Simultâneos',
      wcagLevel: 'AAA',
      category: 'keyboard',
      severity: 'warning',
      title: pointerBlocked
        ? 'Controle ativo com pointer-events: none bloqueando mouse/toque (2.5.6 AAA)'
        : 'Controle restrito a toque (ontouchstart) sem alternativa de clique/teclado (2.5.6 AAA)',
      description:
        'Usuários podem alternar livremente entre mouse, toque, caneta, teclado ou voz; bloquear um modo de entrada impede o uso.',
      recommendation:
        'Remova pointer-events: none de controles habilitados e use eventos padrão click/keydown compatíveis com qualquer dispositivo.',
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box: getElementBoundingBox(el, win),
      elementRef: el,
    });
  }

  return issues;
}

/**
 * Executa as regras WCAG AAA (2.4.8, 2.4.12, 2.2.4 e 2.5.6) para portais, mobile e cognição.
 */
export function checkMobileAndCognitiveAaaRules(
  _doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  return [
    ...checkBreadcrumbsAaa(win, elements, issueCounter),
    ...checkFocusPartiallyObscuredAaa(win, elements, issueCounter),
    ...checkUnsolicitedPopupsAaa(win, elements, issueCounter),
    ...checkConcurrentInputLockedAaa(win, elements, issueCounter),
  ];
}
