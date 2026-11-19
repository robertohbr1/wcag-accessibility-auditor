import { AuditCategory, AuditReport, BoundingBox } from '../types/audit';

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

/**
 * Renderiza a lista filtrável de problemas encontrados na auditoria.
 */
export function renderIssuesTabContent(
  doc: Document,
  container: HTMLElement,
  report: AuditReport,
  activeFilter: IssueFilter,
  onFocusTarget: FocusTargetHandler,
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

  for (const issue of filtered) {
    const card = createEl(doc, 'button', `item-card severity-${issue.severity}`);
    card.type = 'button';
    card.addEventListener('click', () => onFocusTarget(issue.elementRef, issue.box));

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

    card.appendChild(meta);
    card.appendChild(createEl(doc, 'div', 'card-title', issue.title));
    card.appendChild(createEl(doc, 'div', 'card-desc', issue.description));
    card.appendChild(createEl(doc, 'div', 'card-desc', `Ação: ${issue.recommendation}`));
    card.appendChild(createEl(doc, 'code', 'card-code', issue.selector));
    container.appendChild(card);
  }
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
    meta.appendChild(createEl(doc, 'span', `pill ${pillCls}`, pillLabel));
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
