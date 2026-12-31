import { getOwnerWindow } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isInsideAuditorHost,
} from '../dom/element-inspector';
import { AuditIssue, IssueSeverity } from '../types/audit';
import {
  findKnownSecretMatch,
  maskSensitiveValue,
  redactSensitiveSnippet,
} from '../utils/secret-masking';
import { analyzeV12SecurityFrontendRules } from './security-frontend-v12-rules';
import { analyzeV13SecurityFrontendRules } from './security-frontend-v13-rules';
import { analyzeV14SecurityFrontendRules } from './security-frontend-v14-rules';
import { analyzeV15SecurityFrontendRules } from './security-frontend-v15-rules';
import { analyzeV16SecurityFrontendRules } from './security-frontend-v16-rules';
import { analyzeV17SecurityFrontendRules } from './security-frontend-v17-rules';

const SENSITIVE_FIELD_RE = /\b(password|senha|pwd|cpf|cnpj|cartao|card|cvv|email|token|secret)\b/i;
const SENSITIVE_QUERY_PARAM_RE =
  /[?&](token|access_token|id_token|api[_-]?key|apikey|secret|password|senha|pwd|auth|jwt|session[_-]?id)=([^&#\s]+)/i;
const CSRF_INPUT_NAME_RE = /(csrf|xsrf|_token|__requestverificationtoken|authenticity_token)/i;
const SENSITIVE_STORAGE_KEY_RE =
  /(token|jwt|auth|session|bearer|secret|password|senha|api[_-]?key|cpf|credit|card)/i;
const INLINE_EVENT_ATTRS = [
  'onclick',
  'ondblclick',
  'onmousedown',
  'onmouseup',
  'onmouseover',
  'onerror',
  'onload',
  'onsubmit',
  'onfocus',
  'onblur',
  'onchange',
  'oninput',
  'onkeydown',
  'onkeyup',
  'onkeypress',
  'onwheel',
  'onpaste',
  'oncopy',
  'oncontextmenu',
];

function makeSecurityIssue(
  id: string,
  ruleId: string,
  wcagCriterion: string,
  wcagLevel: 'A' | 'AA',
  severity: IssueSeverity,
  title: string,
  description: string,
  recommendation: string,
  element: Element,
  win: Window,
  snippetOverride?: string,
): AuditIssue {
  const rawSnippet = snippetOverride ?? buildElementSnippet(element);
  return {
    id,
    ruleId,
    wcagCriterion,
    wcagLevel,
    category: 'security',
    severity,
    title,
    description,
    recommendation,
    selector: buildUniqueSelector(element),
    snippet: redactSensitiveSnippet(rawSnippet),
    box: getElementBoundingBox(element, win),
    elementRef: element,
  };
}

function getPageUrlInfo(
  doc: Document,
  win: Window,
): { href: string; origin: string; isHttps: boolean } {
  const href = win.location?.href || doc.location?.href || doc.URL || '';
  try {
    const parsed = new URL(href);
    return {
      href,
      origin: parsed.origin,
      isHttps: parsed.protocol === 'https:',
    };
  } catch {
    return {
      href,
      origin: '',
      isHttps: /^https:\/\//i.test(href),
    };
  }
}

function isCrossOriginHttpUrl(rawUrl: string, pageOrigin: string): boolean {
  const trimmed = rawUrl.trim();
  if (!/^https?:\/\//i.test(trimmed)) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    return !pageOrigin || parsed.origin !== pageOrigin;
  } catch {
    return false;
  }
}

function checkFormSecurityRules(
  doc: Document,
  win: Window,
  pageInfo: { href: string; origin: string; isHttps: boolean },
  counter: { value: number },
  issues: AuditIssue[],
): void {
  for (const form of Array.from(doc.querySelectorAll('form'))) {
    if (isInsideAuditorHost(form)) {
      continue;
    }
    const action = (form.getAttribute('action') || '').trim();
    const method = (form.getAttribute('method') || 'get').trim().toLowerCase();
    const hasPasswordField = Boolean(form.querySelector('input[type="password"]'));
    const hasSensitiveField = Array.from(form.querySelectorAll('input, textarea')).some((field) => {
      const type = (field.getAttribute('type') || '').toLowerCase();
      if (type === 'password' || type === 'email') {
        return true;
      }
      const sig = `${field.getAttribute('name') || ''} ${field.getAttribute('id') || ''} ${field.getAttribute('autocomplete') || ''}`;
      return SENSITIVE_FIELD_RE.test(sig);
    });

    if (/^http:\/\//i.test(action) && (pageInfo.isHttps || hasSensitiveField)) {
      counter.value += 1;
      issues.push(
        makeSecurityIssue(
          `sec-form-http-${counter.value}`,
          'security-insecure-form-action',
          '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
          'AA',
          'error',
          'Formulário envia dados via HTTP inseguro',
          `O atributo action="${redactSensitiveSnippet(action)}" transmite dados sem criptografia TLS.`,
          'Altere o action para HTTPS e garanta redirecionamento TLS em todas as rotas de envio.',
          form,
          win,
        ),
      );
    }

    if (hasPasswordField && method !== 'post' && !form.hasAttribute('onsubmit')) {
      counter.value += 1;
      issues.push(
        makeSecurityIssue(
          `sec-pwd-get-${counter.value}`,
          'security-password-in-get-form',
          '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
          'AA',
          'error',
          'Formulário com campo de senha usa método GET',
          'Sem method="post", o navegador pode anexar a senha na URL, histórico e logs de servidor.',
          'Adicione method="post" ao <form> que contém campo de senha.',
          form,
          win,
        ),
      );
    }

    if (method === 'post' && action && !action.startsWith('#')) {
      const hasCsrfField = Array.from(form.querySelectorAll('input[type="hidden"]')).some((inp) => {
        const key = `${inp.getAttribute('name') || ''} ${inp.getAttribute('id') || ''}`;
        return CSRF_INPUT_NAME_RE.test(key);
      });
      if (!hasCsrfField) {
        counter.value += 1;
        issues.push(
          makeSecurityIssue(
            `sec-csrf-${counter.value}`,
            'security-form-missing-csrf-hint',
            '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
            'AA',
            'warning',
            'Formulário POST tradicional sem token anti-CSRF identificável',
            'Formulários com method="post" e action explícita devem incluir token anti-CSRF (ou validar via SameSite/header customizado).',
            'Inclua <input type="hidden" name="csrf_token" value="..."> ou confirme proteção CSRF no backend.',
            form,
            win,
          ),
        );
      }
    }

    const target = (form.getAttribute('target') || '').trim().toLowerCase();
    const rel = (form.getAttribute('rel') || '').toLowerCase();
    if (target === '_blank' && !rel.includes('noopener')) {
      counter.value += 1;
      issues.push(
        makeSecurityIssue(
          `sec-form-opener-${counter.value}`,
          'security-unsafe-referrer-or-opener-link',
          '2.4.4 Finalidade do Link (Em Contexto)',
          'A',
          'warning',
          'Formulário com target="_blank" sem rel="noopener"',
          'Abertura de nova aba sem rel="noopener" expõe referência window.opener em navegadores legados.',
          'Adicione rel="noopener noreferrer" ou evite abrir o envio em nova aba.',
          form,
          win,
        ),
      );
    }
  }
}

function checkThirdPartyAndIframeRules(
  doc: Document,
  win: Window,
  pageInfo: { href: string; origin: string; isHttps: boolean },
  counter: { value: number },
  issues: AuditIssue[],
): void {
  for (const el of Array.from(doc.querySelectorAll('script[src], link[rel="stylesheet"][href]'))) {
    if (isInsideAuditorHost(el)) {
      continue;
    }
    const isScript = el.tagName.toLowerCase() === 'script';
    const rawUrl = (el.getAttribute(isScript ? 'src' : 'href') || '').trim();
    if (!isCrossOriginHttpUrl(rawUrl, pageInfo.origin)) {
      continue;
    }
    if (pageInfo.isHttps && /^http:\/\//i.test(rawUrl) && isScript) {
      counter.value += 1;
      issues.push(
        makeSecurityIssue(
          `sec-mixed-script-${counter.value}`,
          'security-mixed-active-content',
          '2.4.4 Finalidade do Link (Em Contexto)',
          'A',
          'error',
          'Script carregado via HTTP em página HTTPS (conteúdo misto ativo)',
          `O recurso "${redactSensitiveSnippet(rawUrl)}" pode ser interceptado ou bloqueado pelo navegador.`,
          'Troque a URL para https:// ou hospede o arquivo na mesma origem.',
          el,
          win,
        ),
      );
      continue;
    }
    const integrity = (el.getAttribute('integrity') || '').trim();
    if (!integrity) {
      counter.value += 1;
      issues.push(
        makeSecurityIssue(
          `sec-sri-${counter.value}`,
          'security-third-party-script-missing-sri',
          '4.1.2 Nome, Função, Valor',
          'A',
          'warning',
          `Recurso externo <${el.tagName.toLowerCase()}> sem integridade SRI`,
          `Arquivo de terceiros "${redactSensitiveSnippet(rawUrl)}" carregado sem atributo integrity (Subresource Integrity).`,
          'Adicione integrity="sha384-..." e crossorigin="anonymous" ou sirva localmente.',
          el,
          win,
        ),
      );
    }
  }

  for (const iframe of Array.from(doc.querySelectorAll('iframe'))) {
    if (isInsideAuditorHost(iframe)) {
      continue;
    }
    const src = (iframe.getAttribute('src') || '').trim();
    if (pageInfo.isHttps && /^http:\/\//i.test(src)) {
      counter.value += 1;
      issues.push(
        makeSecurityIssue(
          `sec-mixed-iframe-${counter.value}`,
          'security-mixed-active-content',
          '2.4.4 Finalidade do Link (Em Contexto)',
          'A',
          'error',
          'Iframe carregado via HTTP em página HTTPS (conteúdo misto ativo)',
          `O iframe "${redactSensitiveSnippet(src)}" expõe a página a conteúdo inseguro.`,
          'Atualize o atributo src para https://.',
          iframe,
          win,
        ),
      );
    }
    if (!isCrossOriginHttpUrl(src, pageInfo.origin)) {
      continue;
    }
    const sandbox = iframe.getAttribute('sandbox');
    const tokens = new Set((sandbox || '').toLowerCase().split(/\s+/).filter(Boolean));
    const unsafeCombo = tokens.has('allow-scripts') && tokens.has('allow-same-origin');
    if (sandbox === null || unsafeCombo) {
      counter.value += 1;
      issues.push(
        makeSecurityIssue(
          `sec-iframe-sb-${counter.value}`,
          'security-iframe-missing-sandbox',
          '4.1.2 Nome, Função, Valor',
          'A',
          'warning',
          unsafeCombo
            ? 'Iframe externo combina allow-scripts e allow-same-origin no sandbox'
            : 'Iframe externo sem atributo sandbox de isolamento',
          unsafeCombo
            ? 'A combinação allow-scripts + allow-same-origin permite que o iframe remova o próprio sandbox.'
            : 'Iframes de terceiros sem sandbox podem executar scripts, abrir popups ou redirecionar a aba.',
          'Use sandbox="allow-scripts" (sem allow-same-origin) ou apenas as permissões estritamente necessárias.',
          iframe,
          win,
        ),
      );
    }
  }

  if (pageInfo.isHttps) {
    for (const el of Array.from(
      doc.querySelectorAll('object[data^="http://"], embed[src^="http://"]'),
    )) {
      if (isInsideAuditorHost(el)) {
        continue;
      }
      counter.value += 1;
      issues.push(
        makeSecurityIssue(
          `sec-mixed-obj-${counter.value}`,
          'security-mixed-active-content',
          '2.4.4 Finalidade do Link (Em Contexto)',
          'A',
          'error',
          `Elemento <${el.tagName.toLowerCase()}> carrega conteúdo ativo HTTP em página HTTPS`,
          'Recursos ativos em HTTP quebram garantias de integridade e confidencialidade.',
          'Migre o recurso para HTTPS.',
          el,
          win,
        ),
      );
    }
  }
}

function checkInlineHandlersAndLinks(
  doc: Document,
  win: Window,
  elements: Element[],
  counter: { value: number },
  issues: AuditIssue[],
): void {
  let inlineCount = 0;
  for (const el of elements) {
    if (isInsideAuditorHost(el)) {
      continue;
    }
    const foundAttr = INLINE_EVENT_ATTRS.find((attr) => el.hasAttribute(attr));
    const hrefVal = (el.getAttribute('href') || '').trim();
    const actionVal = (el.getAttribute('action') || '').trim();
    const hasJsProto = /^javascript:/i.test(hrefVal) || /^javascript:/i.test(actionVal);
    if ((foundAttr || hasJsProto) && inlineCount < 10) {
      inlineCount += 1;
      counter.value += 1;
      issues.push(
        makeSecurityIssue(
          `sec-inline-csp-${counter.value}`,
          'security-inline-event-handler-csp',
          '4.1.2 Nome, Função, Valor',
          'A',
          'warning',
          foundAttr
            ? `Handler inline (${foundAttr}) dificulta adoção de CSP estrita`
            : 'URL com esquema javascript: expõe risco de XSS e quebra CSP',
          'Handlers inline e javascript: exigem "unsafe-inline" em Content-Security-Policy.',
          'Mova o comportamento para JavaScript externo usando addEventListener.',
          el,
          win,
        ),
      );
    }

    const tag = el.tagName.toLowerCase();
    const rel = (el.getAttribute('rel') || '').toLowerCase();
    const target = (el.getAttribute('target') || '').trim().toLowerCase();
    const referrerPolicy = (el.getAttribute('referrerpolicy') || '').trim().toLowerCase();
    if (
      (tag === 'area' && target === '_blank' && !rel.includes('noopener')) ||
      ((tag === 'a' || tag === 'area') && referrerPolicy === 'unsafe-url')
    ) {
      counter.value += 1;
      issues.push(
        makeSecurityIssue(
          `sec-ref-opener-${counter.value}`,
          'security-unsafe-referrer-or-opener-link',
          '2.4.4 Finalidade do Link (Em Contexto)',
          'A',
          'warning',
          referrerPolicy === 'unsafe-url'
            ? 'Link expõe URL completa via referrerpolicy="unsafe-url"'
            : 'Área clicável com target="_blank" sem rel="noopener"',
          'Configurações permissivas de referrer ou opener podem vazar URLs/tokens para sites externos.',
          'Use referrerpolicy="strict-origin-when-cross-origin" e rel="noopener noreferrer".',
          el,
          win,
        ),
      );
    }
  }

  for (const meta of Array.from(doc.querySelectorAll('meta[http-equiv], meta[name="referrer"]'))) {
    if (isInsideAuditorHost(meta)) {
      continue;
    }
    const equiv = (meta.getAttribute('http-equiv') || '').trim().toLowerCase();
    const name = (meta.getAttribute('name') || '').trim().toLowerCase();
    const content = (meta.getAttribute('content') || '').trim();
    if (
      equiv === 'content-security-policy' &&
      /'unsafe-inline'|'unsafe-eval'|script-src\s+[^;]*\*/i.test(content)
    ) {
      counter.value += 1;
      issues.push(
        makeSecurityIssue(
          `sec-meta-csp-${counter.value}`,
          'security-weak-meta-csp-or-referrer',
          '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
          'AA',
          'warning',
          'Meta tag Content-Security-Policy contém diretiva permissiva',
          'Diretivas unsafe-inline, unsafe-eval ou wildcard (*) reduzem a proteção contra XSS.',
          'Remova unsafe-inline/unsafe-eval e prefira nonces/hashes via cabeçalho HTTP CSP.',
          meta,
          win,
        ),
      );
    }
    if (name === 'referrer' && /^unsafe-url$/i.test(content)) {
      counter.value += 1;
      issues.push(
        makeSecurityIssue(
          `sec-meta-ref-${counter.value}`,
          'security-weak-meta-csp-or-referrer',
          '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
          'AA',
          'warning',
          'Meta referrer configurada como "unsafe-url"',
          'Enviar a URL completa em requisições externas pode vazar parâmetros de sessão.',
          'Use content="strict-origin-when-cross-origin" ou "no-referrer".',
          meta,
          win,
        ),
      );
    }
  }
}

function checkSensitiveDataExposure(
  doc: Document,
  win: Window,
  pageInfo: { href: string; origin: string; isHttps: boolean },
  counter: { value: number },
  issues: AuditIssue[],
): void {
  const rootEl = doc.documentElement || doc.body;
  const queryMatch = pageInfo.href.match(SENSITIVE_QUERY_PARAM_RE);
  if (queryMatch && rootEl) {
    counter.value += 1;
    issues.push(
      makeSecurityIssue(
        `sec-url-secret-${counter.value}`,
        'security-sensitive-data-in-dom-or-url',
        '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
        'AA',
        'error',
        `Parâmetro sensível "${queryMatch[1]}" exposto na URL`,
        `Valor detectado mascarado: ${maskSensitiveValue(queryMatch[2])}. Dados sensíveis em query string ficam em histórico, logs e Referer.`,
        'Envie credenciais e tokens via cabeçalho HTTP Authorization ou cookie HttpOnly/Secure.',
        rootEl,
        win,
        `?${queryMatch[1]}=${maskSensitiveValue(queryMatch[2])}`,
      ),
    );
  }

  for (const el of Array.from(
    doc.querySelectorAll(
      'input[type="hidden"], [data-token], [data-api-key], [data-secret], script:not([src])',
    ),
  )) {
    if (isInsideAuditorHost(el)) {
      continue;
    }
    const content =
      el.tagName.toLowerCase() === 'script'
        ? el.textContent || ''
        : el.tagName.toLowerCase() === 'input'
          ? el.getAttribute('value') || ''
          : Array.from(el.attributes)
              .filter((a) => a.name.startsWith('data-'))
              .map((a) => a.value)
              .join(' ');
    const secretHit = findKnownSecretMatch(content);
    if (secretHit) {
      counter.value += 1;
      issues.push(
        makeSecurityIssue(
          `sec-dom-secret-${counter.value}`,
          'security-sensitive-data-in-dom-or-url',
          '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
          'AA',
          'error',
          'Possível segredo, chave de API ou JWT exposto no DOM',
          `Padrão sensível detectado (mascarado): ${maskSensitiveValue(secretHit)}. Segredos no HTML ficam visíveis a qualquer usuário ou script.`,
          'Mova chaves e tokens para o backend e revogue/rotacione credenciais potencialmente expostas.',
          el,
          win,
          maskSensitiveValue(secretHit),
        ),
      );
    }
  }

  if (!rootEl) {
    return;
  }

  const flaggedStorageKeys: string[] = [];
  const checkStorage = (storageName: string, storage: Storage | undefined): void => {
    if (!storage) {
      return;
    }
    for (let i = 0; i < Math.min(storage.length, 60); i += 1) {
      const key = storage.key(i);
      if (!key) {
        continue;
      }
      const val = storage.getItem(key) || '';
      if (SENSITIVE_STORAGE_KEY_RE.test(key) || findKnownSecretMatch(val)) {
        flaggedStorageKeys.push(`${storageName}.${key}=${maskSensitiveValue(val)}`);
      }
    }
  };
  try {
    checkStorage('localStorage', win.localStorage);
  } catch {
    // Storage bloqueado pelo navegador/sandbox
  }
  try {
    checkStorage('sessionStorage', win.sessionStorage);
  } catch {
    // Storage bloqueado pelo navegador/sandbox
  }
  try {
    const rawCookie = doc.cookie || '';
    for (const part of rawCookie.split(';')) {
      const trimmed = part.trim();
      if (!trimmed) {
        continue;
      }
      const eq = trimmed.indexOf('=');
      if (eq <= 0) {
        continue;
      }
      const key = trimmed.slice(0, eq).trim();
      const val = trimmed.slice(eq + 1).trim();
      if (SENSITIVE_STORAGE_KEY_RE.test(key) || findKnownSecretMatch(val)) {
        flaggedStorageKeys.push(`cookie.${key}=${maskSensitiveValue(val)}`);
      }
    }
  } catch {
    // Acesso a cookies bloqueado
  }

  if (flaggedStorageKeys.length > 0) {
    counter.value += 1;
    const ownerWin = getOwnerWindow(rootEl, win);
    issues.push(
      makeSecurityIssue(
        `sec-storage-${counter.value}`,
        'security-sensitive-data-in-web-storage',
        '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
        'AA',
        'warning',
        'Possíveis tokens ou dados sensíveis acessíveis via Web Storage/Cookie JS',
        `Chave(s) detectada(s) em modo mascarado: ${flaggedStorageKeys.slice(0, 4).join(', ')}. Dados no localStorage/sessionStorage ou cookies sem HttpOnly são legíveis por XSS.`,
        'Prefira cookies de sessão com flags HttpOnly, Secure e SameSite=Lax/Strict e evite armazenar credenciais ou PII em Web Storage.',
        rootEl,
        ownerWin,
        flaggedStorageKeys.slice(0, 3).join('; '),
      ),
    );
  }
}

/**
 * Executa as 11 verificações de segurança frontend e privacidade diretamente no DOM/runtime,
 * garantindo mascaramento rigoroso de qualquer possível segredo ou token.
 */
export function analyzeSecurityFrontendRules(
  doc: Document,
  win: Window,
  auditableElements: Element[],
  sharedCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const pageInfo = getPageUrlInfo(doc, win);
  checkFormSecurityRules(doc, win, pageInfo, sharedCounter, issues);
  checkThirdPartyAndIframeRules(doc, win, pageInfo, sharedCounter, issues);
  checkInlineHandlersAndLinks(doc, win, auditableElements, sharedCounter, issues);
  checkSensitiveDataExposure(doc, win, pageInfo, sharedCounter, issues);
  issues.push(...analyzeV12SecurityFrontendRules(doc, win, pageInfo, sharedCounter));
  issues.push(...analyzeV13SecurityFrontendRules(doc, win, pageInfo, sharedCounter));
  issues.push(...analyzeV14SecurityFrontendRules(doc, win, pageInfo, sharedCounter));
  issues.push(...analyzeV15SecurityFrontendRules(doc, win, pageInfo, sharedCounter));
  issues.push(...analyzeV16SecurityFrontendRules(doc, win, pageInfo, sharedCounter));
  issues.push(...analyzeV17SecurityFrontendRules(doc, win, pageInfo, sharedCounter));
  return issues;
}
