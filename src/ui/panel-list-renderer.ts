import { groupIssuesByRule } from '../exporters/report-comparison';
import { AuditCategory, AuditIssue, AuditReport, BoundingBox } from '../types/audit';

export type IssueFilter = 'all' | AuditCategory;

type FocusTargetHandler = (element: Element | undefined, box?: BoundingBox) => void;

function createEl<K extends keyof HTMLElementTagNameMap>(
  doc: Document,
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const el = doc.createElement(tag);
  if (className) {
    el.className = className;
  }
  if (text !== undefined) {
    el.textContent = text;
  }
  return el;
}

function isSafeHttpsUrl(rawUrl: string | undefined): rawUrl is string {
  return Boolean(rawUrl && /^https:\/\//i.test(rawUrl.trim()));
}

function fallbackCopyToClipboard(doc: Document, text: string, onDone: () => void): void {
  try {
    const textarea = doc.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', 'true');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    doc.body.appendChild(textarea);
    textarea.select();
    const ok = doc.execCommand('copy');
    doc.body.removeChild(textarea);
    if (ok) {
      onDone();
    }
  } catch {
    // Ambiente sem suporte a área de transferência
  }
}

function copySelectorWithFeedback(doc: Document, btn: HTMLButtonElement, text: string): void {
  const win = doc.defaultView;
  const markCopied = (): void => {
    btn.textContent = 'Copiado!';
    setTimeout(() => {
      btn.textContent = 'Copiar seletor';
    }, 1500);
  };

  if (win?.navigator?.clipboard && typeof win.navigator.clipboard.writeText === 'function') {
    win.navigator.clipboard
      .writeText(text)
      .then(markCopied)
      .catch(() => fallbackCopyToClipboard(doc, text, markCopied));
    return;
  }
  fallbackCopyToClipboard(doc, text, markCopied);
}

function appendColorSuggestion(
  doc: Document,
  parent: HTMLElement,
  labelPrefix: string,
  hex: string,
  ratio?: number,
): void {
  const row = createEl(doc, 'div', 'card-desc suggested-chip');
  const swatch = createEl(doc, 'span', 'color-swatch');
  swatch.style.backgroundColor = hex;
  const ratioText = ratio !== undefined ? ` (${ratio.toFixed(2)}:1)` : '';
  row.appendChild(doc.createTextNode(`${labelPrefix} `));
  row.appendChild(swatch);
  row.appendChild(doc.createTextNode(` ${hex}${ratioText}`));
  parent.appendChild(row);
}

function appendFixPreview(doc: Document, parent: HTMLElement, issue: AuditIssue): void {
  if (!issue.fixExample) {
    return;
  }
  const preview = createEl(doc, 'div', 'fix-preview');

  const beforeRow = createEl(doc, 'div', 'fix-row fix-before');
  beforeRow.appendChild(createEl(doc, 'strong', '', 'Antes: '));
  beforeRow.appendChild(createEl(doc, 'code', '', issue.fixExample.before));

  const afterRow = createEl(doc, 'div', 'fix-row fix-after');
  afterRow.appendChild(createEl(doc, 'strong', '', 'Depois: '));
  afterRow.appendChild(createEl(doc, 'code', '', issue.fixExample.after));

  preview.appendChild(beforeRow);
  preview.appendChild(afterRow);
  parent.appendChild(preview);
}

function createWcagAnchor(doc: Document, url: string): HTMLAnchorElement {
  const link = createEl(doc, 'a', 'wcag-link', 'WCAG ↗');
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}

function renderDetailedIssuesList(
  doc: Document,
  container: HTMLElement,
  filtered: AuditIssue[],
  onFocusTarget: FocusTargetHandler,
): void {
  for (const issue of filtered) {
    const card = createEl(doc, 'article', `item-card severity-${issue.severity}`);

    const focusBtn = createEl(doc, 'button', 'card-focus-btn');
    focusBtn.type = 'button';
    focusBtn.addEventListener('click', () => onFocusTarget(issue.elementRef, issue.box));

    const meta = createEl(doc, 'div', 'card-meta');
    meta.appendChild(
      createEl(
        doc,
        'span',
        `pill pill-${issue.severity}`,
        issue.severity === 'error' ? 'ERRO' : 'AVISO',
      ),
    );
    meta.appendChild(createEl(doc, 'span', '', `${issue.wcagCriterion} (${issue.wcagLevel})`));

    focusBtn.appendChild(meta);
    focusBtn.appendChild(createEl(doc, 'div', 'card-title', issue.title));
    focusBtn.appendChild(createEl(doc, 'div', 'card-desc', issue.description));
    card.appendChild(focusBtn);

    if (issue.snippet) {
      card.appendChild(createEl(doc, 'code', 'card-snippet', issue.snippet));
    }

    card.appendChild(createEl(doc, 'div', 'card-desc', `Ação: ${issue.recommendation}`));

    if (issue.suggestedColorHex) {
      appendColorSuggestion(doc, card, 'Cor sugerida:', issue.suggestedColorHex);
    }
    appendFixPreview(doc, card, issue);

    const footer = createEl(doc, 'div', 'card-footer');
    footer.appendChild(createEl(doc, 'code', 'card-code', issue.selector));

    const actions = createEl(doc, 'div', 'card-footer-actions');
    const copyBtn = createEl(doc, 'button', 'copy-btn', 'Copiar seletor');
    copyBtn.type = 'button';
    copyBtn.addEventListener('click', () => copySelectorWithFeedback(doc, copyBtn, issue.selector));
    actions.appendChild(copyBtn);

    if (isSafeHttpsUrl(issue.wcagUrl)) {
      actions.appendChild(createWcagAnchor(doc, issue.wcagUrl));
    }

    footer.appendChild(actions);
    card.appendChild(footer);
    container.appendChild(card);
  }
}

function renderGroupedIssuesList(
  doc: Document,
  container: HTMLElement,
  filtered: AuditIssue[],
  onFocusTarget: FocusTargetHandler,
): void {
  const buckets = groupIssuesByRule(filtered);
  for (const bucket of buckets) {
    const card = createEl(doc, 'article', `item-card severity-${bucket.severity}`);

    const meta = createEl(doc, 'div', 'card-meta');
    const leftGroup = createEl(doc, 'div', 'card-meta-badges');
    leftGroup.appendChild(
      createEl(
        doc,
        'span',
        `pill pill-${bucket.severity}`,
        bucket.severity === 'error' ? 'ERRO' : 'AVISO',
      ),
    );
    leftGroup.appendChild(createEl(doc, 'span', 'pill pill-count', `${bucket.issues.length}×`));
    meta.appendChild(leftGroup);

    const rightGroup = createEl(doc, 'div', 'card-meta-badges');
    rightGroup.appendChild(
      createEl(doc, 'span', '', `${bucket.wcagCriterion} (${bucket.wcagLevel})`),
    );
    if (isSafeHttpsUrl(bucket.wcagUrl)) {
      rightGroup.appendChild(createWcagAnchor(doc, bucket.wcagUrl));
    }
    meta.appendChild(rightGroup);

    card.appendChild(meta);
    card.appendChild(createEl(doc, 'div', 'card-title', bucket.title));
    card.appendChild(createEl(doc, 'div', 'card-desc', `Ação: ${bucket.recommendation}`));

    const sampleIssue = bucket.issues[0];
    if (sampleIssue) {
      appendFixPreview(doc, card, sampleIssue);
    }

    const chips = createEl(doc, 'div', 'selector-chips');
    for (const item of bucket.issues) {
      const chip = createEl(doc, 'button', 'selector-chip', item.selector);
      chip.type = 'button';
      chip.title = 'Localizar este elemento na página';
      chip.addEventListener('click', () => onFocusTarget(item.elementRef, item.box));
      chips.appendChild(chip);
    }

    card.appendChild(chips);
    container.appendChild(card);
  }
}

/**
 * Renderiza a lista filtrável (detalhada ou agrupada por regra) de problemas encontrados na auditoria.
 */
export function renderIssuesTabContent(
  doc: Document,
  container: HTMLElement,
  report: AuditReport,
  activeFilter: IssueFilter,
  onFocusTarget: FocusTargetHandler,
  groupByRule = false,
): void {
  const filtered =
    activeFilter === 'all'
      ? report.issues
      : report.issues.filter((issue) => issue.category === activeFilter);

  if (filtered.length === 0) {
    container.appendChild(
      createEl(doc, 'div', 'empty-state', 'Nenhum problema encontrado neste filtro.'),
    );
    return;
  }

  if (groupByRule) {
    renderGroupedIssuesList(doc, container, filtered, onFocusTarget);
    return;
  }
  renderDetailedIssuesList(doc, container, filtered, onFocusTarget);
}

/**
 * Renderiza a lista ordenada da sequência de tabulação (Tab) detectada na página.
 */
export function renderKeyboardTabContent(
  doc: Document,
  container: HTMLElement,
  report: AuditReport,
  onFocusTarget: FocusTargetHandler,
): void {
  if (report.keyboardStops.length === 0) {
    container.appendChild(
      createEl(doc, 'div', 'empty-state', 'Nenhum elemento focável via Tab foi encontrado.'),
    );
    return;
  }

  for (const stop of report.keyboardStops) {
    const severityClass = stop.hasOrderAnomaly ? 'severity-error' : 'severity-ok';
    const card = createEl(doc, 'button', `item-card ${severityClass}`);
    card.type = 'button';
    card.addEventListener('click', () => onFocusTarget(stop.elementRef, stop.box));

    const meta = createEl(doc, 'div', 'card-meta');
    meta.appendChild(
      createEl(
        doc,
        'span',
        `pill ${stop.hasOrderAnomaly ? 'pill-error' : 'pill-ok'}`,
        `Tab #${stop.order}`,
      ),
    );
    meta.appendChild(
      createEl(
        doc,
        'span',
        '',
        `<${stop.tagName}> · role=${stop.role} · tabindex=${stop.tabIndex}`,
      ),
    );

    card.appendChild(meta);
    card.appendChild(createEl(doc, 'div', 'card-title', stop.accessibleName));
    if (stop.anomalyReason) {
      card.appendChild(createEl(doc, 'div', 'card-desc', stop.anomalyReason));
    }
    card.appendChild(createEl(doc, 'code', 'card-code', stop.selector));
    container.appendChild(card);
  }
}

/**
 * Renderiza a lista de medições de contraste ordenando falhas primeiro.
 */
export function renderContrastTabContent(
  doc: Document,
  container: HTMLElement,
  report: AuditReport,
  onFocusTarget: FocusTargetHandler,
): void {
  if (report.contrastMeasurements.length === 0) {
    container.appendChild(
      createEl(doc, 'div', 'empty-state', 'Nenhum texto visível medido nesta página.'),
    );
    return;
  }

  const sorted = [...report.contrastMeasurements].sort(
    (a, b) => Number(a.passed) - Number(b.passed) || a.contrastRatio - b.contrastRatio,
  );

  for (const item of sorted) {
    const severityCls = item.passed
      ? 'severity-ok'
      : item.needsManualReview
        ? 'severity-warning'
        : 'severity-error';
    const pillCls = item.passed
      ? 'pill-ok'
      : item.needsManualReview
        ? 'pill-warning'
        : 'pill-error';
    const pillLabel = item.needsManualReview
      ? 'Verificação manual'
      : `${item.contrastRatio.toFixed(2)}:1 (mín. ${item.requiredRatio.toFixed(1)}:1)`;
    const bgLabel = item.needsManualReview
      ? `Texto ${item.foregroundHex} sobre imagem de fundo (verificação manual)`
      : `Texto ${item.foregroundHex} sobre fundo ${item.backgroundHex}`;

    const card = createEl(doc, 'button', `item-card ${severityCls}`);
    card.type = 'button';
    card.addEventListener('click', () => onFocusTarget(item.elementRef, item.box));

    const meta = createEl(doc, 'div', 'card-meta');
    const leftMeta = createEl(doc, 'div', 'card-meta-badges');
    leftMeta.appendChild(createEl(doc, 'span', `pill ${pillCls}`, pillLabel));
    if (item.sourceType === 'placeholder') {
      leftMeta.appendChild(createEl(doc, 'span', 'pill pill-placeholder', 'placeholder'));
    }
    meta.appendChild(leftMeta);
    meta.appendChild(
      createEl(
        doc,
        'span',
        '',
        `${item.fontSizePx}px · peso ${item.fontWeight} (${item.isLargeText ? 'Grande' : 'Normal'})`,
      ),
    );

    card.appendChild(meta);
    card.appendChild(createEl(doc, 'div', 'card-title', `"${item.textSample}"`));
    card.appendChild(createEl(doc, 'div', 'card-desc', bgLabel));

    if (!item.passed && item.suggestedForegroundHex) {
      appendColorSuggestion(
        doc,
        card,
        'Sugestão:',
        item.suggestedForegroundHex,
        item.suggestedContrastRatio,
      );
    }

    card.appendChild(createEl(doc, 'code', 'card-code', item.elementSelector));
    container.appendChild(card);
  }
}

/**
 * Renderiza a prévia sequencial de leitura pelos leitores de tela.
 */
export function renderScreenReaderTabContent(
  doc: Document,
  container: HTMLElement,
  report: AuditReport,
  onFocusTarget: FocusTargetHandler,
): void {
  if (report.screenReaderItems.length === 0) {
    container.appendChild(
      createEl(doc, 'div', 'empty-state', 'Nenhum componente de leitor de tela detectado.'),
    );
    return;
  }

  for (const item of report.screenReaderItems) {
    const card = createEl(
      doc,
      'button',
      `item-card ${item.hasIssue ? 'severity-error' : 'severity-ok'}`,
    );
    card.type = 'button';
    card.addEventListener('click', () => onFocusTarget(item.elementRef, item.box));

    const meta = createEl(doc, 'div', 'card-meta');
    meta.appendChild(
      createEl(
        doc,
        'span',
        `pill ${item.hasIssue ? 'pill-error' : 'pill-ok'}`,
        `#${item.order} ${item.category}`,
      ),
    );
    meta.appendChild(createEl(doc, 'span', '', item.hasIssue ? 'Requer ajuste' : 'Legível'));

    card.appendChild(meta);
    card.appendChild(createEl(doc, 'div', 'card-title', item.announcementPreview));
    card.appendChild(createEl(doc, 'code', 'card-code', item.selector));
    container.appendChild(card);
  }
}
