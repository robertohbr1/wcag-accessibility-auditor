import { runAccessibilityAuditAsync } from './analyzers/audit-runner';
import { calculateUsabilityScore } from './analyzers/audit-score';
import { buildBrokenAssetIssues } from './analyzers/broken-asset-analyzer';
import { runDynamicStateAudit } from './analyzers/dynamic-state-auditor';
import { runFormValidationAccessibilityTest } from './analyzers/form-validation-tester';
import { auditPrintMediaStyles } from './analyzers/print-media-auditor';
import { NoCssSimulatorController } from './ui/no-css-simulator';
import { runQuickPreferenceMatrix } from './ui/quick-matrix-runner';
import { auditReducedMotionCompliance } from './ui/reduced-motion-verifier';
import { verifySkipLinksLive } from './analyzers/skip-link-verifier';
import { runTolerantFormatTest } from './analyzers/tolerant-format-tester';
import { SessionTimerDetectorController } from './ui/session-timer-detector';
import {
  TEXT_EXPANSION_RTL_LABELS,
  TextExpansionRtlSimulatorController,
  type TextExpansionRtlMode,
} from './ui/text-expansion-rtl-simulator';
import { SpaRouteTransitionMonitor } from './analyzers/spa-route-auditor';
import {
  AUDITOR_HOST_ID,
  AuditReport,
  ComplianceProfileId,
  OverlayVisibilityState,
} from './types/audit';
import { runDynamicFocusTrapTest } from './ui/dynamic-focus-tester';
import { ElementPickerController } from './ui/element-picker';
import { FocusLiveTrackerController } from './ui/focus-live-tracker';
import {
  generatePlaywrightJourneySpec,
  KeyboardJourneyRecorderController,
} from './ui/keyboard-journey-recorder';
import { KeyboardSmokeTesterController } from './ui/keyboard-smoke-tester';
import { triggerReportDownload } from './exporters/report-basic-exporters';
import { computeSimulatorStateDiff } from './ui/panel-simulator-diff';
import { RuntimeHealthMonitor } from './ui/runtime-health-monitor';
import { SessionJourneyAccumulator } from './ui/session-journey-accumulator';
import { LiveColorPreviewController } from './ui/live-color-preview';
import { hasAutoFixCandidate } from './ui/live-fix-draft-builder';
import { LiveHtmlPreviewController } from './ui/live-html-preview';
import { verifySingleRuleOnElement } from './ui/live-rule-verifier';
import {
  auditDiscoveredAttachmentsInBrowser,
  discoverPageAttachmentsAndMedia,
} from './ui/page-attachments-auditor';
import { LiveRegionInspectorController } from './ui/live-region-inspector';
import { MotorTremorSimulatorController } from './ui/motor-cognitive-simulator';
import { NarratorVoiceController } from './ui/narrator-controller';
import { VisualOverlayRenderer } from './ui/overlay-renderer';
import { AuditorPanelRenderer } from './ui/panel-renderer';
import { DEFAULT_OVERLAY_VISIBILITY } from './ui/panel-toolbar-builder';
import { ScreenCurtainController } from './ui/screen-curtain';
import { ScreenMagnifierController } from './ui/screen-magnifier';
import { SpaMutationWatcher } from './ui/spa-mutation-watcher';
import { AUDITOR_SHADOW_STYLES } from './ui/styles';
import { TextSpacingSimulatorController } from './ui/text-spacing-simulator';
import { TextZoomSimulatorController } from './ui/text-zoom-simulator';
import { ViewportSimulatorController } from './ui/viewport-simulator';
import { VisionSimulatorController } from './ui/vision-simulator';
import { VoiceControlSimulatorController } from './ui/voice-control-simulator';

interface ActiveAuditorHandle {
  teardown: () => void;
  revalidate: () => Promise<AuditReport>;
  setScopeElement: (element: Element | null) => void;
}

declare global {
  interface Window {
    __wcagAuditorHandle?: ActiveAuditorHandle;
    __wcagInitialScopeElement?: Element | null;
  }
}

/**
 * Inicializa ou fecha (toggle) o validador de acessibilidade sobre a página aberta no navegador.
 */
export function toggleAccessibilityAuditor(doc: Document, win: Window): void {
  if (win.__wcagAuditorHandle) {
    win.__wcagAuditorHandle.teardown();
    return;
  }

  const existingHost = doc.getElementById(AUDITOR_HOST_ID);
  if (existingHost) {
    existingHost.remove();
  }

  const host = doc.createElement('div');
  host.id = AUDITOR_HOST_ID;
  host.style.position = 'fixed';
  host.style.top = '0';
  host.style.left = '0';
  host.style.width = '0';
  host.style.height = '0';
  host.style.zIndex = '2147483647';
  host.style.pointerEvents = 'none';

  const shadowRoot = host.attachShadow({ mode: 'open' });
  const styleTag = doc.createElement('style');
  styleTag.textContent = AUDITOR_SHADOW_STYLES;
  shadowRoot.appendChild(styleTag);

  let visibilityState: OverlayVisibilityState = { ...DEFAULT_OVERLAY_VISIBILITY };

  const overlay = new VisualOverlayRenderer(doc, win, shadowRoot);
  const visionSimulator = new VisionSimulatorController(doc);
  const viewportSimulator = new ViewportSimulatorController(doc, win);
  const focusTracker = new FocusLiveTrackerController(
    doc,
    win,
    shadowRoot,
    (el) => overlay.highlightLiveFocus(el),
    (snapshot) => {
      if (!snapshot.isFocusLostToBody) {
        panel.syncWithFocusedElement(snapshot.elementRef);
      }
    },
    (trail) => overlay.renderFocusTrail(trail),
  );
  const textSpacing = new TextSpacingSimulatorController(doc, win);
  const noCssSimulator = new NoCssSimulatorController(doc);
  const textExpansionRtl = new TextExpansionRtlSimulatorController(doc, win);
  const sessionTimerDetector = new SessionTimerDetectorController(doc, win, (snapshot) => {
    if (!isDisposed) {
      panel.setSessionTimersSnapshot(snapshot);
    }
  });
  sessionTimerDetector.install();
  const elementPicker = new ElementPickerController(
    doc,
    win,
    (box) => overlay.highlightHoverBox(box),
    (_box, summary, point) => {
      const matchingCount =
        summary && latestReport
          ? latestReport.issues.filter(
              (issue) =>
                issue.elementRef === summary.elementRef ||
                issue.selector === summary.selector ||
                (summary.elementRef &&
                  issue.elementRef &&
                  summary.elementRef.contains(issue.elementRef)),
            ).length
          : 0;
      overlay.showPickerHoverHud(summary, matchingCount, point);
    },
  );
  const keyboardSmoke = new KeyboardSmokeTesterController(doc, win, shadowRoot, () => {
    panel.setToolbarState({ keyboardSmokeEnabled: false });
  });
  const journeyAccumulator = new SessionJourneyAccumulator();
  let journeyAccumulating = false;
  let baselineUnSimulatedReport: AuditReport | undefined;
  const runtimeMonitor = new RuntimeHealthMonitor(doc, win, (snapshot) => {
    if (!isDisposed) {
      panel.setRuntimeHealthSnapshot(snapshot);
    }
  });
  const colorPreview = new LiveColorPreviewController(doc);
  const htmlPreview = new LiveHtmlPreviewController(doc);
  const keyboardRecorder = new KeyboardJourneyRecorderController(doc, win, (steps) => {
    panel.setKeyboardRecorderState(keyboardRecorder.isRecording(), steps.length);
  });
  const magnifier = new ScreenMagnifierController(doc, win, shadowRoot);
  const voiceControl = new VoiceControlSimulatorController(doc, win, shadowRoot);
  const screenCurtain = new ScreenCurtainController(doc, win, shadowRoot);
  const motorTremor = new MotorTremorSimulatorController(doc, win, shadowRoot);
  const liveRegionInspector = new LiveRegionInspectorController(doc, shadowRoot);
  const narrator = new NarratorVoiceController(doc, win, shadowRoot, (el) =>
    overlay.highlightLiveFocus(el),
  );
  const textZoom = new TextZoomSimulatorController(doc, win);

  let activeScopeRoot: Element | undefined =
    win.__wcagInitialScopeElement && win.__wcagInitialScopeElement.isConnected
      ? win.__wcagInitialScopeElement
      : undefined;
  delete win.__wcagInitialScopeElement;
  let reducedMotionEnabled = false;
  let keyboardOnlyEnabled = false;
  let forcedColorsEnabled = false;
  let includeAAA = false;
  let activeProfile: ComplianceProfileId = 'emag-3.1';
  let latestReport: AuditReport | undefined;
  let auditGeneration = 0;
  let isDisposed = false;

  const revalidate = async (): Promise<AuditReport> => {
    if (activeScopeRoot && !activeScopeRoot.isConnected) {
      activeScopeRoot = undefined;
    }
    const currentGen = ++auditGeneration;
    const report = await runAccessibilityAuditAsync(doc, win, {
      scopeRoot: activeScopeRoot,
      includeAAA,
      profile: activeProfile,
    });
    if (isDisposed || currentGen !== auditGeneration) {
      return report;
    }
    latestReport = report;
    const anyLayoutSimActive =
      viewportSimulator.getMode() !== 'none' ||
      textZoom.isActive() ||
      textSpacing.isActive() ||
      forcedColorsEnabled;
    if (!anyLayoutSimActive) {
      baselineUnSimulatedReport = report;
    }
    if (journeyAccumulating) {
      const summary = journeyAccumulator.addScreen(report);
      panel.setJourneySummary(summary);
    }
    const rtSnapshot = runtimeMonitor.scanDomAndResources();
    const failedUrls = runtimeMonitor.getFailedResourceUrls();
    if (failedUrls.length > 0) {
      const brokenAssets = buildBrokenAssetIssues(doc, win, failedUrls);
      if (brokenAssets.length > 0) {
        report.issues.push(...brokenAssets);
        report.summary.totalIssues = report.issues.length;
        report.summary.warningCount += brokenAssets.length;
        report.summary.usabilityIssuesCount =
          (report.summary.usabilityIssuesCount ?? 0) + brokenAssets.length;
        report.summary.usabilityScore = calculateUsabilityScore(report.issues);
      }
    }
    panel.setRuntimeHealthSnapshot(rtSnapshot);
    const linearElements = (report.linearReadingFlow || [])
      .map((node) => node.elementRef)
      .filter((el): el is Element => Boolean(el));
    narrator.setLinearElements(linearElements);
    overlay.render(latestReport, visibilityState);
    if (voiceControl.isEnabled()) {
      voiceControl.refresh();
    }
    panel.render(latestReport);
    panel.announce(
      `Auditoria concluída: ${report.summary.errorCount} erro(s) e ${report.summary.warningCount} aviso(s).`,
    );
    return latestReport;
  };

  const spaWatcher = new SpaMutationWatcher(doc, () => {
    if (!isDisposed) {
      void revalidate();
    }
  });
  const spaRouteMonitor = new SpaRouteTransitionMonitor(doc, win, (routeResult) => {
    if (isDisposed) {
      return;
    }
    if (routeResult.issues.length > 0) {
      const msg = routeResult.issues.map((i) => i.title).join(' · ');
      panel.announce(`Alerta de rota SPA: ${msg}`);
    }
    void revalidate();
  });

  const onScroll = (): void => {
    overlay.syncScrollOffset();
    voiceControl.syncScrollOffset();
  };
  let resizeTimer: ReturnType<typeof setTimeout> | undefined;
  const onResize = (): void => {
    if (resizeTimer) {
      clearTimeout(resizeTimer);
    }
    resizeTimer = setTimeout(() => {
      if (latestReport && !isDisposed) {
        void revalidate();
      }
    }, 180);
  };

  const teardown = (): void => {
    isDisposed = true;
    auditGeneration += 1;
    visionSimulator.dispose();
    viewportSimulator.dispose();
    focusTracker.dispose();
    textSpacing.dispose();
    noCssSimulator.dispose();
    textExpansionRtl.dispose();
    sessionTimerDetector.dispose();
    elementPicker.dispose();
    keyboardSmoke.dispose();
    runtimeMonitor.dispose();
    colorPreview.dispose();
    htmlPreview.dispose();
    keyboardRecorder.dispose();
    magnifier.dispose();
    voiceControl.dispose();
    screenCurtain.dispose();
    motorTremor.dispose();
    liveRegionInspector.dispose();
    narrator.dispose();
    textZoom.dispose();
    spaWatcher.dispose();
    spaRouteMonitor.dispose();
    panel.dispose();
    win.removeEventListener('scroll', onScroll, true);
    win.removeEventListener('resize', onResize);
    if (resizeTimer) {
      clearTimeout(resizeTimer);
    }
    host.remove();
    delete win.__wcagAuditorHandle;
  };

  const panel = new AuditorPanelRenderer(doc, shadowRoot, overlay, visibilityState, {
    onRevalidate: () => {
      void revalidate();
    },
    onClose: teardown,
    onVisibilityChange: (nextState) => {
      visibilityState = nextState;
      if (latestReport) {
        overlay.render(latestReport, visibilityState);
      }
    },
    onVisionModeChange: (mode) => visionSimulator.apply(mode),
    onViewportModeChange: (mode) => {
      const outcome = viewportSimulator.apply(mode);
      overlay.highlightClippedElements(mode === 'none' ? [] : outcome.overflowCulprits);
      const culpritsHint =
        outcome.overflowCulprits.length > 0
          ? ` Culpados: ${outcome.overflowCulprits.length} (1º: ${outcome.overflowCulprits[0].selector}).`
          : '';
      panel.announce(
        mode === 'none'
          ? 'Viewport restaurada ao tamanho original.'
          : outcome.overflowDetected
            ? `Simulação ${mode} ativa: estouro horizontal detectado (${outcome.scrollWidth}px > ${outcome.clientWidth}px).${culpritsHint}`
            : `Simulação ${mode} ativa sem estouro horizontal detectado.`,
      );
    },
    onToggleKeyboardOnly: () => {
      keyboardOnlyEnabled = !keyboardOnlyEnabled;
      visionSimulator.setKeyboardOnlyMode(keyboardOnlyEnabled);
      panel.setToolbarState({ keyboardOnlyEnabled });
      panel.announce(
        keyboardOnlyEnabled
          ? 'Modo Só Teclado ativado (cursor oculto na página).'
          : 'Modo Só Teclado desativado.',
      );
    },
    onRunDynamicFocusTest: () => {
      const stops = latestReport?.keyboardStops || [];
      const result = runDynamicFocusTrapTest(doc, win, stops);
      panel.setDynamicFocusResult(result);
    },
    onRunDynamicStateAudit: () => {
      const result = runDynamicStateAudit(doc, win, {
        includeAAA,
        profile: activeProfile,
      });
      panel.setDynamicStateResult(result);
    },
    onRunFormValidationTest: () => {
      const result = runFormValidationAccessibilityTest(doc, win);
      panel.setFormValidationResult(result);
    },
    onRunPrintAudit: () => {
      const result = auditPrintMediaStyles(doc, win);
      panel.setPrintAuditResult(result);
    },
    onToggleNoCss: () => {
      const next = !noCssSimulator.isEnabled();
      noCssSimulator.setEnabled(next);
      panel.setToolbarState({ noCssEnabled: next });
      panel.announce(
        next
          ? 'Simulador Sem CSS ativado (ordem semântica pura).'
          : 'Estilos CSS restaurados na página.',
      );
    },
    onRunSkipLinkCheck: () => {
      panel.setSkipLinkResult(verifySkipLinksLive(doc, win));
    },
    onRunTolerantFormatTest: () => {
      panel.setTolerantFormatResult(runTolerantFormatTest(doc, win));
    },
    onClearSessionTimers: () => {
      sessionTimerDetector.clear();
    },
    onCycleTextExpansionRtl: () => {
      const cycle: TextExpansionRtlMode[] = ['off', 'expand-35', 'rtl', 'both'];
      const currentIdx = cycle.indexOf(textExpansionRtl.getMode());
      const nextMode = cycle[(currentIdx + 1) % cycle.length];
      const result = textExpansionRtl.apply(nextMode);
      panel.setToolbarState({ textExpansionRtlMode: nextMode });
      panel.announce(
        nextMode === 'off'
          ? 'Simulador +35% / RTL desativado.'
          : `${TEXT_EXPANSION_RTL_LABELS[nextMode]} ativo (${result.modifiedTextNodes} texto(s) expandido(s), ${result.overflowElements.length} possível(is) corte(s)).`,
      );
      if (latestReport) panel.render(latestReport);
    },
    onRunQuickMatrix: () => {
      if (!latestReport) return;
      const base = baselineUnSimulatedReport ?? latestReport;
      const wasWatching = spaWatcher.isEnabled();
      if (wasWatching) spaWatcher.setEnabled(false);
      panel.announce(
        'Executando matriz rápida (320px, 200%, 1.4.12, Alto Contraste, Dark Mode)...',
      );
      void runQuickPreferenceMatrix(
        base,
        async (modeId) => {
          viewportSimulator.apply('none');
          textZoom.reset();
          textSpacing.reset();
          visionSimulator.apply('none');
          if (modeId === 'mobile-320') {
            viewportSimulator.apply('mobile-320');
          } else if (modeId === 'text-200') {
            textZoom.apply();
          } else if (modeId === 'spacing-1412') {
            textSpacing.apply();
          } else if (modeId === 'forced-colors') {
            visionSimulator.apply('high-contrast');
          } else if (modeId === 'dark-mode') {
            visionSimulator.apply('dark-mode');
          }
          return runAccessibilityAuditAsync(doc, win, {
            includeAAA,
            profile: activeProfile,
            scopeRoot: activeScopeRoot,
          });
        },
        () => {
          viewportSimulator.apply('none');
          textZoom.reset();
          textSpacing.reset();
          visionSimulator.apply('none');
          if (wasWatching) spaWatcher.setEnabled(true);
        },
      ).then((matrixReport) => {
        if (!isDisposed) {
          panel.setQuickMatrixResult(matrixReport);
        }
      });
    },
    onTogglePicker: () => {
      if (elementPicker.isActive()) {
        elementPicker.stop();
        panel.setToolbarState({ pickerActive: false });
        panel.announce('Modo inspetor cancelado.');
        return;
      }
      panel.setToolbarState({ pickerActive: true });
      panel.announce('Modo inspetor ativo: clique em um elemento da página.');
      elementPicker.start(
        (summary) => {
          panel.setToolbarState({ pickerActive: false });
          panel.setInspectedElement(summary);
          overlay.focusElement(summary.elementRef, summary.box);
        },
        () => {
          panel.setToolbarState({ pickerActive: false });
          panel.announce('Modo inspetor cancelado.');
        },
      );
    },
    onToggleFocusTracker: () => {
      const next = !focusTracker.isEnabled();
      focusTracker.setEnabled(next);
      panel.setToolbarState({ focusTrackerEnabled: next });
      panel.announce(
        next ? 'Rastreador de foco ao vivo ativado.' : 'Rastreador de foco ao vivo desativado.',
      );
    },
    onToggleTextSpacing: () => {
      if (textSpacing.isActive()) {
        textSpacing.reset();
        overlay.highlightClippedElements([]);
        panel.setToolbarState({ textSpacingEnabled: false, clippedCount: 0 });
        panel.announce('Simulação de espaçamento de texto desativada.');
        return;
      }
      const clipped = textSpacing.apply();
      overlay.highlightClippedElements(clipped);
      panel.setToolbarState({ textSpacingEnabled: true, clippedCount: clipped.length });
      panel.announce(
        clipped.length > 0
          ? `Espaçamento WCAG 1.4.12 ativo: ${clipped.length} recorte(s) detectado(s).`
          : 'Espaçamento WCAG 1.4.12 ativo sem recortes detectados.',
      );
    },
    onToggleReducedMotion: () => {
      reducedMotionEnabled = !reducedMotionEnabled;
      visionSimulator.setReducedMotionPreview(reducedMotionEnabled);
      panel.setToolbarState({ reducedMotionEnabled });
      if (reducedMotionEnabled) {
        const res = auditReducedMotionCompliance(doc, win);
        panel.setReducedMotionResult(res);
        panel.announce(
          res.passed
            ? 'Prévia de redução de movimento ativada sem animações longas restantes.'
            : `Prévia de redução de movimento ativada: ${res.violations.length} animação(ões) ainda ativa(s).`,
        );
      } else {
        panel.setReducedMotionResult(null);
        panel.announce('Prévia de redução de movimento desativada.');
      }
    },
    onToggleSpaWatch: () => {
      const next = !spaWatcher.isEnabled();
      spaWatcher.setEnabled(next);
      spaRouteMonitor.setEnabled(next);
      panel.setToolbarState({ spaWatchEnabled: next });
      panel.announce(
        next
          ? 'Revalidação automática e monitor de rota SPA ativados.'
          : 'Revalidação automática de SPA desativada.',
      );
    },
    onToggleColorPreview: (element, ruleId, suggestedHex) => {
      const active = colorPreview.togglePreview(element, ruleId, suggestedHex);
      if (latestReport) {
        panel.render(latestReport);
      }
      panel.announce(
        active ? `Cor sugerida ${suggestedHex} aplicada para teste.` : 'Cor original restaurada.',
      );
    },
    isColorPreviewActive: (element, ruleId) => colorPreview.isPreviewActive(element, ruleId),
    onScopeChange: (element) => {
      activeScopeRoot = element || undefined;
      void revalidate();
    },
    onToggleMagnifier: () => {
      const next = !magnifier.isEnabled();
      magnifier.setEnabled(next);
      panel.setToolbarState({ magnifierEnabled: next });
      panel.announce(next ? 'Lupa de tela 2× ativada.' : 'Lupa de tela desativada.');
    },
    onToggleVoiceControl: () => {
      const next = !voiceControl.isEnabled();
      voiceControl.setEnabled(next);
      panel.setToolbarState({ voiceControlEnabled: next });
      panel.announce(
        next
          ? 'Simulador de Controle por Voz ativado.'
          : 'Simulador de Controle por Voz desativado.',
      );
    },
    onToggleScreenCurtain: () => {
      const next = !screenCurtain.isEnabled();
      screenCurtain.setEnabled(next);
      panel.setToolbarState({ screenCurtainEnabled: next });
      panel.announce(
        next ? 'Cortina de Tela ativada (navegue com Tab).' : 'Cortina de Tela desativada.',
      );
    },
    onToggleMotorTremor: () => {
      const next = !motorTremor.isEnabled();
      motorTremor.setEnabled(next);
      panel.setToolbarState({ motorTremorEnabled: next });
      panel.announce(
        next ? 'Simulador de Tremor Motor ativado.' : 'Simulador de Tremor Motor desativado.',
      );
    },
    onToggleLiveRegionInspector: () => {
      const next = !liveRegionInspector.isEnabled();
      liveRegionInspector.setEnabled(next);
      panel.setToolbarState({ liveRegionInspectorEnabled: next });
      panel.announce(
        next ? 'Monitor de regiões aria-live ativado.' : 'Monitor de regiões aria-live desativado.',
      );
    },
    onToggleNarrator: () => {
      const next = narrator.toggle();
      panel.setToolbarState({ narratorEnabled: next });
      panel.announce(
        next ? 'Narrador integrado ativado (Speech Viewer).' : 'Narrador integrado desativado.',
      );
    },
    onToggleTextZoom: () => {
      if (textZoom.isActive()) {
        textZoom.reset();
        overlay.highlightClippedElements([]);
        panel.setToolbarState({ textZoomEnabled: false, textZoomClippedCount: 0 });
        panel.announce('Zoom de texto 200% desativado.');
        return;
      }
      const clipped = textZoom.apply();
      overlay.highlightClippedElements(clipped);
      panel.setToolbarState({ textZoomEnabled: true, textZoomClippedCount: clipped.length });
      panel.announce(
        clipped.length > 0
          ? `Texto 200% (WCAG 1.4.4) ativo: ${clipped.length} recorte(s) detectado(s).`
          : 'Texto 200% (WCAG 1.4.4) ativo sem recortes detectados.',
      );
    },
    onToggleForcedColors: () => {
      forcedColorsEnabled = !forcedColorsEnabled;
      const nextMode = forcedColorsEnabled ? 'forced-colors' : 'none';
      visionSimulator.apply(nextMode);
      panel.setToolbarState({ forcedColorsEnabled, visionMode: nextMode });
      panel.announce(
        forcedColorsEnabled
          ? 'Simulação de Alto Contraste (Forced Colors) ativada.'
          : 'Simulação de Alto Contraste desativada.',
      );
    },
    onSpeakElement: (element) => {
      narrator.speakFromElement(element);
      panel.setToolbarState({ narratorEnabled: true });
      panel.announce(`Lendo elemento no narrador: ${narrator.getLatestAnnouncement()}`);
    },
    onPrepareWindowsNarrator: (element) => {
      narrator.prepareForWindowsNarrator(
        element,
        () => panel.setMinimized(true),
        () => panel.setMinimized(false),
      );
    },
    onApplyHtmlEdit: (issueId, element, html, options) => {
      const wasWatching = spaWatcher.isEnabled();
      if (wasWatching) spaWatcher.setEnabled(false);
      try {
        const result = htmlPreview.applyHtmlEdit(issueId, element, html);
        if (!options?.silent && result.ok && latestReport) {
          if (result.primaryElement) {
            overlay.scrollElementIntoViewClean(result.primaryElement);
            if (
              result.mode === 'css' &&
              /:focus/i.test(html) &&
              typeof (result.primaryElement as HTMLElement).focus === 'function'
            ) {
              (result.primaryElement as HTMLElement).focus({ preventScroll: true });
            }
          }
          panel.announce(
            result.mode === 'css'
              ? 'CSS aplicado temporariamente na página.'
              : 'HTML editado aplicado temporariamente na página.',
          );
        }
        return result;
      } finally {
        if (wasWatching) spaWatcher.setEnabled(true);
      }
    },
    onRestoreHtmlEdit: (issueId) => {
      const wasWatching = spaWatcher.isEnabled();
      if (wasWatching) spaWatcher.setEnabled(false);
      try {
        if (htmlPreview.restoreEdit(issueId) && latestReport) {
          panel.render(latestReport);
          panel.announce('Elemento HTML original restaurado.');
        }
      } finally {
        if (wasWatching) spaWatcher.setEnabled(true);
      }
    },
    onRestoreAllHtmlEdits: () => {
      const wasWatching = spaWatcher.isEnabled();
      if (wasWatching) spaWatcher.setEnabled(false);
      try {
        htmlPreview.restoreAll();
        if (latestReport) {
          panel.render(latestReport);
        }
        panel.announce('Todas as prévias HTML foram restauradas ao original.');
      } finally {
        if (wasWatching) spaWatcher.setEnabled(true);
      }
    },
    canUndoHtmlEdit: () => htmlPreview.canUndo(),
    canRedoHtmlEdit: () => htmlPreview.canRedo(),
    onUndoHtmlEdit: () => {
      const wasWatching = spaWatcher.isEnabled();
      if (wasWatching) spaWatcher.setEnabled(false);
      try {
        return htmlPreview.undoLastEdit();
      } finally {
        if (wasWatching) spaWatcher.setEnabled(true);
      }
    },
    onRedoHtmlEdit: () => {
      const wasWatching = spaWatcher.isEnabled();
      if (wasWatching) spaWatcher.setEnabled(false);
      try {
        return htmlPreview.redoLastEdit();
      } finally {
        if (wasWatching) spaWatcher.setEnabled(true);
      }
    },
    onHoldCompareOriginal: (holding) => {
      const wasWatching = spaWatcher.isEnabled();
      if (wasWatching) spaWatcher.setEnabled(false);
      try {
        if (holding) {
          htmlPreview.suspendAllForComparison();
          colorPreview.suspendAllForComparison();
          overlay.setComparisonCleanView(true);
        } else {
          htmlPreview.resumeSuspendedEdits();
          colorPreview.resumeSuspendedPreviews();
          overlay.setComparisonCleanView(false);
        }
      } finally {
        if (wasWatching) spaWatcher.setEnabled(true);
      }
    },
    isHtmlEditActive: (issueId) => htmlPreview.isEditActive(issueId),
    getActiveHtmlEditsCount: () => htmlPreview.getActiveCount(),
    getActiveHtmlEdits: () => htmlPreview.listActiveEdits(),
    onVerifyRuleOnElement: (ruleId, element) =>
      verifySingleRuleOnElement(doc, win, ruleId, element, { profile: activeProfile }),
    onToggleKeyboardRecorder: () => {
      if (keyboardRecorder.isRecording()) {
        keyboardRecorder.stop();
        panel.announce(
          `Gravação de teclado parada com ${keyboardRecorder.getSteps().length} passo(s).`,
        );
      } else {
        keyboardRecorder.start();
        panel.announce('Gravação de teclado iniciada. Navegue na página com Tab/Enter/Escape.');
      }
    },
    onToggleKeyboardSmoke: () => {
      const next = !keyboardSmoke.isEnabled();
      keyboardSmoke.setEnabled(next);
      panel.setToolbarState({ keyboardSmokeEnabled: next });
      panel.announce(
        next ? 'Passeio guiado de teclado ativado.' : 'Passeio guiado de teclado desativado.',
      );
    },
    onToggleJourneyAccumulator: () => {
      journeyAccumulating = !journeyAccumulating;
      if (journeyAccumulating && latestReport) {
        const summary = journeyAccumulator.addScreen(latestReport);
        panel.setJourneySummary(summary);
      }
      panel.setToolbarState({ journeyAccumulating });
      panel.announce(
        journeyAccumulating
          ? 'Acumulador de jornada ativado: cada rota visitada será adicionada.'
          : 'Acumulador de jornada pausado.',
      );
    },
    onExportJourneyHtml: () => {
      triggerReportDownload(
        'jornada-acessibilidade.html',
        journeyAccumulator.serializeToHtml(),
        'text/html;charset=utf-8',
        doc,
      );
    },
    onExportJourneyJson: () => {
      triggerReportDownload(
        'jornada-acessibilidade.json',
        journeyAccumulator.serializeToJson(),
        'application/json',
        doc,
      );
    },
    onClearJourney: () => {
      journeyAccumulator.clear();
      panel.setJourneySummary(null);
      panel.announce('Telas da jornada limpas.');
    },
    onClearRuntimeHealth: () => {
      runtimeMonitor.reset();
      panel.announce('Alertas de runtime limpos.');
    },
    onRunSimulatorDiff: () => {
      const base = baselineUnSimulatedReport ?? latestReport;
      if (!base) {
        return;
      }
      const simLabel =
        viewportSimulator.getMode() !== 'none'
          ? viewportSimulator.getMode()
          : textZoom.isActive()
            ? 'Texto 200%'
            : textSpacing.isActive()
              ? 'Espaçamento 1.4.12'
              : forcedColorsEnabled
                ? 'Alto Contraste'
                : 'Simulador';
      void revalidate().then((simReport) => {
        const diff = computeSimulatorStateDiff(base, simReport, simLabel);
        panel.setSimulatorDiffResult(diff);
        panel.announce(`Diferença em ${simLabel}: ${diff.newIssues.length} problema(s) novo(s).`);
      });
    },
    onClearKeyboardRecording: () => {
      keyboardRecorder.clear();
      panel.announce('Jornada de teclado gravada limpa.');
    },
    getKeyboardRecordingSpec: () =>
      generatePlaywrightJourneySpec(keyboardRecorder.getSteps(), {
        url: win.location?.href || 'about:blank',
        includeA11yCheck: true,
      }),
    onAuditAttachments: () => {
      const discovered = discoverPageAttachmentsAndMedia(doc, win.location?.href || 'about:blank');
      panel.announce(
        `Verificando ${discovered.attachments.length} anexo(s) e ${discovered.mediaElements.length} elemento(s) de mídia...`,
      );
      void auditDiscoveredAttachmentsInBrowser(discovered).then((summary) => {
        panel.setAttachmentsAuditSummary(summary);
        panel.announce(
          `Anexos verificados: ${summary.items.length} anexo(s), ${summary.totalErrors} erro(s), ${summary.blockedCount} bloqueado(s).`,
        );
      });
    },
    onToggleIncludeAaa: (nextAaa) => {
      includeAAA = nextAaa;
      panel.setToolbarState({ includeAAA: nextAaa });
      void revalidate();
    },
    onProfileChange: (nextProfile) => {
      activeProfile = nextProfile;
      if (nextProfile === 'wcag22-aaa') {
        includeAAA = true;
        panel.setToolbarState({ includeAAA: true });
      }
      void revalidate();
    },
    onResetAllSimulators: () => {
      noCssSimulator.setEnabled(false);
      textExpansionRtl.reset();
      panel.setToolbarState({ noCssEnabled: false, textExpansionRtlMode: 'off' });
      resetSimulatorsState(false);
    },
    onApplyValidationPreset: (presetId) => {
      resetSimulatorsState(true);
      if (presetId === 'keyboard') {
        visibilityState = {
          ...visibilityState,
          showKeyboardOrder: true,
          showTargetAreas: true,
        };
        focusTracker.setEnabled(true);
        keyboardOnlyEnabled = true;
        visionSimulator.setKeyboardOnlyMode(true);
        if (latestReport) {
          overlay.render(latestReport, visibilityState);
        }
        panel.setToolbarState({
          visibilityState: { ...visibilityState },
          focusTrackerEnabled: true,
          keyboardOnlyEnabled: true,
        });
        panel.announce('Pacote de Teste de Teclado ativado.');
        return;
      }
      if (presetId === 'low-vision') {
        const spacingClips = textSpacing.isActive()
          ? textSpacing.findClippedTextElements()
          : textSpacing.apply();
        const zoomClips = textZoom.isActive()
          ? textZoom.findClippedTextElements()
          : textZoom.apply();
        const vpOutcome = viewportSimulator.apply('mobile-320');
        overlay.highlightClippedElements([
          ...spacingClips,
          ...zoomClips,
          ...vpOutcome.overflowCulprits,
        ]);
        panel.setToolbarState({
          textSpacingEnabled: true,
          clippedCount: spacingClips.length,
          textZoomEnabled: true,
          textZoomClippedCount: zoomClips.length,
          viewportMode: 'mobile-320',
        });
        panel.announce('Pacote de Baixa Visão (Texto 200%, 1.4.12 e 320px) ativado.');
        return;
      }
      if (presetId === 'screen-reader') {
        visibilityState = {
          ...visibilityState,
          showLandmarksAndHeadings: true,
        };
        liveRegionInspector.setEnabled(true);
        if (!narrator.isEnabled()) {
          narrator.toggle();
        }
        if (latestReport) {
          overlay.render(latestReport, visibilityState);
        }
        panel.setToolbarState({
          visibilityState: { ...visibilityState },
          liveRegionInspectorEnabled: true,
          narratorEnabled: true,
        });
        panel.announce('Pacote de Leitor de Tela ativado.');
        return;
      }
      panel.announce('Pacote de Revisão de Conteúdo ativado.');
    },
  });

  function resetSimulatorsState(silent: boolean): void {
    visionSimulator.apply('none');
    visionSimulator.setKeyboardOnlyMode(false);
    visionSimulator.setReducedMotionPreview(false);
    viewportSimulator.apply('none');
    focusTracker.setEnabled(false);
    textSpacing.reset();
    textZoom.reset();
    overlay.highlightClippedElements([]);
    magnifier.setEnabled(false);
    voiceControl.setEnabled(false);
    screenCurtain.setEnabled(false);
    motorTremor.setEnabled(false);
    liveRegionInspector.setEnabled(false);
    if (narrator.isEnabled()) {
      narrator.toggle();
    }
    spaWatcher.setEnabled(false);
    spaRouteMonitor.setEnabled(false);
    if (keyboardRecorder.isRecording()) {
      keyboardRecorder.stop();
    }
    keyboardOnlyEnabled = false;
    reducedMotionEnabled = false;
    forcedColorsEnabled = false;
    visibilityState = { ...DEFAULT_OVERLAY_VISIBILITY };
    if (latestReport) {
      overlay.render(latestReport, visibilityState);
    }
    panel.setToolbarState({
      visibilityState: { ...DEFAULT_OVERLAY_VISIBILITY },
      visionMode: 'none',
      viewportMode: 'none',
      keyboardOnlyEnabled: false,
      reducedMotionEnabled: false,
      focusTrackerEnabled: false,
      textSpacingEnabled: false,
      clippedCount: 0,
      textZoomEnabled: false,
      textZoomClippedCount: 0,
      forcedColorsEnabled: false,
      spaWatchEnabled: false,
      magnifierEnabled: false,
      voiceControlEnabled: false,
      screenCurtainEnabled: false,
      motorTremorEnabled: false,
      liveRegionInspectorEnabled: false,
      narratorEnabled: false,
      keyboardRecorderEnabled: false,
    });
    if (!silent) {
      panel.announce('Todos os simuladores e camadas visuais foram desativados.');
    }
  }

  overlay.setIssueOverlayCallbacks({
    onSelectIssue: (issueId) => panel.focusIssueInPanel(issueId),
    canQuickFixIssue: (issue) => hasAutoFixCandidate(issue),
    isIssueFixed: (issueId) => htmlPreview.isEditActive(issueId),
    onQuickFixIssue: (issue) => panel.quickFixIssue(issue),
  });

  win.addEventListener('scroll', onScroll, true);
  win.addEventListener('resize', onResize);

  (doc.body || doc.documentElement).appendChild(host);
  panel.renderLoading();
  void revalidate();

  win.__wcagAuditorHandle = {
    teardown,
    revalidate,
    setScopeElement: (el) => {
      activeScopeRoot = el || undefined;
      void revalidate();
    },
  };
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  toggleAccessibilityAuditor(document, window);
}
