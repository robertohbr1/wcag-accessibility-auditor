import { fallbackSnippet, FixExampleBuilder } from './wcag-urls';

/**
 * Exemplos Antes/Depois para as 20 novas regras da v15.0.
 */
export const V15_EXAMPLES: Readonly<Record<string, FixExampleBuilder>> = {
  'a11y-popover-or-dialog-top-layer-misuse': (issue) => ({
    before: fallbackSnippet(issue, '<button popovertarget="menu-inexistente">Abrir</button>'),
    after:
      '<button popovertarget="menu">Abrir</button><div id="menu" popover>Opções</div> <!-- Ou dialog.showModal() -->',
  }),
  'a11y-responsive-table-role-lost': (issue) => ({
    before: fallbackSnippet(issue, '<table style="display: block"><tr><td>Valor</td></tr></table>'),
    after:
      '<table role="table" style="display: block"><tr role="row"><td role="cell">Valor</td></tr></table>',
  }),
  'usability-nested-form-or-button-missing-type': (issue) => ({
    before: fallbackSnippet(issue, '<form><button>Cancelar</button></form>'),
    after: '<form><button type="button">Cancelar</button></form>',
  }),
  'usability-viewport-unit-font-lock': (issue) => ({
    before: fallbackSnippet(issue, '<h1 style="font-size: 4vw">Título</h1>'),
    after: '<h1 style="font-size: clamp(1.5rem, 4vw, 3rem)">Título</h1>',
  }),
  'usability-placeholder-indistinguishable-from-value': () => ({
    before: 'input::placeholder { opacity: 1; color: #111; }',
    after: 'input::placeholder { opacity: 1; color: #595959; } /* distinto do texto #111 */',
  }),
  'usability-broken-internal-anchor-link': (issue) => ({
    before: fallbackSnippet(issue, '<a href="#secao-inexistente">Ir para seção</a>'),
    after: '<a href="#servicos">Ir para serviços</a> <!-- com <section id="servicos"> -->',
  }),
  'a11y-aria-owns-invalid-or-circular': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<div id="a" aria-owns="b"></div><div id="b" aria-owns="a"></div>',
    ),
    after: '<div id="a" aria-owns="b"></div><div id="b"></div>',
  }),
  'security-header-csp-script-bypass-allowlist': () => ({
    before: "Content-Security-Policy: script-src 'self' https://cdnjs.cloudflare.com data:",
    after: "Content-Security-Policy: script-src 'self' 'nonce-{rand}' 'strict-dynamic'",
  }),
  'security-header-debug-or-internal-disclosure': () => ({
    before: 'X-Debug-Token: abc123; X-Runtime: 0.042',
    after: '/* Remova cabeçalhos de diagnóstico e debug em produção */',
  }),
  'security-header-clear-site-data-or-vary-origin': () => ({
    before: 'POST /logout -> (sem Clear-Site-Data)',
    after: 'Clear-Site-Data: "cache", "cookies", "storage"',
  }),
  'security-vulnerable-js-library-version': (issue) => ({
    before: fallbackSnippet(issue, '<script src="/lib/jquery-1.12.4.min.js"></script>'),
    after:
      '<script src="/lib/jquery-3.7.1.min.js" integrity="sha384-..." crossorigin="anonymous"></script>',
  }),
  'security-oauth-token-in-url-hash': () => ({
    before: 'https://portal.exemplo.gov.br/#access_token=****',
    after: '/* Use Authorization Code + PKCE e limpe o fragmento com history.replaceState() */',
  }),
  'security-insecure-meta-refresh-redirect': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<meta http-equiv="refresh" content="0;url=http://externo.org">',
    ),
    after: '/* Redirecione via servidor HTTP 302/303 apenas para destinos HTTPS em allowlist */',
  }),
  'security-weak-js-frame-busting': () => ({
    before: 'if (top !== self) { top.location = self.location; }',
    after: "Content-Security-Policy: frame-ancestors 'none'; X-Frame-Options: DENY",
  }),
  'security-sensitive-field-autocomplete-misconfig': (issue) => ({
    before: fallbackSnippet(issue, '<input type="password" name="nova_senha">'),
    after: '<input type="password" name="nova_senha" autocomplete="new-password">',
  }),
  'src-ssrf-dynamic-fetch-url': (issue) => ({
    before: fallbackSnippet(issue, 'fetch(req.query.url);'),
    after: 'if (ALLOWED_HOSTS.has(new URL(String(req.query.url)).hostname)) await fetch(safeUrl);',
  }),
  'src-path-traversal-fs-join': (issue) => ({
    before: fallbackSnippet(issue, 'fs.readFile(path.join(base, req.params.file));'),
    after:
      'const safe = path.resolve(base, path.basename(req.params.file)); if (safe.startsWith(base)) fs.readFile(safe);',
  }),
  'src-command-injection-exec': (issue) => ({
    before: fallbackSnippet(issue, 'exec(`ls ${userDir}`);'),
    after: 'execFile("ls", [safeDir]);',
  }),
  'src-jwt-decode-without-verify': (issue) => ({
    before: fallbackSnippet(
      issue,
      'const user = jwt.decode(token); if (user.role === "admin") ...',
    ),
    after: 'const user = jwt.verify(token, publicKey, { algorithms: ["RS256"] });',
  }),
  'src-insecure-tls-reject-unauthorized': (issue) => ({
    before: fallbackSnippet(issue, 'process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";'),
    after: '/* Remova o bypass TLS e configure NODE_EXTRA_CA_CERTS com a CA confiável */',
  }),
};
