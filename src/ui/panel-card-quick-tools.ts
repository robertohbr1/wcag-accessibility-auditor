import { AuditIssue } from '../types/audit';
import {
  adjustHexLightness,
  buildContrastCssRule,
  buildScrimCssRule,
  evaluateLiveContrastPair,
  evaluateScrimContrast,
  isContrastTunerRule,
  readElementInitialContrastState,
  suggestTunedColorForLevel,
} from './live-contrast-tuner';
import { buildSuggestedLiveDraft } from './live-fix-draft-builder';
import {
  buildHtmlFromQuickFieldValue,
  getQuickFieldSpecForRule,
  readQuickFieldValue,
  resolveQuickFieldSuggestions,
} from './live-quick-fields';
import type { LiveRuleVerificationResult } from './live-rule-verifier';
import { createUiElement } from './panel-filter-bar';
import type { IssueCardActionCallbacks } from './panel-issue-card';

const QUICK_FIELD_DEBOUNCE_MS = 350;

/**
 * Atualiza (ou cria) o badge de revalidação instantânea da regra dentro do card,
 * sem precisar re-renderizar o painel inteiro.
 */
export function renderOrUpdateVerificationBadge(
  doc: Document,
  card: HTMLElement,
  issueId: string,
  result: LiveRuleVerificationResult | undefined,
): void {
  const existing = card.querySelector(
    `[data-verification-badge="${issueId}"]`,
  ) as HTMLElement | null;
  if (!result) {
    existing?.remove();
    return;
  }
  const badge = existing ?? createUiElement(doc, 'span', 'pill');
  badge.setAttribute('data-verification-badge', issueId);
  badge.setAttribute('role', 'status');
  badge.className = `pill ${result.passed ? 'pill-live-pass' : 'pill-live-fail'}`;
  badge.textContent = result.passed ? '✓ Passou na regra' : '✗ Ainda falha';
  badge.title = result.message;
  if (!existing) {
    const metaBadges = card.querySelector('.card-meta-badges');
    if (metaBadges) {
      metaBadges.appendChild(badge);
    } else {
      card.insertBefore(badge, card.firstChild);
    }
  }
}

/**
 * Renderiza um campo rápido direto no card para regras simples (`alt`, `aria-label`,
 * `title`, `lang`, `<title>`, texto de link/heading, `autocomplete` e `<label>`).
 */
export function appendCardQuickFieldControl(
  doc: Document,
  card: HTMLElement,
  issue: AuditIssue,
  callbacks: IssueCardActionCallbacks,
): void {
  const element = issue.elementRef;
  const applyEdit = callbacks.onApplyHtmlEdit;
  if (!element || !applyEdit) {
    return;
  }
  const spec = getQuickFieldSpecForRule(issue.ruleId);
  if (!spec) {
    return;
  }

  const row = createUiElement(doc, 'div', 'quick-field-row');
  const inputId = `quick-field-${issue.id}`;
  const label = createUiElement(doc, 'label', 'quick-field-label', spec.label);
  label.htmlFor = inputId;

  const input = createUiElement(doc, 'input', 'quick-field-input');
  input.id = inputId;
  input.type = 'text';
  input.placeholder = spec.placeholder;
  input.setAttribute('data-focus-key', `quick-field-${issue.id}`);

  const initialDraft =
    callbacks.getHtmlEditDraft?.(issue.id) ?? buildSuggestedLiveDraft(element, issue).draft;
  input.value = readQuickFieldValue(element, spec, initialDraft);

  const feedback = createUiElement(doc, 'span', 'quick-field-status');
  let timer: ReturnType<typeof setTimeout> | undefined;

  const applyValue = (rawVal: string, silent: boolean): void => {
    if (timer !== undefined) {
      clearTimeout(timer);
      timer = undefined;
    }
    if (!input.isConnected) {
      return;
    }
    const trimmed = rawVal.trim();
    if (!trimmed && !spec.allowEmpty) {
      feedback.textContent = 'Preencha um valor.';
      return;
    }
    const html = buildHtmlFromQuickFieldValue(
      element,
      spec,
      spec.allowEmpty ? rawVal : trimmed,
      issue.ruleId,
    );
    const res = applyEdit(issue.id, element, html, { silent });
    if (res.ok) {
      feedback.textContent = 'Aplicado';
      const verified = callbacks.getLiveRuleVerification?.(issue.id);
      if (verified) {
        renderOrUpdateVerificationBadge(doc, card, issue.id, verified);
      }
    } else {
      feedback.textContent = `Erro: ${res.error}`;
    }
  };

  input.addEventListener('input', () => {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
    feedback.textContent = 'Aplicando...';
    timer = setTimeout(() => applyValue(input.value, true), QUICK_FIELD_DEBOUNCE_MS);
  });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      applyValue(input.value, false);
    }
  });

  const controlsWrap = createUiElement(doc, 'div', 'quick-field-controls');
  controlsWrap.append(input, feedback);
  row.append(label, controlsWrap);

  const resolvedSuggestions = resolveQuickFieldSuggestions(element, spec);
  if (resolvedSuggestions.length > 0 && spec.dynamicSuggestionsKind) {
    const listId = `quick-datalist-${issue.id}`;
    const datalist = createUiElement(doc, 'datalist');
    datalist.id = listId;
    for (const suggestion of resolvedSuggestions) {
      const opt = createUiElement(doc, 'option');
      opt.value = suggestion;
      datalist.appendChild(opt);
    }
    input.setAttribute('list', listId);
    controlsWrap.appendChild(datalist);
  }

  if (resolvedSuggestions.length > 0) {
    const chipsRow = createUiElement(doc, 'div', 'quick-field-chips');
    for (const suggestion of resolvedSuggestions.slice(0, 8)) {
      const chipLabel = suggestion === '' ? 'Decorativa (alt="")' : suggestion;
      const chip = createUiElement(doc, 'button', 'selector-chip', chipLabel);
      chip.type = 'button';
      chip.setAttribute('data-focus-key', `quick-chip-${issue.id}-${suggestion || 'empty'}`);
      chip.addEventListener('click', () => {
        input.value = suggestion;
        applyValue(suggestion, true);
      });
      chipsRow.appendChild(chip);
    }
    row.appendChild(chipsRow);
  }

  card.appendChild(row);
}

/**
 * Renderiza o botão `🎨 Contraste` e o painel interativo (color pickers, slider de
 * luminosidade, botões `Auto AA`/`Auto AAA` e leitura WCAG/APCA em tempo real).
 */
export function appendCardContrastTunerControl(
  doc: Document,
  card: HTMLElement,
  actions: HTMLElement,
  issue: AuditIssue,
  callbacks: IssueCardActionCallbacks,
): void {
  const element = issue.elementRef;
  const applyEdit = callbacks.onApplyHtmlEdit;
  if (!element || !applyEdit || !isContrastTunerRule(issue.ruleId)) {
    return;
  }

  const isOpen = callbacks.openContrastTunerIssueId === issue.id;
  const toggleBtn = createUiElement(
    doc,
    'button',
    `copy-btn ${isOpen ? 'active-preview-btn' : ''}`,
    '🎨 Contraste',
  );
  toggleBtn.type = 'button';
  toggleBtn.setAttribute('aria-expanded', String(isOpen));
  toggleBtn.setAttribute('data-focus-key', `contrast-tuner-toggle-${issue.id}`);
  toggleBtn.addEventListener('click', () => callbacks.onToggleContrastTuner?.(issue.id));
  actions.appendChild(toggleBtn);

  if (!isOpen) {
    return;
  }

  const win = doc.defaultView ?? window;
  const initial = readElementInitialContrastState(
    element,
    win,
    issue.ruleId,
    issue.suggestedColorHex,
  );
  let fgHex = initial.fgHex;
  let bgHex = initial.bgHex;

  const box = createUiElement(doc, 'div', 'contrast-tuner-box');
  box.appendChild(
    createUiElement(doc, 'strong', 'html-editor-header', 'Ajuste interativo de contraste'),
  );

  const metricsEl = createUiElement(doc, 'div', 'contrast-tuner-metrics');

  const fgPicker = createUiElement(doc, 'input');
  fgPicker.type = 'color';
  fgPicker.value = fgHex.toLowerCase();
  fgPicker.setAttribute('aria-label', `Cor de primeiro plano para ${issue.selector}`);
  fgPicker.setAttribute('data-focus-key', `contrast-fg-${issue.id}`);

  const bgPicker = createUiElement(doc, 'input');
  bgPicker.type = 'color';
  bgPicker.value = bgHex.toLowerCase();
  bgPicker.setAttribute('aria-label', `Cor de fundo para ${issue.selector}`);
  bgPicker.setAttribute('data-focus-key', `contrast-bg-${issue.id}`);

  const slider = createUiElement(doc, 'input');
  slider.type = 'range';
  slider.min = '0';
  slider.max = '100';
  slider.value = String(initial.lightnessPercent);
  slider.setAttribute('aria-label', `Luminosidade da cor para ${issue.selector}`);
  slider.setAttribute('data-focus-key', `contrast-lightness-${issue.id}`);

  const updateAndApply = (shouldApply: boolean): void => {
    const metrics = evaluateLiveContrastPair(
      fgHex,
      bgHex,
      initial.fontSizePx,
      initial.fontWeight,
      issue.ruleId,
    );
    metricsEl.textContent = `Contraste: ${metrics.ratio.toFixed(2)}:1 · AA (${metrics.requiredAa}:1) ${metrics.passesAa ? '✓' : '✗'} · AAA (${metrics.requiredAaa}:1) ${metrics.passesAaa ? '✓' : '✗'} · APCA Lc ${metrics.apcaLc} (mín. ${metrics.apcaRequiredLc}) ${metrics.passesApca ? '✓' : '✗'}`;
    if (shouldApply) {
      const css = buildContrastCssRule(issue.selector, issue.ruleId, fgHex, bgHex);
      applyEdit(issue.id, element, css, { silent: true });
      const verified = callbacks.getLiveRuleVerification?.(issue.id);
      if (verified) {
        renderOrUpdateVerificationBadge(doc, card, issue.id, verified);
      }
    }
  };

  fgPicker.addEventListener('input', () => {
    fgHex = fgPicker.value.toUpperCase();
    updateAndApply(true);
  });
  bgPicker.addEventListener('input', () => {
    bgHex = bgPicker.value.toUpperCase();
    updateAndApply(true);
  });
  slider.addEventListener('input', () => {
    fgHex = adjustHexLightness(fgHex, Number(slider.value));
    fgPicker.value = fgHex.toLowerCase();
    updateAndApply(true);
  });

  const fgLabel = createUiElement(doc, 'label', 'toggle-label', 'Texto/cor ');
  fgLabel.appendChild(fgPicker);
  const bgLabel = createUiElement(doc, 'label', 'toggle-label', 'Fundo ');
  bgLabel.appendChild(bgPicker);
  const pickersRow = createUiElement(doc, 'div', 'contrast-tuner-row');
  pickersRow.append(fgLabel, bgLabel);

  const sliderLabel = createUiElement(doc, 'label', 'toggle-label', 'Luminosidade:');
  sliderLabel.appendChild(slider);

  const autoRow = createUiElement(doc, 'div', 'card-footer-actions');
  const initialMetrics = evaluateLiveContrastPair(
    fgHex,
    bgHex,
    initial.fontSizePx,
    initial.fontWeight,
    issue.ruleId,
  );
  const autoAaBtn = createUiElement(doc, 'button', 'copy-btn', 'Auto AA');
  autoAaBtn.type = 'button';
  autoAaBtn.setAttribute('data-focus-key', `contrast-auto-aa-${issue.id}`);
  autoAaBtn.addEventListener('click', () => {
    fgHex = suggestTunedColorForLevel(fgHex, bgHex, initialMetrics.requiredAa);
    fgPicker.value = fgHex.toLowerCase();
    updateAndApply(true);
  });
  const autoAaaBtn = createUiElement(doc, 'button', 'copy-btn', 'Auto AAA');
  autoAaaBtn.type = 'button';
  autoAaaBtn.setAttribute('data-focus-key', `contrast-auto-aaa-${issue.id}`);
  autoAaaBtn.addEventListener('click', () => {
    fgHex = suggestTunedColorForLevel(fgHex, bgHex, initialMetrics.requiredAaa);
    fgPicker.value = fgHex.toLowerCase();
    updateAndApply(true);
  });
  autoRow.append(autoAaBtn, autoAaaBtn);

  updateAndApply(false);
  box.append(metricsEl, pickersRow, sliderLabel, autoRow);

  const computedBgImage = win.getComputedStyle(element).backgroundImage || '';
  const hasBgImage =
    issue.ruleId === 'color-contrast-image-manual' ||
    (computedBgImage !== '' && computedBgImage !== 'none' && computedBgImage.includes('url('));
  if (hasBgImage) {
    const scrimSlider = createUiElement(doc, 'input');
    scrimSlider.type = 'range';
    scrimSlider.min = '0';
    scrimSlider.max = '85';
    scrimSlider.value = '0';
    scrimSlider.setAttribute('aria-label', `Escurecer fundo (scrim) para ${issue.selector}`);
    scrimSlider.setAttribute('data-focus-key', `contrast-scrim-${issue.id}`);
    const scrimValueEl = createUiElement(doc, 'span', '', ' 0%');
    scrimSlider.addEventListener('input', () => {
      const alpha = Number(scrimSlider.value) / 100;
      scrimValueEl.textContent = ` ${scrimSlider.value}%`;
      const scrimMetrics = evaluateScrimContrast(
        fgHex,
        bgHex,
        alpha,
        initial.fontSizePx,
        initial.fontWeight,
      );
      metricsEl.textContent = `Com scrim ${scrimSlider.value}%: ${scrimMetrics.ratio.toFixed(2)}:1 · AA ${scrimMetrics.passesAa ? '✓' : '✗'} · AAA ${scrimMetrics.passesAaa ? '✓' : '✗'} · APCA Lc ${scrimMetrics.apcaLc}`;
      applyEdit(issue.id, element, buildScrimCssRule(issue.selector, alpha, fgHex), {
        silent: true,
      });
    });
    const scrimLabel = createUiElement(doc, 'label', 'toggle-label', 'Scrim escuro:');
    scrimLabel.append(scrimSlider, scrimValueEl);
    box.appendChild(scrimLabel);
  }

  card.appendChild(box);
}
