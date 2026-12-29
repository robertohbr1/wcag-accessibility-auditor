import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isInsideAuditorHost,
} from '../dom/element-inspector';
import { AuditIssue, IssueSeverity } from '../types/audit';
import { maskSensitiveValue, redactSensitiveSnippet } from '../utils/secret-masking';

const REDIRECT_PARAM_NAMES = new Set([
  'next',
  'redirect',
  'redirect_uri',
  'return',
  'returnurl',
  'continue',
  'goto',
  'url',
  'dest',
]);

const SENSITIVE_GLOBAL_NAMES = new Set([
  'location',
  'cookie',
  'domain',
  'defaultview',
  'document',
  'parent',
  'top',
  'opener',
  'srcdoc',
]);

const CPF_RE = /\b(\d{3})\.?(\d{3})\.?(\d{3})-?(\d{2})\b/;
const EMAIL_RE = /\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b/i;
const PHONE_BR_RE = /\b(?:\+?55[\s-]?)?\(?\d{2}\)?[\s-]?9?\d{4}-?\d{4}\b/;
const WS_INSECURE_RE = /\bws:\/\/(?!localhost(?::|\/|$)|127\.0\.0\.1(?::|\/|$))[^\s'"`<>)]+/i;
const SOURCEMAP_COMMENT_RE = /\/\/[#@]\s*sourceMappingURL\s*=\s*([^\s'"]+\.map[^\s'"]*)/i;
const PAYMENT_FIELD_RE = /\b(cc-number|cvv|cvc|cartao|cartão|credit-card|cardnumber)\b/i;

function makeV12SecurityIssue(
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

function isExternalRedirectValue(value: string, pageOrigin: string): boolean {
  const trimmed = value.trim();
  if (/^\/\/[a-z0-9]/i.test(trimmed)) {
    return true;
  }
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      return !pageOrigin || parsed.origin !== pageOrigin;
    } catch {
      return false;
    }
  }
  return false;
}

function findExternalRedirectParam(
  rawUrl: string,
  pageOrigin: string,
): { param: string; originHint: string } | null {
  try {
    const base = pageOrigin || 'https://portal.local';
    const parsed = new URL(rawUrl, base);
    for (const [key, val] of parsed.searchParams.entries()) {
      if (!REDIRECT_PARAM_NAMES.has(key.toLowerCase())) {
        continue;
      }
      if (isExternalRedirectValue(val, pageOrigin)) {
        const hostHint = val.startsWith('//') ? val.split('/')[2] || 'externo' : new URL(val).host;
        return { param: key, originHint: hostHint };
      }
    }
  } catch {
    return null;
  }
  return null;
}

function isLikelyCpf(raw: string): boolean {
  const digits = raw.replace(/\D/g, '');
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) {
    return false;
  }
  return true;
}

function detectAndMaskPii(text: string): { kind: string; masked: string } | null {
  const cpfMatch = text.match(CPF_RE);
  if (cpfMatch && isLikelyCpf(cpfMatch[0])) {
    return { kind: 'CPF', masked: maskSensitiveValue(cpfMatch[0].replace(/\D/g, '')) };
  }
  const emailMatch = text.match(EMAIL_RE);
  if (emailMatch?.[0]) {
    const [localPart, domain] = emailMatch[0].split('@');
    return { kind: 'e-mail', masked: `${maskSensitiveValue(localPart)}@${domain || '***'}` };
  }
  const phoneMatch = text.match(PHONE_BR_RE);
  if (phoneMatch?.[0]) {
    return { kind: 'telefone', masked: maskSensitiveValue(phoneMatch[0].replace(/\D/g, '')) };
  }
  return null;
}

function maskAllPiiInText(raw: string): string {
  return raw
    .replace(CPF_RE, (m) => (isLikelyCpf(m) ? maskSensitiveValue(m.replace(/\D/g, '')) : m))
    .replace(EMAIL_RE, (m) => {
      const [localPart, domain] = m.split('@');
      return `${maskSensitiveValue(localPart)}@${domain || '***'}`;
    })
    .replace(PHONE_BR_RE, (m) => maskSensitiveValue(m.replace(/\D/g, '')));
}

/**
 * Executa as 5 novas verificações de segurança frontend e privacidade (v12.0) no DOM/URL
 * e detecta sourcemaps expostos via `//# sourceMappingURL=` em scripts inline.
 */
export function analyzeV12SecurityFrontendRules(
  doc: Document,
  win: Window,
  pageInfo: { href: string; origin: string; isHttps: boolean },
  counter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const rootEl = doc.body || doc.documentElement;

  // 1. Open Redirect em URL atual e links <a>
  if (rootEl && pageInfo.href) {
    const pageHit = findExternalRedirectParam(pageInfo.href, pageInfo.origin);
    if (pageHit) {
      counter.value += 1;
      issues.push(
        makeV12SecurityIssue(
          `sec12-open-redir-page-${counter.value}`,
          'security-open-redirect-url-param',
          '2.4.4 Finalidade do Link (Em Contexto)',
          'A',
          'error',
          `Parâmetro de redirecionamento "${pageHit.param}" aponta para origem externa`,
          `A URL atual contém parâmetro "${pageHit.param}" direcionando para "${pageHit.originHint}", o que facilita phishing via Open Redirect se não houver allowlist.`,
          'Aceite apenas caminhos relativos internos iniciados por "/" ou valide contra uma allowlist estrita de domínios.',
          rootEl,
          win,
          `?${pageHit.param}=https://${pageHit.originHint}/...`,
        ),
      );
    }
  }

  for (const link of Array.from(doc.querySelectorAll('a[href]'))) {
    if (isInsideAuditorHost(link)) {
      continue;
    }
    const href = (link.getAttribute('href') || '').trim();
    const hit = findExternalRedirectParam(href, pageInfo.origin);
    if (hit) {
      counter.value += 1;
      issues.push(
        makeV12SecurityIssue(
          `sec12-open-redir-link-${counter.value}`,
          'security-open-redirect-url-param',
          '2.4.4 Finalidade do Link (Em Contexto)',
          'A',
          'error',
          `Link com parâmetro "${hit.param}" apontando para destino externo (${hit.originHint})`,
          'Links que repassam URLs externas em parâmetros de retorno podem ser explorados em ataques de Open Redirect.',
          'Substitua por rota interna validada ou defina allowlist explícita no servidor antes de redirecionar.',
          link,
          win,
          maskAllPiiInText(href),
        ),
      );
    }
  }

  // 2. PII (CPF, e-mail, telefone) em URL ou <title> (sempre mascarada)
  if (rootEl) {
    let urlSearchAndHash = '';
    try {
      const parsed = new URL(pageInfo.href || 'https://portal.local');
      urlSearchAndHash = decodeURIComponent(`${parsed.search}${parsed.hash}`);
    } catch {
      urlSearchAndHash = '';
    }
    const urlPii = urlSearchAndHash ? detectAndMaskPii(urlSearchAndHash) : null;
    if (urlPii) {
      counter.value += 1;
      issues.push(
        makeV12SecurityIssue(
          `sec12-pii-url-${counter.value}`,
          'security-pii-in-url-or-title',
          '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
          'AA',
          'error',
          `Dado pessoal (${urlPii.kind}) detectado na URL (mascarado: ${urlPii.masked})`,
          'Expor CPF, e-mail ou telefone em query string/hash grava PII no histórico do navegador, logs de servidor, analytics e cabeçalho Referer (risco LGPD).',
          'Envie dados pessoais no corpo de requisições POST/HTTPS ou utilize identificadores opacos (UUID/token temporário).',
          rootEl,
          win,
          maskAllPiiInText(urlSearchAndHash),
        ),
      );
    }

    const titleText = doc.title || '';
    const titlePii = titleText ? detectAndMaskPii(titleText) : null;
    if (titlePii) {
      counter.value += 1;
      issues.push(
        makeV12SecurityIssue(
          `sec12-pii-title-${counter.value}`,
          'security-pii-in-url-or-title',
          '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
          'AA',
          'error',
          `Dado pessoal (${titlePii.kind}) exposto no <title> (mascarado: ${titlePii.masked})`,
          'O título da aba é registrado no histórico, compartilhado com extensões e exibido em capturas de tela.',
          'Remova CPF, e-mail ou telefone do elemento <title> e mantenha apenas o nome da página ou serviço.',
          doc.querySelector('title') || rootEl,
          win,
          `<title>${maskAllPiiInText(titleText)}</title>`,
        ),
      );
    }
  }

  // 3. Scripts de terceiros em telas sensíveis (senha / pagamento)
  const hasSensitiveInput = Array.from(doc.querySelectorAll('input')).some((inp) => {
    if (isInsideAuditorHost(inp)) {
      return false;
    }
    const type = (inp.getAttribute('type') || '').toLowerCase();
    if (type === 'password') {
      return true;
    }
    const sig = `${inp.getAttribute('name') || ''} ${inp.getAttribute('id') || ''} ${inp.getAttribute('autocomplete') || ''}`;
    return PAYMENT_FIELD_RE.test(sig);
  });

  if (hasSensitiveInput) {
    for (const script of Array.from(doc.querySelectorAll('script[src]'))) {
      if (isInsideAuditorHost(script)) {
        continue;
      }
      const src = (script.getAttribute('src') || '').trim();
      if (!/^https?:\/\//i.test(src)) {
        continue;
      }
      try {
        const parsed = new URL(src);
        if (!pageInfo.origin || parsed.origin !== pageInfo.origin) {
          counter.value += 1;
          issues.push(
            makeV12SecurityIssue(
              `sec12-3p-sens-${counter.value}`,
              'security-third-party-script-on-sensitive-page',
              '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
              'AA',
              'error',
              `Script de terceiro (${parsed.host}) carregado em tela sensível`,
              'Scripts externos em páginas de login, senha ou pagamento ampliam o risco de skimming/Magecart e vazamento de dados pessoais (LGPD/PCI).',
              'Remova rastreadores/scripts de terceiros em telas sensíveis ou hospede bibliotecas auditadas localmente com SRI e CSP restritiva.',
              script,
              win,
              `<script src="${parsed.origin}${parsed.pathname}">`,
            ),
          );
        }
      } catch {
        // URL inválida ignorada
      }
    }
  }

  // 4. WebSocket inseguro (ws://) e SourceMaps expostos em scripts inline
  for (const script of Array.from(doc.querySelectorAll('script:not([src])'))) {
    if (isInsideAuditorHost(script)) {
      continue;
    }
    const text = script.textContent || '';
    const wsMatch = text.match(WS_INSECURE_RE);
    if (wsMatch?.[0] && (pageInfo.isHttps || /^ws:\/\//i.test(wsMatch[0]))) {
      counter.value += 1;
      issues.push(
        makeV12SecurityIssue(
          `sec12-ws-${counter.value}`,
          'security-insecure-websocket-ws',
          '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
          'AA',
          'error',
          'Conexão WebSocket insegura (ws://) detectada',
          `O endpoint "${wsMatch[0].slice(0, 80)}" trafega sem criptografia TLS e será bloqueado em páginas HTTPS ou sujeito a interceptação.`,
          'Substitua ws:// por wss:// (WebSocket sobre TLS).',
          script,
          win,
          wsMatch[0],
        ),
      );
    }

    const mapMatch = text.match(SOURCEMAP_COMMENT_RE);
    if (mapMatch?.[1]) {
      counter.value += 1;
      issues.push(
        makeV12SecurityIssue(
          `sec12-smap-${counter.value}`,
          'security-exposed-sourcemap',
          '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
          'AA',
          'warning',
          'Referência a Source Map (.map) encontrada em script inline',
          'Source maps públicos em produção permitem reconstruir o código-fonte original e revelar lógica interna ou rotas.',
          'Remova arquivos .map e comentários sourceMappingURL do ambiente público de produção.',
          script,
          win,
          mapMatch[0],
        ),
      );
    }
  }

  for (const el of Array.from(
    doc.querySelectorAll('[data-ws], [data-ws-url], [data-socket-url]'),
  )) {
    if (isInsideAuditorHost(el)) {
      continue;
    }
    const raw =
      el.getAttribute('data-ws') ||
      el.getAttribute('data-ws-url') ||
      el.getAttribute('data-socket-url') ||
      '';
    if (WS_INSECURE_RE.test(raw)) {
      counter.value += 1;
      issues.push(
        makeV12SecurityIssue(
          `sec12-ws-attr-${counter.value}`,
          'security-insecure-websocket-ws',
          '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
          'AA',
          'error',
          'Atributo de WebSocket aponta para ws:// sem criptografia',
          'Endpoints WebSocket sem TLS expõem dados em trânsito.',
          'Altere o endereço para wss://.',
          el,
          win,
          raw,
        ),
      );
    }
  }

  // 5. <base href> inseguro e DOM Clobbering
  for (const baseEl of Array.from(doc.querySelectorAll('base[href]'))) {
    if (isInsideAuditorHost(baseEl)) {
      continue;
    }
    const href = (baseEl.getAttribute('href') || '').trim();
    const isUnsafeHttp = /^http:\/\//i.test(href);
    let isCrossOrigin = false;
    if (/^https?:\/\//i.test(href)) {
      try {
        isCrossOrigin = Boolean(pageInfo.origin && new URL(href).origin !== pageInfo.origin);
      } catch {
        isCrossOrigin = false;
      }
    }
    if (isUnsafeHttp || isCrossOrigin) {
      counter.value += 1;
      issues.push(
        makeV12SecurityIssue(
          `sec12-base-${counter.value}`,
          'security-dom-clobbering-or-unsafe-base',
          '4.1.2 Nome, Função, Valor',
          'A',
          'warning',
          'Tag <base href> aponta para HTTP ou origem externa',
          'Uma tag <base> externa ou insegura sequestra a resolução de todas as URLs relativas da página (scripts, links, formulários).',
          'Remova <base href> externa ou restrinja à mesma origem HTTPS com base-uri na CSP.',
          baseEl,
          win,
        ),
      );
    }
  }

  for (const el of Array.from(doc.querySelectorAll('[id], [name]'))) {
    if (isInsideAuditorHost(el)) {
      continue;
    }
    const idVal = (el.getAttribute('id') || '').trim().toLowerCase();
    const nameVal = (el.getAttribute('name') || '').trim().toLowerCase();
    const colliding = SENSITIVE_GLOBAL_NAMES.has(idVal)
      ? idVal
      : SENSITIVE_GLOBAL_NAMES.has(nameVal)
        ? nameVal
        : '';
    if (colliding) {
      counter.value += 1;
      issues.push(
        makeV12SecurityIssue(
          `sec12-clobber-${counter.value}`,
          'security-dom-clobbering-or-unsafe-base',
          '4.1.2 Nome, Função, Valor',
          'A',
          'warning',
          `Atributo id/name "${colliding}" pode causar DOM Clobbering`,
          `Elementos com id="${colliding}" ou name="${colliding}" podem sobrescrever propriedades globais de window/document usadas por scripts.`,
          `Renomeie o atributo para um identificador específico do domínio (ex.: "campo-${colliding}-app").`,
          el,
          win,
        ),
      );
    }
  }

  return issues;
}
