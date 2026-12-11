import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  RealBrowserAdapter,
  RealBrowserPageHandle,
  runRealBrowserAudit,
} from '../scripts/browser-audit-runner';
import {
  captureDomVisualStateSnapshot,
  compareDomVisualSnapshots,
} from '../src/analyzers/visual-regression';
import {
  comparePngBuffers,
  decodePngToRgba,
  encodeRgbaToPng,
  evaluateVisualRegression,
} from '../src/analyzers/visual-regression-png';
import { AuditReport } from '../src/types/audit';

function createSolidRgba(
  width: number,
  height: number,
  r: number,
  g: number,
  b: number,
): Uint8Array {
  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
    data[i + 3] = 255;
  }
  return data;
}

describe('visual-regression & real-browser runner', () => {
  it('encodes/decodes PNG buffers cleanly, computes pixel diffs, and generates diff PNG', () => {
    const baseData = createSolidRgba(10, 10, 255, 255, 255);
    const currData = createSolidRgba(10, 10, 255, 255, 255);
    // Alter 10 pixels (10% of 100 pixels)
    for (let i = 0; i < 10 * 4; i += 4) {
      currData[i] = 0;
      currData[i + 1] = 0;
      currData[i + 2] = 0;
    }

    const basePng = encodeRgbaToPng({ width: 10, height: 10, data: baseData });
    const currPng = encodeRgbaToPng({ width: 10, height: 10, data: currData });

    const decoded = decodePngToRgba(basePng);
    expect(decoded.width).toBe(10);
    expect(decoded.height).toBe(10);
    expect(decoded.data[0]).toBe(255);

    const diff = comparePngBuffers(basePng, currPng, { generateDiffImage: true });
    expect(diff.diffPixelCount).toBe(10);
    expect(diff.diffRatio).toBe(0.1);
    expect(diff.diffPng).toBeDefined();

    const evalRes = evaluateVisualRegression(
      [
        { state: 'default', baselinePng: basePng, currentPng: basePng },
        { state: 'focus-ring', baselinePng: basePng, currentPng: currPng },
      ],
      0.01,
    );
    expect(evalRes.report.passed).toBe(false);
    expect(evalRes.report.failedStatesCount).toBe(1);
    expect(evalRes.diffPngByState.has('focus-ring')).toBe(true);
  });

  it('captures and compares DOM visual/focus snapshots to catch overflow and focus regressions', () => {
    document.body.innerHTML = `<main><button id="b1" type="button">OK</button></main>`;
    Object.defineProperty(document.documentElement, 'scrollWidth', {
      configurable: true,
      value: 1024,
    });
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1024 });
    const baseSnap = captureDomVisualStateSnapshot(document, window);

    document.body.innerHTML = `<main><button id="b1" type="button" class="focus:outline-none">OK</button></main>`;
    Object.defineProperty(document.documentElement, 'scrollWidth', {
      configurable: true,
      value: 1300,
    });
    const currSnap = captureDomVisualStateSnapshot(document, window);

    const diff = compareDomVisualSnapshots(baseSnap, currSnap);
    expect(diff.passed).toBe(false);
    expect(diff.overflowDeltaPx).toBe(276);
    expect(diff.focusSuppressedDelta).toBe(1);
    expect(diff.regressions.length).toBeGreaterThanOrEqual(2);
  });

  it('runs real-browser audit workflow with injected adapter, axe cross-check, and 5-state screenshot capture', async () => {
    const tempDir = await mkdtemp(join(tmpdir(), 'wcag-browser-test-'));
    try {
      const dummyBundlePath = join(tempDir, 'bundle.js');
      const statesDir = join(tempDir, 'states');
      await writeFile(dummyBundlePath, 'window.WcagAuditor = {};', 'utf8');

      const samplePng = encodeRgbaToPng({
        width: 4,
        height: 4,
        data: createSolidRgba(4, 4, 240, 240, 240),
      });

      const dummyReport: AuditReport = {
        url: 'https://app.local/login',
        pageTitle: 'Login Real Browser',
        documentLang: 'pt-BR',
        auditedAtIso: '2026-12-11T10:00:00.000Z',
        summary: {
          totalIssues: 0,
          errorCount: 0,
          warningCount: 0,
          keyboardIssuesCount: 0,
          contrastIssuesCount: 0,
          screenReaderIssuesCount: 0,
          totalFocusableElements: 2,
          totalContrastChecks: 2,
          passedContrastChecks: 2,
          totalScreenReaderItems: 2,
          meetsMinimumWcagAPlusContrast: true,
        },
        issues: [],
        keyboardStops: [],
        contrastMeasurements: [],
        screenReaderItems: [],
      };

      const pressedKeys: string[] = [];
      const viewportResizes: Array<{ w: number; h: number }> = [];
      let closed = false;

      const fakePage: RealBrowserPageHandle = {
        goto: async () => undefined,
        setViewportSize: async (w, h) => {
          viewportResizes.push({ w, h });
        },
        addScriptTag: async () => undefined,
        addStyleTag: async () => undefined,
        evaluate: async <T>(expr: string | ((...args: never[]) => T | Promise<T>)) => {
          const text = String(expr);
          if (text.includes('axe.run')) {
            return {
              violations: [
                {
                  id: 'image-alt',
                  help: 'Images must have alternate text',
                  tags: ['wcag111'],
                  nodes: [{ target: ['#hero'] }],
                },
              ],
            } as unknown as T;
          }
          return dummyReport as unknown as T;
        },
        pressKey: async (key) => {
          pressedKeys.push(key);
        },
        screenshot: async () => samplePng,
        close: async () => {
          closed = true;
        },
      };

      const fakeAdapter: RealBrowserAdapter = {
        engine: 'playwright',
        openPage: async () => fakePage,
      };

      const result = await runRealBrowserAudit('https://app.local/login', {
        adapter: fakeAdapter,
        bundlePath: dummyBundlePath,
        runAxe: true,
        axeScriptContent: 'window.axe = {};',
        captureStatesDir: statesDir,
        gateOptions: { maxErrors: 0 },
      });

      expect(closed).toBe(true);
      expect(result.gate.passed).toBe(true);
      expect(result.axeCrossCheck?.onlyAxe).toHaveLength(1);
      expect(pressedKeys).toContain('Tab');
      expect(viewportResizes.some((vp) => vp.w === 320)).toBe(true);
      expect(Object.keys(result.capturedStatePaths)).toHaveLength(5);
      const savedPng = await readFile(result.capturedStatePaths['default']!);
      expect(savedPng.byteLength).toBeGreaterThan(20);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });
});
