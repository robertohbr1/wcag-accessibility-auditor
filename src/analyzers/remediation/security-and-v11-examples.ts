import { fallbackSnippet, FixExampleBuilder } from './wcag-urls';

/**
 * Exemplos Antes/Depois para as 40 novas regras da v11.0 (Segurança + Usabilidade + Linter).
 */
export const SECURITY_AND_V11_EXAMPLES: Readonly<Record<string, FixExampleBuilder>> = {
  'security-insecure-form-action': (issue) => ({
    before: fallbackSnippet(issue, '<form action="http://portal.gov.br/login">'),
    after: '<form action="https://portal.gov.br/login" method="post">',
  }),
  'security-password-in-get-form': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<form action="/login"><input type="password" name="senha"></form>',
    ),
    after: '<form action="/login" method="post"><input type="password" name="senha"></form>',
  }),
  'security-third-party-script-missing-sri': (issue) => ({
    before: fallbackSnippet(issue, '<script src="https://cdn.example.org/lib.js"></script>'),
    after:
      '<script src="https://cdn.example.org/lib.js" integrity="sha384-HASH" crossorigin="anonymous"></script>',
  }),
  'security-iframe-missing-sandbox': (issue) => ({
    before: fallbackSnippet(issue, '<iframe src="https://externo.example.org/widget"></iframe>'),
    after:
      '<iframe src="https://externo.example.org/widget" sandbox="allow-scripts" title="Widget externo"></iframe>',
  }),
  'security-inline-event-handler-csp': (issue) => ({
    before: fallbackSnippet(issue, '<button onclick="salvar()">Salvar</button>'),
    after:
      '<button id="btn-salvar" type="button">Salvar</button> /* addEventListener no JS externo */',
  }),
  'security-sensitive-data-in-dom-or-url': () => ({
    before: '<input type="hidden" name="apiKey" value="sk_live_****">',
    after: '/* Mantenha chaves e tokens apenas no backend e envie via cookie HttpOnly */',
  }),
  'security-sensitive-data-in-web-storage': () => ({
    before: 'localStorage.setItem("auth_token", "eyJ****");',
    after: '// Use cookie de sessão com HttpOnly; Secure; SameSite=Lax',
  }),
  'security-weak-meta-csp-or-referrer': (issue) => ({
    before: fallbackSnippet(issue, '<meta name="referrer" content="unsafe-url">'),
    after: '<meta name="referrer" content="strict-origin-when-cross-origin">',
  }),
  'security-form-missing-csrf-hint': (issue) => ({
    before: fallbackSnippet(issue, '<form action="/salvar" method="post">...</form>'),
    after:
      '<form action="/salvar" method="post"><input type="hidden" name="csrf_token" value="..."></form>',
  }),
  'security-mixed-active-content': (issue) => ({
    before: fallbackSnippet(issue, '<script src="http://cdn.example.org/app.js"></script>'),
    after: '<script src="https://cdn.example.org/app.js"></script>',
  }),
  'security-unsafe-referrer-or-opener-link': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<a href="https://externo.org" target="_blank" referrerpolicy="unsafe-url">Abrir</a>',
    ),
    after:
      '<a href="https://externo.org" target="_blank" rel="noopener noreferrer" referrerpolicy="strict-origin-when-cross-origin">Abrir</a>',
  }),
  'security-header-csp-missing-or-weak': () => ({
    before: 'Content-Security-Policy: (ausente ou com unsafe-inline)',
    after: "Content-Security-Policy: default-src 'self'; object-src 'none'; frame-ancestors 'none'",
  }),
  'security-header-hsts-missing-or-weak': () => ({
    before: 'Strict-Transport-Security: (ausente)',
    after: 'Strict-Transport-Security: max-age=31536000; includeSubDomains',
  }),
  'security-header-clickjacking-missing': () => ({
    before: 'X-Frame-Options: (ausente)',
    after: "X-Frame-Options: DENY; Content-Security-Policy: frame-ancestors 'none'",
  }),
  'security-header-nosniff-missing': () => ({
    before: 'X-Content-Type-Options: (ausente)',
    after: 'X-Content-Type-Options: nosniff',
  }),
  'security-header-referrer-or-permissions-missing': () => ({
    before: 'Referrer-Policy: (ausente)',
    after:
      'Referrer-Policy: strict-origin-when-cross-origin; Permissions-Policy: camera=(), microphone=()',
  }),
  'security-header-cookie-flags-missing': () => ({
    before: 'Set-Cookie: session_id=****',
    after: 'Set-Cookie: session_id=****; Secure; HttpOnly; SameSite=Lax',
  }),
  'security-header-server-tech-disclosure': () => ({
    before: 'X-Powered-By: Express; Server: nginx/1.18.0',
    after: '/* Remova X-Powered-By e oculte a versão no cabeçalho Server */',
  }),
  'usability-paste-blocked-on-input': (issue) => ({
    before: fallbackSnippet(issue, '<input type="email" onpaste="return false">'),
    after: '<input type="email">',
  }),
  'usability-broken-sticky-by-ancestor-overflow': (issue) => ({
    before: fallbackSnippet(
      issue,
      '.wrapper { overflow: hidden; } .header { position: sticky; top: 0; }',
    ),
    after: '.wrapper { overflow: visible; } .header { position: sticky; top: 0; }',
  }),
  'usability-checkbox-radio-label-not-clickable': (issue) => ({
    before: fallbackSnippet(issue, '<input type="checkbox"> <span>Aceito os termos</span>'),
    after: '<label><input type="checkbox"> Aceito os termos</label>',
  }),
  'usability-duplicate-accesskey': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<a href="#a" accesskey="1">A</a> <a href="#b" accesskey="1">B</a>',
    ),
    after: '<a href="#a" accesskey="1">A</a> <a href="#b" accesskey="2">B</a>',
  }),
  'usability-image-missing-dimensions-cls': (issue) => ({
    before: fallbackSnippet(issue, '<img src="/banner.jpg" alt="Banner">'),
    after: '<img src="/banner.jpg" alt="Banner" width="1200" height="400">',
  }),
  'usability-100vh-mobile-clipping': (issue) => ({
    before: fallbackSnippet(issue, '<div style="height: 100vh; overflow: hidden;">'),
    after: '<div style="min-height: 100dvh; overflow-y: auto;">',
  }),
  'usability-file-input-missing-constraints': (issue) => ({
    before: fallbackSnippet(issue, '<input type="file" name="anexo">'),
    after:
      '<input type="file" name="anexo" accept=".pdf,.png" aria-describedby="anexo-dica"><small id="anexo-dica">PDF ou PNG até 10 MB</small>',
  }),
  'usability-dev-url-leaked-in-assets': (issue) => ({
    before: fallbackSnippet(issue, '<img src="http://localhost:3000/logo.png" alt="Logo">'),
    after: '<img src="/assets/logo.png" alt="Logo">',
  }),
  'usability-spa-nav-blocks-new-tab': (issue) => ({
    before: fallbackSnippet(issue, '<div data-href="/servicos">Serviços</div>'),
    after: '<a href="/servicos">Serviços</a>',
  }),
  'usability-stuck-loading-indicator': () => ({
    before: '<div aria-busy="true">Carregando...</div> /* sem timeout */',
    after:
      '<div role="alert">Não foi possível carregar. <button type="button">Tentar novamente</button></div>',
  }),
  'usability-ephemeral-alert-too-fast': () => ({
    before: '<div role="alert">Salvo!</div> /* fecha em 2s */',
    after:
      '<div role="status">Salvo! <button type="button">Fechar</button></div> /* >= 5s e pausa no foco */',
  }),
  'src-dangerous-html-injection': () => ({
    before: '<div dangerouslySetInnerHTML={{ __html: userInput }} />',
    after: '<div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(userInput) }} />',
  }),
  'src-eval-or-dynamic-code': () => ({
    before: 'const data = eval("(" + raw + ")");',
    after: 'const data = JSON.parse(raw);',
  }),
  'src-postmessage-wildcard-origin': () => ({
    before: 'window.postMessage(payload, "*");',
    after: 'window.postMessage(payload, "https://portal.gov.br");',
  }),
  'src-hardcoded-secret-or-token': () => ({
    before: 'const apiKey = "sk_live_****";',
    after: 'const apiKey = process.env.SERVICE_API_KEY;',
  }),
  'src-iframe-unsafe-sandbox': () => ({
    before: '<iframe src="https://externo.org/embed" />',
    after:
      '<iframe src="https://externo.org/embed" sandbox="allow-scripts" title="Conteúdo externo" />',
  }),
  'src-third-party-script-no-sri': () => ({
    before: '<script src="https://cdn.example.org/app.js"></script>',
    after:
      '<script src="https://cdn.example.org/app.js" integrity="sha384-HASH" crossorigin="anonymous"></script>',
  }),
  'src-password-get-form': () => ({
    before: '<form action="/login"><input type="password" /></form>',
    after: '<form action="/login" method="post"><input type="password" /></form>',
  }),
  'src-paste-blocked': () => ({
    before: '<input onPaste={(e) => e.preventDefault()} />',
    after: '<input />',
  }),
  'src-hover-only-css': () => ({
    before: '.card:hover .actions { display: block; }',
    after: '.card:hover .actions, .card:focus-within .actions { display: block; }',
  }),
  'src-user-select-none': () => ({
    before: '.article { user-select: none; }',
    after: '.article { user-select: text; }',
  }),
  'src-duplicate-accesskey': () => ({
    before: '<a href="#a" accessKey="1">A</a><a href="#b" accessKey="1">B</a>',
    after: '<a href="#a" accessKey="1">A</a><a href="#b" accessKey="2">B</a>',
  }),
};
