import { AuditIssue } from '../types/audit';
import { redactSetCookieHeader } from '../utils/secret-masking';

export type RawHttpHeadersMap = Record<string, string | string[] | undefined>;

function normalizeHeaders(headers: RawHttpHeadersMap): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const [rawKey, rawVal] of Object.entries(headers || {})) {
    if (rawVal === undefined) {
      continue;
    }
    const key = rawKey.trim().toLowerCase();
    const list = Array.isArray(rawVal) ? rawVal : [rawVal];
    const cleaned = list.map((v) => String(v).trim()).filter(Boolean);
    if (cleaned.length > 0) {
      const existing = map.get(key) ?? [];
      map.set(key, [...existing, ...cleaned]);
    }
  }
  return map;
}

function getFirstHeader(map: Map<string, string[]>, name: string): string {
  return map.get(name.toLowerCase())?.[0] ?? '';
}

/**
 * Analisa cabeçalhos HTTP de resposta já capturados (Playwright, Puppeteer, Crawler ou DevTools)
 * para reportar ausências/configurações fracas de segurança sem emitir requisições extras.
 */
export function analyzeSecurityHeaders(headers: RawHttpHeadersMap, pageUrl: string): AuditIssue[] {
  const map = normalizeHeaders(headers);
  const issues: AuditIssue[] = [];
  const isHttps = /^https:\/\//i.test(pageUrl || '');
  let idx = 0;

  const pushHeaderIssue = (
    ruleId: string,
    severity: 'error' | 'warning',
    title: string,
    description: string,
    recommendation: string,
    snippet: string,
  ): void => {
    idx += 1;
    issues.push({
      id: `sec-hdr-${idx}`,
      ruleId,
      wcagCriterion: '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
      wcagLevel: 'AA',
      category: 'security',
      severity,
      title,
      description,
      recommendation,
      selector: 'http-response-headers',
      snippet,
    });
  };

  const csp = getFirstHeader(map, 'content-security-policy');
  if (!csp) {
    pushHeaderIssue(
      'security-header-csp-missing-or-weak',
      'warning',
      'Cabeçalho Content-Security-Policy (CSP) ausente',
      'Sem CSP, scripts maliciosos injetados via XSS podem ser executados livremente no navegador.',
      "Defina Content-Security-Policy restritiva (ex.: default-src 'self'; object-src 'none'; frame-ancestors 'none').",
      'Content-Security-Policy: (ausente)',
    );
  } else if (/'unsafe-inline'|'unsafe-eval'|script-src\s+[^;]*\*/i.test(csp)) {
    pushHeaderIssue(
      'security-header-csp-missing-or-weak',
      'warning',
      'Cabeçalho Content-Security-Policy contém diretivas permissivas',
      'Uso de unsafe-inline, unsafe-eval ou wildcard (*) enfraquece a mitigação contra XSS.',
      'Substitua unsafe-inline/unsafe-eval por nonces ou hashes SHA-256.',
      `Content-Security-Policy: ${csp.slice(0, 140)}`,
    );
  }

  if (isHttps) {
    const hsts = getFirstHeader(map, 'strict-transport-security');
    const maxAgeMatch = hsts.match(/max-age\s*=\s*(\d+)/i);
    const maxAge = maxAgeMatch ? Number(maxAgeMatch[1]) : 0;
    if (!hsts || maxAge < 15552000) {
      pushHeaderIssue(
        'security-header-hsts-missing-or-weak',
        'warning',
        !hsts
          ? 'Cabeçalho Strict-Transport-Security (HSTS) ausente em HTTPS'
          : 'Cabeçalho HSTS com max-age menor que 180 dias',
        'Sem HSTS forte, usuários ficam sujeitos a ataques de downgrade HTTPS -> HTTP.',
        'Configure Strict-Transport-Security: max-age=31536000; includeSubDomains.',
        hsts ? `Strict-Transport-Security: ${hsts}` : 'Strict-Transport-Security: (ausente)',
      );
    }
  }

  const xfo = getFirstHeader(map, 'x-frame-options');
  const hasFrameAncestors = /\bframe-ancestors\b/i.test(csp);
  if (!xfo && !hasFrameAncestors) {
    pushHeaderIssue(
      'security-header-clickjacking-missing',
      'warning',
      'Proteção contra clickjacking ausente (X-Frame-Options / frame-ancestors)',
      'A página pode ser embutida em iframes maliciosos para enganar cliques do usuário.',
      "Defina X-Frame-Options: DENY (ou SAMEORIGIN) e/ou CSP frame-ancestors 'none'.",
      'X-Frame-Options: (ausente)',
    );
  }

  const nosniff = getFirstHeader(map, 'x-content-type-options').toLowerCase();
  if (nosniff !== 'nosniff') {
    pushHeaderIssue(
      'security-header-nosniff-missing',
      'warning',
      'Cabeçalho X-Content-Type-Options: nosniff ausente',
      'Sem nosniff, navegadores antigos podem interpretar arquivos enviados como script/HTML.',
      'Adicione X-Content-Type-Options: nosniff nas respostas HTTP.',
      nosniff ? `X-Content-Type-Options: ${nosniff}` : 'X-Content-Type-Options: (ausente)',
    );
  }

  const refPolicy = getFirstHeader(map, 'referrer-policy').toLowerCase();
  const permPolicy = getFirstHeader(map, 'permissions-policy');
  if (!refPolicy || refPolicy === 'unsafe-url' || !permPolicy) {
    const missing: string[] = [];
    if (!refPolicy || refPolicy === 'unsafe-url') {
      missing.push(
        refPolicy === 'unsafe-url' ? 'Referrer-Policy=unsafe-url' : 'Referrer-Policy ausente',
      );
    }
    if (!permPolicy) {
      missing.push('Permissions-Policy ausente');
    }
    pushHeaderIssue(
      'security-header-referrer-or-permissions-missing',
      'warning',
      `Política de privacidade HTTP incompleta (${missing.join(', ')})`,
      'A ausência ou permissividade dessas políticas pode vazar URLs de origem ou liberar APIs sensíveis do navegador.',
      'Configure Referrer-Policy: strict-origin-when-cross-origin e Permissions-Policy: camera=(), microphone=(), geolocation=().',
      missing.join('; '),
    );
  }

  const setCookies = map.get('set-cookie') ?? [];
  for (const rawCookie of setCookies) {
    const nameMatch = rawCookie.match(/^([^=;\s]+)=/);
    const cookieName = nameMatch?.[1] || '';
    const isSessionLike = /(session|sess|sid|auth|token|jwt|phpsessid|jsessionid|aspnet)/i.test(
      cookieName,
    );
    if (!isSessionLike) {
      continue;
    }
    const lower = rawCookie.toLowerCase();
    const missingFlags: string[] = [];
    if (isHttps && !/\bsecure\b/.test(lower)) {
      missingFlags.push('Secure');
    }
    if (!/\bhttponly\b/.test(lower)) {
      missingFlags.push('HttpOnly');
    }
    if (!/\bsamesite\s*=/.test(lower)) {
      missingFlags.push('SameSite');
    }
    if (missingFlags.length > 0) {
      pushHeaderIssue(
        'security-header-cookie-flags-missing',
        'error',
        `Cookie de sessão "${cookieName}" sem flags ${missingFlags.join(', ')}`,
        'Cookies de autenticação sem Secure/HttpOnly/SameSite aumentam risco de sequestro de sessão e CSRF.',
        'Adicione Secure, HttpOnly e SameSite=Lax (ou Strict) ao cabeçalho Set-Cookie.',
        `Set-Cookie: ${redactSetCookieHeader(rawCookie)}`,
      );
    }
  }

  const disclosed: string[] = [];
  for (const headerName of ['server', 'x-powered-by', 'x-aspnet-version']) {
    const value = getFirstHeader(map, headerName);
    if (value && (/\d+\.\d+/.test(value) || headerName !== 'server')) {
      disclosed.push(`${headerName}: ${value}`);
    }
  }
  if (disclosed.length > 0) {
    pushHeaderIssue(
      'security-header-server-tech-disclosure',
      'warning',
      'Cabeçalhos HTTP expõem tecnologia ou versão do servidor',
      `Exposição detectada (${disclosed.join('; ')}) facilita mapeamento de vulnerabilidades conhecidas.`,
      'Remova X-Powered-By/X-AspNet-Version e oculte versões no cabeçalho Server.',
      disclosed.join(' | '),
    );
  }

  return issues;
}
