import { getOwnerWindow, isInertElement } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isHiddenFromScreenReader,
  resolveAuthorAccessibleName,
} from '../dom/element-inspector';
import { AuditIssue, BoundingBox } from '../types/audit';
import { isInlineProseLink } from './link-distinction-rule';

const NON_INTERACTIVE_CLICK_TAGS = new Set(['div', 'span', 'li', 'img', 'p', 'td', 'i', 'svg']);
const CLICKABLE_HOST_ANCESTORS =
  'a[href], button, label, select, summary, [role="button"], [role="link"], [role="tab"], [role="menuitem"], [tabindex]';
const INTERACTIVE_ROLE_NAMES = new Set([
  'link',
  'button',
  'menuitem',
  'tab',
  'checkbox',
  'radio',
  'switch',
  'slider',
  'combobox',
  'textbox',
]);
const TARGET_SIZE_SELECTOR =
  'a[href], button, input:not([type="hidden"]), select, [role="button"], [role="link"], [role="checkbox"], [role="radio"], [role="tab"], [role="switch"]';
const FOCUSABLE_IN_DIALOG_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const MIN_TARGET_SIZE_PX = 24;
const TARGET_RADIUS_PX = 12;

/**
 * Detecta classes utilitárias (ex.: Tailwind `outline-none` / `focus:outline-none`) que suprimem
 * o contorno de foco sem aplicar um indicador substituto (`focus:ring`, `focus-visible:outline` etc.).
 */
export function hasUtilityFocusOutlineSuppression(element: Element): boolean {
  const rawClass = element.getAttribute('class') || '';
  if (!rawClass) {
    return false;
  }
  const tokens = rawClass.trim().split(/\s+/);
  const suppressesOutline = tokens.some((tok) =>
    /^(?:focus(?:-visible|-within)?:)?outline-(?:none|0)$/i.test(tok),
  );
  if (!suppressesOutline) {
    return false;
  }
  const hasReplacement = tokens.some((tok) =>
    /^focus(?:-visible)?:(?:ring(?:-[a-z0-9-]+)?|outline-(?!none$|0$)[a-z0-9-]+|border-[a-z0-9-]+|shadow(?:-[a-z0-9-]+)?)$/i.test(
      tok,
    ),
  );
  return !hasReplacement;
}

function hasDirectTextOrMediaChild(element: Element): boolean {
  const tag = element.tagName.toLowerCase();
  if (tag === 'img' || tag === 'svg') {
    return true;
  }
  const hasDirectText = Array.from(element.childNodes).some(
    (node) => node.nodeType === 3 && Boolean((node.textContent || '').trim()),
  );
  return hasDirectText || Boolean(element.querySelector(':scope > img, :scope > svg'));
}

function checkClickableWithoutKeyboard(
  allElements: Element[],
  win: Window,
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const element of allElements) {
    const tag = element.tagName.toLowerCase();
    if (
      !NON_INTERACTIVE_CLICK_TAGS.has(tag) ||
      !isElementVisible(element, win) ||
      isInertElement(element)
    ) {
      continue;
    }

    const tabAttr = element.getAttribute('tabindex');
    if (tabAttr !== null && parseInt(tabAttr.trim(), 10) >= 0) {
      continue;
    }
    const explicitRole = (element.getAttribute('role') || '').trim().toLowerCase();
    if (INTERACTIVE_ROLE_NAMES.has(explicitRole)) {
      continue;
    }
    if (element.parentElement?.closest(CLICKABLE_HOST_ANCESTORS)) {
      continue;
    }

    const hasInlineClick =
      element.hasAttribute('onclick') ||
      element.hasAttribute('onmousedown') ||
      element.hasAttribute('onmouseup');
    const ownerWin = getOwnerWindow(element, win);
    const hasOwnPointerCursor =
      ownerWin.getComputedStyle(element).cursor === 'pointer' &&
      (!element.parentElement ||
        getOwnerWindow(element.parentElement, ownerWin).getComputedStyle(element.parentElement)
          .cursor !== 'pointer') &&
      hasDirectTextOrMediaChild(element);

    if (!hasInlineClick && !hasOwnPointerCursor) {
      continue;
    }

    issueCounter.value += 1;
    issues.push({
      id: `kbd-click-${issueCounter.value}`,
      ruleId: 'clickable-element-not-focusable',
      wcagCriterion: '2.1.1 Teclado',
      wcagLevel: 'A',
      category: 'keyboard',
      severity: 'error',
      title: `Elemento <${tag}> clicável não acessível via teclado`,
      description:
        'O elemento aparenta ser clicável (evento onclick ou cursor: pointer), mas não possui foco nem papel semântico nativo para usuários de teclado.',
      recommendation:
        'Substitua por <button type="button"> ou <a href="...">; caso inviável, adicione role="button", tabindex="0" e suporte a Enter/Espaço.',
      selector: buildUniqueSelector(element),
      snippet: buildElementSnippet(element),
      box: getElementBoundingBox(element, win),
      elementRef: element,
    });
  }

  return issues;
}

function checkDialogs(
  doc: Document,
  win: Window,
  allElements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const element of allElements) {
    const tag = element.tagName.toLowerCase();
    const role = (element.getAttribute('role') || '').trim().toLowerCase();
    const isOpenDialogTag = tag === 'dialog' && element.hasAttribute('open');
    const isAriaDialog = role === 'dialog' || role === 'alertdialog';
    if (!isOpenDialogTag && !isAriaDialog) {
      continue;
    }
    if (!isElementVisible(element, win) || isHiddenFromScreenReader(element, win)) {
      continue;
    }

    const selector = buildUniqueSelector(element);
    const snippet = buildElementSnippet(element);
    const box = getElementBoundingBox(element, win);

    if (!resolveAuthorAccessibleName(element, doc)) {
      issueCounter.value += 1;
      issues.push({
        id: `kbd-dialog-lbl-${issueCounter.value}`,
        ruleId: 'dialog-missing-label',
        wcagCriterion: '4.1.2 Nome, Função e Valor',
        wcagLevel: 'A',
        category: 'keyboard',
        severity: 'error',
        title: 'Diálogo modal sem rótulo acessível',
        description:
          'Um diálogo aberto precisa de aria-label ou aria-labelledby apontando para seu título para orientar leitores de tela.',
        recommendation:
          'Adicione aria-labelledby apontando para o título do modal ou defina aria-label descritivo.',
        selector,
        snippet,
        box,
        elementRef: element,
      });
    }

    const hasFocusableChild = Array.from(
      element.querySelectorAll(FOCUSABLE_IN_DIALOG_SELECTOR),
    ).some((child) => isElementVisible(child, win));
    const missingAriaModal = tag !== 'dialog' && element.getAttribute('aria-modal') !== 'true';

    if (missingAriaModal || !hasFocusableChild) {
      issueCounter.value += 1;
      issues.push({
        id: `kbd-dialog-modal-${issueCounter.value}`,
        ruleId: 'dialog-missing-modal-trap',
        wcagCriterion: '2.1.2 / 4.1.2 Diálogo Modal',
        wcagLevel: 'A',
        category: 'keyboard',
        severity: 'warning',
        title: 'Diálogo sem marcação aria-modal="true" ou controle focável interno',
        description:
          'Modais sem aria-modal="true" (ou sem nenhum botão/controle focável interno) podem deixar o foco escapar para o fundo da página.',
        recommendation:
          'Adicione aria-modal="true", garanta pelo menos um botão focável (ex.: Fechar) e mantenha o fundo inerte (inert) enquanto aberto.',
        selector,
        snippet,
        box,
        elementRef: element,
      });
    }
  }

  return issues;
}

interface TargetEntry {
  el: Element;
  box: BoundingBox;
}

function isTargetInactive(el: Element): boolean {
  if (el.hasAttribute('disabled') || el.closest('[aria-disabled="true"]') || isInertElement(el)) {
    return true;
  }
  const fieldset = el.closest('fieldset[disabled]');
  if (!fieldset) {
    return false;
  }
  const firstLegend = fieldset.querySelector(':scope > legend');
  return !(firstLegend && firstLegend.contains(el));
}

function circlesOrBoxCollideForTargetSize(target: TargetEntry, other: TargetEntry): boolean {
  const cx = target.box.left + target.box.width / 2;
  const cy = target.box.top + target.box.height / 2;

  const dx = Math.max(other.box.left - cx, 0, cx - other.box.right);
  const dy = Math.max(other.box.top - cy, 0, cy - other.box.bottom);
  if (Math.hypot(dx, dy) < TARGET_RADIUS_PX) {
    return true;
  }

  const otherSmall = other.box.width < MIN_TARGET_SIZE_PX || other.box.height < MIN_TARGET_SIZE_PX;
  if (!otherSmall) {
    return false;
  }
  const ocx = other.box.left + other.box.width / 2;
  const ocy = other.box.top + other.box.height / 2;
  return Math.hypot(cx - ocx, cy - ocy) < MIN_TARGET_SIZE_PX;
}

function checkTargetSizes(
  win: Window,
  allElements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const targets: TargetEntry[] = [];

  for (const el of allElements) {
    if (!el.matches(TARGET_SIZE_SELECTOR) || !isElementVisible(el, win) || isTargetInactive(el)) {
      continue;
    }
    if (isInlineProseLink(el)) {
      continue;
    }
    const box = getElementBoundingBox(el, win);
    if (box.width <= 0 || box.height <= 0) {
      continue;
    }
    targets.push({ el, box });
  }

  const issues: AuditIssue[] = [];
  for (const target of targets) {
    if (target.box.width >= MIN_TARGET_SIZE_PX && target.box.height >= MIN_TARGET_SIZE_PX) {
      continue;
    }
    const collidesWithNeighbor = targets.some(
      (other) =>
        other.el !== target.el &&
        !target.el.contains(other.el) &&
        !other.el.contains(target.el) &&
        circlesOrBoxCollideForTargetSize(target, other),
    );
    if (!collidesWithNeighbor) {
      continue;
    }

    const w = Math.round(target.box.width);
    const h = Math.round(target.box.height);
    issueCounter.value += 1;
    issues.push({
      id: `kbd-target-${issueCounter.value}`,
      ruleId: 'target-size-minimum',
      wcagCriterion: '2.5.8 Tamanho do Alvo (Mínimo)',
      wcagLevel: 'AA',
      category: 'keyboard',
      severity: 'warning',
      title: `Alvo clicável pequeno (${w}×${h}px — mínimo 24×24px)`,
      description: `O controle mede ${w}×${h}px e está próximo de outro alvo interativo, dificultando o toque/clique preciso.`,
      recommendation:
        'Aumente width/height ou padding para atingir pelo menos 24×24px, ou garanta espaçamento livre equivalente (raio de 12px ao redor do centro).',
      selector: buildUniqueSelector(target.el),
      snippet: buildElementSnippet(target.el),
      box: target.box,
      elementRef: target.el,
    });
  }

  return issues;
}

/**
 * Analisa interatividade por teclado de controles customizados (2.1.1), modais (2.1.2 / 4.1.2)
 * e tamanho mínimo de alvos clicáveis (WCAG 2.2 — 2.5.8 AA).
 */
export function analyzeInteractionRules(
  doc: Document,
  win: Window,
  allElements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  return [
    ...checkClickableWithoutKeyboard(allElements, win, issueCounter),
    ...checkDialogs(doc, win, allElements, issueCounter),
    ...checkTargetSizes(win, allElements, issueCounter),
  ];
}
