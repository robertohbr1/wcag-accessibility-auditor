import { collectAuditableElements } from '../dom/dom-traverser';
import { isElementVisible } from '../dom/element-inspector';
import {
  DomVisualRegressionDiff,
  DomVisualStateSnapshot,
  VisualRegressionStateName,
} from '../types/audit';
import { analyzeKeyboardNavigation } from './keyboard-analyzer';
import { findObscuringFixedElement } from './motion-reflow-rules';

export const VISUAL_REGRESSION_STATES: ReadonlyArray<VisualRegressionStateName> = [
  'default',
  'focus-ring',
  'zoom-200',
  'reflow-400-320px',
  'text-spacing-1412',
];

export interface RgbaImageBuffer {
  width: number;
  height: number;
  data: Uint8Array;
}

export interface PixelCompareOptions {
  colorThreshold?: number;
  generateDiffImage?: boolean;
}

export interface PixelCompareResult {
  width: number;
  height: number;
  totalPixels: number;
  diffPixelCount: number;
  diffRatio: number;
  dimensionMismatch: boolean;
  diffImage?: RgbaImageBuffer;
}

/**
 * Compara dois buffers RGBA pixel a pixel, opcionalmente gerando imagem de diff destacada em vermelho.
 */
export function comparePixelBuffers(
  baseline: RgbaImageBuffer,
  current: RgbaImageBuffer,
  options: PixelCompareOptions = {},
): PixelCompareResult {
  const threshold = options.colorThreshold ?? 12;
  if (baseline.width !== current.width || baseline.height !== current.height) {
    const maxW = Math.max(baseline.width, current.width);
    const maxH = Math.max(baseline.height, current.height);
    return {
      width: current.width,
      height: current.height,
      totalPixels: maxW * maxH,
      diffPixelCount: maxW * maxH,
      diffRatio: 1,
      dimensionMismatch: true,
    };
  }

  const totalPixels = baseline.width * baseline.height;
  const diffData = options.generateDiffImage ? new Uint8Array(totalPixels * 4) : undefined;
  let diffPixelCount = 0;

  for (let i = 0; i < totalPixels * 4; i += 4) {
    const dr = Math.abs(baseline.data[i] - current.data[i]);
    const dg = Math.abs(baseline.data[i + 1] - current.data[i + 1]);
    const db = Math.abs(baseline.data[i + 2] - current.data[i + 2]);
    const da = Math.abs(baseline.data[i + 3] - current.data[i + 3]);
    const changed = dr > threshold || dg > threshold || db > threshold || da > threshold;

    if (changed) {
      diffPixelCount += 1;
      if (diffData) {
        diffData[i] = 220;
        diffData[i + 1] = 38;
        diffData[i + 2] = 38;
        diffData[i + 3] = 255;
      }
    } else if (diffData) {
      diffData[i] = Math.round(current.data[i] * 0.35 + 255 * 0.65);
      diffData[i + 1] = Math.round(current.data[i + 1] * 0.35 + 255 * 0.65);
      diffData[i + 2] = Math.round(current.data[i + 2] * 0.35 + 255 * 0.65);
      diffData[i + 3] = 255;
    }
  }

  return {
    width: baseline.width,
    height: baseline.height,
    totalPixels,
    diffPixelCount,
    diffRatio: totalPixels > 0 ? Math.round((diffPixelCount / totalPixels) * 10000) / 10000 : 0,
    dimensionMismatch: false,
    ...(diffData
      ? { diffImage: { width: baseline.width, height: baseline.height, data: diffData } }
      : {}),
  };
}

/**
 * Captura um snapshot estrutural do DOM para detectar regressões de foco, recorte e refluxo
 * mesmo sem renderização rasterizada.
 */
export function captureDomVisualStateSnapshot(doc: Document, win: Window): DomVisualStateSnapshot {
  const keyboardResult = analyzeKeyboardNavigation(doc, win);
  const allElements = collectAuditableElements(doc);
  const root = doc.documentElement;
  const viewportWidth = win.innerWidth || root?.clientWidth || 0;
  const scrollWidth = root?.scrollWidth || viewportWidth;

  let focusObscuredCount = 0;
  for (const stop of keyboardResult.stops) {
    if (stop.elementRef && findObscuringFixedElement(stop.elementRef, win)) {
      focusObscuredCount += 1;
    }
  }

  let clippedContainersCount = 0;
  for (const el of allElements) {
    if (!isElementVisible(el, win)) {
      continue;
    }
    const style = win.getComputedStyle(el);
    const clips =
      style.overflow === 'hidden' ||
      style.overflow === 'clip' ||
      style.overflowY === 'hidden' ||
      style.overflowY === 'clip';
    const htmlEl = el as HTMLElement;
    if (clips && htmlEl.clientHeight > 2 && htmlEl.scrollHeight > htmlEl.clientHeight + 2) {
      clippedContainersCount += 1;
    }
  }

  const focusSuppressedCount = keyboardResult.issues.filter(
    (i) => i.ruleId === 'focus-outline-suppressed' || i.ruleId === 'focus-indicator-low-contrast',
  ).length;

  return {
    url: win.location?.href || doc.URL || '',
    viewportWidth,
    scrollWidth,
    horizontalOverflowPx: Math.max(0, scrollWidth - viewportWidth),
    focusStopsCount: keyboardResult.stops.length,
    focusObscuredCount,
    focusSuppressedCount,
    clippedContainersCount,
  };
}

/**
 * Compara dois snapshots estruturais de estado visual/foco e aponta regressões.
 */
export function compareDomVisualSnapshots(
  baseline: DomVisualStateSnapshot,
  current: DomVisualStateSnapshot,
): DomVisualRegressionDiff {
  const overflowDeltaPx = current.horizontalOverflowPx - baseline.horizontalOverflowPx;
  const focusObscuredDelta = current.focusObscuredCount - baseline.focusObscuredCount;
  const focusSuppressedDelta = current.focusSuppressedCount - baseline.focusSuppressedCount;
  const clippedContainersDelta = current.clippedContainersCount - baseline.clippedContainersCount;

  const regressions: string[] = [];
  if (overflowDeltaPx > 4) {
    regressions.push(`Estouro horizontal aumentou em +${overflowDeltaPx}px.`);
  }
  if (focusObscuredDelta > 0) {
    regressions.push(`Controles com foco obscurecido aumentaram em +${focusObscuredDelta}.`);
  }
  if (focusSuppressedDelta > 0) {
    regressions.push(
      `Indicadores de foco suprimidos/fracos aumentaram em +${focusSuppressedDelta}.`,
    );
  }
  if (clippedContainersDelta > 0) {
    regressions.push(`Containers com texto recortado aumentaram em +${clippedContainersDelta}.`);
  }

  return {
    passed: regressions.length === 0,
    overflowDeltaPx,
    focusObscuredDelta,
    focusSuppressedDelta,
    clippedContainersDelta,
    regressions,
  };
}
