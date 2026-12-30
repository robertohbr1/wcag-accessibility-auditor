import { AuditReport, BoundingBox, ScreenReaderItem } from '../types/audit';
import type { ApplyHtmlEditHandler } from './live-html-preview';
import { createUiElement } from './panel-filter-bar';
import { applyControlHint, PanelHintKey } from './panel-hints';
import type { VisualDomOrderMismatch } from './structure-visual-order';

export type { VisualDomOrderMismatch };

export type StructureViewFilter =
  'outline' | 'landmarks' | 'headings' | 'links' | 'buttons' | 'visual-order';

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
  onHoverTarget?: (element: Element | undefined, box?: BoundingBox) => void;
  onSpeakElement?: (element: Element) => void;
  query?: string;
  onlyProblems?: boolean;
  onQueryChange?: (q: string) => void;
  onToggleOnlyProblems?: () => void;
  onApplyHtmlEdit?: ApplyHtmlEditHandler;
  onAnnounce?: (msg: string) => void;
  visualOrderMismatches?: VisualDomOrderMismatch[];
}

function normalizeStructureText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function matchesStructureQuery(item: ScreenReaderItem, normalizedQuery: string): boolean {
  if (!normalizedQuery) {
    return true;
  }
  const hay = normalizeStructureText(
    `${item.accessibleName || ''} ${item.announcementPreview || ''} ${item.role || ''} ${item.selector || ''}`,
  );
  return hay.includes(normalizedQuery);
}

export interface SimulatedHeadingOutlineResult {
  hasH1: boolean;
  multipleH1: boolean;
  skippedCount: number;
  valid: boolean;
  issues: string[];
}

/**
 * Avalia um sumário de cabeçalhos `H1–H6` (real ou simulado ao vivo pelo usuário),
 * apontando ausência de `H1`, múltiplos `H1` e saltos de nível.
 */
export function evaluateSimulatedHeadingOutline(
  headings: ReadonlyArray<{ selector: string; text: string; level: number }>,
): SimulatedHeadingOutlineResult {
  const issues: string[] = [];
  let h1Count = 0;
  let skippedCount = 0;
  let prev = 0;
  for (const h of headings) {
    if (h.level === 1) h1Count += 1;
    if (prev > 0 && h.level > prev + 1) {
      skippedCount += 1;
      issues.push(`Salto de H${prev} → H${h.level} em "${h.text || h.selector}"`);
    }
    prev = h.level;
  }
  const hasH1 = h1Count > 0;
  const multipleH1 = h1Count > 1;
  if (!hasH1 && headings.length > 0) {
    issues.unshift('Página sem cabeçalho H1.');
  }
  if (multipleH1) {
    issues.unshift(`Múltiplos H1 encontrados (${h1Count}).`);
  }
  return {
    hasH1,
    multipleH1,
    skippedCount,
    valid: hasH1 && !multipleH1 && skippedCount === 0,
    issues,
  };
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
  visualMismatchCount = 0,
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
    {
      id: 'visual-order',
      label: `🔀 Visual × DOM (${visualMismatchCount})`,
      hintKey: 'structure-filter-visual-order',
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

function appendHeadingQuickFix(
  doc: Document,
  row: HTMLElement,
  item: ScreenReaderItem,
  expectedLevel: number,
  callbacks: StructureRenderCallbacks,
): void {
  if (!callbacks.onApplyHtmlEdit || !item.elementRef) {
    return;
  }
  const el = item.elementRef;
  const fixBtn = createUiElement(doc, 'button', 'copy-btn', `⚡ Virar H${expectedLevel}`);
  fixBtn.type = 'button';
  fixBtn.setAttribute('data-focus-key', `structure-fix-h-${item.order}`);
  applyControlHint(fixBtn, 'structure-quick-fix');
  fixBtn.addEventListener('click', () => {
    const newEl = doc.createElement(`h${expectedLevel}`);
    for (const attr of Array.from(el.attributes)) {
      newEl.setAttribute(attr.name, attr.value);
    }
    newEl.innerHTML = el.innerHTML;
    const res = callbacks.onApplyHtmlEdit?.(`struct-h-${item.order}`, el, newEl.outerHTML);
    if (res?.ok) {
      callbacks.onAnnounce?.(`Cabeçalho ajustado para H${expectedLevel} temporariamente.`);
      fixBtn.textContent = `✓ H${expectedLevel}`;
      fixBtn.disabled = true;
    }
  });
  row.appendChild(fixBtn);
}

function appendNameQuickFix(
  doc: Document,
  row: HTMLElement,
  item: ScreenReaderItem,
  callbacks: StructureRenderCallbacks,
): void {
  if (!callbacks.onApplyHtmlEdit || !item.elementRef) {
    return;
  }
  const el = item.elementRef;
  const nameBtn = createUiElement(doc, 'button', 'copy-btn', '✏️ Nomear');
  nameBtn.type = 'button';
  nameBtn.setAttribute('data-focus-key', `structure-name-${item.order}`);
  applyControlHint(nameBtn, 'structure-quick-fix');
  let formEl: HTMLFormElement | null = null;
  nameBtn.addEventListener('click', () => {
    if (formEl) {
      formEl.remove();
      formEl = null;
      return;
    }
    formEl = createUiElement(doc, 'form', 'structure-inline-form');
    const input = createUiElement(doc, 'input', 'search-input');
    input.type = 'text';
    input.placeholder = `aria-label para ${item.category === 'link' ? 'link' : 'botão'}`;
    input.setAttribute('aria-label', `Definir aria-label para ${item.selector}`);
    const applyBtn = createUiElement(doc, 'button', 'copy-btn active-preview-btn', 'Aplicar');
    applyBtn.type = 'submit';
    formEl.append(input, applyBtn);
    formEl.addEventListener('submit', (event) => {
      event.preventDefault();
      const val = input.value.trim();
      if (!val) {
        input.focus();
        return;
      }
      const clone = el.cloneNode(true) as Element;
      clone.setAttribute('aria-label', val);
      const res = callbacks.onApplyHtmlEdit?.(`struct-name-${item.order}`, el, clone.outerHTML);
      if (res?.ok) {
        callbacks.onAnnounce?.(`aria-label="${val}" aplicado temporariamente.`);
        formEl?.remove();
        formEl = null;
        nameBtn.textContent = '✓ Nomeado';
      }
    });
    row.appendChild(formEl);
    input.focus();
  });
  row.appendChild(nameBtn);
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
  skippedFromLevel?: number,
): void {
  const row = createUiElement(
    doc,
    'div',
    `structure-row ${item.hasIssue || extraAlert ? 'structure-row-warn' : ''}`,
  );
  if (callbacks.onHoverTarget) {
    row.addEventListener('mouseenter', () => callbacks.onHoverTarget?.(item.elementRef, item.box));
    row.addEventListener('mouseleave', () => callbacks.onHoverTarget?.(undefined));
    row.addEventListener('focusin', () => callbacks.onHoverTarget?.(item.elementRef, item.box));
    row.addEventListener('focusout', () => callbacks.onHoverTarget?.(undefined));
  }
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

  if (skippedFromLevel !== undefined) {
    appendHeadingQuickFix(doc, row, item, Math.min(skippedFromLevel + 1, 6), callbacks);
  } else if (
    (item.category === 'link' || item.category === 'button') &&
    !item.accessibleName.trim()
  ) {
    appendNameQuickFix(doc, row, item, callbacks);
  }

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

function appendStructureSearchBar(
  doc: Document,
  container: HTMLElement,
  callbacks: StructureRenderCallbacks,
): void {
  if (!callbacks.onQueryChange && !callbacks.onToggleOnlyProblems) {
    return;
  }
  const controls = createUiElement(doc, 'div', 'structure-controls-row');
  if (callbacks.onQueryChange) {
    const searchInput = createUiElement(doc, 'input', 'search-input');
    searchInput.type = 'search';
    searchInput.value = callbacks.query ?? '';
    searchInput.placeholder = 'Buscar na estrutura (texto, role ou seletor)...';
    searchInput.setAttribute('aria-label', 'Buscar na estrutura da página');
    searchInput.setAttribute('data-focus-key', 'structure-search');
    applyControlHint(searchInput, 'structure-search');
    searchInput.addEventListener('input', () => callbacks.onQueryChange?.(searchInput.value));
    controls.appendChild(searchInput);
  }
  if (callbacks.onToggleOnlyProblems) {
    const active = Boolean(callbacks.onlyProblems);
    const probBtn = createUiElement(
      doc,
      'button',
      `filter-pill ${active ? 'active' : ''}`,
      '⚠ Só com problema',
    );
    probBtn.type = 'button';
    probBtn.setAttribute('aria-pressed', String(active));
    probBtn.setAttribute('data-focus-key', 'structure-only-problems');
    applyControlHint(probBtn, 'structure-only-problems');
    probBtn.addEventListener('click', () => callbacks.onToggleOnlyProblems?.());
    controls.appendChild(probBtn);
  }
  container.appendChild(controls);
}

function renderVisualOrderMismatches(
  doc: Document,
  container: HTMLElement,
  mismatches: VisualDomOrderMismatch[],
  normalizedQuery: string,
  callbacks: StructureRenderCallbacks,
): void {
  const filtered = normalizedQuery
    ? mismatches.filter((m) =>
        normalizeStructureText(`${m.selector} ${m.containerSelector} ${m.reason}`).includes(
          normalizedQuery,
        ),
      )
    : mismatches;

  if (filtered.length === 0) {
    container.appendChild(
      createUiElement(
        doc,
        'div',
        'empty-state',
        'Nenhuma divergência entre ordem visual e ordem do DOM encontrada.',
      ),
    );
    return;
  }

  for (const m of filtered) {
    const row = createUiElement(doc, 'div', 'structure-row structure-row-warn');
    const focusBtn = createUiElement(doc, 'button', 'structure-focus-btn');
    focusBtn.type = 'button';
    focusBtn.addEventListener('click', () => callbacks.onFocusTarget(m.elementRef, m.box));
    focusBtn.append(
      createUiElement(
        doc,
        'span',
        'pill pill-error',
        `DOM #${m.domIndex} → Visual #${m.visualIndex}`,
      ),
      createUiElement(doc, 'span', 'structure-label', `${m.selector} (${m.reason})`),
    );
    row.appendChild(focusBtn);
    container.appendChild(row);
  }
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
  appendStructureSearchBar(doc, container, callbacks);
  const normalizedQuery = normalizeStructureText(callbacks.query ?? '');
  const onlyProblems = Boolean(callbacks.onlyProblems);

  if (activeFilter === 'visual-order') {
    renderVisualOrderMismatches(
      doc,
      container,
      callbacks.visualOrderMismatches ?? [],
      normalizedQuery,
      callbacks,
    );
    return;
  }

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
    let renderedCount = 0;
    for (const item of combined) {
      if (!matchesStructureQuery(item, normalizedQuery)) {
        continue;
      }
      if (item.category === 'landmark') {
        if (onlyProblems && !item.hasIssue) {
          continue;
        }
        renderedCount += 1;
        appendStructureRow(doc, container, item, item.role, 'pill-lang', callbacks, 0);
      } else {
        const hNode = headingMap.get(item);
        const level = hNode?.level ?? item.headingLevel ?? 2;
        const alert =
          hNode?.skippedFromLevel !== undefined
            ? `Salto H${hNode.skippedFromLevel} → H${level}`
            : undefined;
        if (onlyProblems && !item.hasIssue && !alert) {
          continue;
        }
        renderedCount += 1;
        appendStructureRow(
          doc,
          container,
          item,
          `H${level}`,
          alert ? 'pill-error' : 'pill-count',
          callbacks,
          level,
          alert,
          hNode?.skippedFromLevel,
        );
      }
    }
    if (renderedCount === 0) {
      container.appendChild(
        createUiElement(doc, 'div', 'empty-state', 'Nenhum item corresponde ao filtro atual.'),
      );
    }
    return;
  }

  if (activeFilter === 'headings') {
    const filteredHeadings = summary.headings.filter(
      (h) =>
        matchesStructureQuery(h, normalizedQuery) &&
        (!onlyProblems || h.hasIssue || h.skippedFromLevel !== undefined),
    );
    if (filteredHeadings.length === 0) {
      container.appendChild(
        createUiElement(
          doc,
          'div',
          'empty-state',
          summary.headings.length === 0
            ? 'Nenhum cabeçalho H1–H6 encontrado.'
            : 'Nenhum cabeçalho corresponde ao filtro atual.',
        ),
      );
      return;
    }
    const simulated = filteredHeadings.map((h) => ({
      selector: h.selector,
      text: h.accessibleName || h.announcementPreview || '',
      level: h.level,
    }));
    const simBanner = createUiElement(doc, 'div', 'comparison-banner outline-sim-banner');
    const syncSimBanner = (): void => {
      const check = evaluateSimulatedHeadingOutline(simulated);
      simBanner.className = `comparison-banner outline-sim-banner ${check.valid ? '' : 'comparison-error'}`;
      simBanner.textContent = check.valid
        ? `Sumário H1–H6 simulado: Válido ✓ (${simulated.length} títulos)`
        : `Sumário H1–H6 simulado: ${check.issues.slice(0, 3).join(' · ')}`;
    };
    syncSimBanner();
    container.appendChild(simBanner);

    filteredHeadings.forEach((h, idx) => {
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
        h.skippedFromLevel,
      );
      const lastRow = container.lastElementChild;
      if (lastRow) {
        const levelSelect = createUiElement(doc, 'select', 'vision-select');
        levelSelect.setAttribute(
          'aria-label',
          `Simular nível de título para ${h.accessibleName || h.selector}`,
        );
        for (let lv = 1; lv <= 6; lv += 1) {
          const opt = createUiElement(doc, 'option', '', `H${lv}`);
          opt.value = String(lv);
          opt.selected = lv === h.level;
          levelSelect.appendChild(opt);
        }
        levelSelect.addEventListener('change', () => {
          simulated[idx].level = Number(levelSelect.value) || h.level;
          syncSimBanner();
        });
        lastRow.appendChild(levelSelect);
      }
    });
    return;
  }

  const baseList =
    activeFilter === 'landmarks'
      ? summary.landmarks
      : activeFilter === 'links'
        ? summary.links
        : summary.buttons;
  const list = baseList.filter(
    (item) => matchesStructureQuery(item, normalizedQuery) && (!onlyProblems || item.hasIssue),
  );

  if (list.length === 0) {
    container.appendChild(
      createUiElement(
        doc,
        'div',
        'empty-state',
        baseList.length === 0
          ? 'Nenhum elemento nesta categoria.'
          : 'Nenhum elemento corresponde ao filtro atual.',
      ),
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
