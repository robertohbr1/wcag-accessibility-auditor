import { formatIssueAsMarkdownTicket } from '../analyzers/action-plan-builder';
import { formatProfileReference } from '../analyzers/compliance-profiles';
import { isContentEditorRule } from '../analyzers/content-editor-rules';
import {
  ALL_DISABILITY_GROUPS,
  DISABILITY_GROUP_METADATA,
  formatAssistiveTechLabel,
  formatDisabilityGroupLabel,
  formatDisabilityImpactBadgeText,
  formatIntensityLabel,
} from '../analyzers/disability-impact-metadata';
import {
  resolveRuleUserImpact,
  summarizeImpactByEn301549Clause,
} from '../analyzers/disability-impact-registry';
import { prioritizeAuditIssues } from '../analyzers/impact-prioritizer';
import { summarizeManualChecklist } from '../analyzers/manual-checklist';
import { buildWcagCoverageMatrix } from '../analyzers/wcag-coverage-matrix';
import { getReportI18n, ReportI18nStrings } from '../i18n/report-i18n';
import { isSafeEvidenceImageDataUrl } from '../ui/evidence-capture';
import { evaluatePageReadiness } from '../ui/panel-readiness';
import {
  AssistiveTechnologyId,
  AuditCategory,
  AuditIssue,
  AuditReport,
  ComplianceProfileId,
  CriterionCoverageKind,
  CriterionVerificationStatus,
  DisabilityGroupImpactEntry,
  ManualCheckStatus,
  PlainLanguageFindingKind,
  ReportExportOptions,
  ReportLocale,
} from '../types/audit';
import { escapeHtml } from '../utils/text-format';
import { REPORT_HTML_STYLE, REPORT_INTERACTIVE_SCRIPT } from './report-html-assets';
import { groupIssuesByRule } from './report-comparison';

export { escapeHtml };

export function isSafeHttpsUrl(rawUrl: string | undefined): rawUrl is string {
  return Boolean(rawUrl && /^https:\/\//i.test(rawUrl.trim()));
}

function renderCriterionCell(
  criterion: string,
  level: string,
  wcagUrl?: string,
  profileRef?: string,
): string {
  const label = `${escapeHtml(criterion)} (${escapeHtml(level)})`;
  const wcagHtml = !isSafeHttpsUrl(wcagUrl)
    ? label
    : `<a class="wcag-link" href="${escapeHtml(wcagUrl)}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  return profileRef ? `${wcagHtml}<br><small>${escapeHtml(profileRef)}</small>` : wcagHtml;
}

function renderIssueSolutionCell(issue: AuditIssue, strings: ReportI18nStrings): string {
  const parts = [`<div>${escapeHtml(issue.recommendation)}</div>`];

  if (issue.suggestedColorHex) {
    const safeHex = escapeHtml(issue.suggestedColorHex);
    parts.push(
      `<div class="suggested-color">${escapeHtml(strings.suggestedColorLabel)} <span class="swatch" style="background:${safeHex}"></span> <code>${safeHex}</code></div>`,
    );
  }

  if (issue.fixExample) {
    parts.push(
      `<div class="fix-example">` +
        `<div class="fix-line fix-before"><strong>${escapeHtml(strings.beforeLabel)}</strong> <code>${escapeHtml(issue.fixExample.before)}</code></div>` +
        `<div class="fix-line fix-after"><strong>${escapeHtml(strings.afterLabel)}</strong> <code>${escapeHtml(issue.fixExample.after)}</code></div>` +
        `</div>`,
    );
  }

  if (isSafeEvidenceImageDataUrl(issue.screenshotDataUrl)) {
    parts.push(
      `<figure class="evidence-shot">` +
        `<img src="${escapeHtml(issue.screenshotDataUrl)}" alt="Evidência visual: ${escapeHtml(issue.title)}" loading="lazy">` +
        `<figcaption>Evidência capturada (${escapeHtml(issue.selector)})</figcaption>` +
        `</figure>`,
    );
  }

  return parts.join('');
}

function renderDisabilityImpactBadgesHtml(
  ruleId: string,
  wcagCriterion: string,
  category: AuditCategory,
  locale: ReportLocale,
  explicitDisabilities?: DisabilityGroupImpactEntry[],
  explicitTechs?: AssistiveTechnologyId[],
  explicitHowItAffects?: string,
): { badgesHtml: string; howHtml: string; groupKeys: string[] } {
  const fallback = resolveRuleUserImpact(ruleId, wcagCriterion, category);
  const disabilities = explicitDisabilities ?? fallback.affectedUsers;
  const techs = explicitTechs ?? fallback.assistiveTechnologies;
  const how = explicitHowItAffects ?? fallback.howItAffects;

  const badgesHtml = disabilities
    .map((entry) => {
      const meta = DISABILITY_GROUP_METADATA[entry.group];
      const title = meta
        ? `${meta.en301549Names[locale] || meta.en301549Names['pt-BR']}`
        : entry.en301549Clause;
      return `<span class="badge badge-impact-${escapeHtml(entry.intensity)}" title="${escapeHtml(title)}">${escapeHtml(formatDisabilityImpactBadgeText(entry, locale))}</span>`;
    })
    .join(' ');

  const techLine =
    techs.length > 0
      ? `<div class="impact-at-line"><strong>${escapeHtml(locale === 'en' ? 'AT:' : 'TA:')}</strong> ${escapeHtml(techs.map((t) => formatAssistiveTechLabel(t, locale)).join(' · '))}</div>`
      : '';
  const howLine = how
    ? `<div class="impact-how-box"><strong>${escapeHtml(locale === 'en' ? 'How it affects:' : locale === 'es' ? 'Cómo afecta:' : 'Como isso afeta:')}</strong> ${escapeHtml(how)}</div>`
    : '';

  return {
    badgesHtml,
    howHtml: `<div class="impact-badges-row">${badgesHtml}</div>${techLine}${howLine}`,
    groupKeys: disabilities.map((d) => d.group),
  };
}

function renderDetailedIssuesRows(
  report: AuditReport,
  strings: ReportI18nStrings,
  profile: ComplianceProfileId,
): string {
  if (report.issues.length === 0) {
    return `<tr><td colspan="6">${escapeHtml(strings.noIssuesFound)}</td></tr>`;
  }
  return report.issues
    .map((issue) => {
      const snippetBlock = issue.snippet
        ? `<div class="snippet-wrap"><code class="snippet-code">${escapeHtml(issue.snippet)}</code></div>`
        : '';
      const profileRef = formatProfileReference(issue, profile);
      const impact = renderDisabilityImpactBadgesHtml(
        issue.ruleId,
        issue.wcagCriterion,
        issue.category,
        strings.locale,
        issue.affectedDisabilities,
        issue.assistiveTechnologies,
        issue.userImpactSummary,
      );
      const isContent = isContentEditorRule(issue.ruleId);
      const searchText =
        `${issue.title} ${issue.description} ${issue.ruleId} ${issue.wcagCriterion} ${issue.selector}`
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase();
      const ticketMd = formatIssueAsMarkdownTicket(issue);
      const copyTicketBtn = `<button type="button" class="copy-ticket-btn" data-ticket="${escapeHtml(ticketMd)}">📋 Copiar tarefa</button>`;
      return (
        `<tr data-severity="${escapeHtml(issue.severity)}" data-category="${escapeHtml(issue.category)}" data-rule-id="${escapeHtml(issue.ruleId)}" data-content-editor="${isContent ? 'true' : 'false'}" data-search-text="${escapeHtml(searchText)}" data-disabilities="${escapeHtml(impact.groupKeys.join(','))}">` +
        `<td><span class="badge badge-${escapeHtml(issue.severity)}">${issue.severity === 'error' ? escapeHtml(strings.sevError) : escapeHtml(strings.sevWarning)}</span></td>` +
        `<td>${escapeHtml(issue.category)}</td>` +
        `<td>${renderCriterionCell(issue.wcagCriterion, issue.wcagLevel, issue.wcagUrl, profileRef)}</td>` +
        `<td><strong>${escapeHtml(issue.title)}</strong><br><small>${escapeHtml(issue.description)}</small>${impact.howHtml}${snippetBlock}</td>` +
        `<td>${renderIssueSolutionCell(issue, strings)}<div class="ticket-action-wrap">${copyTicketBtn}</div></td>` +
        `<td><code>${escapeHtml(issue.selector)}</code></td></tr>`
      );
    })
    .join('');
}

function renderGroupedIssuesRows(
  report: AuditReport,
  strings: ReportI18nStrings,
  profile: ComplianceProfileId,
): string {
  const buckets = groupIssuesByRule(report.issues);
  if (buckets.length === 0) {
    return `<tr><td colspan="6">${escapeHtml(strings.noIssuesFound)}</td></tr>`;
  }
  return buckets
    .map((bucket) => {
      const selectorsHtml = bucket.issues
        .map((item) => `<code>${escapeHtml(item.selector)}</code>`)
        .join('<br>');
      const sample = bucket.issues[0];
      const profileRef = sample
        ? formatProfileReference(sample, profile)
        : bucket.emagRecommendation;
      const impact = renderDisabilityImpactBadgesHtml(
        bucket.ruleId,
        bucket.wcagCriterion,
        bucket.category,
        strings.locale,
        bucket.affectedDisabilities ?? sample?.affectedDisabilities,
        bucket.assistiveTechnologies ?? sample?.assistiveTechnologies,
        bucket.userImpactSummary ?? sample?.userImpactSummary,
      );
      return (
        `<tr>` +
        `<td><span class="badge badge-${escapeHtml(bucket.severity)}">${bucket.severity === 'error' ? escapeHtml(strings.sevError) : escapeHtml(strings.sevWarning)}</span></td>` +
        `<td><strong>${bucket.issues.length}×</strong></td>` +
        `<td>${renderCriterionCell(bucket.wcagCriterion, bucket.wcagLevel, bucket.wcagUrl, profileRef)}</td>` +
        `<td><strong>${escapeHtml(bucket.title)}</strong><br><small>Rule: <code>${escapeHtml(bucket.ruleId)}</code></small>${impact.howHtml}</td>` +
        `<td>${escapeHtml(bucket.recommendation)}</td>` +
        `<td>${selectorsHtml}</td></tr>`
      );
    })
    .join('');
}

function renderContrastTableRows(report: AuditReport, strings: ReportI18nStrings): string {
  if (report.contrastMeasurements.length === 0) {
    return `<tr><td colspan="5">${escapeHtml(strings.noContrastRecorded)}</td></tr>`;
  }
  const failedFirst = [...report.contrastMeasurements].sort(
    (a, b) => Number(a.passed) - Number(b.passed),
  );
  return failedFirst
    .map((m) => {
      const statusKey = m.passed ? 'pass' : m.needsManualReview ? 'manual' : 'fail';
      const badgeClass = m.passed
        ? 'badge-ok'
        : m.needsManualReview
          ? 'badge-warning'
          : 'badge-error';
      const badgeLabel = m.passed
        ? strings.statusApproved
        : m.needsManualReview
          ? strings.statusManual
          : strings.statusFailed;
      const apcaSuffix =
        m.apcaLc !== undefined && m.apcaRequiredLc !== undefined
          ? `<br><small>APCA Lc: ${m.apcaLc} (mín. ${m.apcaRequiredLc})</small>`
          : '';
      const ratioLabel = m.needsManualReview
        ? `Imagem (mín. ${m.requiredRatio.toFixed(1)}:1)`
        : `<strong>${m.contrastRatio.toFixed(2)}:1</strong> (mín. ${m.requiredRatio.toFixed(1)}:1)${apcaSuffix}`;
      const suggestionHtml =
        !m.passed && m.suggestedForegroundHex
          ? `<div class="suggested-color">${escapeHtml(strings.suggestionLabel)} <span class="swatch" style="background:${escapeHtml(m.suggestedForegroundHex)}"></span> <code>${escapeHtml(m.suggestedForegroundHex)}</code>` +
            `${m.suggestedContrastRatio ? ` (${m.suggestedContrastRatio.toFixed(2)}:1)` : ''}</div>`
          : '';
      const placeholderBadge =
        m.sourceType === 'placeholder'
          ? '<span class="badge badge-placeholder">placeholder</span> '
          : '';

      return (
        `<tr data-status="${statusKey}"><td><span class="badge ${badgeClass}">${escapeHtml(badgeLabel)}</span></td>` +
        `<td>${ratioLabel}</td>` +
        `<td>${m.fontSizePx}px / ${m.fontWeight} (${m.isLargeText ? escapeHtml(strings.largeText) : escapeHtml(strings.normalText)})</td>` +
        `<td><span class="swatch" style="background:${escapeHtml(m.foregroundHex)}"></span> ${escapeHtml(m.foregroundHex)} / ` +
        `<span class="swatch" style="background:${escapeHtml(m.backgroundHex)}"></span> ${escapeHtml(m.backgroundHex)}${suggestionHtml}</td>` +
        `<td>${placeholderBadge}${escapeHtml(m.textSample)}</td></tr>`
      );
    })
    .join('');
}

function renderSkippedIframesAlert(report: AuditReport, strings: ReportI18nStrings): string {
  const skipped = report.skippedIframes;
  if (!skipped || skipped.length === 0) {
    return '';
  }
  const items = skipped
    .map(
      (s) =>
        `<li><code>${escapeHtml(s.selector)}</code> — ${escapeHtml(s.origin)} (${escapeHtml(s.reason)})${s.title ? `: ${escapeHtml(s.title)}` : ''}</li>`,
    )
    .join('');
  return (
    `<div class="iframe-alert"><strong>⚠ ${escapeHtml(strings.secSkippedIframes(skipped.length))}</strong>` +
    `<ul>${items}</ul></div>`
  );
}

const COVERAGE_KIND_LABELS: Record<CriterionCoverageKind, string> = {
  automated: 'Automatizado',
  partial: 'Parcial (Heurístico)',
  manual: 'Manual',
  'not-tested': 'Não testado',
};

const COVERAGE_STATUS_BADGE: Record<CriterionVerificationStatus, { cls: string; label: string }> = {
  pass: { cls: 'badge-ok', label: 'Aprovado' },
  fail: { cls: 'badge-error', label: 'Reprovado' },
  partial: { cls: 'badge-warning', label: 'Parcial (Avisos)' },
  'manual-pending': { cls: 'badge-warning', label: 'Manual Pendente' },
  'not-applicable': { cls: 'badge-placeholder', label: 'N/A' },
  'not-evaluated': { cls: 'badge-muted', label: 'Não avaliado' },
};

function renderCoverageMatrixSection(
  report: AuditReport,
  strings: ReportI18nStrings,
  options: ReportExportOptions,
): string {
  const matrix =
    report.coverageMatrix ??
    buildWcagCoverageMatrix(report, {
      includeAAA: Boolean(options.includeAAA),
      locale: strings.locale,
    });

  const rows = matrix.criteria
    .map((entry) => {
      const badge = COVERAGE_STATUS_BADGE[entry.status];
      const refs = [
        ...entry.automatedRuleIds.slice(0, 4).map((r) => `<code>${escapeHtml(r)}</code>`),
        ...entry.manualCheckIds.map((m) => `<code>${escapeHtml(m)}</code>`),
      ].join(' ');
      return (
        `<tr data-cov-status="${escapeHtml(entry.status)}" data-cov-kind="${escapeHtml(entry.coverageKind)}">` +
        `<td><strong>${escapeHtml(entry.code)}</strong> ${escapeHtml(entry.name)}</td>` +
        `<td>${escapeHtml(entry.level)}</td>` +
        `<td>${escapeHtml(COVERAGE_KIND_LABELS[entry.coverageKind])}</td>` +
        `<td><span class="badge ${badge.cls}">${escapeHtml(badge.label)}</span></td>` +
        `<td>${refs || '<small>-</small>'}</td></tr>`
      );
    })
    .join('');

  return (
    `<h2>${escapeHtml(strings.secCoverage(matrix.summary.totalCriteria))}</h2>` +
    `<div class="meta">Automatizados: <strong>${matrix.summary.automatedCount}</strong> | Parciais: <strong>${matrix.summary.partialCount}</strong> | Manuais: <strong>${matrix.summary.manualOnlyCount}</strong> | Não testados: <strong>${matrix.summary.notTestedCount}</strong></div>` +
    `<div class="filter-controls">` +
    `<div class="filter-group">${escapeHtml(strings.filterStatus)} ` +
    `<button type="button" class="flt-btn" data-cov-filter="all" aria-pressed="true">${escapeHtml(strings.filterAll)}</button>` +
    `<button type="button" class="flt-btn" data-cov-filter="fail" aria-pressed="false">${escapeHtml(strings.filterFail)}</button>` +
    `<button type="button" class="flt-btn" data-cov-filter="pending" aria-pressed="false">${escapeHtml(strings.statusManual)}</button>` +
    `<button type="button" class="flt-btn" data-cov-filter="not-tested" aria-pressed="false">Não testados</button>` +
    `<button type="button" class="flt-btn" data-cov-filter="pass" aria-pressed="false">${escapeHtml(strings.filterPass)}</button></div>` +
    `</div>` +
    `<table><thead><tr><th>${escapeHtml(strings.vpatColCriterion)}</th><th>${escapeHtml(strings.vpatColLevel)}</th><th>Cobertura</th><th>${escapeHtml(strings.colStatus)}</th><th>Regras / Checklist</th></tr></thead>` +
    `<tbody id="coverage-matrix-body">${rows}</tbody></table>`
  );
}

function renderManualChecklistSection(report: AuditReport, strings: ReportI18nStrings): string {
  const items = report.manualChecklist;
  if (!items || items.length === 0) {
    return '';
  }
  const summary = summarizeManualChecklist(items);
  const getMeta = (status: ManualCheckStatus): { label: string; cls: string } => {
    if (status === 'pass') return { label: strings.okLabel, cls: 'badge-ok' };
    if (status === 'fail') return { label: strings.statusFailed, cls: 'badge-error' };
    if (status === 'not-applicable') return { label: 'N/A', cls: 'badge-placeholder' };
    return { label: strings.locale === 'pt-BR' ? 'Pendente' : 'Pending', cls: 'badge-warning' };
  };
  const rows = items
    .map((item) => {
      const meta = getMeta(item.status);
      return (
        `<tr><td><span class="badge ${meta.cls}">${escapeHtml(meta.label)}</span></td>` +
        `<td>${escapeHtml(item.wcagCriterion)} (${escapeHtml(item.wcagLevel)})</td>` +
        `<td><strong>${escapeHtml(item.title)}</strong><br><small>${escapeHtml(item.guidance)}</small></td>` +
        `<td>${item.notes.trim() ? escapeHtml(item.notes) : `<small>${escapeHtml(strings.noNotes)}</small>`}</td></tr>`
      );
    })
    .join('');

  return (
    `<h2>${escapeHtml(strings.secManual(summary.passed, summary.total))}</h2>` +
    `<div class="meta">OK: <strong>${summary.passed}</strong> | ${escapeHtml(strings.statusFailed)}: <strong>${summary.failed}</strong> | N/A: <strong>${summary.notApplicable}</strong> | Pending: <strong>${summary.pending}</strong></div>` +
    `<table><thead><tr><th>${escapeHtml(strings.colStatus)}</th><th>${escapeHtml(strings.colWcag)}</th><th>${escapeHtml(strings.colVerification)}</th><th>${escapeHtml(strings.colNotes)}</th></tr></thead>` +
    `<tbody>${rows}</tbody></table>`
  );
}

const LANG_KIND_LABELS: Record<PlainLanguageFindingKind, string> = {
  'plain-language': 'Linguagem Simples',
  'gender-neutral': 'Sem Gênero',
  'ambiguous-text': 'Texto Dúbio',
};

function renderPlainLanguageSection(report: AuditReport, strings: ReportI18nStrings): string {
  const findings = report.plainLanguageFindings;
  if (!findings || findings.length === 0) {
    return '';
  }
  const rows = findings
    .map((item) => {
      const scoreBadge =
        item.readabilityScore !== undefined
          ? `<br><small>Flesch PT-BR: ${item.readabilityScore}/100</small>`
          : '';
      return (
        `<tr data-lang-kind="${escapeHtml(item.kind)}">` +
        `<td><span class="badge badge-warning">${escapeHtml(LANG_KIND_LABELS[item.kind])}</span>${scoreBadge}</td>` +
        `<td>${escapeHtml(item.reasons.join(' '))}</td>` +
        `<td class="fix-before">${escapeHtml(item.currentText)}</td>` +
        `<td class="fix-after">${escapeHtml(item.suggestedText)}</td>` +
        `<td><code>${escapeHtml(item.selector)}</code></td></tr>`
      );
    })
    .join('');

  return (
    `<h2>${escapeHtml(strings.secLanguage(findings.length))}</h2>` +
    `<div class="filter-controls"><div class="filter-group">${escapeHtml(strings.colType)}: ` +
    `<button type="button" class="flt-btn" data-lang-filter="all" aria-pressed="true">${escapeHtml(strings.filterAll)}</button>` +
    `<button type="button" class="flt-btn" data-lang-filter="plain-language" aria-pressed="false">Linguagem Simples</button>` +
    `<button type="button" class="flt-btn" data-lang-filter="gender-neutral" aria-pressed="false">Sem Gênero</button>` +
    `<button type="button" class="flt-btn" data-lang-filter="ambiguous-text" aria-pressed="false">Texto Dúbio</button></div></div>` +
    `<table><thead><tr><th>${escapeHtml(strings.colType)}</th><th>${escapeHtml(strings.colReasons)}</th><th>${escapeHtml(strings.colCurrentVersion)}</th><th>${escapeHtml(strings.colSuggestedVersion)}</th><th>${escapeHtml(strings.colSelector)}</th></tr></thead>` +
    `<tbody id="lang-findings-body">${rows}</tbody></table>`
  );
}

function renderDisabilityImpactChartSection(
  report: AuditReport,
  strings: ReportI18nStrings,
): string {
  if (report.issues.length === 0) {
    return '';
  }
  const summaries = summarizeImpactByEn301549Clause(report.issues);
  const maxTotal = Math.max(1, ...summaries.map((s) => s.totalCount));
  const locale = strings.locale;

  const barsHtml = summaries
    .filter((s) => s.totalCount > 0)
    .map((s) => {
      const meta = DISABILITY_GROUP_METADATA[s.group];
      const blocksPct = Math.round((s.blocksCount / maxTotal) * 100);
      const hindersPct = Math.round((s.hindersCount / maxTotal) * 100);
      const incPct = Math.round((s.inconveniencesCount / maxTotal) * 100);
      const techText = s.assistiveTechnologies
        .map((t) => formatAssistiveTechLabel(t, locale))
        .join(', ');
      const breakdown =
        `${formatIntensityLabel('blocks', locale)}: ${s.blocksCount}, ` +
        `${formatIntensityLabel('hinders', locale)}: ${s.hindersCount}, ` +
        `${formatIntensityLabel('inconveniences', locale)}: ${s.inconveniencesCount}`;

      return (
        `<div class="disability-chart-row">` +
        `<div class="disability-chart-label"><strong>${escapeHtml(meta.icon)} ${escapeHtml(formatDisabilityGroupLabel(s.group, locale))}</strong> <small>[EN 301 549 ${escapeHtml(s.clause)}]</small></div>` +
        `<div class="disability-bar-track" role="img" aria-label="${escapeHtml(`${formatDisabilityGroupLabel(s.group, locale)}: ${s.totalCount} (${breakdown})`)}">` +
        (blocksPct > 0
          ? `<span class="disability-bar-seg seg-blocks" style="width:${blocksPct}%" title="${escapeHtml(formatIntensityLabel('blocks', locale))}: ${s.blocksCount}"></span>`
          : '') +
        (hindersPct > 0
          ? `<span class="disability-bar-seg seg-hinders" style="width:${hindersPct}%" title="${escapeHtml(formatIntensityLabel('hinders', locale))}: ${s.hindersCount}"></span>`
          : '') +
        (incPct > 0
          ? `<span class="disability-bar-seg seg-inc" style="width:${incPct}%" title="${escapeHtml(formatIntensityLabel('inconveniences', locale))}: ${s.inconveniencesCount}"></span>`
          : '') +
        `</div>` +
        `<div class="disability-chart-meta"><strong>${s.totalCount}</strong> (${escapeHtml(breakdown)})${techText ? ` · <em>${escapeHtml(techText)}</em>` : ''}</div>` +
        `</div>`
      );
    })
    .join('');

  return (
    `<h2>${escapeHtml(strings.secDisabilityImpact)}</h2>` +
    `<p class="meta">${escapeHtml(strings.disabilityChartSubtitle)}</p>` +
    `<div class="disability-chart" aria-label="${escapeHtml(strings.secDisabilityImpact)}">${barsHtml}</div>`
  );
}

function renderImpactPrioritySection(report: AuditReport, locale: ReportLocale): string {
  if (report.issues.length === 0) {
    return '';
  }
  const impact = prioritizeAuditIssues(report.issues);
  const rows = impact.prioritizedBuckets
    .slice(0, 12)
    .map((b) => {
      const groupBadges = (b.affectedUsers ?? [])
        .map(
          (entry) =>
            `<span class="badge badge-impact-${escapeHtml(entry.intensity)}">${escapeHtml(formatDisabilityImpactBadgeText(entry, locale))}</span>`,
        )
        .join(' ');
      const fallbackLabels = b.affectedGroups
        .map((g) => escapeHtml(formatDisabilityGroupLabel(g, locale, true)))
        .join(', ');
      return (
        `<tr><td><span class="badge ${b.severity === 'error' ? 'badge-error' : 'badge-warning'}">${escapeHtml(b.tier.toUpperCase())}</span></td>` +
        `<td><strong>${b.impactScore}/100</strong></td>` +
        `<td>${escapeHtml(b.estimatedEffort)}</td>` +
        `<td><code>${escapeHtml(b.ruleId)}</code> (${b.occurrences}×)</td>` +
        `<td>${groupBadges || fallbackLabels}</td></tr>`
      );
    })
    .join('');

  return (
    `<h2>Priorização por Impacto Real (${impact.prioritizedBuckets.length} regra(s))</h2>` +
    `<table><thead><tr><th>Prioridade</th><th>Impacto</th><th>Esforço</th><th>Regra</th><th>Grupos Afetados</th></tr></thead>` +
    `<tbody>${rows}</tbody></table>`
  );
}

/**
 * Gera um documento HTML autocontido, interativo e imprimível com suporte a idioma (`pt-BR`, `en`, `es`)
 * e perfil de conformidade (`emag-3.1`, `en-301-549`, `rgaa-4.1`, `wcag22-aa`, `wcag22-aaa`).
 */
export function buildInteractiveHtmlReport(
  report: AuditReport,
  options: ReportExportOptions = {},
): string {
  const strings = getReportI18n(options.locale);
  const profile: ComplianceProfileId = options.profile ?? 'emag-3.1';
  const statusText = report.summary.meetsMinimumWcagAPlusContrast
    ? strings.statusPass
    : strings.statusFail(report.summary.errorCount, report.summary.warningCount);
  const statusClass = report.summary.meetsMinimumWcagAPlusContrast ? 'status-pass' : 'status-fail';
  const durationSuffix = report.performanceProfile
    ? ` | <strong>Tempo:</strong> ${report.performanceProfile.totalDurationMs} ms`
    : '';

  const keyboardRows = report.keyboardStops
    .map(
      (stop) =>
        `<tr><td>#${stop.order}</td><td>${stop.tabIndex}</td><td>${escapeHtml(stop.role)}</td>` +
        `<td>${escapeHtml(stop.accessibleName)}</td><td>${stop.hasOrderAnomaly ? `<span class="badge badge-error">${escapeHtml(strings.visualJump)}</span> ${escapeHtml(stop.anomalyReason || '')}` : escapeHtml(strings.sequenceOk)}</td>` +
        `<td><code>${escapeHtml(stop.selector)}</code></td></tr>`,
    )
    .join('');

  const srRows = report.screenReaderItems
    .map(
      (item) =>
        `<tr><td>#${item.order}</td><td>${escapeHtml(item.category)}</td><td>${escapeHtml(item.announcementPreview)}</td>` +
        `<td><span class="badge ${item.hasIssue ? 'badge-error' : 'badge-ok'}">${item.hasIssue ? escapeHtml(strings.withFailure) : escapeHtml(strings.okLabel)}</span></td>` +
        `<td><code>${escapeHtml(item.selector)}</code></td></tr>`,
    )
    .join('');

  const linearNodes = report.linearReadingFlow;
  const linearHtml =
    linearNodes && linearNodes.length > 0
      ? `<h3>${escapeHtml(strings.secLinearFlow(linearNodes.length))}</h3>` +
        `<div class="filter-controls"><div class="filter-group">${escapeHtml(strings.displayLabel)} ` +
        `<button type="button" class="flt-btn" data-linear-filter="all" aria-pressed="true">${escapeHtml(strings.filterAll)}</button>` +
        `<button type="button" class="flt-btn" data-linear-filter="spoken" aria-pressed="false">${escapeHtml(strings.spokenLabel)}</button>` +
        `<button type="button" class="flt-btn" data-linear-filter="aria-hidden" aria-pressed="false">${escapeHtml(strings.hiddenLabel)}</button></div></div>` +
        `<table><thead><tr><th>${escapeHtml(strings.colOrder)}</th><th>${escapeHtml(strings.colState)}</th><th>${escapeHtml(strings.colType)}</th><th>${escapeHtml(strings.colContent)}</th><th>${escapeHtml(strings.colSelector)}</th></tr></thead>` +
        `<tbody id="linear-flow-body">${linearNodes
          .map(
            (n) =>
              `<tr data-linear-status="${escapeHtml(n.status)}"><td>#${n.order}</td><td><span class="badge ${n.status === 'aria-hidden' ? 'badge-hidden' : 'badge-ok'}">${escapeHtml(n.status === 'aria-hidden' ? strings.hiddenLabel : strings.spokenLabel)}</span></td><td>${escapeHtml(n.kind)} (${escapeHtml(n.role)})</td><td>${escapeHtml(n.text)}</td><td><code>${escapeHtml(n.selector)}</code></td></tr>`,
          )
          .join('')}</tbody></table>`
      : '';

  return (
    `<!DOCTYPE html><html lang="${escapeHtml(strings.locale)}"><head><meta charset="UTF-8">` +
    `<title>${escapeHtml(strings.htmlTitlePrefix)} - ${escapeHtml(report.pageTitle)}</title>` +
    `<style>${REPORT_HTML_STYLE}</style></head><body><div class="container">` +
    `<h1>${escapeHtml(strings.htmlReportHeading)}</h1>` +
    `<div class="meta"><div><strong>${escapeHtml(strings.pageLabel)}:</strong> ${escapeHtml(report.pageTitle)}</div>` +
    `<div><strong>${escapeHtml(strings.urlLabel)}:</strong> ${escapeHtml(report.url)}</div>` +
    `<div><strong>${escapeHtml(strings.langLabel)}:</strong> ${escapeHtml(report.documentLang)} | <strong>${escapeHtml(strings.dateLabel)}:</strong> ${escapeHtml(report.auditedAtIso)} | <strong>${escapeHtml(strings.profileLabel)}:</strong> ${escapeHtml(profile)}${durationSuffix}</div></div>` +
    (() => {
      const readiness = evaluatePageReadiness(report);
      return `<div class="status-banner ${statusClass}">${escapeHtml(statusText)} <span class="readiness-badge readiness-${escapeHtml(readiness.status)}" title="${escapeHtml(readiness.reason)}">${escapeHtml(readiness.badgeText)}</span><small class="readiness-reason"> — ${escapeHtml(readiness.reason)}</small></div>`;
    })() +
    renderSkippedIframesAlert(report, strings) +
    `<div class="cards">` +
    (report.summary.accessibilityScore
      ? `<div class="card"><div class="card-num">${report.summary.accessibilityScore.score}/100 (${escapeHtml(report.summary.accessibilityScore.grade)})</div><div class="card-label">${escapeHtml(strings.cardScore)}</div></div>`
      : '') +
    (report.summary.usabilityScore
      ? `<div class="card"><div class="card-num">${report.summary.usabilityScore.score}/100 (${escapeHtml(report.summary.usabilityScore.grade)})</div><div class="card-label">${escapeHtml(strings.cardUsabilityScore)}</div></div>`
      : '') +
    (report.summary.securityScore
      ? `<div class="card"><div class="card-num">${report.summary.securityScore.score}/100 (${escapeHtml(report.summary.securityScore.grade)})</div><div class="card-label">${escapeHtml(strings.cardSecurityScore)}</div></div>`
      : '') +
    `<div class="card"><div class="card-num">${report.summary.errorCount}</div><div class="card-label">${escapeHtml(strings.cardErrors)}</div></div>` +
    `<div class="card"><div class="card-num">${report.summary.warningCount}</div><div class="card-label">${escapeHtml(strings.cardWarnings)}</div></div>` +
    `<div class="card"><div class="card-num">${report.summary.totalFocusableElements}</div><div class="card-label">${escapeHtml(strings.cardKeyboard)}</div></div>` +
    `<div class="card"><div class="card-num">${report.summary.passedContrastChecks}/${report.summary.totalContrastChecks}</div><div class="card-label">${escapeHtml(strings.cardContrast)}</div></div>` +
    `<div class="card"><div class="card-num">${report.summary.totalScreenReaderItems}</div><div class="card-label">${escapeHtml(strings.cardScreenReader)}</div></div></div>` +
    `<div class="report-mode-bar">` +
    `<div class="filter-group">Persona: ` +
    `<button type="button" class="flt-btn" data-report-persona="all" aria-pressed="true">Todos</button>` +
    `<button type="button" class="flt-btn" data-report-persona="dev" aria-pressed="false">Dev</button>` +
    `<button type="button" class="flt-btn" data-report-persona="content" aria-pressed="false">Conteúdo</button>` +
    `<button type="button" class="flt-btn" data-report-persona="manager" aria-pressed="false">Gestor</button></div>` +
    `<button type="button" id="toggle-executive-btn" class="flt-btn" aria-pressed="false">📄 Resumo Executivo (1 pág.)</button>` +
    `</div>` +
    `<div class="exec-hide">` +
    `<h2>${escapeHtml(strings.secIssues(report.issues.length))}</h2>` +
    `<div class="filter-controls">` +
    `<div class="filter-group"><input type="search" id="issue-search-input" class="flt-search" placeholder="Buscar texto, regra, WCAG ou seletor..." aria-label="Buscar ocorrências"></div>` +
    `<div class="filter-group">${escapeHtml(strings.filterSeverity)} ` +
    `<button type="button" class="flt-btn" data-issue-sev="all" aria-pressed="true">${escapeHtml(strings.filterAll)}</button>` +
    `<button type="button" class="flt-btn" data-issue-sev="error" aria-pressed="false">${escapeHtml(strings.filterErrors)}</button>` +
    `<button type="button" class="flt-btn" data-issue-sev="warning" aria-pressed="false">${escapeHtml(strings.filterWarnings)}</button></div>` +
    `<div class="filter-group">${escapeHtml(strings.filterArea)} ` +
    `<button type="button" class="flt-btn" data-issue-cat="all" aria-pressed="true">${escapeHtml(strings.filterAreaAll)}</button>` +
    `<button type="button" class="flt-btn" data-issue-cat="keyboard" aria-pressed="false">${escapeHtml(strings.catKeyboard)}</button>` +
    `<button type="button" class="flt-btn" data-issue-cat="contrast" aria-pressed="false">${escapeHtml(strings.catContrast)}</button>` +
    `<button type="button" class="flt-btn" data-issue-cat="screen-reader" aria-pressed="false">${escapeHtml(strings.catScreenReader)}</button>` +
    `<button type="button" class="flt-btn" data-issue-cat="plain-language" aria-pressed="false">${escapeHtml(strings.catPlainLanguage)}</button>` +
    `<button type="button" class="flt-btn" data-issue-cat="usability" aria-pressed="false">${escapeHtml(strings.catUsability)}</button>` +
    `<button type="button" class="flt-btn" data-issue-cat="security" aria-pressed="false">${escapeHtml(strings.catSecurity)}</button></div>` +
    `<div class="filter-group"><label for="issue-disability-filter">${escapeHtml(strings.filterDisability)}</label> ` +
    `<select id="issue-disability-filter" class="flt-select"><option value="all">${escapeHtml(strings.filterDisabilityAll)}</option>` +
    ALL_DISABILITY_GROUPS.map((g) => {
      const m = DISABILITY_GROUP_METADATA[g];
      return `<option value="${escapeHtml(g)}">${escapeHtml(`${m.icon} ${formatDisabilityGroupLabel(g, strings.locale, true)} [${m.en301549Code}]`)}</option>`;
    }).join('') +
    `</select></div>` +
    `<button type="button" id="toggle-group-btn" class="flt-btn" aria-pressed="false">${escapeHtml(strings.groupByRule)}</button>` +
    `</div>` +
    `<div id="issues-detailed-wrap"><table><thead><tr><th>${escapeHtml(strings.colSeverity)}</th><th>${escapeHtml(strings.colArea)}</th><th>${escapeHtml(strings.colWcag)}</th><th>${escapeHtml(strings.colIssue)}</th><th>${escapeHtml(strings.colSolution)}</th><th>${escapeHtml(strings.colSelector)}</th></tr></thead>` +
    `<tbody id="issues-detailed-body">${renderDetailedIssuesRows(report, strings, profile)}</tbody></table></div>` +
    `<div id="issues-grouped-wrap" hidden><table><thead><tr><th>${escapeHtml(strings.colSeverity)}</th><th>${escapeHtml(strings.colOccurrences)}</th><th>${escapeHtml(strings.colWcag)}</th><th>${escapeHtml(strings.colRule)}</th><th>${escapeHtml(strings.colRecommendation)}</th><th>${escapeHtml(strings.colSelectors)}</th></tr></thead>` +
    `<tbody>${renderGroupedIssuesRows(report, strings, profile)}</tbody></table></div>` +
    `<h2>${escapeHtml(strings.secKeyboard(report.keyboardStops.length))}</h2>` +
    (report.interactionCost
      ? `<p><strong>${escapeHtml(strings.secInteractionCost)}:</strong> ${report.interactionCost.totalTabStops} Tab stops | até <code>&lt;main&gt;</code>: ${report.interactionCost.tabStopsToMain ?? 'N/A'} | até 1º campo: ${report.interactionCost.tabStopsToFirstFormField ?? 'N/A'} | SR até <code>&lt;main&gt;</code>: ${report.interactionCost.screenReaderStopsToMain ?? 'N/A'}</p>`
      : '') +
    `<table><thead><tr><th>${escapeHtml(strings.colOrder)}</th><th>${escapeHtml(strings.colTabIndex)}</th><th>${escapeHtml(strings.colRole)}</th><th>${escapeHtml(strings.colAccessibleName)}</th><th>${escapeHtml(strings.colDisposition)}</th><th>${escapeHtml(strings.colSelector)}</th></tr></thead>` +
    `<tbody>${keyboardRows}</tbody></table>` +
    `<h2>${escapeHtml(strings.secContrast(report.contrastMeasurements.length))}</h2>` +
    `<div class="filter-controls"><div class="filter-group">${escapeHtml(strings.filterStatus)} ` +
    `<button type="button" class="flt-btn" data-contrast-filter="all" aria-pressed="true">${escapeHtml(strings.filterAllFem)}</button>` +
    `<button type="button" class="flt-btn" data-contrast-filter="fail" aria-pressed="false">${escapeHtml(strings.filterFail)}</button>` +
    `<button type="button" class="flt-btn" data-contrast-filter="manual" aria-pressed="false">${escapeHtml(strings.filterManual)}</button>` +
    `<button type="button" class="flt-btn" data-contrast-filter="pass" aria-pressed="false">${escapeHtml(strings.filterPass)}</button></div></div>` +
    `<table><thead><tr><th>${escapeHtml(strings.colStatus)}</th><th>${escapeHtml(strings.colRatio)}</th><th>${escapeHtml(strings.colFont)}</th><th>${escapeHtml(strings.colColors)}</th><th>${escapeHtml(strings.colSample)}</th></tr></thead>` +
    `<tbody id="contrast-body">${renderContrastTableRows(report, strings)}</tbody></table>` +
    `<h2>${escapeHtml(strings.secScreenReader(report.screenReaderItems.length))}</h2>` +
    `<table><thead><tr><th>${escapeHtml(strings.colOrder)}</th><th>${escapeHtml(strings.colType)}</th><th>${escapeHtml(strings.colExpectedAnnouncement)}</th><th>${escapeHtml(strings.colStatus)}</th><th>${escapeHtml(strings.colSelector)}</th></tr></thead>` +
    `<tbody>${srRows}</tbody></table>` +
    linearHtml +
    `</div>` +
    renderDisabilityImpactChartSection(report, strings) +
    renderImpactPrioritySection(report, strings.locale) +
    `<div class="exec-hide">` +
    renderCoverageMatrixSection(report, strings, options) +
    renderManualChecklistSection(report, strings) +
    renderPlainLanguageSection(report, strings) +
    `</div>` +
    `<script>${REPORT_INTERACTIVE_SCRIPT}</script>` +
    `</div></body></html>`
  );
}
