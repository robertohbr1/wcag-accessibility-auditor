import { AuditReport } from '../types/audit';
import { evaluatePageReadiness, PageReadinessStatus } from '../ui/panel-readiness';

export interface RouteAuditHistoryEntry {
  auditedAtIso: string;
  wcagScore: number;
  uxScore: number;
  errorCount: number;
  warningCount: number;
  readinessStatus: PageReadinessStatus;
}

export interface RouteAuditHistoryDelta {
  previousEntry: RouteAuditHistoryEntry;
  wcagDelta: number;
  uxDelta: number;
  errorDelta: number;
  summaryLabel: string;
}

const HISTORY_KEY_PREFIX = 'wcag-a11y-route-history::';
const MAX_HISTORY_ENTRIES = 10;

function resolveStorage(storage?: Storage): Storage | undefined {
  if (storage) {
    return storage;
  }
  try {
    return typeof globalThis !== 'undefined' && 'localStorage' in globalThis
      ? globalThis.localStorage
      : undefined;
  } catch {
    return undefined;
  }
}

export function buildRouteHistoryStorageKey(url: string): string {
  const trimmed = (url || '').trim();
  if (!trimmed) {
    return `${HISTORY_KEY_PREFIX}default`;
  }
  try {
    const parsed = new URL(trimmed);
    const origin = parsed.origin && parsed.origin !== 'null' ? parsed.origin : parsed.protocol;
    return `${HISTORY_KEY_PREFIX}${origin}${parsed.pathname}`;
  } catch {
    const base = trimmed.split('#')[0]?.split('?')[0] || 'default';
    return `${HISTORY_KEY_PREFIX}${base}`;
  }
}

/**
 * Carrega o histórico leve (últimas 10 execuções) de auditorias para a rota informada.
 */
export function loadRouteAuditHistory(url: string, storage?: Storage): RouteAuditHistoryEntry[] {
  const target = resolveStorage(storage);
  if (!target) {
    return [];
  }
  try {
    const raw = target.getItem(buildRouteHistoryStorageKey(url));
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .filter((item): item is RouteAuditHistoryEntry => {
        if (!item || typeof item !== 'object') return false;
        const r = item as Record<string, unknown>;
        return (
          typeof r.auditedAtIso === 'string' &&
          typeof r.wcagScore === 'number' &&
          typeof r.errorCount === 'number'
        );
      })
      .slice(-MAX_HISTORY_ENTRIES);
  } catch {
    return [];
  }
}

/**
 * Registra a execução atual no histórico local da rota (mantendo no máximo 10 entradas).
 */
export function recordRouteAuditHistory(
  report: AuditReport,
  storage?: Storage,
): RouteAuditHistoryEntry[] {
  const url = report.url || 'default';
  const existing = loadRouteAuditHistory(url, storage);
  const entry: RouteAuditHistoryEntry = {
    auditedAtIso: report.auditedAtIso || new Date().toISOString(),
    wcagScore: report.summary.accessibilityScore?.score ?? 100,
    uxScore: report.summary.usabilityScore?.score ?? 100,
    errorCount: report.summary.errorCount,
    warningCount: report.summary.warningCount,
    readinessStatus: evaluatePageReadiness(report).status,
  };

  const last = existing[existing.length - 1];
  if (last) {
    const sameCounts =
      last.wcagScore === entry.wcagScore &&
      last.uxScore === entry.uxScore &&
      last.errorCount === entry.errorCount &&
      last.warningCount === entry.warningCount;
    const elapsedMs = Math.abs(Date.parse(entry.auditedAtIso) - Date.parse(last.auditedAtIso));
    if (sameCounts && (Number.isNaN(elapsedMs) || elapsedMs < 2000)) {
      return existing;
    }
  }

  const next = [...existing, entry].slice(-MAX_HISTORY_ENTRIES);
  const target = resolveStorage(storage);
  if (target) {
    try {
      target.setItem(buildRouteHistoryStorageKey(url), JSON.stringify(next));
    } catch {
      // Silencioso se localStorage estiver bloqueado ou cheio
    }
  }
  return next;
}

/**
 * Calcula a diferença entre a execução atual e a imediatamente anterior da mesma rota.
 */
export function computeRouteHistoryDelta(
  entries: ReadonlyArray<RouteAuditHistoryEntry>,
): RouteAuditHistoryDelta | null {
  if (entries.length < 2) {
    return null;
  }
  const previousEntry = entries[entries.length - 2];
  const current = entries[entries.length - 1];
  const wcagDelta = current.wcagScore - previousEntry.wcagScore;
  const uxDelta = current.uxScore - previousEntry.uxScore;
  const errorDelta = current.errorCount - previousEntry.errorCount;

  const arrow = wcagDelta > 0 ? '↑' : wcagDelta < 0 ? '↓' : '→';
  const wcagPart = wcagDelta > 0 ? `+${wcagDelta}` : String(wcagDelta);
  const errPart = errorDelta > 0 ? `+${errorDelta}` : String(errorDelta);
  const summaryLabel = `${arrow} ${wcagPart} pts · ${errPart} erro(s)`;

  return { previousEntry, wcagDelta, uxDelta, errorDelta, summaryLabel };
}

/**
 * Gera um mini sparkline SVG acessível (0–100) para mostrar a evolução recente da nota WCAG.
 */
export function buildMiniSparklineSvg(entries: ReadonlyArray<RouteAuditHistoryEntry>): string {
  if (entries.length < 2) {
    return '';
  }
  const w = 52;
  const h = 16;
  const pad = 2;
  const stepX = (w - pad * 2) / Math.max(1, entries.length - 1);
  const points = entries
    .map((e, i) => {
      const clamped = Math.max(0, Math.min(100, e.wcagScore));
      const x = (pad + i * stepX).toFixed(1);
      const y = (h - pad - (clamped / 100) * (h - pad * 2)).toFixed(1);
      return `${x},${y}`;
    })
    .join(' ');
  const last = entries[entries.length - 1];
  const first = entries[0];
  const stroke = last.wcagScore >= first.wcagScore ? '#16a34a' : '#dc2626';
  return `<svg class="history-sparkline" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline fill="none" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" points="${points}"/></svg>`;
}
