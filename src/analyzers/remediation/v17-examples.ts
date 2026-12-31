import { FixExampleBuilder } from './wcag-urls';

export const V17_EXAMPLES: Readonly<Record<string, FixExampleBuilder>> = {
  'a11y-dialog-missing-close-control': () => ({
    before: '<dialog open><p>Aviso importante</p></dialog>',
    after:
      '<dialog open><button type="button" aria-label="Fechar aviso">× Fechar</button><p>Aviso importante</p></dialog>',
  }),
  'a11y-aria-current-multiple-in-nav': () => ({
    before:
      '<nav><a href="/a" aria-current="page">Início</a><a href="/b" aria-current="page">Serviços</a></nav>',
    after: '<nav><a href="/a">Início</a><a href="/b" aria-current="page">Serviços</a></nav>',
  }),
  'a11y-aria-describedby-excessive-length': () => ({
    before: '<input aria-describedby="manual-inteiro-de-500-caracteres" />',
    after:
      '<input aria-describedby="dica-curta" /><p id="dica-curta">Informe 11 dígitos sem pontos.</p>',
  }),
  'a11y-tabindex-negative-on-interactive-visible': () => ({
    before: '<button tabindex="-1">Salvar</button>',
    after: '<button type="button">Salvar</button>',
  }),
  'usability-time-element-missing-datetime': () => ({
    before: '<time>31/12/2026</time>',
    after: '<time datetime="2026-12-31">31/12/2026</time>',
  }),
  'usability-input-number-for-identifier': () => ({
    before: '<label for="cep">CEP</label><input id="cep" type="number" />',
    after:
      '<label for="cep">CEP</label><input id="cep" type="text" inputmode="numeric" pattern="[0-9]{8}" />',
  }),
  'usability-sticky-chrome-excessive-height': () => ({
    before: '<header style="position:fixed;height:40vh;width:100%">...</header>',
    after: '<header style="position:sticky;top:0;max-height:72px">...</header>',
  }),
  'usability-fieldset-missing-legend': () => ({
    before: '<fieldset><label><input type="radio" name="t" /> Pessoa Física</label></fieldset>',
    after:
      '<fieldset><legend>Tipo de cadastro</legend><label><input type="radio" name="t" /> Pessoa Física</label></fieldset>',
  }),
  'security-header-cookie-broad-domain': () => ({
    before: 'Set-Cookie: sid=***; Domain=.orgao.gov.br; Secure; HttpOnly',
    after: 'Set-Cookie: __Host-sid=***; Path=/; Secure; HttpOnly; SameSite=Lax',
  }),
  'security-header-csp-missing-form-action': () => ({
    before: "Content-Security-Policy: default-src 'self'",
    after: "Content-Security-Policy: default-src 'self'; form-action 'self'",
  }),
  'security-header-cors-allow-methods-or-headers-wildcard': () => ({
    before: 'Access-Control-Allow-Methods: *',
    after: 'Access-Control-Allow-Methods: GET, POST, OPTIONS',
  }),
  'security-inline-svg-script-or-event-handler': () => ({
    before: '<svg onload="alert(1)"><circle r="10" /></svg>',
    after: '<svg aria-hidden="true"><circle r="10" /></svg>',
  }),
  'security-unbounded-post-text-input': () => ({
    before: '<form method="post"><textarea name="obs"></textarea></form>',
    after: '<form method="post"><textarea name="obs" maxlength="2000"></textarea></form>',
  }),
  'security-unprompted-notification-or-insecure-sw': () => ({
    before: 'Notification.requestPermission();',
    after: 'btn.addEventListener("click", () => Notification.requestPermission());',
  }),
  'security-inline-credentials-in-data-attributes': () => ({
    before: '<div data-api-token="[MASCARADO]"></div>',
    after: '<div></div> <!-- Token mantido apenas em cookie HttpOnly/backend -->',
  }),
  'src-hardcoded-jwt-or-session-secret': () => ({
    before: 'jwt.sign(payload, "[MASCARADO]");',
    after: 'jwt.sign(payload, process.env.JWT_SECRET!);',
  }),
  'src-express-or-cors-unrestricted-middleware': () => ({
    before: 'app.use(cors()); app.use(express.json());',
    after:
      'app.use(cors({ origin: ["https://portal.gov.br"] })); app.use(express.json({ limit: "100kb" }));',
  }),
  'src-cookie-insecure-flags-in-source': () => ({
    before: 'res.cookie("sid", id, { httpOnly: false, secure: false });',
    after: 'res.cookie("sid", id, { httpOnly: true, secure: true, sameSite: "lax" });',
  }),
  'src-sql-query-concat-or-format': () => ({
    before: 'db.query("SELECT * FROM users WHERE id = " + req.query.id);',
    after: 'db.query("SELECT * FROM users WHERE id = $1", [req.query.id]);',
  }),
  'src-dangerously-set-html-or-vhtml-unsanitized': () => ({
    before: '<div dangerouslySetInnerHTML={{ __html: userHtml }} />',
    after: '<div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(userHtml) }} />',
  }),
};
