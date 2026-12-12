import { computeAccessibleName } from '../dom/accessible-name';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isHiddenFromScreenReader,
} from '../dom/element-inspector';
import { AuditIssue } from '../types/audit';

const TIMEOUT_WARNING_TEXT_PATTERN =
  /\b(inatividade|sess[aã]o\s+expira|expira\s+em|tempo\s+limite|salvo\s+automaticamente|rascunho\s+salvo|preservad[oa]s|inactivity|session\s+expires|timeout|autosave|saved\s+automatically)\b/i;

const MULTI_STEP_FORM_PATTERN = /\b(step|etapa|wizard|checkout|cadastro|matricula|inscricao)\b/i;

const STRUCTURAL_CONTAINER_LANDMARKS: ReadonlyArray<{
  pattern: RegExp;
  expectedTagOrRole: string;
  landmarkSelector: string;
}> = [
  {
    pattern: /\b(site-header|main-header|top-header)\b/i,
    expectedTagOrRole: '<header> ou role="banner"',
    landmarkSelector: 'header, [role="banner"]',
  },
  {
    pattern: /\b(main-nav|primary-nav|top-nav|nav-menu)\b/i,
    expectedTagOrRole: '<nav> ou role="navigation"',
    landmarkSelector: 'nav, [role="navigation"]',
  },
  {
    pattern: /\b(site-footer|main-footer|page-footer)\b/i,
    expectedTagOrRole: '<footer> ou role="contentinfo"',
    landmarkSelector: 'footer, [role="contentinfo"]',
  },
  {
    pattern: /\b(search-box|search-bar|busca-global)\b/i,
    expectedTagOrRole: '<search> ou role="search"',
    landmarkSelector: 'search, [role="search"]',
  },
  {
    pattern: /\b(main-content|page-content)\b/i,
    expectedTagOrRole: '<main> ou role="main"',
    landmarkSelector: 'main, [role="main"]',
  },
];

const SEMANTIC_INPUT_PURPOSE_PATTERNS: ReadonlyArray<{
  pattern: RegExp;
  expectedTypeOrAutocomplete: string;
}> = [
  {
    pattern: /\b(e-?mail|correio\s+eletr[oô]nico)\b/i,
    expectedTypeOrAutocomplete: 'type="email" ou autocomplete="email"',
  },
  {
    pattern: /\b(telefone|celular|whatsapp|phone)\b/i,
    expectedTypeOrAutocomplete: 'type="tel" ou autocomplete="tel"',
  },
  {
    pattern: /\b(site|website|p[aá]gina\s+web|url)\b/i,
    expectedTypeOrAutocomplete: 'type="url" ou autocomplete="url"',
  },
  {
    pattern: /\b(buscar|pesquisar|procurar|search)\b/i,
    expectedTypeOrAutocomplete: 'type="search"',
  },
];

const SECURITY_QUESTION_PATTERN =
  /\b(pergunta\s+secreta|pergunta\s+de\s+seguran[cç]a|nome\s+da\s+m[aã]e|primeiro\s+animal|cidade\s+natal|security\s+question|mother'?s\s+maiden\s+name|first\s+pet)\b/i;

const COGNITIVE_CAPTCHA_PATTERN =
  /\b(g-recaptcha|h-captcha|cf-turnstile|captcha|recaptcha|hcaptcha|quebra-?cabe[cç]a|puzzle|selecione\s+todas\s+as\s+imagens|select\s+all\s+images)\b/i;

const NO_TEST_AUTH_HINT_PATTERN =
  /\b(passkey|webauthn|chave\s+de\s+acesso|link\s+m[aá]gico|magic\s+link|entrar\s+com\s+(?:google|microsoft|gov\.br|apple|sso)|single\s+sign[- ]on)\b/i;

/**
 * Avalia WCAG 2.2.6 Tempos Limite (Nível AAA opt-in): formulários longos/multi-etapas devem
 * avisar sobre prazo de inatividade caso dados não sejam salvos automaticamente.
 */
export function checkTimeoutDataLossWarningAaa(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const el of elements) {
    if (el.tagName.toLowerCase() !== 'form' || !isElementVisible(el, win)) {
      continue;
    }
    const editableFields = el.querySelectorAll(
      'input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="reset"]), select, textarea',
    );
    const identity = `${el.id || ''} ${el.getAttribute('class') || ''}`;
    const isLongOrMultiStep =
      editableFields.length >= 5 ||
      MULTI_STEP_FORM_PATTERN.test(identity) ||
      el.hasAttribute('data-session-timeout') ||
      el.hasAttribute('data-timeout');

    if (!isLongOrMultiStep) {
      continue;
    }

    const preservesData =
      el.hasAttribute('data-autosave') ||
      el.hasAttribute('data-preserves-data') ||
      TIMEOUT_WARNING_TEXT_PATTERN.test(el.textContent || '');
    if (preservesData) {
      continue;
    }

    issueCounter.value += 1;
    issues.push({
      id: `aaa-timeout-warn-${issueCounter.value}`,
      ruleId: 'timeout-data-loss-warning-missing-aaa',
      wcagCriterion: '2.2.6 Tempos Limite',
      wcagLevel: 'AAA',
      category: 'screen-reader',
      severity: 'warning',
      title: `Formulário extenso (${editableFields.length} campos) sem aviso de tempo limite ou salvamento automático (2.2.6 AAA)`,
      description:
        'Formulários longos ou em etapas devem informar explicitamente a duração da inatividade que pode causar perda de dados, caso não haja salvamento automático.',
      recommendation:
        'Informe o tempo limite de inatividade antes do início do formulário ou implemente salvamento automático de rascunho.',
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box: getElementBoundingBox(el, win),
      elementRef: el,
    });
  }

  return issues;
}

/**
 * Avalia WCAG 1.3.6 Identificar Propósito (Nível AAA opt-in): verifica regiões estruturais
 * feitas apenas com `<div>`/`<section>` sem landmark e campos de texto genéricos sem semântica de entrada.
 */
export function checkProgrammaticPurposeAaa(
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
    const tag = el.tagName.toLowerCase();

    if ((tag === 'div' || tag === 'section') && !el.hasAttribute('role')) {
      const identity = `${el.id || ''} ${el.getAttribute('class') || ''}`;
      const match = STRUCTURAL_CONTAINER_LANDMARKS.find((item) => item.pattern.test(identity));
      if (match && !doc.querySelector(match.landmarkSelector)) {
        issueCounter.value += 1;
        issues.push({
          id: `aaa-purpose-region-${issueCounter.value}`,
          ruleId: 'purpose-not-programmatically-determinable-aaa',
          wcagCriterion: '1.3.6 Identificar Propósito',
          wcagLevel: 'AAA',
          category: 'screen-reader',
          severity: 'warning',
          title: `Container estrutural <${tag}> sem marcação semântica de região (${match.expectedTagOrRole})`,
          description:
            'Blocos estruturais feitos apenas com <div> sem landmark impedem ferramentas assistivas cognitivas de identificar automaticamente o propósito da região.',
          recommendation: `Substitua por ${match.expectedTagOrRole} para tornar o propósito determinável por programa.`,
          selector: buildUniqueSelector(el),
          snippet: buildElementSnippet(el),
          box: getElementBoundingBox(el, win),
          elementRef: el,
        });
        continue;
      }
    }

    if (tag === 'input') {
      const type = ((el as HTMLInputElement).type || 'text').toLowerCase();
      if (type !== 'text') {
        continue;
      }
      const hasAutocomplete = Boolean((el.getAttribute('autocomplete') || '').trim());
      const hasInputMode = Boolean((el.getAttribute('inputmode') || '').trim());
      if (hasAutocomplete || hasInputMode) {
        continue;
      }
      const label = computeAccessibleName(el, doc);
      const hint = `${label} ${el.getAttribute('name') || ''} ${el.id || ''} ${el.getAttribute('placeholder') || ''}`;
      const semanticMatch = SEMANTIC_INPUT_PURPOSE_PATTERNS.find((p) => p.pattern.test(hint));
      if (semanticMatch) {
        issueCounter.value += 1;
        issues.push({
          id: `aaa-purpose-input-${issueCounter.value}`,
          ruleId: 'purpose-not-programmatically-determinable-aaa',
          wcagCriterion: '1.3.6 Identificar Propósito',
          wcagLevel: 'AAA',
          category: 'screen-reader',
          severity: 'warning',
          title: `Campo genérico type="text" sem semântica de propósito (${semanticMatch.expectedTypeOrAutocomplete})`,
          description: `O campo "${label || el.id || 'input'}" coleta informação com propósito específico usando apenas type="text" sem autocomplete ou inputmode.`,
          recommendation: `Defina ${semanticMatch.expectedTypeOrAutocomplete} para habilitar ícones de apoio cognitivo e preenchimento assistido.`,
          selector: buildUniqueSelector(el),
          snippet: buildElementSnippet(el),
          box: getElementBoundingBox(el, win),
          elementRef: el,
        });
      }
    }
  }

  return issues;
}

/**
 * Avalia WCAG 3.3.9 Autenticação Acessível (Aprimorado — Nível AAA opt-in):
 * não permite testes cognitivos (incluindo reconhecimento de imagens/objetos ou perguntas secretas)
 * nem bloqueio de gerenciador de senhas sem alternativa sem teste cognitivo (passkey/SSO/magic link).
 */
export function checkAccessibleAuthEnhancedAaa(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const flaggedForms = new Set<Element>();

  for (const el of elements) {
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }
    const tag = el.tagName.toLowerCase();

    const identity = `${el.getAttribute('class') || ''} ${el.id || ''} ${el.getAttribute('src') || ''} ${el.getAttribute('title') || ''}`;
    if (COGNITIVE_CAPTCHA_PATTERN.test(identity)) {
      issueCounter.value += 1;
      issues.push({
        id: `aaa-auth-captcha-${issueCounter.value}`,
        ruleId: 'auth-cognitive-test-no-exception-aaa',
        wcagCriterion: '3.3.9 Autenticação Acessível (Aprimorado)',
        wcagLevel: 'AAA',
        category: 'screen-reader',
        severity: 'warning',
        title: 'CAPTCHA ou desafio cognitivo em autenticação viola nível AAA (3.3.9)',
        description:
          'O critério WCAG 3.3.9 (AAA) exige autenticação sem qualquer teste de função cognitiva, não permitindo sequer desafios de reconhecimento de objetos ou texto.',
        recommendation:
          'Substitua o CAPTCHA por passkey (WebAuthn), link mágico por e-mail/SMS, SSO ou validação comportamental invisível.',
        selector: buildUniqueSelector(el),
        snippet: buildElementSnippet(el),
        box: getElementBoundingBox(el, win),
        elementRef: el,
      });
      continue;
    }

    if (tag === 'input' || tag === 'label') {
      const textHint = `${computeAccessibleName(el, doc)} ${el.getAttribute('placeholder') || ''} ${el.getAttribute('name') || ''}`;
      if (SECURITY_QUESTION_PATTERN.test(textHint)) {
        issueCounter.value += 1;
        issues.push({
          id: `aaa-auth-secq-${issueCounter.value}`,
          ruleId: 'auth-cognitive-test-no-exception-aaa',
          wcagCriterion: '3.3.9 Autenticação Acessível (Aprimorado)',
          wcagLevel: 'AAA',
          category: 'screen-reader',
          severity: 'warning',
          title:
            'Pergunta secreta de memorização exige teste cognitivo na autenticação (3.3.9 AAA)',
          description:
            'Perguntas secretas dependem de recordação exata de memória e criam barreiras para pessoas com deficiência cognitiva.',
          recommendation:
            'Ofereça autenticação baseada em passkey (WebAuthn), código único (2FA com cópia/cola) ou link mágico sem memorização.',
          selector: buildUniqueSelector(el),
          snippet: buildElementSnippet(el),
          box: getElementBoundingBox(el, win),
          elementRef: el,
        });
        continue;
      }
    }

    if (tag === 'form') {
      const passwordInput = el.querySelector('input[type="password"]');
      if (!passwordInput || flaggedForms.has(el)) {
        continue;
      }
      const formText = el.textContent || '';
      const hasPasswordlessAlt =
        NO_TEST_AUTH_HINT_PATTERN.test(formText) ||
        Boolean(el.querySelector('[autocomplete~="webauthn"]'));
      const ac = (passwordInput.getAttribute('autocomplete') || '').trim().toLowerCase();
      const blocksPaste = /(return\s+false|preventDefault)/i.test(
        passwordInput.getAttribute('onpaste') || '',
      );
      if (!hasPasswordlessAlt && (blocksPaste || ac === 'off' || !ac)) {
        flaggedForms.add(el);
        issueCounter.value += 1;
        issues.push({
          id: `aaa-auth-form-${issueCounter.value}`,
          ruleId: 'auth-cognitive-test-no-exception-aaa',
          wcagCriterion: '3.3.9 Autenticação Acessível (Aprimorado)',
          wcagLevel: 'AAA',
          category: 'screen-reader',
          severity: 'warning',
          title:
            'Formulário de login sem alternativa sem senha (passkey/link mágico) nem suporte pleno a gerenciador (3.3.9 AAA)',
          description:
            'Sem suporte explícito a gerenciador de senhas (autocomplete semântico + colagem livre) nem opção sem teste cognitivo (passkey/SSO/magic link), usuários enfrentam barreira de memória.',
          recommendation:
            'Habilite autocomplete="current-password" com colagem livre ou ofereça login por passkey (WebAuthn) / link mágico.',
          selector: buildUniqueSelector(el),
          snippet: buildElementSnippet(el),
          box: getElementBoundingBox(el, win),
          elementRef: el,
        });
      }
    }
  }

  return issues;
}
