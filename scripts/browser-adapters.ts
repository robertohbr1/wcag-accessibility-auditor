import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { DeadButtonCandidateInput } from '../src/analyzers/dead-button-analyzer';
import { AuditGateOptions, AuditGateResult } from '../src/analyzers/ci-gate';
import {
  AuditReport,
  AuditRunOptions,
  AxeCrossCheckSummary,
  AxTreeCrossCheckReport,
  AxTreeNodeLike,
  BrowserEmulatedPreferences,
  BrowserRuntimeDiagnostics,
  BrowserWebVitalsMetrics,
  DynamicStateAuditReport,
  VisualRegressionStateName,
  WebVitalsBudgets,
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
  emulateNetworkProfile?: (profile: 'default' | 'slow-3g') => Promise<void>;
  addScriptTag: (scriptContent: string) => Promise<void>;
  addStyleTag: (cssContent: string) => Promise<void>;
  evaluate: <T>(fn: string | ((...args: never[]) => T | Promise<T>)) => Promise<T>;
  pressKey: (key: string) => Promise<void>;
  fill?: (selector: string, value: string) => Promise<void>;
  click?: (selector: string) => Promise<void>;
  waitForSelector?: (selector: string, timeoutMs?: number) => Promise<void>;
  captureAxTree?: () => Promise<AxTreeNodeLike[]>;
  detectDeadButtonsViaCdp?: () => Promise<DeadButtonCandidateInput[]>;
  getRuntimeDiagnostics?: () => BrowserRuntimeDiagnostics;
  getResponseHeaders?: () => Record<string, string | string[] | undefined>;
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
  collectWebVitals?: boolean;
  networkProfile?: 'default' | 'slow-3g';
  webVitalsBudgets?: WebVitalsBudgets;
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
  webVitals?: BrowserWebVitalsMetrics;
  runtimeDiagnostics?: BrowserRuntimeDiagnostics;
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
        newCDPSession?: (page: unknown) => Promise<{
          send: (
            method: string,
            params?: Record<string, unknown>,
          ) => Promise<Record<string, unknown>>;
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
      const diagnostics: BrowserRuntimeDiagnostics = {
        consoleErrors: [],
        pageErrors: [],
        failedRequests: [],
      };
      let mainResponseHeaders: Record<string, string | string[] | undefined> = {};
      const maybeEmitter = page as unknown as {
        on?: (event: string, listener: (arg: unknown) => void) => void;
      };
      if (typeof maybeEmitter.on === 'function') {
        maybeEmitter.on('console', (msg) => {
          const rec = msg as { type?: () => string; text?: () => string };
          if (typeof rec.type === 'function' && rec.type() === 'error') {
            diagnostics.consoleErrors.push(
              typeof rec.text === 'function' ? rec.text() : String(msg),
            );
          }
        });
        maybeEmitter.on('pageerror', (err) => {
          diagnostics.pageErrors.push(err instanceof Error ? err.message : String(err));
        });
        maybeEmitter.on('response', (resp) => {
          const r = resp as {
            status?: () => number;
            url?: () => string;
            request?: () => { method?: () => string };
          };
          const status = typeof r.status === 'function' ? r.status() : 0;
          if (status >= 400) {
            diagnostics.failedRequests.push({
              url: typeof r.url === 'function' ? r.url() : '',
              status,
              ...(typeof r.request === 'function' && typeof r.request()?.method === 'function'
                ? { method: r.request().method!() }
                : {}),
            });
          }
        });
      }
      return {
        goto: async (url) => {
          const resp = (await page.goto(url, { waitUntil: 'networkidle' })) as {
            allHeaders?: () => Promise<Record<string, string>>;
            headers?: () => Record<string, string>;
          } | null;
          if (resp) {
            try {
              if (typeof resp.allHeaders === 'function') {
                mainResponseHeaders = await resp.allHeaders();
              } else if (typeof resp.headers === 'function') {
                mainResponseHeaders = resp.headers();
              }
            } catch {
              // Ignora indisponibilidade de headers em file://
            }
          }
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
        emulateNetworkProfile: async (profile) => {
          if (profile !== 'slow-3g' || typeof context.newCDPSession !== 'function') {
            return;
          }
          const cdp = await context.newCDPSession(page);
          await (
            cdp as unknown as {
              send: (method: string, params?: Record<string, unknown>) => Promise<unknown>;
            }
          ).send('Network.emulateNetworkConditions', {
            offline: false,
            latency: 400,
            downloadThroughput: Math.round((400 * 1024) / 8),
            uploadThroughput: Math.round((400 * 1024) / 8),
          });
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
          return (resp.nodes as AxTreeNodeLike[] | undefined) ?? [];
        },
        detectDeadButtonsViaCdp: async () => {
          if (typeof context.newCDPSession !== 'function') {
            return [];
          }
          const cdp = await context.newCDPSession(page);
          const collectResp = await cdp.send('Runtime.evaluate', {
            expression: `(function(){
              var attrs=['onclick','onkeydown','onkeyup','onmousedown','onpointerdown','popovertarget','commandfor','data-bs-toggle','data-toggle','data-modal-target','data-target','data-dismiss','data-bs-dismiss','aria-controls','aria-expanded','aria-haspopup','form'];
              var out=[];
              var els=document.querySelectorAll('button,[role="button"]');
              for(var i=0;i<els.length&&out.length<40;i++){
                var el=els[i];
                if(el.closest('#wcag-auditor-host,a[href],label,summary'))continue;
                if(el.disabled||el.getAttribute('aria-disabled')==='true')continue;
                var st=getComputedStyle(el);
                if(st.display==='none'||st.visibility==='hidden'||parseFloat(st.opacity)===0)continue;
                var tag=el.tagName.toLowerCase();
                if(tag==='button'){
                  var t=(el.getAttribute('type')||'').trim().toLowerCase();
                  if(el.closest('form')&&t!=='button')continue;
                  if(t==='submit'||t==='reset')continue;
                }
                var skip=false;
                for(var a=0;a<attrs.length;a++){if(el.hasAttribute(attrs[a])){skip=true;break;}}
                if(skip)continue;
                var keys=Object.keys(el);
                for(var k=0;k<keys.length;k++){
                  var kn=keys[k];
                  if(kn.indexOf('__reactProps')===0||kn.indexOf('__reactFiber')===0||kn.indexOf('__vue')===0||kn==='_vei'||kn.indexOf('__ngContext')===0){skip=true;break;}
                }
                if(skip)continue;
                out.push(el);
              }
              return out;
            })()`,
            returnByValue: false,
          });
          const resultObj = collectResp.result as { objectId?: string } | undefined;
          if (!resultObj?.objectId) {
            return [];
          }
          const propsResp = await cdp.send('Runtime.getProperties', {
            objectId: resultObj.objectId,
            ownProperties: true,
          });
          const props =
            (propsResp.result as Array<{ name: string; value?: { objectId?: string } }>) ?? [];
          const actionTypes = new Set([
            'click',
            'mousedown',
            'pointerdown',
            'mouseup',
            'keydown',
            'keyup',
            'touchstart',
          ]);
          const dead: DeadButtonCandidateInput[] = [];
          for (const prop of props) {
            if (!/^\d+$/.test(prop.name) || !prop.value?.objectId) {
              continue;
            }
            const listenersResp = await cdp.send('DOMDebugger.getEventListeners', {
              objectId: prop.value.objectId,
            });
            const listeners =
              (listenersResp.listeners as Array<{ type?: string }> | undefined) ?? [];
            const hasAction = listeners.some((l) => l.type && actionTypes.has(l.type));
            if (hasAction) {
              continue;
            }
            const infoResp = await cdp.send('Runtime.callFunctionOn', {
              objectId: prop.value.objectId,
              functionDeclaration: `function(){
                var r=this.getBoundingClientRect();
                var sel=this.id?('#'+this.id):this.tagName.toLowerCase();
                if(!this.id&&this.className&&typeof this.className==='string'){
                  var c=this.className.trim().split(/\\s+/)[0];
                  if(c)sel+='.'+c;
                }
                return {
                  selector: sel,
                  snippet: (this.outerHTML||'').slice(0,200),
                  text: (this.textContent||'').replace(/\\s+/g,' ').trim().slice(0,80),
                  tagName: this.tagName.toLowerCase(),
                  box: { x: Math.round(r.left), y: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) }
                };
              }`,
              returnByValue: true,
            });
            const info = (infoResp.result as { value?: DeadButtonCandidateInput } | undefined)
              ?.value;
            if (info) {
              dead.push(info);
            }
          }
          return dead;
        },
        getRuntimeDiagnostics: () => ({
          consoleErrors: [...diagnostics.consoleErrors],
          pageErrors: [...diagnostics.pageErrors],
          failedRequests: [...diagnostics.failedRequests],
        }),
        getResponseHeaders: () => ({ ...mainResponseHeaders }),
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
      const diagnostics: BrowserRuntimeDiagnostics = {
        consoleErrors: [],
        pageErrors: [],
        failedRequests: [],
      };
      let mainResponseHeaders: Record<string, string | string[] | undefined> = {};
      const maybeEmitter = page as unknown as {
        on?: (event: string, listener: (arg: unknown) => void) => void;
      };
      if (typeof maybeEmitter.on === 'function') {
        maybeEmitter.on('console', (msg) => {
          const rec = msg as { type?: () => string; text?: () => string };
          if (typeof rec.type === 'function' && rec.type() === 'error') {
            diagnostics.consoleErrors.push(
              typeof rec.text === 'function' ? rec.text() : String(msg),
            );
          }
        });
        maybeEmitter.on('pageerror', (err) => {
          diagnostics.pageErrors.push(err instanceof Error ? err.message : String(err));
        });
        maybeEmitter.on('response', (resp) => {
          const r = resp as {
            status?: () => number;
            url?: () => string;
            request?: () => { method?: () => string };
          };
          const status = typeof r.status === 'function' ? r.status() : 0;
          if (status >= 400) {
            diagnostics.failedRequests.push({
              url: typeof r.url === 'function' ? r.url() : '',
              status,
              ...(typeof r.request === 'function' && typeof r.request()?.method === 'function'
                ? { method: r.request().method!() }
                : {}),
            });
          }
        });
      }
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
        emulateNetworkProfile: async (profile) => {
          if (profile !== 'slow-3g' || typeof page.createCDPSession !== 'function') {
            return;
          }
          const cdp = await page.createCDPSession();
          await (
            cdp as unknown as {
              send: (method: string, params?: Record<string, unknown>) => Promise<unknown>;
            }
          ).send('Network.emulateNetworkConditions', {
            offline: false,
            latency: 400,
            downloadThroughput: Math.round((400 * 1024) / 8),
            uploadThroughput: Math.round((400 * 1024) / 8),
          });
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
        getRuntimeDiagnostics: () => ({
          consoleErrors: [...diagnostics.consoleErrors],
          pageErrors: [...diagnostics.pageErrors],
          failedRequests: [...diagnostics.failedRequests],
        }),
        getResponseHeaders: () => ({ ...mainResponseHeaders }),
        screenshot: async () => new Uint8Array(await page.screenshot({ fullPage: false })),
        close: async () => {
          await browser.close();
        },
      };
    },
  };
}

/**
 * Resolve o adapter de navegador real (Playwright ou Puppeteer) sob demanda.
 */
export async function resolveBrowserAdapter(
  engine: BrowserEngineName = 'playwright',
): Promise<RealBrowserAdapter> {
  return engine === 'puppeteer' ? createPuppeteerAdapter() : createPlaywrightAdapter();
}

/**
 * Normaliza caminho local ou URL HTTP/HTTPS para navegação no browser headless.
 */
export function resolveTargetUrl(targetUrlOrFile: string): string {
  if (/^https?:\/\//i.test(targetUrlOrFile) || /^file:\/\//i.test(targetUrlOrFile)) {
    return targetUrlOrFile;
  }
  return pathToFileURL(resolve(targetUrlOrFile)).href;
}

/**
 * Serializa opções de auditoria suportadas pelo bundle injetado na página.
 */
export function serializeBrowserAuditOptions(auditOptions?: AuditRunOptions): string {
  return JSON.stringify({
    ...(auditOptions?.excludedSelectors
      ? { excludedSelectors: auditOptions.excludedSelectors }
      : {}),
    ...(auditOptions?.ignoredRuleIds ? { ignoredRuleIds: auditOptions.ignoredRuleIds } : {}),
    ...(auditOptions?.includePlainLanguage !== undefined
      ? { includePlainLanguage: auditOptions.includePlainLanguage }
      : {}),
    ...(auditOptions?.includeAAA !== undefined ? { includeAAA: auditOptions.includeAAA } : {}),
    ...(auditOptions?.profile ? { profile: auditOptions.profile } : {}),
  });
}
