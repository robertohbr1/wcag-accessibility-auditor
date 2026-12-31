import {
  ALL_DISABILITY_GROUPS,
  DISABILITY_GROUP_METADATA,
} from '../analyzers/disability-impact-metadata';
import { resolveRuleUserImpact } from '../analyzers/disability-impact-registry';
import { formatSuppressionsForA11yRc } from '../analyzers/local-suppressions';
import {
  AuditReport,
  DisabilityImpactGroup,
  LocalSuppressionEntry,
  SessionBaselineDiff,
} from '../types/audit';
import { LinearFlowFilter } from './panel-checklist-renderer';
import type { PanelUiMode, SavedFilterPreset } from './panel-layout-preferences';
import {
  ConfidenceFilter,
  copyTextWithFeedback,
  countActiveIssueFilters,
  createUiElement,
  DisabilityFilter,
  filterAuditIssues,
  IssueFilter,
  IssueFilterContext,
  IssueFilterState,
  IssueSortMode,
  IssueViewMode,
  PriorityFocusFilter,
  SeverityFilter,
  WcagLevelFilter,
} from './panel-filter-engine';
import { applyControlHint, PanelHintKey } from './panel-hints';

export {
  copyTextWithFeedback,
  countActiveIssueFilters,
  createUiElement,
  filterAuditIssues,
  type ConfidenceFilter,
  type DisabilityFilter,
  type IssueFilter,
  type IssueFilterContext,
  type IssueFilterState,
  type IssueSortMode,
  type IssueViewMode,
  type PriorityFocusFilter,
  type SeverityFilter,
  type WcagLevelFilter,
};

export interface IssueFilterBarCallbacks {
  onCategoryChange: (next: IssueFilter) => void;
  onSeverityChange: (next: SeverityFilter) => void;
  onWcagLevelChange: (next: WcagLevelFilter) => void;
  onDisabilityChange?: (next: DisabilityFilter) => void;
  onConfidenceChange?: (next: ConfidenceFilter) => void;
  onToggleOnlyNew?: () => void;
  onToggleOnlyInViewport?: () => void;
  onToggleFollowFocus?: () => void;
  onToggleContentEditorOnly?: () => void;
  onPinSessionBaseline?: () => void;
  onToggleShowSuppressed?: () => void;
  onClearLocalSuppressions?: () => void;
  onClearScopedElement?: () => void;
  onSaveFilterPreset?: () => void;
  onApplyFilterPreset?: (preset: SavedFilterPreset) => void;
  onRemoveFilterPreset?: (id: string) => void;
  onQueryChange: (next: string) => void;
  onToggleGroupByRule: () => void;
  onToggleGroupByComponent?: () => void;
  onToggleHideReviewed?: () => void;
  onToggleOnlyAutoFixable?: () => void;
  onResetFilters?: () => void;
  onRestoreMutedRules: () => void;
  onCopyIgnoreRulesFlag: () => void;
  onAnnounce?: (msg: string) => void;
}

export interface IssueFilterBarExtras {
  sessionDiff?: SessionBaselineDiff | null;
  localSuppressions?: LocalSuppressionEntry[];
  uiMode?: PanelUiMode;
  filteredCount?: number;
  followFocusEnabled?: boolean;
  savedFilterPresets?: SavedFilterPreset[];
  reviewedCount?: number;
}

const SEARCH_OPERATOR_CHIPS: ReadonlyArray<{ token: string; label: string }> = [
  { token: 'autofix:sim', label: 'autofix:sim' },
  { token: 'tipo:erro', label: 'tipo:erro' },
  { token: 'regiao:cabecalho', label: 'regiao:cabecalho' },
  { token: 'impacto:bloqueia', label: 'impacto:bloqueia' },
  { token: '-regiao:rodape', label: '-regiao:rodape' },
];

function toggleSearchToken(currentQuery: string, token: string): string {
  const tokens = currentQuery.trim().split(/\s+/).filter(Boolean);
  const exists = tokens.some((t) => t.toLowerCase() === token.toLowerCase());
  if (exists) {
    return tokens.filter((t) => t.toLowerCase() !== token.toLowerCase()).join(' ');
  }
  return [...tokens, token].join(' ');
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
 * Constrói a barra de busca, filtros de categoria/severidade/nível, novidades de sessão,
 * supressões locais e regras silenciadas.
 */
export function buildIssueFilterBar(
  doc: Document,
  report: AuditReport,
  state: IssueFilterState,
  callbacks: IssueFilterBarCallbacks,
  extras?: IssueFilterBarExtras,
): HTMLElement {
  const bar = createUiElement(doc, 'div', 'filter-bar');

  const searchRow = createUiElement(doc, 'div', 'search-row');
  const searchInputLine = createUiElement(doc, 'div', 'search-input-line');
  const searchInput = createUiElement(doc, 'input', 'search-input');
  searchInput.type = 'search';
  searchInput.value = state.query;
  searchInput.placeholder = 'Buscar (ex.: wcag:1.4.3, regiao:menu, tipo:erro, -regiao:rodape)...';
  searchInput.setAttribute(
    'aria-label',
    'Buscar problemas por texto, regra, critério WCAG, região ou exclusão com hífen',
  );
  searchInput.setAttribute('data-focus-key', 'issue-search');
  const datalistId = 'wcag-auditor-search-suggestions';
  searchInput.setAttribute('list', datalistId);
  searchInput.addEventListener('input', () => callbacks.onQueryChange(searchInput.value));
  const datalist = doc.createElement('datalist');
  datalist.id = datalistId;
  const suggestionSet = new Set<string>([
    'wcag:1.4.3',
    'regiao:cabecalho',
    'regiao:rodape',
    'categoria:seguranca',
    'categoria:usabilidade',
    'autofix:sim',
    'tipo:erro',
    'celular',
    'senha',
    'seguranca',
    'tabela',
  ]);
  for (const issue of report.issues.slice(0, 60)) {
    const code = issue.wcagCriterion.match(/\b(\d+\.\d+\.\d+)\b/)?.[1];
    if (code) suggestionSet.add(`wcag:${code}`);
    suggestionSet.add(`regra:${issue.ruleId}`);
  }
  for (const val of Array.from(suggestionSet).slice(0, 36)) {
    const opt = doc.createElement('option');
    opt.value = val;
    datalist.appendChild(opt);
  }
  searchRow.appendChild(datalist);

  const shouldStartChipsCollapsed = extras?.uiMode === 'simple' && state.query.trim().length === 0;
  const chipRow = createUiElement(
    doc,
    'div',
    `search-operator-chips ${shouldStartChipsCollapsed ? 'collapsed' : ''}`,
  );
  chipRow.setAttribute('aria-label', 'Atalhos de operadores de busca');

  const opToggleBtn = createUiElement(
    doc,
    'button',
    'copy-btn search-op-toggle',
    shouldStartChipsCollapsed ? 'Operadores ▾' : 'Operadores ▴',
  );
  opToggleBtn.type = 'button';
  opToggleBtn.setAttribute('aria-expanded', String(!shouldStartChipsCollapsed));
  opToggleBtn.setAttribute('data-focus-key', 'toggle-search-operators');
  applyControlHint(opToggleBtn, 'toggle-search-operators');
  const setChipsExpanded = (expanded: boolean): void => {
    chipRow.classList.toggle('collapsed', !expanded);
    opToggleBtn.setAttribute('aria-expanded', String(expanded));
    opToggleBtn.textContent = expanded ? 'Operadores ▴' : 'Operadores ▾';
  };
  opToggleBtn.addEventListener('click', () => {
    setChipsExpanded(chipRow.classList.contains('collapsed'));
  });
  searchInput.addEventListener('focus', () => {
    if (chipRow.classList.contains('collapsed')) {
      setChipsExpanded(true);
    }
  });
  searchInputLine.append(searchInput, opToggleBtn);
  searchRow.appendChild(searchInputLine);

  const queryTokensLower = new Set(state.query.trim().toLowerCase().split(/\s+/).filter(Boolean));
  for (const op of SEARCH_OPERATOR_CHIPS) {
    const active = queryTokensLower.has(op.token.toLowerCase());
    const chip = createUiElement(
      doc,
      'button',
      `search-op-chip ${active ? 'active' : ''}`,
      op.label,
    );
    chip.type = 'button';
    chip.setAttribute('aria-pressed', String(active));
    chip.setAttribute('data-search-chip', op.token);
    chip.addEventListener('click', () =>
      callbacks.onQueryChange(toggleSearchToken(state.query, op.token)),
    );
    chipRow.appendChild(chip);
  }
  searchRow.appendChild(chipRow);

  const savedPresets = extras?.savedFilterPresets ?? [];
  if (
    savedPresets.length > 0 ||
    (callbacks.onSaveFilterPreset && countActiveIssueFilters(state) > 0)
  ) {
    const presetRow = createUiElement(doc, 'div', 'saved-filters-row');
    for (const preset of savedPresets) {
      const wrap = createUiElement(doc, 'span', 'saved-filter-chip');
      const applyBtn = createUiElement(doc, 'button', 'saved-filter-apply', `★ ${preset.label}`);
      applyBtn.type = 'button';
      applyBtn.setAttribute('data-saved-filter', preset.id);
      applyBtn.addEventListener('click', () => callbacks.onApplyFilterPreset?.(preset));
      wrap.appendChild(applyBtn);
      if (callbacks.onRemoveFilterPreset) {
        const rmBtn = createUiElement(doc, 'button', 'saved-filter-remove', '×');
        rmBtn.type = 'button';
        rmBtn.setAttribute('aria-label', `Remover filtro salvo ${preset.label}`);
        rmBtn.addEventListener('click', () => callbacks.onRemoveFilterPreset?.(preset.id));
        wrap.appendChild(rmBtn);
      }
      presetRow.appendChild(wrap);
    }
    if (callbacks.onSaveFilterPreset && countActiveIssueFilters(state) > 0) {
      const saveBtn = createUiElement(doc, 'button', 'copy-btn', '⭐ Salvar filtro');
      saveBtn.type = 'button';
      saveBtn.setAttribute('data-focus-key', 'save-filter-preset');
      applyControlHint(saveBtn, 'save-filter-preset');
      saveBtn.addEventListener('click', callbacks.onSaveFilterPreset);
      presetRow.appendChild(saveBtn);
    }
    searchRow.appendChild(presetRow);
  }

  if (state.scopedElementSelector && callbacks.onClearScopedElement) {
    const scopedRow = createUiElement(doc, 'div', 'scoped-element-chip-row');
    const clearElBtn = createUiElement(
      doc,
      'button',
      'active-sim-chip',
      `🔎 Elemento: ${state.scopedElementSelector} ×`,
    );
    clearElBtn.type = 'button';
    clearElBtn.setAttribute('aria-label', 'Remover filtro de elemento específico');
    clearElBtn.setAttribute('data-focus-key', 'clear-scoped-element-filter');
    clearElBtn.addEventListener('click', callbacks.onClearScopedElement);
    scopedRow.appendChild(clearElBtn);
    searchRow.appendChild(scopedRow);
  }

  if (extras?.filteredCount !== undefined || state.query.trim().length > 0) {
    const searchMeta = createUiElement(doc, 'div', 'search-meta-row');
    const shown = extras?.filteredCount ?? report.summary.totalIssues;
    searchMeta.appendChild(
      createUiElement(
        doc,
        'span',
        '',
        `Mostrando ${shown} de ${report.summary.totalIssues} ocorrência(s)`,
      ),
    );
    if (state.query.trim().length > 0) {
      const clearSearchBtn = createUiElement(doc, 'button', 'copy-btn', '✕ Limpar busca');
      clearSearchBtn.type = 'button';
      clearSearchBtn.setAttribute('data-focus-key', 'clear-issue-search');
      applyControlHint(clearSearchBtn, 'filter-clear-search');
      clearSearchBtn.addEventListener('click', () => callbacks.onQueryChange(''));
      searchMeta.appendChild(clearSearchBtn);
    }
    searchRow.appendChild(searchMeta);
  }
  bar.appendChild(searchRow);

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
    {
      id: 'usability',
      label: `Usabilidade (${report.summary.usabilityIssuesCount ?? 0})`,
      hintKey: 'filter-cat-usability',
    },
    {
      id: 'security',
      label: `🛡️ Segurança (${report.summary.securityIssuesCount ?? 0})`,
      hintKey: 'filter-cat-security',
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

  if (callbacks.onToggleOnlyInViewport) {
    appendFilterPill(
      doc,
      bar,
      '👁️ Na tela agora',
      Boolean(state.onlyInViewport),
      'filter-in-viewport',
      callbacks.onToggleOnlyInViewport,
      'filter-in-viewport',
    );
  }

  if (callbacks.onToggleFollowFocus) {
    appendFilterPill(
      doc,
      bar,
      '🎯 Seguir foco',
      Boolean(extras?.followFocusEnabled),
      'filter-follow-focus',
      callbacks.onToggleFollowFocus,
      'filter-follow-focus',
    );
  }

  let advancedActiveCount = 0;
  if (state.wcagLevel !== 'all') advancedActiveCount += 1;
  if (state.contentEditorOnly) advancedActiveCount += 1;
  if (state.groupByRule) advancedActiveCount += 1;
  if (state.groupByComponent) advancedActiveCount += 1;
  if (state.hideReviewed) advancedActiveCount += 1;
  if (state.onlyNew) advancedActiveCount += 1;
  if ((state.disability ?? 'all') !== 'all') advancedActiveCount += 1;
  if ((state.confidence ?? 'all') !== 'all') advancedActiveCount += 1;

  const advancedDetails = createUiElement(doc, 'details', 'advanced-filters-details');
  advancedDetails.open = extras?.uiMode === 'advanced' || advancedActiveCount > 0;
  const advancedSummary = createUiElement(
    doc,
    'summary',
    'advanced-filters-summary',
    advancedActiveCount > 0 ? `Filtros avançados (${advancedActiveCount})` : 'Filtros avançados',
  );
  advancedSummary.setAttribute('data-focus-key', 'toggle-advanced-filters');
  const advBody = createUiElement(doc, 'div', 'advanced-filters-body');

  const levels: Array<{ id: WcagLevelFilter; label: string; hintKey: PanelHintKey }> = [
    { id: 'all', label: 'A + AA + AAA', hintKey: 'filter-lvl-all' },
    { id: 'A', label: 'Nível A', hintKey: 'filter-lvl-A' },
    { id: 'AA', label: 'Nível AA', hintKey: 'filter-lvl-AA' },
    { id: 'AAA', label: 'Nível AAA', hintKey: 'filter-lvl-AAA' },
  ];
  for (const item of levels) {
    appendFilterPill(
      doc,
      advBody,
      item.label,
      state.wcagLevel === item.id,
      `filter-lvl-${item.id}`,
      () => callbacks.onWcagLevelChange(item.id),
      item.hintKey,
    );
  }

  if (callbacks.onToggleContentEditorOnly) {
    appendFilterPill(
      doc,
      advBody,
      '✍️ Editor de Conteúdo',
      Boolean(state.contentEditorOnly),
      'filter-content-editor',
      callbacks.onToggleContentEditorOnly,
      'filter-content-editor',
    );
  }

  appendFilterPill(
    doc,
    advBody,
    'Agrupar por regra',
    state.groupByRule,
    'filter-group-rule',
    callbacks.onToggleGroupByRule,
    'filter-group-rule',
  );

  if (callbacks.onToggleGroupByComponent) {
    appendFilterPill(
      doc,
      advBody,
      '🧩 Por componente',
      Boolean(state.groupByComponent),
      'filter-group-component',
      callbacks.onToggleGroupByComponent,
      'filter-group-component',
    );
  }

  if (callbacks.onToggleOnlyAutoFixable) {
    appendFilterPill(
      doc,
      advBody,
      '⚡ Só 1-clique',
      Boolean(state.onlyAutoFixable),
      'filter-only-autofix',
      callbacks.onToggleOnlyAutoFixable,
      'filter-only-autofix',
    );
  }

  if (callbacks.onToggleHideReviewed && (extras?.reviewedCount ?? 0) > 0) {
    appendFilterPill(
      doc,
      advBody,
      `✓ Ocultar revisados (${extras?.reviewedCount ?? 0})`,
      Boolean(state.hideReviewed),
      'filter-hide-reviewed',
      callbacks.onToggleHideReviewed,
      'filter-hide-reviewed',
    );
  }

  if (extras?.sessionDiff?.hasBaseline && callbacks.onToggleOnlyNew) {
    appendFilterPill(
      doc,
      advBody,
      `🆕 Só novos (${extras.sessionDiff.newIssueIds.length})`,
      Boolean(state.onlyNew),
      'filter-only-new',
      callbacks.onToggleOnlyNew,
      'filter-only-new',
    );
  }

  if (callbacks.onPinSessionBaseline) {
    const pinBtn = createUiElement(doc, 'button', 'copy-btn', '📌 Fixar base');
    pinBtn.type = 'button';
    pinBtn.setAttribute('data-focus-key', 'pin-session-baseline');
    applyControlHint(pinBtn, 'pin-session-baseline');
    pinBtn.addEventListener('click', callbacks.onPinSessionBaseline);
    advBody.appendChild(pinBtn);
  }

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
    advBody.appendChild(disabilitySelect);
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
    advBody.appendChild(confSelect);
  }

  advancedDetails.append(advancedSummary, advBody);

  if (callbacks.onResetFilters && countActiveIssueFilters(state) > 0) {
    const resetBtn = createUiElement(doc, 'button', 'copy-btn', '✕ Limpar filtros');
    resetBtn.type = 'button';
    resetBtn.setAttribute('data-focus-key', 'filter-reset-all');
    applyControlHint(resetBtn, 'filter-reset-all');
    resetBtn.addEventListener('click', callbacks.onResetFilters);
    bar.appendChild(resetBtn);
  }

  bar.appendChild(advancedDetails);

  const suppressions = extras?.localSuppressions ?? [];
  if (suppressions.length > 0) {
    const supRow = createUiElement(doc, 'div', 'muted-rules-bar');
    supRow.appendChild(
      createUiElement(doc, 'span', 'pill pill-suppressed', `${suppressions.length} suprimido(s)`),
    );
    if (callbacks.onToggleShowSuppressed) {
      const showBtn = createUiElement(
        doc,
        'button',
        `copy-btn ${state.showSuppressed ? 'active-preview-btn' : ''}`,
        state.showSuppressed ? 'Ocultar suprimidos' : 'Mostrar suprimidos',
      );
      showBtn.type = 'button';
      showBtn.setAttribute('aria-pressed', String(Boolean(state.showSuppressed)));
      showBtn.setAttribute('data-focus-key', 'filter-show-suppressed');
      applyControlHint(showBtn, 'filter-show-suppressed');
      showBtn.addEventListener('click', callbacks.onToggleShowSuppressed);
      supRow.appendChild(showBtn);
    }
    const copyRcBtn = createUiElement(doc, 'button', 'copy-btn', 'Copiar .a11yrc.json');
    copyRcBtn.type = 'button';
    copyRcBtn.setAttribute('data-focus-key', 'copy-suppressions-rc');
    applyControlHint(copyRcBtn, 'copy-suppressions-rc');
    copyRcBtn.addEventListener('click', () => {
      copyTextWithFeedback(
        doc,
        copyRcBtn,
        formatSuppressionsForA11yRc(suppressions),
        'Copiar .a11yrc.json',
        'Bloco suppressions de .a11yrc.json copiado.',
        callbacks.onAnnounce,
      );
    });
    supRow.appendChild(copyRcBtn);

    if (callbacks.onClearLocalSuppressions) {
      const clearSupBtn = createUiElement(doc, 'button', 'copy-btn', 'Limpar');
      clearSupBtn.type = 'button';
      clearSupBtn.setAttribute('data-focus-key', 'clear-local-suppressions');
      applyControlHint(clearSupBtn, 'filter-clear-suppressions');
      clearSupBtn.addEventListener('click', () => callbacks.onClearLocalSuppressions?.());
      supRow.appendChild(clearSupBtn);
    }
    bar.appendChild(supRow);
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
  secondaryInSimpleMode?: boolean;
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
    const secondaryCls = def.secondaryInSimpleMode ? 'tab-btn-secondary' : '';
    const btn = createUiElement(
      doc,
      'button',
      `tab-btn ${secondaryCls} ${isSelected ? 'active' : ''}`.trim(),
      def.label,
    );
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
