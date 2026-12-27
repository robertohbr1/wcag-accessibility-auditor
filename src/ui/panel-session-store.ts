import {
  addLocalSuppression,
  loadLocalSuppressions,
  removeLocalSuppression,
  saveLocalSuppressions,
} from '../analyzers/local-suppressions';
import {
  loadPersistedManualChecklist,
  savePersistedManualChecklist,
} from '../analyzers/manual-checklist';
import {
  buildSessionBaselineSnapshot,
  diffReportAgainstSessionBaseline,
  loadSessionBaseline,
  saveSessionBaseline,
} from '../analyzers/session-baseline';
import {
  loadRouteAuditHistory,
  recordRouteAuditHistory,
  type RouteAuditHistoryEntry,
} from '../analyzers/route-audit-history';
import {
  AuditReport,
  LocalSuppressionEntry,
  ManualCheckItem,
  ManualCheckStatus,
  SessionBaselineDiff,
  SessionBaselineSnapshot,
} from '../types/audit';
import { SuppressIssueFormInput } from './panel-issue-card';

/**
 * Gerencia persistência por URL do checklist manual, supressões locais de falsos positivos
 * e snapshot de baseline da sessão ("Novo vs. Conhecido").
 */
export class PanelSessionStore {
  private readonly storage?: Storage;
  private pageUrl: string;
  private manualChecklist: ManualCheckItem[];
  private localSuppressions: LocalSuppressionEntry[];
  private sessionBaseline: SessionBaselineSnapshot | null = null;
  private initializedBaselineUrl: string | null = null;
  private routeHistory: RouteAuditHistoryEntry[] = [];

  constructor(pageUrl: string, storage?: Storage) {
    this.pageUrl = pageUrl;
    this.storage = storage;
    this.manualChecklist = loadPersistedManualChecklist(pageUrl, storage);
    this.localSuppressions = loadLocalSuppressions(pageUrl, storage);
    this.routeHistory = loadRouteAuditHistory(pageUrl, storage);
  }

  public getRouteHistory(): RouteAuditHistoryEntry[] {
    return [...this.routeHistory];
  }

  public recordRouteHistory(report: AuditReport): RouteAuditHistoryEntry[] {
    this.routeHistory = recordRouteAuditHistory(report, this.storage);
    return [...this.routeHistory];
  }

  public getManualChecklist(): ManualCheckItem[] {
    return this.manualChecklist;
  }

  public getLocalSuppressions(): LocalSuppressionEntry[] {
    return this.localSuppressions;
  }

  public updateManualItem(itemId: string, nextStatus: ManualCheckStatus, nextNotes: string): void {
    this.manualChecklist = this.manualChecklist.map((item) =>
      item.id === itemId ? { ...item, status: nextStatus, notes: nextNotes } : item,
    );
    savePersistedManualChecklist(this.pageUrl, this.manualChecklist, this.storage);
  }

  public addSuppression(input: SuppressIssueFormInput): LocalSuppressionEntry[] {
    this.localSuppressions = addLocalSuppression(this.localSuppressions, {
      ...input,
      pageUrl: this.pageUrl,
    });
    saveLocalSuppressions(this.pageUrl, this.localSuppressions, this.storage);
    return this.localSuppressions;
  }

  public removeSuppression(id: string): LocalSuppressionEntry[] {
    this.localSuppressions = removeLocalSuppression(this.localSuppressions, id);
    saveLocalSuppressions(this.pageUrl, this.localSuppressions, this.storage);
    return this.localSuppressions;
  }

  public clearSuppressions(): LocalSuppressionEntry[] {
    this.localSuppressions = [];
    saveLocalSuppressions(this.pageUrl, this.localSuppressions, this.storage);
    return this.localSuppressions;
  }

  public mergeSuppressions(incoming: LocalSuppressionEntry[]): LocalSuppressionEntry[] {
    let next = [...this.localSuppressions];
    for (const item of incoming) {
      const exists = next.some(
        (cur) => cur.ruleId === item.ruleId && (cur.selector || '') === (item.selector || ''),
      );
      if (!exists) {
        next = [...next, { ...item, pageUrl: item.pageUrl || this.pageUrl }];
      }
    }
    this.localSuppressions = next;
    saveLocalSuppressions(this.pageUrl, this.localSuppressions, this.storage);
    return this.localSuppressions;
  }

  public evaluateSessionBaseline(report: AuditReport): SessionBaselineDiff {
    const targetUrl = report.url || this.pageUrl;
    if (!this.pageUrl && targetUrl) {
      this.pageUrl = targetUrl;
    }
    if (this.initializedBaselineUrl !== targetUrl) {
      this.initializedBaselineUrl = targetUrl;
      const persisted = loadSessionBaseline(targetUrl, this.storage);
      if (!persisted) {
        saveSessionBaseline(buildSessionBaselineSnapshot(report), this.storage);
        this.sessionBaseline = null;
      } else {
        this.sessionBaseline = persisted;
      }
    }
    return diffReportAgainstSessionBaseline(report, this.sessionBaseline);
  }

  public pinSessionBaseline(report: AuditReport): SessionBaselineDiff {
    const snapshot = buildSessionBaselineSnapshot(report);
    saveSessionBaseline(snapshot, this.storage);
    this.sessionBaseline = snapshot;
    this.initializedBaselineUrl = report.url || this.pageUrl;
    return diffReportAgainstSessionBaseline(report, this.sessionBaseline);
  }
}
