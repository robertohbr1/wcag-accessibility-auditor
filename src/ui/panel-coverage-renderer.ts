import { calculateUsabilityScore } from '../analyzers/audit-score';
import { buildWcagCoverageMatrix } from '../analyzers/wcag-coverage-matrix';
import { AuditReport, CriterionCoverageKind, CriterionVerificationStatus } from '../types/audit';
import { createUiElement } from './panel-filter-bar';

export type CoverageFilterMode = 'all' | 'fail' | 'pending' | 'not-tested' | 'pass';

const KIND_LABELS: Record<CriterionCoverageKind, string> = {
  automated: 'Automatizado',
  partial: 'Parcial (Heurístico)',
  manual: 'Manual',
  'not-tested': 'Não testado',
};

const STATUS_META: Record<CriterionVerificationStatus, { cls: string; label: string }> = {
  pass: { cls: 'pill-ok', label: 'Aprovado' },
  fail: { cls: 'pill-error', label: 'Reprovado' },
  partial: { cls: 'pill-warning', label: 'Parcial (Avisos)' },
  'manual-pending': { cls: 'pill-warning', label: 'Manual Pendente' },
  'not-applicable': { cls: 'pill-count', label: 'N/A' },
  'not-evaluated': { cls: 'pill-count', label: 'Não avaliado' },
};

export interface CoverageTabCallbacks {
  activeFilter: CoverageFilterMode;
  onFilterChange: (next: CoverageFilterMode) => void;
  onOpenCriterionIssues: (code: string) => void;
  onOpenManualItem: (manualId: string) => void;
}

/**
 * Renderiza a aba Matriz de Cobertura WCAG e o perfil de tempo por analisador.
 */
export function renderCoverageTabContent(
  doc: Document,
  container: HTMLElement,
  report: AuditReport,
  callbacks: CoverageTabCallbacks,
): void {
  const matrix = report.coverageMatrix ?? buildWcagCoverageMatrix(report);
  const { summary } = matrix;

  const summaryBox = createUiElement(doc, 'div', 'checklist-summary');
  summaryBox.appendChild(
    createUiElement(doc, 'span', 'pill pill-ok', `Automatizados: ${summary.automatedCount}`),
  );
  summaryBox.appendChild(
    createUiElement(doc, 'span', 'pill pill-warning', `Parciais: ${summary.partialCount}`),
  );
  summaryBox.appendChild(
    createUiElement(doc, 'span', 'pill pill-lang', `Manuais: ${summary.manualOnlyCount}`),
  );
  summaryBox.appendChild(
    createUiElement(doc, 'span', 'pill pill-count', `Não testados: ${summary.notTestedCount}`),
  );
  container.appendChild(summaryBox);

  const ux = report.summary.usabilityScore ?? calculateUsabilityScore(report.issues);
  const uxBox = createUiElement(doc, 'div', 'checklist-summary');
  uxBox.setAttribute('aria-label', 'Indicador complementar de usabilidade separado da WCAG');
  uxBox.appendChild(
    createUiElement(
      doc,
      'span',
      'pill pill-lang',
      `Usabilidade (separada da WCAG): UX ${ux.score}/100 (${ux.grade})`,
    ),
  );
  uxBox.appendChild(
    createUiElement(
      doc,
      'span',
      ux.issueCount > 0 ? 'pill pill-warning' : 'pill pill-ok',
      `${ux.issueCount} alerta(s) UX`,
    ),
  );
  if (report.interactionCost) {
    const ic = report.interactionCost;
    uxBox.appendChild(
      createUiElement(
        doc,
        'span',
        'pill pill-count',
        `Tab: ${ic.totalTabStops} parada(s) · até <main>: ${ic.tabStopsToMain ?? 'n/d'} · até 1º campo: ${ic.tabStopsToFirstFormField ?? 'n/d'}`,
      ),
    );
  }
  container.appendChild(uxBox);

  const filterBar = createUiElement(doc, 'div', 'filter-bar');
  const filters: Array<{ id: CoverageFilterMode; label: string }> = [
    { id: 'all', label: `Todos (${summary.totalCriteria})` },
    { id: 'fail', label: `Falhas (${summary.failedCount})` },
    {
      id: 'pending',
      label: `Pendentes/Não aval. (${summary.manualPendingCount + summary.notEvaluatedCount})`,
    },
    { id: 'not-tested', label: `Não testados (${summary.notTestedCount})` },
    { id: 'pass', label: `Aprovados (${summary.passedCount})` },
  ];
  for (const f of filters) {
    const btn = createUiElement(
      doc,
      'button',
      `filter-pill ${callbacks.activeFilter === f.id ? 'active' : ''}`,
      f.label,
    );
    btn.type = 'button';
    btn.setAttribute('aria-pressed', String(callbacks.activeFilter === f.id));
    btn.setAttribute('data-focus-key', `coverage-filter-${f.id}`);
    btn.addEventListener('click', () => callbacks.onFilterChange(f.id));
    filterBar.appendChild(btn);
  }
  container.appendChild(filterBar);

  const filtered = matrix.criteria.filter((c) => {
    if (callbacks.activeFilter === 'all') return true;
    if (callbacks.activeFilter === 'not-tested') return c.coverageKind === 'not-tested';
    if (callbacks.activeFilter === 'pending') {
      return c.status === 'manual-pending' || c.status === 'not-evaluated';
    }
    return c.status === callbacks.activeFilter;
  });

  if (filtered.length === 0) {
    container.appendChild(
      createUiElement(doc, 'div', 'empty-state', 'Nenhum critério corresponde a este filtro.'),
    );
  } else {
    for (const entry of filtered) {
      const meta = STATUS_META[entry.status];
      const card = createUiElement(
        doc,
        'article',
        `item-card ${entry.status === 'fail' ? 'severity-error' : entry.status === 'pass' ? 'severity-ok' : 'severity-warning'}`,
      );
      const top = createUiElement(doc, 'div', 'card-meta');
      const left = createUiElement(doc, 'div', 'card-meta-badges');
      left.appendChild(createUiElement(doc, 'span', `pill ${meta.cls}`, meta.label));
      left.appendChild(
        createUiElement(doc, 'span', 'pill pill-count', KIND_LABELS[entry.coverageKind]),
      );
      top.appendChild(left);
      top.appendChild(createUiElement(doc, 'span', '', `Nível ${entry.level}`));

      card.appendChild(top);
      card.appendChild(createUiElement(doc, 'div', 'card-title', `${entry.code} — ${entry.name}`));

      const ruleText =
        entry.automatedRuleIds.length > 0
          ? `Regras: ${entry.automatedRuleIds.slice(0, 5).join(', ')}${entry.automatedRuleIds.length > 5 ? ` (+${entry.automatedRuleIds.length - 5})` : ''}`
          : entry.manualCheckIds.length > 0
            ? `Checklist: ${entry.manualCheckIds.join(', ')}`
            : 'Nenhuma regra automatizada ou item manual mapeado.';
      card.appendChild(createUiElement(doc, 'div', 'card-desc', ruleText));

      if (entry.errorCount > 0 || entry.warningCount > 0 || entry.manualCheckIds.length > 0) {
        const actions = createUiElement(doc, 'div', 'card-footer-actions');
        if (entry.errorCount > 0 || entry.warningCount > 0) {
          const btn = createUiElement(
            doc,
            'button',
            'copy-btn',
            `Ver achados (${entry.errorCount + entry.warningCount})`,
          );
          btn.type = 'button';
          btn.addEventListener('click', () => callbacks.onOpenCriterionIssues(entry.code));
          actions.appendChild(btn);
        }
        if (entry.manualCheckIds.length > 0) {
          const mBtn = createUiElement(doc, 'button', 'copy-btn', 'Abrir checklist');
          mBtn.type = 'button';
          mBtn.addEventListener('click', () => callbacks.onOpenManualItem(entry.manualCheckIds[0]));
          actions.appendChild(mBtn);
        }
        card.appendChild(actions);
      }

      container.appendChild(card);
    }
  }

  if (report.performanceProfile) {
    const perf = report.performanceProfile;
    const details = createUiElement(doc, 'details', 'perf-details');
    details.appendChild(
      createUiElement(
        doc,
        'summary',
        '',
        `⏱ Perfil de Desempenho: ${perf.totalDurationMs} ms (${perf.analyzers.length} analisadores, ${perf.skippedCount} pulado(s))`,
      ),
    );
    const list = createUiElement(doc, 'ul', 'perf-list');
    for (const a of perf.analyzers) {
      const desc = a.skipped
        ? `${a.analyzerId}: pulado (${a.skipReason || 'filtro'})`
        : `${a.analyzerId}: ${a.durationMs} ms · ${a.issueCount} achado(s)`;
      list.appendChild(createUiElement(doc, 'li', '', desc));
    }
    details.appendChild(list);
    container.appendChild(details);
  }
}
