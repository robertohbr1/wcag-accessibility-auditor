let latestReport = null;
let latestActionPlan = null;
let latestPlanMarkdown = '';
let latestSessionDiff = { hasBaseline: false, newIds: new Set() };
let localSuppressions = [];
let contentEditorRuleIds = new Set();
let showCoverageView = false;
let showStructureView = false;
let isTriageCollapsed = false;
let winNarratorRunning = false;

const NARRATOR_HOST_NAME = 'com.wcag_auditor.narrator_host';

function sendNativeNarratorCommand(action) {
  return new Promise((resolve) => {
    if (!chrome.runtime || typeof chrome.runtime.sendNativeMessage !== 'function') {
      resolve({ ok: false, running: false, error: 'Native Messaging indisponível.' });
      return;
    }
    chrome.runtime.sendNativeMessage(NARRATOR_HOST_NAME, { action }, (response) => {
      if (chrome.runtime.lastError) {
        resolve({ ok: false, running: false, error: chrome.runtime.lastError.message });
        return;
      }
      resolve(response || { ok: false, running: false, error: 'Sem resposta do host nativo.' });
    });
  });
}

function syncWinNarratorButton() {
  const btn = document.getElementById('btn-win-narrator');
  if (!btn) return;
  btn.setAttribute('aria-pressed', String(winNarratorRunning));
  btn.textContent = winNarratorRunning ? '🔇 Parar Narrador Win' : '🔊 Narrador Windows';
}

const RESOLVE_ELEMENT_FN =
  'function __wcagResolveEl(sel){if(!sel)return null;var parts=sel.split(/\\s+(>>>|>>)\\s+/);var ctx=document;var el=null;for(var i=0;i<parts.length;i+=2){var seg=parts[i].trim();if(!seg)continue;try{el=ctx.querySelector(seg);}catch(e){return null;}if(!el)return null;var op=parts[i+1];if(op===">>>"){if(!el.shadowRoot)return null;ctx=el.shadowRoot;}else if(op===">>"){try{if(!el.contentDocument)return null;ctx=el.contentDocument;}catch(e){return null;}}}return el;}';

function buildApplyHtmlInPageScript(issueId, selector, html) {
  const keyJson = JSON.stringify(issueId);
  const selJson = JSON.stringify(selector);
  const htmlJson = JSON.stringify(html);
  return `(function(){try{${RESOLVE_ELEMENT_FN}
var raw=(${htmlJson}||"").trim();
if(!raw)return {ok:false,error:"Informe um trecho HTML ou CSS válido antes de aplicar."};
window.__wcagHtmlPreviewBackups=window.__wcagHtmlPreviewBackups||{};
var map=window.__wcagHtmlPreviewBackups;
var rec=map[${keyJson}];
var target=(rec&&rec.orig)||__wcagResolveEl(${selJson});
var styleWrap=/^\\s*<style\\b[^>]*>([\\s\\S]*?)<\\/style>\\s*$/i.exec(raw);
var cssInner=styleWrap?styleWrap[1]:raw;
var cssStripped=cssInner.replace(/\\/\\*[\\s\\S]*?\\*\\//g,"").replace(/<!--[\\s\\S]*?-->/g,"").trim();
var looksHtml=/<[a-z][\\s\\S]*?>/i.test(cssStripped);
var looksCssBlock=/[^{}]+\\{[^{}]*\\}/.test(cssStripped);
var cssLines=cssStripped.split(/\\r?\\n|;/).map(function(l){return l.trim();}).filter(Boolean);
var looksBareCss=!looksHtml&&cssLines.length>0&&cssLines.every(function(l){return /^[a-zA-Z-]+\\s*:\\s*[^;{}]+;?$/.test(l);});
var isCss=Boolean(styleWrap)||(!looksHtml&&(looksCssBlock||looksBareCss));
if(isCss){
  var baseCss=looksCssBlock?cssStripped:(${selJson}+" {\\n  "+cssLines.map(function(l){return l.endsWith(";")?l:l+";";}).join("\\n  ")+"\\n}");
  var boosted=baseCss.replace(/\\{([^{}]*)\\}/g,function(_,body){var out=body.split(";").map(function(d){var t=d.trim();if(!t)return "";var c=t.indexOf(":");if(c===-1)return t;var p=t.slice(0,c).trim();var v=t.slice(c+1).trim();if(!p||!v||p.indexOf("--")===0||/!important\\s*$/i.test(v))return p+": "+v;return p+": "+v+" !important";}).filter(Boolean).join("; ");return out?"{ "+out+"; }":"{}";});
  if(rec&&rec.kind!=="style"){if(rec.kind==="attributes"){if(rec.prevAttrs){Object.keys(rec.prevAttrs).forEach(function(k){if(rec.prevAttrs[k]===null)rec.orig.removeAttribute(k);else rec.orig.setAttribute(k,rec.prevAttrs[k]);});}if(rec.prevTitle&&rec.prevTitle.el)rec.prevTitle.el.textContent=rec.prevTitle.text;if(rec.added)rec.added.forEach(function(n){n.parentNode&&n.parentNode.removeChild(n);});}else if(rec.nodes){var f0=rec.nodes.find(function(n){return n.parentNode;});if(f0&&f0.parentNode)f0.parentNode.insertBefore(rec.orig,f0);rec.nodes.forEach(function(n){n.parentNode&&n.parentNode.removeChild(n);});}delete map[${keyJson}];rec=null;}
  var docC=(target&&target.ownerDocument)||document;
  var styleEl=(rec&&rec.styleEl&&rec.styleEl.parentNode)?rec.styleEl:docC.createElement("style");
  styleEl.setAttribute("data-wcag-live-css",${keyJson});
  styleEl.textContent=boosted;
  if(!styleEl.parentNode){var root=target?target.getRootNode():docC;var mount=(root&&root.host)?root:(docC.head||docC.documentElement);mount.appendChild(styleEl);}
  if(target&&typeof target.scrollIntoView==="function"){try{target.scrollIntoView({behavior:"smooth",block:"center"});}catch(e){}}
  if(target&&/:focus/i.test(raw)&&typeof target.focus==="function"){try{target.focus({preventScroll:true});}catch(e){}}
  map[${keyJson}]={kind:"style",orig:target,styleEl:styleEl,nodes:[]};
  return {ok:true,mode:"css"};
}
if(rec&&rec.kind==="style"){rec.styleEl&&rec.styleEl.parentNode&&rec.styleEl.parentNode.removeChild(rec.styleEl);delete map[${keyJson}];rec=null;}
if(!target){return {ok:false,error:"Elemento não encontrado no DOM atual."};}
var doc=target.ownerDocument||document;
function isSafeAttr(n,v){var ln=n.toLowerCase();if(ln.indexOf("on")===0)return false;if((ln==="href"||ln==="src")&&/^\\s*javascript:/i.test(v))return false;return true;}
function sanitize(root){root.querySelectorAll("script").forEach(function(s){s.remove();});Array.from(root.querySelectorAll("*")).forEach(function(el){Array.from(el.attributes).forEach(function(a){if(!isSafeAttr(a.name,a.value))el.removeAttribute(a.name);});});}
function parseFrag(h){try{var t=doc.createElement("template");t.innerHTML=h;sanitize(t.content);return {ok:true,nodes:Array.from(t.content.childNodes)};}catch(te){try{var p=new DOMParser().parseFromString("<!DOCTYPE html><body>"+h+"</body>","text/html");sanitize(p.body);return {ok:true,nodes:Array.from(p.body.childNodes).map(function(n){return doc.importNode(n,true);})};}catch(pe){return {ok:false,error:"Falha ao interpretar HTML: "+(te&&te.message||String(te))};}}}
function syncAttrs(dst,src,saved){Array.from(src.attributes).forEach(function(a){if(!isSafeAttr(a.name,a.value))return;if(!Object.prototype.hasOwnProperty.call(saved,a.name))saved[a.name]=dst.getAttribute(a.name);dst.setAttribute(a.name,a.value);});}
function pulseEl(el){if(!el||!el.style)return;try{el.scrollIntoView({behavior:"smooth",block:"center"});}catch(e){}var prev=el.style.outline;el.style.outline="3px solid #16a34a";setTimeout(function(){try{el.style.outline=prev;}catch(e){}},1600);}
var tag=target.tagName.toLowerCase();
if(tag==="html"){
  if(!/^<html\\b/i.test(raw))return {ok:false,error:"Para <html>, informe a tag de abertura (ex.: <html lang=\\"pt-BR\\">)."};
  var ph=new DOMParser().parseFromString(raw,"text/html").documentElement;
  var savedH=(rec&&rec.prevAttrs)||{};
  syncAttrs(target,ph,savedH);
  map[${keyJson}]={kind:"attributes",orig:target,prevAttrs:savedH,nodes:[]};
  return {ok:true,mode:"html"};
}
if(tag==="head"){
  var hd=new DOMParser().parseFromString("<!DOCTYPE html><head>"+raw+"</head>","text/html").head;
  sanitize(hd);
  var prevTitle=rec&&rec.prevTitle;
  var added=(rec&&rec.added)||[];
  var newTitle=hd.querySelector("title");
  if(newTitle){var curTitle=target.querySelector("title");if(curTitle){if(!prevTitle)prevTitle={el:curTitle,text:curTitle.textContent||""};curTitle.textContent=newTitle.textContent||"";}else{var impT=doc.importNode(newTitle,true);target.appendChild(impT);added.push(impT);}}
  Array.from(hd.children).forEach(function(ch){if(ch.tagName.toLowerCase()==="title")return;var imp=doc.importNode(ch,true);target.appendChild(imp);added.push(imp);});
  map[${keyJson}]={kind:"attributes",orig:target,prevAttrs:{},prevTitle:prevTitle,added:added,nodes:[]};
  return {ok:true,mode:"html"};
}
if(tag==="body"){
  var savedB=(rec&&rec.prevAttrs)||{};
  var addedB=(rec&&rec.added)||[];
  if(/^<body\\b/i.test(raw)){
    var pb=new DOMParser().parseFromString(raw,"text/html").body;
    syncAttrs(target,pb,savedB);
    map[${keyJson}]={kind:"attributes",orig:target,prevAttrs:savedB,added:addedB,nodes:[]};
    return {ok:true,mode:"html"};
  }
  var fb=parseFrag(raw);if(!fb.ok)return fb;
  if(!fb.nodes.length)return {ok:false,error:"Nenhum elemento válido gerado."};
  addedB.forEach(function(o){o.parentNode&&o.parentNode.removeChild(o);});
  var firstChild=target.firstChild;var newAdded=[];
  fb.nodes.forEach(function(n){target.insertBefore(n,firstChild);newAdded.push(n);});
  var primB=newAdded.find(function(n){return n.nodeType===1;});
  if(primB)pulseEl(primB);
  map[${keyJson}]={kind:"attributes",orig:target,prevAttrs:savedB,added:newAdded,nodes:[]};
  return {ok:true,mode:"html"};
}
var frag=parseFrag(raw);if(!frag.ok)return frag;
if(!frag.nodes.length)return {ok:false,error:"Nenhum elemento válido gerado."};
var anchor=null;var oldNodes=[];
if(rec&&rec.nodes){anchor=rec.nodes.find(function(n){return n.parentNode;});oldNodes=rec.nodes;}
else{var shared=Object.values(map).find(function(r){return r.orig===target&&r.nodes&&r.nodes.some(function(n){return n.parentNode;});});if(shared){anchor=shared.nodes.find(function(n){return n.parentNode;});oldNodes=shared.nodes;}else{anchor=target;}}
if(!anchor||!anchor.parentNode)return {ok:false,error:"Elemento original não está mais conectado ao DOM."};
var parent=anchor.parentNode;
frag.nodes.forEach(function(n){parent.insertBefore(n,anchor);});
if(oldNodes.length){oldNodes.forEach(function(o){o.parentNode&&o.parentNode.removeChild(o);});}else{parent.removeChild(target);}
var prim=frag.nodes.find(function(n){return n.nodeType===1;});
if(prim)pulseEl(prim);
map[${keyJson}]={kind:"replace",orig:rec?rec.orig:target,nodes:frag.nodes};
return {ok:true,mode:"html"};
}catch(err){return {ok:false,error:(err&&err.message)||String(err)};}})()`;
}

function buildRestoreHtmlInPageScript(issueId) {
  const keyJson = JSON.stringify(issueId);
  return `(function(){try{var map=window.__wcagHtmlPreviewBackups||{};var rec=map[${keyJson}];if(!rec)return {ok:false,error:"Nenhuma edição ativa para restaurar."};if(rec.kind==="style"){rec.styleEl&&rec.styleEl.parentNode&&rec.styleEl.parentNode.removeChild(rec.styleEl);delete map[${keyJson}];return {ok:true};}if(rec.kind==="attributes"){if(rec.prevAttrs){Object.keys(rec.prevAttrs).forEach(function(k){if(rec.prevAttrs[k]===null)rec.orig.removeAttribute(k);else rec.orig.setAttribute(k,rec.prevAttrs[k]);});}if(rec.prevTitle&&rec.prevTitle.el){rec.prevTitle.el.textContent=rec.prevTitle.text;}if(rec.added){rec.added.forEach(function(n){n.parentNode&&n.parentNode.removeChild(n);});}delete map[${keyJson}];return {ok:true};}var first=rec.nodes.find(function(n){return n.parentNode;});if(first&&first.parentNode){first.parentNode.insertBefore(rec.orig,first);}rec.nodes.forEach(function(n){n.parentNode&&n.parentNode.removeChild(n);});delete map[${keyJson}];return {ok:true};}catch(err){return {ok:false,error:(err&&err.message)||String(err)};}})()`;
}

function buildReadSuggestedDraftInPageScript(issue) {
  const keyJson = JSON.stringify(issue.id);
  const selJson = JSON.stringify(issue.selector);
  const issueJson = JSON.stringify({
    ruleId: issue.ruleId,
    selector: issue.selector,
    snippet: issue.snippet,
    suggestedColorHex: issue.suggestedColorHex,
    fixExample: issue.fixExample,
  });
  return `(function(){try{${RESOLVE_ELEMENT_FN}var map=window.__wcagHtmlPreviewBackups||{};var rec=map[${keyJson}];var el=(rec&&rec.orig)||__wcagResolveEl(${selJson});if(window.WcagAuditorCore&&window.WcagAuditorCore.buildSuggestedLiveDraft){return {ok:true,info:window.WcagAuditorCore.buildSuggestedLiveDraft(el,${issueJson})};}return {ok:false,error:"Helper buildSuggestedLiveDraft indisponível."};}catch(err){return {ok:false,error:(err&&err.message)||String(err)};}})()`;
}

function buildReadOuterHtmlInPageScript(issueId, selector) {
  const keyJson = JSON.stringify(issueId);
  const selJson = JSON.stringify(selector);
  return `(function(){try{${RESOLVE_ELEMENT_FN}var map=window.__wcagHtmlPreviewBackups||{};var rec=map[${keyJson}];var el=(rec&&rec.nodes&&rec.nodes.find(function(n){return n.nodeType===1;}))||__wcagResolveEl(${selJson});return el?{ok:true,html:el.outerHTML}:{ok:false,error:"Elemento não encontrado."};}catch(err){return {ok:false,error:(err&&err.message)||String(err)};}})()`;
}

async function focusSelectorInInspectedTab(selector) {
  const selJson = JSON.stringify(selector);
  await evalInPage(
    `(function(){${RESOLVE_ELEMENT_FN}var el=__wcagResolveEl(${selJson});if(!el)return false;el.scrollIntoView({behavior:'smooth',block:'center'});if(!el.hasAttribute('tabindex')&&!['A','BUTTON','INPUT','SELECT','TEXTAREA','SUMMARY'].includes(el.tagName)){el.setAttribute('tabindex','-1');el.addEventListener('blur',function(){el.removeAttribute('tabindex');},{once:true});}el.focus({preventScroll:true});return true;})()`,
  );
}

async function captureIssueEvidencePng(selector) {
  const selJson = JSON.stringify(selector);
  await evalInPage(
    `(function(){${RESOLVE_ELEMENT_FN}var el=__wcagResolveEl(${selJson});if(!el)return;el.scrollIntoView({block:'center'});window.__wcagPrevOutline=el.style.outline;window.__wcagPrevOutlineEl=el;el.style.outline='4px solid #dc2626';})()`,
  );
  await new Promise((r) => setTimeout(r, 120));
  const dataUrl = await new Promise((resolve, reject) => {
    chrome.tabs.captureVisibleTab(null, { format: 'png' }, (url) => {
      if (chrome.runtime.lastError || !url) {
        reject(new Error(chrome.runtime.lastError?.message || 'Falha ao capturar aba visível.'));
        return;
      }
      resolve(url);
    });
  });
  await evalInPage(
    `(function(){if(window.__wcagPrevOutlineEl){window.__wcagPrevOutlineEl.style.outline=window.__wcagPrevOutline||'';window.__wcagPrevOutlineEl=null;}})()`,
  );
  return dataUrl;
}

function syncTriageVisibility(hasTriage) {
  const triageBar = document.getElementById('triage-bar');
  const toggleBtn = document.getElementById('btn-toggle-triage');
  if (toggleBtn) {
    toggleBtn.hidden = !hasTriage;
    toggleBtn.setAttribute('aria-expanded', String(!isTriageCollapsed));
    toggleBtn.textContent = isTriageCollapsed
      ? '▸ Mostrar Por onde começar'
      : '▾ Ocultar Por onde começar';
  }
  if (triageBar) {
    triageBar.hidden = !hasTriage || isTriageCollapsed;
  }
}

function evalInPage(expression) {
  return new Promise((resolve, reject) => {
    chrome.devtools.inspectedWindow.eval(expression, (result, exceptionInfo) => {
      if (exceptionInfo && (exceptionInfo.isException || exceptionInfo.isError)) {
        reject(
          new Error(exceptionInfo.description || exceptionInfo.value || 'DevTools eval error'),
        );
        return;
      }
      resolve(result);
    });
  });
}

async function ensureCoreLibInjected() {
  const loaded = await evalInPage(
    'Boolean(window.WcagAuditorCore && window.WcagAuditorCore.runAccessibilityAuditAsync)',
  );
  if (loaded) return;
  const resp = await fetch(chrome.runtime.getURL('lib/a11y-auditor.core.js'));
  const code = await resp.text();
  await evalInPage(code);
}

async function ensureExportersLibInjected() {
  const loaded = await evalInPage(
    'Boolean(window.WcagAuditorExporters && window.WcagAuditorExporters.serializeReportToHtml)',
  );
  if (loaded) return;
  const resp = await fetch(chrome.runtime.getURL('lib/a11y-auditor.exporters.js'));
  const code = await resp.text();
  await evalInPage(code);
}

async function runDevtoolsAudit() {
  const summaryBar = document.getElementById('summary-bar');
  summaryBar.className = 'summary';
  summaryBar.textContent = 'Auditando página...';

  const includeAAA = document.getElementById('opt-aaa').checked;
  const profile = document.getElementById('opt-profile').value;

  try {
    await ensureCoreLibInjected();
    const optsJson = JSON.stringify({ includeAAA, profile });
    const rawPayload = await evalInPage(
      `(async function(){ var r = await window.WcagAuditorCore.runAccessibilityAuditAsync(document, window, ${optsJson}); var p = window.WcagAuditorCore.buildActionPlan(r); var editorIds = window.WcagAuditorCore.getContentEditorRuleIds ? window.WcagAuditorCore.getContentEditorRuleIds() : []; return JSON.stringify({ report: JSON.parse(window.WcagAuditorCore.serializeReportToJson(r)), plan: { summary: p.summary, issueMetaById: p.issueMetaById }, planMarkdown: window.WcagAuditorCore.formatActionPlanAsMarkdown(r, p), editorRuleIds: editorIds }); })()`,
    );
    const parsed = JSON.parse(rawPayload);
    latestReport = parsed.report;
    latestActionPlan = parsed.plan;
    latestPlanMarkdown = parsed.planMarkdown || '';
    contentEditorRuleIds = new Set(Array.isArray(parsed.editorRuleIds) ? parsed.editorRuleIds : []);
    localSuppressions = window.DevtoolsStorageHelper.loadSuppressions(latestReport.url);
    latestSessionDiff = window.DevtoolsStorageHelper.evaluateSessionBaseline(latestReport);
    showCoverageView = false;
    showStructureView = false;
    renderTriageBar();
    renderReport();
  } catch (err) {
    summaryBar.className = 'summary fail';
    summaryBar.textContent = `Erro ao auditar: ${err instanceof Error ? err.message : String(err)}`;
  }
}

async function injectPageOverlay() {
  const resp = await fetch(chrome.runtime.getURL('lib/a11y-auditor.bundle.js'));
  const code = await resp.text();
  await evalInPage(code);
}

function renderTriageBar() {
  const triageBar = document.getElementById('triage-bar');
  if (!triageBar || !latestActionPlan || !latestReport || latestReport.issues.length === 0) {
    syncTriageVisibility(false);
    return;
  }
  syncTriageVisibility(true);
  const s = latestActionPlan.summary;
  const projEl = document.getElementById('triage-projection');
  if (projEl) {
    const timeLabel = latestReport.performanceProfile
      ? ` · ${latestReport.performanceProfile.totalDurationMs} ms`
      : '';
    projEl.textContent = `Nota ${s.currentScore}/100 · ${s.certainCount} certeza${timeLabel}`;
  }

  const priority = document.getElementById('flt-priority').value;
  const chipConfigs = [
    {
      id: 'chip-urgent',
      mode: 'urgent',
      label:
        s.urgentScoreGain > 0
          ? `🔥 Urgentes (${s.urgentCount} · +${s.urgentScoreGain} pts)`
          : `🔥 Urgentes (${s.urgentCount})`,
    },
    {
      id: 'chip-quick-wins',
      mode: 'quick-win',
      label:
        s.quickWinScoreGain > 0
          ? `⚡ Ganhos Rápidos (${s.quickWinsCount} · +${s.quickWinScoreGain} pts)`
          : `⚡ Ganhos Rápidos (${s.quickWinsCount})`,
    },
    {
      id: 'chip-template',
      mode: 'template',
      label: `🧩 Template Global (${s.templateIssuesCount})`,
    },
  ];
  for (const cfg of chipConfigs) {
    const chip = document.getElementById(cfg.id);
    if (!chip) continue;
    const isActive = priority === cfg.mode;
    chip.textContent = cfg.label;
    chip.classList.toggle('active', isActive);
    chip.setAttribute('aria-pressed', String(isActive));
  }
}

function renderReport() {
  const summaryBar = document.getElementById('summary-bar');
  const resultsEl = document.getElementById('results');
  if (!latestReport) return;

  renderTriageBar();

  const score = latestReport.summary.accessibilityScore;
  const uxScore = latestReport.summary.usabilityScore;
  const scoreLabel = score ? ` · WCAG ${score.score}/100 (${score.grade})` : '';
  const uxLabel = uxScore ? ` · UX ${uxScore.score}/100 (${uxScore.grade})` : '';
  const iframeWarn =
    latestReport.skippedIframes && latestReport.skippedIframes.length > 0
      ? ` · ⚠ ${latestReport.skippedIframes.length} iframe(s) não auditado(s)`
      : '';
  summaryBar.className = `summary ${latestReport.summary.errorCount === 0 ? 'pass' : 'fail'}`;
  summaryBar.textContent =
    `${latestReport.pageTitle} — ${latestReport.summary.errorCount} erro(s), ` +
    `${latestReport.summary.warningCount} aviso(s)${scoreLabel}${uxLabel}${iframeWarn}`;

  for (const id of [
    'exp-html',
    'exp-json',
    'exp-sarif',
    'exp-vpat',
    'exp-earl',
    'exp-evidence-zip',
    'exp-statement',
    'exp-jira',
    'exp-azure',
    'btn-toggle-coverage',
    'btn-toggle-structure',
    'btn-pin-baseline',
  ]) {
    const el = document.getElementById(id);
    if (el) el.disabled = false;
  }

  const copyRcBtn = document.getElementById('btn-copy-suppressions-rc');
  if (copyRcBtn) {
    copyRcBtn.hidden = localSuppressions.length === 0;
    copyRcBtn.textContent = `Copiar .a11yrc.json (${localSuppressions.length})`;
  }

  if (showCoverageView) {
    window.DevtoolsRendererHelper.renderCoverageView(resultsEl, latestReport);
    return;
  }
  if (showStructureView) {
    window.DevtoolsRendererHelper.renderStructureView(
      resultsEl,
      latestReport,
      (sel) => {
        void evalInPage(`inspect(document.querySelector(${JSON.stringify(sel)}))`);
      },
      (sel) => {
        void (async () => {
          await focusSelectorInInspectedTab(sel);
          const res = await sendNativeNarratorCommand('start');
          if (res.ok) {
            winNarratorRunning = true;
            syncWinNarratorButton();
          } else {
            summaryBar.textContent =
              'Elemento focado! Pressione Win + Ctrl + Enter para ligar o Narrador do Windows (ou instale o host nativo).';
          }
        })();
      },
    );
    return;
  }

  const cat = document.getElementById('flt-category')?.value || 'all';
  const sev = document.getElementById('flt-severity').value;
  const lvl = document.getElementById('flt-level').value;
  const disability = document.getElementById('flt-disability').value;
  const confidence = document.getElementById('flt-confidence').value;
  const priority = document.getElementById('flt-priority').value;
  const sortBy = document.getElementById('flt-sort').value;
  const editorMode = Boolean(document.getElementById('opt-editor-mode')?.checked);
  const onlyNew = Boolean(document.getElementById('opt-only-new')?.checked);
  const showSuppressed = Boolean(document.getElementById('opt-show-suppressed')?.checked);
  const groupByRule = document.getElementById('opt-group-rule').checked;
  const query = document.getElementById('flt-search').value.trim().toLowerCase();
  const profile = document.getElementById('opt-profile').value;
  const metaMap = (latestActionPlan && latestActionPlan.issueMetaById) || {};
  const {
    DISABILITY_SHORT_LABELS,
    INTENSITY_SHORT_LABELS,
    AT_SHORT_LABELS,
    copyTextToClipboard,
    formatTicketMarkdownLocal,
    appendFixPreviewAndColor,
    buildInlineSuppressForm,
  } = window.DevtoolsRendererHelper;

  const hasActiveFilters =
    cat !== 'all' ||
    sev !== 'all' ||
    lvl !== 'all' ||
    disability !== 'all' ||
    confidence !== 'all' ||
    priority !== 'all' ||
    editorMode ||
    onlyNew ||
    showSuppressed ||
    Boolean(query) ||
    groupByRule;
  const clearBtn = document.getElementById('btn-clear-filters');
  if (clearBtn) clearBtn.hidden = !hasActiveFilters;

  const filtered = latestReport.issues.filter((issue) => {
    const suppressed = window.DevtoolsStorageHelper.findActiveSuppression(issue, localSuppressions);
    if (!showSuppressed && suppressed) return false;
    if (onlyNew && latestSessionDiff.hasBaseline && !latestSessionDiff.newIds.has(issue.id)) {
      return false;
    }
    if (cat !== 'all' && issue.category !== cat) return false;
    if (editorMode && !contentEditorRuleIds.has(issue.ruleId)) return false;
    if (sev !== 'all' && issue.severity !== sev) return false;
    if (lvl !== 'all' && issue.wcagLevel !== lvl) return false;
    const issueConfidence = issue.confidence || 'certain';
    if (confidence !== 'all' && issueConfidence !== confidence) return false;
    if (priority !== 'all') {
      const meta = metaMap[issue.id];
      if (!meta) return false;
      if (priority === 'urgent' && meta.tier !== 'blocker' && meta.tier !== 'critical')
        return false;
      if (priority === 'quick-win' && meta.tier !== 'quick-win' && meta.effort !== 'low')
        return false;
      if (priority === 'template' && !meta.isTemplateWide) return false;
    }
    if (disability !== 'all') {
      const list = issue.affectedDisabilities || [];
      if (!list.some((d) => d.group === disability)) return false;
    }
    if (query) {
      const hay =
        `${issue.title} ${issue.ruleId} ${issue.selector} ${issue.wcagCriterion} ${issue.userImpactSummary || ''}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  if (sortBy === 'priority') {
    filtered.sort((a, b) => {
      const sa = metaMap[a.id] ? metaMap[a.id].impactScore : 0;
      const sb = metaMap[b.id] ? metaMap[b.id].impactScore : 0;
      if (sb !== sa) return sb - sa;
      return a.severity === b.severity ? 0 : a.severity === 'error' ? -1 : 1;
    });
  } else if (sortBy === 'severity') {
    filtered.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === 'error' ? -1 : 1));
  }

  resultsEl.innerHTML = '';
  if (filtered.length === 0) {
    resultsEl.textContent = 'Nenhum problema corresponde aos filtros selecionados.';
    return;
  }

  for (const issue of filtered) {
    const card = document.createElement('article');
    card.className = `card ${issue.severity === 'warning' ? 'warning' : ''}`;
    const priorityMeta = metaMap[issue.id];
    const refText =
      profile === 'en-301-549'
        ? issue.en301549Clause || ''
        : profile === 'rgaa-4.1'
          ? issue.rgaaCriterion || ''
          : issue.emagRecommendation || '';

    const meta = document.createElement('div');
    meta.className = 'card-meta';
    const pill = document.createElement('span');
    pill.className = 'pill';
    pill.textContent = issue.severity === 'error' ? 'ERRO' : 'AVISO';
    meta.appendChild(pill);
    if (latestSessionDiff.hasBaseline && latestSessionDiff.newIds.has(issue.id)) {
      const newPill = document.createElement('span');
      newPill.className = 'pill pill-new';
      newPill.textContent = '🆕 NOVO';
      meta.appendChild(newPill);
    }
    if (priorityMeta) {
      const tierPill = document.createElement('span');
      tierPill.className = `pill pill-tier-${priorityMeta.tier}`;
      tierPill.textContent = priorityMeta.tierLabel;
      const effPill = document.createElement('span');
      effPill.className = 'pill pill-effort';
      effPill.textContent = priorityMeta.effortLabel;
      meta.append(tierPill, effPill);
    }
    meta.appendChild(document.createTextNode(`${issue.wcagCriterion} (${issue.wcagLevel})`));
    if (refText) meta.appendChild(document.createTextNode(` · ${refText}`));

    const title = document.createElement('div');
    title.className = 'card-title';
    title.textContent = issue.title;
    const desc = document.createElement('div');
    desc.className = 'card-desc';
    desc.textContent = `${issue.description} Ação: ${issue.recommendation}`;
    card.append(meta, title);

    const disabilities = issue.affectedDisabilities || [];
    if (disabilities.length > 0) {
      const impactRow = document.createElement('div');
      impactRow.className = 'impact-row';
      for (const entry of disabilities) {
        const badge = document.createElement('span');
        badge.className = `pill-impact pill-impact-${entry.intensity}`;
        badge.textContent = `${DISABILITY_SHORT_LABELS[entry.group] || entry.group} (${INTENSITY_SHORT_LABELS[entry.intensity] || entry.intensity})`;
        impactRow.appendChild(badge);
      }
      card.appendChild(impactRow);
    }

    const techs = issue.assistiveTechnologies || [];
    if (techs.length > 0) {
      const atEl = document.createElement('div');
      atEl.className = 'impact-at';
      atEl.textContent = `TA: ${techs.map((t) => AT_SHORT_LABELS[t] || t).join(' · ')}`;
      card.appendChild(atEl);
    }
    card.append(desc);
    appendFixPreviewAndColor(card, issue);

    const footer = document.createElement('div');
    footer.className = 'card-footer';
    const code = document.createElement('code');
    code.textContent = issue.selector;

    const actions = document.createElement('div');
    actions.className = 'card-actions';

    const fpBtn = document.createElement('button');
    fpBtn.type = 'button';
    fpBtn.className = 'btn-sec';
    fpBtn.textContent = 'Falso positivo';
    let openForm = null;
    fpBtn.addEventListener('click', () => {
      if (openForm) {
        openForm.remove();
        openForm = null;
        return;
      }
      openForm = buildInlineSuppressForm(
        issue,
        (entry) => {
          localSuppressions = [
            ...localSuppressions.filter(
              (s) => !(s.ruleId === entry.ruleId && s.selector === entry.selector),
            ),
            { ...entry, id: `sup-${Date.now()}`, createdAtIso: new Date().toISOString() },
          ];
          window.DevtoolsStorageHelper.saveSuppressions(latestReport.url, localSuppressions);
          renderReport();
        },
        () => {
          openForm?.remove();
          openForm = null;
        },
      );
      card.appendChild(openForm);
    });

    const ticketBtn = document.createElement('button');
    ticketBtn.type = 'button';
    ticketBtn.className = 'btn-sec';
    ticketBtn.textContent = 'Copiar tarefa';
    ticketBtn.addEventListener('click', () =>
      copyTextToClipboard(
        formatTicketMarkdownLocal(issue, priorityMeta),
        ticketBtn,
        'Copiar tarefa',
      ),
    );

    const inspectBtn = document.createElement('button');
    inspectBtn.type = 'button';
    inspectBtn.className = 'btn-sec';
    inspectBtn.textContent = 'Inspecionar nó';
    inspectBtn.addEventListener('click', () => {
      void evalInPage(
        `(function(){${RESOLVE_ELEMENT_FN}var el=__wcagResolveEl(${JSON.stringify(issue.selector)});if(el)inspect(el);})()`,
      );
    });

    const narrateBtn = document.createElement('button');
    narrateBtn.type = 'button';
    narrateBtn.className = 'btn-sec';
    narrateBtn.textContent = '🔊 Narrar Win';
    narrateBtn.addEventListener('click', () => {
      void (async () => {
        await focusSelectorInInspectedTab(issue.selector);
        const res = await sendNativeNarratorCommand('start');
        if (res.ok) {
          winNarratorRunning = true;
          syncWinNarratorButton();
          summaryBar.textContent = `Narrador do Windows iniciado sobre ${issue.selector}.`;
        } else {
          summaryBar.textContent =
            'Elemento focado! Pressione Win + Ctrl + Enter para ligar o Narrador (instale o host nativo para 1 clique).';
        }
      })();
    });

    const evidenceBtn = document.createElement('button');
    evidenceBtn.type = 'button';
    evidenceBtn.className = 'btn-sec';
    evidenceBtn.textContent = issue.screenshotDataUrl ? 'Evidência ✓' : '📷 Evidência';
    evidenceBtn.addEventListener('click', () => {
      void (async () => {
        try {
          issue.screenshotDataUrl = await captureIssueEvidencePng(issue.selector);
          renderReport();
        } catch (err) {
          summaryBar.className = 'summary fail';
          summaryBar.textContent = `Erro ao capturar evidência: ${err instanceof Error ? err.message : String(err)}`;
        }
      })();
    });

    let openHtmlEditor = null;
    const testHtmlBtn = document.createElement('button');
    testHtmlBtn.type = 'button';
    testHtmlBtn.className = 'btn-sec';
    testHtmlBtn.textContent = '✏️ Testar HTML';
    testHtmlBtn.addEventListener('click', () => {
      if (openHtmlEditor) {
        openHtmlEditor.remove();
        openHtmlEditor = null;
        return;
      }
      openHtmlEditor = window.DevtoolsRendererHelper.buildHtmlPreviewEditor(
        issue,
        async (html, onStatus) => {
          try {
            const res = await evalInPage(
              buildApplyHtmlInPageScript(issue.id, issue.selector, html),
            );
            if (res && res.ok) {
              onStatus(
                res.mode === 'css'
                  ? 'CSS aplicado temporariamente na página (pode afetar outros elementos correspondentes)!'
                  : 'Alteração aplicada temporariamente na página!',
                true,
              );
            } else {
              onStatus(
                `Erro: ${(res && res.error) || 'Não foi possível aplicar a alteração.'}`,
                false,
              );
            }
          } catch (err) {
            onStatus(`Erro ao aplicar: ${err instanceof Error ? err.message : String(err)}`, false);
          }
        },
        async (onStatus) => {
          try {
            const res = await evalInPage(buildRestoreHtmlInPageScript(issue.id));
            if (res && res.ok) {
              onStatus('Elemento original restaurado.', true);
            } else {
              onStatus((res && res.error) || 'Nenhuma edição ativa.', false);
            }
          } catch (err) {
            onStatus(
              `Erro ao restaurar: ${err instanceof Error ? err.message : String(err)}`,
              false,
            );
          }
        },
        undefined,
        async () => {
          const res = await evalInPage(buildReadOuterHtmlInPageScript(issue.id, issue.selector));
          if (res && res.ok) return res.html;
          throw new Error((res && res.error) || 'Elemento não encontrado.');
        },
        async () => {
          await ensureCoreLibInjected();
          const res = await evalInPage(buildReadSuggestedDraftInPageScript(issue));
          if (res && res.ok && res.info) return res.info;
          return null;
        },
      );
      card.appendChild(openHtmlEditor);
    });

    actions.append(fpBtn, ticketBtn, inspectBtn, narrateBtn, evidenceBtn, testHtmlBtn);
    footer.append(code, actions);
    card.append(footer);
    if (issue.screenshotDataUrl) {
      const evBox = document.createElement('div');
      evBox.className = 'evidence-preview';
      const img = document.createElement('img');
      img.src = issue.screenshotDataUrl;
      img.alt = `Evidência visual de ${issue.title}`;
      const evActions = document.createElement('div');
      evActions.className = 'card-actions';
      const dlBtn = document.createElement('button');
      dlBtn.type = 'button';
      dlBtn.className = 'btn-sec';
      dlBtn.textContent = 'Baixar PNG';
      dlBtn.addEventListener('click', () => {
        const a = document.createElement('a');
        a.href = issue.screenshotDataUrl;
        a.download = `evidencia-${issue.id}.png`;
        a.click();
      });
      const rmBtn = document.createElement('button');
      rmBtn.type = 'button';
      rmBtn.className = 'btn-sec';
      rmBtn.textContent = 'Remover';
      rmBtn.addEventListener('click', () => {
        delete issue.screenshotDataUrl;
        renderReport();
      });
      evActions.append(dlBtn, rmBtn);
      evBox.append(img, evActions);
      card.appendChild(evBox);
    }
    resultsEl.appendChild(card);
  }
}

async function downloadExport(format) {
  if (!latestReport) return;
  const locale = document.getElementById('opt-locale').value;
  const profile = document.getElementById('opt-profile').value;
  const includeAAA = document.getElementById('opt-aaa').checked;
  const optsJson = JSON.stringify({ locale, profile, includeAAA });
  const reportJson = JSON.stringify(latestReport);

  if (format === 'json') {
    const blob = new Blob([JSON.stringify(latestReport, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'devtools-a11y.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }

  await ensureExportersLibInjected();
  let expr;
  let ext = format;
  let mime = 'text/plain;charset=utf-8';
  if (format === 'html') {
    expr = `window.WcagAuditorExporters.serializeReportToHtml(${reportJson}, ${optsJson})`;
    mime = 'text/html;charset=utf-8';
  } else if (format === 'sarif') {
    expr = `window.WcagAuditorExporters.serializeReportToSarif(${reportJson})`;
    mime = 'application/sarif+json;charset=utf-8';
  } else if (format === 'vpat') {
    expr = `window.WcagAuditorExporters.serializeReportToVpatMarkdown(${reportJson}, undefined, ${optsJson})`;
    ext = 'vpat.md';
    mime = 'text/markdown;charset=utf-8';
  } else if (format === 'earl') {
    expr = `window.WcagAuditorExporters.serializeReportToEarlJsonLd(${reportJson}, ${optsJson})`;
    ext = 'earl.jsonld';
    mime = 'application/ld+json;charset=utf-8';
  } else if (format === 'statement') {
    expr = `window.WcagAuditorExporters.generateAccessibilityStatementMarkdown(${reportJson}, { organizationName: 'Instituição Responsável', productName: ${JSON.stringify(latestReport.pageTitle || 'Portal')}, locale: ${JSON.stringify(locale)} })`;
    ext = 'declaracao.md';
    mime = 'text/markdown;charset=utf-8';
  } else if (format === 'jira-csv') {
    expr = `window.WcagAuditorExporters.serializeTicketsToJiraCsv(window.WcagAuditorExporters.buildActionableTickets(${reportJson}))`;
    ext = 'jira.csv';
    mime = 'text/csv;charset=utf-8';
  } else if (format === 'azure-csv') {
    expr = `window.WcagAuditorExporters.serializeTicketsToAzureDevOpsCsv(window.WcagAuditorExporters.buildActionableTickets(${reportJson}))`;
    ext = 'azure-devops.csv';
    mime = 'text/csv;charset=utf-8';
  } else {
    expr = `Array.from(window.WcagAuditorExporters.buildAuditEvidenceZip(${reportJson}, ${optsJson}))`;
    ext = 'evidencias.zip';
    mime = 'application/zip';
  }

  const content = await evalInPage(expr);
  const blobPart = format === 'evidence-zip' ? new Uint8Array(content) : content;
  const blob = new Blob([blobPart], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `devtools-a11y.${ext}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function bindRegionToggle(buttonId, regionId, expandedLabel, collapsedLabel) {
  const btn = document.getElementById(buttonId);
  const region = document.getElementById(regionId);
  if (!btn || !region) return;
  btn.addEventListener('click', () => {
    const nextHidden = !region.hidden;
    region.hidden = nextHidden;
    btn.setAttribute('aria-expanded', String(!nextHidden));
    btn.textContent = nextHidden ? `▸ ${collapsedLabel}` : `▾ ${expandedLabel}`;
  });
}

async function runStatesAndApgAudit() {
  const summaryBar = document.getElementById('summary-bar');
  summaryBar.className = 'summary';
  summaryBar.textContent = 'Testando estados dinâmicos e teclado APG...';
  const includeAAA = document.getElementById('opt-aaa').checked;
  const profile = document.getElementById('opt-profile').value;
  try {
    await ensureCoreLibInjected();
    const optsJson = JSON.stringify({ includeAAA, profile });
    const raw = await evalInPage(
      `JSON.stringify(window.WcagAuditorCore.runDynamicStateAudit(document, window, ${optsJson}))`,
    );
    const res = JSON.parse(raw);
    summaryBar.className = `summary ${res.passed ? 'pass' : 'fail'}`;
    summaryBar.textContent = res.summaryMessage || 'Auditoria de estados e APG concluída.';
  } catch (err) {
    summaryBar.className = 'summary fail';
    summaryBar.textContent = `Erro em Estados + APG: ${err instanceof Error ? err.message : String(err)}`;
  }
}

window.DevtoolsHintHelper.initDevtoolsHintTooltip();
document.getElementById('btn-audit').addEventListener('click', () => void runDevtoolsAudit());
document.getElementById('btn-overlay').addEventListener('click', () => void injectPageOverlay());
document
  .getElementById('btn-states-apg')
  .addEventListener('click', () => void runStatesAndApgAudit());
bindRegionToggle('btn-toggle-hdr', 'hdr-controls-region', 'Ocultar opções', 'Mostrar opções');
bindRegionToggle('btn-toggle-filters', 'filters-region', 'Ocultar filtros', 'Mostrar filtros');
document.getElementById('btn-toggle-triage')?.addEventListener('click', () => {
  isTriageCollapsed = !isTriageCollapsed;
  syncTriageVisibility(Boolean(latestReport && latestReport.issues.length > 0));
});
document.getElementById('btn-close-triage')?.addEventListener('click', () => {
  isTriageCollapsed = true;
  syncTriageVisibility(Boolean(latestReport && latestReport.issues.length > 0));
  document.getElementById('btn-toggle-triage')?.focus();
});
for (const id of [
  'flt-category',
  'flt-severity',
  'flt-level',
  'flt-disability',
  'flt-confidence',
  'flt-priority',
  'flt-sort',
  'opt-editor-mode',
  'opt-group-rule',
  'opt-only-new',
  'opt-show-suppressed',
  'opt-profile',
]) {
  const el = document.getElementById(id);
  if (el) el.addEventListener('change', renderReport);
}
document.getElementById('flt-search').addEventListener('input', renderReport);
document.getElementById('btn-clear-filters').addEventListener('click', () => {
  const catEl = document.getElementById('flt-category');
  if (catEl) catEl.value = 'all';
  document.getElementById('flt-severity').value = 'all';
  document.getElementById('flt-level').value = 'all';
  document.getElementById('flt-disability').value = 'all';
  document.getElementById('flt-confidence').value = 'all';
  document.getElementById('flt-priority').value = 'all';
  document.getElementById('flt-sort').value = 'priority';
  const edEl = document.getElementById('opt-editor-mode');
  if (edEl) edEl.checked = false;
  document.getElementById('opt-group-rule').checked = false;
  const onlyNewEl = document.getElementById('opt-only-new');
  if (onlyNewEl) onlyNewEl.checked = false;
  const showSupEl = document.getElementById('opt-show-suppressed');
  if (showSupEl) showSupEl.checked = false;
  document.getElementById('flt-search').value = '';
  renderReport();
});
document.getElementById('btn-toggle-coverage')?.addEventListener('click', () => {
  showCoverageView = !showCoverageView;
  if (showCoverageView) showStructureView = false;
  renderReport();
});
document.getElementById('btn-toggle-structure')?.addEventListener('click', () => {
  showStructureView = !showStructureView;
  if (showStructureView) showCoverageView = false;
  renderReport();
});
document.getElementById('btn-win-narrator')?.addEventListener('click', () => {
  void (async () => {
    const res = await sendNativeNarratorCommand('toggle');
    const summaryBar = document.getElementById('summary-bar');
    if (res.ok) {
      winNarratorRunning = Boolean(res.running);
      syncWinNarratorButton();
      if (summaryBar) {
        summaryBar.textContent = winNarratorRunning
          ? 'Narrador do Windows ligado.'
          : 'Narrador do Windows desligado.';
      }
      return;
    }
    if (summaryBar) {
      summaryBar.textContent =
        'Host nativo do Narrador não instalado. Pressione Win + Ctrl + Enter ou execute native-host/install-windows-narrator-host.ps1.';
    }
  })();
});
document.getElementById('btn-pin-baseline')?.addEventListener('click', () => {
  if (!latestReport) return;
  latestSessionDiff = window.DevtoolsStorageHelper.pinSessionBaseline(latestReport);
  renderReport();
});
document.getElementById('btn-copy-suppressions-rc')?.addEventListener('click', () => {
  const btn = document.getElementById('btn-copy-suppressions-rc');
  window.DevtoolsRendererHelper.copyTextToClipboard(
    window.DevtoolsStorageHelper.formatA11yRcSnippet(localSuppressions),
    btn,
    `Copiar .a11yrc.json (${localSuppressions.length})`,
  );
});
for (const [chipId, mode] of [
  ['chip-urgent', 'urgent'],
  ['chip-quick-wins', 'quick-win'],
  ['chip-template', 'template'],
]) {
  document.getElementById(chipId).addEventListener('click', () => {
    const sel = document.getElementById('flt-priority');
    sel.value = sel.value === mode ? 'all' : mode;
    renderReport();
  });
}
document.getElementById('btn-copy-plan').addEventListener('click', () => {
  if (!latestPlanMarkdown) return;
  window.DevtoolsRendererHelper.copyTextToClipboard(
    latestPlanMarkdown,
    document.getElementById('btn-copy-plan'),
    '📋 Copiar Plano (MD)',
  );
});
document.getElementById('exp-html').addEventListener('click', () => void downloadExport('html'));
document.getElementById('exp-json').addEventListener('click', () => void downloadExport('json'));
document.getElementById('exp-sarif').addEventListener('click', () => void downloadExport('sarif'));
document.getElementById('exp-vpat').addEventListener('click', () => void downloadExport('vpat'));
document.getElementById('exp-earl').addEventListener('click', () => void downloadExport('earl'));
document
  .getElementById('exp-evidence-zip')
  .addEventListener('click', () => void downloadExport('evidence-zip'));
document
  .getElementById('exp-statement')
  ?.addEventListener('click', () => void downloadExport('statement'));
document
  .getElementById('exp-jira')
  ?.addEventListener('click', () => void downloadExport('jira-csv'));
document
  .getElementById('exp-azure')
  ?.addEventListener('click', () => void downloadExport('azure-csv'));
