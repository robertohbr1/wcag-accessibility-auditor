import { computeAccessibleName } from '../dom/accessible-name';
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
const SKIPPED_AUTOCOMPLETE_TYPES = new Set([
  'hidden',
  'submit',
  'button',
  'reset',
  'checkbox',
  'radio',
  'file',
  'search',
  'range',
  'color',
  'image',
]);

const VALID_AUTOCOMPLETE_TOKENS = new Set([
  'on',
  'off',
  'name',
  'honorific-prefix',
  'given-name',
  'additional-name',
  'family-name',
  'honorific-suffix',
  'nickname',
  'username',
  'new-password',
  'current-password',
  'one-time-code',
  'organization-title',
  'organization',
  'street-address',
  'address-line1',
  'address-line2',
  'address-line3',
  'address-level4',
  'address-level3',
  'address-level2',
  'address-level1',
  'country',
  'country-name',
  'postal-code',
  'cc-name',
  'cc-given-name',
  'cc-additional-name',
  'cc-family-name',
  'cc-number',
  'cc-exp',
  'cc-exp-month',
  'cc-exp-year',
  'cc-csc',
  'cc-type',
  'transaction-currency',
  'transaction-amount',
  'language',
  'bday',
  'bday-day',
  'bday-month',
  'bday-year',
  'sex',
  'url',
  'photo',
  'email',
  'tel',
  'tel-country-code',
  'tel-national',
  'tel-area-code',
  'tel-local',
  'tel-extension',
  'impp',
  'webauthn',
]);

const AUTOCOMPLETE_CONTACT_MODIFIERS = new Set(['home', 'work', 'mobile', 'fax', 'pager']);
const VALID_TH_SCOPES = new Set(['col', 'row', 'colgroup', 'rowgroup']);
const LIVE_REGION_ROLES = new Set(['alert', 'status', 'log', 'progressbar']);
const STATUS_CLASS_OR_ID_PATTERN =
  /\b(toast|snackbar|alert|notification|status-message|error-summary|form-error|validation-error|feedback-msg)\b/i;

function isValidAutocompleteAttribute(rawValue: string): boolean {
  const tokens = rawValue.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) {
    return false;
  }
  let idx = 0;
  if (tokens[idx].startsWith('section-') && tokens[idx].length > 'section-'.length) {
    idx += 1;
  }
  if (idx < tokens.length && (tokens[idx] === 'shipping' || tokens[idx] === 'billing')) {
    idx += 1;
  }
  if (
    idx < tokens.length - 1 &&
    AUTOCOMPLETE_CONTACT_MODIFIERS.has(tokens[idx]) &&
    tokens[idx + 1]?.startsWith('tel')
  ) {
    idx += 1;
  }
  if (idx !== tokens.length - 1) {
    return false;
  }
  return VALID_AUTOCOMPLETE_TOKENS.has(tokens[idx]);
}

function inferExpectedAutocompleteToken(element: Element, doc: Document): string | null {
  const tag = element.tagName.toLowerCase();
  const type = tag === 'input' ? ((element as HTMLInputElement).type || 'text').toLowerCase() : '';
  const nameAttr = (element.getAttribute('name') || '').trim().toLowerCase();
  const idAttr = (element.getAttribute('id') || '').trim().toLowerCase();
  const placeholder = (element.getAttribute('placeholder') || '').trim().toLowerCase();
  const label = computeAccessibleName(element, element.ownerDocument || doc).toLowerCase();
  const combined = `${nameAttr} ${idAttr} ${placeholder} ${label}`;

  if (type === 'email' || /\b(e-?mail|correio[-_ ]?eletr[oô]nico)\b/i.test(combined)) {
    return 'email';
  }
  if (type === 'password' || /\b(senha|password|passphrase)\b/i.test(combined)) {
    return /\b(nova|new|confirm|confirme|repetir)\b/i.test(combined)
      ? 'new-password'
      : 'current-password';
  }
  if (type === 'tel' || /\b(telefone|celular|whatsapp|fone|phone|mobile)\b/i.test(combined)) {
    return 'tel';
  }
  if (/\b(username|usu[aá]rio|login)\b/i.test(combined)) {
    return 'username';
  }
  if (/\b(primeiro[-_ ]?nome|first[-_ ]?name|given[-_ ]?name)\b/i.test(combined)) {
    return 'given-name';
  }
  if (/\b(sobrenome|last[-_ ]?name|family[-_ ]?name|surname)\b/i.test(combined)) {
    return 'family-name';
  }
  if (
    /\b(nome[-_ ]?completo|full[-_ ]?name)\b/i.test(combined) ||
    /^(nome|full[-_ ]?name)$/.test(nameAttr) ||
    /^(nome|full[-_ ]?name)$/.test(idAttr)
  ) {
    return 'name';
  }
  if (/\b(cep|c[oó]digo[-_ ]?postal|zip[-_ ]?code|postal[-_ ]?code)\b/i.test(combined)) {
    return 'postal-code';
  }
  if (/\b(endere[cç]o|logradouro|street[-_ ]?address)\b/i.test(combined)) {
    return 'street-address';
  }
  if (/\b(cidade|munic[ií]pio|city)\b/i.test(combined)) {
    return 'address-level2';
  }
  if (/\b(estado|uf|province)\b/i.test(combined)) {
    return 'address-level1';
  }
  if (
    /\b(data[-_ ]?(?:de[-_ ]?)?nascimento|nascimento|birth[-_ ]?date|birthday|bday)\b/i.test(
      combined,
    )
  ) {
    return 'bday';
  }
  return null;
}

function checkInputAutocomplete(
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
      if (SKIPPED_AUTOCOMPLETE_TYPES.has(type)) {
        continue;
      }
    }

    const rawAutocomplete = el.getAttribute('autocomplete');
    const inferredToken = inferExpectedAutocompleteToken(el, doc);
    if (rawAutocomplete !== null) {
      if (isValidAutocompleteAttribute(rawAutocomplete)) {
        continue;
      }
    } else if (!inferredToken) {
      continue;
    }

    const suggested = inferredToken || 'on';
    const selector = buildUniqueSelector(el);
    issueCounter.value += 1;
    issues.push({
      id: `form-autocomplete-${issueCounter.value}`,
      ruleId: 'input-autocomplete-missing',
      wcagCriterion: '1.3.5 Identificar Propósito da Entrada',
      wcagLevel: 'AA',
      category: 'screen-reader',
      severity: 'warning',
      title:
        rawAutocomplete !== null
          ? `Atributo autocomplete inválido ("${rawAutocomplete}")`
          : `Campo pessoal sem atributo autocomplete (sugerido: "${suggested}")`,
      description:
        'Campos que coletam dados do usuário precisam declarar autocomplete semântico para preenchimento automático e tecnologias assistivas cognitivas.',
      recommendation: `Defina autocomplete="${suggested}" neste campo de formulário.`,
      selector,
      snippet: buildElementSnippet(el),
      box: getElementBoundingBox(el, win),
      elementRef: el,
    });
  }
  return issues;
}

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

function checkComplexTablesScope(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const table of elements) {
    if (table.tagName.toLowerCase() !== 'table') {
      continue;
    }
    if (!isElementVisible(table, win) || isHiddenFromScreenReader(table, win)) {
      continue;
    }
    const role = (table.getAttribute('role') || '').trim().toLowerCase();
    if (role === 'presentation' || role === 'none') {
      continue;
    }

    const headers = Array.from(table.querySelectorAll('th'));
    if (headers.length === 0) {
      continue;
    }

    const theadRows = table.querySelectorAll('thead > tr').length;
    const hasSpannedHeader = headers.some(
      (th) =>
        (parseInt(th.getAttribute('colspan') || '1', 10) || 1) > 1 ||
        (parseInt(th.getAttribute('rowspan') || '1', 10) || 1) > 1,
    );
    const hasTheadTh = Boolean(table.querySelector('thead th'));
    const hasTbodyTh = Boolean(table.querySelector('tbody th'));
    const isComplex = theadRows > 1 || hasSpannedHeader || (hasTheadTh && hasTbodyTh);
    if (!isComplex) {
      continue;
    }

    const allHeadersHaveScope = headers.every((th) =>
      VALID_TH_SCOPES.has((th.getAttribute('scope') || '').trim().toLowerCase()),
    );
    const headerIds = new Set(headers.map((th) => th.id.trim()).filter(Boolean));
    const hasValidHeadersAttr = Array.from(table.querySelectorAll('td[headers]')).some((td) =>
      (td.getAttribute('headers') || '')
        .trim()
        .split(/\s+/)
        .some((id) => headerIds.has(id)),
    );

    if (allHeadersHaveScope || hasValidHeadersAttr) {
      continue;
    }

    issueCounter.value += 1;
    issues.push({
      id: `table-scope-${issueCounter.value}`,
      ruleId: 'table-complex-missing-scope',
      wcagCriterion: '1.3.1 Informações e Relações',
      wcagLevel: 'A',
      category: 'screen-reader',
      severity: 'warning',
      title: 'Tabela complexa sem atributos scope ou headers/id nos cabeçalhos',
      description:
        'Tabelas com cabeçalhos em múltiplas linhas, células mescladas ou cabeçalhos mistos precisam explicitar scope="col"/"row"/"colgroup" ou headers/id.',
      recommendation:
        'Adicione scope="col", scope="row", scope="colgroup" em cada <th> ou vincule <td> via headers/id.',
      selector: buildUniqueSelector(table),
      snippet: buildElementSnippet(table),
      box: getElementBoundingBox(table, win),
      elementRef: table,
    });
  }
  return issues;
}

/**
 * Avalia propósito de entrada (1.3.5), mensagens de status (4.1.3), idioma de partes (3.1.2)
 * e associação explícita de cabeçalhos em tabelas complexas (1.3.1).
 */
export function analyzeFormsAndStatusRules(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  return [
    ...checkInputAutocomplete(doc, win, elements, issueCounter),
    ...checkStatusMessages(win, elements, issueCounter),
    ...checkInlineLangAttributes(win, elements, issueCounter),
    ...checkComplexTablesScope(win, elements, issueCounter),
  ];
}
