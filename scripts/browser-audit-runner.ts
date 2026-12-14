import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { crossCheckWithAxeResults } from '../src/analyzers/axe-bridge';
import { crossCheckWithAxTree } from '../src/analyzers/axtree-bridge';
import { AuditGateOptions, AuditGateResult, evaluateAuditGate } from '../src/analyzers/ci-gate';
import { VISUAL_REGRESSION_STATES } from '../src/analyzers/visual-regression';
import {
  AuditIssue,
  AuditReport,
  AuditRunOptions,
  AxeCrossCheckSummary,
  AxeRunResultsLike,
  AxTreeCrossCheckReport,
  AxTreeNodeLike,
  BrowserEmulatedPreferences,
  BrowserMatrixEntry,
  BrowserMatrixPreset,
  BrowserPreferenceMatrixReport,
  DynamicStateAuditReport,
  VisualRegressionStateName,
} from '../src/types/audit';

export type BrowserEngineName = 'playwright' | 'puppeteer';

export interface BrowserContextOptions {
  storageStatePath?: string;
  extraHttpHeaders?: Record<string, string>;
}

export interface RealBrowserPageHandle {
  goto: (url: string) => Promise<void>;
  setViewportSize: (width: number, height: number) => Promise<void>;
  emulateMedia?: (prefs: BrowserEmulatedPreferences) => Promise<void>;
  addScriptTag: (scriptContent: string) => Promise<void>;
  addStyleTag: (cssContent: string) => Promise<void>;
  evaluate: <T>(fn: string | ((...args: never[]) => T | Promise<T>)) => Promise<T>;
  pressKey: (key: string) => Promise<void>;
  fill?: (selector: string, value: string) => Promise<void>;
  click?: (selector: string) => Promise<void>;
  waitForSelector?: (selector: string, timeoutMs?: number) => Promise<void>;
  captureAxTree?: () => Promise<AxTreeNodeLike[]>;
  screenshot: () => Promise<Uint8Array>;
  close: () => Promise<void>;
}

export interface RealBrowserAdapter {
  engine: BrowserEngineName;
  openPage: (
    viewport: { width: number; height: number },
    contextOptions?: BrowserContextOptions,
  ) => Promise<RealBrowserPageHandle>;
}

export interface RealBrowserAuditOptions {
  engine?: BrowserEngineName;
  adapter?: RealBrowserAdapter;
  viewport?: { width: number; height: number };
  bundlePath?: string;
  auditOptions?: AuditRunOptions;
  gateOptions?: AuditGateOptions;
  runAxe?: boolean;
  runDynamicStates?: boolean;
  captureAxTree?: boolean;
  storageStatePath?: string;
  extraHttpHeaders?: Record<string, string>;
  axeScriptContent?: string;
  captureStatesDir?: string;
}

export interface RealBrowserAuditResult {
  engine: BrowserEngineName;
  targetUrl: string;
  report: AuditReport;
  gate: AuditGateResult;
  axeCrossCheck?: AxeCrossCheckSummary;
  axTreeCrossCheck?: AxTreeCrossCheckReport;
  dynamicStates?: DynamicStateAuditReport;
  capturedStatePaths: Partial<Record<VisualRegressionStateName, string>>;
}

export const DEFAULT_BROWSER_MATRIX_PRESETS: ReadonlyArray<BrowserMatrixPreset> = [
  {
    id: 'desktop-default',
    label: 'Desktop Padrão (1280×800)',
    viewport: { width: 1280, height: 800 },
    preferences: {
      colorScheme: 'light',
      reducedMotion: 'no-preference',
      forcedColors: 'none',
      contrast: 'no-preference',
    },
  },
  {
    id: 'dark-mode',
    label: 'Modo Escuro (prefers-color-scheme: dark)',
    viewport: { width: 1280, height: 800 },
    preferences: { colorScheme: 'dark' },
  },
  {
    id: 'forced-colors',
    label: 'Alto Contraste Forçado (forced-colors: active)',
    viewport: { width: 1280, height: 800 },
    preferences: { forcedColors: 'active' },
  },
  {
    id: 'reduced-motion',
    label: 'Redução de Movimento (prefers-reduced-motion: reduce)',
    viewport: { width: 1280, height: 800 },
    preferences: { reducedMotion: 'reduce' },
  },
  {
    id: 'high-contrast',
    label: 'Contraste Aumentado (prefers-contrast: more)',
    viewport: { width: 1280, height: 800 },
    preferences: { contrast: 'more' },
  },
  {
    id: 'mobile-320-reflow',
    label: 'Refluxo 320px (WCAG 1.4.10)',
    viewport: { width: 320, height: 640 },
    preferences: {},
  },
  {
    id: 'mobile-375-touch',
    label: 'Mobile 375px (Alvos e Refluxo)',
    viewport: { width: 375, height: 812 },
    preferences: {},
  },
];

interface DynamicModuleLoader {
  (specifier: string): Promise<Record<string, unknown>>;
}

const dynamicImport: DynamicModuleLoader = async (specifier) =>
  (await import(specifier)) as Record<string, unknown>;

async function createPlaywrightAdapter(): Promise<RealBrowserAdapter> {
  let mod: Record<string, unknown>;
  try {
    mod = await dynamicImport('playwright');
  } catch {
    try {
      mod = await dynamicImport('playwright-core');
    } catch {
      throw new Error(
        'Playwright não está instalado. Execute "npm i -D playwright" ou use "--engine puppeteer".',
      );
    }
  }
  const chromium = mod.chromium as {
    launch: (opts?: Record<string, unknown>) => Promise<{
      newContext: (opts?: Record<string, unknown>) => Promise<{
        newCDPSession?: (page: unknown) => Promise<{
          send: (method: string) => Promise<{ nodes?: AxTreeNodeLike[] }>;
        }>;
        newPage: () => Promise<{
          goto: (url: string, opts?: Record<string, unknown>) => Promise<unknown>;
          setViewportSize: (size: { width: number; height: number }) => Promise<void>;
          emulateMedia: (opts: Record<string, string | null>) => Promise<void>;
          addScriptTag: (opts: { content: string }) => Promise<unknown>;
          addStyleTag: (opts: { content: string }) => Promise<unknown>;
          evaluate: <T>(fn: unknown) => Promise<T>;
          keyboard: { press: (key: string) => Promise<void> };
          fill: (selector: string, value: string) => Promise<void>;
          click: (selector: string) => Promise<void>;
          waitForSelector: (selector: string, opts?: { timeout?: number }) => Promise<unknown>;
          screenshot: (opts?: Record<string, unknown>) => Promise<Buffer>;
        }>;
        close: () => Promise<void>;
      }>;
      close: () => Promise<void>;
    }>;
  };

  return {
    engine: 'playwright',
    openPage: async (viewport, contextOptions) => {
      const browser = await chromium.launch({ headless: true });
      const ctxArgs: Record<string, unknown> = { viewport };
      if (contextOptions?.storageStatePath) {
        ctxArgs.storageState = resolve(contextOptions.storageStatePath);
      }
      if (contextOptions?.extraHttpHeaders) {
        ctxArgs.extraHTTPHeaders = contextOptions.extraHttpHeaders;
      }
      const context = await browser.newContext(ctxArgs);
      const page = await context.newPage();
      return {
        goto: async (url) => {
          await page.goto(url, { waitUntil: 'networkidle' });
        },
        setViewportSize: async (width, height) => {
          await page.setViewportSize({ width, height });
        },
        emulateMedia: async (prefs) => {
          const mediaOpts: Record<string, string | null> = {};
          if (prefs.colorScheme) mediaOpts.colorScheme = prefs.colorScheme;
          if (prefs.reducedMotion) mediaOpts.reducedMotion = prefs.reducedMotion;
          if (prefs.forcedColors) mediaOpts.forcedColors = prefs.forcedColors;
          if (prefs.contrast) mediaOpts.contrast = prefs.contrast;
          await page.emulateMedia(mediaOpts);
        },
        addScriptTag: async (content) => {
          await page.addScriptTag({ content });
        },
        addStyleTag: async (content) => {
          await page.addStyleTag({ content });
        },
        evaluate: async <T>(fn: string | ((...args: never[]) => T | Promise<T>)) =>
          page.evaluate<T>(fn),
        pressKey: async (key) => {
          await page.keyboard.press(key);
        },
        fill: async (selector, value) => {
          await page.fill(selector, value);
        },
        click: async (selector) => {
          await page.click(selector);
        },
        waitForSelector: async (selector, timeoutMs) => {
          await page.waitForSelector(selector, timeoutMs ? { timeout: timeoutMs } : undefined);
        },
        captureAxTree: async () => {
          if (typeof context.newCDPSession !== 'function') {
            return [];
          }
          const cdp = await context.newCDPSession(page);
          const resp = await cdp.send('Accessibility.getFullAXTree');
          return resp.nodes ?? [];
        },
        screenshot: async () => new Uint8Array(await page.screenshot({ fullPage: false })),
        close: async () => {
          await context.close();
          await browser.close();
        },
      };
    },
  };
}

async function createPuppeteerAdapter(): Promise<RealBrowserAdapter> {
  let mod: Record<string, unknown>;
  try {
    mod = await dynamicImport('puppeteer');
  } catch {
    try {
      mod = await dynamicImport('puppeteer-core');
    } catch {
      throw new Error(
        'Puppeteer não está instalado. Execute "npm i -D puppeteer" ou use "--engine playwright".',
      );
    }
  }
  const launcher = (mod.default as Record<string, unknown> | undefined) ?? mod;
  const launchFn = launcher.launch as (opts?: Record<string, unknown>) => Promise<{
    newPage: () => Promise<{
      setViewport: (vp: { width: number; height: number }) => Promise<void>;
      setExtraHTTPHeaders?: (headers: Record<string, string>) => Promise<void>;
      emulateMediaFeatures: (features: Array<{ name: string; value: string }>) => Promise<void>;
      goto: (url: string, opts?: Record<string, unknown>) => Promise<unknown>;
      addScriptTag: (opts: { content: string }) => Promise<unknown>;
      addStyleTag: (opts: { content: string }) => Promise<unknown>;
      evaluate: <T>(fn: unknown) => Promise<T>;
      keyboard: { press: (key: string) => Promise<void> };
      type: (selector: string, text: string) => Promise<void>;
      click: (selector: string) => Promise<void>;
      waitForSelector: (selector: string, opts?: { timeout?: number }) => Promise<unknown>;
      createCDPSession?: () => Promise<{
        send: (method: string) => Promise<{ nodes?: AxTreeNodeLike[] }>;
      }>;
      screenshot: (opts?: Record<string, unknown>) => Promise<Uint8Array | Buffer>;
    }>;
    close: () => Promise<void>;
  }>;

  return {
    engine: 'puppeteer',
    openPage: async (viewport, contextOptions) => {
      const browser = await launchFn({ headless: true });
      const page = await browser.newPage();
      await page.setViewport(viewport);
      if (contextOptions?.extraHttpHeaders && typeof page.setExtraHTTPHeaders === 'function') {
        await page.setExtraHTTPHeaders(contextOptions.extraHttpHeaders);
      }
      return {
        goto: async (url) => {
          await page.goto(url, { waitUntil: 'networkidle0' });
        },
        setViewportSize: async (width, height) => {
          await page.setViewport({ width, height });
        },
        emulateMedia: async (prefs) => {
          const features: Array<{ name: string; value: string }> = [];
          if (prefs.colorScheme)
            features.push({ name: 'prefers-color-scheme', value: prefs.colorScheme });
          if (prefs.reducedMotion)
            features.push({ name: 'prefers-reduced-motion', value: prefs.reducedMotion });
          if (prefs.forcedColors)
            features.push({ name: 'forced-colors', value: prefs.forcedColors });
          if (prefs.contrast) features.push({ name: 'prefers-contrast', value: prefs.contrast });
          if (features.length > 0) {
            await page.emulateMediaFeatures(features);
          }
        },
        addScriptTag: async (content) => {
          await page.addScriptTag({ content });
        },
        addStyleTag: async (content) => {
          await page.addStyleTag({ content });
        },
        evaluate: async <T>(fn: string | ((...args: never[]) => T | Promise<T>)) =>
          page.evaluate<T>(fn),
        pressKey: async (key) => {
          await page.keyboard.press(key);
        },
        fill: async (selector, value) => {
          await page.type(selector, value);
        },
        click: async (selector) => {
          await page.click(selector);
        },
        waitForSelector: async (selector, timeoutMs) => {
          await page.waitForSelector(selector, timeoutMs ? { timeout: timeoutMs } : undefined);
        },
        captureAxTree: async () => {
          if (typeof page.createCDPSession !== 'function') {
            return [];
          }
          const cdp = await page.createCDPSession();
          const resp = await cdp.send('Accessibility.getFullAXTree');
          return resp.nodes ?? [];
        },
        screenshot: async () => new Uint8Array(await page.screenshot({ fullPage: false })),
        close: async () => {
          await browser.close();
        },
      };
    },
  };
}

export async function resolveBrowserAdapter(
  engine: BrowserEngineName = 'playwright',
): Promise<RealBrowserAdapter> {
  return engine === 'puppeteer' ? createPuppeteerAdapter() : createPlaywrightAdapter();
}

function resolveTargetUrl(targetUrlOrFile: string): string {
  if (/^https?:\/\//i.test(targetUrlOrFile) || /^file:\/\//i.test(targetUrlOrFile)) {
    return targetUrlOrFile;
  }
  return pathToFileURL(resolve(targetUrlOrFile)).href;
}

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
    await page.goto(targetUrl);
    await page.addScriptTag(bundleCode);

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

    const capturedStatePaths = options.captureStatesDir
      ? await captureRegressionStateScreenshots(page, viewport, options.captureStatesDir)
      : {};

    const gate = evaluateAuditGate(report, options.gateOptions);

    return {
      engine: adapter.engine,
      targetUrl,
      report,
      gate,
      ...(axeCrossCheck ? { axeCrossCheck } : {}),
      ...(axTreeCrossCheck ? { axTreeCrossCheck } : {}),
      ...(dynamicStates ? { dynamicStates } : {}),
      capturedStatePaths,
    };
  } finally {
    await page.close();
  }
}

function issueFingerprint(issue: AuditIssue): string {
  return `${issue.ruleId}::${issue.selector}`;
}

/**
 * Executa a auditoria em navegador real através de uma matriz de preferências do usuário
 * (`dark-mode`, `forced-colors`, `reduced-motion`, `prefers-contrast: more`, `320px` e `375px`),
 * identificando problemas exclusivos de cada modo.
 */
export async function runBrowserPreferenceMatrix(
  targetUrlOrFile: string,
  options: Omit<RealBrowserAuditOptions, 'viewport' | 'captureStatesDir'> & {
    presets?: ReadonlyArray<BrowserMatrixPreset>;
  } = {},
): Promise<BrowserPreferenceMatrixReport> {
  const presets = options.presets ?? DEFAULT_BROWSER_MATRIX_PRESETS;
  const targetUrl = resolveTargetUrl(targetUrlOrFile);
  const bundlePath = resolve(options.bundlePath ?? 'dist/a11y-auditor.global.js');
  if (!existsSync(bundlePath)) {
    throw new Error(
      `Auditor bundle not found at "${bundlePath}". Run "npm run build" first to generate dist/a11y-auditor.global.js.`,
    );
  }
  const bundleCode = await readFile(bundlePath, 'utf8');
  const adapter = options.adapter ?? (await resolveBrowserAdapter(options.engine ?? 'playwright'));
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

  const rawResults: Array<{ preset: BrowserMatrixPreset; report: AuditReport }> = [];
  const page = await adapter.openPage(presets[0]?.viewport ?? { width: 1280, height: 800 });

  try {
    await page.goto(targetUrl);
    await page.addScriptTag(bundleCode);

    for (const preset of presets) {
      await page.setViewportSize(preset.viewport.width, preset.viewport.height);
      if (page.emulateMedia) {
        await page.emulateMedia(preset.preferences);
      }
      const report = await page.evaluate<AuditReport>(
        `window.WcagAuditor.runAccessibilityAuditAsync(document, window, ${serializedAuditOptions})`,
      );
      rawResults.push({ preset, report });
    }
  } finally {
    await page.close();
  }

  const baselineEntry = rawResults[0];
  const baselinePresetId = baselineEntry?.preset.id ?? 'desktop-default';
  const baselineFingerprints = new Set((baselineEntry?.report.issues || []).map(issueFingerprint));
  const exclusiveFingerprints = new Set<string>();

  const entries: BrowserMatrixEntry[] = rawResults.map(({ preset, report }, idx) => {
    const onlyInPresetIssues =
      idx === 0
        ? []
        : report.issues.filter((issue) => !baselineFingerprints.has(issueFingerprint(issue)));
    for (const item of onlyInPresetIssues) {
      exclusiveFingerprints.add(issueFingerprint(item));
    }
    const scoreSummary = report.summary.accessibilityScore;
    return {
      presetId: preset.id,
      label: preset.label,
      viewport: preset.viewport,
      preferences: preset.preferences,
      score: scoreSummary?.score ?? 0,
      grade: scoreSummary?.grade ?? 'F',
      errorCount: report.summary.errorCount,
      warningCount: report.summary.warningCount,
      onlyInPresetIssues,
      report,
    };
  });

  const passed = entries.every((entry) => entry.errorCount === 0);

  return {
    targetUrl,
    auditedAtIso: new Date().toISOString(),
    entries,
    baselinePresetId,
    totalUniqueExclusiveIssues: exclusiveFingerprints.size,
    passed,
  };
}
