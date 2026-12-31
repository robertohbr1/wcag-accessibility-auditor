import { getOwnerWindow } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isInsideAuditorHost,
} from '../dom/element-inspector';
import { AuditIssue, IssueSeverity } from '../types/audit';
import { redactSensitiveSnippet } from '../utils/secret-masking';

const PUBLIC_CDN_HOST_RE =
  /https?:\/\/(?:unpkg\.com|cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|esm\.sh|cdn\.skypack\.dev)\//i;
const UNPINNED_CDN_RE = /@(?:latest|next|canary)\b|\/latest\//i;
const JSONP_PARAM_RE = /[?&](?:callback|jsonp|cb)=/i;
const INTERNAL_COMMENT_RE =
  /\b(?:10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}|(?:intranet|staging|homolog)\.[a-z0-9.-]+|at\s+Object\.|Traceback\s+\(most|password\s*=|senha\s*=|apikey\s*=)/i;
const AUTO_PRIVACY_API_RE =
  /\bnew\s+RTCPeerConnection\s*\(|\bnavigator\.geolocation\.(?:getCurrentPosition|watchPosition)\s*\(/;

function makeSec16Issue(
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
 * Executa as 5 novas regras DOM/Runtime de segurança e supply chain (v16.0),
 * com mascaramento estrito de qualquer possível dado interno ou credencial.
 */
export function analyzeV16SecurityFrontendRules(
  doc: Document,
  win: Window,
  pageInfo: { href: string; origin: string; isHttps: boolean },
  counter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  // 1. Dependência de CDN público sem versão fixa (@latest / sem pin semver)
  for (const el of Array.from(doc.querySelectorAll('script[src], link[rel="stylesheet"][href]'))) {
    if (isInsideAuditorHost(el)) {
      continue;
    }
    const url = (el.getAttribute('src') || el.getAttribute('href') || '').trim();
    if (!PUBLIC_CDN_HOST_RE.test(url)) {
      continue;
    }
    const hasLatestTag = UNPINNED_CDN_RE.test(url);
    const isUnpinnedUnpkg = /https?:\/\/unpkg\.com\/[^@/]+\//i.test(url) && !/@\d/.test(url);
    if (hasLatestTag || isUnpinnedUnpkg) {
      counter.value += 1;
      issues.push(
        makeSec16Issue(
          `sec16-cdn-pin-${counter.value}`,
          'security-unpinned-cdn-latest-version',
          '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
          'AA',
          'error',
          'Recurso de CDN público sem versão fixa (@latest ou não fixada)',
          'Pacotes sem versão fixa podem ser alterados remotamente e injetar código malicioso (OWASP A06/A08).',
          'Fixe a versão exata (ex.: @1.2.3), adicione integrity (SRI) e crossorigin="anonymous".',
          el,
          win,
          url.slice(0, 140),
        ),
      );
    }
  }

  // 2. Script externo com parâmetro JSONP (?callback= / ?jsonp= / ?cb=)
  for (const script of Array.from(doc.querySelectorAll('script[src]'))) {
    if (isInsideAuditorHost(script)) {
      continue;
    }
    const src = (script.getAttribute('src') || '').trim();
    if (JSONP_PARAM_RE.test(src)) {
      counter.value += 1;
      issues.push(
        makeSec16Issue(
          `sec16-jsonp-${counter.value}`,
          'security-jsonp-callback-injection-risk',
          '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
          'AA',
          'error',
          'Inclusão de script externo usando JSONP (callback/jsonp/cb)',
          'JSONP executa JavaScript diretamente no contexto da página e amplia o risco de XSS e bypass de CSP.',
          'Substitua JSONP por fetch() com CORS configurado em allowlist estrita e resposta JSON.',
          script,
          win,
          src.slice(0, 140),
        ),
      );
    }
  }

  // 3. Comentários HTML expondo IPs internos, URLs de staging, stack trace ou credenciais
  const rootEl = doc.body || doc.documentElement;
  if (rootEl && typeof doc.createTreeWalker === 'function') {
    const walker = doc.createTreeWalker(rootEl, 128 /* NodeFilter.SHOW_COMMENT */);
    let node = walker.nextNode();
    while (node) {
      const parent = node.parentElement;
      if (parent && !isInsideAuditorHost(parent)) {
        const comment = (node.nodeValue || '').trim();
        if (INTERNAL_COMMENT_RE.test(comment)) {
          const maskedComment = comment.replace(
            /\b(password|senha|pwd|secret|apikey|api_key|token)\s*([:=])\s*([^\s;"',]+)/gi,
            '$1$2****',
          );
          counter.value += 1;
          issues.push(
            makeSec16Issue(
              `sec16-comment-${counter.value}`,
              'security-exposed-html-comments-internals',
              '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
              'AA',
              'warning',
              'Comentário HTML expõe informações internas (IP privado, staging ou credencial)',
              'Comentários deixados no código podem auxiliar reconhecimento de infraestrutura ou vazar segredos.',
              'Remova comentários internos no build de produção e rotacione credenciais eventualmente expostas.',
              parent,
              win,
              `<!-- ${maskedComment.slice(0, 120)} -->`,
            ),
          );
          break;
        }
      }
      node = walker.nextNode();
    }
  }

  // 4. Invocação automática de WebRTC / Geolocation sem gesto explícito
  for (const script of Array.from(doc.querySelectorAll('script:not([src])'))) {
    if (isInsideAuditorHost(script)) {
      continue;
    }
    const code = script.textContent || '';
    if (AUTO_PRIVACY_API_RE.test(code) && !/addEventListener\s*\(\s*['"]click['"]/i.test(code)) {
      counter.value += 1;
      issues.push(
        makeSec16Issue(
          `sec16-privacy-api-${counter.value}`,
          'security-webrtc-or-geolocation-auto-invoke',
          '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
          'AA',
          'warning',
          'Uso automático de WebRTC (RTCPeerConnection) ou Geolocalização sem gesto do usuário',
          'Disparar essas APIs ao carregar a página pode vazar IP local ou solicitar localização sem contexto LGPD.',
          'Acione apenas após clique explícito do usuário explicando a finalidade da coleta.',
          script,
          win,
          code.trim().slice(0, 140),
        ),
      );
      break;
    }
  }

  // 5. <script type="module" src="https://..."> externo sem crossorigin ou SRI
  for (const script of Array.from(doc.querySelectorAll('script[type="module"][src]'))) {
    if (isInsideAuditorHost(script)) {
      continue;
    }
    const src = (script.getAttribute('src') || '').trim();
    if (!/^https?:\/\//i.test(src)) {
      continue;
    }
    let isExternal = true;
    if (pageInfo.origin) {
      try {
        isExternal = new URL(src).origin !== pageInfo.origin;
      } catch {
        isExternal = true;
      }
    }
    if (isExternal && (!script.hasAttribute('crossorigin') || !script.getAttribute('integrity'))) {
      counter.value += 1;
      issues.push(
        makeSec16Issue(
          `sec16-esm-sri-${counter.value}`,
          'security-external-module-script-without-crossorigin',
          '4.1.2 Nome, Função, Valor',
          'A',
          'warning',
          'Módulo ES externo (<script type="module">) sem crossorigin ou integrity (SRI)',
          'Módulos carregados de terceiros sem SRI/crossorigin ficam expostos a comprometimento da CDN.',
          'Inclua crossorigin="anonymous" e integrity="sha384-..." ou hospede o módulo localmente.',
          script,
          win,
        ),
      );
    }
  }

  return issues;
}
