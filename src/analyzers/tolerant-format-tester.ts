import {
  buildUniqueSelector,
  isElementVisible,
  isInsideAuditorHost,
} from '../dom/element-inspector';

export type TolerantFieldKind = 'phone' | 'cpf' | 'cnpj' | 'cep' | 'email';

export interface TolerantFormatCaseResult {
  selector: string;
  fieldKind: TolerantFieldKind;
  sampleValue: string;
  accepted: boolean;
  reason?: string;
}

export interface TolerantFormatTestReport {
  ranAtIso: string;
  testedFields: number;
  rejectedCount: number;
  passed: boolean;
  summary: string;
  cases: TolerantFormatCaseResult[];
}

const SAMPLE_VARIATIONS: Readonly<Record<TolerantFieldKind, ReadonlyArray<string>>> = {
  phone: ['(51) 99999-9999', '51 99999-9999'],
  cpf: ['123.456.789-09'],
  cnpj: ['12.345.678/0001-95'],
  cep: ['90010-150', ' 90010-150 '],
  email: ['Usuario.Teste@Exemplo.GOV.BR', ' usuario@exemplo.gov.br '],
};

function classifyInputKind(input: HTMLInputElement, doc: Document): TolerantFieldKind | null {
  const type = (input.getAttribute('type') || 'text').toLowerCase();
  if (type === 'hidden' || type === 'password' || type === 'checkbox' || type === 'radio') {
    return null;
  }
  const id = input.getAttribute('id') || '';
  const labelText = id ? doc.querySelector(`label[for="${id}"]`)?.textContent || '' : '';
  const meta =
    `${type} ${input.getAttribute('name') || ''} ${id} ${input.getAttribute('placeholder') || ''} ${input.getAttribute('autocomplete') || ''} ${labelText}`.toLowerCase();

  if (type === 'email' || /\b(?:email|e-?mail)\b/.test(meta)) return 'email';
  if (type === 'tel' || /\b(?:telefone|celular|whatsapp|phone|tel)\b/.test(meta)) return 'phone';
  if (/\bcnpj\b/.test(meta)) return 'cnpj';
  if (/\bcpf\b/.test(meta)) return 'cpf';
  if (/\b(?:cep|postal|zip)\b/.test(meta)) return 'cep';
  return null;
}

function describeValidityFailure(input: HTMLInputElement, sampleValue: string): string {
  const maxLenAttr = parseInt(input.getAttribute('maxlength') || '', 10);
  if (!Number.isNaN(maxLenAttr) && maxLenAttr > 0 && sampleValue.trim().length > maxLenAttr) {
    return `truncado por maxlength=${maxLenAttr}`;
  }
  if (input.value.trim().length < sampleValue.trim().length && input.value.length > 0) {
    return `valor alterado/cortado ("${input.value}")`;
  }
  const v = input.validity;
  if (v) {
    if (v.patternMismatch) return 'patternMismatch (regex rejeita máscara/espaços)';
    if (v.tooLong) return 'tooLong (maxlength insuficiente)';
    if (v.typeMismatch) return 'typeMismatch';
    if (v.customError) return `erro customizado: ${input.validationMessage || 'inválido'}`;
  }
  return input.validationMessage || 'rejeitado pela validação do campo';
}

/**
 * Testa campos de formulário com variações válidas comuns (pontuação, parênteses, espaços,
 * maiúsculas em e-mail) sem enviar dados reais, restaurando os valores originais ao final.
 */
export function runTolerantFormatTest(doc: Document, win: Window): TolerantFormatTestReport {
  const inputs = Array.from(doc.querySelectorAll('input')).filter(
    (el): el is HTMLInputElement =>
      !isInsideAuditorHost(el) && !el.disabled && !el.readOnly && isElementVisible(el, win),
  );
  const EventCtor = (win as unknown as { Event?: typeof Event }).Event ?? Event;
  const cases: TolerantFormatCaseResult[] = [];
  let testedFields = 0;

  for (const input of inputs) {
    const kind = classifyInputKind(input, doc);
    if (!kind) {
      continue;
    }
    testedFields += 1;
    const selector = buildUniqueSelector(input);
    const originalValue = input.value;
    const originalCustomError = input.validity?.customError ? input.validationMessage : '';

    try {
      for (const sample of SAMPLE_VARIATIONS[kind]) {
        input.value = sample;
        input.dispatchEvent(new EventCtor('input', { bubbles: true }));
        input.dispatchEvent(new EventCtor('change', { bubbles: true }));

        const maxLenAttr = parseInt(input.getAttribute('maxlength') || '', 10);
        const truncatedByMaxLen =
          !Number.isNaN(maxLenAttr) && maxLenAttr > 0 && sample.trim().length > maxLenAttr;
        const isValid = typeof input.checkValidity === 'function' ? input.checkValidity() : true;
        const accepted = isValid && !truncatedByMaxLen;

        cases.push({
          selector,
          fieldKind: kind,
          sampleValue: sample,
          accepted,
          ...(accepted ? {} : { reason: describeValidityFailure(input, sample) }),
        });
      }
    } finally {
      input.value = originalValue;
      if (typeof input.setCustomValidity === 'function') {
        input.setCustomValidity(originalCustomError);
      }
    }
  }

  const rejectedCount = cases.filter((c) => !c.accepted).length;
  const passed = rejectedCount === 0;
  const summary =
    testedFields === 0
      ? 'Nenhum campo de telefone, CPF, CNPJ, CEP ou e-mail encontrado para testar.'
      : passed
        ? `${testedFields} campo(s) aceitaram todas as ${cases.length} variações válidas.`
        : `${rejectedCount}/${cases.length} variação(ões) válida(s) foram rejeitadas em ${testedFields} campo(s).`;

  return {
    ranAtIso: new Date().toISOString(),
    testedFields,
    rejectedCount,
    passed,
    summary,
    cases,
  };
}
