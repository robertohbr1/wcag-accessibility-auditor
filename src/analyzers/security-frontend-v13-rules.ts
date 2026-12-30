import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isInsideAuditorHost,
} from '../dom/element-inspector';
import { AuditIssue, IssueSeverity } from '../types/audit';
import { redactSensitiveSnippet } from '../utils/secret-masking';

const SENSITIVE_ALLOW_FEATURES_RE =
  /\b(camera|microphone|geolocation|payment|clipboard-read|clipboard-write|display-capture)\b([^;]*)/gi;
const UNSAFE_ACCEPT_TOKEN_RE =
  /(?:^|,)\s*(\.html?|\.svg|\.m?js|\.exe|\.bat|\.sh|\.php|text\/html|image\/svg\+xml|application\/javascript)\s*(?:$|,)/i;
const OTP_SIGNAL_RE =
  /\b(otp|2fa|mfa|totp|codigo[-_]?verif|verification[-_]?code|token[-_]?sms)\b/i;

function makeV13SecurityIssue(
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
 * Executa as 5 novas verificações de segurança frontend e privacidade (v13.0) no DOM.
 */
export function analyzeV13SecurityFrontendRules(
  doc: Document,
  win: Window,
  pageInfo: { href: string; origin: string; isHttps: boolean },
  counter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  // 1. <iframe allow="..."> excessivo
  for (const iframe of Array.from(doc.querySelectorAll('iframe'))) {
    if (isInsideAuditorHost(iframe)) {
      continue;
    }
    const allow = (iframe.getAttribute('allow') || '').trim();
    if (!allow) {
      continue;
    }
    const flagged: string[] = [];
    for (const match of allow.matchAll(SENSITIVE_ALLOW_FEATURES_RE)) {
      const feature = (match[1] || '').toLowerCase();
      const rest = (match[2] || '').trim().toLowerCase();
      if (!rest || rest.includes('*') || /^https?:\/\//i.test(rest)) {
        flagged.push(feature);
      }
    }
    if (flagged.length > 0) {
      counter.value += 1;
      issues.push(
        makeV13SecurityIssue(
          `sec13-iframe-allow-${counter.value}`,
          'security-iframe-excessive-allow-permissions',
          '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
          'AA',
          'warning',
          `Iframe libera permissões sensíveis (${flagged.join(', ')}) sem restrição estrita`,
          'O atributo allow concede acesso a APIs sensíveis do dispositivo para o conteúdo embutido.',
          'Restrinja ao mínimo necessário (ex.: allow="camera \'self\'") ou remova permissões não utilizadas.',
          iframe,
          win,
        ),
      );
    }
  }

  // 2. Conteúdo misto passivo (http:// em img/audio/video/source em página HTTPS)
  if (pageInfo.isHttps) {
    for (const media of Array.from(
      doc.querySelectorAll('img[src], audio[src], video[src], source[src]'),
    )) {
      if (isInsideAuditorHost(media)) {
        continue;
      }
      const src = (media.getAttribute('src') || '').trim();
      if (/^http:\/\/(?!localhost(?::|\/|$)|127\.0\.0\.1(?::|\/|$))/i.test(src)) {
        counter.value += 1;
        issues.push(
          makeV13SecurityIssue(
            `sec13-mixed-passive-${counter.value}`,
            'security-mixed-passive-content',
            '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
            'AA',
            'warning',
            `Mídia <${media.tagName.toLowerCase()}> carregada via HTTP em página HTTPS`,
            'Conteúdo misto passivo pode expor metadados de navegação e gerar alertas de segurança no navegador.',
            'Migre a URL do recurso para https:// ou hospede na mesma origem.',
            media,
            win,
          ),
        );
      }
    }
  }

  // 3. Upload <input type="file"> aceitando tipos executáveis / HTML / SVG
  for (const input of Array.from(doc.querySelectorAll('input[type="file"][accept]'))) {
    if (isInsideAuditorHost(input)) {
      continue;
    }
    const accept = (input.getAttribute('accept') || '').trim();
    const hit = accept.match(UNSAFE_ACCEPT_TOKEN_RE);
    if (hit?.[1]) {
      counter.value += 1;
      issues.push(
        makeV13SecurityIssue(
          `sec13-file-accept-${counter.value}`,
          'security-unsafe-file-upload-accept',
          '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
          'AA',
          'warning',
          `Upload de arquivo permite extensão/MIME de alto risco (${hit[1]})`,
          'Aceitar arquivos HTML, SVG ou executáveis pode habilitar XSS armazenado ou distribuição de malware se servidos diretamente.',
          'Restrinja accept a formatos seguros (ex.: .pdf,.png,.jpg) e valide MIME/conteúdo no servidor.',
          input,
          win,
        ),
      );
    }
  }

  // 4. Campo OTP / 2FA sem autocomplete="one-time-code"
  for (const input of Array.from(doc.querySelectorAll('input'))) {
    if (isInsideAuditorHost(input)) {
      continue;
    }
    const type = (input.getAttribute('type') || 'text').toLowerCase();
    if (
      type === 'hidden' ||
      type === 'submit' ||
      type === 'button' ||
      type === 'checkbox' ||
      type === 'radio'
    ) {
      continue;
    }
    const sig = `${input.getAttribute('name') || ''} ${input.getAttribute('id') || ''} ${input.getAttribute('aria-label') || ''} ${input.getAttribute('placeholder') || ''}`;
    if (!OTP_SIGNAL_RE.test(sig)) {
      continue;
    }
    const ac = (input.getAttribute('autocomplete') || '').trim().toLowerCase();
    if (ac !== 'one-time-code') {
      counter.value += 1;
      issues.push(
        makeV13SecurityIssue(
          `sec13-otp-${counter.value}`,
          'security-otp-input-missing-safeguards',
          '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
          'AA',
          'warning',
          'Campo de código OTP/2FA sem autocomplete="one-time-code"',
          'Sem autocomplete="one-time-code", navegadores podem salvar códigos temporários no histórico de autopreenchimento ou prejudicar leitores/teclados móveis.',
          'Defina autocomplete="one-time-code" e inputmode="numeric" no campo de verificação.',
          input,
          win,
        ),
      );
    }
  }

  // 5. URLs data:text/html ou blob: sem sandbox restritivo
  for (const link of Array.from(doc.querySelectorAll('a[href]'))) {
    if (isInsideAuditorHost(link)) {
      continue;
    }
    const href = (link.getAttribute('href') || '').trim();
    if (/^data:text\/html/i.test(href)) {
      counter.value += 1;
      issues.push(
        makeV13SecurityIssue(
          `sec13-data-link-${counter.value}`,
          'security-dangerous-data-or-blob-url',
          '2.4.4 Finalidade do Link (Em Contexto)',
          'A',
          'error',
          'Link utiliza URL data:text/html (risco de XSS)',
          'Links com data:text/html podem executar markup/scripts arbitrários em contextos vulneráveis.',
          'Substitua por uma rota HTTPS legítima ou arquivo seguro servido com Content-Disposition: attachment.',
          link,
          win,
        ),
      );
    }
  }

  for (const iframe of Array.from(doc.querySelectorAll('iframe[src]'))) {
    if (isInsideAuditorHost(iframe)) {
      continue;
    }
    const src = (iframe.getAttribute('src') || '').trim();
    if (!/^(?:data:text\/html|blob:)/i.test(src)) {
      continue;
    }
    const sandbox = iframe.getAttribute('sandbox');
    const isUnsafeSandbox =
      sandbox === null || (/allow-scripts/i.test(sandbox) && /allow-same-origin/i.test(sandbox));
    if (isUnsafeSandbox) {
      counter.value += 1;
      issues.push(
        makeV13SecurityIssue(
          `sec13-data-iframe-${counter.value}`,
          'security-dangerous-data-or-blob-url',
          '2.4.4 Finalidade do Link (Em Contexto)',
          'A',
          'error',
          'Iframe carrega URL data:text/html ou blob: sem sandbox restritivo',
          'Conteúdo dinâmico HTML/blob em iframe sem sandbox adequado pode executar scripts com privilégios indevidos.',
          'Adicione sandbox="" (ou sem combinar allow-scripts com allow-same-origin).',
          iframe,
          win,
        ),
      );
    }
  }

  return issues;
}
