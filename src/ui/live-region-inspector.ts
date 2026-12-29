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

export interface DiscoveredLiveRegionInfo {
  selector: string;
  tagName: string;
  politeness: LiveRegionPoliteness;
  atomic: boolean;
  relevant: string;
  element: Element;
}

export interface LiveRegionSimulationResult {
  selector: string;
  politeness: LiveRegionPoliteness;
  atomic: boolean;
  relevant: string;
  text: string;
  interruptsSpeech: boolean;
  effectiveAnnouncement: string;
  warning?: string;
}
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
  private activeAlertFirstSeen = new Map<
    Element,
    { selector: string; snippet: string; text: string; appearedAt: number }
  >();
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

  /**
   * Monitora remoção de toasts/alertas dinâmicos; se desaparecerem em < 5s sem interação,
   * registra `usability-ephemeral-alert-too-fast` (WCAG 2.2.1).
   */
  public trackAlertAppeared(el: Element, text: string, nowMs: number = Date.now()): void {
    this.activeAlertFirstSeen.set(el, {
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      text: text.slice(0, 100),
      appearedAt: nowMs,
    });
  }

  public trackAlertRemoved(el: Element, nowMs: number = Date.now()): AuditIssue | null {
    const info = this.activeAlertFirstSeen.get(el);
    if (!info) {
      return null;
    }
    this.activeAlertFirstSeen.delete(el);
    const durationMs = nowMs - info.appearedAt;
    if (durationMs >= 0 && durationMs < 5000) {
      this.counter += 1;
      const issue = enrichIssueWithRemediation({
        id: `live-fast-${this.counter}`,
        ruleId: 'usability-ephemeral-alert-too-fast',
        wcagCriterion: '2.2.1 Tempo Ajustável',
        wcagLevel: 'A',
        category: 'usability',
        severity: 'warning',
        title: `Alerta/toast sumiu em ${(durationMs / 1000).toFixed(1)}s (< 5s mínimos)`,
        description: `A mensagem "${info.text}" foi removida rapidamente antes que usuários com leitura lenta, ampliação ou leitor de tela pudessem processá-la.`,
        recommendation:
          'Mantenha avisos por pelo menos 5 segundos e pause o timer ao passar o mouse ou focar.',
        selector: info.selector,
        snippet: info.snippet,
      });
      this.issues.push(issue);
      this.onUpdate?.(this.getSummary());
      return issue;
    }
    return null;
  }

  public clear(): void {
    this.entries = [];
    this.issues = [];
    this.assertiveTimestamps = [];
    this.activeAlertFirstSeen.clear();
    this.renderHud();
    this.onUpdate?.(this.getSummary());
  }

  /**
   * Lista todas as regiões vivas (`aria-live`, `role="status"`, `role="alert"`, `role="log"`) presentes na página.
   */
  public discoverLiveRegions(): DiscoveredLiveRegionInfo[] {
    const regions: DiscoveredLiveRegionInfo[] = [];
    for (const el of Array.from(this.doc.querySelectorAll(LIVE_SELECTOR))) {
      if (isInsideAuditorHost(el)) {
        continue;
      }
      const politeness = resolvePoliteness(el);
      const atomic =
        el.getAttribute('aria-atomic') === 'true' || el.getAttribute('role') === 'alert';
      const relevant = el.getAttribute('aria-relevant') || 'additions text';
      regions.push({
        selector: buildUniqueSelector(el),
        tagName: el.tagName.toLowerCase(),
        politeness,
        atomic,
        relevant,
        element: el,
      });
    }
    return regions;
  }

  /**
   * Simula um anúncio em uma região `aria-live` real (ou virtual `polite`/`assertive`),
   * registrando na fila do inspetor e retornando o comportamento esperado do leitor de tela.
   */
  public simulateAnnouncement(
    target: Element | 'virtual-polite' | 'virtual-assertive' | null,
    text: string,
  ): LiveRegionSimulationResult {
    const cleanText = text.replace(/\s+/g, ' ').trim() || 'Mensagem de teste de acessibilidade';
    const isVirtualAssertive = target === 'virtual-assertive';
    const isVirtual = !target || target === 'virtual-polite' || isVirtualAssertive;

    const politeness: LiveRegionPoliteness = isVirtual
      ? isVirtualAssertive
        ? 'assertive'
        : 'polite'
      : resolvePoliteness(target);
    const atomic = isVirtual
      ? isVirtualAssertive
      : target.getAttribute('aria-atomic') === 'true' || target.getAttribute('role') === 'alert';
    const relevant = isVirtual
      ? 'additions text'
      : target.getAttribute('aria-relevant') || 'additions text';
    const selector = isVirtual ? `[simulado:${politeness}]` : buildUniqueSelector(target);

    const existingText = isVirtual ? '' : (target.textContent || '').replace(/\s+/g, ' ').trim();
    const effectiveAnnouncement =
      atomic && existingText && !existingText.includes(cleanText)
        ? `${existingText} ${cleanText}`
        : cleanText;
    const interruptsSpeech = politeness === 'assertive';
    const warning =
      politeness === 'off'
        ? 'aria-live="off": leitores de tela não anunciarão alterações.'
        : interruptsSpeech
          ? 'Modo assertive interrompe imediatamente a fala atual do leitor de tela.'
          : undefined;

    if (!isVirtual) {
      this.recordAnnouncement(target, effectiveAnnouncement, false);
    } else {
      this.counter += 1;
      this.entries.push({
        id: `live-sim-${this.counter}`,
        timestampIso: new Date().toISOString(),
        politeness,
        selector,
        text: effectiveAnnouncement.slice(0, 140),
        status: interruptsSpeech ? 'anti-pattern' : 'announced',
        ...(warning ? { note: warning } : {}),
      });
      if (this.entries.length > 40) {
        this.entries = this.entries.slice(-40);
      }
      this.renderHud();
      this.onUpdate?.(this.getSummary());
    }

    return {
      selector,
      politeness,
      atomic,
      relevant,
      text: cleanText,
      interruptsSpeech,
      effectiveAnnouncement,
      ...(warning ? { warning } : {}),
    };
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

    this.appendSimulationLabForm(this.hudEl);
  }

  private appendSimulationLabForm(container: HTMLElement): void {
    const lab = this.doc.createElement('div');
    lab.className = 'live-hud-lab';

    const select = this.doc.createElement('select');
    select.className = 'live-hud-select';
    select.setAttribute('aria-label', 'Região aria-live alvo');
    const discovered = this.discoverLiveRegions();
    discovered.forEach((reg, idx) => {
      const opt = this.doc.createElement('option');
      opt.value = `real:${idx}`;
      opt.textContent = `${reg.selector} (${reg.politeness})`;
      select.appendChild(opt);
    });
    const politeOpt = this.doc.createElement('option');
    politeOpt.value = 'virtual-polite';
    politeOpt.textContent = 'Simular polite';
    const assertiveOpt = this.doc.createElement('option');
    assertiveOpt.value = 'virtual-assertive';
    assertiveOpt.textContent = 'Simular assertive';
    select.append(politeOpt, assertiveOpt);

    const input = this.doc.createElement('input');
    input.type = 'text';
    input.className = 'live-hud-input';
    input.placeholder = 'Texto de teste...';
    input.setAttribute('aria-label', 'Texto do anúncio simulado');

    const fireBtn = this.doc.createElement('button');
    fireBtn.type = 'button';
    fireBtn.className = 'copy-btn';
    fireBtn.textContent = 'Testar anúncio';
    fireBtn.addEventListener('click', () => {
      const val = select.value;
      if (val.startsWith('real:')) {
        const idx = parseInt(val.slice(5), 10);
        const reg = discovered[idx];
        this.simulateAnnouncement(reg?.element ?? 'virtual-polite', input.value);
      } else {
        this.simulateAnnouncement(val as 'virtual-polite' | 'virtual-assertive', input.value);
      }
    });

    lab.append(select, input, fireBtn);
    container.appendChild(lab);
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
                this.trackAlertAppeared(added, txt);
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
          for (const removed of Array.from(record.removedNodes)) {
            if (isElementNode(removed)) {
              this.trackAlertRemoved(removed);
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
