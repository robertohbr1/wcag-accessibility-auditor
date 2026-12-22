import { isElementNode } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  isInsideAuditorHost,
} from '../dom/element-inspector';
import { enrichIssueWithRemediation } from '../analyzers/remediation-guide';
import {
  AuditIssue,
  LiveRegionInspectorSummary,
  LiveRegionLogEntry,
  LiveRegionPoliteness,
} from '../types/audit';
import { getOrCreateHudStack } from './hud-stack';

const LIVE_SELECTOR = '[aria-live], [role="alert"], [role="status"], [role="log"]';
const ASSERTIVE_WINDOW_MS = 3000;
const ASSERTIVE_BURST_THRESHOLD = 3;

function resolvePoliteness(el: Element): LiveRegionPoliteness {
  const ariaLive = (el.getAttribute('aria-live') || '').trim().toLowerCase();
  if (ariaLive === 'assertive' || ariaLive === 'polite' || ariaLive === 'off') {
    return ariaLive;
  }
  const role = (el.getAttribute('role') || '').trim().toLowerCase();
  if (role === 'alert') {
    return 'assertive';
  }
  if (role === 'status' || role === 'log') {
    return 'polite';
  }
  return 'off';
}

function findClosestLiveRegion(node: Node | null): Element | null {
  let cursor: Node | null = node;
  while (cursor !== null) {
    if (isElementNode(cursor) && cursor.matches(LIVE_SELECTOR)) {
      return cursor;
    }
    cursor = cursor.parentNode;
  }
  return null;
}

/**
 * Inspetor em tempo real de regiões vivas (`aria-live`, `role="status"`, `role="alert"`):
 * registra os anúncios disparados na página e detecta anti-patterns comuns de WCAG 4.1.3.
 */
export class LiveRegionInspectorController {
  private readonly doc: Document;
  private readonly shadowRoot: ShadowRoot;
  private readonly onUpdate?: (summary: LiveRegionInspectorSummary) => void;
  private observer: MutationObserver | null = null;
  private hudEl: HTMLElement | null = null;
  private enabled = false;
  private entries: LiveRegionLogEntry[] = [];
  private issues: AuditIssue[] = [];
  private assertiveTimestamps: number[] = [];
  private counter = 0;

  constructor(
    doc: Document,
    shadowRoot: ShadowRoot,
    onUpdate?: (summary: LiveRegionInspectorSummary) => void,
  ) {
    this.doc = doc;
    this.shadowRoot = shadowRoot;
    this.onUpdate = onUpdate;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public getLog(): LiveRegionLogEntry[] {
    return [...this.entries];
  }

  public getSummary(): LiveRegionInspectorSummary {
    return {
      totalAnnouncements: this.entries.length,
      antiPatternCount: this.issues.length,
      assertiveCount: this.entries.filter((e) => e.politeness === 'assertive').length,
      entries: [...this.entries],
      issues: [...this.issues],
    };
  }

  public clear(): void {
    this.entries = [];
    this.issues = [];
    this.assertiveTimestamps = [];
    this.renderHud();
    this.onUpdate?.(this.getSummary());
  }

  private recordAnnouncement(region: Element, text: string, injectedWithContent: boolean): void {
    const politeness = resolvePoliteness(region);
    if (politeness === 'off') {
      return;
    }
    const cleanText = text.replace(/\s+/g, ' ').trim();
    if (!cleanText) {
      return;
    }

    const nowMs = Date.now();
    const selector = buildUniqueSelector(region);
    let antiPatternRuleId: string | undefined;
    let note: string | undefined;

    if (injectedWithContent) {
      antiPatternRuleId = 'live-region-injected-with-content';
      note = 'Região viva inserida já preenchida (pode não ser anunciada em NVDA/JAWS).';
      this.counter += 1;
      this.issues.push(
        enrichIssueWithRemediation({
          id: `live-ap-${this.counter}`,
          ruleId: 'live-region-injected-with-content',
          wcagCriterion: '4.1.3 Mensagens de Status',
          wcagLevel: 'AA',
          category: 'screen-reader',
          severity: 'warning',
          title: 'Região aria-live inserida no DOM já contendo texto',
          description: `O container "${selector}" foi inserido com conteúdo ("${cleanText.slice(0, 60)}"), o que faz leitores de tela ignorarem o primeiro anúncio.`,
          recommendation:
            'Mantenha o container aria-live/role="status" montado vazio no DOM e injete apenas o texto após a montagem.',
          selector,
          snippet: buildElementSnippet(region),
          elementRef: region,
        }),
      );
    }

    if (politeness === 'assertive') {
      this.assertiveTimestamps = this.assertiveTimestamps.filter(
        (ts) => nowMs - ts <= ASSERTIVE_WINDOW_MS,
      );
      this.assertiveTimestamps.push(nowMs);
      if (this.assertiveTimestamps.length >= ASSERTIVE_BURST_THRESHOLD) {
        antiPatternRuleId = 'live-region-assertive-overuse';
        note = `${this.assertiveTimestamps.length} anúncios assertive em < 3s interrompem a fala do usuário.`;
        this.counter += 1;
        this.issues.push(
          enrichIssueWithRemediation({
            id: `live-ap-${this.counter}`,
            ruleId: 'live-region-assertive-overuse',
            wcagCriterion: '4.1.3 Mensagens de Status',
            wcagLevel: 'AA',
            category: 'screen-reader',
            severity: 'warning',
            title: 'Excesso de anúncios assertive/role="alert" em sequência rápida',
            description: `Foram disparados ${this.assertiveTimestamps.length} anúncios assertivos em menos de 3 segundos, interrompendo a leitura contínua do leitor de tela.`,
            recommendation:
              'Use aria-live="polite" ou role="status" para notificações informativas e reserve role="alert" apenas para erros críticos.',
            selector,
            snippet: buildElementSnippet(region),
            elementRef: region,
          }),
        );
      }
    }

    this.counter += 1;
    this.entries.push({
      id: `live-log-${this.counter}`,
      timestampIso: new Date(nowMs).toISOString(),
      politeness,
      selector,
      text: cleanText.slice(0, 140),
      status: antiPatternRuleId ? 'anti-pattern' : 'announced',
      ...(antiPatternRuleId ? { antiPatternRuleId } : {}),
      ...(note ? { note } : {}),
    });

    if (this.entries.length > 40) {
      this.entries = this.entries.slice(-40);
    }

    this.renderHud();
    this.onUpdate?.(this.getSummary());
  }

  private renderHud(): void {
    if (!this.hudEl) {
      return;
    }
    this.hudEl.innerHTML = '';

    const hdr = this.doc.createElement('div');
    hdr.className = 'live-hud-header';
    const title = this.doc.createElement('strong');
    title.textContent = `Monitor aria-live (${this.entries.length} anúncio(s), ${this.issues.length} alerta(s))`;
    const clearBtn = this.doc.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'copy-btn';
    clearBtn.textContent = 'Limpar';
    clearBtn.addEventListener('click', () => this.clear());
    hdr.append(title, clearBtn);
    this.hudEl.appendChild(hdr);

    if (this.entries.length === 0) {
      const empty = this.doc.createElement('div');
      empty.className = 'live-hud-empty';
      empty.textContent =
        'Aguardando atualizações em [aria-live], [role="status"] ou [role="alert"]...';
      this.hudEl.appendChild(empty);
      return;
    }

    const list = this.doc.createElement('ul');
    list.className = 'live-hud-list';
    for (const entry of this.entries.slice(-5).reverse()) {
      const li = this.doc.createElement('li');
      li.className = entry.status === 'anti-pattern' ? 'live-hud-item warn' : 'live-hud-item';
      li.textContent = `[${entry.politeness}] ${entry.text}${entry.note ? ` — ⚠ ${entry.note}` : ''}`;
      list.appendChild(li);
    }
    this.hudEl.appendChild(list);
  }

  public setEnabled(enabled: boolean): void {
    if (this.enabled === enabled) {
      return;
    }
    this.enabled = enabled;

    if (!enabled) {
      this.observer?.disconnect();
      this.observer = null;
      this.hudEl?.remove();
      this.hudEl = null;
      return;
    }

    const hud = this.doc.createElement('div');
    hud.className = 'live-region-hud';
    hud.setAttribute('aria-hidden', 'true');
    this.hudEl = hud;
    getOrCreateHudStack(this.doc, this.shadowRoot).appendChild(hud);
    this.renderHud();

    if (!this.doc.body || typeof MutationObserver === 'undefined') {
      return;
    }

    this.observer = new MutationObserver((records) => {
      if (!this.enabled) {
        return;
      }
      for (const record of records) {
        if (isInsideAuditorHost(record.target)) {
          continue;
        }
        if (record.type === 'childList') {
          for (const added of Array.from(record.addedNodes)) {
            if (isInsideAuditorHost(added)) {
              continue;
            }
            if (isElementNode(added) && added.matches(LIVE_SELECTOR)) {
              const txt = (added.textContent || '').trim();
              if (txt) {
                this.recordAnnouncement(added, txt, true);
              }
              continue;
            }
            const hostRegion = findClosestLiveRegion(record.target);
            if (hostRegion) {
              const txt = (hostRegion.textContent || '').trim();
              if (txt) {
                this.recordAnnouncement(hostRegion, txt, false);
              }
            }
          }
        } else if (record.type === 'characterData') {
          const hostRegion = findClosestLiveRegion(record.target);
          if (hostRegion) {
            const txt = (hostRegion.textContent || '').trim();
            if (txt) {
              this.recordAnnouncement(hostRegion, txt, false);
            }
          }
        }
      }
    });

    this.observer.observe(this.doc.body, {
      childList: true,
      characterData: true,
      subtree: true,
    });
  }

  public dispose(): void {
    this.setEnabled(false);
    this.entries = [];
    this.issues = [];
    this.assertiveTimestamps = [];
  }
}
