import { runAccessibilityAuditAsync } from './analyzers/audit-runner';
import { AUDITOR_HOST_ID, AuditReport, OverlayVisibilityState } from './types/audit';
import { VisualOverlayRenderer } from './ui/overlay-renderer';
import { AuditorPanelRenderer } from './ui/panel-renderer';
import { AUDITOR_SHADOW_STYLES } from './ui/styles';
import { VisionSimulatorController } from './ui/vision-simulator';

interface ActiveAuditorHandle {
  teardown: () => void;
  revalidate: () => Promise<AuditReport>;
}

declare global {
  interface Window {
    __wcagAuditorHandle?: ActiveAuditorHandle;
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

  let visibilityState: OverlayVisibilityState = {
    showKeyboardOrder: true,
    showIssueHighlights: true,
    showScreenReaderBadges: false,
    showLandmarksAndHeadings: false,
  };

  const overlay = new VisualOverlayRenderer(doc, win, shadowRoot);
  const visionSimulator = new VisionSimulatorController(doc);
  let latestReport: AuditReport | undefined;
  let auditGeneration = 0;
  let isDisposed = false;

  const revalidate = async (): Promise<AuditReport> => {
    const currentGen = ++auditGeneration;
    const report = await runAccessibilityAuditAsync(doc, win);
    if (isDisposed || currentGen !== auditGeneration) {
      return report;
    }
    latestReport = report;
    overlay.render(latestReport, visibilityState);
    panel.render(latestReport);
    return latestReport;
  };

  const onScroll = (): void => overlay.syncScrollOffset();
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
  });

  win.addEventListener('scroll', onScroll, true);
  win.addEventListener('resize', onResize);

  (doc.body || doc.documentElement).appendChild(host);
  panel.renderLoading();
  void revalidate();

  win.__wcagAuditorHandle = { teardown, revalidate };
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  toggleAccessibilityAuditor(document, window);
}
