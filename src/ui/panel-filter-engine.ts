import { inferIssuePageRegion, isTemplateShellRegion } from '../analyzers/action-plan-builder';
import { isContentEditorRule } from '../analyzers/content-editor-rules';
import {
  formatAssistiveTechLabel,
  formatDisabilityGroupLabel,
} from '../analyzers/disability-impact-metadata';
import { resolveRuleUserImpact } from '../analyzers/disability-impact-registry';
import { prioritizeAuditIssues } from '../analyzers/impact-prioritizer';
import { computeResilientIssueFingerprint } from '../analyzers/issue-fingerprint';
import { findMatchingLocalSuppression } from '../analyzers/local-suppressions';
import { resolveRuleConfidence } from '../analyzers/rule-confidence';
import { hasAutoFixCandidate } from './live-fix-draft-builder';
import {
  AccessibilityActionPlan,
  AuditCategory,
  AuditIssue,
  DisabilityImpactGroup,
  IssueConfidence,
  IssueSeverity,
  LocalSuppressionEntry,
  WcagLevel,
} from '../types/audit';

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
  onlyNew?: boolean;
  onlyInViewport?: boolean;
  showSuppressed?: boolean;
  hidePassedFixes?: boolean;
  hideReviewed?: boolean;
  onlyAutoFixable?: boolean;
  contentEditorOnly?: boolean;
  scopedElementSelector?: string;
  sortBy?: IssueSortMode;
  viewMode?: IssueViewMode;
  query: string;
  groupByRule: boolean;
  groupByComponent?: boolean;
  mutedRuleIds: Set<string>;
}

export interface IssueFilterContext {
  localSuppressions?: LocalSuppressionEntry[];
  newIssueIds?: ReadonlySet<string>;
  passedLiveFixIds?: ReadonlySet<string>;
  reviewedIssueKeys?: ReadonlySet<string>;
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
 * Remove acentos e normaliza texto para buscas tolerantes a acentuação e caixa.
 */
export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function isIssueIntersectingViewport(issue: AuditIssue): boolean {
  const ref = issue.elementRef;
  const ownerWin =
    ref?.ownerDocument?.defaultView ?? (typeof window !== 'undefined' ? window : undefined);
  const vw = ownerWin?.innerWidth || 1280;
  const vh = ownerWin?.innerHeight || 800;
  if (ref && typeof ref.getBoundingClientRect === 'function') {
    const rect = ref.getBoundingClientRect();
    if (rect.width > 0 || rect.height > 0) {
      return rect.bottom > 0 && rect.right > 0 && rect.top < vh && rect.left < vw;
    }
  }
  const box = issue.box;
  if (!box || (box.width === 0 && box.height === 0)) {
    return false;
  }
  const scrollX = ownerWin?.scrollX || 0;
  const scrollY = ownerWin?.scrollY || 0;
  const vTop = box.top - scrollY;
  const vLeft = box.left - scrollX;
  const vBottom = box.bottom - scrollY;
  const vRight = box.right - scrollX;
  return vBottom > 0 && vRight > 0 && vTop < vh && vLeft < vw;
}

const REGION_ALIASES: Readonly<Record<string, string[]>> = {
  cabecalho: ['header'],
  header: ['header'],
  topo: ['header'],
  menu: ['nav'],
  nav: ['nav'],
  navegacao: ['nav'],
  rodape: ['footer'],
  footer: ['footer'],
  lateral: ['aside'],
  aside: ['aside'],
  sidebar: ['aside'],
  conteudo: ['content'],
  content: ['content'],
  main: ['content'],
};

const INTENSITY_ALIASES: Readonly<Record<string, string>> = {
  bloqueia: 'blocks',
  block: 'blocks',
  blocks: 'blocks',
  dificulta: 'hinders',
  hinder: 'hinders',
  hinders: 'hinders',
  incomoda: 'inconveniences',
  inconvenience: 'inconveniences',
  inconveniences: 'inconveniences',
};

const CATEGORY_ALIASES: Readonly<Record<string, AuditCategory>> = {
  teclado: 'keyboard',
  keyboard: 'keyboard',
  contraste: 'contrast',
  contrast: 'contrast',
  cor: 'contrast',
  leitor: 'screen-reader',
  'screen-reader': 'screen-reader',
  sr: 'screen-reader',
  linguagem: 'plain-language',
  'plain-language': 'plain-language',
  usabilidade: 'usability',
  usability: 'usability',
  ux: 'usability',
  seguranca: 'security',
  security: 'security',
  sec: 'security',
};

const LAY_SEARCH_SYNONYMS: Readonly<Record<string, string[]>> = {
  celular: ['mobile', 'reflow', '320', '100vh', 'target', 'inputmode'],
  mobile: ['mobile', 'reflow', '320', '100vh', 'target', 'inputmode'],
  leitor: ['screen-reader', 'aria', 'alt', 'label', 'heading', 'lang'],
  cor: ['contrast', 'color', 'apca', 'palette', '1.4.1'],
  cores: ['contrast', 'color', 'apca', 'palette', '1.4.1'],
  senha: ['password', 'autocomplete', 'paste', 'get-form'],
  seguranca: ['security', 'csp', 'sri', 'sandbox', 'https', 'cookie', 'csrf', 'token'],
  tabela: ['table', 'datagrid', 'grid', 'th', 'row'],
  botao: ['button', 'submit', 'reset', 'tabindex', 'dead-button'],
  'link-quebrado': ['broken', 'malformed', 'dead-hash', 'http', 'anchor'],
};

/**
 * Normaliza um seletor CSS para o padrão estrutural do componente (removendo índices e IDs numéricos),
 * permitindo agrupar ocorrências repetidas da mesma causa-raiz.
 */
export function normalizeComponentPattern(selector: string): string {
  return selector
    .replace(/:nth-(?:of-type|child)\(\d+\)/g, '')
    .replace(/#[a-zA-Z_-]*\d+[a-zA-Z0-9_-]*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface ComponentIssueBucket {
  pattern: string;
  count: number;
  ruleIds: string[];
  issues: AuditIssue[];
}

/**
 * Agrupa ocorrências por padrão estrutural de componente/seletor para facilitar correções de causa-raiz.
 */
export function groupIssuesByComponent(issues: AuditIssue[]): ComponentIssueBucket[] {
  const map = new Map<string, AuditIssue[]>();
  for (const issue of issues) {
    const key = normalizeComponentPattern(issue.selector || issue.ruleId);
    const list = map.get(key) ?? [];
    list.push(issue);
    map.set(key, list);
  }
  return Array.from(map.entries())
    .map(([pattern, list]) => ({
      pattern,
      count: list.length,
      ruleIds: Array.from(new Set(list.map((i) => i.ruleId))),
      issues: list,
    }))
    .sort((a, b) => b.count - a.count);
}

function matchesSingleSearchToken(
  issue: AuditIssue,
  token: string,
  haystack: string,
  disabilityTerms: string,
  intensities: ReadonlyArray<string>,
): boolean {
  const colonIdx = token.indexOf(':');
  if (colonIdx > 0 && colonIdx < token.length - 1) {
    const prefix = token.slice(0, colonIdx);
    const val = token.slice(colonIdx + 1);
    if (prefix === 'wcag') {
      return normalizeSearchText(issue.wcagCriterion).includes(val);
    }
    if (prefix === 'regra' || prefix === 'rule') {
      return normalizeSearchText(issue.ruleId).includes(val);
    }
    if (prefix === 'nivel' || prefix === 'level') {
      return issue.wcagLevel.toLowerCase() === val;
    }
    if (prefix === 'tag') {
      const snippetMatch = new RegExp(`<${val}\\b`, 'i').test(issue.snippet || '');
      const selMatch = normalizeSearchText(issue.selector).startsWith(val);
      return snippetMatch || selMatch;
    }
    if (prefix === 'autofix') {
      const canFix = hasAutoFixCandidate(issue);
      if (val === 'sim' || val === 'yes' || val === 'true') {
        return canFix;
      }
      if (val === 'nao' || val === 'no' || val === 'false') {
        return !canFix;
      }
    }
    if (prefix === 'regiao' || prefix === 'region') {
      const region = inferIssuePageRegion(issue.selector, issue.elementRef);
      if (val === 'template') {
        return isTemplateShellRegion(region);
      }
      const mapped = REGION_ALIASES[val];
      if (mapped) {
        return mapped.includes(region);
      }
      return region.includes(val);
    }
    if (prefix === 'tipo' || prefix === 'sev' || prefix === 'severity') {
      if (val === 'erro' || val === 'error' || val === 'erros') {
        return issue.severity === 'error';
      }
      if (val === 'aviso' || val === 'warning' || val === 'avisos') {
        return issue.severity === 'warning';
      }
    }
    if (prefix === 'impacto' || prefix === 'impact') {
      const mappedIntensity = INTENSITY_ALIASES[val];
      if (mappedIntensity) {
        return intensities.includes(mappedIntensity);
      }
      return normalizeSearchText(disabilityTerms).includes(val);
    }
    if (prefix === 'confianca' || prefix === 'confidence') {
      const conf = issue.confidence ?? resolveRuleConfidence(issue.ruleId);
      if (val === 'certeza' || val === 'certain') {
        return conf === 'certain';
      }
      if (val === 'revisar' || val === 'needs-review' || val === 'review') {
        return conf === 'needs-review';
      }
    }
    if (prefix === 'seletor' || prefix === 'selector') {
      return normalizeSearchText(issue.selector).includes(val);
    }
    if (prefix === 'categoria' || prefix === 'category' || prefix === 'cat') {
      const mappedCat = CATEGORY_ALIASES[val];
      if (mappedCat) {
        return issue.category === mappedCat;
      }
      return issue.category.includes(val);
    }
  }
  if (haystack.includes(token)) {
    return true;
  }
  const synonyms = LAY_SEARCH_SYNONYMS[token];
  if (synonyms) {
    return synonyms.some((syn) => haystack.includes(syn) || issue.category.includes(syn));
  }
  return false;
}

function matchesSearchToken(
  issue: AuditIssue,
  rawToken: string,
  haystack: string,
  disabilityTerms: string = '',
  intensities: ReadonlyArray<string> = [],
): boolean {
  if (rawToken.startsWith('-') && rawToken.length >= 2) {
    return !matchesSingleSearchToken(
      issue,
      rawToken.slice(1),
      haystack,
      disabilityTerms,
      intensities,
    );
  }
  return matchesSingleSearchToken(issue, rawToken, haystack, disabilityTerms, intensities);
}

function matchesScopedElement(issue: AuditIssue, scopedSelector: string): boolean {
  const cleanScope = scopedSelector.trim();
  if (!cleanScope) {
    return true;
  }
  if (issue.selector === cleanScope || issue.selector.startsWith(`${cleanScope} `)) {
    return true;
  }
  if (issue.selector.startsWith(`${cleanScope}>`) || issue.selector.startsWith(`${cleanScope}:`)) {
    return true;
  }
  return issue.selector.includes(cleanScope);
}

/**
 * Filtra problemas por categoria, severidade, nível WCAG, deficiência, confiança,
 * prioridade, novidades do baseline, viewport visível, supressões locais e busca sem acentos
 * com suporte a múltiplos tokens e prefixos (`wcag:`, `regra:`, `nivel:`, `tag:`, `autofix:`).
 */
export function filterAuditIssues(
  issues: AuditIssue[],
  state: IssueFilterState,
  actionPlan?: AccessibilityActionPlan,
  context?: IssueFilterContext,
): AuditIssue[] {
  const normalizedQuery = normalizeSearchText(state.query);
  const queryTokens = normalizedQuery ? normalizedQuery.split(/\s+/).filter(Boolean) : [];
  const disabilityFilter = state.disability ?? 'all';
  const confidenceFilter = state.confidence ?? 'all';
  const priorityFocus = state.priorityFocus ?? 'all';
  const localSuppressions = context?.localSuppressions ?? [];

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
    if (!state.showSuppressed && localSuppressions.length > 0) {
      if (findMatchingLocalSuppression(issue, localSuppressions)) {
        return false;
      }
    }
    if (state.onlyNew && context?.newIssueIds && !context.newIssueIds.has(issue.id)) {
      return false;
    }
    if (state.onlyInViewport && !isIssueIntersectingViewport(issue)) {
      return false;
    }
    if (
      state.hidePassedFixes &&
      context?.passedLiveFixIds &&
      context.passedLiveFixIds.has(issue.id)
    ) {
      return false;
    }
    if (
      state.hideReviewed &&
      context?.reviewedIssueKeys &&
      context.reviewedIssueKeys.size > 0 &&
      context.reviewedIssueKeys.has(computeResilientIssueFingerprint(issue))
    ) {
      return false;
    }
    if (state.onlyAutoFixable && !hasAutoFixCandidate(issue)) {
      return false;
    }
    if (state.contentEditorOnly && !isContentEditorRule(issue.ruleId)) {
      return false;
    }
    if (state.scopedElementSelector && !matchesScopedElement(issue, state.scopedElementSelector)) {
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
    if (queryTokens.length === 0) {
      return true;
    }
    const disabilityTerms = affectedEntries
      .map((entry) => `${formatDisabilityGroupLabel(entry.group, 'pt-BR')} ${entry.en301549Clause}`)
      .join(' ');
    const techTerms = (issue.assistiveTechnologies ?? profile.assistiveTechnologies)
      .map((tech) => formatAssistiveTechLabel(tech, 'pt-BR'))
      .join(' ');
    const haystack = normalizeSearchText(
      [
        issue.title,
        issue.description,
        issue.ruleId,
        issue.wcagCriterion,
        issue.selector,
        issue.snippet,
        issue.userImpactSummary ?? profile.howItAffects,
        disabilityTerms,
        techTerms,
      ].join(' '),
    );
    const intensities = affectedEntries.map((entry) => entry.intensity);
    return queryTokens.every((token) =>
      matchesSearchToken(issue, token, haystack, disabilityTerms, intensities),
    );
  });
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
  if (state.onlyNew) count += 1;
  if (state.onlyInViewport) count += 1;
  if (state.showSuppressed) count += 1;
  if (state.hidePassedFixes) count += 1;
  if (state.hideReviewed) count += 1;
  if (state.onlyAutoFixable) count += 1;
  if (state.contentEditorOnly) count += 1;
  if (state.scopedElementSelector) count += 1;
  if (state.query.trim().length > 0) count += 1;
  if (state.groupByRule) count += 1;
  if (state.groupByComponent) count += 1;
  if (state.mutedRuleIds.size > 0) count += 1;
  return count;
}
