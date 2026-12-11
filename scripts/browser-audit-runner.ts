import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { crossCheckWithAxeResults } from '../src/analyzers/axe-bridge';
import { AuditGateOptions, AuditGateResult, evaluateAuditGate } from '../src/analyzers/ci-gate';
import { VISUAL_REGRESSION_STATES } from '../src/analyzers/visual-regression';
import {
  AuditReport,
  AuditRunOptions,
  AxeCrossCheckSummary,
  AxeRunResultsLike,
  VisualRegressionStateName,
} from '../src/types/audit';

export type BrowserEngineName = 'playwright' | 'puppeteer';

export interface RealBrowserPageHandle {
  goto: (url: string) => Promise<void>;
  setViewportSize: (width: number, height: number) => Promise<void>;
  addScriptTag: (scriptContent: string) => Promise<void>;
  addStyleTag: (cssContent: string) => Promise<void>;
  evaluate: <T>(fn: string | ((...args: never[]) => T | Promise<T>)) => Promise<T>;
  pressKey: (key: string) => Promise<void>;
  screenshot: () => Promise<Uint8Array>;
  close: () => Promise<void>;
}

export interface RealBrowserAdapter {
  engine: BrowserEngineName;
  openPage: (viewport: { width: number; height: number }) => Promise<RealBrowserPageHandle>;
}

export interface RealBrowserAuditOptions {
  engine?: BrowserEngineName;
  adapter?: RealBrowserAdapter;
  viewport?: { width: number; height: number };
  bundlePath?: string;
  auditOptions?: AuditRunOptions;
  gateOptions?: AuditGateOptions;
  runAxe?: boolean;
  axeScriptContent?: string;
  captureStatesDir?: string;
}

export interface RealBrowserAuditResult {
  engine: BrowserEngineName;
  targetUrl: string;
  report: AuditReport;
  gate: AuditGateResult;
  axeCrossCheck?: AxeCrossCheckSummary;
  capturedStatePaths: Partial<Record<VisualRegressionStateName, string>>;
}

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
        newPage: () => Promise<{
          goto: (url: string, opts?: Record<string, unknown>) => Promise<unknown>;
          setViewportSize: (size: { width: number; height: number }) => Promise<void>;
          addScriptTag: (opts: { content: string }) => Promise<unknown>;
          addStyleTag: (opts: { content: string }) => Promise<unknown>;
          evaluate: <T>(fn: unknown) => Promise<T>;
          keyboard: { press: (key: string) => Promise<void> };
          screenshot: (opts?: Record<string, unknown>) => Promise<Buffer>;
        }>;
        close: () => Promise<void>;
      }>;
      close: () => Promise<void>;
    }>;
  };

  return {
    engine: 'playwright',
    openPage: async (viewport) => {
      const browser = await chromium.launch({ headless: true });
      const context = await browser.newContext({ viewport });
      const page = await context.newPage();
      return {
        goto: async (url) => {
          await page.goto(url, { waitUntil: 'networkidle' });
        },
        setViewportSize: async (width, height) => {
          await page.setViewportSize({ width, height });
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
      goto: (url: string, opts?: Record<string, unknown>) => Promise<unknown>;
      addScriptTag: (opts: { content: string }) => Promise<unknown>;
      addStyleTag: (opts: { content: string }) => Promise<unknown>;
      evaluate: <T>(fn: unknown) => Promise<T>;
      keyboard: { press: (key: string) => Promise<void> };
      screenshot: (opts?: Record<string, unknown>) => Promise<Uint8Array | Buffer>;
    }>;
    close: () => Promise<void>;
  }>;

  return {
    engine: 'puppeteer',
    openPage: async (viewport) => {
      const browser = await launchFn({ headless: true });
      const page = await browser.newPage();
      await page.setViewport(viewport);
      return {
        goto: async (url) => {
          await page.goto(url, { waitUntil: 'networkidle0' });
        },
        setViewportSize: async (width, height) => {
          await page.setViewport({ width, height });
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
  const page = await adapter.openPage(viewport);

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
      capturedStatePaths,
    };
  } finally {
    await page.close();
  }
}
