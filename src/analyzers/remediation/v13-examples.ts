import { fallbackSnippet, FixExampleBuilder } from './wcag-urls';

/**
 * Exemplos Antes/Depois para as 20 novas regras da v13.0.
 */
export const V13_EXAMPLES: Readonly<Record<string, FixExampleBuilder>> = {
  'usability-details-missing-summary': (issue) => ({
    before: fallbackSnippet(issue, '<details><p>Pergunta frequente...</p></details>'),
    after: '<details><summary>Pergunta frequente</summary><p>Resposta...</p></details>',
  }),
  'usability-touch-action-blocks-scroll-or-zoom': (issue) => ({
    before: fallbackSnippet(issue, '.panel { touch-action: none; }'),
    after: '.panel { touch-action: pan-y pinch-zoom; }',
  }),
  'usability-missing-color-scheme-for-dark-theme': () => ({
    before: '/* Tema escuro sem color-scheme */',
    after: ':root { color-scheme: dark light; }',
  }),
  'usability-smooth-scroll-ignores-reduced-motion': () => ({
    before: 'html { scroll-behavior: smooth; }',
    after:
      'html { scroll-behavior: smooth; } @media (prefers-reduced-motion: reduce) { html { scroll-behavior: auto; } }',
  }),
  'usability-extreme-z-index-layering': (issue) => ({
    before: fallbackSnippet(issue, '.chat-widget { z-index: 999999; }'),
    after: '.chat-widget { z-index: 200; } /* abaixo de modais (z-index: 1000) */',
  }),
  'usability-missing-charset-or-duplicate-viewport': () => ({
    before: '<head><meta name="viewport" content="..."><meta name="viewport" content="..."></head>',
    after:
      '<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>',
  }),
  'usability-oversized-inline-svg-bloat': () => ({
    before: '<svg><!-- >300 nós inline --></svg>',
    after:
      '<img src="/assets/ilustracao.svg" alt="Descrição da ilustração" width="320" height="180">',
  }),
  'a11y-aria-roledescription-or-keyshortcuts-misuse': (issue) => ({
    before: fallbackSnippet(issue, '<div aria-roledescription="slide" aria-keyshortcuts="h">'),
    after: '<div role="group" aria-roledescription="slide" aria-keyshortcuts="Alt+Shift+S">',
  }),
  'security-header-cookie-missing-host-prefix': () => ({
    before: 'Set-Cookie: session_id=****; Secure; HttpOnly; SameSite=Lax',
    after: 'Set-Cookie: __Host-session_id=****; Path=/; Secure; HttpOnly; SameSite=Lax',
  }),
  'security-header-csp-missing-hardening-directives': () => ({
    before: "Content-Security-Policy: default-src 'self'",
    after:
      "Content-Security-Policy: default-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'",
  }),
  'security-header-permissions-policy-wildcard': () => ({
    before: 'Permissions-Policy: camera=*',
    after: 'Permissions-Policy: camera=(), microphone=(), geolocation=()',
  }),
  'security-iframe-excessive-allow-permissions': (issue) => ({
    before: fallbackSnippet(issue, '<iframe src="https://ext.org" allow="camera *; microphone *">'),
    after: '<iframe src="https://ext.org" title="Widget"></iframe>',
  }),
  'security-mixed-passive-content': (issue) => ({
    before: fallbackSnippet(issue, '<img src="http://cdn.exemplo.org/foto.jpg" alt="Foto">'),
    after: '<img src="https://cdn.exemplo.org/foto.jpg" alt="Foto">',
  }),
  'security-unsafe-file-upload-accept': (issue) => ({
    before: fallbackSnippet(issue, '<input type="file" accept=".html,.svg,.pdf">'),
    after: '<input type="file" accept=".pdf,.png,.jpg">',
  }),
  'security-otp-input-missing-safeguards': (issue) => ({
    before: fallbackSnippet(issue, '<input type="text" name="otp_code">'),
    after: '<input type="text" name="otp_code" autocomplete="one-time-code" inputmode="numeric">',
  }),
  'security-dangerous-data-or-blob-url': (issue) => ({
    before: fallbackSnippet(issue, '<iframe src="blob:https://portal.gov.br/123"></iframe>'),
    after:
      '<iframe src="blob:https://portal.gov.br/123" sandbox="" title="Prévia segura"></iframe>',
  }),
  'src-postmessage-missing-origin-check': (issue) => ({
    before: fallbackSnippet(issue, 'window.addEventListener("message", (e) => use(e.data));'),
    after:
      'window.addEventListener("message", (e) => { if (e.origin !== "https://portal.gov.br") return; use(e.data); });',
  }),
  'src-dynamic-script-or-iframe-injection': (issue) => ({
    before: fallbackSnippet(
      issue,
      'const s = document.createElement("script"); s.src = params.get("u");',
    ),
    after: '/* Valide a URL contra allowlist estrita de origens HTTPS antes de atribuir src */',
  }),
  'src-insecure-random-for-security-token': (issue) => ({
    before: fallbackSnippet(issue, 'const token = Math.random().toString(36).slice(2);'),
    after: 'const token = crypto.randomUUID();',
  }),
  'src-storage-or-cookie-sensitive-write': (issue) => ({
    before: fallbackSnippet(issue, 'localStorage.setItem("auth_token", token);'),
    after: '// Use cookie de sessão emitido pelo backend: HttpOnly; Secure; SameSite=Lax',
  }),
};
