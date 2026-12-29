import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { calculateSecurityScore, calculateUsabilityScore } from '../src/analyzers/audit-score';
import { analyzeSecurityHeaders } from '../src/analyzers/security-headers-analyzer';
import { crossCheckWithAxeResults } from '../src/analyzers/axe-bridge';
import { crossCheckWithAxTree } from '../src/analyzers/axtree-bridge';
import { evaluateAuditGate } from '../src/analyzers/ci-gate';
import { buildDeadButtonIssues } from '../src/analyzers/dead-button-analyzer';
import { VISUAL_REGRESSION_STATES } from '../src/analyzers/visual-regression';
import {
  AuditReport,
  AxeCrossCheckSummary,
  AxeRunResultsLike,
  AxTreeCrossCheckReport,
  DynamicStateAuditReport,
  VisualRegressionStateName,
} from '../src/types/audit';
import {
  BrowserContextOptions,
  BrowserEngineName,
  RealBrowserAdapter,
  RealBrowserAuditOptions,
  RealBrowserAuditResult,
  RealBrowserPageHandle,
  resolveBrowserAdapter,
  resolveTargetUrl,
  serializeBrowserAuditOptions,
} from './browser-adapters';
import {
  DEFAULT_BROWSER_MATRIX_PRESETS,
  runBrowserPreferenceMatrix,
} from './browser-preference-matrix';
import { collectBrowserWebVitals } from './browser-web-vitals';
import { BrowserWebVitalsMetrics } from '../src/types/audit';

export {
  BrowserContextOptions,
  BrowserEngineName,
  DEFAULT_BROWSER_MATRIX_PRESETS,
  RealBrowserAdapter,
  RealBrowserAuditOptions,
  RealBrowserAuditResult,
  RealBrowserPageHandle,
  resolveBrowserAdapter,
  runBrowserPreferenceMatrix,
};

async function captureRegressionStateScreenshots(
  page: RealBrowserPageHandle,
  baseViewport: { width: number; height: number },
  captureDir: string,
): Promise<Partial<Record<VisualRegressionStateName, string>>> {
  await mkdir(captureDir, { recursive: true });
  const saved: Partial<Record<VisualRegressionStateName, string>> = {};

  for (const state of VISUAL_REGRESSION_STATES) {
    if (state === 'focus-ring') {
      await page.pressKey('Tab');
    } else if (state === 'zoom-200') {
      await page.addStyleTag('html { zoom: 2 !important; }');
    } else if (state === 'reflow-400-320px') {
      await page.addStyleTag('html { zoom: 1 !important; }');
      await page.setViewportSize(320, 640);
    } else if (state === 'text-spacing-1412') {
      await page.setViewportSize(baseViewport.width, baseViewport.height);
      await page.addStyleTag(
        '*{line-height:1.5!important;letter-spacing:0.12em!important;word-spacing:0.16em!important}p{margin-bottom:2em!important}',
      );
    }

    const png = await page.screenshot();
    const outPath = resolve(captureDir, `${state}.png`);
    await mkdir(dirname(outPath), { recursive: true });
    await writeFile(outPath, png);
    saved[state] = outPath;
  }

  return saved;
}

/**
 * Executa auditoria de acessibilidade em navegador real (Playwright ou Puppeteer) com layout real,
 * estilos computados reais, cruzamento opcional com `axe-core` e captura de estados para regressão visual.
 */
export async function runRealBrowserAudit(
  targetUrlOrFile: string,
  options: RealBrowserAuditOptions = {},
): Promise<RealBrowserAuditResult> {
  const viewport = options.viewport ?? { width: 1280, height: 800 };
  const targetUrl = resolveTargetUrl(targetUrlOrFile);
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
  const page = await adapter.openPage(viewport, contextOptions);

  try {
    if (options.networkProfile === 'slow-3g' && typeof page.emulateNetworkProfile === 'function') {
      await page.emulateNetworkProfile('slow-3g');
    }
    await page.goto(targetUrl);
    await page.addScriptTag(bundleCode);

    const serializedAuditOptions = serializeBrowserAuditOptions(options.auditOptions);

    const report = await page.evaluate<AuditReport>(
      `window.WcagAuditor.runAccessibilityAuditAsync(document, window, ${serializedAuditOptions})`,
    );

    let axeCrossCheck: AxeCrossCheckSummary | undefined;
    if (options.runAxe) {
      if (options.axeScriptContent) {
        await page.addScriptTag(options.axeScriptContent);
      } else {
        try {
          const axePath = resolve('node_modules/axe-core/axe.min.js');
          if (existsSync(axePath)) {
            await page.addScriptTag(await readFile(axePath, 'utf8'));
          }
        } catch {
          // axe-core opcional não instalado localmente
        }
      }

      const axeResults = await page.evaluate<AxeRunResultsLike | null>(
        'window.axe && typeof window.axe.run === "function" ? window.axe.run(document) : null',
      );
      if (axeResults) {
        axeCrossCheck = crossCheckWithAxeResults(report, axeResults);
      }
    }

    let dynamicStates: DynamicStateAuditReport | undefined;
    if (options.runDynamicStates) {
      dynamicStates = await page.evaluate<DynamicStateAuditReport>(
        `window.WcagAuditor.runDynamicStateAudit(document, window, ${serializedAuditOptions})`,
      );
    }

    let axTreeCrossCheck: AxTreeCrossCheckReport | undefined;
    if (options.captureAxTree && typeof page.captureAxTree === 'function') {
      const axNodes = await page.captureAxTree();
      axTreeCrossCheck = crossCheckWithAxTree(report, axNodes);
    }

    if (typeof page.detectDeadButtonsViaCdp === 'function') {
      const deadCandidates = await page.detectDeadButtonsViaCdp();
      if (deadCandidates.length > 0) {
        const existingSelectors = new Set(
          report.issues
            .filter((i) => i.ruleId === 'usability-dead-button-no-listener')
            .map((i) => i.selector),
        );
        const freshCandidates = deadCandidates.filter((c) => !existingSelectors.has(c.selector));
        if (freshCandidates.length > 0) {
          const deadIssues = buildDeadButtonIssues(freshCandidates, report.issues.length + 1);
          report.issues.push(...deadIssues);
          report.summary.totalIssues = report.issues.length;
          report.summary.usabilityIssuesCount =
            (report.summary.usabilityIssuesCount ?? 0) + deadIssues.length;
          report.summary.usabilityScore = calculateUsabilityScore(report.issues);
        }
      }
    }

    let webVitals: BrowserWebVitalsMetrics | undefined;
    if (options.collectWebVitals) {
      webVitals = await collectBrowserWebVitals(
        page,
        options.networkProfile ?? 'default',
        options.webVitalsBudgets,
      );
    }

    const capturedStatePaths = options.captureStatesDir
      ? await captureRegressionStateScreenshots(page, viewport, options.captureStatesDir)
      : {};

    const runtimeDiagnostics =
      typeof page.getRuntimeDiagnostics === 'function' ? page.getRuntimeDiagnostics() : undefined;

    if (typeof page.getResponseHeaders === 'function') {
      const respHeaders = page.getResponseHeaders();
      if (respHeaders && Object.keys(respHeaders).length > 0 && /^https?:\/\//i.test(targetUrl)) {
        const hasSensitiveForm = await page.evaluate<boolean>(
          'Boolean(document.querySelector(\'input[type="password"]\'))',
        );
        const headerIssues = analyzeSecurityHeaders(respHeaders, targetUrl, { hasSensitiveForm });
        if (headerIssues.length > 0) {
          report.issues.push(...headerIssues);
          report.summary.totalIssues = report.issues.length;
          report.summary.securityIssuesCount =
            (report.summary.securityIssuesCount ?? 0) + headerIssues.length;
          report.summary.securityScore = calculateSecurityScore(report.issues);
        }
      }
    }

    if (runtimeDiagnostics && runtimeDiagnostics.failedRequests.length > 0) {
      const failedPayload = JSON.stringify(
        runtimeDiagnostics.failedRequests.map((r) => ({ url: r.url, status: r.status })),
      );
      const assetIssues = await page.evaluate<AuditReport['issues']>(
        `window.WcagAuditor && typeof window.WcagAuditor.buildBrokenAssetIssues === "function" ? window.WcagAuditor.buildBrokenAssetIssues(document, window, ${failedPayload}) : []`,
      );
      if (Array.isArray(assetIssues) && assetIssues.length > 0) {
        report.issues.push(...assetIssues);
        report.summary.totalIssues = report.issues.length;
        report.summary.warningCount += assetIssues.filter((i) => i.severity === 'warning').length;
        report.summary.usabilityIssuesCount =
          (report.summary.usabilityIssuesCount ?? 0) + assetIssues.length;
        report.summary.usabilityScore = calculateUsabilityScore(report.issues);
      }
    }

    const gate = evaluateAuditGate(report, options.gateOptions);

    return {
      engine: adapter.engine,
      targetUrl,
      report,
      gate,
      ...(axeCrossCheck ? { axeCrossCheck } : {}),
      ...(axTreeCrossCheck ? { axTreeCrossCheck } : {}),
      ...(dynamicStates ? { dynamicStates } : {}),
      ...(webVitals ? { webVitals } : {}),
      ...(runtimeDiagnostics ? { runtimeDiagnostics } : {}),
      capturedStatePaths,
    };
  } finally {
    await page.close();
  }
}
