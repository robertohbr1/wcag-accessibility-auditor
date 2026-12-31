import { fallbackSnippet, FixExampleBuilder } from './wcag-urls';

/**
 * Exemplos Antes/Depois para as 21 novas regras da v16.0.
 */
export const V16_EXAMPLES: Readonly<Record<string, FixExampleBuilder>> = {
  'a11y-captcha-missing-accessible-alternative': (issue) => ({
    before: fallbackSnippet(issue, '<img src="/captcha.png" alt="Digite o código CAPTCHA">'),
    after:
      '<img src="/captcha.png" alt="Código de verificação"><button type="button" data-captcha-alternative="true">Ouvir em áudio</button>',
  }),
  'a11y-aria-live-assertive-abuse': (issue) => ({
    before: fallbackSnippet(issue, '<main aria-live="assertive">...</main>'),
    after: '<main>...</main><div role="status" aria-live="polite"></div>',
  }),
  'a11y-accessible-name-polluted-by-badge': (issue) => ({
    before: fallbackSnippet(issue, '<button>Notificações<span class="badge">99</span></button>'),
    after:
      '<button aria-label="Notificações, 99 não lidas">Notificações<span class="badge" aria-hidden="true">99</span></button>',
  }),
  'a11y-math-or-abbr-missing-description': (issue) => ({
    before: fallbackSnippet(issue, '<abbr>LGPD</abbr>'),
    after: '<abbr title="Lei Geral de Proteção de Dados">LGPD</abbr>',
  }),
  'usability-focus-ring-clipped-by-overflow': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<div style="overflow:hidden;padding:0"><button>OK</button></div>',
    ),
    after: '<div style="overflow:hidden;padding:4px"><button>OK</button></div>',
  }),
  'usability-skeleton-or-spinner-not-announced': (issue) => ({
    before: fallbackSnippet(issue, '<div class="spinner"></div>'),
    after:
      '<div class="spinner" role="status" aria-busy="true"><span class="sr-only">Carregando...</span></div>',
  }),
  'usability-duplicate-select-options-or-broken-datalist': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<select><option value="a">Item</option><option value="a">Item</option></select>',
    ),
    after: '<select><option value="a">Item A</option><option value="b">Item B</option></select>',
  }),
  'usability-debug-artifacts-in-production': (issue) => ({
    before: fallbackSnippet(issue, 'debugger; console.log(userToken);'),
    after: '/* Remova instruções debugger; e logs sensíveis no build de produção */',
  }),
  'security-header-csp-missing-upgrade-insecure-requests': () => ({
    before: "Content-Security-Policy: default-src 'self'",
    after: "Content-Security-Policy: default-src 'self'; upgrade-insecure-requests",
  }),
  'security-header-cors-null-origin': () => ({
    before: 'Access-Control-Allow-Origin: null',
    after: 'Access-Control-Allow-Origin: https://app.exemplo.gov.br; Vary: Origin',
  }),
  'security-header-deprecated-xss-protection-or-hpkp': () => ({
    before: 'X-XSS-Protection: 1',
    after: "X-XSS-Protection: 0; Content-Security-Policy: default-src 'self'",
  }),
  'security-unpinned-cdn-latest-version': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<script src="https://unpkg.com/lib@latest/dist/lib.js"></script>',
    ),
    after:
      '<script src="https://unpkg.com/lib@2.4.1/dist/lib.js" integrity="sha384-..." crossorigin="anonymous"></script>',
  }),
  'security-jsonp-callback-injection-risk': (issue) => ({
    before: fallbackSnippet(issue, '<script src="https://api.org/data?callback=handle"></script>'),
    after: 'fetch("https://api.org/data").then((r) => r.json()).then(handle);',
  }),
  'security-exposed-html-comments-internals': () => ({
    before: '<!-- staging: https://homolog.interno/admin -->',
    after: '/* Remova comentários internos durante o build */',
  }),
  'security-webrtc-or-geolocation-auto-invoke': () => ({
    before: 'navigator.geolocation.getCurrentPosition(cb);',
    after: 'btn.addEventListener("click", () => navigator.geolocation.getCurrentPosition(cb));',
  }),
  'security-external-module-script-without-crossorigin': (issue) => ({
    before: fallbackSnippet(issue, '<script type="module" src="https://cdn.org/app.mjs"></script>'),
    after:
      '<script type="module" src="https://cdn.org/app.mjs" integrity="sha384-..." crossorigin="anonymous"></script>',
  }),
  'src-nosql-operator-injection': (issue) => ({
    before: fallbackSnippet(issue, 'db.users.find(req.body);'),
    after: 'db.users.find({ email: String(req.body.email) });',
  }),
  'src-xxe-xml-parser-unsafe': (issue) => ({
    before: fallbackSnippet(issue, 'libxmljs.parseXml(xml, { noent: true });'),
    after: 'libxmljs.parseXml(xml, { noent: false, dtdload: false });',
  }),
  'src-ssti-template-injection': (issue) => ({
    before: fallbackSnippet(issue, 'ejs.render(req.query.tpl, data);'),
    after: 'res.render("pagina-fixa", { nome: String(req.query.nome) });',
  }),
  'src-insecure-deserialization-or-vm-run': (issue) => ({
    before: fallbackSnippet(issue, 'const obj = yaml.load(rawInput);'),
    after: 'const obj = yaml.load(rawInput, { schema: yaml.JSON_SCHEMA });',
  }),
  'src-weak-crypto-hash-or-cipher': (issue) => ({
    before: fallbackSnippet(issue, 'crypto.createHash("md5").update(senha).digest("hex");'),
    after: 'crypto.scryptSync(senha, salt, 64).toString("hex");',
  }),
};
