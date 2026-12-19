import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { calculateAccessibilityScore } from '../src/analyzers/audit-score';
import { analyzeCrossPageConsistency } from '../src/analyzers/cross-page-consistency-analyzer';
import { deduplicateMultipageIssues } from '../src/analyzers/template-deduplicator';
import {
  AuditReport,
  AuditRunOptions,
  BrowserJourneyDefinition,
  BrowserJourneyReport,
  BrowserJourneyStep,
  BrowserJourneyStepResult,
  PageConsistencySnapshot,
} from '../src/types/audit';
import {
  BrowserContextOptions,
  BrowserEngineName,
  RealBrowserAdapter,
  resolveBrowserAdapter,
} from './browser-audit-runner';

export interface BrowserJourneyRunOptions {
  engine?: BrowserEngineName;
  adapter?: RealBrowserAdapter;
  viewport?: { width: number; height: number };
  bundlePath?: string;
  storageStatePath?: string;
  extraHttpHeaders?: Record<string, string>;
  auditOptions?: AuditRunOptions;
}

/**
 * Faz o parsing e validação básica de um arquivo JSON declarativo de jornada autenticada.
 */
export function parseBrowserJourneyDefinition(rawJson: string): BrowserJourneyDefinition {
  const parsed = JSON.parse(rawJson) as unknown;
  if (typeof parsed !== 'object' || parsed === null) {
    throw new Error('Jornada inválida: esperado objeto JSON.');
  }
  const rec = parsed as Record<string, unknown>;
  if (typeof rec.name !== 'string' || !rec.name.trim()) {
    throw new Error('Jornada inválida: campo "name" obrigatório.');
  }
  if (!Array.isArray(rec.steps) || rec.steps.length === 0) {
    throw new Error('Jornada inválida: campo "steps" deve conter ao menos um passo.');
  }
  const steps: BrowserJourneyStep[] = [];
  for (let i = 0; i < rec.steps.length; i += 1) {
    const s = rec.steps[i] as Record<string, unknown>;
    if (!s || typeof s.type !== 'string') {
      throw new Error(`Passo #${i + 1} inválido na jornada.`);
    }
    if (s.type === 'navigate' && typeof s.url === 'string') {
      steps.push({ type: 'navigate', url: s.url });
    } else if (s.type === 'fill' && typeof s.selector === 'string' && typeof s.value === 'string') {
      steps.push({ type: 'fill', selector: s.selector, value: s.value });
    } else if (s.type === 'click' && typeof s.selector === 'string') {
      steps.push({ type: 'click', selector: s.selector });
    } else if (s.type === 'press' && typeof s.key === 'string') {
      steps.push({ type: 'press', key: s.key });
    } else if (s.type === 'waitForSelector' && typeof s.selector === 'string') {
      steps.push({
        type: 'waitForSelector',
        selector: s.selector,
        ...(typeof s.timeoutMs === 'number' ? { timeoutMs: s.timeoutMs } : {}),
      });
    } else if (s.type === 'audit' && typeof s.label === 'string') {
      steps.push({ type: 'audit', label: s.label });
    } else {
      throw new Error(`Passo #${i + 1} (${String(s.type)}) com campos inválidos na jornada.`);
    }
  }
  return {
    name: rec.name.trim(),
    ...(typeof rec.baseUrl === 'string' ? { baseUrl: rec.baseUrl } : {}),
    steps,
  };
}

function resolveStepUrl(rawUrl: string, baseUrl?: string): string {
  if (/^https?:\/\//i.test(rawUrl) || /^file:\/\//i.test(rawUrl)) {
    return rawUrl;
  }
  if (baseUrl) {
    return new URL(rawUrl, baseUrl).href;
  }
  return rawUrl;
}

/**
 * Executa uma jornada multi-etapa autenticada (login -> preenchimento -> wizards -> auditoria por tela)
 * consolidando pontuação, erros e consistência de navegação entre as telas (WCAG 3.2.3 / 3.2.4).
 */
export async function runBrowserJourneyAudit(
  journey: BrowserJourneyDefinition,
  options: BrowserJourneyRunOptions = {},
): Promise<BrowserJourneyReport> {
  const viewport = options.viewport ?? { width: 1280, height: 800 };
  const bundlePath = resolve(options.bundlePath ?? 'dist/a11y-auditor.global.js');
  if (!existsSync(bundlePath)) {
    throw new Error(
      `Auditor bundle not found at "${bundlePath}". Run "npm run build" first to generate dist/a11y-auditor.global.js.`,
    );
  }
  const bundleCode = await readFile(bundlePath, 'utf8');
  const adapter = options.adapter ?? (await resolveBrowserAdapter(options.engine ?? 'playwright'));
  const contextOptions: BrowserContextOptions | undefined =
    options.storageStatePath || options.extraHttpHeaders
      ? {
          ...(options.storageStatePath ? { storageStatePath: options.storageStatePath } : {}),
          ...(options.extraHttpHeaders ? { extraHttpHeaders: options.extraHttpHeaders } : {}),
        }
      : undefined;

  const serializedAuditOptions = JSON.stringify({
    ...(options.auditOptions?.excludedSelectors
      ? { excludedSelectors: options.auditOptions.excludedSelectors }
      : {}),
    ...(options.auditOptions?.ignoredRuleIds
      ? { ignoredRuleIds: options.auditOptions.ignoredRuleIds }
      : {}),
    ...(options.auditOptions?.includePlainLanguage !== undefined
      ? { includePlainLanguage: options.auditOptions.includePlainLanguage }
      : {}),
    ...(options.auditOptions?.includeAAA !== undefined
      ? { includeAAA: options.auditOptions.includeAAA }
      : {}),
    ...(options.auditOptions?.profile ? { profile: options.auditOptions.profile } : {}),
  });

  const page = await adapter.openPage(viewport, contextOptions);
  const steps: BrowserJourneyStepResult[] = [];
  const snapshots: PageConsistencySnapshot[] = [];
  let totalClicks = 0;
  let totalFills = 0;
  let totalKeyPresses = 0;

  try {
    for (let i = 0; i < journey.steps.length; i += 1) {
      const step = journey.steps[i];
      if (step.type === 'navigate') {
        await page.goto(resolveStepUrl(step.url, journey.baseUrl));
      } else if (step.type === 'fill') {
        totalFills += 1;
        if (typeof page.fill === 'function') {
          await page.fill(step.selector, step.value);
        } else {
          await page.evaluate(
            `(() => { const el = document.querySelector(${JSON.stringify(step.selector)}); if (el && 'value' in el) { el.value = ${JSON.stringify(step.value)}; el.dispatchEvent(new Event('input', { bubbles: true })); } })()`,
          );
        }
      } else if (step.type === 'click') {
        totalClicks += 1;
        if (typeof page.click === 'function') {
          await page.click(step.selector);
        } else {
          await page.evaluate(
            `(() => { const el = document.querySelector(${JSON.stringify(step.selector)}); if (el) el.click(); })()`,
          );
        }
      } else if (step.type === 'press') {
        totalKeyPresses += 1;
        await page.pressKey(step.key);
      } else if (step.type === 'waitForSelector') {
        if (typeof page.waitForSelector === 'function') {
          await page.waitForSelector(step.selector, step.timeoutMs);
        }
      } else if (step.type === 'audit') {
        const hasLib = await page.evaluate<boolean>(
          'Boolean(window.WcagAuditor && window.WcagAuditor.runAccessibilityAuditAsync)',
        );
        if (!hasLib) {
          await page.addScriptTag(bundleCode);
        }
        const report = await page.evaluate<AuditReport>(
          `window.WcagAuditor.runAccessibilityAuditAsync(document, window, ${serializedAuditOptions})`,
        );
        const snapshot = await page.evaluate<PageConsistencySnapshot | null>(
          'window.WcagAuditor && window.WcagAuditor.extractPageConsistencySnapshot ? window.WcagAuditor.extractPageConsistencySnapshot(document, window, location.href) : null',
        );
        if (snapshot) {
          snapshots.push(snapshot);
        }

        const scoreSummary =
          report.summary.accessibilityScore ?? calculateAccessibilityScore(report.issues);
        const tabStops = report.interactionCost?.totalTabStops ?? report.keyboardStops.length;
        const tabStopsToMain = report.interactionCost?.tabStopsToMain ?? null;
        steps.push({
          stepIndex: i + 1,
          label: step.label,
          url: report.url || '',
          pageTitle: report.pageTitle,
          score: scoreSummary.score,
          grade: scoreSummary.grade,
          errorCount: report.summary.errorCount,
          warningCount: report.summary.warningCount,
          tabStops,
          tabStopsToMain,
          report,
        });
      }
    }
  } finally {
    await page.close();
  }

  const crossPageConsistency =
    snapshots.length >= 2 ? analyzeCrossPageConsistency(snapshots) : undefined;
  const crossPageIssues = crossPageConsistency?.issues ?? [];
  const templateDeduplication = deduplicateMultipageIssues(
    steps.map((s) => ({ url: s.url || s.label, report: s.report })),
  );
  const crossErrors = crossPageIssues.filter((i) => i.severity === 'error').length;
  const crossWarnings = crossPageIssues.filter((i) => i.severity === 'warning').length;

  const totalErrors = steps.reduce((acc, s) => acc + s.errorCount, 0) + crossErrors;
  const totalWarnings = steps.reduce((acc, s) => acc + s.warningCount, 0) + crossWarnings;
  const averageScore =
    steps.length > 0 ? Math.round(steps.reduce((acc, s) => acc + s.score, 0) / steps.length) : 0;
  const maxTabStopsObserved = steps.reduce((max, s) => Math.max(max, s.tabStops ?? 0), 0);
  const mainStopsValues = steps
    .map((s) => s.tabStopsToMain)
    .filter((v): v is number => typeof v === 'number');
  const averageTabStopsToMain =
    mainStopsValues.length > 0
      ? Math.round((mainStopsValues.reduce((a, b) => a + b, 0) / mainStopsValues.length) * 10) / 10
      : null;

  return {
    journeyName: journey.name,
    auditedAtIso: new Date().toISOString(),
    auditedStepsCount: steps.length,
    averageScore,
    totalErrors,
    totalWarnings,
    steps,
    ...(crossPageConsistency ? { crossPageConsistency } : {}),
    crossPageIssues,
    templateDeduplication,
    interactionCost: {
      totalClicks,
      totalFills,
      totalKeyPresses,
      maxTabStopsObserved,
      averageTabStopsToMain,
    },
    passed: totalErrors === 0,
  };
}
