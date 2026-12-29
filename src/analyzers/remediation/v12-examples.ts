import { fallbackSnippet, FixExampleBuilder } from './wcag-urls';

/**
 * Exemplos Antes/Depois para as 22 novas regras da v12.0.
 */
export const V12_EXAMPLES: Readonly<Record<string, FixExampleBuilder>> = {
  'usability-undefined-css-custom-property': (issue) => ({
    before: fallbackSnippet(issue, '.btn { background: var(--cor-primaria); }'),
    after: ':root { --cor-primaria: #1d4ed8; } .btn { background: var(--cor-primaria, #1d4ed8); }',
  }),
  'usability-font-display-missing-foit': (issue) => ({
    before: fallbackSnippet(issue, "@font-face { font-family: 'Portal'; src: url(font.woff2); }"),
    after: "@font-face { font-family: 'Portal'; src: url(font.woff2); font-display: swap; }",
  }),
  'usability-lazy-image-above-the-fold': (issue) => ({
    before: fallbackSnippet(issue, '<img src="hero.jpg" loading="lazy" alt="Banner principal">'),
    after: '<img src="hero.jpg" loading="eager" fetchpriority="high" alt="Banner principal">',
  }),
  'usability-excessive-dom-size-or-depth': () => ({
    before: '<!-- >2.500 nós renderizados simultaneamente -->',
    after: '<!-- Virtualize listas longas e simplifique wrappers aninhados -->',
  }),
  'usability-nested-scroll-container-trap': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<div style="overflow:auto;height:300px"><div style="overflow:auto;height:180px">...</div></div>',
    ),
    after: '<div style="overflow:auto"><div>...</div></div>',
  }),
  'usability-ambiguous-date-or-currency-format': (issue) => ({
    before: fallbackSnippet(issue, '<label>Data <input type="text" name="data"></label>'),
    after:
      '<label for="data">Data (DD/MM/AAAA)</label><input id="data" type="text" aria-describedby="data-dica"><small id="data-dica">Ex.: 29/12/2026</small>',
  }),
  'usability-long-form-without-draft-or-leave-guard': (issue) => ({
    before: fallbackSnippet(issue, '<form><!-- 10 campos sem rascunho --></form>'),
    after:
      '<form data-unsaved-guard="true"><p>Seu rascunho é salvo automaticamente.</p><!-- campos --></form>',
  }),
  'usability-wall-of-text-cognitive': () => ({
    before: '<p>Parágrafo único com mais de 120 palavras contínuas...</p>',
    after: '<h3>Resumo</h3><ul><li>Ponto 1</li><li>Ponto 2</li></ul><p>Parágrafo curto.</p>',
  }),
  'security-header-cors-wildcard-credentials': () => ({
    before: 'Access-Control-Allow-Origin: *; Access-Control-Allow-Credentials: true',
    after:
      'Access-Control-Allow-Origin: https://app.exemplo.gov.br; Access-Control-Allow-Credentials: true; Vary: Origin',
  }),
  'security-header-sensitive-cache-control': () => ({
    before: 'Cache-Control: public, max-age=3600',
    after: 'Cache-Control: no-store, private',
  }),
  'security-header-coop-corp-missing': () => ({
    before: 'Cross-Origin-Opener-Policy: (ausente)',
    after: 'Cross-Origin-Opener-Policy: same-origin; Cross-Origin-Resource-Policy: same-origin',
  }),
  'security-exposed-sourcemap': () => ({
    before: '//# sourceMappingURL=app.bundle.js.map',
    after: '/* Remova source maps públicos do deploy de produção */',
  }),
  'security-open-redirect-url-param': (issue) => ({
    before: fallbackSnippet(issue, '<a href="/login?next=https://externo.org">Entrar</a>'),
    after: '<a href="/login?next=/painel">Entrar</a>',
  }),
  'security-pii-in-url-or-title': () => ({
    before: '/consulta?cpf=1234****',
    after: 'POST /consulta (envie dados pessoais no corpo HTTPS, nunca na URL ou <title>)',
  }),
  'security-third-party-script-on-sensitive-page': (issue) => ({
    before: fallbackSnippet(issue, '<script src="https://tracker.externo.org/pixel.js"></script>'),
    after: '/* Remova scripts de terceiros em telas de login, senha e pagamento */',
  }),
  'security-insecure-websocket-ws': (issue) => ({
    before: fallbackSnippet(issue, 'new WebSocket("ws://api.exemplo.org/stream")'),
    after: 'new WebSocket("wss://api.exemplo.org/stream")',
  }),
  'security-dom-clobbering-or-unsafe-base': (issue) => ({
    before: fallbackSnippet(issue, '<base href="http://externo.org/">'),
    after: '/* Remova <base> externo e use ids prefixados (ex.: id="campo-local-app") */',
  }),
  'src-prototype-pollution-sink': (issue) => ({
    before: fallbackSnippet(issue, 'target["__proto__"] = payload;'),
    after: 'const safe = new Map(); /* ou rejeite chaves __proto__, constructor, prototype */',
  }),
  'src-open-redirect-location': (issue) => ({
    before: fallbackSnippet(issue, 'window.location.href = params.get("next");'),
    after:
      'const next = params.get("next") || "/"; if (next.startsWith("/")) location.assign(next);',
  }),
  'src-unsafe-url-protocol': (issue) => ({
    before: fallbackSnippet(issue, '<a href="javascript:executar()">Abrir</a>'),
    after: '<button type="button" onClick={executar}>Abrir</button>',
  }),
  'src-unsafe-regex-redos': (issue) => ({
    before: fallbackSnippet(issue, 'const re = /(a+)+$/;'),
    after: 'const re = /^a+$/; /* evite quantificadores aninhados */',
  }),
  'src-insecure-websocket': (issue) => ({
    before: fallbackSnippet(issue, 'new WebSocket("ws://portal.exemplo.org/ws")'),
    after: 'new WebSocket("wss://portal.exemplo.org/ws")',
  }),
};
