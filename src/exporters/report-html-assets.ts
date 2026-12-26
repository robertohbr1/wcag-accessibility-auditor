/**
 * CSS e script interativo autocontido para o relatório HTML exportado.
 */
export const REPORT_HTML_STYLE =
  'body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#1e293b;background:#f8fafc;margin:0;padding:24px;line-height:1.5}' +
  '.container{max-width:1240px;margin:0 auto;background:#fff;padding:28px;border-radius:10px;box-shadow:0 2px 12px rgba(0,0,0,.08)}' +
  'h1,h2{color:#0f172a;margin-top:0}h2{margin-top:28px;border-bottom:2px solid #e2e8f0;padding-bottom:6px;font-size:18px}' +
  '.meta{color:#475569;font-size:14px;margin-bottom:18px}.status-banner{padding:12px 16px;border-radius:8px;font-weight:700;margin-bottom:14px}' +
  '.status-pass{background:#dcfce7;color:#166534;border:1px solid #86efac}.status-fail{background:#fee2e2;color:#991b1b;border:1px solid #fca5a5}' +
  '.readiness-badge{display:inline-block;margin-left:8px;padding:2px 8px;border-radius:999px;font-size:12px;font-weight:800;border:1px solid transparent}' +
  '.readiness-blocked{background:#fee2e2;color:#991b1b;border-color:#f87171}.readiness-caution{background:#fef3c7;color:#92400e;border-color:#f59e0b}.readiness-ready{background:#dcfce7;color:#166534;border-color:#86efac}.readiness-reason{font-weight:500}' +
  '.iframe-alert{background:#fffbeb;color:#92400e;border:1px solid #fcd34d;border-radius:8px;padding:10px 14px;margin-bottom:18px;font-size:13px}' +
  '.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;margin-bottom:24px}' +
  '.card{background:#f1f5f9;border-radius:8px;padding:14px;border:1px solid #e2e8f0}.card-num{font-size:24px;font-weight:800;color:#0f172a}.card-label{font-size:13px;color:#475569}' +
  '.filter-controls{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0 12px;padding:10px 12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px}' +
  '.filter-group{display:inline-flex;flex-wrap:wrap;gap:6px;align-items:center;margin-right:10px;font-size:12px;font-weight:700;color:#334155}' +
  '.flt-btn{background:#fff;color:#1e293b;border:1px solid #cbd5e1;border-radius:999px;padding:4px 10px;font-size:12px;font-weight:600;cursor:pointer}' +
  '.flt-btn[aria-pressed="true"]{background:#0f172a;color:#fff;border-color:#0f172a}' +
  'table{width:100%;border-collapse:collapse;font-size:13px;margin-top:10px}th,td{border:1px solid #cbd5e1;padding:8px 10px;text-align:left;vertical-align:top}' +
  'th{background:#f1f5f9;font-weight:700}code{background:#f1f5f9;padding:2px 4px;border-radius:4px;word-break:break-all;font-size:12px}' +
  '.snippet-wrap{margin-top:6px}.snippet-code{display:block;background:#f8fafc;border:1px solid #e2e8f0;padding:4px 6px;color:#0f172a}' +
  '.fix-example{margin-top:6px;border:1px solid #cbd5e1;border-radius:6px;overflow:hidden;font-size:12px}' +
  '.fix-line{padding:4px 7px}.fix-before{background:#fef2f2;color:#7f1d1d}.fix-after{background:#f0fdf4;color:#14532d;border-top:1px solid #dcfce7}' +
  '.suggested-color{margin-top:5px;font-size:12px;font-weight:600}.wcag-link{color:#1d4ed8;font-weight:700;text-decoration:underline}' +
  '.evidence-shot{margin:8px 0 0;border:1px solid #cbd5e1;border-radius:6px;padding:6px;background:#f8fafc}' +
  '.evidence-shot img{display:block;max-width:100%;height:auto;border-radius:4px}' +
  '.evidence-shot figcaption{font-size:11px;color:#475569;margin-top:4px}' +
  '.badge{display:inline-block;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700}.badge-error{background:#fee2e2;color:#991b1b}' +
  '.badge-warning{background:#fef3c7;color:#92400e}.badge-ok{background:#dcfce7;color:#166534}.badge-placeholder{background:#e0e7ff;color:#3730a3}.badge-hidden{background:#f3e8ff;color:#6b21a8}.badge-muted{background:#e2e8f0;color:#334155}' +
  '.swatch{display:inline-block;width:12px;height:12px;border:1px solid #64748b;vertical-align:middle;border-radius:2px}' +
  '.impact-badges-row{display:flex;flex-wrap:wrap;gap:4px;margin:6px 0 3px}' +
  '.badge-impact-blocks{background:#fee2e2;color:#991b1b;border:1px solid #fecaca}' +
  '.badge-impact-hinders{background:#fef3c7;color:#92400e;border:1px solid #fde68a}' +
  '.badge-impact-inconveniences{background:#e0f2fe;color:#075985;border:1px solid #bae6fd}' +
  '.impact-at-line{font-size:11px;color:#334155;margin:2px 0}' +
  '.impact-how-box{font-size:12px;color:#1e293b;background:#f8fafc;border-left:3px solid #3b82f6;padding:4px 8px;border-radius:4px;margin:4px 0}' +
  '.disability-chart{display:flex;flex-direction:column;gap:10px;margin:12px 0 22px;padding:14px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px}' +
  '.disability-chart-row{display:flex;flex-direction:column;gap:4px}' +
  '.disability-chart-label{font-size:13px;color:#0f172a}' +
  '.disability-bar-track{display:flex;height:14px;width:100%;background:#e2e8f0;border-radius:999px;overflow:hidden}' +
  '.disability-bar-seg{display:block;height:100%}.seg-blocks{background:#dc2626}.seg-hinders{background:#d97706}.seg-inc{background:#0284c7}' +
  '.disability-chart-meta{font-size:12px;color:#475569}' +
  '.flt-select{background:#fff;color:#1e293b;border:1px solid #cbd5e1;border-radius:999px;padding:4px 10px;font-size:12px;font-weight:600}' +
  '.flt-search{background:#fff;color:#1e293b;border:1px solid #cbd5e1;border-radius:999px;padding:4px 12px;font-size:12px;min-width:220px}' +
  '.report-mode-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;margin:0 0 18px;padding:10px 12px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px}' +
  '.ticket-action-wrap{margin-top:6px}' +
  '.copy-ticket-btn{background:#f8fafc;color:#0f172a;border:1px solid #cbd5e1;border-radius:6px;padding:3px 8px;font-size:11px;font-weight:700;cursor:pointer}' +
  '.copy-ticket-btn:hover{background:#e2e8f0}' +
  'body.executive-mode .exec-hide{display:none!important}' +
  '[hidden]{display:none!important}@media print{.filter-controls,.report-mode-bar,.copy-ticket-btn{display:none!important}body{background:#fff;padding:0}.container{box-shadow:none;padding:0}body.executive-mode .exec-hide{display:none!important}}';

export const REPORT_INTERACTIVE_SCRIPT =
  '(function(){' +
  'var sev="all",cat="all",dis="all",cStatus="all",lStatus="all",langKind="all",covFilter="all",grouped=false,persona="all",searchQuery="",execMode=false;' +
  'function norm(s){return String(s||"").normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").toLowerCase().trim();}' +
  'function setPressed(sel,attr,val){document.querySelectorAll(sel).forEach(function(b){b.setAttribute("aria-pressed",b.getAttribute(attr)===val?"true":"false");});}' +
  'function syncGroupedUi(){var gBtn=document.getElementById("toggle-group-btn");if(gBtn)gBtn.setAttribute("aria-pressed",String(grouped));' +
  'var d=document.getElementById("issues-detailed-wrap"),g=document.getElementById("issues-grouped-wrap");' +
  'if(d&&g){d.hidden=grouped;g.hidden=!grouped;}}' +
  'function syncExecUi(){document.body.classList.toggle("executive-mode",execMode);' +
  'var eBtn=document.getElementById("toggle-executive-btn");if(eBtn)eBtn.setAttribute("aria-pressed",String(execMode));}' +
  'function applyIssueFilters(){var q=norm(searchQuery);document.querySelectorAll("#issues-detailed-body tr[data-severity]").forEach(function(r){' +
  'var okS=sev==="all"||r.getAttribute("data-severity")===sev;' +
  'var okC=cat==="all"||r.getAttribute("data-category")===cat;' +
  'var dList=(r.getAttribute("data-disabilities")||"").split(",");' +
  'var okD=dis==="all"||dList.indexOf(dis)!==-1;' +
  'var okP=persona!=="content"||r.getAttribute("data-content-editor")==="true";' +
  'var hay=r.getAttribute("data-search-text")||norm(r.textContent);' +
  'var okQ=!q||hay.indexOf(q)!==-1;' +
  'r.hidden=!(okS&&okC&&okD&&okP&&okQ);});}' +
  'function applyContrastFilters(){document.querySelectorAll("#contrast-body tr[data-status]").forEach(function(r){' +
  'r.hidden=!(cStatus==="all"||r.getAttribute("data-status")===cStatus);});}' +
  'function applyLinearFilters(){document.querySelectorAll("#linear-flow-body tr[data-linear-status]").forEach(function(r){' +
  'r.hidden=!(lStatus==="all"||r.getAttribute("data-linear-status")===lStatus);});}' +
  'function applyLangFilters(){document.querySelectorAll("#lang-findings-body tr[data-lang-kind]").forEach(function(r){' +
  'r.hidden=!(langKind==="all"||r.getAttribute("data-lang-kind")===langKind);});}' +
  'function applyCoverageFilters(){document.querySelectorAll("#coverage-matrix-body tr[data-cov-status]").forEach(function(r){' +
  'var st=r.getAttribute("data-cov-status")||"";var kd=r.getAttribute("data-cov-kind")||"";' +
  'var ok=covFilter==="all"||(covFilter==="not-tested"?kd==="not-tested":covFilter==="pending"?(st==="manual-pending"||st==="not-evaluated"):st===covFilter);' +
  'r.hidden=!ok;});}' +
  'document.querySelectorAll("[data-issue-sev]").forEach(function(btn){btn.addEventListener("click",function(){' +
  'sev=btn.getAttribute("data-issue-sev")||"all";setPressed("[data-issue-sev]","data-issue-sev",sev);applyIssueFilters();});});' +
  'document.querySelectorAll("[data-issue-cat]").forEach(function(btn){btn.addEventListener("click",function(){' +
  'cat=btn.getAttribute("data-issue-cat")||"all";setPressed("[data-issue-cat]","data-issue-cat",cat);applyIssueFilters();});});' +
  'var disSel=document.getElementById("issue-disability-filter");' +
  'if(disSel){disSel.addEventListener("change",function(){dis=disSel.value||"all";applyIssueFilters();});}' +
  'document.querySelectorAll("[data-contrast-filter]").forEach(function(btn){btn.addEventListener("click",function(){' +
  'cStatus=btn.getAttribute("data-contrast-filter")||"all";setPressed("[data-contrast-filter]","data-contrast-filter",cStatus);applyContrastFilters();});});' +
  'document.querySelectorAll("[data-linear-filter]").forEach(function(btn){btn.addEventListener("click",function(){' +
  'lStatus=btn.getAttribute("data-linear-filter")||"all";setPressed("[data-linear-filter]","data-linear-filter",lStatus);applyLinearFilters();});});' +
  'document.querySelectorAll("[data-lang-filter]").forEach(function(btn){btn.addEventListener("click",function(){' +
  'langKind=btn.getAttribute("data-lang-filter")||"all";setPressed("[data-lang-filter]","data-lang-filter",langKind);applyLangFilters();});});' +
  'document.querySelectorAll("[data-cov-filter]").forEach(function(btn){btn.addEventListener("click",function(){' +
  'covFilter=btn.getAttribute("data-cov-filter")||"all";setPressed("[data-cov-filter]","data-cov-filter",covFilter);applyCoverageFilters();});});' +
  'var gBtn=document.getElementById("toggle-group-btn");' +
  'if(gBtn){gBtn.addEventListener("click",function(){grouped=!grouped;syncGroupedUi();});}' +
  'var sInput=document.getElementById("issue-search-input");' +
  'if(sInput){sInput.addEventListener("input",function(){searchQuery=sInput.value||"";applyIssueFilters();});}' +
  'var eBtn=document.getElementById("toggle-executive-btn");' +
  'if(eBtn){eBtn.addEventListener("click",function(){execMode=!execMode;syncExecUi();});}' +
  'document.querySelectorAll("[data-report-persona]").forEach(function(btn){btn.addEventListener("click",function(){' +
  'persona=btn.getAttribute("data-report-persona")||"all";setPressed("[data-report-persona]","data-report-persona",persona);' +
  'if(persona==="dev"){grouped=true;execMode=false;}' +
  'else if(persona==="content"){grouped=false;execMode=false;}' +
  'else if(persona==="manager"){grouped=false;execMode=true;}' +
  'else{grouped=false;execMode=false;}' +
  'syncGroupedUi();syncExecUi();applyIssueFilters();});});' +
  'document.querySelectorAll(".copy-ticket-btn").forEach(function(btn){btn.addEventListener("click",function(){' +
  'var text=btn.getAttribute("data-ticket")||"";var done=function(){var prev=btn.textContent;btn.textContent="✓ Copiado!";setTimeout(function(){btn.textContent=prev;},1800);};' +
  'if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(text).then(done,function(){});}else{' +
  'var ta=document.createElement("textarea");ta.value=text;ta.style.position="fixed";ta.style.opacity="0";document.body.appendChild(ta);ta.select();try{document.execCommand("copy");done();}catch(e){}document.body.removeChild(ta);}' +
  '});});' +
  '})();';
