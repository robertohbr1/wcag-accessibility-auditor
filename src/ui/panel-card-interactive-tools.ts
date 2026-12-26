import { AuditIssue } from '../types/audit';
import {
  buildAnnotatedEvidenceSvgDataUrl,
  decodeEvidenceDataUrl,
  isSafeEvidenceImageDataUrl,
} from './evidence-capture';
import { buildSuggestedLiveDraft, hasAutoFixCandidate } from './live-fix-draft-builder';
import { computeInlineHtmlDiffTokens, type ApplyHtmlEditResult } from './live-html-preview';
import { copyTextWithFeedback, createUiElement } from './panel-filter-bar';
import { applyControlHint } from './panel-hints';
import type { IssueCardActionCallbacks } from './panel-issue-card';
import {
  appendCardContrastTunerControl,
  appendCardQuickFieldControl,
  renderOrUpdateVerificationBadge,
} from './panel-card-quick-tools';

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

/** Pausa após a última tecla antes de aplicar o rascunho na página (evita reflow a cada tecla). */
export const LIVE_EDIT_DEBOUNCE_MS = 400;

const STATUS_OK_COLOR = '#166534';
const STATUS_ERROR_COLOR = '#b91c1c';

function paintStatus(statusEl: HTMLElement, ok: boolean, message: string): void {
  statusEl.textContent = message;
  statusEl.style.color = ok ? STATUS_OK_COLOR : STATUS_ERROR_COLOR;
  statusEl.style.fontWeight = '600';
}

function describeApplyResult(result: ApplyHtmlEditResult): { ok: boolean; message: string } {
  if (!result.ok) {
    return { ok: false, message: `Erro: ${result.error}` };
  }
  return {
    ok: true,
    message:
      result.mode === 'css'
        ? 'CSS aplicado na página (pode afetar outros elementos correspondentes).'
        : 'Alteração aplicada na página.',
  };
}

/**
 * Renderiza o fluxo simplificado de correção ao vivo no card:
 * - `⚡ Corrigir` aplica a correção sugerida em 1 clique e vira `↩ Desfazer`;
 * - `✏️ Ajustar` abre o editor, que aplica automaticamente enquanto o usuário digita
 *   (pausa de {@link LIVE_EDIT_DEBOUNCE_MS} ms ou Ctrl+Enter para aplicar na hora).
 * Ocorrências sem correção confiável só exibem `✏️ Ajustar` e nada é aplicado antes da edição.
 */
export function appendCardLiveHtmlEditorControls(
  doc: Document,
  card: HTMLElement,
  actions: HTMLElement,
  issue: AuditIssue,
  callbacks: IssueCardActionCallbacks,
): void {
  const element = issue.elementRef;
  const applyEdit = callbacks.onApplyHtmlEdit;
  const restoreEdit = callbacks.onRestoreHtmlEdit;
  if (!element || !applyEdit || !restoreEdit) {
    return;
  }

  const isOpen = callbacks.openHtmlEditorIssueId === issue.id;
  const canAutoFix = hasAutoFixCandidate(issue);
  const isActive = (): boolean => Boolean(callbacks.isHtmlEditActive?.(issue.id));

  const quickBtn = createUiElement(doc, 'button', 'copy-btn');
  quickBtn.type = 'button';
  quickBtn.setAttribute('data-focus-key', `live-fix-quick-${issue.id}`);
  applyControlHint(quickBtn, 'card-live-fix-quick');
  const syncQuickButton = (): void => {
    const active = isActive();
    quickBtn.textContent = active ? '↩ Desfazer' : '⚡ Corrigir';
    quickBtn.classList.toggle('active-preview-btn', active);
    // Sem correção confiável, o botão só aparece para desfazer uma edição manual já aplicada.
    quickBtn.hidden = !active && !canAutoFix;
  };
  syncQuickButton();
  quickBtn.addEventListener('click', () => {
    if (isActive()) {
      restoreEdit(issue.id);
      syncQuickButton();
      return;
    }
    // Reaplica o último ajuste manual, se houver, permitindo alternar antes/depois rapidamente.
    const code =
      callbacks.getHtmlEditDraft?.(issue.id) ?? buildSuggestedLiveDraft(element, issue).draft;
    const result = applyEdit(issue.id, element, code);
    if (!result.ok) {
      callbacks.onAnnounce?.(`Não foi possível aplicar a correção: ${result.error}`);
    }
    syncQuickButton();
  });

  const toggleBtn = createUiElement(
    doc,
    'button',
    `copy-btn ${isOpen ? 'active-preview-btn' : ''}`,
    '✏️ HTML',
  );
  toggleBtn.type = 'button';
  toggleBtn.setAttribute('aria-expanded', String(isOpen));
  toggleBtn.setAttribute('data-focus-key', `html-editor-toggle-${issue.id}`);
  applyControlHint(toggleBtn, 'card-html-preview');
  toggleBtn.addEventListener('click', () => callbacks.onToggleHtmlEditor?.(issue.id));
  actions.append(quickBtn, toggleBtn);

  if (callbacks.onToggleIssueHighlight) {
    const isUnmarked = Boolean(callbacks.isIssueUnmarked?.(issue.id));
    const unmarkBtn = createUiElement(
      doc,
      'button',
      `copy-btn ${isUnmarked ? '' : 'active-preview-btn'}`,
      isUnmarked ? '🎯 Destacar' : '👁️ Desmarcar',
    );
    unmarkBtn.type = 'button';
    unmarkBtn.setAttribute('aria-pressed', String(!isUnmarked));
    unmarkBtn.setAttribute('data-focus-key', `toggle-unmark-${issue.id}`);
    applyControlHint(unmarkBtn, 'card-toggle-unmark');
    unmarkBtn.hidden = !isActive() && !isUnmarked && callbacks.activeIssueId !== issue.id;
    unmarkBtn.addEventListener('click', () =>
      callbacks.onToggleIssueHighlight?.(issue.id, element, issue.box),
    );
    actions.appendChild(unmarkBtn);
  }

  appendCardContrastTunerControl(doc, card, actions, issue, callbacks);
  appendCardQuickFieldControl(doc, card, issue, callbacks);
  renderOrUpdateVerificationBadge(
    doc,
    card,
    issue.id,
    callbacks.getLiveRuleVerification?.(issue.id),
  );

  if (!isOpen) {
    return;
  }

  const draftInfo = buildSuggestedLiveDraft(element, issue);
  const editor = createUiElement(doc, 'div', 'html-preview-editor');
  editor.appendChild(
    createUiElement(
      doc,
      'strong',
      'html-editor-header',
      draftInfo.kind === 'css' ? 'Ajustar CSS ao vivo' : 'Ajustar HTML ao vivo',
    ),
  );

  const helpId = `html-editor-help-${issue.id}`;
  const helpParts = [
    'Aplica sozinho na página ao parar de digitar (Ctrl+Enter aplica na hora). Use ↩ Desfazer para voltar ao original.',
  ];
  if (draftInfo.kind === 'css') {
    helpParts.push('O CSS entra como <style> temporário e pode afetar outros elementos iguais.');
  }
  if (draftInfo.confidence === 'manual') {
    helpParts.push(
      'Sugestão genérica: revise o trecho — ele só é aplicado depois que você editar.',
    );
  }
  const help = createUiElement(doc, 'div', 'card-desc', helpParts.join(' '));
  help.id = helpId;

  const textarea = createUiElement(doc, 'textarea', 'html-editor-textarea');
  textarea.rows = 4;
  textarea.setAttribute('aria-label', `Editor HTML/CSS ao vivo para ${issue.ruleId}`);
  textarea.setAttribute('aria-describedby', helpId);
  textarea.setAttribute('data-focus-key', `html-editor-input-${issue.id}`);
  textarea.value = callbacks.getHtmlEditDraft?.(issue.id) ?? draftInfo.draft;

  const statusEl = createUiElement(doc, 'div', 'card-desc');
  const persistedStatus = callbacks.getHtmlEditStatus?.(issue.id);
  if (persistedStatus) {
    paintStatus(statusEl, persistedStatus.ok, persistedStatus.message);
  }

  const diffPreview = createUiElement(doc, 'div', 'inline-diff-preview');
  diffPreview.setAttribute('aria-label', 'Prévia colorida das diferenças');
  const renderInlineDiff = (currentDraft: string): void => {
    diffPreview.textContent = '';
    const tokens = computeInlineHtmlDiffTokens(element.outerHTML, currentDraft);
    const hasDiff = tokens.some((t) => t.kind !== 'same');
    if (!hasDiff) {
      diffPreview.hidden = true;
      return;
    }
    diffPreview.hidden = false;
    for (const token of tokens.slice(0, 80)) {
      const node = createUiElement(
        doc,
        token.kind === 'added' ? 'ins' : token.kind === 'removed' ? 'del' : 'span',
        token.kind === 'added'
          ? 'diff-tok-added'
          : token.kind === 'removed'
            ? 'diff-tok-removed'
            : 'diff-tok-same',
        `${token.text} `,
      );
      diffPreview.appendChild(node);
    }
  };
  renderInlineDiff(textarea.value);

  let pendingTimer: ReturnType<typeof setTimeout> | undefined;
  const cancelPendingApply = (): void => {
    if (pendingTimer !== undefined) {
      clearTimeout(pendingTimer);
      pendingTimer = undefined;
    }
  };
  const applyFromEditor = (silent: boolean): ApplyHtmlEditResult | null => {
    cancelPendingApply();
    if (!textarea.isConnected) {
      return null;
    }
    const code = textarea.value;
    callbacks.onSetHtmlEditDraft?.(issue.id, code);
    if (!code.trim()) {
      paintStatus(statusEl, false, 'Editor vazio: nada foi aplicado.');
      return null;
    }
    const result = applyEdit(issue.id, element, code, { silent });
    const described = describeApplyResult(result);
    paintStatus(statusEl, described.ok, described.message);
    syncQuickButton();
    return result;
  };

  textarea.addEventListener('input', () => {
    callbacks.onSetHtmlEditDraft?.(issue.id, textarea.value);
    renderInlineDiff(textarea.value);
    cancelPendingApply();
    if (textarea.value.trim()) {
      paintStatus(statusEl, true, 'Aplicando alteração...');
    }
    pendingTimer = setTimeout(() => applyFromEditor(true), LIVE_EDIT_DEBOUNCE_MS);
  });
  textarea.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      applyFromEditor(false);
    }
  });

  const btnRow = createUiElement(doc, 'div', 'card-footer-actions');

  const resetBtn = createUiElement(doc, 'button', 'copy-btn', 'Voltar à sugestão');
  resetBtn.type = 'button';
  resetBtn.setAttribute('data-focus-key', `html-editor-reset-${issue.id}`);
  resetBtn.addEventListener('click', () => {
    const suggestion = buildSuggestedLiveDraft(element, issue);
    textarea.value = suggestion.draft;
    if (suggestion.confidence === 'auto') {
      applyFromEditor(true);
      return;
    }
    callbacks.onSetHtmlEditDraft?.(issue.id, suggestion.draft);
  });

  const originalBtn = createUiElement(doc, 'button', 'copy-btn', 'Partir do original');
  originalBtn.type = 'button';
  originalBtn.addEventListener('click', () => {
    // `elementRef` continua apontando para o nó original mesmo quando há prévia ativa.
    textarea.value = element.outerHTML;
    callbacks.onSetHtmlEditDraft?.(issue.id, textarea.value);
    textarea.focus();
  });

  const speakBtn = createUiElement(doc, 'button', 'copy-btn', '🔊 Ouvir alterado');
  speakBtn.type = 'button';
  speakBtn.addEventListener('click', () => {
    const result = applyFromEditor(true);
    if (result?.ok && result.primaryElement) {
      callbacks.onSpeakElement?.(result.primaryElement);
    }
  });

  const copyBtn = createUiElement(doc, 'button', 'copy-btn', 'Copiar');
  copyBtn.type = 'button';
  copyBtn.addEventListener('click', () =>
    copyTextWithFeedback(
      doc,
      copyBtn,
      textarea.value,
      'Copiar',
      'Trecho editado copiado para a área de transferência.',
      callbacks.onAnnounce,
    ),
  );

  btnRow.append(resetBtn, originalBtn);
  if (callbacks.onSpeakElement) {
    btnRow.appendChild(speakBtn);
  }
  btnRow.appendChild(copyBtn);
  editor.append(help, textarea, diffPreview, btnRow, statusEl);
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
