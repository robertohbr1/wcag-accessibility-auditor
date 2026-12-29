import { computeAccessibleName } from '../dom/accessible-name';
import {
  buildUniqueSelector,
  isElementVisible,
  isInsideAuditorHost,
} from '../dom/element-inspector';

export interface FormGalleryEntry {
  selector: string;
  tagName: string;
  inputType: string;
  accessibleName: string;
  fieldsetLegend: string;
  describedbyText: string;
  errormessageId: string;
  autocomplete: string;
  inputmode: string;
  required: boolean;
  status: 'ok' | 'warning' | 'error';
  issues: string[];
  elementRef: Element;
}

function resolveIdRefText(doc: Document, idList: string | null): string {
  if (!idList) {
    return '';
  }
  return idList
    .split(/\s+/)
    .map((id) => doc.getElementById(id)?.textContent?.trim() || '')
    .filter(Boolean)
    .join(' ');
}

/**
 * Monta o inventário detalhado dos controles de formulário da página mostrando
 * exatamente o que tecnologias assistivas anunciam para cada campo.
 */
export function buildFormAccessibilityGallery(doc: Document, win: Window): FormGalleryEntry[] {
  const entries: FormGalleryEntry[] = [];
  const controls = doc.querySelectorAll('input:not([type="hidden"]), select, textarea');

  for (const el of Array.from(controls)) {
    if (isInsideAuditorHost(el) || !isElementVisible(el, win)) {
      continue;
    }
    const tagName = el.tagName.toLowerCase();
    const inputType =
      tagName === 'input' ? (el.getAttribute('type') || 'text').toLowerCase() : tagName;
    const accessibleName = computeAccessibleName(el, doc).trim();
    const fieldset = el.closest('fieldset');
    const fieldsetLegend = fieldset?.querySelector('legend')?.textContent?.trim() || '';
    const describedbyText = resolveIdRefText(doc, el.getAttribute('aria-describedby'));
    const errormessageId = (el.getAttribute('aria-errormessage') || '').trim();
    const autocomplete = (el.getAttribute('autocomplete') || '').trim();
    const inputmode = (el.getAttribute('inputmode') || '').trim();
    const required = el.hasAttribute('required') || el.getAttribute('aria-required') === 'true';

    const issues: string[] = [];
    let status: FormGalleryEntry['status'] = 'ok';
    if (!accessibleName) {
      issues.push('Sem rótulo acessível');
      status = 'error';
    }
    if (autocomplete.toLowerCase() === 'off') {
      issues.push('autocomplete="off"');
      if (status === 'ok') status = 'warning';
    }
    if (
      (inputType === 'checkbox' || inputType === 'radio') &&
      !fieldsetLegend &&
      doc.querySelectorAll(`input[name="${el.getAttribute('name') || ''}"]`).length > 1
    ) {
      issues.push('Grupo sem <fieldset>/<legend>');
      if (status === 'ok') status = 'warning';
    }
    if (errormessageId && !doc.getElementById(errormessageId)) {
      issues.push('aria-errormessage aponta para id inexistente');
      status = 'error';
    }
    if (
      inputType === 'number' &&
      /cpf|cnpj|cep|tel|fone|phone|protocolo/i.test(el.getAttribute('name') || '')
    ) {
      issues.push('type="number" em identificador');
      if (status === 'ok') status = 'warning';
    }

    entries.push({
      selector: buildUniqueSelector(el),
      tagName,
      inputType,
      accessibleName,
      fieldsetLegend,
      describedbyText,
      errormessageId,
      autocomplete,
      inputmode,
      required,
      status,
      issues,
      elementRef: el,
    });
  }

  return entries;
}
