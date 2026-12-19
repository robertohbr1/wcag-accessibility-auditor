import { AuditReport, BoundingBox, ScreenReaderItem } from '../types/audit';
import { createUiElement } from './panel-filter-bar';
import { applyControlHint, PanelHintKey } from './panel-hints';

export type StructureViewFilter = 'outline' | 'landmarks' | 'headings' | 'links' | 'buttons';

export interface StructureHeadingNode extends ScreenReaderItem {
  level: number;
  skippedFromLevel?: number;
}

export interface PageStructureSummary {
  landmarks: ScreenReaderItem[];
  headings: StructureHeadingNode[];
  links: ScreenReaderItem[];
  buttons: ScreenReaderItem[];
  hasMainLandmark: boolean;
  hasH1: boolean;
  multipleH1: boolean;
  skippedHeadingCount: number;
  unlabeledCount: number;
}

export interface StructureRenderCallbacks {
  onFocusTarget: (element: Element | undefined, box?: BoundingBox) => void;
  onSpeakElement?: (element: Element) => void;
}

/**
 * Extrai a árvore estrutural navegável da página (estilo `Insert+F7` / `CapsLock+F6`):
 * landmarks, cabeçalhos H1–H6 com detecção de saltos de nível, links e botões.
 */
export function buildPageStructureSummary(report: AuditReport): PageStructureSummary {
  const landmarks: ScreenReaderItem[] = [];
  const headings: StructureHeadingNode[] = [];
  const links: ScreenReaderItem[] = [];
  const buttons: ScreenReaderItem[] = [];
  let prevHeadingLevel = 0;
  let h1Count = 0;
  let skippedHeadingCount = 0;
  let unlabeledCount = 0;

  for (const item of report.screenReaderItems) {
    if (item.hasIssue) {
      unlabeledCount += 1;
    }
    if (item.category === 'landmark') {
      landmarks.push(item);
      continue;
    }
    if (item.category === 'heading') {
      const level = item.headingLevel && item.headingLevel >= 1 ? item.headingLevel : 2;
      if (level === 1) {
        h1Count += 1;
      }
      const skippedFromLevel =
        prevHeadingLevel > 0 && level > prevHeadingLevel + 1 ? prevHeadingLevel : undefined;
      if (skippedFromLevel !== undefined) {
        skippedHeadingCount += 1;
      }
      prevHeadingLevel = level;
      headings.push({ ...item, level, ...(skippedFromLevel ? { skippedFromLevel } : {}) });
      continue;
    }
    if (item.category === 'link') {
      links.push(item);
      continue;
    }
    if (item.category === 'button') {
      buttons.push(item);
    }
  }

  return {
    landmarks,
    headings,
    links,
    buttons,
    hasMainLandmark: landmarks.some((l) => l.role === 'main'),
    hasH1: h1Count > 0,
    multipleH1: h1Count > 1,
    skippedHeadingCount,
    unlabeledCount,
  };
}

/**
 * Constrói a barra de filtros da aba "Estrutura" (Árvore, Landmarks, H1–H6, Links, Botões).
 */
export function buildStructureFilterBar(
  doc: Document,
  summary: PageStructureSummary,
  activeFilter: StructureViewFilter,
  onChange: (next: StructureViewFilter) => void,
): HTMLElement {
  const bar = createUiElement(doc, 'div', 'filter-bar');
  const options: Array<{ id: StructureViewFilter; label: string; hintKey: PanelHintKey }> = [
    {
      id: 'outline',
      label: `Árvore (${summary.landmarks.length + summary.headings.length})`,
      hintKey: 'structure-filter-outline',
    },
    {
      id: 'landmarks',
      label: `Landmarks (${summary.landmarks.length})`,
      hintKey: 'structure-filter-landmarks',
    },
    {
      id: 'headings',
      label: `H1–H6 (${summary.headings.length})`,
      hintKey: 'structure-filter-headings',
    },
    {
      id: 'links',
      label: `Links (${summary.links.length})`,
      hintKey: 'structure-filter-links',
    },
    {
      id: 'buttons',
      label: `Botões (${summary.buttons.length})`,
      hintKey: 'structure-filter-buttons',
    },
  ];

  for (const opt of options) {
    const isActive = activeFilter === opt.id;
    const btn = createUiElement(
      doc,
      'button',
      `filter-pill ${isActive ? 'active' : ''}`,
      opt.label,
    );
    btn.type = 'button';
    btn.setAttribute('aria-pressed', String(isActive));
    btn.setAttribute('data-focus-key', opt.hintKey);
    applyControlHint(btn, opt.hintKey);
    btn.addEventListener('click', () => onChange(opt.id));
    bar.appendChild(btn);
  }
  return bar;
}

function appendStructureRow(
  doc: Document,
  container: HTMLElement,
  item: ScreenReaderItem,
  badgeText: string,
  badgeClass: string,
  callbacks: StructureRenderCallbacks,
  indentLevel = 0,
  extraAlert?: string,
): void {
  const row = createUiElement(
    doc,
    'div',
    `structure-row ${item.hasIssue || extraAlert ? 'structure-row-warn' : ''}`,
  );
  if (indentLevel > 0) {
    row.style.paddingLeft = `${Math.min(indentLevel * 12, 60)}px`;
  }

  const focusBtn = createUiElement(doc, 'button', 'structure-focus-btn');
  focusBtn.type = 'button';
  focusBtn.addEventListener('click', () => callbacks.onFocusTarget(item.elementRef, item.box));

  const badge = createUiElement(doc, 'span', `pill ${badgeClass}`, badgeText);
  const label = createUiElement(
    doc,
    'span',
    'structure-label',
    item.accessibleName || item.announcementPreview || '(sem nome)',
  );
  focusBtn.append(badge, label);
  if (extraAlert) {
    focusBtn.appendChild(createUiElement(doc, 'span', 'pill pill-error', extraAlert));
  }
  row.appendChild(focusBtn);

  if (callbacks.onSpeakElement && item.elementRef) {
    const speakBtn = createUiElement(doc, 'button', 'copy-btn', '🔊');
    speakBtn.type = 'button';
    speakBtn.setAttribute(
      'aria-label',
      `Ouvir ${badgeText}: ${item.accessibleName || item.selector}`,
    );
    applyControlHint(speakBtn, 'card-speak-element');
    speakBtn.addEventListener('click', () => callbacks.onSpeakElement?.(item.elementRef!));
    row.appendChild(speakBtn);
  }

  container.appendChild(row);
}

/**
 * Renderiza a visão navegável "Estrutura" com alertas de saúde semântica e atalhos de foco/voz.
 */
export function renderStructureTabContent(
  doc: Document,
  container: HTMLElement,
  report: AuditReport,
  activeFilter: StructureViewFilter,
  callbacks: StructureRenderCallbacks,
): void {
  const summary = buildPageStructureSummary(report);

  const healthBar = createUiElement(doc, 'div', 'structure-summary');
  if (!summary.hasMainLandmark) {
    healthBar.appendChild(createUiElement(doc, 'span', 'pill pill-warning', '⚠ Sem <main>'));
  } else {
    healthBar.appendChild(createUiElement(doc, 'span', 'pill pill-ok', '✓ <main> presente'));
  }
  if (!summary.hasH1) {
    healthBar.appendChild(createUiElement(doc, 'span', 'pill pill-error', '⚠ Sem H1'));
  } else if (summary.multipleH1) {
    healthBar.appendChild(createUiElement(doc, 'span', 'pill pill-warning', '⚠ Múltiplos H1'));
  } else {
    healthBar.appendChild(createUiElement(doc, 'span', 'pill pill-ok', '✓ H1 único'));
  }
  if (summary.skippedHeadingCount > 0) {
    healthBar.appendChild(
      createUiElement(
        doc,
        'span',
        'pill pill-error',
        `⚠ ${summary.skippedHeadingCount} salto(s) H1–H6`,
      ),
    );
  }
  if (summary.unlabeledCount > 0) {
    healthBar.appendChild(
      createUiElement(doc, 'span', 'pill pill-error', `⚠ ${summary.unlabeledCount} sem nome`),
    );
  }
  container.appendChild(healthBar);

  if (activeFilter === 'outline') {
    const combined = report.screenReaderItems.filter(
      (i) => i.category === 'landmark' || i.category === 'heading',
    );
    if (combined.length === 0) {
      container.appendChild(
        createUiElement(doc, 'div', 'empty-state', 'Nenhum landmark ou cabeçalho encontrado.'),
      );
      return;
    }
    const headingMap = new Map<ScreenReaderItem, StructureHeadingNode>();
    for (const h of summary.headings) {
      const match = report.screenReaderItems.find(
        (i) => i.order === h.order && i.selector === h.selector,
      );
      if (match) {
        headingMap.set(match, h);
      }
    }
    for (const item of combined) {
      if (item.category === 'landmark') {
        appendStructureRow(doc, container, item, item.role, 'pill-lang', callbacks, 0);
      } else {
        const hNode = headingMap.get(item);
        const level = hNode?.level ?? item.headingLevel ?? 2;
        const alert =
          hNode?.skippedFromLevel !== undefined
            ? `Salto H${hNode.skippedFromLevel} → H${level}`
            : undefined;
        appendStructureRow(
          doc,
          container,
          item,
          `H${level}`,
          alert ? 'pill-error' : 'pill-count',
          callbacks,
          level,
          alert,
        );
      }
    }
    return;
  }

  if (activeFilter === 'headings') {
    if (summary.headings.length === 0) {
      container.appendChild(
        createUiElement(doc, 'div', 'empty-state', 'Nenhum cabeçalho H1–H6 encontrado.'),
      );
      return;
    }
    for (const h of summary.headings) {
      const alert =
        h.skippedFromLevel !== undefined ? `Salto H${h.skippedFromLevel} → H${h.level}` : undefined;
      appendStructureRow(
        doc,
        container,
        h,
        `H${h.level}`,
        alert ? 'pill-error' : 'pill-count',
        callbacks,
        h.level - 1,
        alert,
      );
    }
    return;
  }

  const list =
    activeFilter === 'landmarks'
      ? summary.landmarks
      : activeFilter === 'links'
        ? summary.links
        : summary.buttons;

  if (list.length === 0) {
    container.appendChild(
      createUiElement(doc, 'div', 'empty-state', 'Nenhum elemento nesta categoria.'),
    );
    return;
  }

  for (const item of list) {
    appendStructureRow(
      doc,
      container,
      item,
      item.role || item.category,
      item.hasIssue ? 'pill-error' : 'pill-ok',
      callbacks,
    );
  }
}
