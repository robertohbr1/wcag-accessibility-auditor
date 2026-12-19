import { BrowserWebVitalsMetrics } from '../src/types/audit';
import { RealBrowserPageHandle } from './browser-adapters';

const CLS_THRESHOLD = 0.1;
const LCP_THRESHOLD_MS = 2500;
const PAGE_WEIGHT_THRESHOLD_BYTES = 2 * 1024 * 1024;

interface RawWebVitalsSample {
  cls: number;
  lcpMs: number | null;
  totalTransferBytes: number;
  resourceCount: number;
}

/**
 * Coleta métricas de estabilidade visual e desempenho percebido (CLS, LCP e peso total transferido)
 * diretamente via Performance API no navegador real, sinalizando alertas que afetam baixa visão,
 * tremor motor ou intranets acessadas via VPN/3G.
 */
export async function collectBrowserWebVitals(
  page: RealBrowserPageHandle,
  networkProfile: 'default' | 'slow-3g' = 'default',
): Promise<BrowserWebVitalsMetrics> {
  const sample = await page.evaluate<RawWebVitalsSample>(`(() => {
    let cls = 0;
    try {
      const shiftEntries = performance.getEntriesByType('layout-shift') || [];
      for (const entry of shiftEntries) {
        if (!entry.hadRecentInput && typeof entry.value === 'number') {
          cls += entry.value;
        }
      }
    } catch {}
    let lcpMs = null;
    try {
      const lcpEntries = performance.getEntriesByType('largest-contentful-paint') || [];
      if (lcpEntries.length > 0) {
        const last = lcpEntries[lcpEntries.length - 1];
        lcpMs = Math.round(last.startTime || last.renderTime || 0);
      }
    } catch {}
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
    return {
      cls: Math.round(cls * 1000) / 1000,
      lcpMs,
      totalTransferBytes: Math.round(totalTransferBytes),
      resourceCount,
    };
  })()`);

  const warnings: string[] = [];
  if (sample.cls > CLS_THRESHOLD) {
    warnings.push(
      `CLS elevado (${sample.cls} > ${CLS_THRESHOLD}): deslocamentos de layout podem causar cliques acidentais em baixa visão/tremor.`,
    );
  }
  if (sample.lcpMs !== null && sample.lcpMs > LCP_THRESHOLD_MS) {
    warnings.push(
      `LCP lento (${sample.lcpMs}ms > ${LCP_THRESHOLD_MS}ms): carregamento percebido prejudicado em redes lentas/VPN.`,
    );
  }
  if (sample.totalTransferBytes > PAGE_WEIGHT_THRESHOLD_BYTES) {
    const mb = (sample.totalTransferBytes / (1024 * 1024)).toFixed(2);
    warnings.push(
      `Peso elevado da página (${mb} MB > 2.00 MB): alto impacto em acessos móveis ou VPN corporativa.`,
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
