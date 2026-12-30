import { fallbackSnippet, FixExampleBuilder } from './wcag-urls';

/**
 * Exemplos Antes/Depois para as 19 novas regras da v14.0.
 */
export const V14_EXAMPLES: Readonly<Record<string, FixExampleBuilder>> = {
  'usability-tabindex-zero-on-non-interactive': (issue) => ({
    before: fallbackSnippet(issue, '<div tabindex="0">Texto estático</div>'),
    after: '<div>Texto estático</div>',
  }),
  'usability-textarea-resize-disabled': (issue) => ({
    before: fallbackSnippet(issue, '<textarea rows="3" style="resize: none"></textarea>'),
    after: '<textarea rows="3" style="resize: vertical"></textarea>',
  }),
  'usability-bloated-base64-inline-image': () => ({
    before: '<img src="data:image/png;base64,... (>30 KB)">',
    after: '<img src="/imagens/banner.webp" width="800" height="400" alt="Descrição">',
  }),
  'usability-insecure-http-link-on-https-page': (issue) => ({
    before: fallbackSnippet(issue, '<a href="http://externo.exemplo.org">Portal</a>'),
    after: '<a href="https://externo.exemplo.org">Portal</a>',
  }),
  'usability-broken-svg-use-reference': (issue) => ({
    before: fallbackSnippet(issue, '<svg><use href="#icone-ausente"></use></svg>'),
    after: '<svg><symbol id="icone-ok">...</symbol><use href="#icone-ok"></use></svg>',
  }),
  'usability-missing-mobile-inputmode-or-autocapitalize': (issue) => ({
    before: fallbackSnippet(issue, '<input type="email" name="email">'),
    after: '<input type="email" name="email" autocapitalize="none" spellcheck="false">',
  }),
  'usability-form-double-submit-risk': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<form method="post"><button type="submit">Confirmar</button></form>',
    ),
    after:
      '<form method="post" data-submit-lock="true"><button type="submit" aria-busy="false">Confirmar</button></form>',
  }),
  'a11y-progress-or-meter-missing-label': (issue) => ({
    before: fallbackSnippet(issue, '<progress value="50" max="100"></progress>'),
    after: '<progress value="50" max="100" aria-label="Progresso do envio"></progress>',
  }),
  'security-header-csp-report-only-without-enforced': () => ({
    before: "Content-Security-Policy-Report-Only: default-src 'self'",
    after: "Content-Security-Policy: default-src 'self'; object-src 'none'; base-uri 'self'",
  }),
  'security-header-cookie-samesite-none-or-excessive-age': () => ({
    before: 'Set-Cookie: session_id=****; SameSite=None; Max-Age=31536000',
    after:
      'Set-Cookie: __Host-session_id=****; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=86400',
  }),
  'security-header-cross-domain-policy-missing': () => ({
    before: 'X-Permitted-Cross-Domain-Policies: (ausente)',
    after: 'X-Permitted-Cross-Domain-Policies: none; Cross-Origin-Embedder-Policy: require-corp',
  }),
  'security-cross-origin-form-exfiltration': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<form action="https://terceiro.org/coleta"><input type="password"></form>',
    ),
    after: '<form action="/api/login" method="post"><input type="password"></form>',
  }),
  'security-deprecated-document-domain-or-window-name': (issue) => ({
    before: fallbackSnippet(issue, 'document.domain = "exemplo.gov.br";'),
    after: 'window.postMessage(payload, "https://app.exemplo.gov.br");',
  }),
  'security-preload-script-missing-crossorigin-or-sri': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<link rel="preload" as="script" href="https://cdn.org/app.js">',
    ),
    after: '<link rel="preload" as="script" href="https://cdn.org/app.js" crossorigin="anonymous">',
  }),
  'security-possible-browser-fingerprinting-script': () => ({
    before: 'const fp = canvas.getContext("2d") && canvas.toDataURL();',
    after: '/* Remova fingerprinting ou obtenha consentimento explícito LGPD */',
  }),
  'src-document-domain-or-window-name-sink': (issue) => ({
    before: fallbackSnippet(issue, 'document.domain = "sub.exemplo.org";'),
    after: '// Use postMessage com verificação explícita de event.origin',
  }),
  'src-fetch-credentials-include-dynamic-url': (issue) => ({
    before: fallbackSnippet(issue, 'fetch(apiUrl, { credentials: "include" });'),
    after:
      'if (new URL(apiUrl, location.origin).origin === location.origin) fetch(apiUrl, { credentials: "same-origin" });',
  }),
  'src-template-sql-or-xpath-injection': (issue) => ({
    before: fallbackSnippet(issue, 'db.query(`SELECT * FROM users WHERE id = ${id}`);'),
    after: 'db.query("SELECT * FROM users WHERE id = ?", [id]);',
  }),
  'src-clipboard-read-without-user-gesture': (issue) => ({
    before: fallbackSnippet(issue, 'const txt = await navigator.clipboard.readText();'),
    after: 'button.addEventListener("click", async () => { /* ação explícita do usuário */ });',
  }),
};
