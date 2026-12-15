import { inferIssuePageRegion, isTemplateShellRegion } from '../analyzers/action-plan-builder';
import {
  ALL_DISABILITY_GROUPS,
  DISABILITY_GROUP_METADATA,
  formatAssistiveTechLabel,
  formatDisabilityGroupLabel,
} from '../analyzers/disability-impact-metadata';
import { resolveRuleUserImpact } from '../analyzers/disability-impact-registry';
import { prioritizeAuditIssues } from '../analyzers/impact-prioritizer';
import { resolveRuleConfidence } from '../analyzers/rule-confidence';
import {
  AccessibilityActionPlan,
  AuditCategory,
  AuditIssue,
  AuditReport,
  DisabilityImpactGroup,
  IssueConfidence,
  IssueSeverity,
  WcagLevel,
} from '../types/audit';
import { LinearFlowFilter } from './panel-checklist-renderer';
import { applyControlHint, PanelHintKey } from './panel-hints';

export type IssueFilter = 'all' | AuditCategory;
export type SeverityFilter = 'all' | IssueSeverity;
export type WcagLevelFilter = 'all' | WcagLevel;
export type DisabilityFilter = 'all' | DisabilityImpactGroup;
export type ConfidenceFilter = 'all' | IssueConfidence;
export type PriorityFocusFilter = 'all' | 'urgent' | 'quick-win' | 'template';
export type IssueSortMode = 'priority' | 'severity' | 'dom';
export type IssueViewMode = 'detailed' | 'grouped' | 'action-plan';

export interface IssueFilterState {
  category: IssueFilter;
  severity: SeverityFilter;
  wcagLevel: WcagLevelFilter;
  disability?: DisabilityFilter;
  confidence?: ConfidenceFilter;
  priorityFocus?: PriorityFocusFilter;
  sortBy?: IssueSortMode;
  viewMode?: IssueViewMode;
  query: string;
  groupByRule: boolean;
  mutedRuleIds: Set<string>;
}

export interface IssueFilterBarCallbacks {
  onCategoryChange: (next: IssueFilter) => void;
  onSeverityChange: (next: SeverityFilter) => void;
  onWcagLevelChange: (next: WcagLevelFilter) => void;
  onDisabilityChange?: (next: DisabilityFilter) => void;
  onConfidenceChange?: (next: ConfidenceFilter) => void;
  onQueryChange: (next: string) => void;
  onToggleGroupByRule: () => void;
  onResetFilters?: () => void;
  onRestoreMutedRules: () => void;
  onCopyIgnoreRulesFlag: () => void;
}

/**
 * Cria um elemento HTML tipado com classe CSS e texto opcionais.
 */
export function createUiElement<K extends keyof HTMLElementTagNameMap>(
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

/**
 * Copia um texto para a área de transferência com fallback seguro e feedback visual no botão.
 */
export function copyTextWithFeedback(
  doc: Document,
  btn: HTMLButtonElement,
  text: string,
  restLabel: string,
  copiedAnnouncement: string,
  onAnnounce?: (msg: string) => void,
): void {
  const win = doc.defaultView;
  const markCopied = (): void => {
    btn.textContent = 'Copiado!';
    onAnnounce?.(copiedAnnouncement);
    setTimeout(() => {
      btn.textContent = restLabel;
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

/**
 * Filtra problemas por categoria, severidade, nível WCAG, busca textual e regras silenciadas.
 */
export function filterAuditIssues(
  issues: AuditIssue[],
  state: IssueFilterState,
  actionPlan?: AccessibilityActionPlan,
): AuditIssue[] {
  const normalizedQuery = state.query.trim().toLowerCase();
  const disabilityFilter = state.disability ?? 'all';
  const confidenceFilter = state.confidence ?? 'all';
  const priorityFocus = state.priorityFocus ?? 'all';

  let fallbackBucketByRule:
    Map<string, { tier: string; estimatedEffort: 'low' | 'medium' | 'high' }> | undefined;
  if (priorityFocus !== 'all' && !actionPlan) {
    const prioritized = prioritizeAuditIssues(issues);
    fallbackBucketByRule = new Map(
      prioritized.prioritizedBuckets.map((b) => [
        b.ruleId,
        { tier: b.tier, estimatedEffort: b.estimatedEffort },
      ]),
    );
  }

  return issues.filter((issue) => {
    if (state.mutedRuleIds.has(issue.ruleId)) {
      return false;
    }
    if (state.category !== 'all' && issue.category !== state.category) {
      return false;
    }
    if (state.severity !== 'all' && issue.severity !== state.severity) {
      return false;
    }
    if (state.wcagLevel !== 'all' && issue.wcagLevel !== state.wcagLevel) {
      return false;
    }
    if (confidenceFilter !== 'all') {
      const conf = issue.confidence ?? resolveRuleConfidence(issue.ruleId);
      if (conf !== confidenceFilter) {
        return false;
      }
    }
    if (priorityFocus !== 'all') {
      const meta = actionPlan?.issueMetaById[issue.id];
      const tier = meta?.tier ?? fallbackBucketByRule?.get(issue.ruleId)?.tier ?? 'moderate';
      const effort =
        meta?.effort ?? fallbackBucketByRule?.get(issue.ruleId)?.estimatedEffort ?? 'medium';
      const isTemplateWide =
        meta?.isTemplateWide ??
        isTemplateShellRegion(inferIssuePageRegion(issue.selector, issue.elementRef));

      if (priorityFocus === 'urgent' && tier !== 'blocker' && tier !== 'critical') {
        return false;
      }
      if (priorityFocus === 'quick-win' && tier !== 'quick-win' && effort !== 'low') {
        return false;
      }
      if (priorityFocus === 'template' && !isTemplateWide) {
        return false;
      }
    }
    const profile = resolveRuleUserImpact(issue.ruleId, issue.wcagCriterion, issue.category);
    const affectedEntries = issue.affectedDisabilities ?? profile.affectedUsers;
    if (
      disabilityFilter !== 'all' &&
      !affectedEntries.some((entry) => entry.group === disabilityFilter)
    ) {
      return false;
    }
    if (!normalizedQuery) {
      return true;
    }
    const disabilityTerms = affectedEntries
      .map((entry) => `${formatDisabilityGroupLabel(entry.group, 'pt-BR')} ${entry.en301549Clause}`)
      .join(' ');
    const techTerms = (issue.assistiveTechnologies ?? profile.assistiveTechnologies)
      .map((tech) => formatAssistiveTechLabel(tech, 'pt-BR'))
      .join(' ');
    const haystack = [
      issue.title,
      issue.description,
      issue.ruleId,
      issue.wcagCriterion,
      issue.selector,
      issue.snippet,
      issue.userImpactSummary ?? profile.howItAffects,
      disabilityTerms,
      techTerms,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  });
}

function appendFilterPill(
  doc: Document,
  parent: HTMLElement,
  label: string,
  active: boolean,
  focusKey: string,
  onClick: () => void,
  hintKey?: PanelHintKey,
): void {
  const pill = createUiElement(doc, 'button', `filter-pill ${active ? 'active' : ''}`, label);
  pill.type = 'button';
  pill.setAttribute('aria-pressed', String(active));
  pill.setAttribute('data-focus-key', focusKey);
  if (hintKey) {
    applyControlHint(pill, hintKey);
  }
  pill.addEventListener('click', onClick);
  parent.appendChild(pill);
}

/**
 * Constrói a barra de busca, filtros de categoria/severidade/nível, agrupamento e regras silenciadas.
 */
export function buildIssueFilterBar(
  doc: Document,
  report: AuditReport,
  state: IssueFilterState,
  callbacks: IssueFilterBarCallbacks,
): HTMLElement {
  const bar = createUiElement(doc, 'div', 'filter-bar');

  const searchInput = createUiElement(doc, 'input', 'search-input');
  searchInput.type = 'search';
  searchInput.value = state.query;
  searchInput.placeholder = 'Buscar por texto, regra ou seletor...';
  searchInput.setAttribute('aria-label', 'Buscar problemas por texto, regra ou seletor');
  searchInput.setAttribute('data-focus-key', 'issue-search');
  searchInput.addEventListener('input', () => callbacks.onQueryChange(searchInput.value));
  bar.appendChild(searchInput);

  const categories: Array<{ id: IssueFilter; label: string; hintKey: PanelHintKey }> = [
    { id: 'all', label: `Todos (${report.summary.totalIssues})`, hintKey: 'filter-cat-all' },
    {
      id: 'keyboard',
      label: `Teclado (${report.summary.keyboardIssuesCount})`,
      hintKey: 'filter-cat-keyboard',
    },
    {
      id: 'contrast',
      label: `Contraste (${report.summary.contrastIssuesCount})`,
      hintKey: 'filter-cat-contrast',
    },
    {
      id: 'screen-reader',
      label: `Leitor (${report.summary.screenReaderIssuesCount})`,
      hintKey: 'filter-cat-screen-reader',
    },
    {
      id: 'plain-language',
      label: `Linguagem (${report.summary.plainLanguageIssuesCount ?? 0})`,
      hintKey: 'filter-cat-plain-language',
    },
  ];
  for (const item of categories) {
    appendFilterPill(
      doc,
      bar,
      item.label,
      state.category === item.id,
      `filter-cat-${item.id}`,
      () => callbacks.onCategoryChange(item.id),
      item.hintKey,
    );
  }

  const severities: Array<{ id: SeverityFilter; label: string; hintKey: PanelHintKey }> = [
    { id: 'all', label: 'Erros + Avisos', hintKey: 'filter-sev-all' },
    { id: 'error', label: 'Só Erros', hintKey: 'filter-sev-error' },
    { id: 'warning', label: 'Só Avisos', hintKey: 'filter-sev-warning' },
  ];
  for (const item of severities) {
    appendFilterPill(
      doc,
      bar,
      item.label,
      state.severity === item.id,
      `filter-sev-${item.id}`,
      () => callbacks.onSeverityChange(item.id),
      item.hintKey,
    );
  }

  const levels: Array<{ id: WcagLevelFilter; label: string; hintKey: PanelHintKey }> = [
    { id: 'all', label: 'A + AA + AAA', hintKey: 'filter-lvl-all' },
    { id: 'A', label: 'Nível A', hintKey: 'filter-lvl-A' },
    { id: 'AA', label: 'Nível AA', hintKey: 'filter-lvl-AA' },
    { id: 'AAA', label: 'Nível AAA', hintKey: 'filter-lvl-AAA' },
  ];
  for (const item of levels) {
    appendFilterPill(
      doc,
      bar,
      item.label,
      state.wcagLevel === item.id,
      `filter-lvl-${item.id}`,
      () => callbacks.onWcagLevelChange(item.id),
      item.hintKey,
    );
  }

  appendFilterPill(
    doc,
    bar,
    'Agrupar por regra',
    state.groupByRule,
    'filter-group-rule',
    callbacks.onToggleGroupByRule,
    'filter-group-rule',
  );

  if (callbacks.onDisabilityChange) {
    const countsByGroup = new Map<DisabilityImpactGroup, number>();
    for (const issue of report.issues) {
      const entries =
        issue.affectedDisabilities ??
        resolveRuleUserImpact(issue.ruleId, issue.wcagCriterion, issue.category).affectedUsers;
      for (const entry of entries) {
        countsByGroup.set(entry.group, (countsByGroup.get(entry.group) || 0) + 1);
      }
    }
    const disabilitySelect = createUiElement(doc, 'select', 'disability-filter-select');
    disabilitySelect.setAttribute('aria-label', 'Filtrar problemas por deficiência atingida');
    disabilitySelect.setAttribute('data-focus-key', 'filter-disability');
    applyControlHint(disabilitySelect, 'filter-disability');

    const allOpt = createUiElement(doc, 'option', '', 'Todas deficiências');
    allOpt.value = 'all';
    allOpt.selected = (state.disability ?? 'all') === 'all';
    disabilitySelect.appendChild(allOpt);

    for (const group of ALL_DISABILITY_GROUPS) {
      const meta = DISABILITY_GROUP_METADATA[group];
      const count = countsByGroup.get(group) || 0;
      const opt = createUiElement(
        doc,
        'option',
        '',
        `${meta.icon} ${meta.shortLabels['pt-BR']} (${count}) [${meta.en301549Code}]`,
      );
      opt.value = group;
      opt.selected = state.disability === group;
      disabilitySelect.appendChild(opt);
    }
    disabilitySelect.addEventListener('change', () =>
      callbacks.onDisabilityChange?.(disabilitySelect.value as DisabilityFilter),
    );
    bar.appendChild(disabilitySelect);
  }

  if (callbacks.onConfidenceChange) {
    const confSelect = createUiElement(doc, 'select', 'disability-filter-select');
    confSelect.setAttribute('aria-label', 'Filtrar por nível de confiança da detecção');
    confSelect.setAttribute('data-focus-key', 'filter-confidence');
    applyControlHint(confSelect, 'filter-confidence');
    const confOpts: Array<{ value: ConfidenceFilter; label: string }> = [
      { value: 'all', label: 'Confiança: Todas' },
      { value: 'certain', label: 'Somente Certeza' },
      { value: 'needs-review', label: 'Somente Revisar' },
    ];
    for (const item of confOpts) {
      const opt = createUiElement(doc, 'option', '', item.label);
      opt.value = item.value;
      opt.selected = (state.confidence ?? 'all') === item.value;
      confSelect.appendChild(opt);
    }
    confSelect.addEventListener('change', () =>
      callbacks.onConfidenceChange?.(confSelect.value as ConfidenceFilter),
    );
    bar.appendChild(confSelect);
  }

  if (callbacks.onResetFilters && countActiveIssueFilters(state) > 0) {
    const resetBtn = createUiElement(doc, 'button', 'copy-btn', '✕ Limpar filtros');
    resetBtn.type = 'button';
    resetBtn.setAttribute('data-focus-key', 'filter-reset-all');
    applyControlHint(resetBtn, 'filter-reset-all');
    resetBtn.addEventListener('click', callbacks.onResetFilters);
    bar.appendChild(resetBtn);
  }

  if (state.mutedRuleIds.size > 0) {
    const mutedRow = createUiElement(doc, 'div', 'muted-rules-bar');
    mutedRow.appendChild(
      createUiElement(
        doc,
        'span',
        'pill pill-warning',
        `${state.mutedRuleIds.size} regra(s) silenciada(s)`,
      ),
    );

    const restoreBtn = createUiElement(doc, 'button', 'copy-btn', 'Restaurar');
    restoreBtn.type = 'button';
    restoreBtn.setAttribute('data-focus-key', 'restore-muted-rules');
    applyControlHint(restoreBtn, 'restore-muted-rules');
    restoreBtn.addEventListener('click', callbacks.onRestoreMutedRules);
    mutedRow.appendChild(restoreBtn);

    const copyFlagBtn = createUiElement(doc, 'button', 'copy-btn', 'Copiar --ignore-rules');
    copyFlagBtn.type = 'button';
    copyFlagBtn.setAttribute('data-focus-key', 'copy-ignore-rules');
    applyControlHint(copyFlagBtn, 'copy-ignore-rules');
    copyFlagBtn.addEventListener('click', () => {
      const rules = Array.from(state.mutedRuleIds).join(',');
      copyTextWithFeedback(
        doc,
        copyFlagBtn,
        `--ignore-rules ${rules}`,
        'Copiar --ignore-rules',
        'Flag --ignore-rules copiada para a área de transferência.',
      );
      callbacks.onCopyIgnoreRulesFlag();
    });
    mutedRow.appendChild(copyFlagBtn);
    bar.appendChild(mutedRow);
  }

  return bar;
}

/**
 * Constrói a barra de filtros da aba Leitor de Tela (Componentes vs Fluxo Linear).
 */
export function buildLinearFilterBar(
  doc: Document,
  report: AuditReport,
  activeFilter: LinearFlowFilter,
  onFilterChange: (next: LinearFlowFilter) => void,
): HTMLElement {
  const bar = createUiElement(doc, 'div', 'filter-bar');
  const nodes = report.linearReadingFlow || [];
  const hiddenCount = nodes.filter((n) => n.status === 'aria-hidden').length;

  const options: Array<{ id: LinearFlowFilter; label: string; hintKey: PanelHintKey }> = [
    {
      id: 'components',
      label: `Componentes (${report.screenReaderItems.length})`,
      hintKey: 'linear-filter-components',
    },
    {
      id: 'linear-all',
      label: `Fluxo Linear (${nodes.length})`,
      hintKey: 'linear-filter-linear-all',
    },
    {
      id: 'linear-hidden',
      label: `Só aria-hidden (${hiddenCount})`,
      hintKey: 'linear-filter-linear-hidden',
    },
  ];

  for (const opt of options) {
    appendFilterPill(
      doc,
      bar,
      opt.label,
      activeFilter === opt.id,
      `linear-filter-${opt.id}`,
      () => onFilterChange(opt.id),
      opt.hintKey,
    );
  }

  return bar;
}

export interface PanelTabDefinition<T extends string> {
  id: T;
  label: string;
  hintKey?: PanelHintKey;
}

/**
 * Constrói a barra de abas com padrão WAI-ARIA `tablist` / `tab`, roving `tabindex` e setas de navegação.
 */
export function buildPanelTablist<T extends string>(
  doc: Document,
  definitions: Array<PanelTabDefinition<T>>,
  activeTab: T,
  onSelectTab: (nextTab: T, moveFocusToTab: boolean) => void,
): HTMLElement {
  const tabs = createUiElement(doc, 'div', 'tabs');
  tabs.setAttribute('role', 'tablist');

  definitions.forEach((def, idx) => {
    const isSelected = activeTab === def.id;
    const btn = createUiElement(doc, 'button', `tab-btn ${isSelected ? 'active' : ''}`, def.label);
    btn.type = 'button';
    btn.id = `wcag-tab-${def.id}`;
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', String(isSelected));
    btn.setAttribute('aria-controls', `wcag-tabpanel-${def.id}`);
    btn.setAttribute('data-focus-key', `tab-${def.id}`);
    btn.tabIndex = isSelected ? 0 : -1;
    if (def.hintKey) {
      applyControlHint(btn, def.hintKey);
    }

    btn.addEventListener('click', () => onSelectTab(def.id, false));
    btn.addEventListener('keydown', (event) => {
      let nextIdx: number | null = null;
      if (event.key === 'ArrowRight') {
        nextIdx = (idx + 1) % definitions.length;
      } else if (event.key === 'ArrowLeft') {
        nextIdx = (idx - 1 + definitions.length) % definitions.length;
      } else if (event.key === 'Home') {
        nextIdx = 0;
      } else if (event.key === 'End') {
        nextIdx = definitions.length - 1;
      }
      if (nextIdx === null) {
        return;
      }
      event.preventDefault();
      onSelectTab(definitions[nextIdx].id, true);
    });
    tabs.appendChild(btn);
  });

  return tabs;
}

export interface FocusSnapshot {
  key: string | null;
  selectionStart: number | null;
  selectionEnd: number | null;
}

/**
 * Captura a chave de foco atual (`data-focus-key`) e seleção de texto antes da re-renderização.
 */
export function captureFocusSnapshot(
  shadowRoot: ShadowRoot,
  pendingFocusKey: string | null,
): FocusSnapshot {
  const active = shadowRoot.activeElement as HTMLElement | null;
  const key = pendingFocusKey ?? active?.getAttribute('data-focus-key') ?? null;
  let selectionStart: number | null = null;
  let selectionEnd: number | null = null;
  if (active && 'selectionStart' in active) {
    const input = active as HTMLInputElement | HTMLTextAreaElement;
    selectionStart = input.selectionStart;
    selectionEnd = input.selectionEnd;
  }
  return { key, selectionStart, selectionEnd };
}

/**
 * Restaura o foco e a posição do cursor após a reconstrução do DOM do painel.
 */
export function restoreFocusSnapshot(shadowRoot: ShadowRoot, snapshot: FocusSnapshot): void {
  if (!snapshot.key) {
    return;
  }
  const target = Array.from(shadowRoot.querySelectorAll('[data-focus-key]')).find(
    (el) => el.getAttribute('data-focus-key') === snapshot.key,
  ) as HTMLElement | undefined;
  if (!target || typeof target.focus !== 'function') {
    return;
  }
  target.focus();
  if (
    snapshot.selectionStart !== null &&
    snapshot.selectionEnd !== null &&
    'setSelectionRange' in target
  ) {
    try {
      (target as HTMLInputElement | HTMLTextAreaElement).setSelectionRange(
        snapshot.selectionStart,
        snapshot.selectionEnd,
      );
    } catch {
      // Alguns tipos de input não suportam setSelectionRange
    }
  }
}

export interface SectionToggleBarOptions {
  expanded: boolean;
  controlsId: string;
  focusKey: string;
  expandedLabel: string;
  collapsedLabel: string;
  hintKey?: PanelHintKey;
  summaryText?: string;
  rightAction?: HTMLElement;
  onToggle: () => void;
}

/**
 * Conta quantos critérios de filtro estão ativos no painel de problemas.
 */
export function countActiveIssueFilters(state: IssueFilterState): number {
  let count = 0;
  if (state.category !== 'all') count += 1;
  if (state.severity !== 'all') count += 1;
  if (state.wcagLevel !== 'all') count += 1;
  if ((state.disability ?? 'all') !== 'all') count += 1;
  if ((state.confidence ?? 'all') !== 'all') count += 1;
  if ((state.priorityFocus ?? 'all') !== 'all') count += 1;
  if (state.query.trim().length > 0) count += 1;
  if (state.groupByRule) count += 1;
  if (state.mutedRuleIds.size > 0) count += 1;
  return count;
}

/**
 * Constrói uma barra compacta com botão acessível para recolher ou expandir seções de filtros/controles.
 */
export function buildSectionToggleBar(
  doc: Document,
  options: SectionToggleBarOptions,
): HTMLElement {
  const bar = createUiElement(doc, 'div', 'section-toggle-bar');
  const arrow = options.expanded ? '▾' : '▸';
  const label = options.expanded ? options.expandedLabel : options.collapsedLabel;
  const toggleBtn = createUiElement(doc, 'button', 'section-toggle-btn', `${arrow} ${label}`);
  toggleBtn.type = 'button';
  toggleBtn.setAttribute('aria-expanded', String(options.expanded));
  toggleBtn.setAttribute('aria-controls', options.controlsId);
  toggleBtn.setAttribute('data-focus-key', options.focusKey);
  if (options.hintKey) {
    applyControlHint(toggleBtn, options.hintKey);
  }
  toggleBtn.addEventListener('click', options.onToggle);
  bar.appendChild(toggleBtn);

  if (options.summaryText || options.rightAction) {
    const rightGroup = createUiElement(doc, 'div', 'section-toggle-summary');
    if (options.summaryText) {
      rightGroup.appendChild(createUiElement(doc, 'span', '', options.summaryText));
    }
    if (options.rightAction) {
      rightGroup.appendChild(options.rightAction);
    }
    bar.appendChild(rightGroup);
  }

  return bar;
}
