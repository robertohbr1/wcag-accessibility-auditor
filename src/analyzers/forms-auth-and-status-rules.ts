import { getComposedParentElement } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isHiddenFromScreenReader,
  isInactiveUiComponent,
} from '../dom/element-inspector';
import { AuditIssue } from '../types/audit';

const BCP47_LANG_PATTERN = /^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i;
const LIVE_REGION_ROLES = new Set(['alert', 'status', 'log', 'progressbar']);
const STATUS_CLASS_OR_ID_PATTERN =
  /\b(toast|snackbar|alert|notification|status-message|error-summary|form-error|validation-error|feedback-msg)\b/i;
const REQUIRED_TEXT_HINT_PATTERN =
  /(\*|\bobrigat[óo]ri[oa]\b|\brequired\b|\bpreechimento obrigat[oó]rio\b)/i;

function hasLiveRegionContext(element: Element): boolean {
  let cursor: Element | null = element;
  while (cursor !== null && cursor.tagName !== 'BODY' && cursor.tagName !== 'HTML') {
    if (cursor.tagName.toLowerCase() === 'output') {
      return true;
    }
    const role = (cursor.getAttribute('role') || '').trim().toLowerCase();
    if (LIVE_REGION_ROLES.has(role)) {
      return true;
    }
    const ariaLive = (cursor.getAttribute('aria-live') || '').trim().toLowerCase();
    if (ariaLive === 'polite' || ariaLive === 'assertive') {
      return true;
    }
    cursor = getComposedParentElement(cursor);
  }
  return false;
}

function isStatusMessageCandidate(element: Element): boolean {
  const identity = `${element.getAttribute('class') || ''} ${element.id || ''}`;
  return STATUS_CLASS_OR_ID_PATTERN.test(identity);
}

function checkStatusMessages(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }
    const tag = el.tagName.toLowerCase();
    const role = (el.getAttribute('role') || '').trim().toLowerCase();
    if (
      tag === 'a' ||
      tag === 'button' ||
      tag === 'input' ||
      tag === 'select' ||
      tag === 'textarea' ||
      tag === 'dialog' ||
      role === 'dialog' ||
      role === 'alertdialog'
    ) {
      continue;
    }
    if (!isStatusMessageCandidate(el) || (el.textContent || '').trim().length < 3) {
      continue;
    }
    const parent = getComposedParentElement(el);
    if (parent && isStatusMessageCandidate(parent)) {
      continue;
    }
    if (hasLiveRegionContext(el)) {
      continue;
    }

    issueCounter.value += 1;
    issues.push({
      id: `status-live-${issueCounter.value}`,
      ruleId: 'status-message-missing-live-region',
      wcagCriterion: '4.1.3 Mensagens de Status',
      wcagLevel: 'AA',
      category: 'screen-reader',
      severity: 'warning',
      title: 'Mensagem de status/alerta sem role="status", role="alert" ou aria-live',
      description:
        'Containers de toast, alerta ou erro de validação sem região viva não são anunciados automaticamente por leitores de tela quando exibidos.',
      recommendation:
        'Adicione role="status" (aria-live="polite") para avisos informativos ou role="alert" para mensagens críticas.',
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box: getElementBoundingBox(el, win),
      elementRef: el,
    });
  }
  return issues;
}

function checkInlineLangAttributes(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (el.tagName.toLowerCase() === 'html') {
      continue;
    }
    if (!el.hasAttribute('lang') && !el.hasAttribute('xml:lang')) {
      continue;
    }
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }
    const rawLang = (el.getAttribute('lang') ?? el.getAttribute('xml:lang') ?? '').trim();
    if (rawLang && BCP47_LANG_PATTERN.test(rawLang)) {
      continue;
    }

    issueCounter.value += 1;
    issues.push({
      id: `inline-lang-${issueCounter.value}`,
      ruleId: 'inline-lang-invalid',
      wcagCriterion: '3.1.2 Idioma de Partes',
      wcagLevel: 'AA',
      category: 'screen-reader',
      severity: 'error',
      title: rawLang
        ? `Atributo lang interno inválido ("${rawLang}")`
        : 'Atributo lang interno vazio em trecho de conteúdo',
      description:
        'Trechos com lang vazio ou fora do padrão BCP-47 impedem o leitor de tela de alternar corretamente a pronúncia do idioma.',
      recommendation: 'Use um código BCP-47 válido (ex.: lang="en" ou lang="es").',
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box: getElementBoundingBox(el, win),
      elementRef: el,
    });
  }
  return issues;
}

function findAssociatedLabelText(doc: Document, control: Element): string {
  const parts: string[] = [];
  if (control.id) {
    for (const lbl of Array.from(doc.querySelectorAll('label[for]'))) {
      if (lbl.getAttribute('for') === control.id) {
        parts.push(lbl.textContent || '');
      }
    }
  }
  const wrappingLabel = control.closest('label');
  if (wrappingLabel) {
    parts.push(wrappingLabel.textContent || '');
  }
  const labelledBy = (control.getAttribute('aria-labelledby') || '').trim();
  if (labelledBy) {
    for (const id of labelledBy.split(/\s+/)) {
      const target = doc.getElementById(id);
      if (target) {
        parts.push(target.textContent || '');
      }
    }
  }
  parts.push(control.getAttribute('aria-label') || '');
  parts.push(control.getAttribute('placeholder') || '');
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

function checkRequiredIndicators(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const el of elements) {
    const tag = el.tagName.toLowerCase();
    if (tag !== 'input' && tag !== 'select' && tag !== 'textarea') {
      continue;
    }
    if (
      !isElementVisible(el, win) ||
      isHiddenFromScreenReader(el, win) ||
      isInactiveUiComponent(el)
    ) {
      continue;
    }
    if (tag === 'input') {
      const type = ((el as HTMLInputElement).type || 'text').toLowerCase();
      if (type === 'hidden' || type === 'submit' || type === 'button' || type === 'reset') {
        continue;
      }
    }

    const ownerDoc = el.ownerDocument || doc;
    const isProgrammaticallyRequired =
      el.hasAttribute('required') ||
      (el.getAttribute('aria-required') || '').trim().toLowerCase() === 'true';
    const labelText = findAssociatedLabelText(ownerDoc, el);
    const hasVisualRequiredHint = REQUIRED_TEXT_HINT_PATTERN.test(labelText);

    if (hasVisualRequiredHint && !isProgrammaticallyRequired) {
      issueCounter.value += 1;
      issues.push({
        id: `form-req-attr-${issueCounter.value}`,
        ruleId: 'form-required-indicator-missing',
        wcagCriterion: '3.3.2 / 1.3.1 Rótulos ou Instruções',
        wcagLevel: 'A',
        category: 'screen-reader',
        severity: 'warning',
        title: 'Campo marcado visualmente como obrigatório sem atributo required/aria-required',
        description:
          'O rótulo indica obrigatoriedade (* ou "obrigatório"), mas o campo não expõe required ou aria-required="true" para tecnologias assistivas.',
        recommendation: 'Adicione required (ou aria-required="true") ao controle de formulário.',
        selector: buildUniqueSelector(el),
        snippet: buildElementSnippet(el),
        box: getElementBoundingBox(el, win),
        elementRef: el,
      });
    } else if (isProgrammaticallyRequired && labelText && !hasVisualRequiredHint) {
      issueCounter.value += 1;
      issues.push({
        id: `form-req-vis-${issueCounter.value}`,
        ruleId: 'form-required-indicator-missing',
        wcagCriterion: '3.3.2 Rótulos ou Instruções',
        wcagLevel: 'A',
        category: 'screen-reader',
        severity: 'warning',
        title: 'Campo obrigatório (required) sem indicação textual/visual no rótulo',
        description:
          'O controle possui required/aria-required="true", mas o rótulo visível não informa ao usuário que o preenchimento é obrigatório.',
        recommendation:
          'Inclua "(obrigatório)" ou "*" com legenda explicativa no <label> do campo.',
        selector: buildUniqueSelector(el),
        snippet: buildElementSnippet(el),
        box: getElementBoundingBox(el, win),
        elementRef: el,
      });
    }
  }

  return issues;
}

function checkInvalidErrorLiveRegions(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const checkedErrorEls = new Set<Element>();

  for (const el of elements) {
    if ((el.getAttribute('aria-invalid') || '').trim().toLowerCase() !== 'true') {
      continue;
    }
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }

    const ownerDoc = el.ownerDocument || doc;
    const rawIds = `${el.getAttribute('aria-errormessage') || ''} ${el.getAttribute('aria-describedby') || ''}`;
    for (const id of rawIds.trim().split(/\s+/).filter(Boolean)) {
      const errorEl = ownerDoc.getElementById(id);
      if (!errorEl || checkedErrorEls.has(errorEl) || !(errorEl.textContent || '').trim()) {
        continue;
      }
      checkedErrorEls.add(errorEl);
      if (hasLiveRegionContext(errorEl)) {
        continue;
      }
      issueCounter.value += 1;
      issues.push({
        id: `form-err-live-${issueCounter.value}`,
        ruleId: 'form-error-not-announced-live',
        wcagCriterion: '3.3.1 / 4.1.3 Mensagens de Status',
        wcagLevel: 'AA',
        category: 'screen-reader',
        severity: 'warning',
        title: 'Mensagem de erro vinculada sem role="alert" ou aria-live',
        description:
          'A mensagem de erro associada ao campo inválido não possui região viva (role="alert" ou aria-live="polite"), podendo não ser anunciada dinamicamente.',
        recommendation:
          'Adicione role="alert" ou aria-live="polite" no elemento da mensagem de erro.',
        selector: buildUniqueSelector(errorEl),
        snippet: buildElementSnippet(errorEl),
        box: getElementBoundingBox(errorEl, win),
        elementRef: errorEl,
      });
    }
  }

  return issues;
}

/**
 * Avalia mensagens de status (4.1.3), idioma de partes (3.1.2), obrigatoriedade (3.3.2)
 * e anúncio vivo de erros em campos inválidos (3.3.1 / 4.1.3).
 */
export function analyzeStatusAndRequiredFieldRules(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  return [
    ...checkStatusMessages(win, elements, issueCounter),
    ...checkInlineLangAttributes(win, elements, issueCounter),
    ...checkRequiredIndicators(doc, win, elements, issueCounter),
    ...checkInvalidErrorLiveRegions(doc, win, elements, issueCounter),
  ];
}
