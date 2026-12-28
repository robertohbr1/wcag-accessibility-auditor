import type { SuppressionCalibrationReport } from '../analyzers/suppression-calibrator';
import { triggerReportDownload } from '../exporters/report-basic-exporters';
import { copyTextWithFeedback, createUiElement } from './panel-filter-bar';

/**
 * Renderiza o modal de calibração de falsos positivos exibindo o ranking de regras suprimidas
 * e permitindo copiar/baixar o `.a11yrc.json` sugerido.
 */
export function buildSuppressionCalibratorModal(
  doc: Document,
  calibration: SuppressionCalibrationReport,
  onClose: () => void,
  onAnnounce?: (msg: string) => void,
): HTMLElement {
  const backdrop = createUiElement(doc, 'div', 'shortcuts-modal-backdrop calibrator-backdrop');
  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) {
      onClose();
    }
  });

  const modal = createUiElement(doc, 'div', 'shortcuts-modal calibrator-modal');
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', 'Calibração de Falsos Positivos');

  const header = createUiElement(doc, 'div', 'shortcuts-modal-header');
  header.appendChild(
    createUiElement(doc, 'h3', '', 'Calibração de Falsos Positivos (.a11yrc.json)'),
  );
  const closeBtn = createUiElement(doc, 'button', 'icon-btn', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Fechar calibração');
  closeBtn.setAttribute('data-focus-key', 'calibrator-close');
  closeBtn.addEventListener('click', onClose);
  header.appendChild(closeBtn);
  modal.appendChild(header);

  const summary = createUiElement(
    doc,
    'p',
    'card-desc',
    `${calibration.totalSuppressions} supressão(ões) em ${calibration.uniqueRules} regra(s) · ${calibration.suggestedIgnoredRuleIds.length} candidata(s) a ignoredRuleIds (limiar ≥ ${calibration.ignoreThreshold}×).`,
  );
  modal.appendChild(summary);

  if (calibration.entries.length === 0) {
    modal.appendChild(
      createUiElement(
        doc,
        'div',
        'empty-state',
        'Nenhuma supressão registrada nesta rota ainda. Descarte falsos positivos nos cards para calibrar o projeto.',
      ),
    );
  } else {
    const list = createUiElement(doc, 'div', 'calibrator-list');
    for (const entry of calibration.entries) {
      const row = createUiElement(
        doc,
        'div',
        `calibrator-row calibrator-rec-${entry.recommendation}`,
      );
      const top = createUiElement(doc, 'div', 'calibrator-row-top');
      top.append(
        createUiElement(doc, 'code', '', entry.ruleId),
        createUiElement(doc, 'span', 'pill pill-count', `${entry.count}×`),
      );
      row.append(top, createUiElement(doc, 'div', 'card-desc', entry.message));
      list.appendChild(row);
    }
    modal.appendChild(list);

    const preview = createUiElement(
      doc,
      'textarea',
      'calibrator-json-preview',
    ) as HTMLTextAreaElement;
    preview.readOnly = true;
    preview.value = calibration.a11yRcJson;
    preview.setAttribute('aria-label', 'Prévia do arquivo .a11yrc.json');
    modal.appendChild(preview);

    const actions = createUiElement(doc, 'div', 'calibrator-actions');
    const copyBtn = createUiElement(doc, 'button', 'copy-btn', 'Copiar .a11yrc.json');
    copyBtn.type = 'button';
    copyBtn.addEventListener('click', () => {
      copyTextWithFeedback(
        doc,
        copyBtn,
        calibration.a11yRcJson,
        'Copiar .a11yrc.json',
        'Configuração .a11yrc.json copiada.',
        onAnnounce,
      );
    });
    const downloadBtn = createUiElement(doc, 'button', 'action-btn', 'Baixar .a11yrc.json');
    downloadBtn.type = 'button';
    downloadBtn.addEventListener('click', () => {
      triggerReportDownload(
        '.a11yrc.json',
        calibration.a11yRcJson,
        'application/json;charset=utf-8',
        doc,
      );
      onAnnounce?.('Arquivo .a11yrc.json baixado.');
    });
    actions.append(copyBtn, downloadBtn);
    modal.appendChild(actions);
  }

  backdrop.appendChild(modal);
  return backdrop;
}
