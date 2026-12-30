import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isInsideAuditorHost,
} from '../dom/element-inspector';
import { AuditIssue, IssueSeverity } from '../types/audit';
import { redactSensitiveSnippet } from '../utils/secret-masking';

const SENSITIVE_FIELD_RE = /\b(password|senha|pwd|cpf|cnpj|cartao|card|cvv|email|cc-number)\b/i;

function makeV14SecurityIssue(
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
    box: getElementBoundingBox(element, win),
    elementRef: element,
  };
}

/**
 * Executa as 4 novas verificações de segurança frontend e privacidade (v14.0) no DOM.
 */
export function analyzeV14SecurityFrontendRules(
  doc: Document,
  win: Window,
  pageInfo: { href: string; origin: string; isHttps: boolean },
  counter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  // 1. Formulário sensível enviando action para domínio de terceiro
  for (const form of Array.from(doc.querySelectorAll('form[action]'))) {
    if (isInsideAuditorHost(form)) {
      continue;
    }
    const action = (form.getAttribute('action') || '').trim();
    if (!/^https?:\/\//i.test(action)) {
      continue;
    }
    let actionOrigin = '';
    try {
      actionOrigin = new URL(action).origin;
    } catch {
      continue;
    }
    if (pageInfo.origin && actionOrigin === pageInfo.origin) {
      continue;
    }
    const hasSensitiveField = Array.from(form.querySelectorAll('input, textarea')).some((inp) => {
      const type = (inp.getAttribute('type') || '').toLowerCase();
      if (type === 'password' || type === 'email') {
        return true;
      }
      const sig = `${inp.getAttribute('name') || ''} ${inp.getAttribute('id') || ''} ${inp.getAttribute('autocomplete') || ''}`;
      return SENSITIVE_FIELD_RE.test(sig);
    });
    if (hasSensitiveField) {
      counter.value += 1;
      issues.push(
        makeV14SecurityIssue(
          `sec14-form-exfil-${counter.value}`,
          'security-cross-origin-form-exfiltration',
          '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
          'AA',
          'error',
          `Formulário sensível envia dados para origem externa (${actionOrigin})`,
          'Enviar senha, CPF ou e-mail para domínio externo aumenta risco de vazamento ou sequestro de credenciais.',
          'Confirme se o destino pertence ao serviço oficial e utilize HTTPS/allowlist em form-action na CSP.',
          form,
          win,
        ),
      );
    }
  }

  // 2. document.domain / window.name e 4. Fingerprinting em scripts inline
  const pageText = (doc.body?.textContent || '').toLowerCase();
  const mentionsPrivacyConsent = /(privacidade|consentimento|lgpd|cookies|privacy|consent)/.test(
    pageText,
  );

  for (const script of Array.from(doc.querySelectorAll('script:not([src])'))) {
    if (isInsideAuditorHost(script)) {
      continue;
    }
    const text = script.textContent || '';
    if (/\bdocument\.domain\s*=|\bwindow\.name\b/.test(text)) {
      counter.value += 1;
      issues.push(
        makeV14SecurityIssue(
          `sec14-domain-${counter.value}`,
          'security-deprecated-document-domain-or-window-name',
          '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
          'AA',
          'warning',
          'Uso depreciado de document.domain ou window.name em script inline',
          'document.domain enfraquece a política de mesma origem e window.name persiste entre domínios na mesma aba.',
          'Substitua por postMessage com validação estrita de event.origin e sessionStorage/cookies seguros.',
          script,
          win,
          text.match(/\bdocument\.domain\s*=[^\n;]*|\bwindow\.name[^\n;]*/)?.[0] ||
            'document.domain / window.name',
        ),
      );
    }

    const canvasFp =
      /getContext\s*\(\s*['"]2d['"]\s*\)/.test(text) && /\btoDataURL\s*\(/.test(text);
    const audioFp = /(?:Offline)?AudioContext/.test(text) && /\bcreateOscillator\s*\(/.test(text);
    if ((canvasFp || audioFp) && !mentionsPrivacyConsent) {
      counter.value += 1;
      issues.push(
        makeV14SecurityIssue(
          `sec14-fp-${counter.value}`,
          'security-possible-browser-fingerprinting-script',
          '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
          'AA',
          'warning',
          'Script com possível técnica de browser fingerprinting sem aviso de privacidade',
          'Combinações de Canvas/AudioContext sem consentimento podem violar diretrizes de privacidade (LGPD).',
          'Documente a finalidade legítima na política de privacidade e solicite consentimento antes de coletar telemetria.',
          script,
          win,
          canvasFp ? 'canvas.getContext("2d") + toDataURL()' : 'AudioContext + createOscillator()',
        ),
      );
    }
  }

  // 3. <link rel="preload" as="script"> externo sem crossorigin
  for (const link of Array.from(doc.querySelectorAll('link[rel="preload"][as="script"][href]'))) {
    if (isInsideAuditorHost(link)) {
      continue;
    }
    const href = (link.getAttribute('href') || '').trim();
    if (!/^https?:\/\//i.test(href)) {
      continue;
    }
    try {
      const origin = new URL(href).origin;
      if (pageInfo.origin && origin === pageInfo.origin) {
        continue;
      }
      if (!link.hasAttribute('crossorigin')) {
        counter.value += 1;
        issues.push(
          makeV14SecurityIssue(
            `sec14-preload-${counter.value}`,
            'security-preload-script-missing-crossorigin-or-sri',
            '4.1.2 Nome, Função, Valor',
            'A',
            'warning',
            'Preload de script externo sem atributo crossorigin',
            'Sem crossorigin="anonymous", o preload pode gerar download duplicado ou impedir validação SRI.',
            'Adicione crossorigin="anonymous" (e integrity="sha384-..." quando suportado) na tag <link rel="preload">.',
            link,
            win,
          ),
        );
      }
    } catch {
      // Ignora URL malformada
    }
  }

  return issues;
}
