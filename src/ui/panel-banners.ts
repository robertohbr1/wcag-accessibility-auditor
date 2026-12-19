import {
  AuditComparisonResult,
  DynamicFocusAuditResult,
  DynamicStateAuditReport,
  InspectedElementSummary,
  SkippedIframeInfo,
} from '../types/audit';
import { copyTextWithFeedback, createUiElement } from './panel-filter-bar';
import { applyControlHint } from './panel-hints';

export interface InspectorBannerCallbacks {
  onScopeToElement: (element: Element) => void;
  onClear: () => void;
  onSpeakElement?: (element: Element) => void;
  onPrepareWindowsNarrator?: (element: Element) => void;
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
  banner.appendChild(actions);

  return banner;
}

/**
 * Constrói o banner indicando quantas edições temporárias de HTML estão ativas na página.
 */
export function buildActiveHtmlEditsBanner(
  doc: Document,
  activeCount: number,
  onRestoreAll: () => void,
): HTMLElement {
  const banner = createUiElement(doc, 'div', 'html-edits-banner');
  banner.appendChild(
    createUiElement(
      doc,
      'strong',
      '',
      `${activeCount} prévia(s) de HTML editado ativa(s) na página`,
    ),
  );
  const restoreBtn = createUiElement(doc, 'button', 'copy-btn', 'Restaurar tudo');
  restoreBtn.type = 'button';
  restoreBtn.setAttribute('data-focus-key', 'restore-all-html-edits');
  applyControlHint(restoreBtn, 'banner-restore-html-edits');
  restoreBtn.addEventListener('click', onRestoreAll);
  banner.appendChild(restoreBtn);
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
