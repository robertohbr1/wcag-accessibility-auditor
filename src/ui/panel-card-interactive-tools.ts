import { AuditIssue } from '../types/audit';
import {
  buildAnnotatedEvidenceSvgDataUrl,
  decodeEvidenceDataUrl,
  isSafeEvidenceImageDataUrl,
} from './evidence-capture';
import { buildSuggestedLiveDraft } from './live-fix-draft-builder';
import { copyTextWithFeedback, createUiElement } from './panel-filter-bar';
import { applyControlHint } from './panel-hints';
import type { IssueCardActionCallbacks } from './panel-issue-card';

function downloadDataUrl(doc: Document, dataUrl: string, baseFilename: string): void {
  const decoded = decodeEvidenceDataUrl(dataUrl);
  if (!decoded) {
    return;
  }
  const mime =
    decoded.ext === 'svg'
      ? 'image/svg+xml'
      : decoded.ext === 'jpg'
        ? 'image/jpeg'
        : `image/${decoded.ext}`;
  const bufferCopy = new Uint8Array(decoded.bytes.byteLength);
  bufferCopy.set(decoded.bytes);
  const blob = new Blob([bufferCopy.buffer], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = doc.createElement('a');
  anchor.href = url;
  anchor.download = `${baseFilename}.${decoded.ext}`;
  anchor.style.display = 'none';
  doc.body.appendChild(anchor);
  anchor.click();
  doc.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Renderiza o botão `✏️ Testar HTML` e o editor inline para alterar e testar a sugestão HTML
 * diretamente na página auditada, com restauração e leitura em voz do resultado.
 */
export function appendCardLiveHtmlEditorControls(
  doc: Document,
  card: HTMLElement,
  actions: HTMLElement,
  issue: AuditIssue,
  callbacks: IssueCardActionCallbacks,
): void {
  if (!issue.elementRef || !callbacks.onApplyHtmlEdit || !callbacks.onRestoreHtmlEdit) {
    return;
  }

  const isActive = Boolean(callbacks.isHtmlEditActive?.(issue.id));
  const isOpen = callbacks.openHtmlEditorIssueId === issue.id;

  const toggleBtn = createUiElement(
    doc,
    'button',
    `copy-btn ${isActive ? 'active-preview-btn' : ''}`,
    isActive ? 'HTML aplicado' : 'Testar HTML',
  );
  toggleBtn.type = 'button';
  toggleBtn.setAttribute('aria-expanded', String(isOpen));
  toggleBtn.setAttribute('data-focus-key', `html-editor-toggle-${issue.id}`);
  applyControlHint(toggleBtn, 'card-html-preview');
  toggleBtn.addEventListener('click', () => callbacks.onToggleHtmlEditor?.(issue.id));
  actions.appendChild(toggleBtn);

  if (!isOpen) {
    return;
  }

  const draftInfo = buildSuggestedLiveDraft(issue.elementRef, issue);
  const editor = createUiElement(doc, 'div', 'html-preview-editor');
  const head = createUiElement(doc, 'div', 'html-editor-header');
  head.appendChild(
    createUiElement(
      doc,
      'strong',
      '',
      draftInfo.kind === 'css' ? 'Testar CSS ao vivo na página' : 'Testar HTML ao vivo na página',
    ),
  );

  const presetRow = createUiElement(doc, 'div', 'card-footer-actions');
  const useSuggestedBtn = createUiElement(doc, 'button', 'copy-btn', 'Usar sugestão');
  useSuggestedBtn.type = 'button';
  const useCurrentBtn = createUiElement(doc, 'button', 'copy-btn', 'Usar HTML atual');
  useCurrentBtn.type = 'button';
  presetRow.append(useSuggestedBtn, useCurrentBtn);
  head.appendChild(presetRow);

  const helperNote =
    draftInfo.kind === 'css'
      ? createUiElement(
          doc,
          'div',
          'card-desc',
          'Alteração CSS: será injetada como <style> temporário e pode atualizar outros elementos correspondentes na tela.',
        )
      : null;

  const textarea = createUiElement(doc, 'textarea', 'html-editor-textarea');
  textarea.rows = 4;
  textarea.setAttribute('aria-label', `Editor HTML/CSS ao vivo para ${issue.ruleId}`);
  textarea.setAttribute('data-focus-key', `html-editor-input-${issue.id}`);
  const initialDraft = callbacks.getHtmlEditDraft?.(issue.id) ?? draftInfo.draft;
  textarea.value = initialDraft;
  textarea.addEventListener('input', () =>
    callbacks.onSetHtmlEditDraft?.(issue.id, textarea.value),
  );

  useSuggestedBtn.addEventListener('click', () => {
    const draft = buildSuggestedLiveDraft(issue.elementRef!, issue).draft;
    textarea.value = draft;
    callbacks.onSetHtmlEditDraft?.(issue.id, draft);
  });
  useCurrentBtn.addEventListener('click', () => {
    const draft = issue.elementRef!.outerHTML;
    textarea.value = draft;
    callbacks.onSetHtmlEditDraft?.(issue.id, draft);
  });

  const statusEl = createUiElement(doc, 'div', 'card-desc');
  const persistedStatus = callbacks.getHtmlEditStatus?.(issue.id);
  if (persistedStatus) {
    statusEl.textContent = persistedStatus.message;
    statusEl.style.color = persistedStatus.ok ? '#166534' : '#b91c1c';
    statusEl.style.fontWeight = '600';
  }
  const btnRow = createUiElement(doc, 'div', 'card-footer-actions');

  const applyBtn = createUiElement(doc, 'button', 'action-btn', 'Aplicar na página');
  applyBtn.type = 'button';
  applyBtn.setAttribute('data-focus-key', `html-editor-apply-${issue.id}`);
  applyBtn.addEventListener('click', () => {
    callbacks.onSetHtmlEditDraft?.(issue.id, textarea.value);
    const result = callbacks.onApplyHtmlEdit?.(issue.id, issue.elementRef!, textarea.value);
    if (result && !result.ok) {
      statusEl.textContent = `Erro: ${result.error}`;
      statusEl.style.color = '#b91c1c';
      statusEl.style.fontWeight = '600';
      return;
    }
    statusEl.textContent =
      result?.mode === 'css'
        ? 'CSS aplicado temporariamente na página (pode afetar outros elementos correspondentes).'
        : 'Alteração aplicada temporariamente na página.';
    statusEl.style.color = '#166534';
    statusEl.style.fontWeight = '600';
  });

  const btnSpeakModified = createUiElement(doc, 'button', 'copy-btn', '🔊 Ouvir alterado');
  btnSpeakModified.type = 'button';
  btnSpeakModified.addEventListener('click', () => {
    callbacks.onSetHtmlEditDraft?.(issue.id, textarea.value);
    const result = callbacks.onApplyHtmlEdit?.(issue.id, issue.elementRef!, textarea.value);
    if (result && result.ok && result.primaryElement) {
      callbacks.onSpeakElement?.(result.primaryElement);
    } else if (result && !result.ok) {
      statusEl.textContent = `Erro: ${result.error}`;
      statusEl.style.color = '#b91c1c';
      statusEl.style.fontWeight = '600';
    }
  });

  const restoreBtn = createUiElement(doc, 'button', 'copy-btn', 'Restaurar original');
  restoreBtn.type = 'button';
  restoreBtn.disabled = !isActive;
  restoreBtn.addEventListener('click', () => callbacks.onRestoreHtmlEdit?.(issue.id));

  const copyBtn = createUiElement(doc, 'button', 'copy-btn', 'Copiar HTML');
  copyBtn.type = 'button';
  copyBtn.addEventListener('click', () =>
    copyTextWithFeedback(
      doc,
      copyBtn,
      textarea.value,
      'Copiar HTML',
      'HTML editado copiado para a área de transferência.',
      callbacks.onAnnounce,
    ),
  );

  btnRow.append(applyBtn, btnSpeakModified, restoreBtn, copyBtn);
  if (helperNote) {
    editor.append(head, helperNote, textarea, btnRow, statusEl);
  } else {
    editor.append(head, textarea, btnRow, statusEl);
  }
  card.appendChild(editor);
}

/**
 * Renderiza o controle de evidência visual no card (geração de cartão SVG anotado,
 * anexo de imagem PNG/JPG/WebP e prévia em miniatura com download/remoção).
 */
export function appendCardEvidenceControls(
  doc: Document,
  card: HTMLElement,
  actions: HTMLElement,
  issue: AuditIssue,
  pageUrl: string,
  callbacks: IssueCardActionCallbacks,
): void {
  if (!callbacks.onSetIssueScreenshot) {
    return;
  }

  const currentDataUrl = callbacks.getIssueScreenshot?.(issue.id) ?? issue.screenshotDataUrl;
  const fileInput = createUiElement(doc, 'input');
  fileInput.type = 'file';
  fileInput.accept = 'image/png,image/jpeg,image/webp,image/svg+xml';
  fileInput.style.display = 'none';
  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    if (!file) {
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (isSafeEvidenceImageDataUrl(result)) {
        callbacks.onSetIssueScreenshot?.(issue.id, result);
      } else {
        callbacks.onAnnounce?.('Formato de imagem inválido para evidência.');
      }
    };
    reader.readAsDataURL(file);
    fileInput.value = '';
  });

  const evidenceBtn = createUiElement(
    doc,
    'button',
    `copy-btn ${currentDataUrl ? 'active-preview-btn' : ''}`,
    currentDataUrl ? 'Evidência ✓' : 'Evidência',
  );
  evidenceBtn.type = 'button';
  evidenceBtn.setAttribute('data-focus-key', `evidence-btn-${issue.id}`);
  applyControlHint(evidenceBtn, 'card-capture-evidence');
  evidenceBtn.addEventListener('click', () => {
    const svgUrl = buildAnnotatedEvidenceSvgDataUrl(issue, pageUrl);
    callbacks.onSetIssueScreenshot?.(issue.id, svgUrl);
  });

  const attachBtn = createUiElement(doc, 'button', 'copy-btn', 'Anexar print');
  attachBtn.type = 'button';
  attachBtn.setAttribute('aria-label', `Anexar print de evidência para ${issue.ruleId}`);
  attachBtn.addEventListener('click', () => fileInput.click());

  actions.append(evidenceBtn, attachBtn, fileInput);

  if (currentDataUrl && isSafeEvidenceImageDataUrl(currentDataUrl)) {
    const previewBox = createUiElement(doc, 'div', 'evidence-preview-box');
    const img = createUiElement(doc, 'img', 'evidence-thumb');
    img.src = currentDataUrl;
    img.alt = `Evidência visual de ${issue.title}`;
    const metaRow = createUiElement(doc, 'div', 'card-footer-actions');

    const dlBtn = createUiElement(doc, 'button', 'copy-btn', 'Baixar evidência');
    dlBtn.type = 'button';
    dlBtn.addEventListener('click', () => {
      const safeName = issue.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48) || 'evidencia';
      downloadDataUrl(doc, currentDataUrl, `evidencia-${safeName}`);
    });

    const removeBtn = createUiElement(doc, 'button', 'copy-btn', 'Remover evidência');
    removeBtn.type = 'button';
    removeBtn.addEventListener('click', () => callbacks.onSetIssueScreenshot?.(issue.id, null));

    metaRow.append(dlBtn, removeBtn);
    previewBox.append(img, metaRow);
    card.appendChild(previewBox);
  }
}
