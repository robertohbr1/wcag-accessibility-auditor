import { getOwnerWindow } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isInsideAuditorHost,
} from '../dom/element-inspector';
import { getCachedComputedStyle } from '../dom/layout-snapshot-cache';
import { AuditIssue } from '../types/audit';
import { computeRelativeLuminance, tryParseCssColor } from './color-math';

const MAX_ISSUES = 8;

function makeColorOnlyIssue(
  id: string,
  title: string,
  description: string,
  recommendation: string,
  element: Element,
  win: Window,
): AuditIssue {
  return {
    id,
    ruleId: 'ui-state-color-only-distinction',
    wcagCriterion: '1.4.1 Uso de Cor',
    wcagLevel: 'A',
    category: 'contrast',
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

function parsePx(value: string): number {
  const n = parseFloat(value || '0');
  return Number.isFinite(n) ? n : 0;
}

function parseFontWeight(value: string): number {
  if (value === 'bold') return 700;
  if (value === 'normal') return 400;
  const n = parseInt(value || '400', 10);
  return Number.isFinite(n) ? n : 400;
}

function hasNonColorDifference(activeEl: Element, inactiveEl: Element, win: Window): boolean {
  const ownerWin = getOwnerWindow(activeEl, win);
  const a = getCachedComputedStyle(activeEl, ownerWin);
  const b = getCachedComputedStyle(inactiveEl, ownerWin);

  if (Math.abs(parseFontWeight(a.fontWeight) - parseFontWeight(b.fontWeight)) >= 100) {
    return true;
  }
  const aUnderline = (a.textDecorationLine || a.textDecoration || '').includes('underline');
  const bUnderline = (b.textDecorationLine || b.textDecoration || '').includes('underline');
  if (aUnderline !== bUnderline) {
    return true;
  }
  if (
    Math.abs(parsePx(a.borderBottomWidth) - parsePx(b.borderBottomWidth)) >= 1 ||
    Math.abs(parsePx(a.borderLeftWidth) - parsePx(b.borderLeftWidth)) >= 1
  ) {
    return true;
  }
  if (a.fontStyle !== b.fontStyle) {
    return true;
  }
  const activeIcons = activeEl.querySelectorAll('svg, i, [data-icon]').length;
  const inactiveIcons = inactiveEl.querySelectorAll('svg, i, [data-icon]').length;
  if (activeIcons !== inactiveIcons) {
    return true;
  }
  const fgA = tryParseCssColor(a.color);
  const fgB = tryParseCssColor(b.color);
  const bgA = tryParseCssColor(a.backgroundColor);
  const bgB = tryParseCssColor(b.backgroundColor);
  if (
    fgA &&
    fgB &&
    Math.abs(computeRelativeLuminance(fgA) - computeRelativeLuminance(fgB)) >= 0.18
  ) {
    return true;
  }
  if (
    bgA &&
    bgB &&
    bgA.a > 0.1 &&
    bgB.a > 0.1 &&
    Math.abs(computeRelativeLuminance(bgA) - computeRelativeLuminance(bgB)) >= 0.18
  ) {
    return true;
  }
  return false;
}

function colorsDiffer(aColor: string, bColor: string): boolean {
  const a = tryParseCssColor(aColor);
  const b = tryParseCssColor(bColor);
  if (!a || !b) return false;
  return (
    Math.abs(a.r - b.r) > 12 ||
    Math.abs(a.g - b.g) > 12 ||
    Math.abs(a.b - b.b) > 12 ||
    Math.abs(a.a - b.a) > 0.1
  );
}

function checkActiveTabsAndNav(
  win: Window,
  elements: Element[],
  counter: { value: number },
  issues: AuditIssue[],
): void {
  for (const el of elements) {
    if (issues.length >= MAX_ISSUES) break;
    if (isInsideAuditorHost(el) || !isElementVisible(el, win)) continue;
    const isActiveTab =
      el.getAttribute('role') === 'tab' && el.getAttribute('aria-selected') === 'true';
    const isCurrentNav =
      el.getAttribute('aria-current') === 'page' ||
      (el.classList.contains('nav-link') && el.classList.contains('active'));
    if (!isActiveTab && !isCurrentNav) continue;

    const container = el.closest('[role="tablist"], nav, ul, .nav, .tabs') || el.parentElement;
    if (!container) continue;
    const siblingSelector = isActiveTab ? '[role="tab"]' : 'a, button, .nav-link';
    const inactive = Array.from(container.querySelectorAll(siblingSelector)).find(
      (sib) =>
        sib !== el &&
        !isInsideAuditorHost(sib) &&
        isElementVisible(sib, win) &&
        sib.getAttribute('aria-selected') !== 'true' &&
        sib.getAttribute('aria-current') !== 'page' &&
        !sib.classList.contains('active'),
    );
    if (!inactive) continue;

    const ownerWin = getOwnerWindow(el, win);
    const a = getCachedComputedStyle(el, ownerWin);
    const b = getCachedComputedStyle(inactive, ownerWin);
    const hasColorDiff =
      colorsDiffer(a.color, b.color) ||
      colorsDiffer(a.backgroundColor, b.backgroundColor) ||
      colorsDiffer(a.borderBottomColor, b.borderBottomColor);
    if (!hasColorDiff) continue;
    if (hasNonColorDifference(el, inactive, win)) continue;

    counter.value += 1;
    issues.push(
      makeColorOnlyIssue(
        `ui-color-141-${counter.value}`,
        'Aba ou item de navegação ativo diferenciado apenas por cor (WCAG 1.4.1)',
        'Em escala de cinza, o item ativo fica visualmente indistinguível dos demais porque não há sublinhado, peso de fonte, borda ou ícone diferente.',
        'Acrescente um indicador independente de cor: borda inferior mais espessa (border-bottom: 2px+), negrito, sublinhado ou ícone.',
        el,
        win,
      ),
    );
  }
}

function checkInvalidFieldsColorOnly(
  doc: Document,
  win: Window,
  elements: Element[],
  counter: { value: number },
  issues: AuditIssue[],
): void {
  for (const el of elements) {
    if (issues.length >= MAX_ISSUES) break;
    if (isInsideAuditorHost(el) || !isElementVisible(el, win)) continue;
    const isInvalid =
      el.getAttribute('aria-invalid') === 'true' || el.classList.contains('is-invalid');
    if (!isInvalid) continue;

    const ownerDoc = el.ownerDocument || doc;
    const errorIds = [
      el.getAttribute('aria-errormessage') || '',
      el.getAttribute('aria-describedby') || '',
    ]
      .join(' ')
      .split(/\s+/)
      .filter(Boolean);
    const hasLinkedErrorText = errorIds.some((id) => {
      const target = ownerDoc.getElementById(id);
      return Boolean(target && (target.textContent || '').trim().length > 0);
    });
    if (hasLinkedErrorText) continue;

    const fieldGroup = el.closest('.form-group, .field, .mb-3, .br-input') || el.parentElement;
    const hasVisibleFeedback = Boolean(
      fieldGroup?.querySelector(
        '.invalid-feedback, .error-message, .field-error, [role="alert"], .br-feedback',
      ),
    );
    if (hasVisibleFeedback) continue;

    counter.value += 1;
    issues.push(
      makeColorOnlyIssue(
        `ui-color-141-${counter.value}`,
        'Campo inválido sinalizado apenas por cor sem mensagem/ícone complementar',
        'O campo está marcado como inválido (aria-invalid="true" / .is-invalid), mas não há mensagem textual nem ícone associado para quem não distingue cores.',
        'Adicione uma mensagem de erro visível vinculada via aria-errormessage/aria-describedby e um ícone ou rótulo claro ("Erro:").',
        el,
        win,
      ),
    );
  }
}

function checkStatusBadgesColorOnly(
  win: Window,
  elements: Element[],
  counter: { value: number },
  issues: AuditIssue[],
): void {
  const seenGroups = new Set<Element>();
  for (const el of elements) {
    if (issues.length >= MAX_ISSUES) break;
    if (isInsideAuditorHost(el) || !isElementVisible(el, win)) continue;
    const isBadge =
      el.classList.contains('badge') ||
      el.classList.contains('status-dot') ||
      el.hasAttribute('data-status');
    if (!isBadge || !el.parentElement) continue;
    const group = el.parentElement;
    if (seenGroups.has(group)) continue;
    seenGroups.add(group);

    const badges = Array.from(
      group.querySelectorAll(':scope > .badge, :scope > .status-dot, :scope > [data-status]'),
    ).filter((b) => isElementVisible(b, win));
    if (badges.length < 2) continue;

    const first = badges[0];
    const firstStyle = getCachedComputedStyle(first, getOwnerWindow(first, win));
    const firstBg = tryParseCssColor(firstStyle.backgroundColor);
    const firstText = (first.textContent || '').trim();
    if (!firstBg || firstBg.a <= 0.1 || first.querySelector('svg, i')) continue;

    for (let i = 1; i < badges.length; i += 1) {
      const other = badges[i];
      if (other.querySelector('svg, i')) continue;
      const otherStyle = getCachedComputedStyle(other, getOwnerWindow(other, win));
      const otherBg = tryParseCssColor(otherStyle.backgroundColor);
      if (!otherBg || otherBg.a <= 0.1) continue;
      const otherText = (other.textContent || '').trim();
      const sameHueDiff = colorsDiffer(firstStyle.backgroundColor, otherStyle.backgroundColor);
      const lumDiff = Math.abs(
        computeRelativeLuminance(firstBg) - computeRelativeLuminance(otherBg),
      );
      const ambiguousText =
        firstText === otherText || (firstText.length <= 2 && otherText.length <= 2);
      if (sameHueDiff && lumDiff < 0.08 && ambiguousText) {
        counter.value += 1;
        issues.push(
          makeColorOnlyIssue(
            `ui-color-141-${counter.value}`,
            'Badges/indicadores de status distinguíveis apenas pela cor (escala de cinza similar)',
            `Dois indicadores de status possuem luminância quase igual (Δ=${lumDiff.toFixed(2)}) sem ícone nem rótulo textual distinto.`,
            'Use texto descritivo claro, ícones com formas distintas (✓, ⚠, ✗) ou maior contraste de luminância entre estados.',
            other,
            win,
          ),
        );
        break;
      }
    }
  }
}

/**
 * Verifica globalmente controles de UI (abas/nav ativa, campos inválidos e badges de status)
 * quanto ao uso exclusivo de cor para transmitir estado (WCAG 1.4.1).
 */
export function analyzeUiColorOnlyDistinction(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  checkActiveTabsAndNav(win, elements, issueCounter, issues);
  checkInvalidFieldsColorOnly(doc, win, elements, issueCounter, issues);
  checkStatusBadgesColorOnly(win, elements, issueCounter, issues);
  return issues;
}
