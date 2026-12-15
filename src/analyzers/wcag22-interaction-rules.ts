import { computeAccessibleName } from '../dom/accessible-name';
import { isInertElement } from '../dom/dom-traverser';
import {
  isElementVisible,
  isHiddenFromScreenReader,
  isInactiveUiComponent,
} from '../dom/element-inspector';
import { AuditIssue, AuditRunOptions } from '../types/audit';
import {
  analyzePointerAndContextInteractionRules,
  makeInteractionIssueBase,
} from './interaction-pointer-motion-rules';

const BLOCKED_PASTE_PATTERN = /(return\s+false|preventDefault\s*\(|stopImmediatePropagation)/i;
const CAPTCHA_ELEMENT_PATTERN =
  /\b(g-recaptcha|h-captcha|cf-turnstile|captcha|recaptcha|hcaptcha)\b/i;
const CAPTCHA_ALT_HINT_PATTERN =
  /\b(alternativa|áudio|audio|acess[íi]vel|telefone|e-mail|email|c[oó]digo)\b/i;

const DUPLICATE_EXEMPT_PATTERN =
  /\b(confirm|confirme|confirma[çc][ãa]o|repetir|repeat|verify|secund[aá]ri[oa]|alternativ[oa]|outro|c[oô]njuge|dependente|destinat[aá]rio|cobran[cç]a|entrega|shipping|billing|emergency|emerg[êe]ncia)\b/i;

const DRAG_ALT_CONTROL_PATTERN =
  /\b(mover|subir|descer|acima|abaixo|ordenar|reordenar|move|up|down|reorder|anterior|pr[oó]ximo)\b|[↑↓▲▼]/i;

const HELP_LINK_TEXT_PATTERN =
  /\b(ajuda|suporte|contato|fale\s+conosco|atendimento|ouvidoria|faq|d[uú]vidas|central\s+de\s+ajuda|help|support|contact)\b/i;
const HELP_HREF_PATTERN = /(mailto:|tel:|ajuda|suporte|contato|faq|help|support|contact)/i;

function isLoginContextControl(element: Element): boolean {
  const form = element.closest('form');
  if (form && form.querySelector('input[type="password"]')) {
    return true;
  }
  const identity = `${element.getAttribute('name') || ''} ${element.id || ''} ${element.getAttribute('placeholder') || ''}`;
  return /\b(senha|password|passcode|pin|login|usuario|usu[aá]rio|username)\b/i.test(identity);
}

function checkAccessibleAuthentication(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const el of elements) {
    if (
      !isElementVisible(el, win) ||
      isHiddenFromScreenReader(el, win) ||
      isInactiveUiComponent(el)
    ) {
      continue;
    }
    const tag = el.tagName.toLowerCase();

    if (tag === 'input') {
      const input = el as HTMLInputElement;
      const type = (input.type || 'text').toLowerCase();
      const onpaste = el.getAttribute('onpaste') || '';
      const autocomplete = (el.getAttribute('autocomplete') || '').trim().toLowerCase();
      const blocksPaste = BLOCKED_PASTE_PATTERN.test(onpaste);
      const isPassword = type === 'password';
      const disablesAutocompleteInLogin =
        autocomplete === 'off' && (isPassword || isLoginContextControl(el));

      if (blocksPaste || disablesAutocompleteInLogin) {
        issueCounter.value += 1;
        const reason = blocksPaste
          ? 'O campo bloqueia colagem (onpaste), impedindo o uso de gerenciadores de senhas.'
          : 'O campo de autenticação define autocomplete="off", dificultando preenchimento automático seguro.';
        issues.push(
          makeInteractionIssueBase(
            `wcag22-auth-${issueCounter.value}`,
            'auth-paste-blocked-or-no-autocomplete',
            '3.3.8 Autenticação Acessível (Mínimo)',
            'AA',
            'screen-reader',
            'error',
            blocksPaste
              ? 'Campo de autenticação bloqueia colar senha/código'
              : 'Campo de autenticação desativa preenchimento automático (autocomplete="off")',
            reason,
            'Permita colar conteúdo no campo e utilize autocomplete="current-password" ou "username" em vez de "off".',
            el,
            win,
          ),
        );
      }
      continue;
    }

    const identity = `${el.getAttribute('class') || ''} ${el.id || ''} ${el.getAttribute('src') || ''} ${el.getAttribute('title') || ''}`;
    if (CAPTCHA_ELEMENT_PATTERN.test(identity)) {
      const parentText = (el.parentElement?.textContent || '').trim();
      const combinedHint = `${el.getAttribute('aria-label') || ''} ${el.getAttribute('title') || ''} ${parentText}`;
      if (!CAPTCHA_ALT_HINT_PATTERN.test(combinedHint)) {
        issueCounter.value += 1;
        issues.push(
          makeInteractionIssueBase(
            `wcag22-captcha-${issueCounter.value}`,
            'auth-paste-blocked-or-no-autocomplete',
            '3.3.8 Autenticação Acessível (Mínimo)',
            'AA',
            'screen-reader',
            'error',
            'CAPTCHA visual sem indicação de alternativa acessível',
            'Desafios cognitivos ou visuais (reCAPTCHA/hCaptcha) exigem alternativa acessível ou autenticação sem teste cognitivo (ex.: link mágico, passkey, 2FA).',
            'Substitua por verificação invisível/sem teste cognitivo ou disponibilize alternativa acessível claramente anunciada.',
            el,
            win,
          ),
        );
      }
    }
  }

  void doc;
  return issues;
}

function inferSemanticEntryKey(element: Element, doc: Document): string | null {
  const tag = element.tagName.toLowerCase();
  const type = tag === 'input' ? ((element as HTMLInputElement).type || 'text').toLowerCase() : '';
  if (type === 'password' || type === 'hidden' || type === 'radio' || type === 'checkbox') {
    return null;
  }

  const label = computeAccessibleName(element, element.ownerDocument || doc).toLowerCase();
  const nameAttr = (element.getAttribute('name') || '').toLowerCase();
  const idAttr = (element.getAttribute('id') || '').toLowerCase();
  const placeholder = (element.getAttribute('placeholder') || '').toLowerCase();
  const combined = `${label} ${nameAttr} ${idAttr} ${placeholder}`;

  if (DUPLICATE_EXEMPT_PATTERN.test(combined)) {
    return null;
  }

  const autocomplete = (element.getAttribute('autocomplete') || '').trim().toLowerCase();
  if (autocomplete && autocomplete !== 'on' && autocomplete !== 'off') {
    return `ac:${autocomplete}`;
  }

  if (type === 'email' || /\b(e-?mail|correio)\b/i.test(combined)) {
    return 'field:email';
  }
  if (/\bcpf\b/i.test(combined)) {
    return 'field:cpf';
  }
  if (/\bcnpj\b/i.test(combined)) {
    return 'field:cnpj';
  }
  if (type === 'tel' || /\b(telefone|celular|whatsapp|phone)\b/i.test(combined)) {
    return 'field:tel';
  }
  if (/\b(cep|c[oó]digo\s+postal|postal-?code)\b/i.test(combined)) {
    return 'field:cep';
  }
  if (/\b(nome\s+completo|full\s*name)\b/i.test(combined)) {
    return 'field:full-name';
  }
  return null;
}

function checkRedundantEntryFields(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const seenByForm = new Map<Element | string, Map<string, Element>>();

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

    const key = inferSemanticEntryKey(el, doc);
    if (!key) {
      continue;
    }

    const formKey: Element | string = el.closest('form') || '__no_form__';
    let formMap = seenByForm.get(formKey);
    if (!formMap) {
      formMap = new Map<string, Element>();
      seenByForm.set(formKey, formMap);
    }

    if (!formMap.has(key)) {
      formMap.set(key, el);
      continue;
    }

    issueCounter.value += 1;
    issues.push(
      makeInteractionIssueBase(
        `wcag22-redundant-${issueCounter.value}`,
        'redundant-entry-duplicate-field',
        '3.3.7 Entrada Redundante',
        'A',
        'screen-reader',
        'warning',
        'Campo solicita informação repetida no mesmo formulário',
        'Foram detectados dois campos distintos para o mesmo dado pessoal no mesmo formulário, aumentando o esforço cognitivo e motor.',
        'Reutilize automaticamente o valor já preenchido pelo usuário ou ofereça opção para copiar os dados anteriores.',
        el,
        win,
      ),
    );
  }

  return issues;
}

function hasSinglePointerDragAlternative(element: Element, doc: Document): boolean {
  const container =
    element.closest('li, tr, [role="listitem"], [data-drag-item], .card, .item') || element;
  const controls = Array.from(
    container.querySelectorAll('button, a[href], select, [role="button"]'),
  );
  for (const ctrl of controls) {
    const label = `${computeAccessibleName(ctrl, doc)} ${ctrl.textContent || ''} ${ctrl.getAttribute('title') || ''}`;
    if (DRAG_ALT_CONTROL_PATTERN.test(label)) {
      return true;
    }
  }
  return false;
}

function checkDraggingMovements(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const el of elements) {
    if (!isElementVisible(el, win) || isInertElement(el)) {
      continue;
    }
    const isDraggable =
      el.getAttribute('draggable') === 'true' ||
      el.hasAttribute('ondragstart') ||
      /\b(drag-handle|sortable-handle|grab-handle)\b/i.test(el.getAttribute('class') || '');

    if (!isDraggable) {
      continue;
    }
    if (hasSinglePointerDragAlternative(el, el.ownerDocument || doc)) {
      continue;
    }

    issueCounter.value += 1;
    issues.push(
      makeInteractionIssueBase(
        `wcag22-drag-${issueCounter.value}`,
        'dragging-without-alternative',
        '2.5.7 Movimentos de Arrastar',
        'AA',
        'keyboard',
        'warning',
        'Elemento arrastável sem alternativa por clique único ou teclado',
        'Componentes que dependem de arrastar e soltar precisam de alternativa operável por clique simples (sem arraste).',
        'Adicione botões ou menu de ações simples (ex.: "Mover acima", "Mover abaixo" ou seleção de ordem).',
        el,
        win,
      ),
    );
  }

  return issues;
}

function checkConsistentHelp(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
  options?: AuditRunOptions,
): AuditIssue[] {
  if (options?.scopeRoot || elements.length < 25) {
    return [];
  }

  const hasHeaderOrNav = elements.some((el) => {
    const tag = el.tagName.toLowerCase();
    const role = (el.getAttribute('role') || '').toLowerCase();
    return (
      isElementVisible(el, win) &&
      (tag === 'header' || tag === 'nav' || role === 'banner' || role === 'navigation')
    );
  });
  const footer = elements.find((el) => {
    const tag = el.tagName.toLowerCase();
    const role = (el.getAttribute('role') || '').toLowerCase();
    return isElementVisible(el, win) && (tag === 'footer' || role === 'contentinfo');
  });

  if (!hasHeaderOrNav || !footer) {
    return [];
  }

  const hasHelpChannel = elements.some((el) => {
    const tag = el.tagName.toLowerCase();
    if (tag !== 'a' && tag !== 'button') {
      return false;
    }
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      return false;
    }
    const name = computeAccessibleName(el, el.ownerDocument || doc);
    const href = el.getAttribute('href') || '';
    return HELP_LINK_TEXT_PATTERN.test(name) || HELP_HREF_PATTERN.test(href);
  });

  if (hasHelpChannel) {
    return [];
  }

  issueCounter.value += 1;
  return [
    makeInteractionIssueBase(
      `wcag22-help-${issueCounter.value}`,
      'consistent-help-missing-contact',
      '3.2.6 Ajuda Consistente',
      'A',
      'screen-reader',
      'warning',
      'Página estruturada sem canal visível de Ajuda, Contato ou Suporte',
      'Não foi encontrado link ou botão de ajuda/suporte/contato na página completa para auxiliar o usuário.',
      'Disponibilize um link consistente de Ajuda, FAQ ou Contato na mesma região das páginas do sistema.',
      footer,
      win,
    ),
  ];
}

/**
 * Avalia critérios WCAG 2.1/2.2 de interação e formulários: autenticação acessível (3.3.8),
 * entrada redundante (3.3.7), arraste (2.5.7), ajuda consistente (3.2.6), hover/foco (1.4.13),
 * gestos e cancelamento de ponteiro (2.5.1 / 2.5.2), mudança de contexto (3.2.1 / 3.2.2),
 * orientação (1.3.4) e sugestão/prevenção de erros (3.3.3 / 3.3.4).
 */
export function analyzeWcag22AndInteractionRules(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
  options?: AuditRunOptions,
): AuditIssue[] {
  return [
    ...checkAccessibleAuthentication(doc, win, elements, issueCounter),
    ...checkRedundantEntryFields(doc, win, elements, issueCounter),
    ...checkDraggingMovements(doc, win, elements, issueCounter),
    ...checkConsistentHelp(doc, win, elements, issueCounter, options),
    ...analyzePointerAndContextInteractionRules(doc, win, elements, issueCounter, options),
  ];
}
