import { computeAccessibleName } from '../dom/accessible-name';
import { findElementByIdInRoot } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isHiddenFromScreenReader,
} from '../dom/element-inspector';
import { AuditIssue } from '../types/audit';

const ERROR_CONTAINER_SELECTOR =
  '.error, .invalid-feedback, .field-error, .form-error, .validation-error, [role="alert"]';
const GENERIC_ERROR_RE =
  /^(?:erro|error|inv[aá]lid[oa]|campo\s+inv[aá]lid[oa]|dado\s+inv[aá]lid[oa]|valor\s+inv[aá]lid[oa]|obrigat[oó]ri[oa]|campo\s+obrigat[oó]ri[oa]|falha(?:\s+na\s+valida[cç][aã]o)?|preenchimento\s+inv[aá]lid[oa])[.!:\s]*$/i;

const ERROR_SUMMARY_SELECTOR =
  '.error-summary, .alert-danger, .govuk-error-summary, .br-message.danger, [data-error-summary], [role="alert"][aria-labelledby]';

const STEP_INDICATOR_SELECTOR =
  '.stepper, .steps, .wizard-steps, .progress-steps, [aria-current="step"], [role="progressbar"]';
const STEP_TEXT_RE = /\b(?:etapa|passo|step)\s+\d+(?:\s*(?:de|of|\/)\s*\d+)?\b/i;

const FORMATTED_INPUT_RE =
  /\b(?:cpf|cnpj|cep|data(?:\s+de\s+nascimento)?|nascimento|telefone|celular|whatsapp|phone|date)\b/i;
const FORMAT_HINT_RE =
  /(?:\d{2,4}[.\-/]\d{2,4}|999|000|xx\/xx|dd\/mm|yyyy|aaaa|\(\d{2}\)|ex\.|exemplo|formato|somente\s+n[uú]meros|apenas\s+n[uú]meros|d[ií]gitos|h[ií]fen|mask)/i;

const PRIMARY_ACTION_SELECTOR =
  '.btn-primary, .br-button.primary, .button-primary, [data-variant="primary"], button[type="submit"], input[type="submit"]';

const EMPTY_SEARCH_RE =
  /\b(?:nenhum\s+resultado(?:\s+encontrado)?|0\s+resultados?|sem\s+resultados?|nada\s+encontrado|no\s+results?(?:\s+found)?)\b/i;
const RECOVERY_ACTION_RE =
  /\b(?:limpar|redefinir|reset|remover\s+filtros|nova\s+busca|tentar\s+novamente|sugest[õo]es|todos\s+os\s+itens|clear|try\s+again|voltar)\b/i;

function makeUsabilityIssue(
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

function checkGenericErrorMessages(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (!el.matches(ERROR_CONTAINER_SELECTOR) || !isElementVisible(el, win)) {
      continue;
    }
    if (isHiddenFromScreenReader(el, win)) {
      continue;
    }
    const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (!text || !GENERIC_ERROR_RE.test(text)) {
      continue;
    }
    issueCounter.value += 1;
    issues.push(
      makeUsabilityIssue(
        `ux-generic-err-${issueCounter.value}`,
        'usability-generic-error-message',
        '3.3.3 Sugestão de Erro',
        'AA',
        `Mensagem de erro genérica ("${text}") sem orientação de correção`,
        'Heurística de Nielsen #9 (ajudar usuários a reconhecer, diagnosticar e recuperar erros): mensagens curtas como "Erro" ou "Campo inválido" aumentam frustração e abandono.',
        'Explique claramente o problema e indique o formato correto (ex.: "Informe os 11 dígitos do CPF, ex.: 123.456.789-00").',
        el,
        win,
      ),
    );
  }
  return issues;
}

/**
 * Verifica se um `<form>` com múltiplos erros visíveis possui resumo de erros no topo (padrão GOV.UK / DS gov.br).
 */
export function checkFormErrorSummary(
  form: Element,
  win: Window,
  issueCounter: { value: number },
): AuditIssue | null {
  const invalidControls = Array.from(form.querySelectorAll('[aria-invalid="true"]')).filter((el) =>
    isElementVisible(el, win),
  );
  const visibleErrors = Array.from(form.querySelectorAll(ERROR_CONTAINER_SELECTOR)).filter(
    (el) => isElementVisible(el, win) && Boolean((el.textContent || '').trim()),
  );
  if (invalidControls.length < 2 && visibleErrors.length < 2) {
    return null;
  }
  const hasSummary = Array.from(form.querySelectorAll(ERROR_SUMMARY_SELECTOR)).some((el) => {
    if (!isElementVisible(el, win)) {
      return false;
    }
    return (
      Boolean(el.querySelector('ul, ol, a[href^="#"]')) || el.hasAttribute('data-error-summary')
    );
  });
  if (hasSummary) {
    return null;
  }
  issueCounter.value += 1;
  return makeUsabilityIssue(
    `ux-err-summary-${issueCounter.value}`,
    'usability-form-missing-error-summary',
    '3.3.1 Identificação de Erro',
    'A',
    'Formulário com múltiplos erros sem resumo consolidado no topo',
    `Foram detectados ${Math.max(invalidControls.length, visibleErrors.length)} erro(s) simultâneos sem um bloco de resumo com links diretos para cada campo inválido.`,
    'Adicione um bloco role="alert" no topo do formulário (padrão GOV.UK / gov.br) listando os erros com links <a href="#campo"> para salto imediato.',
    form,
    win,
  );
}

function checkFormsUsability(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const seenForms = new Set<Element>();

  for (const el of elements) {
    if (el.tagName.toLowerCase() !== 'form' || seenForms.has(el) || !isElementVisible(el, win)) {
      continue;
    }
    seenForms.add(el);

    const summaryIssue = checkFormErrorSummary(el, win, issueCounter);
    if (summaryIssue) {
      issues.push(summaryIssue);
    }

    const editableControls = Array.from(
      el.querySelectorAll(
        'input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="reset"]):not([type="checkbox"]):not([type="radio"]), select, textarea',
      ),
    ).filter((c) => isElementVisible(c, win));

    const hasGrouping = Boolean(el.querySelector('fieldset'));
    const hasSteps =
      Boolean(el.querySelector(STEP_INDICATOR_SELECTOR)) || STEP_TEXT_RE.test(el.textContent || '');

    if (editableControls.length >= 12 && !hasGrouping && !hasSteps) {
      issueCounter.value += 1;
      issues.push(
        makeUsabilityIssue(
          `ux-long-form-${issueCounter.value}`,
          'usability-long-form-without-steps',
          '3.3.2 Rótulos ou Instruções',
          'A',
          `Formulário longo (${editableControls.length} campos) sem seções <fieldset> nem indicador de etapas`,
          'Formulários extensos em bloco único elevam a carga cognitiva e a taxa de abandono em portais de serviços e intranets.',
          'Agrupe campos relacionados com <fieldset><legend> ou divida o fluxo em etapas com indicador de progresso (stepper).',
          el,
          win,
        ),
      );
    }

    for (const control of editableControls) {
      const tag = control.tagName.toLowerCase();
      if (tag !== 'input') {
        continue;
      }
      const inputType = ((control as HTMLInputElement).type || 'text').toLowerCase();
      if (inputType === 'date' || inputType === 'datetime-local') {
        continue;
      }
      const ownerDoc = control.ownerDocument || doc;
      const label = computeAccessibleName(control, ownerDoc);
      const identity = `${label} ${control.getAttribute('name') || ''} ${control.id}`;
      if (!FORMATTED_INPUT_RE.test(identity)) {
        continue;
      }
      const describedIds = (control.getAttribute('aria-describedby') || '')
        .trim()
        .split(/\s+/)
        .filter(Boolean);
      const describedText = describedIds
        .map((id) => findElementByIdInRoot(control, id, ownerDoc)?.textContent || '')
        .join(' ');
      const placeholder = control.getAttribute('placeholder') || '';
      const nextText = control.nextElementSibling?.textContent || '';
      const wrapper = control.closest('.br-input, .form-group, .field');
      const wrapperHintText = wrapper
        ? Array.from(wrapper.querySelectorAll('.br-feedback, .help-text, .form-text, .hint'))
            .map((node) => node.textContent || '')
            .join(' ')
        : '';
      const combinedHints = `${label} ${placeholder} ${describedText} ${nextText} ${wrapperHintText}`;

      if (FORMAT_HINT_RE.test(combinedHints)) {
        continue;
      }

      issueCounter.value += 1;
      issues.push(
        makeUsabilityIssue(
          `ux-fmt-hint-${issueCounter.value}`,
          'usability-formatted-input-missing-hint',
          '3.3.2 Rótulos ou Instruções',
          'A',
          `Campo "${label || control.getAttribute('name') || inputType}" sem exemplo de formato visível`,
          'Campos com máscara ou formato específico (CPF, CNPJ, CEP, data, telefone) sem dica visível geram erros evitáveis no preenchimento.',
          'Exiba um texto auxiliar persistente conectado por aria-describedby com o exemplo de formato (ex.: "Ex.: 000.000.000-00" ou "DD/MM/AAAA").',
          control,
          win,
        ),
      );
    }
  }

  return issues;
}

function checkCompetingPrimaryActions(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const containers = elements.filter(
    (el) =>
      el.matches('form, section, main, article, [role="dialog"]') && isElementVisible(el, win),
  );
  const flagged = new Set<Element>();

  for (const container of containers) {
    if (flagged.has(container)) {
      continue;
    }
    const primaryButtons = Array.from(container.querySelectorAll(PRIMARY_ACTION_SELECTOR)).filter(
      (btn) =>
        isElementVisible(btn, win) &&
        btn.closest(
          'form, section, main, article, [role="dialog"], .card, .br-card, .modal, .br-modal',
        ) === container,
    );
    if (primaryButtons.length < 3) {
      continue;
    }
    flagged.add(container);
    issueCounter.value += 1;
    issues.push(
      makeUsabilityIssue(
        `ux-primary-comp-${issueCounter.value}`,
        'usability-competing-primary-actions',
        '3.2.4 Identificação Consistente',
        'AA',
        `${primaryButtons.length} ações primárias competindo na mesma área`,
        'Excesso de botões com destaque visual primário na mesma seção dificulta identificar a ação principal e aumenta cliques acidentais.',
        'Mantenha apenas uma ação primária por bloco/formulário e converta as demais para estilos secundário, contorno ou link.',
        container,
        win,
      ),
    );
  }

  return issues;
}

function checkUnhelpfulEmptySearch(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const flagged = new Set<Element>();

  for (const el of elements) {
    const tag = el.tagName.toLowerCase();
    if (tag !== 'div' && tag !== 'section' && tag !== 'p' && tag !== 'article') {
      continue;
    }
    const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (!text || text.length > 260 || !EMPTY_SEARCH_RE.test(text)) {
      continue;
    }
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }
    const container = el.closest('section, main, [role="region"], [role="status"], div') || el;
    if (flagged.has(container)) {
      continue;
    }
    const hasParentEmpty = Array.from(flagged).some((prev) => prev.contains(container));
    if (hasParentEmpty) {
      continue;
    }
    const hasRecoveryLinkOrButton = Array.from(container.querySelectorAll('a, button')).some(
      (ctrl) =>
        RECOVERY_ACTION_RE.test(
          `${ctrl.textContent || ''} ${ctrl.getAttribute('aria-label') || ''}`,
        ),
    );
    if (hasRecoveryLinkOrButton || RECOVERY_ACTION_RE.test(text)) {
      continue;
    }

    flagged.add(container);
    issueCounter.value += 1;
    issues.push(
      makeUsabilityIssue(
        `ux-empty-search-${issueCounter.value}`,
        'usability-unhelpful-empty-search',
        '3.3.3 Sugestão de Erro',
        'AA',
        'Estado "nenhum resultado" sem ação de recuperação ou sugestão',
        'Mensagens de busca vazia sem orientação deixam o usuário sem saída clara no portal ou intranet.',
        'Inclua sugestões de busca, botão para "Limpar filtros" ou link para categorias principais/contato.',
        container,
        win,
      ),
    );
  }

  return issues;
}

function checkLongTablesMissingControls(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const el of elements) {
    if (el.tagName.toLowerCase() !== 'table' || !isElementVisible(el, win)) {
      continue;
    }
    const role = (el.getAttribute('role') || '').toLowerCase();
    if (role === 'presentation' || role === 'none') {
      continue;
    }
    const bodyRows = el.querySelectorAll('tbody tr');
    const rowCount = bodyRows.length > 0 ? bodyRows.length : el.querySelectorAll('tr').length;
    if (rowCount < 15) {
      continue;
    }
    const hasDataHeaders = Boolean(el.querySelector('th'));
    const firstRowCols = el.querySelector('tr')?.querySelectorAll('td, th').length ?? 0;
    if (!hasDataHeaders && firstRowCols < 2) {
      continue;
    }

    const scope = el.closest('section, main, article, div') || el.parentElement || el;
    const hasSearchOrFilter = Boolean(
      scope.querySelector(
        'input[type="search"], input[placeholder*="filtr" i], input[placeholder*="busc" i], [aria-label*="filtr" i]',
      ),
    );
    const hasPagination = Boolean(
      scope.querySelector(
        'nav[aria-label*="pagina" i], .pagination, [data-pagination], [aria-current="page"]',
      ),
    );
    const hasSorting = Boolean(el.querySelector('[aria-sort], th button'));

    if (hasSearchOrFilter || hasPagination || hasSorting) {
      continue;
    }

    issueCounter.value += 1;
    issues.push(
      makeUsabilityIssue(
        `ux-long-table-${issueCounter.value}`,
        'usability-long-table-missing-controls',
        '1.3.1 Informações e Relações',
        'A',
        `Tabela longa (${rowCount} linhas) sem filtro, ordenação ou paginação`,
        'Listagens extensas sem recursos de localização e paginação dificultam o uso tanto visual quanto por teclado e leitor de tela.',
        'Adicione filtro/busca textual, paginação acessível ou cabeçalhos ordenáveis com aria-sort.',
        el,
        win,
      ),
    );
  }

  return issues;
}

/**
 * Executa heurísticas de usabilidade (Nielsen / ISO 9241-110) para formulários, mensagens de erro,
 * ações primárias concorrentes, busca vazia e tabelas longas.
 */
export function analyzeUsabilityHeuristicsRules(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  return [
    ...checkGenericErrorMessages(win, elements, issueCounter),
    ...checkFormsUsability(doc, win, elements, issueCounter),
    ...checkCompetingPrimaryActions(win, elements, issueCounter),
    ...checkUnhelpfulEmptySearch(win, elements, issueCounter),
    ...checkLongTablesMissingControls(win, elements, issueCounter),
  ];
}
