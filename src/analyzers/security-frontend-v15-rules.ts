import { getOwnerWindow } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isInsideAuditorHost,
} from '../dom/element-inspector';
import { AuditIssue, IssueSeverity } from '../types/audit';
import { maskSensitiveValue, redactSensitiveSnippet } from '../utils/secret-masking';

const OAUTH_HASH_PARAM_RE =
  /(?:^|[&#])(access_token|id_token|refresh_token|oauth_token|bearer)=([^&#\s]+)/i;
const NEW_PASSWORD_HINT_RE = /\b(nova|new|confirm|confirma|criar|cadastro|register|signup)\b/i;
const CVV_HINT_RE = /\b(cvv|cvc|csc|cod.?seg|codigo.?seguranca)\b/i;
const FRAME_BUSTING_CHECK_RE = /\b(?:window\.)?top\s*(?:!==?|==?)\s*(?:window\.)?self\b/;
const FRAME_BUSTING_ASSIGN_RE = /\btop\.location\b/;

interface VulnerableLibSpec {
  name: string;
  minSafeVersion: string;
  srcRe: RegExp;
  readGlobalVersion: (winRecord: Record<string, unknown>) => string | undefined;
}

const VULNERABLE_LIBS: ReadonlyArray<VulnerableLibSpec> = [
  {
    name: 'jQuery',
    minSafeVersion: '3.5.0',
    srcRe: /jquery[.-](\d+\.\d+(?:\.\d+)?)(?:\.min)?\.js/i,
    readGlobalVersion: (w) => {
      const jq = w['jQuery'] as { fn?: { jquery?: unknown } } | undefined;
      return typeof jq?.fn?.jquery === 'string' ? jq.fn.jquery : undefined;
    },
  },
  {
    name: 'AngularJS',
    minSafeVersion: '2.0.0',
    srcRe: /angular(?:\.min)?[.-]?(1\.\d+(?:\.\d+)?)(?:\.min)?\.js/i,
    readGlobalVersion: (w) => {
      const ang = w['angular'] as { version?: { full?: unknown } } | undefined;
      return typeof ang?.version?.full === 'string' ? ang.version.full : undefined;
    },
  },
  {
    name: 'Bootstrap',
    minSafeVersion: '4.3.1',
    srcRe: /bootstrap[.-](\d+\.\d+(?:\.\d+)?)(?:\.bundle)?(?:\.min)?\.(?:js|css)/i,
    readGlobalVersion: () => undefined,
  },
  {
    name: 'Lodash',
    minSafeVersion: '4.17.21',
    srcRe: /lodash[.-](\d+\.\d+(?:\.\d+)?)(?:\.min)?\.js/i,
    readGlobalVersion: (w) => {
      const ld = w['_'] as { VERSION?: unknown } | undefined;
      return typeof ld?.VERSION === 'string' ? ld.VERSION : undefined;
    },
  },
  {
    name: 'DOMPurify',
    minSafeVersion: '3.0.6',
    srcRe: /dompurify[.-](\d+\.\d+(?:\.\d+)?)(?:\.min)?\.js/i,
    readGlobalVersion: (w) => {
      const dp = w['DOMPurify'] as { version?: unknown } | undefined;
      return typeof dp?.version === 'string' ? dp.version : undefined;
    },
  },
];

function parseSemverParts(version: string): [number, number, number] | null {
  const match = version.trim().match(/^(\d+)\.(\d+)(?:\.(\d+))?/);
  if (!match) {
    return null;
  }
  return [Number(match[1]), Number(match[2]), Number(match[3] ?? '0')];
}

function isVersionBelow(found: string, minSafe: string): boolean {
  const a = parseSemverParts(found);
  const b = parseSemverParts(minSafe);
  if (!a || !b) {
    return false;
  }
  for (let i = 0; i < 3; i += 1) {
    if (a[i] < b[i]) {
      return true;
    }
    if (a[i] > b[i]) {
      return false;
    }
  }
  return false;
}

function makeSec15Issue(
  id: string,
  ruleId: string,
  wcagCriterion: string,
  wcagLevel: 'A' | 'AA',
  severity: IssueSeverity,
  title: string,
  description: string,
  recommendation: string,
  element: Element,
  win: Window,
  snippetOverride?: string,
): AuditIssue {
  const ownerWin = getOwnerWindow(element, win);
  const rawSnippet = snippetOverride ?? buildElementSnippet(element);
  return {
    id,
    ruleId,
    wcagCriterion,
    wcagLevel,
    category: 'security',
    severity,
    title,
    description,
    recommendation,
    selector: buildUniqueSelector(element),
    snippet: redactSensitiveSnippet(rawSnippet),
    box: getElementBoundingBox(element, ownerWin),
    elementRef: element,
  };
}

/**
 * Executa as 5 novas regras DOM/Runtime de segurança e vulnerabilidades (v15.0),
 * 100% passivas/offline e com mascaramento estrito de qualquer token sensível.
 */
export function analyzeV15SecurityFrontendRules(
  doc: Document,
  win: Window,
  pageInfo: { href: string; origin: string; isHttps: boolean },
  counter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const rootEl = doc.body || doc.documentElement;
  const winRecord = win as unknown as Record<string, unknown>;

  // 1. Bibliotecas JS/CSS desatualizadas com CVEs conhecidas (offline/passivo)
  const reportedLibs = new Set<string>();
  const assets = Array.from(doc.querySelectorAll('script[src], link[href]'));
  for (const asset of assets) {
    if (isInsideAuditorHost(asset)) {
      continue;
    }
    const url = asset.getAttribute('src') || asset.getAttribute('href') || '';
    for (const spec of VULNERABLE_LIBS) {
      if (reportedLibs.has(spec.name)) {
        continue;
      }
      const match = url.match(spec.srcRe);
      if (match?.[1] && isVersionBelow(match[1], spec.minSafeVersion)) {
        reportedLibs.add(spec.name);
        counter.value += 1;
        issues.push(
          makeSec15Issue(
            `sec15-lib-${counter.value}`,
            'security-vulnerable-js-library-version',
            '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
            'AA',
            'error',
            `Biblioteca ${spec.name} ${match[1]} desatualizada (mínimo seguro: ${spec.minSafeVersion})`,
            `A versão detectada (${match[1]}) possui vulnerabilidades conhecidas (OWASP A06 — componentes desatualizados).`,
            `Atualize ${spec.name} para >= ${spec.minSafeVersion} (ou remova a dependência legada).`,
            asset,
            win,
            url.slice(0, 140),
          ),
        );
      }
    }
  }
  if (rootEl) {
    for (const spec of VULNERABLE_LIBS) {
      if (reportedLibs.has(spec.name)) {
        continue;
      }
      const globalVer = spec.readGlobalVersion(winRecord);
      if (globalVer && isVersionBelow(globalVer, spec.minSafeVersion)) {
        reportedLibs.add(spec.name);
        counter.value += 1;
        issues.push(
          makeSec15Issue(
            `sec15-lib-global-${counter.value}`,
            'security-vulnerable-js-library-version',
            '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
            'AA',
            'error',
            `Biblioteca global ${spec.name} ${globalVer} desatualizada (mínimo seguro: ${spec.minSafeVersion})`,
            `A versão exposta em window indica risco de CVEs conhecidas (OWASP A06).`,
            `Atualize ${spec.name} para >= ${spec.minSafeVersion} e considere não expor versões em globais.`,
            rootEl,
            win,
            `${spec.name}@${globalVer}`,
          ),
        );
      }
    }
  }

  // 2. Token OAuth/JWT exposto em location.hash
  const hashFromHref = pageInfo.href.includes('#')
    ? pageInfo.href.slice(pageInfo.href.indexOf('#'))
    : '';
  const hashStr = win.location?.hash || hashFromHref;
  const hashMatch = hashStr.match(OAUTH_HASH_PARAM_RE);
  if (hashMatch && rootEl) {
    const paramName = hashMatch[1];
    const maskedVal = maskSensitiveValue(hashMatch[2]);
    counter.value += 1;
    issues.push(
      makeSec15Issue(
        `sec15-oauth-hash-${counter.value}`,
        'security-oauth-token-in-url-hash',
        '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
        'AA',
        'error',
        `Token sensível "${paramName}" exposto no fragmento da URL (#hash)`,
        'Tokens no fragmento permanecem no histórico do navegador e podem ser lidos por extensões ou scripts de terceiros.',
        'Use Authorization Code Flow + PKCE e limpe o fragmento imediatamente com history.replaceState().',
        rootEl,
        win,
        `#${paramName}=${maskedVal}`,
      ),
    );
  }

  // 3. <meta http-equiv="refresh"> redirecionando para HTTP/javascript:/data:/origem externa
  for (const meta of Array.from(doc.querySelectorAll('meta[http-equiv]'))) {
    if (isInsideAuditorHost(meta)) {
      continue;
    }
    if ((meta.getAttribute('http-equiv') || '').trim().toLowerCase() !== 'refresh') {
      continue;
    }
    const content = meta.getAttribute('content') || '';
    const urlMatch = content.match(/\burl\s*=\s*['"]?([^'";\s]+)/i);
    if (!urlMatch?.[1]) {
      continue;
    }
    const target = urlMatch[1].trim();
    const isDangerousScheme = /^(?:javascript|data|http):/i.test(target);
    let isExternal = false;
    if (/^https:\/\//i.test(target) && pageInfo.origin) {
      try {
        isExternal = new URL(target).origin !== pageInfo.origin;
      } catch {
        isExternal = false;
      }
    }
    if (isDangerousScheme || isExternal) {
      counter.value += 1;
      issues.push(
        makeSec15Issue(
          `sec15-meta-refresh-${counter.value}`,
          'security-insecure-meta-refresh-redirect',
          '2.4.4 Finalidade do Link (Em Contexto)',
          'A',
          'error',
          'Redirecionamento <meta http-equiv="refresh"> inseguro ou externo',
          'Redirecionamentos automáticos via meta refresh para HTTP, javascript:, data: ou domínios externos permitem phishing e open redirect.',
          'Realize redirecionamentos seguros no servidor (HTTP 302/303 para HTTPS validado em allowlist).',
          meta,
          win,
        ),
      );
    }
  }

  // 4. Frame-busting legado via JavaScript sem CSP frame-ancestors
  const metaCsp = doc.querySelector('meta[http-equiv="content-security-policy" i]');
  const hasFrameAncestors = /\bframe-ancestors\b/i.test(metaCsp?.getAttribute('content') || '');
  if (!hasFrameAncestors) {
    for (const script of Array.from(doc.querySelectorAll('script:not([src])'))) {
      if (isInsideAuditorHost(script)) {
        continue;
      }
      const code = script.textContent || '';
      if (FRAME_BUSTING_CHECK_RE.test(code) && FRAME_BUSTING_ASSIGN_RE.test(code)) {
        counter.value += 1;
        issues.push(
          makeSec15Issue(
            `sec15-frame-bust-${counter.value}`,
            'security-weak-js-frame-busting',
            '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
            'AA',
            'warning',
            'Proteção anti-clickjacking legada via JS (frame-busting) sem frame-ancestors',
            'Scripts `if (top !== self)` podem ser contornados facilmente usando `<iframe sandbox>` sem `allow-top-navigation`.',
            "Configure os cabeçalhos HTTP `X-Frame-Options: DENY` e `Content-Security-Policy: frame-ancestors 'none'`.",
            script,
            win,
            code.trim().slice(0, 140),
          ),
        );
        break;
      }
    }
  }

  // 5. Autocomplete incorreto em campos de nova senha ou CVV
  for (const inp of Array.from(doc.querySelectorAll('input'))) {
    if (isInsideAuditorHost(inp)) {
      continue;
    }
    const type = (inp.getAttribute('type') || 'text').toLowerCase();
    const ac = (inp.getAttribute('autocomplete') || '').trim().toLowerCase();
    const id = inp.getAttribute('id') || '';
    const labelText = id ? doc.querySelector(`label[for="${id}"]`)?.textContent || '' : '';
    const sig = `${inp.getAttribute('name') || ''} ${id} ${inp.getAttribute('placeholder') || ''} ${labelText}`;

    if (type === 'password' && NEW_PASSWORD_HINT_RE.test(sig) && ac !== 'new-password') {
      counter.value += 1;
      issues.push(
        makeSec15Issue(
          `sec15-ac-pwd-${counter.value}`,
          'security-sensitive-field-autocomplete-misconfig',
          '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
          'AA',
          'warning',
          'Campo de nova senha ou confirmação sem autocomplete="new-password"',
          'Sem `new-password`, navegadores podem autopreencher a senha antiga ou impedir sugestões fortes.',
          'Adicione `autocomplete="new-password"` em campos de criação/redefinição/confirmação de senha.',
          inp,
          win,
        ),
      );
      continue;
    }

    if (
      type !== 'hidden' &&
      type !== 'checkbox' &&
      type !== 'radio' &&
      CVV_HINT_RE.test(sig) &&
      ac !== 'cc-csc' &&
      ac !== 'off'
    ) {
      counter.value += 1;
      issues.push(
        makeSec15Issue(
          `sec15-ac-cvv-${counter.value}`,
          'security-sensitive-field-autocomplete-misconfig',
          '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
          'AA',
          'warning',
          'Campo de código de segurança (CVV/CVC) sem autocomplete="cc-csc" ou "off"',
          'A ausência dessa diretiva pode permitir armazenamento indevido do código de verificação do cartão.',
          'Defina `autocomplete="cc-csc"` (ou `off`) e `inputmode="numeric"` no campo de CVV.',
          inp,
          win,
        ),
      );
    }
  }

  return issues;
}
