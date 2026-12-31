import type { AuditIssue } from '../types/audit';
import { copyTextWithFeedback, createUiElement } from './panel-filter-bar';
import { applyRawHint } from './panel-hints';

export interface SecurityXraySummary {
  isHttps: boolean;
  sensitiveFormsCount: number;
  externalScriptsWithoutSri: number;
  iframesWithoutSandbox: number;
  sensitiveDataAttrsCount: number;
  jsAccessibleCookiesCount: number;
  securityErrors: number;
  securityWarnings: number;
  owaspChecklistMarkdown: string;
}

/**
 * Consolida um diagnóstico rápido de segurança frontend da página atual
 * sem expor valores sensíveis ou tokens brutos.
 */
export function buildSecurityXraySummary(
  doc: Document,
  win: Window,
  issues: ReadonlyArray<AuditIssue>,
): SecurityXraySummary {
  const href = win.location?.href || doc.location?.href || '';
  const isHttps = /^https:\/\//i.test(href);
  const sensitiveFormsCount = Array.from(doc.querySelectorAll('form')).filter((form) =>
    Boolean(
      form.querySelector('input[type="password"], input[name*="cpf" i], input[name*="email" i]'),
    ),
  ).length;
  const externalScriptsWithoutSri = Array.from(doc.querySelectorAll('script[src]')).filter((s) => {
    const src = (s.getAttribute('src') || '').trim();
    return /^https?:\/\//i.test(src) && !s.getAttribute('integrity');
  }).length;
  const iframesWithoutSandbox = Array.from(doc.querySelectorAll('iframe')).filter(
    (f) => !f.hasAttribute('sandbox'),
  ).length;

  let sensitiveDataAttrsCount = 0;
  for (const el of Array.from(doc.querySelectorAll('*'))) {
    for (const attr of Array.from(el.attributes)) {
      if (
        /^data-.*(?:api[-_]?key|token|secret|password|senha|jwt|private[-_]?key|auth)/i.test(
          attr.name,
        ) &&
        (attr.value || '').trim().length >= 6
      ) {
        sensitiveDataAttrsCount += 1;
      }
    }
  }

  let jsAccessibleCookiesCount = 0;
  try {
    jsAccessibleCookiesCount = (doc.cookie || '')
      .split(';')
      .map((c) => c.trim())
      .filter(Boolean).length;
  } catch {
    jsAccessibleCookiesCount = 0;
  }

  const securityIssues = issues.filter((i) => i.category === 'security');
  const securityErrors = securityIssues.filter((i) => i.severity === 'error').length;
  const securityWarnings = securityIssues.length - securityErrors;

  const lines = [
    '# Raio-X de Segurança Frontend (OWASP / LGPD)',
    `- Protocolo HTTPS: ${isHttps ? 'OK (HTTPS)' : 'Atenção (HTTP / local)'}`,
    `- Formulários sensíveis detectados: ${sensitiveFormsCount}`,
    `- Scripts externos sem SRI (integrity): ${externalScriptsWithoutSri}`,
    `- Iframes sem sandbox: ${iframesWithoutSandbox}`,
    `- Atributos data-* com possível credencial: ${sensitiveDataAttrsCount} (valores mascarados)`,
    `- Cookies legíveis por JS: ${jsAccessibleCookiesCount} (somente contagem)`,
    `- Alertas de segurança no relatório: ${securityErrors} erro(s), ${securityWarnings} aviso(s)`,
  ];

  return {
    isHttps,
    sensitiveFormsCount,
    externalScriptsWithoutSri,
    iframesWithoutSandbox,
    sensitiveDataAttrsCount,
    jsAccessibleCookiesCount,
    securityErrors,
    securityWarnings,
    owaspChecklistMarkdown: lines.join('\n'),
  };
}

/**
 * Renderiza o modal "Raio-X de Segurança" com botão para filtrar diretamente a categoria
 * `security` na aba Problemas e botão para copiar checklist OWASP mascarado.
 */
export function buildSecurityXrayModal(
  doc: Document,
  summary: SecurityXraySummary,
  onClose: () => void,
  onFilterSecurity: () => void,
  onAnnounce?: (message: string) => void,
): HTMLElement {
  const modal = createUiElement(doc, 'section', 'calibrator-modal security-xray-modal');
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-label', 'Raio-X de Segurança Frontend');

  const hdr = createUiElement(doc, 'div', 'comparison-header');
  hdr.appendChild(createUiElement(doc, 'strong', '', '🛡️ Raio-X de Segurança (OWASP / LGPD)'));
  const closeBtn = createUiElement(doc, 'button', 'copy-btn', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Fechar Raio-X de Segurança');
  applyRawHint(closeBtn, 'Fechar Raio-X', 'Fecha o painel resumo de segurança e retorna o foco.');
  closeBtn.addEventListener('click', onClose);
  hdr.appendChild(closeBtn);
  modal.appendChild(hdr);

  const table = createUiElement(doc, 'table', 'privacy-modal-table');
  const tbody = createUiElement(doc, 'tbody', '');
  const rows: ReadonlyArray<[string, string, boolean]> = [
    ['Protocolo da página', summary.isHttps ? 'HTTPS ✓' : 'Não-HTTPS', summary.isHttps],
    ['Formulários sensíveis', String(summary.sensitiveFormsCount), true],
    [
      'Scripts externos sem SRI',
      String(summary.externalScriptsWithoutSri),
      summary.externalScriptsWithoutSri === 0,
    ],
    [
      'Iframes sem sandbox',
      String(summary.iframesWithoutSandbox),
      summary.iframesWithoutSandbox === 0,
    ],
    [
      'Atributos data-* sensíveis',
      String(summary.sensitiveDataAttrsCount),
      summary.sensitiveDataAttrsCount === 0,
    ],
    [
      'Cookies acessíveis por JS',
      String(summary.jsAccessibleCookiesCount),
      summary.jsAccessibleCookiesCount === 0,
    ],
    [
      'Achados no relatório',
      `${summary.securityErrors} erro(s) · ${summary.securityWarnings} aviso(s)`,
      summary.securityErrors === 0,
    ],
  ];
  for (const [label, value, ok] of rows) {
    const tr = createUiElement(doc, 'tr', '');
    tr.appendChild(createUiElement(doc, 'th', '', label));
    const td = createUiElement(doc, 'td', ok ? '' : 'accname-conflict-line', value);
    tr.appendChild(td);
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  modal.appendChild(table);

  const actions = createUiElement(doc, 'div', 'calibrator-actions');
  const filterBtn = createUiElement(doc, 'button', 'copy-btn', '🛡️ Filtrar Segurança');
  filterBtn.type = 'button';
  applyRawHint(
    filterBtn,
    'Filtrar Segurança',
    'Fecha o resumo e exibe na aba Problemas apenas os alertas de segurança frontend e HTTP.',
  );
  filterBtn.addEventListener('click', () => {
    onClose();
    onFilterSecurity();
  });

  const copyBtn = createUiElement(doc, 'button', 'copy-btn', '📋 Copiar Checklist OWASP');
  copyBtn.type = 'button';
  applyRawHint(
    copyBtn,
    'Copiar Checklist OWASP',
    'Copia o resumo de segurança em Markdown com valores sensíveis mascarados.',
  );
  copyBtn.addEventListener('click', () =>
    copyTextWithFeedback(
      doc,
      copyBtn,
      summary.owaspChecklistMarkdown,
      '📋 Copiar Checklist OWASP',
      'Checklist OWASP copiado com sucesso.',
      onAnnounce,
    ),
  );

  actions.append(filterBtn, copyBtn);
  modal.appendChild(actions);
  return modal;
}
