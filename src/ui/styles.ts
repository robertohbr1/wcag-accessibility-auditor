/**
 * Estilos encapsulados no Shadow DOM do validador para evitar conflito com o CSS do site auditado.
 */
export const AUDITOR_SHADOW_STYLES =
  ':host{all:initial;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#0f172a;font-size:13px;line-height:1.45}' +
  '*{box-sizing:border-box}' +
  '.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}' +
  '.overlay-viewport{position:fixed;top:0;left:0;width:100vw;height:100vh;overflow:visible;pointer-events:none;z-index:2147483640}' +
  '.overlay-canvas,.overlay-layer{position:absolute;top:0;left:0;width:1px;height:1px;overflow:visible;pointer-events:none}' +
  '.overlay-svg{position:absolute;top:0;left:0;overflow:visible;pointer-events:none}' +
  '.tab-badge{position:absolute;min-width:22px;height:22px;padding:0 5px;border-radius:999px;background:#1d4ed8;color:#fff;font-size:11px;font-weight:800;display:inline-flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 2px 6px rgba(15,23,42,.4);transform:translate(-50%,-50%)}' +
  '.tab-badge-anomaly{background:#b91c1c}' +
  '.issue-box{position:absolute;border:2px dashed #dc2626;background:rgba(220,38,38,.08);border-radius:3px}' +
  '.issue-box-warning{border-color:#d97706;background:rgba(217,119,6,.08)}' +
  '.issue-box-passed{border-color:#16a34a;background:rgba(22,163,74,.08)}' +
  '.issue-box-passed .issue-tag{background:#166534}' +
  '.issue-tag{position:absolute;top:-19px;left:-2px;background:#b91c1c;color:#fff;font-size:10px;font-weight:700;padding:2px 6px;border-radius:3px;white-space:nowrap;border:none;cursor:pointer;pointer-events:auto;font-family:inherit;line-height:1.2}' +
  '.issue-tag:hover,.issue-tag:focus-visible{filter:brightness(1.12);outline:2px solid #fff;outline-offset:1px}' +
  '.issue-box-warning .issue-tag{background:#b45309}' +
  '.overlay-popover-viewport{position:fixed;inset:0;pointer-events:none;z-index:2147483647}' +
  '.overlay-popover{position:fixed;z-index:2147483647;width:290px;max-width:calc(100vw - 24px);background:#fff;color:#0f172a;border:1px solid #64748b;border-radius:8px;padding:10px;box-shadow:0 12px 28px rgba(15,23,42,.36);pointer-events:auto;display:flex;flex-direction:column;gap:6px;font-size:11px}' +
  '.overlay-popover-header{display:flex;align-items:center;justify-content:space-between;gap:6px}' +
  '.overlay-popover-actions{display:flex;align-items:center;gap:6px;flex-wrap:wrap}' +
  '.sr-badge{position:absolute;max-width:240px;padding:2px 6px;border-radius:4px;background:#0f766e;color:#fff;font-size:10px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;border:1px solid #fff;box-shadow:0 2px 5px rgba(0,0,0,.25)}' +
  '.sr-badge-error{background:#991b1b}' +
  '.landmark-box{position:absolute;border:2px solid #0284c7;background:rgba(2,132,199,.05);border-radius:3px}' +
  '.landmark-tag{position:absolute;top:-17px;left:0;background:#0369a1;color:#fff;font-size:10px;font-weight:700;padding:1px 5px;border-radius:3px;white-space:nowrap}' +
  '.heading-box{position:absolute;border:2px dotted #7c3aed;background:rgba(124,58,237,.05);border-radius:3px}' +
  '.heading-tag{position:absolute;top:-17px;right:0;background:#6d28d9;color:#fff;font-size:10px;font-weight:800;padding:1px 5px;border-radius:3px;white-space:nowrap}' +
  '.spotlight-ring{position:absolute;border:4px solid #2563eb;background:rgba(37,99,235,.14);border-radius:4px;box-shadow:0 0 0 4px rgba(255,255,255,.9)}' +
  '.hover-box{position:absolute;border:2px solid #0891b2;background:rgba(8,145,178,.12);border-radius:3px}' +
  '.live-focus-ring{position:absolute;border:3px solid #9333ea;background:rgba(147,51,234,.1);border-radius:4px;box-shadow:0 0 0 3px rgba(255,255,255,.9)}' +
  '.clip-box{position:absolute;border:2px solid #ea580c;background:rgba(234,88,12,.1);border-radius:3px}' +
  '.clip-tag{position:absolute;top:-17px;left:0;background:#c2410c;color:#fff;font-size:10px;font-weight:700;padding:1px 5px;border-radius:3px;white-space:nowrap}' +
  '.auditor-hud-stack{position:fixed;bottom:14px;left:16px;display:flex;flex-direction:column-reverse;gap:8px;max-width:min(540px,calc(100vw - 32px));max-height:calc(100vh - 28px);pointer-events:none;z-index:2147483645}' +
  '.auditor-hud-stack.dock-left{left:auto;right:16px}' +
  '.auditor-hud-stack.dock-bottom{top:14px;bottom:auto;left:16px;right:auto;flex-direction:column}' +
  '.focus-live-hud{position:relative;max-width:min(520px,calc(100vw - 32px));background:#0f172a;color:#f8fafc;border:2px solid #9333ea;border-radius:8px;padding:8px 12px;box-shadow:0 10px 26px rgba(15,23,42,.42);pointer-events:auto;font-size:11px;display:flex;flex-direction:column;gap:4px}' +
  '.focus-hud-header{display:flex;align-items:center;gap:6px;flex-wrap:wrap}' +
  '.focus-hud-body{color:#e2e8f0;word-break:break-word}' +
  '.auditor-panel{position:fixed;top:16px;right:16px;width:470px;max-width:calc(100vw - 32px);max-height:calc(100vh - 32px);background:#fff;border:1px solid #cbd5e1;border-radius:10px;box-shadow:0 12px 32px rgba(15,23,42,.28);display:flex;flex-direction:column;pointer-events:auto;z-index:2147483646;overflow:hidden}' +
  '.auditor-panel.dock-left{right:auto;left:16px}' +
  '.auditor-panel.dock-bottom{top:auto;bottom:16px;right:16px;left:16px;width:auto;max-width:calc(100vw - 32px);max-height:52vh}' +
  '.auditor-panel.minimized{width:auto;max-height:none}' +
  '.panel-header{background:#0f172a;color:#fff;padding:8px 12px;display:flex;flex-direction:column;align-items:stretch;gap:6px}' +
  '.panel-title-group{display:flex;flex-direction:column;gap:2px;min-width:0}' +
  '.panel-title{font-size:13.5px;font-weight:800;margin:0;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
  '.panel-subtitle{font-size:11px;color:#cbd5e1;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
  '.header-actions{display:flex;align-items:center;flex-wrap:wrap;gap:6px}' +
  '.icon-btn{background:#1e293b;color:#fff;border:1px solid #475569;border-radius:6px;min-width:26px;min-height:26px;padding:4px 9px;font-size:12px;font-weight:700;cursor:pointer}' +
  '.icon-btn:hover{background:#334155}' +
  'button:focus-visible,a:focus-visible,select:focus-visible,input:focus-visible,textarea:focus-visible,[tabindex]:focus-visible{outline:2px solid #2563eb;outline-offset:2px}' +
  '.panel-body{display:flex;flex-direction:column;overflow-y:auto;overflow-x:hidden;scrollbar-width:thin;flex:1;min-height:0}' +
  '.status-strip{padding:9px 14px;font-size:12px;font-weight:700;border-bottom:1px solid #e2e8f0;flex-shrink:0}' +
  '.status-strip.pass{background:#dcfce7;color:#166534}' +
  '.status-strip.fail{background:#fee2e2;color:#991b1b}' +
  '.comparison-banner,.inspector-banner,.scope-banner{padding:8px 14px;background:#eff6ff;border-bottom:1px solid #bfdbfe;font-size:11px;color:#1e3a8a;display:flex;flex-direction:column;gap:5px;flex-shrink:0}' +
  '.inspector-banner{background:#f0fdfa;border-bottom-color:#99f6e4;color:#134e4a}' +
  '.scope-banner{background:#fefce8;border-bottom-color:#fde047;color:#713f12;flex-direction:row;align-items:center;justify-content:space-between;gap:8px}' +
  '.scope-banner-text{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
  '.comparison-banner.comparison-error{background:#fef2f2;border-bottom-color:#fecaca;color:#991b1b}' +
  '.comparison-header{display:flex;align-items:center;justify-content:space-between;gap:8px}' +
  '.comparison-metrics{display:flex;flex-wrap:wrap;gap:5px}' +
  '.toolbar{padding:10px 14px;background:#f8fafc;border-bottom:1px solid #e2e8f0;display:flex;flex-direction:column;gap:7px;max-height:55vh;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;flex:0 0 auto}' +
  '.auditor-panel.dock-bottom .toolbar{max-height:36vh}' +
  '.toolbar-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center}' +
  '.action-btn{background:#1d4ed8;color:#fff;border:1px solid #1e40af;border-radius:6px;min-height:26px;min-width:26px;padding:4px 10px;font-size:12px;font-weight:700;cursor:pointer}' +
  '.action-btn:hover{background:#1e40af}' +
  '.secondary-btn{background:#fff;color:#0f172a;border:1px solid #94a3b8;border-radius:6px;min-height:26px;min-width:26px;padding:4px 8px;font-size:11px;font-weight:700;cursor:pointer}' +
  '.secondary-btn:hover{background:#f1f5f9}' +
  '.toggle-label{display:inline-flex;align-items:center;gap:4px;font-size:11px;font-weight:600;color:#1e293b;cursor:pointer;background:#fff;border:1px solid #cbd5e1;border-radius:6px;min-height:26px;padding:3px 7px}' +
  '.tabs{display:flex;overflow-x:auto;scrollbar-width:thin;border-bottom:1px solid #cbd5e1;background:#f1f5f9}' +
  '.tab-btn{flex:0 0 auto;white-space:nowrap;border:none;background:transparent;min-height:32px;padding:7px 9px;font-size:11px;font-weight:700;color:#334155;cursor:pointer;border-bottom:3px solid transparent}' +
  '.tab-btn.active{color:#1d4ed8;background:#fff;border-bottom-color:#1d4ed8}' +
  '.filter-bar{padding:8px 14px;display:flex;gap:6px;flex-wrap:wrap;align-items:center;border-bottom:1px solid #e2e8f0;background:#fff;max-height:42vh;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;flex:0 0 auto}' +
  '.auditor-panel.dock-bottom .filter-bar{max-height:28vh}' +
  '.search-input{width:100%;border:1px solid #94a3b8;border-radius:6px;padding:5px 8px;font-size:12px;color:#0f172a;background:#fff;min-height:28px}' +
  '.muted-rules-bar{width:100%;display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding-top:2px}' +
  '.filter-pill{border:1px solid #cbd5e1;background:#f8fafc;color:#1e293b;border-radius:999px;min-height:26px;min-width:26px;padding:3px 9px;font-size:11px;font-weight:700;cursor:pointer}' +
  '.filter-pill.active{background:#0f172a;color:#fff;border-color:#0f172a}' +
  '.list-scroll{overflow-y:auto;padding:10px 14px;display:flex;flex-direction:column;gap:8px;flex:1 1 auto;min-height:200px}' +
  '.item-card{border:1px solid #cbd5e1;border-left:4px solid #64748b;border-radius:6px;padding:9px 10px;background:#fff;text-align:left;width:100%;transition:background .12s ease}' +
  'button.item-card{cursor:pointer}' +
  'button.item-card:hover{background:#f8fafc}' +
  '.item-card.severity-error{border-left-color:#dc2626}' +
  '.item-card.severity-warning{border-left-color:#d97706}' +
  '.item-card.severity-ok{border-left-color:#16a34a}' +
  '.card-focus-btn{all:unset;display:block;width:100%;cursor:pointer;text-align:left}' +
  '.card-focus-btn .card-title{text-decoration:underline;text-decoration-color:rgba(29,78,216,.38);text-underline-offset:2px}' +
  '.card-focus-btn:hover .card-title,.card-focus-btn:focus-visible .card-title{color:#1d4ed8;text-decoration-color:#1d4ed8}' +
  '.card-meta{display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:4px;font-size:11px;font-weight:700}' +
  '.card-meta-badges{display:inline-flex;align-items:center;gap:5px;flex-wrap:wrap}' +
  '.pill{padding:1px 6px;border-radius:4px;font-size:10px;font-weight:800}' +
  '.pill-error{background:#fee2e2;color:#991b1b}' +
  '.pill-warning{background:#fef3c7;color:#92400e}' +
  '.pill-ok{background:#dcfce7;color:#166534}' +
  '.pill-count{background:#e2e8f0;color:#0f172a}' +
  '.pill-placeholder{background:#e0e7ff;color:#3730a3}' +
  '.pill-hidden{background:#f3e8ff;color:#6b21a8}' +
  '.pill-lang{background:#dbeafe;color:#1e40af}' +
  '.lang-diff-box{margin:5px 0;border:1px solid #cbd5e1;border-radius:5px;overflow:hidden;font-size:11px}' +
  '.lang-row{padding:4px 7px;word-break:break-word}' +
  '.lang-row-current{background:#fef2f2;color:#7f1d1d}' +
  '.lang-row-suggested{background:#f0fdf4;color:#14532d;border-top:1px solid #dcfce7}' +
  '.vision-label{display:inline-flex;align-items:center;gap:6px;font-size:11px;font-weight:700;color:#1e293b}' +
  '.vision-select{border:1px solid #94a3b8;border-radius:6px;background:#fff;color:#0f172a;min-height:26px;padding:3px 6px;font-size:11px;font-weight:600}' +
  '.checklist-summary{display:flex;flex-wrap:wrap;gap:6px;padding:6px 8px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px}' +
  '.checklist-card{display:flex;flex-direction:column;gap:5px}' +
  '.status-btn-group{display:flex;flex-wrap:wrap;gap:4px}' +
  '.status-btn{border:1px solid #cbd5e1;background:#f8fafc;color:#1e293b;border-radius:5px;min-height:26px;min-width:34px;padding:3px 8px;font-size:11px;font-weight:700;cursor:pointer}' +
  '.status-btn.active{background:#0f172a;color:#fff;border-color:#0f172a}' +
  '.checklist-notes{width:100%;font-family:inherit;font-size:11px;padding:5px 7px;border:1px solid #cbd5e1;border-radius:5px;resize:vertical;color:#0f172a;background:#fff}' +
  '.card-title{font-weight:700;color:#0f172a;margin-bottom:3px;font-size:12px}' +
  '.card-desc{color:#334155;font-size:11px;margin-bottom:4px}' +
  '.card-snippet{display:block;background:#f8fafc;border:1px solid #e2e8f0;color:#0f172a;padding:3px 6px;border-radius:4px;font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:10px;word-break:break-all;margin:4px 0}' +
  '.card-code{display:block;background:#f1f5f9;color:#0f172a;padding:3px 6px;border-radius:4px;font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:10px;overflow-wrap:anywhere;word-break:break-word;max-width:100%}' +
  '.fix-preview{margin:5px 0;border:1px solid #cbd5e1;border-radius:5px;overflow:hidden;font-size:10px}' +
  '.fix-row{padding:3px 6px;word-break:break-all}' +
  '.fix-row code{font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:10px}' +
  '.fix-before{background:#fef2f2;color:#7f1d1d}' +
  '.fix-after{background:#f0fdf4;color:#14532d;border-top:1px solid #dcfce7}' +
  '.suggested-chip{display:flex;align-items:center;gap:4px;font-weight:700;color:#0f172a}' +
  '.color-swatch{display:inline-block;width:11px;height:11px;border:1px solid #475569;border-radius:2px;vertical-align:middle}' +
  '.card-footer{display:flex;flex-direction:column;align-items:stretch;gap:6px;margin-top:6px}' +
  '.card-footer-actions{display:flex;align-items:center;gap:5px;flex-wrap:wrap;min-width:0;max-width:100%}' +
  '.copy-btn{background:#fff;color:#0f172a;border:1px solid #94a3b8;border-radius:4px;min-height:24px;min-width:24px;padding:3px 8px;font-size:10px;font-weight:700;cursor:pointer}' +
  '.copy-btn:hover{background:#f1f5f9}' +
  '.active-preview-btn{background:#1e40af;color:#fff;border-color:#1e3a8a}' +
  '.active-preview-btn:hover{background:#1d4ed8}' +
  '.wcag-link{font-size:10px;font-weight:700;color:#1d4ed8;text-decoration:underline;white-space:nowrap}' +
  '.selector-chips{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}' +
  '.selector-chip{background:#f1f5f9;color:#0f172a;border:1px solid #cbd5e1;border-radius:4px;min-height:24px;min-width:24px;padding:3px 7px;font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:10px;cursor:pointer;word-break:break-all;text-align:left}' +
  '.selector-chip:hover{background:#e0e7ff;border-color:#93c5fd}' +
  '.empty-state{padding:20px;text-align:center;color:#475569;font-size:12px}' +
  '.target-area-box{position:absolute;border:2px dashed #16a34a;background:rgba(22,163,74,.08);border-radius:4px}' +
  '.target-area-aa{border-color:#d97706;background:rgba(217,119,6,.1)}' +
  '.target-area-small{border-color:#dc2626;background:rgba(220,38,38,.12)}' +
  '.target-area-tag{position:absolute;bottom:-16px;left:0;background:#166534;color:#fff;font-size:9px;font-weight:700;padding:1px 4px;border-radius:3px;white-space:nowrap}' +
  '.target-area-aa .target-area-tag{background:#b45309}' +
  '.target-area-small .target-area-tag{background:#991b1b}' +
  '.target-spacing-label{position:absolute;background:#dc2626;color:#fff;font-size:9px;font-weight:800;padding:1px 4px;border-radius:999px;transform:translate(-50%,-50%);white-space:nowrap;border:1px solid #fff}' +
  '.narrator-quick-nav{display:flex;flex-wrap:wrap;gap:4px;margin:4px 0}' +
  '.narrator-quick-chip{font-size:10px;padding:2px 6px}' +
  '.element-xray-box{margin-top:6px;padding:6px 8px;border:1px solid #cbd5e1;border-radius:6px;background:rgba(241,245,249,.65)}' +
  '.executive-checkup-banner{border-left:4px solid #2563eb;background:#eff6ff;color:#1e3a8a}' +
  '.pill-warn{background:#fef3c7;color:#92400e;border:1px solid #fde68a}' +
  '.business-mode-card .card-snippet,.business-mode-card .selector-chip,.business-mode-card [data-focus-key^="card-copy-ai-prompt-"],.business-mode-card [data-focus-key="card-copy-selector"],.business-mode-card .group-selectors,.business-mode-card .live-html-inline-btn{display:none!important}' +
  '.business-mode-banner{padding:7px 10px;margin-bottom:8px;border-left:4px solid #2563eb;border-radius:6px;background:#eff6ff;color:#1e3a8a;font-size:11px;font-weight:600}' +
  '.business-impact-box{margin:6px 0;padding:7px 9px;border-radius:6px;background:#f0f9ff;border:1px solid #bae6fd;font-size:11px;color:#0c4a6e;line-height:1.45}' +
  '.business-impact-box strong{color:#075985}' +
  '.panel-dark .business-mode-banner{background:#1e293b;border-left-color:#60a5fa;color:#dbeafe}' +
  '.panel-dark .business-impact-box{background:#0f172a;border-color:#1e40af;color:#e0f2fe}' +
  '.panel-dark .business-impact-box strong{color:#93c5fd}' +
  '.session-progress-wrap{display:flex;align-items:center;gap:8px;padding:6px 12px;border-bottom:1px solid #e2e8f0;font-size:11px;color:#334155;flex-shrink:0}' +
  '.session-progress-bar{flex:1;height:6px;background:#e2e8f0;border-radius:999px;overflow:hidden}' +
  '.session-progress-fill{height:100%;background:#16a34a;border-radius:999px;transition:width .2s ease}' +
  '.outline-sim-banner{margin:6px 0}' +
  '.item-card.card-collapsed{padding:7px 10px}' +
  '.card-collapsible-body[hidden]{display:none!important}' +
  '.card-title-row{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%}' +
  '.card-chevron{font-size:11px;color:#64748b;flex-shrink:0}' +
  '.visual-order-badge{position:absolute;background:#ea580c;color:#fff;font-size:9px;font-weight:800;padding:1px 5px;border-radius:4px;z-index:2147483640;pointer-events:none;white-space:nowrap}' +
  '.emag-pill{background:#f1f5f9;color:#334155;border:1px solid #cbd5e1}' +
  '.dynamic-focus-banner,.dynamic-state-banner{padding:8px 14px;background:#f5f3ff;border-bottom:1px solid #ddd6fe;font-size:11px;color:#4c1d95;display:flex;flex-direction:column;gap:4px;flex-shrink:0}' +
  '.dynamic-state-banner{background:#ecfeff;border-bottom-color:#a5f3fc;color:#155e75}' +
  '.score-badge{display:inline-block;margin-left:6px;padding:1px 6px;border-radius:4px;font-size:11px;font-weight:800;background:#0f172a;color:#fff}' +
  '.tab-jump-label{position:absolute;background:#991b1b;color:#fff;font-size:9px;font-weight:800;padding:1px 5px;border-radius:999px;transform:translate(-50%,-50%);white-space:nowrap;border:1px solid #fff}' +
  '.magnifier-lens{position:fixed;border:3px solid #2563eb;border-radius:12px;background:rgba(15,23,42,.08);backdrop-filter:contrast(1.1) brightness(1.03);box-shadow:0 0 0 9999px rgba(15,23,42,.22),0 10px 28px rgba(15,23,42,.35);pointer-events:none;z-index:2147483645;display:flex;align-items:flex-end;padding:6px}' +
  '.magnifier-hud{background:#0f172a;color:#f8fafc;font-size:10px;font-weight:700;padding:3px 6px;border-radius:5px;max-width:100%;word-break:break-word;border:1px solid #60a5fa}' +
  '.disability-filter-select{border:1px solid #94a3b8;border-radius:999px;background:#f8fafc;color:#0f172a;min-height:26px;padding:2px 9px;font-size:11px;font-weight:700;max-width:100%}' +
  '.impact-strip{display:flex;flex-wrap:wrap;gap:4px;margin:4px 0}' +
  '.pill-impact-blocks{background:#fee2e2;color:#991b1b;border:1px solid #fecaca}' +
  '.pill-impact-hinders{background:#fef3c7;color:#92400e;border:1px solid #fde68a}' +
  '.pill-impact-inconveniences{background:#e0f2fe;color:#075985;border:1px solid #bae6fd}' +
  '.impact-at{font-size:10px;color:#334155;font-weight:600;margin:2px 0}' +
  '.impact-how{font-size:11px;color:#1e293b;background:#f8fafc;border-left:3px solid #3b82f6;padding:4px 7px;border-radius:4px;margin:4px 0}' +
  '.voice-overlay-viewport{position:fixed;inset:0;overflow:visible;pointer-events:none;z-index:2147483642}' +
  '.voice-overlay-layer{position:absolute;top:0;left:0;width:1px;height:1px;overflow:visible;pointer-events:none}' +
  '.voice-badge{position:absolute;background:#0369a1;color:#fff;font-size:10px;font-weight:800;padding:1px 6px;border-radius:999px;border:1px solid #fff;box-shadow:0 2px 5px rgba(15,23,42,.35);white-space:nowrap}' +
  '.voice-badge-warn{background:#b45309}' +
  '.voice-badge-error{background:#b91c1c}' +
  '.voice-hud,.screen-curtain-hud,.tremor-hud{position:relative;max-width:min(540px,calc(100vw - 32px));background:#0f172a;color:#f8fafc;border:2px solid #38bdf8;border-radius:8px;padding:8px 12px;font-size:11px;font-weight:700;pointer-events:none;box-shadow:0 10px 26px rgba(15,23,42,.42)}' +
  '.screen-curtain-mask{position:fixed;inset:0;background:rgba(2,6,23,.97);pointer-events:none;z-index:2147483641}' +
  '.screen-curtain-hud{border-color:#a855f7;pointer-events:auto;display:flex;align-items:center;gap:10px}' +
  '.screen-curtain-speech-btn{flex-shrink:0}' +
  '.tremor-cursor{position:fixed;width:18px;height:18px;border-radius:999px;border:3px solid #2563eb;background:rgba(37,99,235,.22);transform:translate(-50%,-50%);pointer-events:none;z-index:2147483646;box-shadow:0 0 0 2px #fff}' +
  '.tremor-cursor-risk{border-color:#dc2626;background:rgba(220,38,38,.28)}' +
  '.tremor-hud{border-color:#f97316}' +
  '[hidden]{display:none!important}' +
  '.section-toggle-bar{padding:4px 14px;background:#f1f5f9;border-bottom:1px solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-shrink:0}' +
  '.section-toggle-btn{min-height:24px;padding:2px 8px;font-size:11px;font-weight:700;background:#fff;color:#0f172a;border:1px solid #cbd5e1;border-radius:5px;cursor:pointer}' +
  '.section-toggle-btn:hover{background:#e2e8f0}' +
  '.section-toggle-summary{font-size:11px;color:#475569;font-weight:600;display:inline-flex;align-items:center;gap:6px}' +
  '.expand-errors-btn{min-height:24px;padding:2px 8px;font-size:11px;font-weight:700;background:#fff;color:#0f172a;border:1px solid #94a3b8;border-radius:5px;cursor:pointer}' +
  '.expand-errors-btn.active{background:#0f172a;color:#fff;border-color:#0f172a}' +
  '.hint-tooltip{position:absolute;z-index:30;max-width:280px;padding:8px 10px;border-radius:8px;background:#0f172a;color:#f8fafc;border:1px solid #334155;box-shadow:0 10px 24px rgba(15,23,42,.35);font-size:11px;line-height:1.45;pointer-events:auto}' +
  '.hint-tooltip[hidden]{display:none!important}' +
  '.hint-tooltip-title{font-weight:700;color:#93c5fd;margin-bottom:3px;font-size:11px}' +
  '.hint-tooltip-title[hidden]{display:none!important}' +
  '.hint-tooltip-body{color:#f1f5f9}' +
  '.live-region-hud{position:relative;width:360px;max-width:calc(100vw - 28px);background:#0f172a;color:#f8fafc;border:1px solid #334155;border-radius:8px;padding:10px 12px;font-size:11px;box-shadow:0 8px 24px rgba(15,23,42,.35);pointer-events:auto}' +
  '.live-hud-header{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;color:#93c5fd}' +
  '.live-hud-empty{color:#cbd5e1;font-style:italic}' +
  '.live-hud-list{margin:0;padding-left:16px;display:flex;flex-direction:column;gap:4px;max-height:140px;overflow-y:auto}' +
  '.live-hud-item{color:#e2e8f0}' +
  '.live-hud-item.warn{color:#fde68a;font-weight:700}' +
  '.toolbar-group{display:flex;flex-direction:column;gap:4px;padding-bottom:4px;border-bottom:1px dashed #e2e8f0;flex-shrink:0}' +
  '.toolbar-group:last-child{padding-bottom:0;border-bottom:none}' +
  '.toolbar-group-label{font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;color:#475569}' +
  '.triage-summary{padding:8px 14px;background:#f8fafc;border-bottom:1px solid #cbd5e1;display:flex;flex-direction:column;gap:6px;flex-shrink:0}' +
  '.triage-header{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}' +
  '.triage-header-actions{display:inline-flex;align-items:center;gap:5px}' +
  '.triage-close-btn{min-width:24px;padding:2px 7px;line-height:1}' +
  '.triage-title-wrap{display:inline-flex;align-items:center;gap:8px;flex-wrap:wrap}' +
  '.triage-title{font-size:12px;font-weight:800;color:#0f172a}' +
  '.triage-projection{font-size:11px;font-weight:600;color:#334155}' +
  '.triage-chips{display:flex;flex-wrap:wrap;gap:5px}' +
  '.triage-chip{border:1px solid #94a3b8;background:#fff;color:#0f172a;border-radius:999px;min-height:26px;padding:3px 9px;font-size:11px;font-weight:700;cursor:pointer}' +
  '.triage-chip:hover{background:#e2e8f0}' +
  '.triage-chip.active{background:#1d4ed8;color:#fff;border-color:#1e40af}' +
  '.triage-controls{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}' +
  '.pill-tier-blocker{background:#991b1b;color:#fff}' +
  '.pill-tier-critical{background:#b91c1c;color:#fff}' +
  '.pill-tier-quick-win{background:#0f766e;color:#fff}' +
  '.pill-tier-high{background:#b45309;color:#fff}' +
  '.pill-tier-moderate{background:#475569;color:#fff}' +
  '.pill-effort{background:#f1f5f9;color:#1e293b;border:1px solid #cbd5e1}' +
  '.pill-region-template{background:#ede9fe;color:#5b21b6;border:1px solid #c4b5fd}' +
  '.pill-new{background:#dbeafe;color:#1d4ed8;border:1px solid #93c5fd}' +
  '.pill-suppressed{background:#f1f5f9;color:#475569;border:1px dashed #94a3b8}' +
  '.iframe-warning-banner{padding:8px 14px;background:#fffbeb;border-bottom:1px solid #fcd34d;font-size:11px;color:#92400e;display:flex;flex-direction:column;gap:4px;flex-shrink:0}' +
  '.iframe-warning-details summary{cursor:pointer;font-weight:700}' +
  '.iframe-warning-list{margin:4px 0 0;padding-left:16px}' +
  '.suppression-inline-form{margin-top:6px;padding:7px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;display:flex;flex-direction:column;gap:5px}' +
  '.suppression-form-row{display:flex;gap:5px}' +
  '.checklist-highlighted{box-shadow:0 0 0 2px #2563eb}' +
  '.checklist-related-box{padding:5px 7px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:5px}' +
  '.guided-review-box{display:flex;flex-direction:column;gap:8px;padding:10px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px}' +
  '.guided-review-header,.guided-review-nav{display:flex;align-items:center;justify-content:space-between;gap:8px}' +
  '.perf-details{margin-top:8px;padding:8px 10px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;font-size:11px}' +
  '.perf-details summary{cursor:pointer;font-weight:700;color:#0f172a}' +
  '.perf-list{margin:6px 0 0;padding-left:16px;color:#334155}' +
  '.narrator-hud{position:relative;width:440px;max-width:calc(100vw - 32px);background:#0f172a;color:#f8fafc;border:2px solid #22c55e;border-radius:10px;padding:10px 12px;box-shadow:0 12px 28px rgba(15,23,42,.48);pointer-events:auto;display:flex;flex-direction:column;gap:6px;font-size:11px}' +
  '.narrator-hud-header{display:flex;align-items:center;justify-content:space-between;gap:8px;color:#86efac}' +
  '.narrator-hud-controls{display:flex;flex-wrap:wrap;gap:5px;align-items:center}' +
  '.narrator-current{padding:6px 8px;background:#1e293b;border-radius:6px;border-left:3px solid #22c55e;font-weight:700;color:#f8fafc;word-break:break-word}' +
  '.narrator-current.narrator-alert{border-left-color:#ef4444;color:#fecaca}' +
  '.narrator-history{margin:0;padding-left:16px;max-height:84px;overflow-y:auto;color:#cbd5e1;font-size:10px;display:flex;flex-direction:column;gap:2px}' +
  '.windows-narrator-handoff-hud{position:relative;max-width:min(580px,calc(100vw - 32px));background:#1e3a8a;color:#fff;border:2px solid #93c5fd;border-radius:10px;padding:10px 12px;box-shadow:0 12px 28px rgba(15,23,42,.48);pointer-events:auto;display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:11px;font-weight:700}' +
  '.structure-summary{display:flex;flex-wrap:wrap;gap:5px;padding:6px 8px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px}' +
  '.structure-row{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:4px 6px;border:1px solid #e2e8f0;border-radius:5px;background:#fff}' +
  '.structure-row-warn{border-left:3px solid #dc2626}' +
  '.structure-focus-btn{all:unset;display:flex;align-items:center;gap:6px;flex:1;min-width:0;cursor:pointer;text-align:left}' +
  '.structure-focus-btn:hover .structure-label{color:#1d4ed8;text-decoration:underline}' +
  '.structure-label{font-size:11px;font-weight:600;color:#0f172a;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
  '.html-edits-banner{padding:7px 14px;background:#fef3c7;border-bottom:1px solid #fcd34d;color:#78350f;font-size:11px;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-shrink:0}' +
  '.html-preview-editor{margin-top:6px;padding:8px;background:#f8fafc;border:1px solid #94a3b8;border-radius:6px;display:flex;flex-direction:column;gap:6px}' +
  '.html-editor-header{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;font-size:11px}' +
  '.html-editor-textarea{width:100%;min-height:74px;font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:11px;padding:6px;border:1px solid #94a3b8;border-radius:5px;color:#0f172a;background:#fff;resize:vertical}' +
  '.evidence-preview-box{margin-top:6px;padding:6px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;display:flex;flex-direction:column;gap:5px}' +
  '.evidence-thumb{display:block;max-width:100%;max-height:150px;object-fit:contain;border:1px solid #e2e8f0;border-radius:4px;background:#fff}' +
  '.pill-live-pass,.pill-live-progress{background:#dcfce7;color:#166534;border:1px solid #86efac}' +
  '.pill-live-fail{background:#fee2e2;color:#991b1b;border:1px solid #fca5a5}' +
  '.quick-field-row{margin-top:6px;padding:6px 8px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;display:flex;flex-direction:column;gap:4px}' +
  '.quick-field-label{font-size:10px;font-weight:700;color:#0f172a}' +
  '.quick-field-controls{display:flex;align-items:center;gap:6px}' +
  '.quick-field-input{flex:1;min-width:0;padding:4px 6px;border:1px solid #94a3b8;border-radius:4px;font-size:11px;background:#fff;color:#0f172a}' +
  '.quick-field-status{font-size:10px;font-weight:600;color:#166534;white-space:nowrap}' +
  '.quick-field-chips{display:flex;flex-wrap:wrap;gap:4px}' +
  '.contrast-tuner-box{margin-top:6px;padding:8px;background:#f8fafc;border:1px solid #94a3b8;border-radius:6px;display:flex;flex-direction:column;gap:6px}' +
  '.contrast-tuner-metrics{font-size:11px;font-weight:700;color:#0f172a;background:#fff;border:1px solid #e2e8f0;border-radius:4px;padding:4px 6px}' +
  '.contrast-tuner-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}' +
  '.recorder-banner{padding:7px 14px;background:#eff6ff;border-bottom:1px solid #93c5fd;color:#1e3a8a;font-size:11px;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;flex-shrink:0}' +
  '.attachments-banner{padding:7px 14px;background:#f0fdf4;border-bottom:1px solid #86efac;color:#14532d;font-size:11px;display:flex;flex-direction:column;gap:4px;flex-shrink:0}' +
  '.panel-resize-handle{position:absolute;top:0;left:0;width:6px;height:100%;cursor:ew-resize;z-index:20;background:transparent}' +
  '.panel-resize-handle:hover,.auditor-panel.is-resizing .panel-resize-handle{background:rgba(37,99,235,.35)}' +
  '.auditor-panel.dock-left .panel-resize-handle{left:auto;right:0}' +
  '.auditor-panel.dock-bottom .panel-resize-handle,.auditor-panel.minimized .panel-resize-handle{display:none}' +
  '.mode-toggle-btn.active{background:#2563eb;border-color:#60a5fa}' +
  '.live-passed-strip-badge{background:#166534;color:#fff}' +
  '.quick-action-bar{padding:6px 14px;background:#f8fafc;border-bottom:1px solid #e2e8f0;display:flex;align-items:center;gap:5px;flex-wrap:wrap;flex-shrink:0}' +
  '.quick-action-btn{padding:3px 8px;font-size:11px;min-height:26px}' +
  '.quick-dropdown{position:relative}' +
  '.quick-dropdown summary{list-style:none;display:inline-flex;align-items:center;gap:4px}' +
  '.quick-dropdown summary::-webkit-details-marker{display:none}' +
  '.quick-dropdown-menu{position:absolute;top:calc(100% + 4px);left:0;min-width:185px;max-height:55vh;overflow-y:auto;background:#fff;border:1px solid #94a3b8;border-radius:7px;box-shadow:0 10px 24px rgba(15,23,42,.22);padding:4px;display:flex;flex-direction:column;gap:2px;z-index:40}' +
  '.quick-presets-menu .quick-dropdown-menu{left:auto;right:0}' +
  '.search-row{width:100%;display:flex;flex-direction:column;gap:4px}' +
  '.search-meta-row{display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:10px;color:#475569;font-weight:600}' +
  '.session-banners-details{border-bottom:1px solid #cbd5e1;background:#f8fafc;flex-shrink:0}' +
  '.session-banners-summary{padding:5px 14px;font-size:11px;font-weight:700;color:#1e3a8a;cursor:pointer;user-select:none}' +
  '.quick-dropdown-item{border:none;background:transparent;color:#0f172a;text-align:left;padding:5px 8px;border-radius:5px;font-size:11px;font-weight:600;cursor:pointer}' +
  '.quick-dropdown-item:hover{background:#eff6ff;color:#1d4ed8}' +
  '.quick-dropdown-divider{height:1px;background:#e2e8f0;margin:3px 4px}' +
  '.active-sims-bar{padding:5px 14px;background:#fefce8;border-bottom:1px solid #fde047;display:flex;align-items:center;gap:6px;flex-wrap:wrap;flex-shrink:0;font-size:11px}' +
  '.active-sims-label{font-weight:800;color:#713f12}' +
  '.active-sims-chips{display:flex;align-items:center;gap:4px;flex-wrap:wrap;flex:1;min-width:0}' +
  '.active-sim-chip{border:1px solid #eab308;background:#fff;color:#713f12;border-radius:999px;padding:2px 7px;font-size:10px;font-weight:700;cursor:pointer}' +
  '.active-sim-chip:hover{background:#fef08a}' +
  '.active-sims-clear{font-size:10px;padding:2px 7px}' +
  '.advanced-filters-details{width:100%}' +
  '.advanced-filters-summary{cursor:pointer;font-size:11px;font-weight:700;color:#1d4ed8;user-select:none;padding:2px 0}' +
  '.advanced-filters-body{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding-top:6px}' +
  '.issue-stepper{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:6px 8px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:6px;font-size:11px;flex-shrink:0}' +
  '.issue-stepper-info{display:flex;align-items:center;gap:6px;min-width:0;flex:1}' +
  '.issue-stepper-count{color:#1e3a8a;white-space:nowrap}' +
  '.issue-stepper-title{color:#1e40af;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
  '.issue-stepper-actions{display:inline-flex;align-items:center;gap:4px}' +
  '.item-card-active{box-shadow:0 0 0 2px #2563eb;background:#f8fbff}' +
  '.card-details-disclosure{margin-top:4px}' +
  '.card-details-summary{cursor:pointer;font-size:10px;font-weight:700;color:#1d4ed8;user-select:none;padding:2px 0}' +
  '.card-details-body{display:flex;flex-direction:column;gap:4px;padding-top:4px}' +
  '.card-more-menu{width:100%;margin-top:2px}' +
  '.card-more-summary{list-style:none;display:inline-flex;align-items:center;gap:4px}' +
  '.card-more-summary::-webkit-details-marker{display:none}' +
  '.card-more-actions{display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin-top:5px;padding-top:5px;border-top:1px dashed #cbd5e1}' +
  '.modal-backdrop{position:absolute;inset:0;background:rgba(15,23,42,.52);display:flex;align-items:flex-start;justify-content:center;padding:28px 14px;z-index:60}' +
  '.command-palette{width:100%;max-width:440px;background:#fff;border:1px solid #94a3b8;border-radius:10px;box-shadow:0 16px 36px rgba(15,23,42,.42);overflow:hidden;display:flex;flex-direction:column;max-height:calc(100% - 40px)}' +
  '.command-palette-header{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid #e2e8f0;background:#f8fafc}' +
  '.command-palette-input{flex:1}' +
  '.command-palette-list{overflow-y:auto;max-height:320px;padding:6px;display:flex;flex-direction:column;gap:3px}' +
  '.command-palette-item{border:none;background:transparent;color:#0f172a;border-radius:6px;padding:7px 9px;display:flex;align-items:center;justify-content:space-between;gap:8px;text-align:left;cursor:pointer;width:100%}' +
  '.command-palette-item:hover,.command-palette-item.selected{background:#eff6ff;color:#1d4ed8}' +
  '.command-palette-item-main{display:flex;flex-direction:column;gap:1px;min-width:0}' +
  '.command-palette-group{font-size:9px;font-weight:800;text-transform:uppercase;color:#64748b}' +
  '.command-palette-label{font-size:12px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
  '.shortcut-kbd{display:inline-block;padding:1px 6px;border-radius:4px;background:#e2e8f0;border:1px solid #cbd5e1;color:#0f172a;font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:10px;font-weight:700;white-space:nowrap}' +
  '.shortcuts-title{font-size:13px;color:#0f172a;flex:1}' +
  '.shortcuts-list{margin:0;padding:10px 12px;display:flex;flex-direction:column;gap:7px;overflow-y:auto}' +
  '.shortcuts-row{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;font-size:11px;border-bottom:1px dashed #e2e8f0;padding-bottom:6px}' +
  '.shortcuts-row:last-child{border-bottom:none;padding-bottom:0}' +
  '.shortcuts-key{flex-shrink:0}' +
  '.shortcuts-desc{margin:0;color:#334155;text-align:right}' +
  '.persona-select{border:1px solid #cbd5e1;border-radius:6px;background:#fff;color:#0f172a;font-size:11px;font-weight:600;padding:3px 6px;max-width:96px}' +
  '.search-operator-chips{display:flex;flex-wrap:wrap;gap:4px;margin-top:4px}' +
  '.search-op-chip{border:1px solid #cbd5e1;background:#f8fafc;color:#334155;border-radius:999px;font-size:10px;padding:1px 7px;cursor:pointer;font-family:ui-monospace,Consolas,monospace}' +
  '.search-op-chip.active{background:#1d4ed8;color:#fff;border-color:#1e40af}' +
  '.saved-filters-row,.scoped-element-chip-row{display:flex;flex-wrap:wrap;gap:4px;margin-top:5px;align-items:center}' +
  '.saved-filter-chip{display:inline-flex;align-items:center;border:1px solid #93c5fd;background:#eff6ff;border-radius:999px;overflow:hidden}' +
  '.saved-filter-apply{border:none;background:transparent;color:#1e3a8a;font-size:10px;font-weight:700;padding:2px 6px;cursor:pointer}' +
  '.saved-filter-remove{border:none;border-left:1px solid #bfdbfe;background:transparent;color:#1e3a8a;font-size:11px;padding:1px 5px;cursor:pointer}' +
  '.score-projected-up{background:#dcfce7!important;color:#166534!important;border-color:#86efac!important}' +
  '.picker-hover-hud{position:fixed;z-index:2147483647;pointer-events:none;background:#0f172a;color:#f8fafc;border:1px solid #475569;border-radius:8px;padding:7px 9px;font-size:11px;width:252px;box-shadow:0 8px 24px rgba(15,23,42,.35);line-height:1.35}' +
  '.picker-hud-head{display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:4px}' +
  '.picker-hud-row{color:#e2e8f0;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
  '.picker-hud-row.hud-ok{color:#86efac;font-weight:700}' +
  '.picker-hud-row.hud-fail{color:#fca5a5;font-weight:700}' +
  '.error-minimap{position:fixed;top:12px;bottom:12px;width:10px;background:rgba(15,23,42,.12);border-radius:999px;pointer-events:auto;z-index:2147483645}' +
  '.error-minimap.minimap-left{left:4px}' +
  '.error-minimap.minimap-right{right:4px}' +
  '.error-minimap-dot{position:absolute;left:1px;width:8px;height:6px;border:none;border-radius:2px;padding:0;cursor:pointer;transform:translateY(-50%)}' +
  '.error-minimap-dot.dot-error{background:#dc2626}' +
  '.error-minimap-dot.dot-warning{background:#d97706}' +
  '.error-minimap-dot.dot-passed{background:#16a34a}' +
  '.keyboard-smoke-hud{background:#fff;border:1px solid #94a3b8;border-radius:10px;padding:10px;box-shadow:0 6px 20px rgba(15,23,42,.18);min-width:240px;font-size:12px;color:#0f172a}' +
  '.hud-header-row{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px}' +
  '.keyboard-smoke-list{list-style:none;padding:0;margin:0 0 8px;display:flex;flex-direction:column;gap:3px}' +
  '.smoke-item.smoke-pass{color:#166534;font-weight:600}' +
  '.smoke-item.smoke-fail{color:#b91c1c;font-weight:700}' +
  '.smoke-item.smoke-pending{color:#64748b}' +
  '.simulator-diff-banner,.journey-banner,.runtime-health-banner{border-radius:8px;padding:8px 10px;margin-bottom:6px;font-size:12px}' +
  '.simulator-diff-banner{background:#fef3c7;border:1px solid #f59e0b;color:#78350f}' +
  '.journey-banner{background:#eff6ff;border:1px solid #60a5fa;color:#1e3a8a}' +
  '.runtime-health-banner{background:#fef2f2;border:1px solid #f87171;color:#7f1d1d}' +
  '.active-sims-diff{background:#fef3c7!important;border-color:#d97706!important;color:#78350f!important;font-weight:700}' +
  '.readiness-badge{font-weight:800;border-width:1px;border-style:solid}' +
  '.readiness-blocked{background:#fee2e2!important;color:#991b1b!important;border-color:#f87171!important}' +
  '.readiness-caution{background:#fef3c7!important;color:#92400e!important;border-color:#f59e0b!important}' +
  '.readiness-ready{background:#dcfce7!important;color:#166534!important;border-color:#86efac!important}' +
  '.region-scope-select{max-width:155px;font-size:11px;padding:3px 6px;border:1px solid #94a3b8;border-radius:6px;background:#fff;color:#0f172a}' +
  '.search-input-line{display:flex;gap:4px;align-items:center}' +
  '.search-input-line .search-input{flex:1;min-width:0}' +
  '.search-op-toggle{white-space:nowrap;flex-shrink:0}' +
  '.search-operator-chips.collapsed{display:none!important}' +
  '.tabs-row{display:flex;align-items:stretch;gap:2px;background:#f1f5f9;border-bottom:1px solid #cbd5e1;flex-shrink:0}' +
  '.tabs-row .tabs{flex:1;min-width:0;border-bottom:none}' +
  '.tabs-compact-simple:not(.tabs-expanded) .tab-btn-secondary:not(.active){display:none}' +
  '.tabs-more-btn{margin:4px 6px 4px 0;white-space:nowrap;flex-shrink:0}' +
  '.focus-triage-workspace{display:flex;flex-direction:column;gap:10px;padding:10px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px}' +
  '.focus-triage-header{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:12px;color:#0f172a}' +
  '.focus-triage-actions{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding-top:6px;border-top:1px solid #e2e8f0}' +
  '.inline-diff-preview{font-family:ui-monospace,Consolas,monospace;font-size:11px;line-height:1.45;background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;padding:6px 8px;margin-top:6px;word-break:break-word}' +
  '.diff-tok-added{background:#dcfce7;color:#166534;text-decoration:none;border-radius:2px;padding:0 2px}' +
  '.diff-tok-removed{background:#fee2e2;color:#991b1b;text-decoration:line-through;border-radius:2px;padding:0 2px}' +
  '.inspector-state-table{display:flex;flex-direction:column;gap:2px;margin:6px 0;padding:6px 8px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;font-size:11px}' +
  '.inspector-state-row{display:flex;justify-content:space-between;gap:8px}' +
  '.inspector-sr-preview{margin-top:6px;padding:6px 8px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:6px;font-size:11px;display:flex;flex-direction:column;gap:3px}' +
  '.inspector-sr-item.current{font-weight:700;color:#1e3a8a}' +
  '.kb-dead-zone-box{position:absolute;border:2px dashed #9333ea;background:rgba(147,51,234,.09);border-radius:3px;pointer-events:none}' +
  '.kb-dead-zone-tag{position:absolute;top:-16px;left:-2px;background:#7e22ce;color:#fff;font-size:9px;font-weight:700;padding:1px 4px;border-radius:3px;white-space:nowrap}' +
  '.history-delta-up{background:#dcfce7!important;color:#166534!important;border-color:#86efac!important}' +
  '.history-delta-down{background:#fee2e2!important;color:#991b1b!important;border-color:#f87171!important}' +
  '.history-delta-flat{background:#f1f5f9!important;color:#334155!important}' +
  '.history-sparkline-wrap{display:inline-flex;vertical-align:middle;margin-left:4px}' +
  '.accname-conflict-line{color:#991b1b!important;font-weight:700}' +
  '.region-heatmap-strip{display:flex;flex-wrap:wrap;gap:5px;margin-top:6px}' +
  '.region-heatmap-chip{display:inline-flex;flex-direction:column;gap:2px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;color:#0f172a;padding:3px 7px;font-size:10px;font-weight:700;cursor:pointer;min-width:74px;text-align:left}' +
  '.region-heatmap-chip.active{border-color:#1d4ed8;background:#dbeafe;color:#1e3a8a}' +
  '.region-heatmap-track{display:block;width:100%;height:3px;background:#e2e8f0;border-radius:999px;overflow:hidden}' +
  '.region-heatmap-fill.has-error{display:block;height:100%;background:#dc2626}' +
  '.region-heatmap-fill.warn-only{display:block;height:100%;background:#d97706}' +
  '.guided-workflow-banner{margin:6px 10px;padding:8px 10px;border:1px solid #60a5fa;border-radius:8px;background:#eff6ff;color:#1e3a8a;font-size:11px;display:flex;flex-direction:column;gap:6px;flex-shrink:0}' +
  '.guided-workflow-steps{display:flex;flex-direction:column;gap:4px}' +
  '.guided-step-row{display:flex;justify-content:space-between;align-items:center;gap:6px;padding:3px 6px;border-radius:5px;background:rgba(255,255,255,.7)}' +
  '.guided-step-row.done{background:#dcfce7;color:#166534}' +
  '.auditor-panel.panel-theme-dark{background:#0f172a;color:#f8fafc;border-color:#334155}' +
  '.auditor-panel.panel-theme-dark .panel-body,.auditor-panel.panel-theme-dark .list-scroll,.auditor-panel.panel-theme-dark .tabs-row,.auditor-panel.panel-theme-dark .quick-action-bar,.auditor-panel.panel-theme-dark .filter-bar,.auditor-panel.panel-theme-dark .toolbar,.auditor-panel.panel-theme-dark .section-toggle-bar,.auditor-panel.panel-theme-dark .triage-summary,.auditor-panel.panel-theme-dark .focus-triage-workspace{background:#0f172a;color:#f8fafc;border-color:#334155}' +
  '.auditor-panel.panel-theme-dark .item-card,.auditor-panel.panel-theme-dark .quick-dropdown-menu,.auditor-panel.panel-theme-dark .copy-btn,.auditor-panel.panel-theme-dark .secondary-btn,.auditor-panel.panel-theme-dark .search-input,.auditor-panel.panel-theme-dark .vision-select,.auditor-panel.panel-theme-dark .region-scope-select,.auditor-panel.panel-theme-dark .region-heatmap-chip,.auditor-panel.panel-theme-dark .issue-stepper,.auditor-panel.panel-theme-dark .inspector-state-table{background:#1e293b;color:#f8fafc;border-color:#475569}' +
  '.auditor-panel.panel-theme-dark .card-desc,.auditor-panel.panel-theme-dark .card-meta,.auditor-panel.panel-theme-dark .impact-at{color:#cbd5e1}' +
  '.auditor-panel.panel-theme-dark .card-title,.auditor-panel.panel-theme-dark .tab-btn{color:#f8fafc}' +
  '.auditor-panel.panel-theme-dark .tab-btn.active{background:#1e3a8a;color:#ffffff}' +
  '.auditor-panel.panel-theme-dark .quick-dropdown-item{color:#f8fafc}' +
  '.auditor-panel.panel-theme-dark .quick-dropdown-item:hover{background:#334155}' +
  '.minimized-pill-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 10px;background:#f8fafc;border-top:1px solid #cbd5e1;font-size:11px;font-weight:700}' +
  '.minimized-pill-dot{width:9px;height:9px;border-radius:999px;display:inline-block;flex-shrink:0}' +
  '.minimized-pill-dot.readiness-green{background:#16a34a}' +
  '.minimized-pill-dot.readiness-yellow{background:#d97706}' +
  '.minimized-pill-dot.readiness-red{background:#dc2626}' +
  '.minimized-pill-label{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
  '.minimized-pill-actions{display:flex;gap:4px;align-items:center}' +
  '.stepper-hotkey-legend{font-size:10px;color:#475569;margin-top:4px;width:100%}' +
  '.media-gallery-modal,.palette-matrix-modal{max-width:760px;width:95%;max-height:85vh;overflow:auto}' +
  '.media-gallery-toolbar,.palette-matrix-toolbar{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;font-size:11px}' +
  '.media-gallery-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:8px}' +
  '.media-card{border:1px solid #cbd5e1;border-radius:8px;padding:8px;background:#fff;display:flex;flex-direction:column;gap:6px}' +
  '.media-card.media-status-missing{border-color:#dc2626;background:#fef2f2}' +
  '.media-card.media-status-suspect{border-color:#d97706;background:#fffbeb}' +
  '.media-card-thumb{height:76px;display:flex;align-items:center;justify-content:center;background:#f1f5f9;border-radius:6px;overflow:hidden}' +
  '.media-card-thumb img{max-width:100%;max-height:100%;object-fit:contain}' +
  '.media-kind-badge{font-size:11px;font-weight:800;color:#334155}' +
  '.media-card-meta{display:flex;justify-content:space-between;align-items:center;font-size:10px}' +
  '.media-alt-input{width:100%;box-sizing:border-box;padding:4px 6px;border:1px solid #94a3b8;border-radius:4px;font-size:11px}' +
  '.media-card-actions{display:flex;flex-wrap:wrap;gap:4px}' +
  '.palette-matrix-wrap{overflow:auto}' +
  '.palette-matrix-table{width:100%;border-collapse:collapse;font-size:10px}' +
  '.palette-matrix-table th,.palette-matrix-table td{border:1px solid #cbd5e1;padding:4px;text-align:center}' +
  '.palette-swatch-head{display:flex;flex-direction:column;align-items:center;gap:2px;font-family:monospace}' +
  '.palette-swatch-dot{width:14px;height:14px;border-radius:3px;border:1px solid rgba(15,23,42,.25);display:inline-block}' +
  '.palette-cell-preview{border-radius:4px;padding:2px 4px;font-weight:800;font-size:12px;margin-bottom:2px}' +
  '.palette-cell-badge{display:block;font-weight:700}' +
  '.palette-cell-apca{display:block;opacity:.8}' +
  '.palette-cell-dimmed{opacity:.35}' +
  '.live-hud-lab{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px;padding-top:6px;border-top:1px solid rgba(148,163,184,.35)}' +
  '.live-hud-select,.live-hud-input{font-size:11px;padding:3px 5px;border-radius:4px;border:1px solid #64748b}' +
  '.auditor-panel.panel-theme-dark .minimized-pill-bar,.auditor-panel.panel-theme-dark .media-card,.auditor-panel.panel-theme-dark .palette-matrix-table th,.auditor-panel.panel-theme-dark .palette-matrix-table td{background:#1e293b;color:#f8fafc;border-color:#475569}' +
  '.auditor-panel.panel-theme-dark .media-alt-input{background:#0f172a;color:#f8fafc;border-color:#475569}' +
  '.auditor-panel.panel-theme-dark .stepper-hotkey-legend{color:#cbd5e1}' +
  '.repro-steps-box{margin-top:6px;padding:6px 8px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;font-size:11px}' +
  '.repro-steps-box ol{margin:4px 0 0;padding-left:18px;display:flex;flex-direction:column;gap:2px}' +
  '.calibrator-modal{max-width:640px;width:95%;max-height:85vh;overflow:auto}' +
  '.calibrator-list{display:flex;flex-direction:column;gap:6px;margin:8px 0}' +
  '.calibrator-row{padding:6px 8px;border:1px solid #cbd5e1;border-radius:6px;background:#fff}' +
  '.calibrator-row.calibrator-rec-ignore-rule{border-color:#d97706;background:#fffbeb}' +
  '.calibrator-row-top{display:flex;justify-content:space-between;align-items:center;gap:6px}' +
  '.calibrator-json-preview{width:100%;height:140px;box-sizing:border-box;font-family:monospace;font-size:11px;padding:6px;border:1px solid #94a3b8;border-radius:6px;margin-top:6px}' +
  '.calibrator-actions{display:flex;gap:6px;margin-top:8px;justify-content:flex-end}' +
  '.onboarding-tour-banner{margin:6px 10px;padding:8px 10px;border:1px solid #2563eb;border-radius:8px;background:#eff6ff;color:#1e3a8a;font-size:11px;display:flex;flex-direction:column;gap:5px;flex-shrink:0}' +
  '.onboarding-tour-tip{font-size:10px;color:#334155}' +
  '.onboarding-tour-actions{display:flex;justify-content:flex-end;gap:6px;margin-top:2px}' +
  '.auditor-panel.panel-theme-dark .repro-steps-box,.auditor-panel.panel-theme-dark .calibrator-row,.auditor-panel.panel-theme-dark .onboarding-tour-banner{background:#1e293b;color:#f8fafc;border-color:#475569}' +
  '.auditor-panel.panel-theme-dark .onboarding-tour-tip{color:#cbd5e1}' +
  '.auditor-panel.panel-theme-dark .calibrator-json-preview{background:#0f172a;color:#f8fafc;border-color:#475569}' +
  '.security-score-badge{background:#ecfdf5;color:#065f46;border-color:#6ee7b7}' +
  '.page-type-suggest-chip{margin:4px 10px 0;align-self:flex-start;background:#fef3c7;color:#92400e;border:1px solid #f59e0b;border-radius:999px;padding:3px 10px;font-size:11px;font-weight:700;cursor:pointer;flex-shrink:0}' +
  '.favorite-tools-strip{display:flex;flex-wrap:wrap;gap:4px;align-items:center;padding:4px 6px;margin-bottom:6px;background:#fefce8;border:1px solid #fde047;border-radius:6px}' +
  '.component-group-card{border-left-color:#7c3aed}' +
  '.form-gallery-row.status-error{border-color:#dc2626;background:#fef2f2}' +
  '.form-gallery-row.status-warning{border-color:#d97706;background:#fffbeb}' +
  '.xray-cells-list{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}' +
  '.xray-orphan{border-color:#dc2626!important;color:#991b1b!important;background:#fef2f2!important}' +
  '.active-modal-check-row.ok{color:#166534}' +
  '.active-modal-check-row.fail{color:#991b1b;font-weight:700}' +
  '.auditor-panel.panel-theme-dark .security-score-badge{background:#064e3b;color:#a7f3d0;border-color:#10b981}' +
  '.auditor-panel.panel-theme-dark .page-type-suggest-chip,.auditor-panel.panel-theme-dark .favorite-tools-strip{background:#422006;color:#fef3c7;border-color:#d97706}' +
  '.auditor-panel.panel-theme-dark .form-gallery-row.status-error{background:#450a0a;border-color:#ef4444}' +
  '.auditor-panel.panel-theme-dark .form-gallery-row.status-warning{background:#451a03;border-color:#f59e0b}' +
  '.auditor-panel.panel-theme-dark .xray-orphan{background:#450a0a!important;color:#fecaca!important;border-color:#ef4444!important}' +
  '.auditor-panel.panel-theme-dark .active-modal-check-row.ok{color:#86efac}' +
  '.auditor-panel.panel-theme-dark .active-modal-check-row.fail{color:#fca5a5}' +
  '.card-title-badges{display:inline-flex;align-items:center;gap:4px;margin-left:auto;margin-right:4px;flex-shrink:0}' +
  '.card-mini-badge{font-size:11px;line-height:1}' +
  '.score-filter-btn{cursor:pointer;font-family:inherit;border-style:solid;transition:transform .12s ease,box-shadow .12s ease}' +
  '.score-filter-btn:hover{filter:brightness(.95)}' +
  '.score-filter-btn.active{outline:2px solid #2563eb;outline-offset:1px;font-weight:800}' +
  '.viewport-quick-pill{white-space:nowrap}' +
  '.privacy-modal-table{width:100%;border-collapse:collapse;font-size:11px;margin-top:8px}' +
  '.privacy-modal-table th,.privacy-modal-table td{border:1px solid #cbd5e1;padding:4px 6px;text-align:left}' +
  '.privacy-modal-table thead th{background:#f1f5f9;font-weight:700}' +
  '.auditor-panel.panel-theme-dark .privacy-modal-table th,.auditor-panel.panel-theme-dark .privacy-modal-table td{border-color:#475569;color:#f8fafc}' +
  '.auditor-panel.panel-theme-dark .privacy-modal-table thead th{background:#1e293b}' +
  '.session-diff-pill{background:#eff6ff;color:#1d4ed8;border-color:#93c5fd}' +
  '.session-diff-pill.active{outline:2px solid #1d4ed8;font-weight:800}' +
  '.pillar-progress-strip{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:4px 10px;font-size:11px;border-bottom:1px solid #e2e8f0;background:#f8fafc;flex-shrink:0}' +
  '.active-filter-reset-bar{margin-left:auto;display:inline-flex;align-items:center;gap:6px}' +
  '.headers-recipe-pre{background:#0f172a;color:#e2e8f0;padding:10px;border-radius:6px;font-size:11px;overflow:auto;max-height:260px;margin:8px 0 0;white-space:pre-wrap}' +
  '.auditor-panel.panel-theme-dark .pillar-progress-strip{background:#0f172a;border-color:#334155;color:#cbd5e1}' +
  '.auditor-panel.panel-theme-dark .session-diff-pill{background:#1e3a8a;color:#dbeafe;border-color:#3b82f6}';
