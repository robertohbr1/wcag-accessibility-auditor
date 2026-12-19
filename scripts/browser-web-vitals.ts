import { BrowserWebVitalsMetrics, WebVitalsBudgets } from '../src/types/audit';
import { RealBrowserPageHandle } from './browser-adapters';

const DEFAULT_CLS_THRESHOLD = 0.1;
const DEFAULT_LCP_THRESHOLD_MS = 2500;
const DEFAULT_PAGE_WEIGHT_THRESHOLD_BYTES = 2 * 1024 * 1024;

interface RawWebVitalsSample {
  cls: number;
  lcpMs: number | null;
  totalTransferBytes: number;
  resourceCount: number;
}

/**
 * Coleta métricas de estabilidade visual e desempenho percebido (CLS, LCP e peso total transferido)
 * via `PerformanceObserver` com `buffered: true` no navegador real (com fallback para
 * `performance.getEntriesByType` em mocks/ambientes sem observer), sinalizando alertas que afetam
 * baixa visão, tremor motor ou intranets acessadas via VPN/3G.
 */
export async function collectBrowserWebVitals(
  page: RealBrowserPageHandle,
  networkProfile: 'default' | 'slow-3g' = 'default',
  budgets?: WebVitalsBudgets,
): Promise<BrowserWebVitalsMetrics> {
  const maxCls = budgets?.maxCls ?? DEFAULT_CLS_THRESHOLD;
  const maxLcpMs = budgets?.maxLcpMs ?? DEFAULT_LCP_THRESHOLD_MS;
  const maxTransferBytes = budgets?.maxTransferBytes ?? DEFAULT_PAGE_WEIGHT_THRESHOLD_BYTES;

  const sample = await page.evaluate<RawWebVitalsSample>(`(() => new Promise((resolve) => {
    let cls = 0;
    let lcpMs = null;
    let observedShift = false;
    let observedLcp = false;
    const observers = [];

    const readFallback = () => {
      if (!observedShift) {
        try {
          const shiftEntries = performance.getEntriesByType('layout-shift') || [];
          for (const entry of shiftEntries) {
            if (!entry.hadRecentInput && typeof entry.value === 'number') {
              cls += entry.value;
            }
          }
        } catch {}
      }
      if (!observedLcp) {
        try {
          const lcpEntries = performance.getEntriesByType('largest-contentful-paint') || [];
          if (lcpEntries.length > 0) {
            const last = lcpEntries[lcpEntries.length - 1];
            lcpMs = Math.round(last.startTime || last.renderTime || 0);
          }
        } catch {}
      }
    };

    const collectResources = () => {
      let totalTransferBytes = 0;
      let resourceCount = 0;
      try {
        const navEntries = performance.getEntriesByType('navigation') || [];
        for (const nav of navEntries) {
          if (typeof nav.transferSize === 'number') totalTransferBytes += nav.transferSize;
        }
        const resEntries = performance.getEntriesByType('resource') || [];
        resourceCount = resEntries.length;
        for (const res of resEntries) {
          if (typeof res.transferSize === 'number') totalTransferBytes += res.transferSize;
        }
      } catch {}
      return { totalTransferBytes: Math.round(totalTransferBytes), resourceCount };
    };

    const finish = () => {
      for (const obs of observers) {
        try { obs.disconnect(); } catch {}
      }
      readFallback();
      const res = collectResources();
      resolve({
        cls: Math.round(cls * 1000) / 1000,
        lcpMs,
        totalTransferBytes: res.totalTransferBytes,
        resourceCount: res.resourceCount,
      });
    };

    if (typeof PerformanceObserver !== 'function') {
      finish();
      return;
    }

    try {
      const shiftObserver = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (!entry.hadRecentInput && typeof entry.value === 'number') {
            cls += entry.value;
            observedShift = true;
          }
        }
      });
      shiftObserver.observe({ type: 'layout-shift', buffered: true });
      observers.push(shiftObserver);
    } catch {}

    try {
      const lcpObserver = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        if (entries.length > 0) {
          const last = entries[entries.length - 1];
          lcpMs = Math.round(last.startTime || last.renderTime || 0);
          observedLcp = true;
        }
      });
      lcpObserver.observe({ type: 'largest-contentful-paint', buffered: true });
      observers.push(lcpObserver);
    } catch {}

    // Permite que o Chromium entregue entradas buffered antes de desconectar os observers.
    setTimeout(finish, 80);
  }))()`);

  const warnings: string[] = [];
  if (sample.cls > maxCls) {
    warnings.push(
      `CLS elevado (${sample.cls} > ${maxCls}): deslocamentos de layout podem causar cliques acidentais em baixa visão/tremor.`,
    );
  }
  if (sample.lcpMs !== null && sample.lcpMs > maxLcpMs) {
    warnings.push(
      `LCP lento (${sample.lcpMs}ms > ${maxLcpMs}ms): carregamento percebido prejudicado em redes lentas/VPN.`,
    );
  }
  if (sample.totalTransferBytes > maxTransferBytes) {
    const mb = (sample.totalTransferBytes / (1024 * 1024)).toFixed(2);
    const maxMb = (maxTransferBytes / (1024 * 1024)).toFixed(2);
    warnings.push(
      `Peso elevado da página (${mb} MB > ${maxMb} MB): alto impacto em acessos móveis ou VPN corporativa.`,
    );
  }

  return {
    cls: sample.cls,
    lcpMs: sample.lcpMs,
    totalTransferBytes: sample.totalTransferBytes,
    resourceCount: sample.resourceCount,
    networkProfile,
    warnings,
    passed: warnings.length === 0,
  };
}
