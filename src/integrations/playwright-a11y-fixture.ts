import {
  AuditGateOptions,
  AuditGateResult,
  evaluateAuditGate,
  formatCiSummary,
} from '../analyzers/ci-gate';
import { serializeReportToEarlJsonLd } from '../exporters/earl-exporter';
import { buildInteractiveHtmlReport } from '../exporters/report-html-template';
import {
  AuditReport,
  AuditRunOptions,
  DynamicStateAuditReport,
  ReportLocale,
} from '../types/audit';

export interface PlaywrightPageLike {
  evaluate: <T>(fn: string | ((...args: never[]) => T | Promise<T>)) => Promise<T>;
  addScriptTag: (opts: { content: string }) => Promise<unknown>;
}

export interface PlaywrightTestInfoLike {
  attach: (name: string, options: { body: string | Buffer; contentType: string }) => Promise<void>;
}

export interface PlaywrightA11yOptions {
  bundleCode?: string;
  auditOptions?: AuditRunOptions;
  gateOptions?: AuditGateOptions;
  runDynamicStates?: boolean;
  attachReports?: boolean;
  throwOnFailure?: boolean;
  locale?: ReportLocale;
}

export interface PlaywrightA11yCheckResult {
  report: AuditReport;
  gate: AuditGateResult;
  dynamicStates?: DynamicStateAuditReport;
  summary: string;
}

/**
 * Executa auditoria WCAG/eMAG diretamente dentro de um teste Playwright E2E existente,
 * anexando HTML + W3C EARL 1.0 no `testInfo` e falhando conforme o orçamento de CI.
 */
export async function runPlaywrightPageA11yCheck(
  page: PlaywrightPageLike,
  options: PlaywrightA11yOptions = {},
  testInfo?: PlaywrightTestInfoLike,
): Promise<PlaywrightA11yCheckResult> {
  const hasLib = await page.evaluate<boolean>(
    'Boolean(window.WcagAuditor && window.WcagAuditor.runAccessibilityAuditAsync)',
  );
  if (!hasLib) {
    if (!options.bundleCode) {
      throw new Error(
        'window.WcagAuditor não está carregado na página. Passe options.bundleCode (conteúdo de dist/a11y-auditor.global.js).',
      );
    }
    await page.addScriptTag({ content: options.bundleCode });
  }

  const serializedOpts = JSON.stringify({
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

  const report = await page.evaluate<AuditReport>(
    `window.WcagAuditor.runAccessibilityAuditAsync(document, window, ${serializedOpts})`,
  );

  let dynamicStates: DynamicStateAuditReport | undefined;
  if (options.runDynamicStates) {
    dynamicStates = await page.evaluate<DynamicStateAuditReport>(
      `window.WcagAuditor.runDynamicStateAudit(document, window, ${serializedOpts})`,
    );
  }

  const gate = evaluateAuditGate(report, options.gateOptions);
  const summary = formatCiSummary(report, gate, options.locale ?? 'pt-BR');

  if (testInfo && options.attachReports !== false) {
    await testInfo.attach('a11y-report.html', {
      body: buildInteractiveHtmlReport(report, {
        locale: options.locale,
        profile: options.auditOptions?.profile,
        includeAAA: options.auditOptions?.includeAAA,
      }),
      contentType: 'text/html',
    });
    await testInfo.attach('a11y-report.earl.jsonld', {
      body: serializeReportToEarlJsonLd(report, {
        locale: options.locale,
        profile: options.auditOptions?.profile,
        includeAAA: options.auditOptions?.includeAAA,
      }),
      contentType: 'application/ld+json',
    });
  }

  if (options.throwOnFailure !== false && !gate.passed) {
    throw new Error(`Falha de acessibilidade no fluxo Playwright:\n${summary}`);
  }

  return {
    report,
    gate,
    ...(dynamicStates ? { dynamicStates } : {}),
    summary,
  };
}

/**
 * Cria um helper reutilizável de acessibilidade com opções padrão para fixtures de `test.extend` do Playwright.
 */
export function createPlaywrightA11yHelper(defaultOptions: PlaywrightA11yOptions = {}) {
  return (
    page: PlaywrightPageLike,
    overrideOptions: PlaywrightA11yOptions = {},
    testInfo?: PlaywrightTestInfoLike,
  ): Promise<PlaywrightA11yCheckResult> =>
    runPlaywrightPageA11yCheck(
      page,
      {
        ...defaultOptions,
        ...overrideOptions,
        auditOptions: { ...defaultOptions.auditOptions, ...overrideOptions.auditOptions },
        gateOptions: { ...defaultOptions.gateOptions, ...overrideOptions.gateOptions },
      },
      testInfo,
    );
}
