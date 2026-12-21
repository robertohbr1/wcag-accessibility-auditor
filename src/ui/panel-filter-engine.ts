import { inferIssuePageRegion, isTemplateShellRegion } from '../analyzers/action-plan-builder';
import { isContentEditorRule } from '../analyzers/content-editor-rules';
import {
  formatAssistiveTechLabel,
  formatDisabilityGroupLabel,
} from '../analyzers/disability-impact-metadata';
import { resolveRuleUserImpact } from '../analyzers/disability-impact-registry';
import { prioritizeAuditIssues } from '../analyzers/impact-prioritizer';
import { findMatchingLocalSuppression } from '../analyzers/local-suppressions';
import { resolveRuleConfidence } from '../analyzers/rule-confidence';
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
  showSuppressed?: boolean;
  hidePassedFixes?: boolean;
  contentEditorOnly?: boolean;
  sortBy?: IssueSortMode;
  viewMode?: IssueViewMode;
  query: string;
  groupByRule: boolean;
  mutedRuleIds: Set<string>;
}

export interface IssueFilterContext {
  localSuppressions?: LocalSuppressionEntry[];
  newIssueIds?: ReadonlySet<string>;
  passedLiveFixIds?: ReadonlySet<string>;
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
 * Filtra problemas por categoria, severidade, nível WCAG, deficiência, confiança,
 * prioridade, novidades do baseline, supressões locais e busca textual.
 */
export function filterAuditIssues(
  issues: AuditIssue[],
  state: IssueFilterState,
  actionPlan?: AccessibilityActionPlan,
  context?: IssueFilterContext,
): AuditIssue[] {
  const normalizedQuery = state.query.trim().toLowerCase();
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
    if (
      state.hidePassedFixes &&
      context?.passedLiveFixIds &&
      context.passedLiveFixIds.has(issue.id)
    ) {
      return false;
    }
    if (state.contentEditorOnly && !isContentEditorRule(issue.ruleId)) {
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
  if (state.showSuppressed) count += 1;
  if (state.hidePassedFixes) count += 1;
  if (state.contentEditorOnly) count += 1;
  if (state.query.trim().length > 0) count += 1;
  if (state.groupByRule) count += 1;
  if (state.mutedRuleIds.size > 0) count += 1;
  return count;
}
