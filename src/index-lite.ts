import { preloadBackgroundImageSamples } from './analyzers/background-image-sampler';
import { runCoreAccessibilityAudit } from './analyzers/core-audit-runner';
import { formatDisabilityImpactBadgeText } from './analyzers/disability-impact-metadata';
import { AUDITOR_HOST_ID, AuditReport, OverlayVisibilityState } from './types/audit';
import { VisualOverlayRenderer } from './ui/overlay-renderer';

const LITE_STYLES =
  ':host{all:initial;font-family:system-ui,-apple-system,sans-serif;color:#0f172a;font-size:12px;line-height:1.4}' +
  '*{box-sizing:border-box}' +
  '.overlay-viewport{position:fixed;top:0;left:0;width:100vw;height:100vh;overflow:visible;pointer-events:none;z-index:2147483640}' +
  '.overlay-canvas,.overlay-layer{position:absolute;top:0;left:0;width:1px;height:1px;overflow:visible;pointer-events:none}' +
  '.overlay-svg{position:absolute;top:0;left:0;overflow:visible;pointer-events:none}' +
  '.tab-badge{position:absolute;min-width:20px;height:20px;padding:0 4px;border-radius:999px;background:#1d4ed8;color:#fff;font-size:10px;font-weight:800;display:inline-flex;align-items:center;justify-content:center;border:2px solid #fff;transform:translate(-50%,-50%)}' +
  '.tab-badge-anomaly{background:#b91c1c}' +
  '.issue-box{position:absolute;border:2px dashed #dc2626;background:rgba(220,38,38,.08);border-radius:3px}' +
  '.issue-box-warning{border-color:#d97706;background:rgba(217,119,6,.08)}' +
  '.issue-tag{position:absolute;top:-16px;left:-2px;background:#b91c1c;color:#fff;font-size:9px;font-weight:700;padding:1px 4px;border-radius:3px;white-space:nowrap}' +
  '.issue-box-warning .issue-tag{background:#b45309}' +
  '.spotlight-ring{position:absolute;border:4px solid #2563eb;background:rgba(37,99,235,.14);border-radius:4px}' +
  '.lite-panel{position:fixed;top:14px;right:14px;width:410px;max-width:calc(100vw - 28px);max-height:calc(100vh - 28px);background:#fff;border:1px solid #cbd5e1;border-radius:8px;box-shadow:0 10px 28px rgba(15,23,42,.28);display:flex;flex-direction:column;pointer-events:auto;z-index:2147483647;overflow:hidden}' +
  '.lite-hdr{background:#0f172a;color:#fff;padding:10px 12px;display:flex;justify-content:space-between;align-items:center;gap:8px}' +
  '.lite-hdr h2{margin:0;font-size:13px;font-weight:800}' +
  '.lite-bar{padding:8px 12px;background:#f8fafc;border-bottom:1px solid #e2e8f0;display:flex;flex-wrap:wrap;gap:6px;align-items:center}' +
  '.lite-status{padding:8px 12px;font-weight:700;border-bottom:1px solid #e2e8f0}' +
  '.lite-status.pass{background:#dcfce7;color:#166534}.lite-status.fail{background:#fee2e2;color:#991b1b}' +
  '.lite-btn{background:#fff;color:#0f172a;border:1px solid #94a3b8;border-radius:5px;padding:3px 8px;font-size:11px;font-weight:700;cursor:pointer}' +
  '.lite-btn.primary{background:#1d4ed8;color:#fff;border-color:#1e40af}' +
  '.lite-list{overflow-y:auto;padding:10px 12px;display:flex;flex-direction:column;gap:7px;flex:1}' +
  '.lite-card{border:1px solid #cbd5e1;border-left:4px solid #dc2626;border-radius:5px;padding:8px;background:#fff;text-align:left;cursor:pointer}' +
  '.lite-card.warn{border-left-color:#d97706}' +
  '.lite-meta{font-size:10px;font-weight:700;color:#334155;margin-bottom:3px}' +
  '.lite-title{font-weight:700;color:#0f172a;margin-bottom:2px}' +
  '.lite-sel{font-family:monospace;font-size:10px;color:#475569;word-break:break-all}';

declare global {
  interface Window {
    __wcagAuditorLiteTeardown?: () => void;
  }
}

function downloadJson(doc: Document, report: AuditReport): void {
  const clean = {
    url: report.url,
    pageTitle: report.pageTitle,
    auditedAtIso: report.auditedAtIso,
    summary: report.summary,
    issues: report.issues.map(({ elementRef: _r, ...rest }) => rest),
  };
  const blob = new Blob([JSON.stringify(clean, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = doc.createElement('a');
  a.href = url;
  a.download = `a11y-lite-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`;
  doc.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Versão compacta (Lite, ~50% menor que o bundle completo) do auditor WCAG 2.2 + eMAG.
 */
export function toggleLiteAuditor(doc: Document, win: Window): void {
  if (win.__wcagAuditorLiteTeardown) {
    win.__wcagAuditorLiteTeardown();
    return;
  }

  doc.getElementById(AUDITOR_HOST_ID)?.remove();
  const host = doc.createElement('div');
  host.id = AUDITOR_HOST_ID;
  host.style.cssText =
    'position:fixed;top:0;left:0;width:0;height:0;z-index:2147483647;pointer-events:none';
  const shadow = host.attachShadow({ mode: 'open' });
  const style = doc.createElement('style');
  style.textContent = LITE_STYLES;
  shadow.appendChild(style);

  const overlay = new VisualOverlayRenderer(doc, win, shadow);
  const visibility: OverlayVisibilityState = {
    showKeyboardOrder: false,
    showIssueHighlights: false,
    showScreenReaderBadges: false,
  };

  const panel = doc.createElement('aside');
  panel.className = 'lite-panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Validador WCAG Lite');

  const hdr = doc.createElement('div');
  hdr.className = 'lite-hdr';
  const title = doc.createElement('h2');
  title.textContent = 'WCAG 2.2 + eMAG Lite v7.0';
  const closeBtn = doc.createElement('button');
  closeBtn.className = 'lite-btn';
  closeBtn.type = 'button';
  closeBtn.textContent = '×';
  closeBtn.setAttribute('aria-label', 'Fechar validador Lite');
  hdr.append(title, closeBtn);

  const statusEl = doc.createElement('div');
  statusEl.className = 'lite-status';
  statusEl.textContent = 'Analisando acessibilidade...';

  const bar = doc.createElement('div');
  bar.className = 'lite-bar';
  const revalBtn = doc.createElement('button');
  revalBtn.className = 'lite-btn primary';
  revalBtn.type = 'button';
  revalBtn.textContent = 'Revalidar';
  const tabBtn = doc.createElement('button');
  tabBtn.className = 'lite-btn';
  tabBtn.type = 'button';
  tabBtn.textContent = 'Ordem Tab';
  const jsonBtn = doc.createElement('button');
  jsonBtn.className = 'lite-btn';
  jsonBtn.type = 'button';
  jsonBtn.textContent = 'JSON';
  bar.append(revalBtn, tabBtn, jsonBtn);

  const listEl = doc.createElement('div');
  listEl.className = 'lite-list';

  panel.append(hdr, statusEl, bar, listEl);
  shadow.appendChild(panel);
  (doc.body || doc.documentElement).appendChild(host);

  let latest: AuditReport | undefined;
  let disposed = false;

  const renderReport = (report: AuditReport): void => {
    latest = report;
    overlay.render(report, visibility);
    const score = report.summary.accessibilityScore;
    statusEl.className = `lite-status ${report.summary.errorCount === 0 ? 'pass' : 'fail'}`;
    statusEl.textContent =
      `${report.summary.errorCount} erro(s) · ${report.summary.warningCount} aviso(s)` +
      (score ? ` · Nota ${score.score}/100 (${score.grade})` : '');

    listEl.innerHTML = '';
    if (report.issues.length === 0) {
      const ok = doc.createElement('div');
      ok.textContent = 'Nenhum problema detectado nas regras automatizadas.';
      listEl.appendChild(ok);
      return;
    }

    for (const issue of report.issues) {
      const card = doc.createElement('button');
      card.type = 'button';
      card.className = `lite-card ${issue.severity === 'warning' ? 'warn' : ''}`;
      card.addEventListener('click', () => overlay.focusElement(issue.elementRef, issue.box));

      const meta = doc.createElement('div');
      meta.className = 'lite-meta';
      meta.textContent =
        `[${issue.severity === 'error' ? 'ERRO' : 'AVISO'}] ${issue.wcagCriterion} (${issue.wcagLevel})` +
        (issue.emagRecommendation
          ? ` · ${issue.emagRecommendation.split(' ').slice(0, 2).join(' ')}`
          : '');

      const cardTitle = doc.createElement('div');
      cardTitle.className = 'lite-title';
      cardTitle.textContent = issue.title;

      const impactEl = doc.createElement('div');
      impactEl.className = 'lite-meta';
      if (issue.affectedDisabilities && issue.affectedDisabilities.length > 0) {
        impactEl.textContent = issue.affectedDisabilities
          .map((d) => formatDisabilityImpactBadgeText(d, 'pt-BR'))
          .join(' · ');
      }

      const rec = doc.createElement('div');
      rec.textContent = issue.recommendation;

      const sel = doc.createElement('div');
      sel.className = 'lite-sel';
      sel.textContent = issue.selector;

      card.append(meta, cardTitle);
      if (impactEl.textContent) {
        card.appendChild(impactEl);
      }
      card.append(rec, sel);
      listEl.appendChild(card);
    }
  };

  const runAudit = async (): Promise<void> => {
    const lookup = await preloadBackgroundImageSamples(doc, win);
    if (disposed) {
      return;
    }
    renderReport(runCoreAccessibilityAudit(doc, win, lookup));
  };

  const onScroll = (): void => overlay.syncScrollOffset();
  const teardown = (): void => {
    disposed = true;
    win.removeEventListener('scroll', onScroll, true);
    host.remove();
    delete win.__wcagAuditorLiteTeardown;
  };

  closeBtn.addEventListener('click', teardown);
  revalBtn.addEventListener('click', () => void runAudit());
  tabBtn.addEventListener('click', () => {
    visibility.showKeyboardOrder = !visibility.showKeyboardOrder;
    if (latest) {
      overlay.render(latest, visibility);
    }
  });
  jsonBtn.addEventListener('click', () => {
    if (latest) {
      downloadJson(doc, latest);
    }
  });

  win.addEventListener('scroll', onScroll, true);
  win.__wcagAuditorLiteTeardown = teardown;
  void runAudit();
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  toggleLiteAuditor(document, window);
}
