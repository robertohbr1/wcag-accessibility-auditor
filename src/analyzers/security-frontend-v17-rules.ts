import { getOwnerWindow } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isInsideAuditorHost,
} from '../dom/element-inspector';
import { AuditIssue, IssueSeverity } from '../types/audit';
import { redactSensitiveSnippet } from '../utils/secret-masking';

const SENSITIVE_DATA_ATTR_RE =
  /^data-.*(?:api[-_]?key|token|secret|password|senha|jwt|private[-_]?key|auth)/i;
const PLACEHOLDER_VALUE_RE = /^(?:true|false|null|undefined|none|0|placeholder|example|todo)$/i;

function makeSec17Issue(
  id: string,
  ruleId: string,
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
    wcagCriterion: '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
    wcagLevel: 'AA',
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
 * Executa as 4 regras DOM/Runtime de segurança frontend da v17.0
 * com mascaramento obrigatório de qualquer credencial ou dado sensível.
 */
export function analyzeV17SecurityFrontendRules(
  doc: Document,
  win: Window,
  pageInfo: { href: string; origin: string; isHttps: boolean },
  counter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  // 1. SVG inline com <script> ou handlers on* (vetor de XSS em SVG)
  for (const svg of Array.from(doc.querySelectorAll('svg'))) {
    if (isInsideAuditorHost(svg)) {
      continue;
    }
    const hasScript = Boolean(svg.querySelector('script'));
    let hasInlineHandler = false;
    const candidates = [svg, ...Array.from(svg.querySelectorAll('*'))];
    for (const node of candidates) {
      for (const attr of Array.from(node.attributes)) {
        if (/^on[a-z]+$/i.test(attr.name)) {
          hasInlineHandler = true;
          break;
        }
      }
      if (hasInlineHandler) {
        break;
      }
    }
    if (hasScript || hasInlineHandler) {
      counter.value += 1;
      issues.push(
        makeSec17Issue(
          `sec17-svg-xss-${counter.value}`,
          'security-inline-svg-script-or-event-handler',
          'error',
          'SVG inline contém <script> ou manipulador de evento on* (risco XSS)',
          'SVGs executáveis ampliam a superfície de Cross-Site Scripting e podem violar políticas CSP.',
          'Remova <script> e atributos on* do SVG e sanitize SVGs externos antes de renderizar.',
          svg,
          win,
        ),
      );
    }
  }

  // 2. Campos de texto em formulário POST sem maxlength
  for (const form of Array.from(doc.querySelectorAll('form'))) {
    if (isInsideAuditorHost(form)) {
      continue;
    }
    const method = (form.getAttribute('method') || 'get').toLowerCase();
    if (method !== 'post') {
      continue;
    }
    for (const field of Array.from(
      form.querySelectorAll('textarea, input[type="text"], input:not([type])'),
    )) {
      if (isInsideAuditorHost(field)) {
        continue;
      }
      const role = (field.getAttribute('role') || '').toLowerCase();
      if (role === 'searchbox') {
        continue;
      }
      const maxLen = field.getAttribute('maxlength');
      if (!maxLen || Number(maxLen) <= 0) {
        counter.value += 1;
        issues.push(
          makeSec17Issue(
            `sec17-post-max-${counter.value}`,
            'security-unbounded-post-text-input',
            'warning',
            'Campo de texto em formulário POST sem limite maxlength',
            'Campos sem limite facilitam envios acidentais gigantes ou payloads abusivos no cliente/servidor.',
            'Defina maxlength compatível com o domínio no HTML e reforce a mesma validação no servidor.',
            field,
            win,
          ),
        );
      }
    }
  }

  // 3. Notification.requestPermission() automático ou Service Worker em origem não-HTTPS
  const isLocalHost = /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::|\/|$)/i.test(
    pageInfo.href,
  );
  for (const script of Array.from(doc.querySelectorAll('script:not([src])'))) {
    if (isInsideAuditorHost(script)) {
      continue;
    }
    const code = script.textContent || '';
    const hasUnpromptedNotif =
      /\bNotification\.requestPermission\s*\(/.test(code) &&
      !/addEventListener\s*\(\s*['"]click['"]/.test(code);
    const hasInsecureSw =
      !pageInfo.isHttps && !isLocalHost && /\bnavigator\.serviceWorker\.register\s*\(/.test(code);
    if (hasUnpromptedNotif || hasInsecureSw) {
      counter.value += 1;
      issues.push(
        makeSec17Issue(
          `sec17-notif-sw-${counter.value}`,
          'security-unprompted-notification-or-insecure-sw',
          'warning',
          hasInsecureSw
            ? 'Registro de Service Worker em página HTTP insegura'
            : 'Solicitação de permissão de notificações sem gesto explícito do usuário',
          hasInsecureSw
            ? 'Service Workers exigem HTTPS em produção para evitar interceptação MITM.'
            : 'Pedir notificações automaticamente degrada a UX e induz rejeição permanente da permissão.',
          hasInsecureSw
            ? 'Sirva a aplicação exclusivamente via HTTPS antes de registrar o Service Worker.'
            : 'Solicite Notification.requestPermission() apenas dentro de um evento de clique contextualizado.',
          script,
          win,
          hasInsecureSw
            ? 'navigator.serviceWorker.register(...) [HTTP]'
            : 'Notification.requestPermission()',
        ),
      );
    }
  }

  // 4. Credenciais ou tokens expostos em atributos data-* do DOM
  for (const el of Array.from(doc.querySelectorAll('*'))) {
    if (isInsideAuditorHost(el)) {
      continue;
    }
    for (const attr of Array.from(el.attributes)) {
      if (!SENSITIVE_DATA_ATTR_RE.test(attr.name)) {
        continue;
      }
      const val = (attr.value || '').trim();
      if (val.length >= 6 && !PLACEHOLDER_VALUE_RE.test(val)) {
        const maskedAttr = `${attr.name}="[MASCARADO:${val.length} chars]"`;
        counter.value += 1;
        issues.push(
          makeSec17Issue(
            `sec17-data-secret-${counter.value}`,
            'security-inline-credentials-in-data-attributes',
            'error',
            `Possível credencial ou token exposto no atributo ${attr.name}`,
            'Valores sensíveis em atributos data-* ficam visíveis no HTML e são facilmente lidos por extensões/XSS.',
            'Remova segredos do HTML/DOM; mantenha tokens em cookies HttpOnly ou proxy autenticado no backend.',
            el,
            win,
            `<${el.tagName.toLowerCase()} ${maskedAttr}>`,
          ),
        );
      }
    }
  }

  return issues;
}
