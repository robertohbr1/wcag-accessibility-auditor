import {
  AuditComparisonResult,
  AuditReport,
  DynamicFocusAuditResult,
  DynamicStateAuditReport,
  InspectedElementSummary,
  SkippedIframeInfo,
} from '../types/audit';
import type { FormValidationTestReport } from '../analyzers/form-validation-tester';
import type { PrintMediaAuditReport } from '../analyzers/print-media-auditor';
import type { SkipLinkVerificationReport } from '../analyzers/skip-link-verifier';
import type { TolerantFormatTestReport } from '../analyzers/tolerant-format-tester';
import type { SessionTimerDetectorSnapshot } from './session-timer-detector';
import type { ActiveModalAuditReport } from '../analyzers/active-modal-auditor';
import type { FocusStateContrastScanReport } from '../analyzers/focus-state-contrast-scanner';
import type { ReducedMotionAuditReport } from './reduced-motion-verifier';
import type { QuickMatrixReport } from './quick-matrix-runner';
import { buildElementXrayReport } from '../analyzers/element-xray-inspector';
import { buildApgStepChecklist } from '../analyzers/aria-apg-keyboard-auditor';
import type { ExecutiveCheckupReport } from './executive-checkup-runner';
import type { ReturnFocusAuditReport } from '../analyzers/return-focus-auditor';
import type { HoverContentTestReport } from '../analyzers/hover-content-tester';
import {
  buildScreenReaderPreviewFromElement,
  inspectElementInteractiveStates,
} from './element-state-inspector';
import { copyTextWithFeedback, createUiElement } from './panel-filter-bar';
import { applyControlHint } from './panel-hints';

import type { SimulatorDiffResult } from './panel-simulator-diff';
import type { RuntimeHealthSnapshot } from './runtime-health-monitor';
import type { JourneySummary } from './session-journey-accumulator';

export interface InspectorBannerCallbacks {
  onScopeToElement: (element: Element) => void;
  onFilterByElement?: (selector: string) => void;
  onClear: () => void;
  onSpeakElement?: (element: Element) => void;
  onPrepareWindowsNarrator?: (element: Element) => void;
  reportForSrPreview?: AuditReport;
  onAnnounce?: (message: string) => void;
}

function formatDelta(delta: number): string {
  return delta > 0 ? `+${delta}` : String(delta);
}

/**
 * Constrói o banner de comparação Antes × Depois (ou erro de leitura) no topo do painel.
 */
export function buildComparisonBanner(
  doc: Document,
  comparisonResult: AuditComparisonResult | null,
  comparisonError: string | null,
  onClear: () => void,
): HTMLElement {
  const banner = createUiElement(
    doc,
    'div',
    `comparison-banner ${comparisonError ? 'comparison-error' : ''}`,
  );

  const header = createUiElement(doc, 'div', 'comparison-header');
  const title = comparisonError
    ? 'Erro ao comparar relatório JSON'
    : `Comparação com base (${comparisonResult?.baselineAuditedAtIso.slice(0, 19).replace('T', ' ') || ''})`;
  header.appendChild(createUiElement(doc, 'strong', '', title));

  const clearBtn = createUiElement(doc, 'button', 'copy-btn', '×');
  clearBtn.type = 'button';
  clearBtn.setAttribute('aria-label', 'Limpar comparação');
  clearBtn.setAttribute('data-focus-key', 'clear-comparison');
  clearBtn.addEventListener('click', onClear);
  header.appendChild(clearBtn);
  banner.appendChild(header);

  if (comparisonError) {
    banner.appendChild(createUiElement(doc, 'div', 'card-desc', comparisonError));
    return banner;
  }

  if (comparisonResult) {
    const metrics = createUiElement(doc, 'div', 'comparison-metrics');
    metrics.appendChild(
      createUiElement(
        doc,
        'span',
        'pill pill-ok',
        `Resolvidos: ${comparisonResult.resolvedIssues.length}`,
      ),
    );
    metrics.appendChild(
      createUiElement(
        doc,
        'span',
        `pill ${comparisonResult.newIssues.length > 0 ? 'pill-error' : 'pill-ok'}`,
        `Novos: ${comparisonResult.newIssues.length}`,
      ),
    );
    metrics.appendChild(
      createUiElement(
        doc,
        'span',
        'pill pill-count',
        `Pendentes: ${comparisonResult.persistingIssues.length}`,
      ),
    );
    metrics.appendChild(
      createUiElement(
        doc,
        'span',
        'pill pill-count',
        `Δ Erros: ${formatDelta(comparisonResult.errorDelta)} · Δ Avisos: ${formatDelta(comparisonResult.warningDelta)}`,
      ),
    );
    banner.appendChild(metrics);
  }

  return banner;
}

/**
 * Constrói o banner indicando que a auditoria atual está restrita a um container específico.
 */
export function buildScopeBanner(
  doc: Document,
  scopeSelector: string,
  onClearScope: () => void,
): HTMLElement {
  const banner = createUiElement(doc, 'div', 'scope-banner');
  const info = createUiElement(doc, 'div', 'scope-banner-text');
  info.appendChild(createUiElement(doc, 'strong', '', 'Escopo ativo: '));
  info.appendChild(createUiElement(doc, 'code', '', scopeSelector));
  banner.appendChild(info);

  const clearBtn = createUiElement(doc, 'button', 'copy-btn', 'Auditar página toda');
  clearBtn.type = 'button';
  clearBtn.setAttribute('data-focus-key', 'clear-scope');
  applyControlHint(clearBtn, 'banner-clear-scope');
  clearBtn.addEventListener('click', onClearScope);
  banner.appendChild(clearBtn);
  return banner;
}

/**
 * Constrói o card de resumo de acessibilidade para um elemento selecionado pelo modo Inspecionar.
 */
export function buildInspectorBanner(
  doc: Document,
  summary: InspectedElementSummary,
  callbacks: InspectorBannerCallbacks,
): HTMLElement {
  const banner = createUiElement(doc, 'div', 'inspector-banner');
  const header = createUiElement(doc, 'div', 'comparison-header');
  header.appendChild(
    createUiElement(doc, 'strong', '', `Elemento inspecionado: <${summary.tagName}>`),
  );

  const closeBtn = createUiElement(doc, 'button', 'copy-btn', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Fechar inspetor de elemento');
  closeBtn.setAttribute('data-focus-key', 'close-inspector');
  closeBtn.addEventListener('click', callbacks.onClear);
  header.appendChild(closeBtn);
  banner.appendChild(header);

  const details = createUiElement(
    doc,
    'div',
    'card-desc',
    `role=${summary.role} · Nome="${summary.accessibleName || '(vazio)'}" · Foco=${summary.isFocusable ? 'Sim' : 'Não'}${summary.tabIndex !== null ? ` (tabindex=${summary.tabIndex})` : ''}`,
  );
  banner.appendChild(details);

  const ownerDoc = summary.elementRef.ownerDocument || doc;
  const ownerWin = ownerDoc.defaultView;
  if (ownerWin) {
    const xray = buildElementXrayReport(
      summary.elementRef,
      ownerDoc,
      ownerWin,
      callbacks.reportForSrPreview,
    );
    const xrayBox = createUiElement(doc, 'div', 'element-xray-box');
    const pills = createUiElement(doc, 'div', 'comparison-metrics');
    const touchClass =
      xray.touchStatus === 'fail-aa'
        ? 'pill-error'
        : xray.touchStatus === 'pass-aa'
          ? 'pill-warn'
          : 'pill-ok';
    const touchText =
      xray.touchStatus === 'zero'
        ? 'Toque: sem box'
        : `Toque: ${xray.touchWidthPx}×${xray.touchHeightPx}px`;
    pills.appendChild(createUiElement(doc, 'span', `pill ${touchClass}`, touchText));
    if (xray.contrastRatio !== undefined) {
      pills.appendChild(
        createUiElement(
          doc,
          'span',
          `pill ${xray.contrastPassed ? 'pill-ok' : 'pill-error'}`,
          `Contraste: ${xray.contrastRatio}:1`,
        ),
      );
    }
    pills.appendChild(
      createUiElement(
        doc,
        'span',
        `pill ${xray.matchedIssues.length > 0 ? 'pill-error' : 'pill-ok'}`,
        `Issues no nó: ${xray.matchedIssues.length}`,
      ),
    );
    if (xray.securityNotes.length > 0) {
      pills.appendChild(
        createUiElement(doc, 'span', 'pill pill-warn', `Segurança: ${xray.securityNotes.length}`),
      );
    }
    xrayBox.appendChild(pills);
    xrayBox.appendChild(createUiElement(doc, 'div', 'card-desc', `Foco: ${xray.focusOutlineInfo}`));
    if (xray.securityNotes.length > 0) {
      xrayBox.appendChild(
        createUiElement(
          doc,
          'div',
          'card-desc',
          `Notas de segurança: ${xray.securityNotes.join(' · ')}`,
        ),
      );
    }
    banner.appendChild(xrayBox);
  }

  if (summary.accessibleNameBreakdown) {
    const brk = summary.accessibleNameBreakdown;
    const originLine = createUiElement(
      doc,
      'div',
      `card-desc ${brk.divergesFromVisibleText ? 'accname-conflict-line' : ''}`,
      `Origem do nome (AccName 1.2): ${brk.sourceDetail}${brk.divergesFromVisibleText ? ' · ⚠ Diverge do texto visível (WCAG 2.5.3)' : ''}`,
    );
    banner.appendChild(originLine);
  }

  if (summary.contrastRatio !== undefined && summary.requiredRatio !== undefined) {
    const contrastOk = summary.contrastRatio >= summary.requiredRatio;
    const apcaPart =
      summary.apcaLc !== undefined && summary.apcaRequiredLc !== undefined
        ? ` · APCA Lc ${summary.apcaLc} (mín. ${summary.apcaRequiredLc})`
        : '';
    banner.appendChild(
      createUiElement(
        doc,
        'div',
        'card-desc',
        `Contraste: ${summary.contrastRatio.toFixed(2)}:1 (mín. ${summary.requiredRatio.toFixed(1)}:1 — ${contrastOk ? 'OK' : 'Falha'})${apcaPart} · ${summary.foregroundHex} / ${summary.backgroundHex}`,
      ),
    );
  }

  if (summary.ariaAttributes.length > 0) {
    const ariaText = summary.ariaAttributes.map((a) => `${a.name}="${a.value}"`).join(' · ');
    banner.appendChild(createUiElement(doc, 'div', 'card-desc', `ARIA: ${ariaText}`));
  }

  const win = doc.defaultView ?? window;
  try {
    const states = inspectElementInteractiveStates(summary.elementRef, doc, win);
    const stateTable = createUiElement(doc, 'div', 'inspector-state-table');
    for (const s of [states.rest, states.hover, states.focus]) {
      const row = createUiElement(doc, 'div', 'inspector-state-row');
      row.appendChild(createUiElement(doc, 'strong', '', s.label));
      row.appendChild(
        createUiElement(
          doc,
          'span',
          '',
          `${s.contrastRatio.toFixed(2)}:1 · Lc ${s.apcaLc} · Foco ${s.hasFocusIndicator ? '✓' : '—'}${s.state !== 'rest' && !s.matchedCssRule ? ' (base)' : ''}`,
        ),
      );
      stateTable.appendChild(row);
    }
    banner.appendChild(stateTable);
  } catch {
    // Elemento desconectado ou sem suporte a CSSStyleSheet
  }

  let srPreviewPanel: HTMLElement | null = null;
  if (callbacks.reportForSrPreview) {
    srPreviewPanel = createUiElement(doc, 'div', 'inspector-sr-preview');
    srPreviewPanel.hidden = true;
    const entries = buildScreenReaderPreviewFromElement(
      summary.elementRef,
      callbacks.reportForSrPreview,
      5,
    );
    if (entries.length === 0) {
      srPreviewPanel.appendChild(
        createUiElement(doc, 'div', 'card-desc', 'Nenhum anúncio de leitor de tela mapeado.'),
      );
    } else {
      for (const item of entries) {
        srPreviewPanel.appendChild(
          createUiElement(
            doc,
            'div',
            `inspector-sr-item ${item.isCurrent ? 'current' : ''}`,
            `${item.isCurrent ? '▸ ' : ''}[${item.role}] ${item.text}`,
          ),
        );
      }
    }
  }

  const actions = createUiElement(doc, 'div', 'toolbar-row');
  const scopeBtn = createUiElement(doc, 'button', 'copy-btn', 'Auditar só este bloco');
  scopeBtn.type = 'button';
  scopeBtn.setAttribute('data-focus-key', 'scope-to-inspected');
  applyControlHint(scopeBtn, 'banner-scope-to-inspected');
  scopeBtn.addEventListener('click', () => callbacks.onScopeToElement(summary.elementRef));
  actions.appendChild(scopeBtn);

  const copyBtn = createUiElement(doc, 'button', 'copy-btn', 'Copiar seletor');
  copyBtn.type = 'button';
  copyBtn.setAttribute('data-focus-key', 'copy-inspected-selector');
  applyControlHint(copyBtn, 'card-copy-selector');
  copyBtn.addEventListener('click', () =>
    copyTextWithFeedback(
      doc,
      copyBtn,
      summary.selector,
      'Copiar seletor',
      'Seletor do elemento inspecionado copiado.',
      callbacks.onAnnounce,
    ),
  );
  actions.appendChild(copyBtn);
  if (callbacks.onFilterByElement) {
    const filterElBtn = createUiElement(doc, 'button', 'copy-btn', '🔎 Ver erros deste elemento');
    filterElBtn.type = 'button';
    filterElBtn.setAttribute('data-focus-key', 'inspector-filter-element');
    applyControlHint(filterElBtn, 'banner-filter-element');
    filterElBtn.addEventListener('click', () => callbacks.onFilterByElement?.(summary.selector));
    actions.appendChild(filterElBtn);
  }
  if (callbacks.onSpeakElement) {
    const speakBtn = createUiElement(doc, 'button', 'copy-btn', '🔊 Ouvir');
    speakBtn.type = 'button';
    speakBtn.setAttribute('data-focus-key', 'inspector-speak');
    applyControlHint(speakBtn, 'card-speak-element');
    speakBtn.addEventListener('click', () => callbacks.onSpeakElement?.(summary.elementRef));
    actions.appendChild(speakBtn);
  }
  if (callbacks.onPrepareWindowsNarrator) {
    const winBtn = createUiElement(doc, 'button', 'copy-btn', '🎯 Narrador Win');
    winBtn.type = 'button';
    winBtn.setAttribute('data-focus-key', 'inspector-win-narrator');
    applyControlHint(winBtn, 'card-win-narrator');
    winBtn.addEventListener('click', () =>
      callbacks.onPrepareWindowsNarrator?.(summary.elementRef),
    );
    actions.appendChild(winBtn);
  }
  if (srPreviewPanel) {
    const srPrevBtn = createUiElement(doc, 'button', 'copy-btn', '📋 Prévia fala (5)');
    srPrevBtn.type = 'button';
    srPrevBtn.setAttribute('aria-expanded', 'false');
    srPrevBtn.setAttribute('data-focus-key', 'inspector-sr-preview-toggle');
    srPrevBtn.addEventListener('click', () => {
      srPreviewPanel!.hidden = !srPreviewPanel!.hidden;
      srPrevBtn.setAttribute('aria-expanded', String(!srPreviewPanel!.hidden));
    });
    actions.appendChild(srPrevBtn);
  }
  banner.appendChild(actions);
  if (srPreviewPanel) {
    banner.appendChild(srPreviewPanel);
  }

  return banner;
}

export interface LiveFixesBannerContext {
  activeCount: number;
  /** Ocorrências com correção confiável ainda não aplicada. */
  pendingAutoFixCount: number;
  passedCount?: number;
  totalIssuesCount?: number;
  hidePassedFixes?: boolean;
  onToggleHidePassedFixes?: () => void;
  cleanPageViewActive?: boolean;
  onToggleCleanPageView?: () => void;
  onHoldCompareOriginal?: (holding: boolean) => void;
  onApplyAll?: () => void;
  onRestoreAll?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  onExportBeforeAfterHtml?: () => void;
  getExportMarkdown?: () => string;
  getPrSummaryMarkdown?: () => string;
  getExportDiff?: () => string;
  onDownloadJson?: () => void;
  onAnnounce?: (message: string) => void;
}

export interface KeyboardRecorderBannerContext {
  recording: boolean;
  stepCount: number;
  onToggleRecording: () => void;
  getPlaywrightSpec: () => string;
  onDownloadSpec: () => void;
  onClear: () => void;
  onAnnounce?: (message: string) => void;
}

/**
 * Constrói o banner de correções ao vivo: aplicar todas as automáticas de uma vez,
 * copiar o antes/depois em Markdown e restaurar tudo. Retorna `null` quando não há o que mostrar.
 */
export function buildLiveFixesBanner(
  doc: Document,
  ctx: LiveFixesBannerContext,
): HTMLElement | null {
  const canApplyAll = ctx.pendingAutoFixCount > 0 && Boolean(ctx.onApplyAll);
  const passedCount = ctx.passedCount ?? 0;
  if (ctx.activeCount === 0 && !canApplyAll && passedCount === 0) {
    return null;
  }
  const banner = createUiElement(doc, 'div', 'html-edits-banner');
  banner.appendChild(
    createUiElement(
      doc,
      'strong',
      '',
      ctx.activeCount > 0
        ? `${ctx.activeCount} correção(ões) aplicada(s) temporariamente na página`
        : `${ctx.pendingAutoFixCount} correção(ões) automática(s) disponível(is)`,
    ),
  );

  if (passedCount > 0) {
    const totalLabel = ctx.totalIssuesCount ?? passedCount;
    banner.appendChild(
      createUiElement(
        doc,
        'span',
        'pill pill-live-progress',
        `✓ ${passedCount}/${totalLabel} validado(s) ao vivo`,
      ),
    );
    if (ctx.onToggleHidePassedFixes) {
      const hideBtn = createUiElement(
        doc,
        'button',
        `copy-btn ${ctx.hidePassedFixes ? 'active-preview-btn' : ''}`,
        ctx.hidePassedFixes ? 'Mostrar já corrigidos' : 'Ocultar já corrigidos',
      );
      hideBtn.type = 'button';
      hideBtn.setAttribute('aria-pressed', String(Boolean(ctx.hidePassedFixes)));
      hideBtn.setAttribute('data-focus-key', 'toggle-hide-passed-fixes');
      applyControlHint(hideBtn, 'toggle-hide-passed-fixes');
      hideBtn.addEventListener('click', () => ctx.onToggleHidePassedFixes?.());
      banner.appendChild(hideBtn);
    }
  }

  if (canApplyAll) {
    const applyAllBtn = createUiElement(
      doc,
      'button',
      'copy-btn',
      `⚡ Aplicar ${ctx.pendingAutoFixCount} automática(s)`,
    );
    applyAllBtn.type = 'button';
    applyAllBtn.setAttribute('data-focus-key', 'apply-all-live-fixes');
    applyControlHint(applyAllBtn, 'banner-apply-all-fixes');
    applyAllBtn.addEventListener('click', () => ctx.onApplyAll?.());
    banner.appendChild(applyAllBtn);
  }

  if (ctx.activeCount > 0 && ctx.getExportMarkdown) {
    const copyBtn = createUiElement(doc, 'button', 'copy-btn', 'Copiar alterações');
    copyBtn.type = 'button';
    copyBtn.setAttribute('data-focus-key', 'copy-live-fixes');
    applyControlHint(copyBtn, 'banner-copy-html-edits');
    copyBtn.addEventListener('click', () =>
      copyTextWithFeedback(
        doc,
        copyBtn,
        ctx.getExportMarkdown?.() ?? '',
        'Copiar alterações',
        'Antes/depois das correções copiado em Markdown.',
        ctx.onAnnounce,
      ),
    );
    banner.appendChild(copyBtn);
  }

  if (ctx.activeCount > 0 && ctx.getPrSummaryMarkdown) {
    const prBtn = createUiElement(doc, 'button', 'copy-btn', '📋 Resumo PR');
    prBtn.type = 'button';
    prBtn.setAttribute('data-focus-key', 'copy-live-fixes-pr');
    applyControlHint(prBtn, 'banner-copy-pr-summary');
    prBtn.addEventListener('click', () =>
      copyTextWithFeedback(
        doc,
        prBtn,
        ctx.getPrSummaryMarkdown?.() ?? '',
        '📋 Resumo PR',
        'Resumo das correções para Pull Request copiado.',
        ctx.onAnnounce,
      ),
    );
    banner.appendChild(prBtn);
  }

  if (ctx.activeCount > 0 && ctx.getExportDiff) {
    const diffBtn = createUiElement(doc, 'button', 'copy-btn', 'Copiar .diff');
    diffBtn.type = 'button';
    diffBtn.setAttribute('data-focus-key', 'copy-live-fixes-diff');
    applyControlHint(diffBtn, 'banner-copy-live-diff');
    diffBtn.addEventListener('click', () =>
      copyTextWithFeedback(
        doc,
        diffBtn,
        ctx.getExportDiff?.() ?? '',
        'Copiar .diff',
        'Prévia de patch unificado (.diff) copiada.',
        ctx.onAnnounce,
      ),
    );
    banner.appendChild(diffBtn);
  }

  if (ctx.activeCount > 0 && ctx.onDownloadJson) {
    const jsonBtn = createUiElement(doc, 'button', 'copy-btn', 'Baixar .json');
    jsonBtn.type = 'button';
    jsonBtn.setAttribute('data-focus-key', 'download-live-fixes-json');
    applyControlHint(jsonBtn, 'banner-download-live-json');
    jsonBtn.addEventListener('click', () => ctx.onDownloadJson?.());
    banner.appendChild(jsonBtn);
  }

  if (ctx.activeCount > 0 && ctx.onExportBeforeAfterHtml) {
    const baBtn = createUiElement(doc, 'button', 'copy-btn', '📄 Antes × Depois');
    baBtn.type = 'button';
    baBtn.setAttribute('data-focus-key', 'export-before-after-html');
    applyControlHint(baBtn, 'banner-export-before-after');
    baBtn.addEventListener('click', () => ctx.onExportBeforeAfterHtml?.());
    banner.appendChild(baBtn);
  }

  if (ctx.activeCount > 0 && ctx.onToggleCleanPageView) {
    const cleanBtn = createUiElement(
      doc,
      'button',
      `copy-btn ${ctx.cleanPageViewActive ? 'active-preview-btn' : ''}`,
      ctx.cleanPageViewActive ? '🎯 Mostrar marcações' : '👁️ Ver página limpa',
    );
    cleanBtn.type = 'button';
    cleanBtn.setAttribute('aria-pressed', String(Boolean(ctx.cleanPageViewActive)));
    cleanBtn.setAttribute('data-focus-key', 'toggle-clean-page-view');
    applyControlHint(cleanBtn, 'banner-toggle-clean-view');
    cleanBtn.addEventListener('click', () => ctx.onToggleCleanPageView?.());
    banner.appendChild(cleanBtn);
  }

  if (ctx.activeCount > 0 && ctx.onHoldCompareOriginal) {
    const holdBtn = createUiElement(doc, 'button', 'copy-btn', '👁️ Segurar p/ original');
    holdBtn.type = 'button';
    holdBtn.setAttribute('data-focus-key', 'banner-hold-original');
    applyControlHint(holdBtn, 'banner-hold-original');
    const setHolding = (holding: boolean): void => {
      holdBtn.classList.toggle('active-preview-btn', holding);
      holdBtn.setAttribute('aria-pressed', String(holding));
      ctx.onHoldCompareOriginal?.(holding);
    };
    holdBtn.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      setHolding(true);
    });
    holdBtn.addEventListener('pointerup', () => setHolding(false));
    holdBtn.addEventListener('pointerleave', () => setHolding(false));
    holdBtn.addEventListener('pointercancel', () => setHolding(false));
    holdBtn.addEventListener('blur', () => setHolding(false));
    holdBtn.addEventListener('keydown', (event) => {
      if ((event.key === ' ' || event.key === 'Enter') && !event.repeat) {
        event.preventDefault();
        setHolding(true);
      }
    });
    holdBtn.addEventListener('keyup', (event) => {
      if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault();
        setHolding(false);
      }
    });
    banner.appendChild(holdBtn);
  }

  if (ctx.activeCount > 0 && ctx.onRestoreAll) {
    const restoreBtn = createUiElement(doc, 'button', 'copy-btn', 'Restaurar tudo');
    restoreBtn.type = 'button';
    restoreBtn.setAttribute('data-focus-key', 'restore-all-html-edits');
    applyControlHint(restoreBtn, 'banner-restore-html-edits');
    restoreBtn.addEventListener('click', () => ctx.onRestoreAll?.());
    banner.appendChild(restoreBtn);
  }
  if (ctx.onUndo && ctx.canUndo) {
    const undoBtn = createUiElement(doc, 'button', 'copy-btn', '↶ Desfazer');
    undoBtn.type = 'button';
    undoBtn.setAttribute('data-focus-key', 'live-fixes-undo');
    applyControlHint(undoBtn, 'live-fixes-undo');
    undoBtn.addEventListener('click', () => ctx.onUndo?.());
    banner.appendChild(undoBtn);
  }
  if (ctx.onRedo && ctx.canRedo) {
    const redoBtn = createUiElement(doc, 'button', 'copy-btn', '↷ Refazer');
    redoBtn.type = 'button';
    redoBtn.setAttribute('data-focus-key', 'live-fixes-redo');
    applyControlHint(redoBtn, 'live-fixes-redo');
    redoBtn.addEventListener('click', () => ctx.onRedo?.());
    banner.appendChild(redoBtn);
  }
  return banner;
}

/**
 * Constrói o banner de resultado do Testador Interativo de Validação de Formulário.
 */
export function buildFormValidationBanner(
  doc: Document,
  result: FormValidationTestReport,
  onClear: () => void,
): HTMLElement {
  const banner = createUiElement(
    doc,
    'div',
    `comparison-banner ${result.failedFormsCount > 0 ? 'comparison-error' : ''}`,
  );
  const header = createUiElement(doc, 'div', 'comparison-header');
  header.appendChild(
    createUiElement(
      doc,
      'strong',
      '',
      `Validação de formulário: ${result.testedFormsCount} testado(s) (${result.passedFormsCount} OK · ${result.failedFormsCount} com falha)`,
    ),
  );
  const closeBtn = createUiElement(doc, 'button', 'copy-btn', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Fechar resultado do teste de formulário');
  closeBtn.addEventListener('click', onClear);
  header.appendChild(closeBtn);
  banner.appendChild(header);

  if (result.testedFormsCount === 0) {
    banner.appendChild(
      createUiElement(
        doc,
        'div',
        'card-desc',
        'Nenhum formulário visível com campos validáveis (required/email/url/pattern) foi encontrado.',
      ),
    );
    return banner;
  }

  for (const formSum of result.scenarios) {
    for (const sc of formSum.results) {
      const label = sc.scenario === 'empty-submit' ? 'Envio vazio' : 'Formato inválido';
      const status = sc.notes.length === 0 ? '✓ OK' : `✗ ${sc.notes.join(' ')}`;
      banner.appendChild(
        createUiElement(doc, 'div', 'card-desc', `${formSum.formSelector} [${label}]: ${status}`),
      );
    }
  }
  return banner;
}

/**
 * Constrói o banner de resultado do verificador de impressão (@media print).
 */
export function buildPrintAuditBanner(
  doc: Document,
  result: PrintMediaAuditReport,
  onClear: () => void,
): HTMLElement {
  const hasError = result.findings.some((f) => f.severity === 'error');
  const banner = createUiElement(
    doc,
    'div',
    `comparison-banner ${hasError ? 'comparison-error' : ''}`,
  );
  const header = createUiElement(doc, 'div', 'comparison-header');
  header.appendChild(createUiElement(doc, 'strong', '', `🖨️ ${result.summary}`));
  const closeBtn = createUiElement(doc, 'button', 'copy-btn', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Fechar verificação de impressão');
  closeBtn.addEventListener('click', onClear);
  header.appendChild(closeBtn);
  banner.appendChild(header);

  for (const f of result.findings.slice(0, 6)) {
    banner.appendChild(
      createUiElement(
        doc,
        'div',
        'card-desc',
        `${f.severity === 'error' ? '✗' : '⚠'} ${f.title}: ${f.detail}`,
      ),
    );
  }
  return banner;
}

/**
 * Constrói o banner consolidado da Matriz Rápida (320px, Texto 200%, 1.4.12 e Alto Contraste).
 */
export function buildQuickMatrixBanner(
  doc: Document,
  result: QuickMatrixReport,
  onClear: () => void,
): HTMLElement {
  const banner = createUiElement(
    doc,
    'div',
    `comparison-banner ${result.totalNewIssues > 0 ? 'comparison-error' : ''}`,
  );
  const header = createUiElement(doc, 'div', 'comparison-header');
  header.appendChild(
    createUiElement(
      doc,
      'strong',
      '',
      `🧪 Matriz Rápida: ${result.totalNewIssues} falha(s) exclusiva(s) nos 4 modos`,
    ),
  );
  const closeBtn = createUiElement(doc, 'button', 'copy-btn', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Fechar resultado da matriz rápida');
  closeBtn.addEventListener('click', onClear);
  header.appendChild(closeBtn);
  banner.appendChild(header);

  const row = createUiElement(doc, 'div', 'comparison-metrics');
  for (const m of result.modes) {
    row.appendChild(
      createUiElement(
        doc,
        'span',
        `pill ${m.newIssuesCount > 0 ? 'pill-error' : 'pill-ok'}`,
        `${m.label}: ${m.newIssuesCount > 0 ? `+${m.newIssuesCount}` : 'OK'}`,
      ),
    );
  }
  banner.appendChild(row);
  return banner;
}

/**
 * Banner do gravador de jornada de teclado com exportação direta para spec Playwright.
 */
export function buildKeyboardRecorderBanner(
  doc: Document,
  ctx: KeyboardRecorderBannerContext,
): HTMLElement | null {
  if (!ctx.recording && ctx.stepCount === 0) {
    return null;
  }
  const banner = createUiElement(doc, 'div', 'recorder-banner');
  banner.appendChild(
    createUiElement(
      doc,
      'strong',
      '',
      ctx.recording
        ? `⏺ Gravando teclado… (${ctx.stepCount} passo(s))`
        : `Jornada de teclado gravada: ${ctx.stepCount} passo(s)`,
    ),
  );

  const actions = createUiElement(doc, 'div', 'card-footer-actions');
  const toggleBtn = createUiElement(
    doc,
    'button',
    'copy-btn',
    ctx.recording ? '⏹ Parar' : '▶ Gravar',
  );
  toggleBtn.type = 'button';
  toggleBtn.setAttribute('data-focus-key', 'recorder-toggle-btn');
  toggleBtn.addEventListener('click', ctx.onToggleRecording);
  actions.appendChild(toggleBtn);

  if (ctx.stepCount > 0) {
    const copySpecBtn = createUiElement(doc, 'button', 'copy-btn', 'Copiar .spec.ts');
    copySpecBtn.type = 'button';
    copySpecBtn.setAttribute('data-focus-key', 'recorder-copy-spec');
    copySpecBtn.addEventListener('click', () =>
      copyTextWithFeedback(
        doc,
        copySpecBtn,
        ctx.getPlaywrightSpec(),
        'Copiar .spec.ts',
        'Teste Playwright copiado para a área de transferência.',
        ctx.onAnnounce,
      ),
    );

    const dlBtn = createUiElement(doc, 'button', 'copy-btn', 'Baixar .spec.ts');
    dlBtn.type = 'button';
    dlBtn.setAttribute('data-focus-key', 'recorder-download-spec');
    dlBtn.addEventListener('click', ctx.onDownloadSpec);

    const clearBtn = createUiElement(doc, 'button', 'copy-btn', 'Limpar');
    clearBtn.type = 'button';
    clearBtn.setAttribute('data-focus-key', 'recorder-clear-btn');
    clearBtn.addEventListener('click', ctx.onClear);

    actions.append(copySpecBtn, dlBtn, clearBtn);
  }

  banner.appendChild(actions);
  return banner;
}

/**
 * Banner de resumo da auditoria em 1 clique de anexos (PDF/Office/legendas) e mídia.
 */
export function buildAttachmentsAuditBanner(
  doc: Document,
  summary: import('./page-attachments-auditor').PageAttachmentsAuditSummary,
  onClear: () => void,
  onAnnounce?: (message: string) => void,
): HTMLElement {
  const banner = createUiElement(doc, 'div', 'attachments-banner');
  const header = createUiElement(doc, 'div', 'comparison-header');
  header.appendChild(
    createUiElement(
      doc,
      'strong',
      '',
      `Anexos e mídia: ${summary.items.length} anexo(s) · ${summary.totalErrors} erro(s) · ${summary.blockedCount} bloqueado(s) · ${summary.mediaMissingCaptionsCount} vídeo(s) sem legenda`,
    ),
  );
  const closeBtn = createUiElement(doc, 'button', 'copy-btn', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Fechar resumo de anexos e mídia');
  closeBtn.setAttribute('data-focus-key', 'close-attachments-banner');
  closeBtn.addEventListener('click', onClear);
  header.appendChild(closeBtn);
  banner.appendChild(header);

  for (const item of summary.items) {
    const row = createUiElement(doc, 'div', 'card-desc');
    if (item.status === 'audited' && item.result) {
      row.textContent = `✓ [${item.kind.toUpperCase()}] ${item.fileName} — Nota ${item.result.score}/100 (${item.result.grade}) · ${item.result.errorCount} erro(s), ${item.result.warningCount} aviso(s)`;
    } else {
      row.textContent = `⚠ [${item.kind.toUpperCase()}] ${item.fileName} — ${item.error || 'Bloqueado'} `;
      const cmdBtn = createUiElement(doc, 'button', 'selector-chip', 'Copiar CLI');
      cmdBtn.type = 'button';
      cmdBtn.addEventListener('click', () =>
        copyTextWithFeedback(
          doc,
          cmdBtn,
          item.cliCommand,
          'Copiar CLI',
          `Comando CLI copiado: ${item.cliCommand}`,
          onAnnounce,
        ),
      );
      row.appendChild(cmdBtn);
    }
    banner.appendChild(row);
  }

  for (const media of summary.mediaElements) {
    const row = createUiElement(doc, 'div', 'card-desc');
    row.textContent =
      media.tagName === 'video'
        ? media.hasCaptionTrack
          ? `🎬 <video> com legenda: ${media.src}`
          : `⚠ <video> sem <track kind="captions">: ${media.src}`
        : `🔊 <audio> ${media.hasControls ? 'com controles' : 'sem controles'}: ${media.src}`;
    banner.appendChild(row);
  }

  return banner;
}

/**
 * Constrói o banner de resultado do teste dinâmico de armadilhas de foco (WCAG 2.1.2).
 */
export function buildDynamicFocusBanner(
  doc: Document,
  result: DynamicFocusAuditResult,
  onClear: () => void,
): HTMLElement {
  const banner = createUiElement(doc, 'div', 'dynamic-focus-banner');
  const header = createUiElement(doc, 'div', 'comparison-header');
  header.appendChild(
    createUiElement(
      doc,
      'strong',
      '',
      result.passed
        ? 'Teste dinâmico de foco: Aprovado'
        : 'Teste dinâmico de foco: Alerta de armadilha/perda',
    ),
  );
  const closeBtn = createUiElement(doc, 'button', 'copy-btn', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Fechar resultado do teste dinâmico de foco');
  closeBtn.setAttribute('data-focus-key', 'close-dynamic-focus');
  closeBtn.addEventListener('click', onClear);
  header.appendChild(closeBtn);
  banner.appendChild(header);

  banner.appendChild(createUiElement(doc, 'div', 'card-desc', result.summaryMessage));
  if (result.trappedSelectors.length > 0) {
    banner.appendChild(
      createUiElement(
        doc,
        'code',
        'card-snippet',
        `Armadilhas: ${result.trappedSelectors.join(', ')}`,
      ),
    );
  }
  return banner;
}

/**
 * Constrói o banner de resultado da auditoria interativa de estados dinâmicos (modais, abas, acordeões, formulários).
 */
export function buildDynamicStateBanner(
  doc: Document,
  result: DynamicStateAuditReport,
  onClear: () => void,
): HTMLElement {
  const banner = createUiElement(doc, 'div', 'dynamic-state-banner');
  const header = createUiElement(doc, 'div', 'comparison-header');
  header.appendChild(
    createUiElement(
      doc,
      'strong',
      '',
      result.passed
        ? 'Auditoria de estados dinâmicos: Aprovado'
        : 'Auditoria de estados dinâmicos: Achados detectados',
    ),
  );
  const closeBtn = createUiElement(doc, 'button', 'copy-btn', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Fechar resultado da auditoria de estados dinâmicos');
  closeBtn.setAttribute('data-focus-key', 'close-dynamic-states');
  closeBtn.addEventListener('click', onClear);
  header.appendChild(closeBtn);
  banner.appendChild(header);

  banner.appendChild(createUiElement(doc, 'div', 'card-desc', result.summaryMessage));
  const combined = [...result.behavioralIssues, ...result.discoveredIssues];
  if (combined.length > 0) {
    const previewList = combined
      .slice(0, 4)
      .map((i) => `${i.ruleId} (${i.selector})`)
      .join(' · ');
    banner.appendChild(createUiElement(doc, 'code', 'card-snippet', previewList));
  }
  if (result.apgKeyboard && result.apgKeyboard.widgets.length > 0) {
    const checklist = buildApgStepChecklist(result.apgKeyboard);
    const list = createUiElement(doc, 'ul', 'iframe-warning-list');
    for (const item of checklist.slice(0, 4)) {
      const stepsText = item.steps.map((s) => `${s.passed ? '✓' : '✗'} ${s.key}`).join(' · ');
      list.appendChild(createUiElement(doc, 'li', '', `[${item.kind}] ${item.name}: ${stepsText}`));
    }
    banner.appendChild(list);
  }
  return banner;
}

/**
 * Constrói o banner de alerta quando a página contém `<iframe>` que não puderam ser auditados.
 */
export function buildSkippedIframesBanner(
  doc: Document,
  skippedIframes: SkippedIframeInfo[],
): HTMLElement | null {
  if (skippedIframes.length === 0) {
    return null;
  }
  const banner = createUiElement(doc, 'div', 'iframe-warning-banner');
  const origins = Array.from(new Set(skippedIframes.map((s) => s.origin))).join(', ');
  banner.appendChild(
    createUiElement(
      doc,
      'strong',
      '',
      `⚠ ${skippedIframes.length} iframe(s) não auditado(s) (${origins})`,
    ),
  );

  const details = createUiElement(doc, 'details', 'iframe-warning-details');
  details.appendChild(createUiElement(doc, 'summary', '', 'Ver seletores e motivos'));
  const list = createUiElement(doc, 'ul', 'iframe-warning-list');
  for (const item of skippedIframes) {
    const li = createUiElement(
      doc,
      'li',
      '',
      `${item.selector} — ${item.origin} [${item.reason}]${item.title ? ` (${item.title})` : ''}`,
    );
    list.appendChild(li);
  }
  details.appendChild(list);
  banner.appendChild(details);
  return banner;
}

/**
 * Banner exibindo apenas os novos achados causados por um simulador visual/layout ativo.
 */
export function buildSimulatorDiffBanner(
  doc: Document,
  diff: SimulatorDiffResult,
  filterActive: boolean,
  onToggleFilter: () => void,
  onClear: () => void,
): HTMLElement {
  const banner = createUiElement(doc, 'div', 'simulator-diff-banner');
  const header = createUiElement(doc, 'div', 'comparison-header');
  header.appendChild(
    createUiElement(
      doc,
      'strong',
      '',
      `⚡ Diferença em ${diff.simulatorLabel}: ${diff.newIssues.length} problema(s) novo(s)`,
    ),
  );
  const closeBtn = createUiElement(doc, 'button', 'copy-btn', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Fechar comparação do simulador');
  closeBtn.addEventListener('click', onClear);
  header.appendChild(closeBtn);
  banner.appendChild(header);

  banner.appendChild(
    createUiElement(
      doc,
      'div',
      'card-desc',
      `Base: ${diff.baselineIssueCount} ocorrência(s) · Sob simulador: ${diff.simulatedIssueCount}.`,
    ),
  );
  if (diff.newIssues.length > 0) {
    const fltBtn = createUiElement(
      doc,
      'button',
      `copy-btn ${filterActive ? 'active-preview-btn' : ''}`,
      filterActive ? 'Mostrar todos' : 'Filtrar só novos do simulador',
    );
    fltBtn.type = 'button';
    fltBtn.setAttribute('aria-pressed', String(filterActive));
    fltBtn.setAttribute('data-focus-key', 'toggle-sim-diff-filter');
    fltBtn.addEventListener('click', onToggleFilter);
    banner.appendChild(fltBtn);
  }
  return banner;
}

/**
 * Banner compacto da jornada multi-tela acumulada na sessão.
 */
export function buildJourneyAccumulatorBanner(
  doc: Document,
  summary: JourneySummary,
  onExportHtml: () => void,
  onExportJson: () => void,
  onClear: () => void,
): HTMLElement | null {
  if (summary.screenCount === 0) {
    return null;
  }
  const banner = createUiElement(doc, 'div', 'journey-banner');
  const header = createUiElement(doc, 'div', 'comparison-header');
  header.appendChild(
    createUiElement(
      doc,
      'strong',
      '',
      `🧭 Jornada: ${summary.screenCount} tela(s) · ${summary.uniqueIssueCount} achado(s) único(s)`,
    ),
  );
  const closeBtn = createUiElement(doc, 'button', 'copy-btn', 'Limpar');
  closeBtn.type = 'button';
  closeBtn.addEventListener('click', onClear);
  header.appendChild(closeBtn);
  banner.appendChild(header);

  banner.appendChild(
    createUiElement(
      doc,
      'div',
      'card-desc',
      `Média WCAG ${summary.avgWcagScore}/100 · UX ${summary.avgUxScore}/100 · ${summary.templateClusterCount} falha(s) de Template Global.`,
    ),
  );
  const actions = createUiElement(doc, 'div', 'inspector-actions');
  const htmlBtn = createUiElement(doc, 'button', 'copy-btn', 'Exportar HTML da Jornada');
  htmlBtn.type = 'button';
  htmlBtn.addEventListener('click', onExportHtml);
  const jsonBtn = createUiElement(doc, 'button', 'copy-btn', 'JSON da Jornada');
  jsonBtn.type = 'button';
  jsonBtn.addEventListener('click', onExportJson);
  actions.append(htmlBtn, jsonBtn);
  banner.appendChild(actions);
  return banner;
}

/**
 * Banner compacto de saúde de runtime (erros JS, recursos 4xx/5xx e conteúdo misto).
 */
export function buildRuntimeHealthBanner(
  doc: Document,
  snapshot: RuntimeHealthSnapshot,
  onClear: () => void,
): HTMLElement | null {
  if (snapshot.alerts.length === 0) {
    return null;
  }
  const banner = createUiElement(doc, 'div', 'runtime-health-banner');
  const header = createUiElement(doc, 'div', 'comparison-header');
  header.appendChild(
    createUiElement(
      doc,
      'strong',
      '',
      `⚠ Saúde de Runtime: ${snapshot.alerts.length} alerta(s) (${snapshot.jsErrorCount} JS · ${snapshot.resourceErrorCount} recurso · ${snapshot.mixedContentCount} mixed)`,
    ),
  );
  const clearBtn = createUiElement(doc, 'button', 'copy-btn', 'Limpar');
  clearBtn.type = 'button';
  clearBtn.addEventListener('click', onClear);
  header.appendChild(clearBtn);
  banner.appendChild(header);

  const details = createUiElement(doc, 'details', 'iframe-warning-details');
  details.appendChild(createUiElement(doc, 'summary', '', 'Detalhes'));
  const list = createUiElement(doc, 'ul', 'iframe-warning-list');
  for (const alert of snapshot.alerts.slice(0, 10)) {
    const li = createUiElement(
      doc,
      'li',
      '',
      `[${alert.kind}] ${alert.message}${alert.source ? ` (${alert.source})` : ''}`,
    );
    list.appendChild(li);
  }
  details.appendChild(list);
  banner.appendChild(details);
  return banner;
}

/**
 * Constrói o banner de resultado do verificador real de Skip-Link.
 */
export function buildSkipLinkVerificationBanner(
  doc: Document,
  result: SkipLinkVerificationReport,
  onClear: () => void,
): HTMLElement {
  const banner = createUiElement(
    doc,
    'div',
    `comparison-banner ${result.passed ? '' : 'comparison-error'}`,
  );
  const header = createUiElement(doc, 'div', 'comparison-header');
  header.appendChild(
    createUiElement(
      doc,
      'strong',
      '',
      `${result.passed ? '✓' : '⚠'} Teste de Skip-Link (${result.testedCount})`,
    ),
  );
  const closeBtn = createUiElement(doc, 'button', 'copy-btn', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Fechar resultado de skip-link');
  closeBtn.addEventListener('click', onClear);
  header.appendChild(closeBtn);
  banner.appendChild(header);

  banner.appendChild(createUiElement(doc, 'div', 'card-desc', result.summary));
  if (result.items.length > 0) {
    const list = createUiElement(doc, 'ul', 'iframe-warning-list');
    for (const item of result.items) {
      const status = item.passed ? '✓' : '✗';
      const detail = item.notes.length > 0 ? ` — ${item.notes.join(' ')}` : ' — OK';
      list.appendChild(
        createUiElement(
          doc,
          'li',
          '',
          `${status} "${item.text || item.href}" → ${item.href}${detail}`,
        ),
      );
    }
    banner.appendChild(list);
  }
  return banner;
}

/**
 * Constrói o banner de resultado do Teste de Formatos Tolerantes.
 */
export function buildTolerantFormatBanner(
  doc: Document,
  result: TolerantFormatTestReport,
  onClear: () => void,
): HTMLElement {
  const banner = createUiElement(
    doc,
    'div',
    `comparison-banner ${result.passed ? '' : 'comparison-error'}`,
  );
  const header = createUiElement(doc, 'div', 'comparison-header');
  header.appendChild(
    createUiElement(
      doc,
      'strong',
      '',
      `${result.passed ? '✓' : '⚠'} Formatos Tolerantes (${result.testedFields} campo(s))`,
    ),
  );
  const closeBtn = createUiElement(doc, 'button', 'copy-btn', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Fechar resultado de formatos tolerantes');
  closeBtn.addEventListener('click', onClear);
  header.appendChild(closeBtn);
  banner.appendChild(header);
  banner.appendChild(createUiElement(doc, 'div', 'card-desc', result.summary));

  const rejected = result.cases.filter((c) => !c.accepted);
  if (rejected.length > 0) {
    const list = createUiElement(doc, 'ul', 'iframe-warning-list');
    for (const item of rejected.slice(0, 10)) {
      list.appendChild(
        createUiElement(
          doc,
          'li',
          '',
          `✗ ${item.selector} (${item.fieldKind}) rejeitou "${item.sampleValue}" — ${item.reason || 'inválido'}`,
        ),
      );
    }
    banner.appendChild(list);
  }
  return banner;
}

/**
 * Banner alertando sobre timers de sessão em tempo de execução sem aviso/extensão (WCAG 2.2.1).
 */
export function buildSessionTimersBanner(
  doc: Document,
  snapshot: SessionTimerDetectorSnapshot,
  onClear: () => void,
): HTMLElement | null {
  if (snapshot.timers.length === 0) {
    return null;
  }
  const banner = createUiElement(
    doc,
    'div',
    `comparison-banner ${snapshot.unwarnedCount > 0 ? 'comparison-error' : ''}`,
  );
  const header = createUiElement(doc, 'div', 'comparison-header');
  header.appendChild(
    createUiElement(
      doc,
      'strong',
      '',
      `⏱ Timers de Sessão (${snapshot.timers.length} · ${snapshot.unwarnedCount} sem aviso)`,
    ),
  );
  const clearBtn = createUiElement(doc, 'button', 'copy-btn', 'Limpar');
  clearBtn.type = 'button';
  clearBtn.addEventListener('click', onClear);
  header.appendChild(clearBtn);
  banner.appendChild(header);

  const list = createUiElement(doc, 'ul', 'iframe-warning-list');
  for (const timer of snapshot.timers.slice(0, 6)) {
    list.appendChild(createUiElement(doc, 'li', '', `[${timer.kind}] ${timer.message}`));
  }
  banner.appendChild(list);
  return banner;
}

/**
 * Banner de resultado da auditoria em 1 clique do modal/diálogo ou menu aberto manualmente.
 */
export function buildActiveModalBanner(
  doc: Document,
  result: ActiveModalAuditReport,
  onClear: () => void,
): HTMLElement {
  const banner = createUiElement(
    doc,
    'div',
    `comparison-banner active-modal-banner ${result.found && result.passedAll ? '' : 'comparison-error'}`,
  );
  const header = createUiElement(doc, 'div', 'comparison-header');
  header.appendChild(
    createUiElement(
      doc,
      'strong',
      '',
      result.found
        ? `🪟 Modal/Menu (${result.role || 'dialog'}): ${result.passedAll ? 'Aprovado' : 'Pendências'}`
        : '🪟 Modal/Menu aberto: Não encontrado',
    ),
  );
  const closeBtn = createUiElement(doc, 'button', 'copy-btn', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Fechar resultado da auditoria de modal');
  closeBtn.setAttribute('data-focus-key', 'close-active-modal-banner');
  closeBtn.addEventListener('click', onClear);
  header.appendChild(closeBtn);
  banner.appendChild(header);

  banner.appendChild(createUiElement(doc, 'div', 'card-desc', result.summary));
  if (result.checks.length > 0) {
    const list = createUiElement(doc, 'ul', 'iframe-warning-list active-modal-check-list');
    for (const chk of result.checks) {
      const li = createUiElement(
        doc,
        'li',
        `active-modal-check-row ${chk.passed ? 'ok' : 'fail'}`,
        `${chk.passed ? '✓' : '✗'} ${chk.label} — ${chk.detail}`,
      );
      list.appendChild(li);
    }
    banner.appendChild(list);
  }
  return banner;
}

/**
 * Banner de resultado da varredura em lote de contraste de foco (`:focus-visible`) e estados ativos.
 */
export function buildFocusContrastBanner(
  doc: Document,
  result: FocusStateContrastScanReport,
  onClear: () => void,
): HTMLElement {
  const banner = createUiElement(
    doc,
    'div',
    `comparison-banner focus-contrast-banner ${result.failedCount > 0 ? 'comparison-error' : ''}`,
  );
  const header = createUiElement(doc, 'div', 'comparison-header');
  header.appendChild(
    createUiElement(
      doc,
      'strong',
      '',
      `🎯 Contraste de Foco/Estados: ${result.checkedCount} verificado(s) · ${result.failedCount} abaixo do mínimo`,
    ),
  );
  const closeBtn = createUiElement(doc, 'button', 'copy-btn', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Fechar resultado de contraste de foco');
  closeBtn.setAttribute('data-focus-key', 'close-focus-contrast-banner');
  closeBtn.addEventListener('click', onClear);
  header.appendChild(closeBtn);
  banner.appendChild(header);

  if (result.findings.length === 0) {
    banner.appendChild(
      createUiElement(
        doc,
        'div',
        'card-desc',
        result.checkedCount > 0
          ? 'Todos os indicadores medidos atingiram o contraste mínimo.'
          : 'Nenhum indicador de foco explícito ou item aria-current="page" foi detectado.',
      ),
    );
    return banner;
  }

  const list = createUiElement(doc, 'ul', 'iframe-warning-list');
  for (const item of result.findings.slice(0, 5)) {
    list.appendChild(
      createUiElement(
        doc,
        'li',
        '',
        `[${item.state}] ${item.selector} — ${item.contrastRatio.toFixed(2)}:1 (mín. ${item.requiredRatio.toFixed(1)}:1)`,
      ),
    );
  }
  banner.appendChild(list);
  return banner;
}

/**
 * Banner de verificação real da preferência `prefers-reduced-motion: reduce`.
 */
export function buildReducedMotionBanner(
  doc: Document,
  result: ReducedMotionAuditReport,
  onClear: () => void,
): HTMLElement {
  const banner = createUiElement(
    doc,
    'div',
    `comparison-banner reduced-motion-banner ${result.passed ? '' : 'comparison-error'}`,
  );
  const header = createUiElement(doc, 'div', 'comparison-header');
  header.appendChild(
    createUiElement(
      doc,
      'strong',
      '',
      result.passed
        ? `Reduzir Movimento: Aprovado (${result.checkedCount} verificado(s))`
        : `Reduzir Movimento: ${result.violations.length} animação(ões) ativa(s)`,
    ),
  );
  const closeBtn = createUiElement(doc, 'button', 'copy-btn', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Fechar verificação de redução de movimento');
  closeBtn.setAttribute('data-focus-key', 'close-reduced-motion-banner');
  closeBtn.addEventListener('click', onClear);
  header.appendChild(closeBtn);
  banner.appendChild(header);

  if (!result.passed) {
    const list = createUiElement(doc, 'ul', 'iframe-warning-list');
    for (const v of result.violations.slice(0, 5)) {
      list.appendChild(createUiElement(doc, 'li', '', `${v.selector} — ${v.reason}`));
    }
    banner.appendChild(list);
  } else {
    banner.appendChild(
      createUiElement(
        doc,
        'div',
        'card-desc',
        'Nenhum elemento manteve animações ou transições longas ativas.',
      ),
    );
  }
  return banner;
}

/**
 * Constrói o cartão executivo unificado do Checkup 1-Clique (WCAG · UX · SEG + Top 3 bloqueadores).
 */
export function buildExecutiveCheckupBanner(
  doc: Document,
  checkup: ExecutiveCheckupReport,
  onFocusIssue: (issueId: string) => void,
  onClear: () => void,
): HTMLElement {
  const banner = createUiElement(doc, 'div', 'comparison-banner executive-checkup-banner');
  const header = createUiElement(doc, 'div', 'comparison-header');
  header.appendChild(createUiElement(doc, 'strong', '', '🚀 Checkup Executivo (1-Clique)'));
  const closeBtn = createUiElement(doc, 'button', 'copy-btn', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Fechar resumo executivo');
  closeBtn.setAttribute('data-focus-key', 'close-executive-checkup-banner');
  closeBtn.addEventListener('click', onClear);
  header.appendChild(closeBtn);
  banner.appendChild(header);

  const metrics = createUiElement(doc, 'div', 'comparison-metrics');
  if (checkup.wcagScore) {
    metrics.appendChild(
      createUiElement(
        doc,
        'span',
        `pill ${checkup.wcagScore.score >= 80 ? 'pill-ok' : 'pill-error'}`,
        `WCAG ${checkup.wcagScore.score} (${checkup.wcagScore.grade})`,
      ),
    );
  }
  if (checkup.usabilityScore) {
    metrics.appendChild(
      createUiElement(
        doc,
        'span',
        `pill ${checkup.usabilityScore.score >= 80 ? 'pill-ok' : 'pill-warn'}`,
        `UX ${checkup.usabilityScore.score} (${checkup.usabilityScore.grade})`,
      ),
    );
  }
  if (checkup.securityScore) {
    metrics.appendChild(
      createUiElement(
        doc,
        'span',
        `pill ${checkup.securityScore.score >= 80 ? 'pill-ok' : 'pill-error'}`,
        `SEG ${checkup.securityScore.score} (${checkup.securityScore.grade})`,
      ),
    );
  }
  metrics.appendChild(
    createUiElement(
      doc,
      'span',
      `pill ${checkup.focusContrast.failedCount > 0 ? 'pill-warn' : 'pill-ok'}`,
      `Foco: ${checkup.focusContrast.failedCount} falha(s)`,
    ),
  );
  const brokenSkipCount = checkup.skipLinks.items.filter((it) => !it.passed).length;
  metrics.appendChild(
    createUiElement(
      doc,
      'span',
      `pill ${brokenSkipCount > 0 ? 'pill-error' : 'pill-ok'}`,
      `Skip-Link: ${brokenSkipCount > 0 ? `${brokenSkipCount} quebrado(s)` : 'OK'}`,
    ),
  );
  metrics.appendChild(
    createUiElement(
      doc,
      'span',
      `pill ${checkup.formsWithIssues > 0 ? 'pill-warn' : 'pill-ok'}`,
      `Forms: ${checkup.formsTotal} (${checkup.formsWithIssues} c/ alerta)`,
    ),
  );
  if (checkup.activeModal) {
    metrics.appendChild(
      createUiElement(
        doc,
        'span',
        `pill ${checkup.activeModal.passedAll ? 'pill-ok' : 'pill-error'}`,
        `Modal: ${checkup.activeModal.passedAll ? 'OK' : 'Falhas'}`,
      ),
    );
  }
  banner.appendChild(metrics);

  if (checkup.topBlockers.length > 0) {
    const listTitle = createUiElement(doc, 'div', 'card-desc', 'Top 3 bloqueadores:');
    banner.appendChild(listTitle);
    const list = createUiElement(doc, 'ul', 'iframe-warning-list');
    for (const blocker of checkup.topBlockers) {
      const li = createUiElement(doc, 'li', '');
      const btn = createUiElement(
        doc,
        'button',
        'copy-btn',
        `[${blocker.category}] ${blocker.title}`,
      );
      btn.type = 'button';
      btn.addEventListener('click', () => onFocusIssue(blocker.issueId));
      li.appendChild(btn);
      list.appendChild(li);
    }
    banner.appendChild(list);
  } else {
    banner.appendChild(
      createUiElement(doc, 'div', 'card-desc', 'Nenhum bloqueador encontrado na página atual.'),
    );
  }

  return banner;
}

/**
 * Exibe o resultado do teste ativo de retorno de foco ao pressionar Escape em disparadores de modal/popover.
 */
export function buildReturnFocusBanner(
  doc: Document,
  result: ReturnFocusAuditReport,
  onClear: () => void,
  onFocusElement?: (element?: Element) => void,
): HTMLElement {
  const banner = createUiElement(
    doc,
    'div',
    `comparison-banner ${result.failedCount > 0 ? 'comparison-warn' : ''}`,
  );
  const hdr = createUiElement(doc, 'div', 'comparison-header');
  hdr.appendChild(
    createUiElement(
      doc,
      'strong',
      '',
      `🔄 Retorno de Foco (WCAG 2.4.3): ${result.passedCount}/${result.testedCount} OK`,
    ),
  );
  const closeBtn = createUiElement(doc, 'button', 'copy-btn', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Fechar resultado de retorno de foco');
  closeBtn.addEventListener('click', onClear);
  hdr.appendChild(closeBtn);
  banner.appendChild(hdr);

  if (result.testedCount === 0) {
    banner.appendChild(
      createUiElement(
        doc,
        'div',
        'card-desc',
        'Nenhum disparador de modal/popover/disclosure encontrado para testar.',
      ),
    );
    return banner;
  }

  const list = createUiElement(doc, 'ul', 'iframe-warning-list');
  for (const check of result.checks) {
    const li = createUiElement(doc, 'li', '');
    const icon = check.returnedToTrigger ? '✓' : '✗';
    const label = check.returnedToTrigger
      ? `${icon} ${check.label} — foco retornou corretamente`
      : `${icon} ${check.label} — foco foi para ${check.activeAfterEscapeSelector}`;
    const btn = createUiElement(doc, 'button', 'copy-btn', label);
    btn.type = 'button';
    btn.addEventListener('click', () => onFocusElement?.(check.elementRef));
    li.appendChild(btn);
    list.appendChild(li);
  }
  banner.appendChild(list);
  return banner;
}

/**
 * Exibe o resultado do teste ativo de conteúdo sob hover/foco (WCAG 1.4.13).
 */
export function buildHoverContentBanner(
  doc: Document,
  result: HoverContentTestReport,
  onClear: () => void,
  onFocusElement?: (element?: Element) => void,
): HTMLElement {
  const banner = createUiElement(
    doc,
    'div',
    `comparison-banner ${result.failedCount > 0 ? 'comparison-warn' : ''}`,
  );
  const hdr = createUiElement(doc, 'div', 'comparison-header');
  hdr.appendChild(
    createUiElement(
      doc,
      'strong',
      '',
      `💬 Hover & Escape (WCAG 1.4.13): ${result.passedCount}/${result.testedCount} OK`,
    ),
  );
  const closeBtn = createUiElement(doc, 'button', 'copy-btn', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Fechar resultado de teste hover');
  closeBtn.addEventListener('click', onClear);
  hdr.appendChild(closeBtn);
  banner.appendChild(hdr);

  if (result.testedCount === 0) {
    banner.appendChild(
      createUiElement(
        doc,
        'div',
        'card-desc',
        'Nenhum gatilho de tooltip/popover encontrado para testar.',
      ),
    );
    return banner;
  }

  const list = createUiElement(doc, 'ul', 'iframe-warning-list');
  for (const check of result.checks) {
    const ok = check.shownOnHover && check.dismissedOnEscape;
    const statusText = !check.shownOnHover
      ? 'não exibiu conteúdo'
      : check.dismissedOnEscape
        ? 'abriu e fechou com Escape'
        : 'não fechou com Escape';
    const li = createUiElement(doc, 'li', '');
    const btn = createUiElement(
      doc,
      'button',
      'copy-btn',
      `${ok ? '✓' : '✗'} ${check.label} — ${statusText}`,
    );
    btn.type = 'button';
    btn.addEventListener('click', () => onFocusElement?.(check.elementRef));
    li.appendChild(btn);
    list.appendChild(li);
  }
  banner.appendChild(list);
  return banner;
}
