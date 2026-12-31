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
export function analyzeSecurityHeaders(
  headers: RawHttpHeadersMap,
  pageUrl: string,
  context?: { hasSensitiveForm?: boolean },
): AuditIssue[] {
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

  // v12.0 — CORS permissivo com credenciais
  const acao = getFirstHeader(map, 'access-control-allow-origin').trim();
  const acac = getFirstHeader(map, 'access-control-allow-credentials').trim().toLowerCase();
  const vary = getFirstHeader(map, 'vary').toLowerCase();
  if (acac === 'true' && acao) {
    let pageOrigin = '';
    try {
      pageOrigin = new URL(pageUrl).origin;
    } catch {
      pageOrigin = '';
    }
    const isWildcardOrNull = acao === '*' || acao.toLowerCase() === 'null';
    const isCrossOriginNoVary =
      Boolean(pageOrigin && acao !== pageOrigin) && !/\borigin\b/.test(vary);
    if (isWildcardOrNull || isCrossOriginNoVary) {
      pushHeaderIssue(
        'security-header-cors-wildcard-credentials',
        'error',
        'CORS permissivo combinado com Access-Control-Allow-Credentials: true',
        isWildcardOrNull
          ? 'Permitir credenciais com Access-Control-Allow-Origin "*" ou "null" expõe dados autenticados a qualquer origem.'
          : 'Origem cruzada com credenciais sem cabeçalho Vary: Origin pode causar vazamento em caches intermediários.',
        'Restrinja Access-Control-Allow-Origin a uma allowlist explícita e inclua Vary: Origin.',
        `Access-Control-Allow-Origin: ${acao}; Access-Control-Allow-Credentials: ${acac}`,
      );
    }
  }

  // v12.0 — Cache-Control em telas sensíveis ou autenticadas
  const hasSessionCookie = setCookies.some((c) => {
    const nameMatch = c.match(/^([^=;\s]+)=/);
    return Boolean(
      nameMatch?.[1] &&
      /(session|sess|sid|auth|token|jwt|phpsessid|jsessionid|aspnet)/i.test(nameMatch[1]),
    );
  });
  if (context?.hasSensitiveForm || hasSessionCookie) {
    const cacheControl = getFirstHeader(map, 'cache-control').toLowerCase();
    if (!/\bno-store\b/.test(cacheControl) && !/\bprivate\b/.test(cacheControl)) {
      pushHeaderIssue(
        'security-header-sensitive-cache-control',
        'warning',
        'Página sensível ou autenticada sem Cache-Control: no-store/private',
        'Sem no-store ou private, navegadores e proxies compartilhados podem armazenar dados sensíveis em cache.',
        'Configure Cache-Control: no-store, private nas respostas de páginas com login ou sessão.',
        cacheControl ? `Cache-Control: ${cacheControl}` : 'Cache-Control: (ausente)',
      );
    }
  }

  // v12.0 — COOP / CORP ausentes
  const coop = getFirstHeader(map, 'cross-origin-opener-policy');
  const corp = getFirstHeader(map, 'cross-origin-resource-policy');
  if (!coop || !corp) {
    const missingIsolation: string[] = [];
    if (!coop) {
      missingIsolation.push('Cross-Origin-Opener-Policy');
    }
    if (!corp) {
      missingIsolation.push('Cross-Origin-Resource-Policy');
    }
    pushHeaderIssue(
      'security-header-coop-corp-missing',
      'warning',
      `Isolamento cross-origin incompleto (${missingIsolation.join(', ')})`,
      'Sem COOP/CORP, a aplicação fica mais exposta a interações indevidas entre janelas e vazamentos cross-origin.',
      'Defina Cross-Origin-Opener-Policy: same-origin e Cross-Origin-Resource-Policy: same-origin (ou same-site).',
      `Ausente(s): ${missingIsolation.join(', ')}`,
    );
  }

  // v12.0 — SourceMap exposto em cabeçalho HTTP
  const sourceMapHeader = getFirstHeader(map, 'sourcemap') || getFirstHeader(map, 'x-sourcemap');
  if (sourceMapHeader) {
    pushHeaderIssue(
      'security-exposed-sourcemap',
      'warning',
      'Cabeçalho HTTP expõe arquivo Source Map (.map) em produção',
      'Source maps acessíveis publicamente permitem reconstruir o código-fonte original da aplicação.',
      'Remova os cabeçalhos SourceMap / X-SourceMap e arquivos .map do ambiente público.',
      `SourceMap: ${sourceMapHeader.slice(0, 120)}`,
    );
  }

  // v13.0 — Cookie de sessão sem prefixo __Host- ou __Secure- em HTTPS
  if (isHttps) {
    for (const rawCookie of setCookies) {
      const nameMatch = rawCookie.match(/^([^=;\s]+)=/);
      const cookieName = nameMatch?.[1] || '';
      const isSessionLike = /(session|sess|sid|auth|token|jwt|phpsessid|jsessionid|aspnet)/i.test(
        cookieName,
      );
      if (
        isSessionLike &&
        !cookieName.startsWith('__Host-') &&
        !cookieName.startsWith('__Secure-')
      ) {
        pushHeaderIssue(
          'security-header-cookie-missing-host-prefix',
          'warning',
          `Cookie de sessão "${cookieName}" em HTTPS sem prefixo __Host- ou __Secure-`,
          'Prefixos de cookie endurecem a proteção contra sobrescrita por subdomínios e downgrade de transporte (OWASP ASVS).',
          'Renomeie o cookie com prefixo __Host- (exigindo Path=/, Secure e sem Domain) ou __Secure-.',
          `Set-Cookie: ${redactSetCookieHeader(rawCookie)}`,
        );
      }
    }
  }

  // v13.0 — CSP presente mas sem diretivas de endurecimento
  if (csp) {
    const missingHardening: string[] = [];
    if (!/\bobject-src\b/i.test(csp)) missingHardening.push('object-src');
    if (!/\bbase-uri\b/i.test(csp)) missingHardening.push('base-uri');
    if (!/\bform-action\b/i.test(csp)) missingHardening.push('form-action');
    if (missingHardening.length > 0) {
      pushHeaderIssue(
        'security-header-csp-missing-hardening-directives',
        'warning',
        `CSP sem diretivas de endurecimento (${missingHardening.join(', ')})`,
        'Mesmo com CSP definida, omitir object-src, base-uri ou form-action deixa brechas para plugins, sequestro de URLs relativas e envio de formulários.',
        "Adicione object-src 'none'; base-uri 'self'; form-action 'self' à política Content-Security-Policy.",
        `Ausentes na CSP: ${missingHardening.join(', ')}`,
      );
    }
  }

  // v13.0 — Permissions-Policy com wildcard (*) em recurso sensível
  if (permPolicy) {
    const wildcardSensitive = Array.from(
      permPolicy.matchAll(
        /\b(camera|microphone|geolocation|payment|usb|clipboard-read)\s*=\s*\(\s*\*\s*\)|\b(camera|microphone|geolocation|payment|usb|clipboard-read)\s*=\s*\*/gi,
      ),
    ).map((m) => (m[1] || m[2] || '').toLowerCase());
    if (wildcardSensitive.length > 0) {
      const uniq = Array.from(new Set(wildcardSensitive));
      pushHeaderIssue(
        'security-header-permissions-policy-wildcard',
        'warning',
        `Permissions-Policy libera recurso(s) sensível(is) com wildcard: ${uniq.join(', ')}`,
        'Usar * em Permissions-Policy permite que iframes e scripts de terceiros solicitem hardware ou dados sensíveis.',
        'Restrinja para () (desativado) ou apenas para origens explícitas necessárias.',
        `Permissions-Policy: ${permPolicy.slice(0, 140)}`,
      );
    }
  }

  // v14.0 — Content-Security-Policy-Report-Only sem CSP ativa
  const cspReportOnly = getFirstHeader(map, 'content-security-policy-report-only');
  if (cspReportOnly && !csp) {
    pushHeaderIssue(
      'security-header-csp-report-only-without-enforced',
      'warning',
      'CSP configurada apenas em modo Report-Only sem política ativa',
      'Report-Only apenas registra violações e não bloqueia execução de scripts maliciosos.',
      'Promova a política validada para o cabeçalho Content-Security-Policy.',
      `Content-Security-Policy-Report-Only: ${cspReportOnly.slice(0, 120)}`,
    );
  }

  // v14.0 — SameSite=None sem Secure ou cookie de sessão com Max-Age > 30 dias
  for (const rawCookie of setCookies) {
    const lower = rawCookie.toLowerCase();
    const isSameSiteNoneNoSecure =
      /\bsamesite\s*=\s*none\b/.test(lower) && !/\bsecure\b/.test(lower);
    const maxAgeMatch = lower.match(/\bmax-age\s*=\s*(\d+)/);
    const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 0;
    const nameMatch = rawCookie.match(/^([^=;\s]+)=/);
    const cookieName = nameMatch?.[1] || '';
    const isSessionLike = /(session|sess|sid|auth|token|jwt|phpsessid|jsessionid|aspnet)/i.test(
      cookieName,
    );
    if (isSameSiteNoneNoSecure || (isSessionLike && maxAgeSec > 2592000)) {
      pushHeaderIssue(
        'security-header-cookie-samesite-none-or-excessive-age',
        isSameSiteNoneNoSecure ? 'error' : 'warning',
        isSameSiteNoneNoSecure
          ? `Cookie "${cookieName}" usa SameSite=None sem flag Secure`
          : `Cookie de sessão "${cookieName}" tem Max-Age maior que 30 dias (${maxAgeSec}s)`,
        isSameSiteNoneNoSecure
          ? 'Cookies SameSite=None sem Secure são rejeitados ou expõem requisições cross-site sem criptografia.'
          : 'Sessões muito longas ampliam a janela de abuso caso um token seja vazado.',
        'Use Secure com SameSite=None e reduza o Max-Age de cookies de sessão.',
        `Set-Cookie: ${redactSetCookieHeader(rawCookie)}`,
      );
    }
  }

  // v14.0 — Ausência de COEP e X-Permitted-Cross-Domain-Policies
  const coep = getFirstHeader(map, 'cross-origin-embedder-policy');
  const xpcdp = getFirstHeader(map, 'x-permitted-cross-domain-policies');
  if (!coep && !xpcdp && map.size > 0) {
    pushHeaderIssue(
      'security-header-cross-domain-policy-missing',
      'warning',
      'Cross-Origin-Embedder-Policy e X-Permitted-Cross-Domain-Policies ausentes',
      'Sem essas diretivas, políticas de isolamento de recursos e clientes legados ficam mais permissivas.',
      'Configure X-Permitted-Cross-Domain-Policies: none e avalie Cross-Origin-Embedder-Policy: require-corp.',
      'Ausentes: Cross-Origin-Embedder-Policy, X-Permitted-Cross-Domain-Policies',
    );
  }

  // v15.0 — CSP script-src com allowlist sujeita a bypass (data:, http:, CDNs JSONP)
  if (csp) {
    const scriptSrcMatch = csp.match(/\bscript-src\s+([^;]+)/i);
    const defaultSrcMatch = csp.match(/\bdefault-src\s+([^;]+)/i);
    const effectiveSrc = (scriptSrcMatch?.[1] ?? defaultSrcMatch?.[1] ?? '').toLowerCase();
    const bypassRe =
      /(?:^|\s)(?:data:|http:|https?:\/\/(?:\*\.)?(?:googleapis\.com|cdnjs\.cloudflare\.com|unpkg\.com|cdn\.jsdelivr\.net|raw\.githubusercontent\.com|dropbox\.com))/i;
    if (bypassRe.test(effectiveSrc)) {
      pushHeaderIssue(
        'security-header-csp-script-bypass-allowlist',
        'warning',
        'CSP script-src contém esquema ou CDN sujeito a bypass (JSONP/hospedagem aberta)',
        'Allowlists amplas como data:, http: ou CDNs públicos permitem contornar a CSP carregando gadgets conhecidos.',
        "Prefira nonces ou hashes SHA-256 com 'strict-dynamic' ou hospede scripts localmente com SRI.",
        `script-src: ${effectiveSrc.slice(0, 140)}`,
      );
    }
  }

  // v15.0 — Cabeçalhos de debug, runtime ou IP privado vazados
  const debugHits: string[] = [];
  for (const hName of [
    'x-debug-token',
    'x-debug-token-link',
    'x-runtime',
    'x-aspnetmvc-version',
    'x-generator',
    'x-drupal-cache',
    'x-powered-cms',
  ]) {
    const val = getFirstHeader(map, hName);
    if (val) {
      debugHits.push(`${hName}: ${val.slice(0, 48)}`);
    }
  }
  const serverTiming = getFirstHeader(map, 'server-timing');
  if (serverTiming && /\b(sql|db|stack|query|internal|debug)\b/i.test(serverTiming)) {
    debugHits.push(`server-timing: ${serverTiming.slice(0, 60)}`);
  }
  const viaOrVarnish = `${getFirstHeader(map, 'via')} ${getFirstHeader(map, 'x-varnish')}`.trim();
  if (
    /\b(?:10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})\b/.test(
      viaOrVarnish,
    )
  ) {
    debugHits.push('IP privado exposto em Via/X-Varnish');
  }
  if (debugHits.length > 0) {
    pushHeaderIssue(
      'security-header-debug-or-internal-disclosure',
      'warning',
      'Cabeçalhos HTTP expõem informações de debug, runtime ou rede interna',
      `Diagnósticos detectados (${debugHits.join('; ')}) revelam detalhes internos da infraestrutura.`,
      'Remova cabeçalhos de depuração e detalhes de timing/IP privado em respostas de produção.',
      debugHits.join(' | ').slice(0, 160),
    );
  }

  // v15.0 — Clear-Site-Data em rotas de logout ou Vary: Origin ausente com CORS específico
  const isLogoutRoute = /\/(?:logout|sair|signout|logoff|desconectar)(?:\/|$|\?)/i.test(
    pageUrl || '',
  );
  const clearSiteData = getFirstHeader(map, 'clear-site-data');
  if (isLogoutRoute && !clearSiteData) {
    pushHeaderIssue(
      'security-header-clear-site-data-or-vary-origin',
      'warning',
      'Rota de logout sem cabeçalho Clear-Site-Data',
      'Sem Clear-Site-Data, dados em cache, cookies ou storage podem permanecer no navegador compartilhado após sair.',
      'Envie Clear-Site-Data: "cache", "cookies", "storage" na resposta de encerramento de sessão.',
      'Clear-Site-Data: (ausente em rota de logout)',
    );
  } else if (acao && acao !== '*' && acac !== 'true' && !/\borigin\b/.test(vary)) {
    pushHeaderIssue(
      'security-header-clear-site-data-or-vary-origin',
      'warning',
      'CORS específico sem cabeçalho Vary: Origin (risco de cache poisoning)',
      'Sem Vary: Origin, proxies e CDNs podem entregar uma resposta CORS de uma origem para outra.',
      'Inclua Vary: Origin sempre que Access-Control-Allow-Origin variar conforme a origem.',
      `Access-Control-Allow-Origin: ${acao}; Vary: ${vary || '(ausente)'}`,
    );
  }

  // v16.0 — CSP em HTTPS sem upgrade-insecure-requests
  if (
    isHttps &&
    csp &&
    !/\bupgrade-insecure-requests\b/i.test(csp) &&
    !/\bblock-all-mixed-content\b/i.test(csp)
  ) {
    pushHeaderIssue(
      'security-header-csp-missing-upgrade-insecure-requests',
      'warning',
      'CSP ativa em HTTPS sem upgrade-insecure-requests',
      'Sem upgrade-insecure-requests, sub-recursos HTTP legados podem ser carregados ou bloqueados como conteúdo misto.',
      'Inclua a diretiva upgrade-insecure-requests na política Content-Security-Policy.',
      `Content-Security-Policy: ${csp.slice(0, 120)}`,
    );
  }

  // v16.0 — CORS Access-Control-Allow-Origin: null (sem credenciais, para não duplicar)
  if (acao.toLowerCase() === 'null' && acac !== 'true') {
    pushHeaderIssue(
      'security-header-cors-null-origin',
      'error',
      'CORS permite origem "null" (Access-Control-Allow-Origin: null)',
      'Qualquer iframe sandboxed envia Origin: null e pode ler a resposta CORS indevidamente.',
      'Substitua "null" por uma allowlist explícita de origens HTTPS confiáveis.',
      'Access-Control-Allow-Origin: null',
    );
  }

  // v16.0 — X-XSS-Protection inseguro ou Public-Key-Pins (HPKP) obsoleto
  const xxss = getFirstHeader(map, 'x-xss-protection');
  const hpkp =
    getFirstHeader(map, 'public-key-pins') || getFirstHeader(map, 'public-key-pins-report-only');
  const weakXxss = Boolean(xxss && /^1\b/.test(xxss) && !/mode\s*=\s*block/i.test(xxss));
  if (weakXxss || hpkp) {
    const reasons: string[] = [];
    if (weakXxss) {
      reasons.push(`X-XSS-Protection: ${xxss}`);
    }
    if (hpkp) {
      reasons.push('Public-Key-Pins obsoleto');
    }
    pushHeaderIssue(
      'security-header-deprecated-xss-protection-or-hpkp',
      'warning',
      `Cabeçalho de segurança obsoleto ou inseguro (${reasons.join(' | ')})`,
      'X-XSS-Protection em modo 1 sem block permite XS-Leaks e HPKP foi depreciado pelos navegadores.',
      'Configure X-XSS-Protection: 0 (confiando em CSP estrita) e remova Public-Key-Pins.',
      reasons.join(' | '),
    );
  }

  // v17.0 — Cookie de sessão com Domain amplo (exposto a subdomínios)
  for (const rawCookie of setCookies) {
    const nameMatch = rawCookie.match(/^([^=;\s]+)=/);
    const cookieName = nameMatch?.[1] || '';
    const isSessionLike = /(session|sess|sid|auth|token|jwt|phpsessid|jsessionid|aspnet)/i.test(
      cookieName,
    );
    if (!isSessionLike) {
      continue;
    }
    const domainMatch = rawCookie.match(/;\s*domain\s*=\s*([^;\s]+)/i);
    if (domainMatch) {
      const domainVal = domainMatch[1].trim();
      pushHeaderIssue(
        'security-header-cookie-broad-domain',
        'warning',
        `Cookie de sessão "${cookieName}" usa Domain amplo (${domainVal})`,
        'O atributo Domain compartilha o cookie com subdomínios, ampliando o raio de ataque em caso de subdomínio comprometido.',
        'Remova o atributo Domain para tornar o cookie exclusivo do host atual (preferencialmente com prefixo __Host-).',
        `Set-Cookie: ${redactSetCookieHeader(rawCookie)}`,
      );
    }
  }

  // v17.0 — CSP em página com formulário sensível sem form-action
  if (csp && context?.hasSensitiveForm && !/\bform-action\b/i.test(csp)) {
    pushHeaderIssue(
      'security-header-csp-missing-form-action',
      'warning',
      'CSP em página com formulário sensível sem diretiva form-action',
      'Sem form-action, um script ou injeção HTML pode redirecionar o envio de dados sensíveis para um domínio externo.',
      "Adicione form-action 'self' à diretiva Content-Security-Policy.",
      `Content-Security-Policy: ${csp.slice(0, 120)}`,
    );
  }

  // v17.0 — CORS com curinga (*) em Allow-Methods ou Allow-Headers
  const acam = getFirstHeader(map, 'access-control-allow-methods').trim();
  const acah = getFirstHeader(map, 'access-control-allow-headers').trim();
  if (acam === '*' || acah === '*') {
    const hits: string[] = [];
    if (acam === '*') {
      hits.push('Access-Control-Allow-Methods: *');
    }
    if (acah === '*') {
      hits.push('Access-Control-Allow-Headers: *');
    }
    pushHeaderIssue(
      'security-header-cors-allow-methods-or-headers-wildcard',
      'warning',
      `CORS permissivo com curinga (${hits.join(' | ')})`,
      'Permitir todos os métodos ou cabeçalhos via curinga amplia desnecessariamente a superfície de ataque cross-origin.',
      'Declare explicitamente apenas os métodos (ex.: GET, POST) e cabeçalhos necessários.',
      hits.join(' | '),
    );
  }

  return issues;
}
