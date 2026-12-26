import { findElementByIdInRoot } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isInsideAuditorHost,
} from '../dom/element-inspector';
import { AuditIssue } from '../types/audit';

export type FormValidationScenarioKind = 'empty-submit' | 'invalid-format';

export interface FormValidationScenarioResult {
  scenario: FormValidationScenarioKind;
  invalidControlsCount: number;
  focusMovedToError: boolean;
  ariaInvalidApplied: boolean;
  errorMessageLinkedOrAnnounced: boolean;
  notes: string[];
}

export interface FormValidationFormSummary {
  formSelector: string;
  results: FormValidationScenarioResult[];
}

export interface FormValidationTestReport {
  testedFormsCount: number;
  passedFormsCount: number;
  failedFormsCount: number;
  scenarios: FormValidationFormSummary[];
  issues: AuditIssue[];
}

interface SavedControlValue {
  el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
  value: string;
  checked?: boolean;
  selectedIndex?: number;
}

function getValidatableControls(
  form: HTMLFormElement,
  win: Window,
): Array<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement> {
  return Array.from(
    form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(
      'input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="reset"]):not([disabled]), select:not([disabled]), textarea:not([disabled])',
    ),
  ).filter((ctrl) => {
    if (!isElementVisible(ctrl, win)) {
      return false;
    }
    const tag = ctrl.tagName.toLowerCase();
    const type = tag === 'input' ? (ctrl.getAttribute('type') || 'text').toLowerCase() : '';
    return (
      ctrl.hasAttribute('required') ||
      ctrl.getAttribute('aria-required') === 'true' ||
      ctrl.hasAttribute('pattern') ||
      ctrl.hasAttribute('min') ||
      ctrl.hasAttribute('max') ||
      type === 'email' ||
      type === 'url'
    );
  });
}

function snapshotValues(
  controls: Array<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
): SavedControlValue[] {
  return controls.map((el) => {
    const tag = el.tagName.toLowerCase();
    if (
      tag === 'input' &&
      (el.getAttribute('type') === 'checkbox' || el.getAttribute('type') === 'radio')
    ) {
      return { el, value: el.value, checked: (el as HTMLInputElement).checked };
    }
    if (tag === 'select') {
      return { el, value: el.value, selectedIndex: (el as HTMLSelectElement).selectedIndex };
    }
    return { el, value: el.value };
  });
}

function restoreValues(saved: SavedControlValue[]): void {
  for (const item of saved) {
    if (item.checked !== undefined) {
      (item.el as HTMLInputElement).checked = item.checked;
    } else if (item.selectedIndex !== undefined) {
      (item.el as HTMLSelectElement).selectedIndex = item.selectedIndex;
    } else {
      item.el.value = item.value;
    }
  }
}

function applyInvalidValuesForScenario(
  controls: Array<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
  scenario: FormValidationScenarioKind,
): number {
  let affected = 0;
  for (const ctrl of controls) {
    const tag = ctrl.tagName.toLowerCase();
    const type = tag === 'input' ? (ctrl.getAttribute('type') || 'text').toLowerCase() : '';
    if (scenario === 'empty-submit') {
      if (ctrl.hasAttribute('required') || ctrl.getAttribute('aria-required') === 'true') {
        if (type === 'checkbox' || type === 'radio') {
          (ctrl as HTMLInputElement).checked = false;
        } else if (tag === 'select') {
          (ctrl as HTMLSelectElement).selectedIndex = 0;
        } else {
          ctrl.value = '';
        }
        affected += 1;
      }
      continue;
    }
    if (type === 'email') {
      ctrl.value = 'invalido@';
      affected += 1;
    } else if (type === 'url') {
      ctrl.value = 'nao-e-url';
      affected += 1;
    } else if (ctrl.hasAttribute('pattern')) {
      ctrl.value = '!!!';
      affected += 1;
    }
  }
  return affected;
}

function isMessageLinkedOrAnnounced(
  form: HTMLFormElement,
  invalidControls: Element[],
  doc: Document,
  win: Window,
): boolean {
  for (const ctrl of invalidControls) {
    const ids =
      `${ctrl.getAttribute('aria-describedby') || ''} ${ctrl.getAttribute('aria-errormessage') || ''}`
        .split(/\s+/)
        .map((s) => s.trim())
        .filter(Boolean);
    for (const id of ids) {
      const target = findElementByIdInRoot(ctrl, id, doc);
      if (target && (target.textContent || '').trim()) {
        return true;
      }
    }
  }

  const liveRegions = form.querySelectorAll(
    '[role="alert"], [aria-live="assertive"], [aria-live="polite"]',
  );
  for (const region of Array.from(liveRegions)) {
    if ((region.textContent || '').trim() && isElementVisible(region, win)) {
      return true;
    }
  }
  return false;
}

function makeFormValidationIssue(
  id: string,
  ruleId:
    | 'form-submit-error-not-announced'
    | 'aria-invalid-missing-error-message'
    | 'usability-form-missing-error-summary',
  wcagCriterion: string,
  wcagLevel: 'A' | 'AA',
  severity: 'error' | 'warning',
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
    category: ruleId === 'usability-form-missing-error-summary' ? 'usability' : 'screen-reader',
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

/**
 * Testa acessibilidade de validação de formulários sem disparar requisição real:
 * intercepta `submit` em captura com `preventDefault()`, testa envio vazio e formato inválido,
 * avalia foco, `aria-invalid` e anúncio/vínculo de erro e restaura todos os valores no `finally`.
 */
export function runFormValidationAccessibilityTest(
  doc: Document,
  win: Window,
  targetForm?: HTMLFormElement,
): FormValidationTestReport {
  const forms = targetForm
    ? [targetForm]
    : Array.from(doc.querySelectorAll<HTMLFormElement>('form')).filter(
        (f) => !isInsideAuditorHost(f) && isElementVisible(f, win),
      );

  const scenarios: FormValidationFormSummary[] = [];
  const issues: AuditIssue[] = [];
  let testedFormsCount = 0;
  let passedFormsCount = 0;
  let failedFormsCount = 0;

  for (const form of forms) {
    const controls = getValidatableControls(form, win);
    if (controls.length === 0) {
      continue;
    }
    testedFormsCount += 1;
    const formSelector = buildUniqueSelector(form);
    const results: FormValidationScenarioResult[] = [];
    const saved = snapshotValues(controls);
    const interceptSubmit = (event: Event): void => {
      event.preventDefault();
    };
    form.addEventListener('submit', interceptSubmit, true);

    let formFailed = false;
    try {
      for (const scenario of ['empty-submit', 'invalid-format'] as const) {
        const affected = applyInvalidValuesForScenario(controls, scenario);
        if (affected === 0) {
          continue;
        }
        const EventCtor = (win as unknown as { Event?: typeof Event }).Event ?? Event;
        const submitEvent = new EventCtor('submit', { bubbles: true, cancelable: true });
        form.dispatchEvent(submitEvent);

        const invalidControls = controls.filter((c) => {
          if (c.getAttribute('aria-invalid') === 'true') {
            return true;
          }
          try {
            return typeof c.checkValidity === 'function' && !c.checkValidity();
          } catch {
            return false;
          }
        });
        const ariaInvalidControls = controls.filter(
          (c) => c.getAttribute('aria-invalid') === 'true',
        );
        const activeEl = doc.activeElement;
        const focusMovedToError = Boolean(
          activeEl &&
          (invalidControls.includes(activeEl as HTMLInputElement) ||
            (activeEl.getAttribute('role') === 'alert' && form.contains(activeEl)) ||
            (activeEl.classList.contains('error-summary') && form.contains(activeEl))),
        );
        const ariaInvalidApplied = ariaInvalidControls.length > 0;
        const errorMessageLinkedOrAnnounced = isMessageLinkedOrAnnounced(
          form,
          invalidControls,
          doc,
          win,
        );
        const notes: string[] = [];
        if (invalidControls.length > 0 && !focusMovedToError) {
          notes.push('Foco não moveu para o 1º campo inválido ou resumo de erros.');
        }
        if (invalidControls.length > 0 && !ariaInvalidApplied) {
          notes.push('Nenhum campo recebeu aria-invalid="true".');
        }
        if (invalidControls.length > 0 && !errorMessageLinkedOrAnnounced) {
          notes.push('Nenhuma mensagem de erro vinculada (aria-describedby) ou em região live.');
        }

        if (notes.length > 0 && invalidControls.length > 0) {
          formFailed = true;
        }

        results.push({
          scenario,
          invalidControlsCount: invalidControls.length,
          focusMovedToError,
          ariaInvalidApplied,
          errorMessageLinkedOrAnnounced,
          notes,
        });
      }

      if (formFailed) {
        failedFormsCount += 1;
        const firstEmpty = results.find((r) => r.notes.length > 0);
        if (firstEmpty && !firstEmpty.errorMessageLinkedOrAnnounced) {
          issues.push(
            makeFormValidationIssue(
              `fv-announce-${issues.length + 1}`,
              'form-submit-error-not-announced',
              '4.1.3 Mensagens de Status',
              'AA',
              'error',
              'Erro de validação do formulário não é anunciado nem vinculado',
              `Após simular submissão (${firstEmpty.scenario}) em ${formSelector}, nenhuma mensagem foi encontrada via aria-describedby/aria-errormessage ou role="alert"/aria-live.`,
              'Associe cada mensagem ao campo via aria-describedby e anuncie o resumo de erros em um container role="alert".',
              form,
              win,
            ),
          );
        }
        if (firstEmpty && !firstEmpty.ariaInvalidApplied) {
          issues.push(
            makeFormValidationIssue(
              `fv-invalid-${issues.length + 1}`,
              'aria-invalid-missing-error-message',
              '3.3.1 Identificação do Erro',
              'A',
              'warning',
              'Validação simulada não aplicou aria-invalid="true" nos campos inválidos',
              `Foram encontrados ${firstEmpty.invalidControlsCount} campo(s) inválido(s) sem marcação aria-invalid="true" após submit simulado.`,
              'Defina aria-invalid="true" ao detectar erro e remova/defina false quando corrigido.',
              form,
              win,
            ),
          );
        }
        if (firstEmpty && firstEmpty.invalidControlsCount >= 2 && !firstEmpty.focusMovedToError) {
          issues.push(
            makeFormValidationIssue(
              `fv-summary-${issues.length + 1}`,
              'usability-form-missing-error-summary',
              '3.3.1 Identificação do Erro',
              'A',
              'warning',
              'Formulário sem resumo de erros focado após envio com múltiplos erros',
              `O formulário possui ${firstEmpty.invalidControlsCount} campos inválidos e o foco não foi movido para o primeiro erro nem para um resumo.`,
              'Renderize um resumo de erros no topo com links âncora para cada campo e mova o foco para ele.',
              form,
              win,
            ),
          );
        }
      } else {
        passedFormsCount += 1;
      }

      scenarios.push({ formSelector, results });
    } finally {
      form.removeEventListener('submit', interceptSubmit, true);
      restoreValues(saved);
    }
  }

  return { testedFormsCount, passedFormsCount, failedFormsCount, scenarios, issues };
}
