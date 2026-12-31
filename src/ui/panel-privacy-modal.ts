import {
  formatThirdPartyPrivacyMarkdown,
  type ThirdPartyPrivacyReport,
} from '../analyzers/third-party-privacy-analyzer';
import { copyTextWithFeedback, createUiElement } from './panel-filter-bar';

/**
 * Renderiza o modal "Mapa de Terceiros & Privacidade (LGPD)" listando domínios externos,
 * ausência de SRI, possíveis pixels de rastreio e apenas os NOMES de cookies JS (sem valores).
 */
export function buildThirdPartyPrivacyModal(
  doc: Document,
  report: ThirdPartyPrivacyReport,
  onClose: () => void,
  onAnnounce?: (message: string) => void,
): HTMLElement {
  const modal = createUiElement(doc, 'section', 'calibrator-modal privacy-modal');
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-label', 'Mapa de Terceiros e Privacidade (LGPD)');

  const hdr = createUiElement(doc, 'div', 'comparison-header');
  hdr.appendChild(
    createUiElement(
      doc,
      'strong',
      '',
      `🌐 Terceiros & LGPD (${report.totalExternalDomains} domínio(s) · ${report.totalMissingSri} sem SRI)`,
    ),
  );
  const actions = createUiElement(doc, 'div', 'card-meta-right');
  const copyBtn = createUiElement(doc, 'button', 'copy-btn', '📋 Copiar (MD)');
  copyBtn.type = 'button';
  copyBtn.addEventListener('click', () =>
    copyTextWithFeedback(
      doc,
      copyBtn,
      formatThirdPartyPrivacyMarkdown(report),
      '📋 Copiar (MD)',
      'Mapa de terceiros e privacidade copiado em Markdown.',
      onAnnounce,
    ),
  );
  const closeBtn = createUiElement(doc, 'button', 'copy-btn', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Fechar mapa de terceiros e privacidade');
  closeBtn.addEventListener('click', onClose);
  actions.append(copyBtn, closeBtn);
  hdr.appendChild(actions);
  modal.appendChild(hdr);

  const summary = createUiElement(doc, 'p', 'card-desc');
  summary.textContent =
    `Banner de consentimento: ${report.hasConsentBanner ? 'detectado' : 'não detectado'} · ` +
    `Pixels suspeitos (≤2×2px): ${report.totalTrackingPixels} · ` +
    `Cookies JS (somente nomes): ${report.accessibleCookieNames.length}`;
  modal.appendChild(summary);

  if (report.accessibleCookieNames.length > 0) {
    const cookieBox = createUiElement(doc, 'div', 'gallery-item');
    cookieBox.appendChild(
      createUiElement(doc, 'strong', '', 'Cookies acessíveis via JS (nomes): '),
    );
    cookieBox.appendChild(doc.createTextNode(report.accessibleCookieNames.join(', ')));
    modal.appendChild(cookieBox);
  }

  if (report.domains.length === 0) {
    modal.appendChild(
      createUiElement(doc, 'p', 'card-desc', 'Nenhum domínio externo detectado nesta página.'),
    );
    return modal;
  }

  const table = createUiElement(doc, 'table', 'privacy-modal-table');
  const thead = doc.createElement('thead');
  const headRow = doc.createElement('tr');
  for (const label of ['Domínio', 'Scripts', 'CSS', 'Iframes', 'Pixels', 'Sem SRI']) {
    const th = doc.createElement('th');
    th.scope = 'col';
    th.textContent = label;
    headRow.appendChild(th);
  }
  thead.appendChild(headRow);
  table.appendChild(thead);

  const tbody = doc.createElement('tbody');
  for (const d of report.domains) {
    const tr = doc.createElement('tr');
    const vals = [
      d.hostname,
      String(d.scriptCount),
      String(d.stylesheetCount),
      String(d.iframeCount),
      String(d.pixelCount),
      String(d.missingSriCount),
    ];
    vals.forEach((v, idx) => {
      const cell = idx === 0 ? doc.createElement('th') : doc.createElement('td');
      if (idx === 0) {
        (cell as HTMLTableCellElement).scope = 'row';
      }
      cell.textContent = v;
      tr.appendChild(cell);
    });
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  modal.appendChild(table);
  return modal;
}
