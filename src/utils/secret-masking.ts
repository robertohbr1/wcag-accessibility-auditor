const SECRET_PATTERN_RULES: ReadonlyArray<RegExp> = [
  /\bAKIA[0-9A-Z]{16}\b/g,
  /\bAIza[0-9A-Za-z_-]{20,}\b/g,
  /\bgh[pousr]_[0-9A-Za-z]{20,}\b/g,
  /\bsk_(?:live|test)_[0-9A-Za-z]{16,}\b/gi,
  /\bxox[baprs]-[0-9A-Za-z-]{16,}\b/g,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}(?:\.[A-Za-z0-9_-]{5,})?\b/g,
];

const SENSITIVE_PARAM_VALUE_RE =
  /([?&](?:token|access_token|id_token|api[_-]?key|apikey|secret|password|senha|pwd|auth|jwt|session[_-]?id)=)([^&#\s]+)/gi;

const COOKIE_VALUE_RE = /^([^=;\s]+)=([^;]*)/;

/**
 * Mascara um valor sensível (segredo, token, JWT, senha ou chave de API) preservando
 * apenas um prefixo curto de identificação para nunca expor dados em texto puro.
 */
export function maskSensitiveValue(raw: string): string {
  const clean = String(raw || '').trim();
  if (!clean || clean.length <= 6) {
    return '****';
  }
  const prefix = clean.slice(0, 4);
  return `${prefix}****`;
}

/**
 * Remove/mascara possíveis segredos, JWTs, chaves de API e parâmetros sensíveis de URLs ou snippets.
 */
export function redactSensitiveSnippet(snippet: string): string {
  let out = String(snippet || '');
  for (const pattern of SECRET_PATTERN_RULES) {
    out = out.replace(pattern, (match) => maskSensitiveValue(match));
  }
  out = out.replace(SENSITIVE_PARAM_VALUE_RE, (_m, keyPart: string, valuePart: string) => {
    return `${keyPart}${maskSensitiveValue(valuePart)}`;
  });
  return out;
}

/**
 * Mascara o valor de um cabeçalho `Set-Cookie`, preservando nome e diretivas de segurança.
 */
export function redactSetCookieHeader(rawCookie: string): string {
  const trimmed = String(rawCookie || '').trim();
  const match = trimmed.match(COOKIE_VALUE_RE);
  if (!match) {
    return '****';
  }
  const rest = trimmed.slice(match[0].length);
  return `${match[1]}=****${rest}`;
}

/**
 * Detecta o primeiro padrão de segredo conhecido (AWS, Google, GitHub, Stripe, Slack, JWT) no texto.
 */
export function findKnownSecretMatch(text: string): string | null {
  const source = String(text || '');
  for (const pattern of SECRET_PATTERN_RULES) {
    const flags = pattern.flags.includes('g') ? pattern.flags.replace('g', '') : pattern.flags;
    const match = source.match(new RegExp(pattern.source, flags));
    if (match?.[0]) {
      return match[0];
    }
  }
  return null;
}
