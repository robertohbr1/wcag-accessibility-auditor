import { computeAccessibleName } from '../dom/accessible-name';
import { findElementByIdInRoot, isInertElement } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isHiddenFromScreenReader,
  isInactiveUiComponent,
} from '../dom/element-inspector';
import { AuditIssue, AuditRunOptions } from '../types/audit';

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

const HOVER_REVEAL_TARGET_PATTERN =
  /(tooltip|popover|dropdown|submenu|sub-menu|hover-card|menu-list|dropdown-menu)/i;
const SWIPE_CLASS_PATTERN = /\b(swipeable|pinch-zoom|touch-slider|gesture-area|drag-canvas)\b/i;
const CONTEXT_CHANGE_FOCUS_PATTERN =
  /(location\.|window\.location|document\.location|\.submit\s*\(|window\.open\s*\()/i;
const CONTEXT_CHANGE_INPUT_PATTERN =
  /(this\.form\.submit\s*\(|form\.submit\s*\(|location\.|window\.location|window\.open\s*\()/i;

const GENERIC_ERROR_TEXT_PATTERN =
  /^(?:erro|error|inv[aá]lid[oa]|campo inv[aá]lido|dado inv[aá]lido|valor inv[aá]lido|obrigat[oó]ri[oa]|campo obrigat[oó]rio|preenchimento inv[aá]lido|falha)[.!]?$/i;
const ERROR_SUGGESTION_HINT_PATTERN =
  /(informe|digite|use|formato|exemplo|ex\.|m[ií]nimo|m[aá]ximo|entre|deve|precisa|conter|caracteres|d[ií]gitos|@|\d)/i;

const DESTRUCTIVE_ACTION_PATTERN =
  /\b(excluir\s+conta|apagar\s+conta|deletar\s+conta|encerrar\s+conta|remover\s+cadastro|finalizar\s+compra|confirmar\s+pagamento|efetuar\s+pagamento|concluir\s+transfer[êe]ncia|enviar\s+declara[çc][ãa]o|assinar\s+contrato|delete\s+account|close\s+account|complete\s+purchase|confirm\s+payment|submit\s+payment)\b/i;
const CONFIRMATION_STEP_HINT_PATTERN =
  /\b(confirmo|confirma[çc][ãa]o|revisar|revis[ãa]o|irrevog[aá]vel|irrevers[ií]vel|confirm|review)\b/i;

function makeIssueBase(
  id: string,
  ruleId: string,
  wcagCriterion: string,
  wcagLevel: 'A' | 'AA',
  category: 'keyboard' | 'contrast' | 'screen-reader',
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
    category,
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
          makeIssueBase(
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
          makeIssueBase(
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
      makeIssueBase(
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
      makeIssueBase(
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
    makeIssueBase(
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

function collectHoverOnlySelectors(doc: Document): string[] {
  const allStyleRules: CSSStyleRule[] = [];
  for (const sheet of Array.from(doc.styleSheets)) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }
    for (const rule of Array.from(rules)) {
      if ('selectorText' in rule && 'style' in rule) {
        allStyleRules.push(rule as CSSStyleRule);
      }
    }
  }

  const focusCoveredBases = new Set<string>();
  const hoverRevealCandidates: Array<{ baseSelector: string; fullSelector: string }> = [];

  for (const rule of allStyleRules) {
    const selText = rule.selectorText || '';
    for (const part of selText.split(',')) {
      const trimmed = part.trim();
      if (!trimmed) {
        continue;
      }
      if (/:focus(?:-within|-visible)?\b|\[aria-expanded="true"\]/i.test(trimmed)) {
        const base = trimmed
          .replace(/:focus(?:-within|-visible)?/gi, '')
          .replace(/\[aria-expanded="true"\]/gi, '')
          .trim();
        if (base) {
          focusCoveredBases.add(base);
        }
      }
      if (/:hover\b/i.test(trimmed) && HOVER_REVEAL_TARGET_PATTERN.test(trimmed)) {
        const display = (rule.style.display || '').trim().toLowerCase();
        const visibility = (rule.style.visibility || '').trim().toLowerCase();
        const opacity = (rule.style.opacity || '').trim();
        const revealsContent =
          (display && display !== 'none') || visibility === 'visible' || opacity === '1';
        if (revealsContent) {
          const base = trimmed.replace(/:hover/gi, '').trim();
          hoverRevealCandidates.push({ baseSelector: base, fullSelector: trimmed });
        }
      }
    }
  }

  return hoverRevealCandidates
    .filter((item) => !focusCoveredBases.has(item.baseSelector))
    .map((item) => item.fullSelector);
}

function checkHoverAndFocusContent(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const flaggedElements = new Set<Element>();
  const hoverOnlySelectors = collectHoverOnlySelectors(doc);

  for (const el of elements) {
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }

    if (el.hasAttribute('data-tooltip') || el.hasAttribute('data-tip')) {
      const hasAriaTip =
        el.hasAttribute('aria-describedby') ||
        Boolean(el.querySelector('[role="tooltip"]')) ||
        Boolean(el.nextElementSibling?.getAttribute('role') === 'tooltip');
      if (!hasAriaTip) {
        flaggedElements.add(el);
        issueCounter.value += 1;
        issues.push(
          makeIssueBase(
            `wcag21-hover-tip-${issueCounter.value}`,
            'hover-focus-content-not-dismissible',
            '1.4.13 Conteúdo em Hover ou Foco',
            'AA',
            'keyboard',
            'warning',
            'Tooltip em atributo data-tooltip sem associação role="tooltip" / aria-describedby',
            'Tooltips apenas por CSS/data-tooltip frequentemente não aparecem no foco do teclado nem podem ser fechados com Esc.',
            'Associe um elemento <span role="tooltip"> via aria-describedby e permita fechá-lo com a tecla Esc.',
            el,
            win,
          ),
        );
      }
    }

    if (flaggedElements.has(el) || hoverOnlySelectors.length === 0) {
      continue;
    }
    const matchingHoverSelector = hoverOnlySelectors.find((rawSel) => {
      const hostSel = rawSel
        .split(/\s+/)[0]
        ?.replace(/:hover.*$/i, '')
        .trim();
      if (!hostSel) {
        return false;
      }
      try {
        return el.matches(hostSel);
      } catch {
        return false;
      }
    });

    if (matchingHoverSelector) {
      flaggedElements.add(el);
      issueCounter.value += 1;
      issues.push(
        makeIssueBase(
          `wcag21-hover-css-${issueCounter.value}`,
          'hover-focus-content-not-dismissible',
          '1.4.13 Conteúdo em Hover ou Foco',
          'AA',
          'keyboard',
          'warning',
          'Conteúdo revelado apenas via :hover sem regra equivalente para foco',
          `A regra CSS "${matchingHoverSelector}" exibe conteúdo adicional no mouse (:hover) sem suporte equivalente em :focus/:focus-within.`,
          'Adicione :focus-within/:focus junto ao :hover, mantenha o conteúdo apontável e permita dispensar com Esc.',
          el,
          win,
        ),
      );
    }
  }

  return issues;
}

function checkPointerGesturesAndCancellation(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const el of elements) {
    if (!isElementVisible(el, win) || isInertElement(el)) {
      continue;
    }

    const usesDownEvent =
      el.hasAttribute('onmousedown') ||
      el.hasAttribute('onpointerdown') ||
      el.hasAttribute('ontouchstart');
    const usesUpOrClick =
      el.hasAttribute('onclick') ||
      el.hasAttribute('onmouseup') ||
      el.hasAttribute('onpointerup') ||
      el.hasAttribute('ontouchend');

    if (usesDownEvent && !usesUpOrClick) {
      issueCounter.value += 1;
      issues.push(
        makeIssueBase(
          `wcag21-pointer-down-${issueCounter.value}`,
          'pointer-down-event-cancellation',
          '2.5.2 Cancelamento de Ponteiro',
          'A',
          'keyboard',
          'warning',
          'Ação disparada no evento down (mousedown/touchstart) sem click/up',
          'Disparar ações ao pressionar o botão impede que o usuário cancele o clique arrastando o ponteiro para fora antes de soltar.',
          'Substitua onmousedown/ontouchstart por onclick (ou execute no evento up).',
          el,
          win,
        ),
      );
    }

    const hasGestureAttr =
      el.hasAttribute('ontouchmove') ||
      el.hasAttribute('ongesturestart') ||
      el.hasAttribute('data-swipe') ||
      SWIPE_CLASS_PATTERN.test(el.getAttribute('class') || '');

    if (hasGestureAttr) {
      const wrapper = el.closest('.carousel, .slider, .gallery, [data-gesture-wrapper]') || el;
      const hasButtonAlt = Boolean(wrapper.querySelector('button, [role="button"]'));
      if (!hasButtonAlt) {
        issueCounter.value += 1;
        issues.push(
          makeIssueBase(
            `wcag21-gesture-${issueCounter.value}`,
            'pointer-gesture-without-alternative',
            '2.5.1 Gestos de Ponteiro',
            'A',
            'keyboard',
            'warning',
            'Área com gesto de deslize/pinça sem botões de ponteiro único',
            'Funcionalidades baseadas em gestos multiponto ou baseados em caminho precisam de alternativa por clique simples.',
            'Adicione botões visíveis (ex.: Anterior/Próximo ou Zoom + / -) operáveis com um único toque ou clique.',
            el,
            win,
          ),
        );
      }
    }
  }

  return issues;
}

function checkUnexpectedContextChanges(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const el of elements) {
    if (!isElementVisible(el, win) || isInertElement(el)) {
      continue;
    }
    const onfocus = el.getAttribute('onfocus') || '';
    if (onfocus && CONTEXT_CHANGE_FOCUS_PATTERN.test(onfocus)) {
      issueCounter.value += 1;
      issues.push(
        makeIssueBase(
          `wcag21-onfocus-${issueCounter.value}`,
          'unexpected-context-change-on-focus-or-input',
          '3.2.1 Em Foco',
          'A',
          'keyboard',
          'error',
          'Evento onfocus provoca mudança automática de contexto',
          'Navegar, abrir janelas ou enviar formulário automaticamente ao receber foco desorienta usuários de teclado e leitores de tela.',
          'Mova a navegação ou submissão para um clique explícito do usuário.',
          el,
          win,
        ),
      );
      continue;
    }

    const tag = el.tagName.toLowerCase();
    if (tag === 'select' || tag === 'input' || tag === 'textarea') {
      const onchange = `${el.getAttribute('onchange') || ''} ${el.getAttribute('oninput') || ''}`;
      if (onchange.trim() && CONTEXT_CHANGE_INPUT_PATTERN.test(onchange)) {
        issueCounter.value += 1;
        issues.push(
          makeIssueBase(
            `wcag21-oninput-${issueCounter.value}`,
            'unexpected-context-change-on-focus-or-input',
            '3.2.2 Em Entrada',
            'A',
            'keyboard',
            'error',
            `Campo <${tag}> dispara submissão ou redirecionamento automático ao alterar valor`,
            'Alterar uma opção com as setas do teclado em um <select> com onchange="this.form.submit()" dispara a ação antes que o usuário termine a escolha.',
            'Remova o submit/redirecionamento automático e forneça um botão explícito (ex.: "Aplicar" ou "Ir").',
            el,
            win,
          ),
        );
      }
    }
  }

  return issues;
}

function checkOrientationLock(
  doc: Document,
  win: Window,
  issueCounter: { value: number },
  options?: AuditRunOptions,
): AuditIssue[] {
  if (options?.scopeRoot) {
    return [];
  }

  const rootTargetPattern = /^(?:html|body|main|#app|#root|\.app|\.container|\.wrapper|\*)$/i;
  for (const sheet of Array.from(doc.styleSheets)) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }
    for (const rule of Array.from(rules)) {
      if (!('media' in rule) || !('cssRules' in rule)) {
        continue;
      }
      const mediaRule = rule as CSSMediaRule;
      if (!/orientation\s*:\s*(portrait|landscape)/i.test(mediaRule.media.mediaText || '')) {
        continue;
      }
      for (const inner of Array.from(mediaRule.cssRules)) {
        if (!('selectorText' in inner) || !('style' in inner)) {
          continue;
        }
        const styleRule = inner as CSSStyleRule;
        const sel = (styleRule.selectorText || '').trim();
        const display = (styleRule.style.display || '').trim().toLowerCase();
        const visibility = (styleRule.style.visibility || '').trim().toLowerCase();
        const transform = (styleRule.style.transform || '').trim().toLowerCase();

        const hidesPage =
          rootTargetPattern.test(sel) && (display === 'none' || visibility === 'hidden');
        const rotatesPage =
          rootTargetPattern.test(sel) && /rotate\(\s*(?:90|-90|270)deg\s*\)/i.test(transform);

        if (hidesPage || rotatesPage) {
          const anchor = doc.body || doc.documentElement;
          issueCounter.value += 1;
          return [
            makeIssueBase(
              `wcag21-orient-${issueCounter.value}`,
              'orientation-lock-detected',
              '1.3.4 Orientação',
              'AA',
              'contrast',
              'error',
              'CSS bloqueia ou força a orientação da tela (portrait/landscape)',
              `A media query "${mediaRule.media.mediaText}" oculta ou rotaciona o conteúdo principal (${sel}) em uma das orientações.`,
              'Remova o bloqueio de orientação e adapte o layout para funcionar tanto em retrato quanto em paisagem.',
              anchor,
              win,
            ),
          ];
        }
      }
    }
  }

  return [];
}

function checkErrorSuggestionsAndPrevention(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const el of elements) {
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }

    if ((el.getAttribute('aria-invalid') || '').trim().toLowerCase() === 'true') {
      const rawIds = `${el.getAttribute('aria-errormessage') || ''} ${el.getAttribute('aria-describedby') || ''}`;
      const errorTexts = rawIds
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .map((id) =>
          (findElementByIdInRoot(el, id, doc)?.textContent || '').replace(/\s+/g, ' ').trim(),
        )
        .filter(Boolean);

      if (errorTexts.length > 0) {
        const combinedError = errorTexts.join(' ');
        const lacksSuggestion =
          GENERIC_ERROR_TEXT_PATTERN.test(combinedError) ||
          (combinedError.length <= 24 && !ERROR_SUGGESTION_HINT_PATTERN.test(combinedError));

        if (lacksSuggestion) {
          issueCounter.value += 1;
          issues.push(
            makeIssueBase(
              `wcag21-err-suggest-${issueCounter.value}`,
              'form-error-suggestion-missing',
              '3.3.3 Sugestão de Erro',
              'AA',
              'screen-reader',
              'warning',
              'Mensagem de erro genérica sem orientar como corrigir o campo',
              `A mensagem vinculada ("${combinedError}") informa que há erro, mas não sugere o formato esperado ou correção.`,
              'Explique claramente o motivo e dê um exemplo do formato aceito (ex.: "Informe 11 dígitos numéricos para o CPF").',
              el,
              win,
            ),
          );
        }
      }
    }

    const tag = el.tagName.toLowerCase();
    if (
      tag === 'button' ||
      (tag === 'input' &&
        ['submit', 'button'].includes(((el as HTMLInputElement).type || '').toLowerCase()))
    ) {
      const actionLabel = computeAccessibleName(el, el.ownerDocument || doc);
      if (DESTRUCTIVE_ACTION_PATTERN.test(actionLabel)) {
        const form = el.closest('form');
        const hasDialogTrigger =
          el.getAttribute('aria-haspopup') === 'dialog' || el.hasAttribute('data-confirm');
        const hasConfirmJs = /\bconfirm\s*\(/i.test(el.getAttribute('onclick') || '');
        const hasFormConfirmation = Boolean(
          form &&
          (form.querySelector('input[type="checkbox"]') ||
            CONFIRMATION_STEP_HINT_PATTERN.test(form.textContent || '')),
        );

        if (!hasDialogTrigger && !hasConfirmJs && !hasFormConfirmation) {
          issueCounter.value += 1;
          issues.push(
            makeIssueBase(
              `wcag21-prevent-${issueCounter.value}`,
              'destructive-action-missing-confirmation',
              '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
              'AA',
              'screen-reader',
              'warning',
              `Ação crítica ("${actionLabel}") sem etapa aparente de confirmação ou revisão`,
              'Ações financeiras, legais ou de exclusão definitiva devem ser reversíveis, verificadas ou confirmadas antes da efetivação.',
              'Inclua checkbox explícito de confirmação, tela de revisão ou diálogo acessível antes de concluir.',
              el,
              win,
            ),
          );
        }
      }
    }
  }

  return issues;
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
    ...checkHoverAndFocusContent(doc, win, elements, issueCounter),
    ...checkPointerGesturesAndCancellation(win, elements, issueCounter),
    ...checkUnexpectedContextChanges(win, elements, issueCounter),
    ...checkOrientationLock(doc, win, issueCounter, options),
    ...checkErrorSuggestionsAndPrevention(doc, win, elements, issueCounter),
  ];
}
