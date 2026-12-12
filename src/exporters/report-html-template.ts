import { formatProfileReference } from '../analyzers/compliance-profiles';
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
import { getReportI18n, ReportI18nStrings } from '../i18n/report-i18n';
import {
  AssistiveTechnologyId,
  AuditCategory,
  AuditIssue,
  AuditReport,
  ComplianceProfileId,
  DisabilityGroupImpactEntry,
  ManualCheckStatus,
  PlainLanguageFindingKind,
  ReportExportOptions,
  ReportLocale,
} from '../types/audit';
import { groupIssuesByRule } from './report-comparison';

/**
 * Escapa caracteres especiais HTML para prevenir injeção de marcação nos relatórios exportados.
 */
export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isSafeHttpsUrl(rawUrl: string | undefined): rawUrl is string {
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
      ? `<div class="impact-at-line"><strong>${escapeHtml(locale === 'en' ? 'AT:' : locale === 'es' ? 'TA:' : 'TA:')}</strong> ${escapeHtml(techs.map((t) => formatAssistiveTechLabel(t, locale)).join(' · '))}</div>`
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
      return (
        `<tr data-severity="${escapeHtml(issue.severity)}" data-category="${escapeHtml(issue.category)}" data-disabilities="${escapeHtml(impact.groupKeys.join(','))}">` +
        `<td><span class="badge badge-${escapeHtml(issue.severity)}">${issue.severity === 'error' ? escapeHtml(strings.sevError) : escapeHtml(strings.sevWarning)}</span></td>` +
        `<td>${escapeHtml(issue.category)}</td>` +
        `<td>${renderCriterionCell(issue.wcagCriterion, issue.wcagLevel, issue.wcagUrl, profileRef)}</td>` +
        `<td><strong>${escapeHtml(issue.title)}</strong><br><small>${escapeHtml(issue.description)}</small>${impact.howHtml}${snippetBlock}</td>` +
        `<td>${renderIssueSolutionCell(issue, strings)}</td>` +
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

function renderKeyboardTableRows(report: AuditReport, strings: ReportI18nStrings): string {
  return report.keyboardStops
    .map(
      (stop) =>
        `<tr><td>#${stop.order}</td><td>${stop.tabIndex}</td><td>${escapeHtml(stop.role)}</td>` +
        `<td>${escapeHtml(stop.accessibleName)}</td><td>${stop.hasOrderAnomaly ? `<span class="badge badge-error">${escapeHtml(strings.visualJump)}</span> ${escapeHtml(stop.anomalyReason || '')}` : escapeHtml(strings.sequenceOk)}</td>` +
        `<td><code>${escapeHtml(stop.selector)}</code></td></tr>`,
    )
    .join('');
}

function renderScreenReaderTableRows(report: AuditReport, strings: ReportI18nStrings): string {
  return report.screenReaderItems
    .map(
      (item) =>
        `<tr><td>#${item.order}</td><td>${escapeHtml(item.category)}</td><td>${escapeHtml(item.announcementPreview)}</td>` +
        `<td><span class="badge ${item.hasIssue ? 'badge-error' : 'badge-ok'}">${item.hasIssue ? escapeHtml(strings.withFailure) : escapeHtml(strings.okLabel)}</span></td>` +
        `<td><code>${escapeHtml(item.selector)}</code></td></tr>`,
    )
    .join('');
}

function renderLinearReadingSection(report: AuditReport, strings: ReportI18nStrings): string {
  const nodes = report.linearReadingFlow;
  if (!nodes || nodes.length === 0) {
    return '';
  }
  const rows = nodes
    .map((node) => {
      const isHidden = node.status === 'aria-hidden';
      const badgeClass = isHidden ? 'badge-hidden' : 'badge-ok';
      const badgeLabel = isHidden ? strings.hiddenLabel : strings.spokenLabel;
      return (
        `<tr data-linear-status="${escapeHtml(node.status)}">` +
        `<td>#${node.order}</td>` +
        `<td><span class="badge ${badgeClass}">${escapeHtml(badgeLabel)}</span></td>` +
        `<td>${escapeHtml(node.kind)} (${escapeHtml(node.role)})</td>` +
        `<td>${escapeHtml(node.text)}</td>` +
        `<td><code>${escapeHtml(node.selector)}</code></td></tr>`
      );
    })
    .join('');

  return (
    `<h3>${escapeHtml(strings.secLinearFlow(nodes.length))}</h3>` +
    `<div class="filter-controls">` +
    `<div class="filter-group">${escapeHtml(strings.displayLabel)} ` +
    `<button type="button" class="flt-btn" data-linear-filter="all" aria-pressed="true">${escapeHtml(strings.filterAll)}</button>` +
    `<button type="button" class="flt-btn" data-linear-filter="spoken" aria-pressed="false">${escapeHtml(strings.spokenLabel)}</button>` +
    `<button type="button" class="flt-btn" data-linear-filter="aria-hidden" aria-pressed="false">${escapeHtml(strings.hiddenLabel)}</button></div>` +
    `</div>` +
    `<table><thead><tr><th>${escapeHtml(strings.colOrder)}</th><th>${escapeHtml(strings.colState)}</th><th>${escapeHtml(strings.colType)}</th><th>${escapeHtml(strings.colContent)}</th><th>${escapeHtml(strings.colSelector)}</th></tr></thead>` +
    `<tbody id="linear-flow-body">${rows}</tbody></table>`
  );
}

function getManualStatusMeta(
  status: ManualCheckStatus,
  strings: ReportI18nStrings,
): { label: string; cls: string } {
  if (status === 'pass') {
    return { label: strings.okLabel, cls: 'badge-ok' };
  }
  if (status === 'fail') {
    return { label: strings.statusFailed, cls: 'badge-error' };
  }
  if (status === 'not-applicable') {
    return { label: 'N/A', cls: 'badge-placeholder' };
  }
  return { label: strings.locale === 'pt-BR' ? 'Pendente' : 'Pending', cls: 'badge-warning' };
}

function renderManualChecklistSection(report: AuditReport, strings: ReportI18nStrings): string {
  const items = report.manualChecklist;
  if (!items || items.length === 0) {
    return '';
  }
  const summary = summarizeManualChecklist(items);
  const rows = items
    .map((item) => {
      const meta = getManualStatusMeta(item.status, strings);
      return (
        `<tr>` +
        `<td><span class="badge ${meta.cls}">${escapeHtml(meta.label)}</span></td>` +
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
    `<div class="filter-controls">` +
    `<div class="filter-group">${escapeHtml(strings.colType)}: ` +
    `<button type="button" class="flt-btn" data-lang-filter="all" aria-pressed="true">${escapeHtml(strings.filterAll)}</button>` +
    `<button type="button" class="flt-btn" data-lang-filter="plain-language" aria-pressed="false">Linguagem Simples</button>` +
    `<button type="button" class="flt-btn" data-lang-filter="gender-neutral" aria-pressed="false">Sem Gênero</button>` +
    `<button type="button" class="flt-btn" data-lang-filter="ambiguous-text" aria-pressed="false">Texto Dúbio</button></div>` +
    `</div>` +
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
        `<tr>` +
        `<td><span class="badge ${b.severity === 'error' ? 'badge-error' : 'badge-warning'}">${escapeHtml(b.tier.toUpperCase())}</span></td>` +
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

const REPORT_HTML_STYLE =
  'body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#1e293b;background:#f8fafc;margin:0;padding:24px;line-height:1.5}' +
  '.container{max-width:1240px;margin:0 auto;background:#fff;padding:28px;border-radius:10px;box-shadow:0 2px 12px rgba(0,0,0,.08)}' +
  'h1,h2{color:#0f172a;margin-top:0}h2{margin-top:28px;border-bottom:2px solid #e2e8f0;padding-bottom:6px;font-size:18px}' +
  '.meta{color:#475569;font-size:14px;margin-bottom:18px}.status-banner{padding:12px 16px;border-radius:8px;font-weight:700;margin-bottom:20px}' +
  '.status-pass{background:#dcfce7;color:#166534;border:1px solid #86efac}.status-fail{background:#fee2e2;color:#991b1b;border:1px solid #fca5a5}' +
  '.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;margin-bottom:24px}' +
  '.card{background:#f1f5f9;border-radius:8px;padding:14px;border:1px solid #e2e8f0}.card-num{font-size:24px;font-weight:800;color:#0f172a}.card-label{font-size:13px;color:#475569}' +
  '.filter-controls{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0 12px;padding:10px 12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px}' +
  '.filter-group{display:inline-flex;flex-wrap:wrap;gap:6px;align-items:center;margin-right:10px;font-size:12px;font-weight:700;color:#334155}' +
  '.flt-btn{background:#fff;color:#1e293b;border:1px solid #cbd5e1;border-radius:999px;padding:4px 10px;font-size:12px;font-weight:600;cursor:pointer}' +
  '.flt-btn[aria-pressed="true"]{background:#0f172a;color:#fff;border-color:#0f172a}' +
  'table{width:100%;border-collapse:collapse;font-size:13px;margin-top:10px}th,td{border:1px solid #cbd5e1;padding:8px 10px;text-align:left;vertical-align:top}' +
  'th{background:#f1f5f9;font-weight:700}code{background:#f1f5f9;padding:2px 4px;border-radius:4px;word-break:break-all;font-size:12px}' +
  '.snippet-wrap{margin-top:6px}.snippet-code{display:block;background:#f8fafc;border:1px solid #e2e8f0;padding:4px 6px;color:#0f172a}' +
  '.fix-example{margin-top:6px;border:1px solid #cbd5e1;border-radius:6px;overflow:hidden;font-size:12px}' +
  '.fix-line{padding:4px 7px}.fix-before{background:#fef2f2;color:#7f1d1d}.fix-after{background:#f0fdf4;color:#14532d;border-top:1px solid #dcfce7}' +
  '.suggested-color{margin-top:5px;font-size:12px;font-weight:600}.wcag-link{color:#1d4ed8;font-weight:700;text-decoration:underline}' +
  '.badge{display:inline-block;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700}.badge-error{background:#fee2e2;color:#991b1b}' +
  '.badge-warning{background:#fef3c7;color:#92400e}.badge-ok{background:#dcfce7;color:#166534}.badge-placeholder{background:#e0e7ff;color:#3730a3}.badge-hidden{background:#f3e8ff;color:#6b21a8}' +
  '.swatch{display:inline-block;width:12px;height:12px;border:1px solid #64748b;vertical-align:middle;border-radius:2px}' +
  '.impact-badges-row{display:flex;flex-wrap:wrap;gap:4px;margin:6px 0 3px}' +
  '.badge-impact-blocks{background:#fee2e2;color:#991b1b;border:1px solid #fecaca}' +
  '.badge-impact-hinders{background:#fef3c7;color:#92400e;border:1px solid #fde68a}' +
  '.badge-impact-inconveniences{background:#e0f2fe;color:#075985;border:1px solid #bae6fd}' +
  '.impact-at-line{font-size:11px;color:#334155;margin:2px 0}' +
  '.impact-how-box{font-size:12px;color:#1e293b;background:#f8fafc;border-left:3px solid #3b82f6;padding:4px 8px;border-radius:4px;margin:4px 0}' +
  '.disability-chart{display:flex;flex-direction:column;gap:10px;margin:12px 0 22px;padding:14px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px}' +
  '.disability-chart-row{display:flex;flex-direction:column;gap:4px}' +
  '.disability-chart-label{font-size:13px;color:#0f172a}' +
  '.disability-bar-track{display:flex;height:14px;width:100%;background:#e2e8f0;border-radius:999px;overflow:hidden}' +
  '.disability-bar-seg{display:block;height:100%}.seg-blocks{background:#dc2626}.seg-hinders{background:#d97706}.seg-inc{background:#0284c7}' +
  '.disability-chart-meta{font-size:12px;color:#475569}' +
  '.flt-select{background:#fff;color:#1e293b;border:1px solid #cbd5e1;border-radius:999px;padding:4px 10px;font-size:12px;font-weight:600}' +
  '[hidden]{display:none!important}@media print{.filter-controls{display:none!important}body{background:#fff;padding:0}.container{box-shadow:none;padding:0}}';

const REPORT_INTERACTIVE_SCRIPT =
  '(function(){' +
  'var sev="all",cat="all",dis="all",cStatus="all",lStatus="all",langKind="all",grouped=false;' +
  'function setPressed(sel,attr,val){document.querySelectorAll(sel).forEach(function(b){b.setAttribute("aria-pressed",b.getAttribute(attr)===val?"true":"false");});}' +
  'function applyIssueFilters(){document.querySelectorAll("#issues-detailed-body tr[data-severity]").forEach(function(r){' +
  'var okS=sev==="all"||r.getAttribute("data-severity")===sev;' +
  'var okC=cat==="all"||r.getAttribute("data-category")===cat;' +
  'var dList=(r.getAttribute("data-disabilities")||"").split(",");' +
  'var okD=dis==="all"||dList.indexOf(dis)!==-1;' +
  'r.hidden=!(okS&&okC&&okD);});}' +
  'function applyContrastFilters(){document.querySelectorAll("#contrast-body tr[data-status]").forEach(function(r){' +
  'r.hidden=!(cStatus==="all"||r.getAttribute("data-status")===cStatus);});}' +
  'function applyLinearFilters(){document.querySelectorAll("#linear-flow-body tr[data-linear-status]").forEach(function(r){' +
  'r.hidden=!(lStatus==="all"||r.getAttribute("data-linear-status")===lStatus);});}' +
  'function applyLangFilters(){document.querySelectorAll("#lang-findings-body tr[data-lang-kind]").forEach(function(r){' +
  'r.hidden=!(langKind==="all"||r.getAttribute("data-lang-kind")===langKind);});}' +
  'document.querySelectorAll("[data-issue-sev]").forEach(function(btn){btn.addEventListener("click",function(){' +
  'sev=btn.getAttribute("data-issue-sev")||"all";setPressed("[data-issue-sev]","data-issue-sev",sev);applyIssueFilters();});});' +
  'document.querySelectorAll("[data-issue-cat]").forEach(function(btn){btn.addEventListener("click",function(){' +
  'cat=btn.getAttribute("data-issue-cat")||"all";setPressed("[data-issue-cat]","data-issue-cat",cat);applyIssueFilters();});});' +
  'var disSel=document.getElementById("issue-disability-filter");' +
  'if(disSel){disSel.addEventListener("change",function(){dis=disSel.value||"all";applyIssueFilters();});}' +
  'document.querySelectorAll("[data-contrast-filter]").forEach(function(btn){btn.addEventListener("click",function(){' +
  'cStatus=btn.getAttribute("data-contrast-filter")||"all";setPressed("[data-contrast-filter]","data-contrast-filter",cStatus);applyContrastFilters();});});' +
  'document.querySelectorAll("[data-linear-filter]").forEach(function(btn){btn.addEventListener("click",function(){' +
  'lStatus=btn.getAttribute("data-linear-filter")||"all";setPressed("[data-linear-filter]","data-linear-filter",lStatus);applyLinearFilters();});});' +
  'document.querySelectorAll("[data-lang-filter]").forEach(function(btn){btn.addEventListener("click",function(){' +
  'langKind=btn.getAttribute("data-lang-filter")||"all";setPressed("[data-lang-filter]","data-lang-filter",langKind);applyLangFilters();});});' +
  'var gBtn=document.getElementById("toggle-group-btn");' +
  'if(gBtn){gBtn.addEventListener("click",function(){grouped=!grouped;gBtn.setAttribute("aria-pressed",String(grouped));' +
  'var d=document.getElementById("issues-detailed-wrap"),g=document.getElementById("issues-grouped-wrap");' +
  'if(d&&g){d.hidden=grouped;g.hidden=!grouped;}});}' +
  '})();';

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

  return (
    `<!DOCTYPE html><html lang="${escapeHtml(strings.locale)}"><head><meta charset="UTF-8">` +
    `<title>${escapeHtml(strings.htmlTitlePrefix)} - ${escapeHtml(report.pageTitle)}</title>` +
    `<style>${REPORT_HTML_STYLE}</style></head><body><div class="container">` +
    `<h1>${escapeHtml(strings.htmlReportHeading)}</h1>` +
    `<div class="meta"><div><strong>${escapeHtml(strings.pageLabel)}:</strong> ${escapeHtml(report.pageTitle)}</div>` +
    `<div><strong>${escapeHtml(strings.urlLabel)}:</strong> ${escapeHtml(report.url)}</div>` +
    `<div><strong>${escapeHtml(strings.langLabel)}:</strong> ${escapeHtml(report.documentLang)} | <strong>${escapeHtml(strings.dateLabel)}:</strong> ${escapeHtml(report.auditedAtIso)} | <strong>${escapeHtml(strings.profileLabel)}:</strong> ${escapeHtml(profile)}</div></div>` +
    `<div class="status-banner ${statusClass}">${escapeHtml(statusText)}</div>` +
    `<div class="cards">` +
    (report.summary.accessibilityScore
      ? `<div class="card"><div class="card-num">${report.summary.accessibilityScore.score}/100 (${escapeHtml(report.summary.accessibilityScore.grade)})</div><div class="card-label">${escapeHtml(strings.cardScore)}</div></div>`
      : '') +
    `<div class="card"><div class="card-num">${report.summary.errorCount}</div><div class="card-label">${escapeHtml(strings.cardErrors)}</div></div>` +
    `<div class="card"><div class="card-num">${report.summary.warningCount}</div><div class="card-label">${escapeHtml(strings.cardWarnings)}</div></div>` +
    `<div class="card"><div class="card-num">${report.summary.totalFocusableElements}</div><div class="card-label">${escapeHtml(strings.cardKeyboard)}</div></div>` +
    `<div class="card"><div class="card-num">${report.summary.passedContrastChecks}/${report.summary.totalContrastChecks}</div><div class="card-label">${escapeHtml(strings.cardContrast)}</div></div>` +
    `<div class="card"><div class="card-num">${report.summary.totalScreenReaderItems}</div><div class="card-label">${escapeHtml(strings.cardScreenReader)}</div></div></div>` +
    `<h2>${escapeHtml(strings.secIssues(report.issues.length))}</h2>` +
    `<div class="filter-controls">` +
    `<div class="filter-group">${escapeHtml(strings.filterSeverity)} ` +
    `<button type="button" class="flt-btn" data-issue-sev="all" aria-pressed="true">${escapeHtml(strings.filterAll)}</button>` +
    `<button type="button" class="flt-btn" data-issue-sev="error" aria-pressed="false">${escapeHtml(strings.filterErrors)}</button>` +
    `<button type="button" class="flt-btn" data-issue-sev="warning" aria-pressed="false">${escapeHtml(strings.filterWarnings)}</button></div>` +
    `<div class="filter-group">${escapeHtml(strings.filterArea)} ` +
    `<button type="button" class="flt-btn" data-issue-cat="all" aria-pressed="true">${escapeHtml(strings.filterAreaAll)}</button>` +
    `<button type="button" class="flt-btn" data-issue-cat="keyboard" aria-pressed="false">${escapeHtml(strings.catKeyboard)}</button>` +
    `<button type="button" class="flt-btn" data-issue-cat="contrast" aria-pressed="false">${escapeHtml(strings.catContrast)}</button>` +
    `<button type="button" class="flt-btn" data-issue-cat="screen-reader" aria-pressed="false">${escapeHtml(strings.catScreenReader)}</button>` +
    `<button type="button" class="flt-btn" data-issue-cat="plain-language" aria-pressed="false">${escapeHtml(strings.catPlainLanguage)}</button></div>` +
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
    `<table><thead><tr><th>${escapeHtml(strings.colOrder)}</th><th>${escapeHtml(strings.colTabIndex)}</th><th>${escapeHtml(strings.colRole)}</th><th>${escapeHtml(strings.colAccessibleName)}</th><th>${escapeHtml(strings.colDisposition)}</th><th>${escapeHtml(strings.colSelector)}</th></tr></thead>` +
    `<tbody>${renderKeyboardTableRows(report, strings)}</tbody></table>` +
    `<h2>${escapeHtml(strings.secContrast(report.contrastMeasurements.length))}</h2>` +
    `<div class="filter-controls">` +
    `<div class="filter-group">${escapeHtml(strings.filterStatus)} ` +
    `<button type="button" class="flt-btn" data-contrast-filter="all" aria-pressed="true">${escapeHtml(strings.filterAllFem)}</button>` +
    `<button type="button" class="flt-btn" data-contrast-filter="fail" aria-pressed="false">${escapeHtml(strings.filterFail)}</button>` +
    `<button type="button" class="flt-btn" data-contrast-filter="manual" aria-pressed="false">${escapeHtml(strings.filterManual)}</button>` +
    `<button type="button" class="flt-btn" data-contrast-filter="pass" aria-pressed="false">${escapeHtml(strings.filterPass)}</button></div>` +
    `</div>` +
    `<table><thead><tr><th>${escapeHtml(strings.colStatus)}</th><th>${escapeHtml(strings.colRatio)}</th><th>${escapeHtml(strings.colFont)}</th><th>${escapeHtml(strings.colColors)}</th><th>${escapeHtml(strings.colSample)}</th></tr></thead>` +
    `<tbody id="contrast-body">${renderContrastTableRows(report, strings)}</tbody></table>` +
    `<h2>${escapeHtml(strings.secScreenReader(report.screenReaderItems.length))}</h2>` +
    `<table><thead><tr><th>${escapeHtml(strings.colOrder)}</th><th>${escapeHtml(strings.colType)}</th><th>${escapeHtml(strings.colExpectedAnnouncement)}</th><th>${escapeHtml(strings.colStatus)}</th><th>${escapeHtml(strings.colSelector)}</th></tr></thead>` +
    `<tbody>${renderScreenReaderTableRows(report, strings)}</tbody></table>` +
    renderLinearReadingSection(report, strings) +
    renderDisabilityImpactChartSection(report, strings) +
    renderImpactPrioritySection(report, strings.locale) +
    renderManualChecklistSection(report, strings) +
    renderPlainLanguageSection(report, strings) +
    `<script>${REPORT_INTERACTIVE_SCRIPT}</script>` +
    `</div></body></html>`
  );
}
