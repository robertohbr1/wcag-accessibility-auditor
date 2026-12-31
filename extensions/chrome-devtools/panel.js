let latestReport = null;
let latestActionPlan = null;
let latestPlanMarkdown = '';
let latestSessionDiff = { hasBaseline: false, newIds: new Set() };
let localSuppressions = [];
let contentEditorRuleIds = new Set();
let autoFixableIssueIds = new Set();
const activeLiveFixIds = new Set();
const liveFixMetaById = new Map();
const liveRuleVerificationById = new Map();
let quickFieldMetaById = {};
let contrastTunerRuleIds = new Set();
let discoveredAttachmentsData = null;
let attachmentsAuditSummary = null;
let showAttachmentsView = false;
let isRecordingKeyboard = false;
let recordedKeyboardStepCount = 0;
let showCoverageView = false;
let showStructureView = false;
let isTriageCollapsed = false;
let winNarratorRunning = false;
let uiMode = 'simple';
let activeStepIndex = 0;
let activeStepIssueId = null;
let focusModeActive = false;
let journeyAccumulating = false;
const journeyScreensByUrl = new Map();
const runtimeNetworkAlerts = [];
let latestDocumentResponseHeaders = {};
let savedFilterPresets = [];
let cleanPageViewActive = false;
const unmarkedIssueIds = new Set();
let groupByComponent = false;
let hideReviewed = false;
let onlyAutoFixable = false;
let expandedIssueKey = null;
const reviewedIssueKeys = new Set();
function getReviewedKey(issue) {
  return `${latestReport?.url || ''}::${issue.ruleId}::${issue.selector}`;
}
function syncReviewedButton() {
  const btn = document.getElementById('btn-hide-reviewed');
  if (!btn) return;
  btn.textContent = `Ocultar revisados (${reviewedIssueKeys.size})`;
  btn.setAttribute('aria-pressed', String(hideReviewed));
  btn.classList.toggle('btn-active', hideReviewed);
}
let structureSearchQuery = '';
let structureOnlyProblems = false;
try {
  const initPrefs = window.DevtoolsStorageHelper?.loadDevtoolsPrefs?.() || {};
  if (initPrefs.uiMode === 'advanced' || initPrefs.uiMode === 'simple') uiMode = initPrefs.uiMode;
  savedFilterPresets = window.DevtoolsStorageHelper?.loadSavedFilterPresets?.() || [];
} catch {}

function normalizeSearch(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function inferIssueRegionSimple(selector) {
  const s = String(selector || '').toLowerCase();
  if (/(?:^|>|\s)(?:header|#header|\.site-header|\.cabecalho|\.topo)\b/.test(s)) return 'header';
  if (/(?:^|>|\s)(?:nav|#nav|\.navbar|\.menu-principal|\[role="navigation"\])/.test(s))
    return 'nav';
  if (/(?:^|>|\s)(?:footer|#footer|\.site-footer|\.rodape)\b/.test(s)) return 'footer';
  if (/(?:^|>|\s)(?:aside|#sidebar|\.sidebar)\b/.test(s)) return 'aside';
  return 'content';
}

function matchesSingleSearchToken(issue, token, hay) {
  const idx = token.indexOf(':');
  if (idx > 0 && idx < token.length - 1) {
    const prefix = token.slice(0, idx);
    const val = token.slice(idx + 1);
    if (prefix === 'wcag') return normalizeSearch(issue.wcagCriterion).includes(val);
    if (prefix === 'regra' || prefix === 'rule') return normalizeSearch(issue.ruleId).includes(val);
    if (prefix === 'nivel' || prefix === 'level')
      return String(issue.wcagLevel || '').toLowerCase() === val;
    if (prefix === 'tag') {
      return (
        new RegExp(`<${val}\\b`, 'i').test(issue.snippet || '') ||
        normalizeSearch(issue.selector).startsWith(val)
      );
    }
    if (prefix === 'autofix') {
      const canFix = autoFixableIssueIds.has(issue.id);
      if (val === 'sim' || val === 'yes' || val === 'true') return canFix;
      if (val === 'nao' || val === 'no' || val === 'false') return !canFix;
    }
    if (prefix === 'regiao' || prefix === 'region') {
      const region = inferIssueRegionSimple(issue.selector);
      const map = {
        cabecalho: 'header',
        topo: 'header',
        menu: 'nav',
        rodape: 'footer',
        lateral: 'aside',
        conteudo: 'content',
      };
      if (val === 'template') return region === 'header' || region === 'nav' || region === 'footer';
      return region === (map[val] || val);
    }
    if (prefix === 'tipo' || prefix === 'sev') {
      if (val === 'erro' || val === 'error') return issue.severity === 'error';
      if (val === 'aviso' || val === 'warning') return issue.severity === 'warning';
    }
    if (prefix === 'impacto' || prefix === 'impact') {
      const intensities = (issue.affectedDisabilities || []).map((d) => d.intensity);
      const iMap = { bloqueia: 'blocks', dificulta: 'hinders', incomoda: 'inconveniences' };
      if (iMap[val]) return intensities.includes(iMap[val]);
      return normalizeSearch(issue.userImpactSummary || '').includes(val);
    }
    if (prefix === 'confianca' || prefix === 'confidence') {
      const conf = issue.confidence || 'certain';
      if (val === 'certeza' || val === 'certain') return conf === 'certain';
      if (val === 'revisar' || val === 'needs-review') return conf === 'needs-review';
    }
    if (prefix === 'seletor' || prefix === 'selector') {
      return normalizeSearch(issue.selector).includes(val);
    }
  }
  return hay.includes(token);
}

function matchesSearchToken(issue, rawToken, hay) {
  if (rawToken.startsWith('-') && rawToken.length >= 2) {
    return !matchesSingleSearchToken(issue, rawToken.slice(1), hay);
  }
  return matchesSingleSearchToken(issue, rawToken, hay);
}

function syncUiModeButton() {
  const btn = document.getElementById('btn-ui-mode');
  if (!btn) return;
  const adv = uiMode === 'advanced';
  btn.textContent = adv ? 'Avançado' : 'Simples';
  btn.setAttribute('aria-pressed', String(adv));
  btn.classList.toggle('btn-active', adv);
}

function openDevtoolsCommandPalette() {
  const existing = document.querySelector('.devtools-palette-backdrop');
  if (existing) {
    existing.remove();
    return;
  }
  const previousFocus = document.activeElement;
  const backdrop = document.createElement('div');
  backdrop.className = 'devtools-palette-backdrop';
  const dialog = document.createElement('div');
  dialog.className = 'devtools-palette';
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-label', 'Paleta rápida de comandos');

  const hdr = document.createElement('div');
  hdr.className = 'devtools-palette-header';
  const input = document.createElement('input');
  input.type = 'search';
  input.placeholder = 'Buscar ação, visão ou exportação...';
  input.setAttribute('aria-label', 'Buscar comando');
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'btn-sec';
  closeBtn.textContent = 'Esc';

  const close = () => {
    backdrop.remove();
    if (previousFocus && typeof previousFocus.focus === 'function') {
      previousFocus.focus();
    }
  };
  closeBtn.addEventListener('click', close);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });
  hdr.append(input, closeBtn);

  const list = document.createElement('div');
  list.className = 'devtools-palette-list';
  list.setAttribute('role', 'listbox');

  const actions = [
    { label: 'Auditar Página', run: () => document.getElementById('btn-audit')?.click() },
    { label: 'Abrir Overlay na Aba', run: () => document.getElementById('btn-overlay')?.click() },
    {
      label: 'Alternar modo Simples / Avançado',
      run: () => document.getElementById('btn-ui-mode')?.click(),
    },
    {
      label: 'Ver Cobertura WCAG',
      run: () => document.getElementById('btn-toggle-coverage')?.click(),
    },
    {
      label: 'Ver Estrutura (Landmarks / H1–H6)',
      run: () => document.getElementById('btn-toggle-structure')?.click(),
    },
    {
      label: 'Auditar Anexos e Mídia',
      run: () => document.getElementById('btn-toggle-attachments')?.click(),
    },
    {
      label: 'Gravar Jornada de Teclado',
      run: () => document.getElementById('btn-record-keyboard')?.click(),
    },
    {
      label: 'Testar Estados + APG',
      run: () => document.getElementById('btn-states-apg')?.click(),
    },
    { label: 'Limpar filtros', run: () => document.getElementById('btn-clear-filters')?.click() },
    { label: 'Exportar HTML', run: () => document.getElementById('exp-html')?.click() },
    {
      label: 'Exportar ZIP Evidência',
      run: () => document.getElementById('exp-evidence-zip')?.click(),
    },
    { label: 'Exportar JSON', run: () => document.getElementById('exp-json')?.click() },
    { label: 'Exportar SARIF', run: () => document.getElementById('exp-sarif')?.click() },
    { label: 'Exportar VPAT', run: () => document.getElementById('exp-vpat')?.click() },
    { label: 'Exportar EARL', run: () => document.getElementById('exp-earl')?.click() },
    { label: 'Exportar Declaração', run: () => document.getElementById('exp-statement')?.click() },
    { label: 'Exportar Jira CSV', run: () => document.getElementById('exp-jira')?.click() },
    { label: 'Exportar Azure CSV', run: () => document.getElementById('exp-azure')?.click() },
  ];

  let filtered = actions;
  let selectedIdx = 0;
  const renderItems = () => {
    list.innerHTML = '';
    selectedIdx = Math.min(Math.max(0, selectedIdx), Math.max(0, filtered.length - 1));
    filtered.forEach((act, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.tabIndex = -1;
      btn.className = `devtools-palette-item ${idx === selectedIdx ? 'selected' : ''}`;
      btn.setAttribute('role', 'option');
      btn.setAttribute('aria-selected', String(idx === selectedIdx));
      btn.textContent = act.label;
      btn.addEventListener('click', () => {
        close();
        act.run();
      });
      list.appendChild(btn);
    });
  };
  input.addEventListener('input', () => {
    const q = normalizeSearch(input.value);
    filtered = q ? actions.filter((a) => normalizeSearch(a.label).includes(q)) : actions;
    selectedIdx = 0;
    renderItems();
  });
  dialog.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.key === 'ArrowDown' && filtered.length) {
      e.preventDefault();
      selectedIdx = (selectedIdx + 1) % filtered.length;
      renderItems();
    } else if (e.key === 'ArrowUp' && filtered.length) {
      e.preventDefault();
      selectedIdx = (selectedIdx - 1 + filtered.length) % filtered.length;
      renderItems();
    } else if (e.key === 'Enter' && filtered[selectedIdx]) {
      e.preventDefault();
      const target = filtered[selectedIdx];
      close();
      target.run();
    }
  });
  renderItems();
  dialog.append(hdr, list);
  backdrop.appendChild(dialog);
  document.body.appendChild(backdrop);
  input.focus();
}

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

function buildApplyHtmlInPageScript(issueId, selector, html, silent) {
  const keyJson = JSON.stringify(issueId);
  const selJson = JSON.stringify(selector);
  const htmlJson = JSON.stringify(html);
  const silentFlag = silent ? 'true' : 'false';
  return `(function(){try{${RESOLVE_ELEMENT_FN}
var raw=(${htmlJson}||"").trim();
var isSilent=${silentFlag};
if(!raw)return {ok:false,error:"Informe um trecho HTML ou CSS válido antes de aplicar."};
window.__wcagHtmlPreviewBackups=window.__wcagHtmlPreviewBackups||{};
var map=window.__wcagHtmlPreviewBackups;
var rec=map[${keyJson}];
var target=(rec&&rec.orig)||__wcagResolveEl(${selJson});
var origHtml=(rec&&rec.origHtml)||(target?target.outerHTML:"");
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
  if(!isSilent&&target&&typeof target.scrollIntoView==="function"){try{target.scrollIntoView({behavior:"smooth",block:"center"});}catch(e){}}
  if(!isSilent&&target&&/:focus/i.test(raw)&&typeof target.focus==="function"){try{target.focus({preventScroll:true});}catch(e){}}
  map[${keyJson}]={kind:"style",orig:target,origHtml:origHtml,appliedCode:boosted,styleEl:styleEl,nodes:[]};
  return {ok:true,mode:"css"};
}
if(rec&&rec.kind==="style"){rec.styleEl&&rec.styleEl.parentNode&&rec.styleEl.parentNode.removeChild(rec.styleEl);delete map[${keyJson}];rec=null;}
if(!target){return {ok:false,error:"Elemento não encontrado no DOM atual."};}
var doc=target.ownerDocument||document;
function isSafeAttr(n,v){var ln=n.toLowerCase();if(ln.indexOf("on")===0)return false;if((ln==="href"||ln==="src")&&/^\\s*javascript:/i.test(v))return false;return true;}
function sanitize(root){root.querySelectorAll("script").forEach(function(s){s.remove();});Array.from(root.querySelectorAll("*")).forEach(function(el){Array.from(el.attributes).forEach(function(a){if(!isSafeAttr(a.name,a.value))el.removeAttribute(a.name);});});}
function parseFrag(h){try{var t=doc.createElement("template");t.innerHTML=h;sanitize(t.content);return {ok:true,nodes:Array.from(t.content.childNodes)};}catch(te){try{var p=new DOMParser().parseFromString("<!DOCTYPE html><body>"+h+"</body>","text/html");sanitize(p.body);return {ok:true,nodes:Array.from(p.body.childNodes).map(function(n){return doc.importNode(n,true);})};}catch(pe){return {ok:false,error:"Falha ao interpretar HTML: "+(te&&te.message||String(te))};}}}
function syncAttrs(dst,src,saved){Array.from(src.attributes).forEach(function(a){if(!isSafeAttr(a.name,a.value))return;if(!Object.prototype.hasOwnProperty.call(saved,a.name))saved[a.name]=dst.getAttribute(a.name);dst.setAttribute(a.name,a.value);});}
function pulseEl(el){if(isSilent||!el||!el.style)return;try{el.scrollIntoView({behavior:"smooth",block:"center"});}catch(e){}var prev=el.style.outline;el.style.outline="3px solid #16a34a";setTimeout(function(){try{el.style.outline=prev;}catch(e){}},1600);}
var tag=target.tagName.toLowerCase();
if(tag==="html"){
  if(!/^<html\\b/i.test(raw))return {ok:false,error:"Para <html>, informe a tag de abertura (ex.: <html lang=\\"pt-BR\\">)."};
  var ph=new DOMParser().parseFromString(raw,"text/html").documentElement;
  var savedH=(rec&&rec.prevAttrs)||{};
  syncAttrs(target,ph,savedH);
  map[${keyJson}]={kind:"attributes",orig:target,origHtml:origHtml,appliedCode:raw,prevAttrs:savedH,nodes:[]};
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
  map[${keyJson}]={kind:"attributes",orig:target,origHtml:origHtml,appliedCode:raw,prevAttrs:{},prevTitle:prevTitle,added:added,nodes:[]};
  return {ok:true,mode:"html"};
}
if(tag==="body"){
  var savedB=(rec&&rec.prevAttrs)||{};
  var addedB=(rec&&rec.added)||[];
  if(/^<body\\b/i.test(raw)){
    var pb=new DOMParser().parseFromString(raw,"text/html").body;
    syncAttrs(target,pb,savedB);
    map[${keyJson}]={kind:"attributes",orig:target,origHtml:origHtml,appliedCode:raw,prevAttrs:savedB,added:addedB,nodes:[]};
    return {ok:true,mode:"html"};
  }
  var fb=parseFrag(raw);if(!fb.ok)return fb;
  if(!fb.nodes.length)return {ok:false,error:"Nenhum elemento válido gerado."};
  addedB.forEach(function(o){o.parentNode&&o.parentNode.removeChild(o);});
  var firstChild=target.firstChild;var newAdded=[];
  fb.nodes.forEach(function(n){target.insertBefore(n,firstChild);newAdded.push(n);});
  var primB=newAdded.find(function(n){return n.nodeType===1;});
  if(primB)pulseEl(primB);
  map[${keyJson}]={kind:"attributes",orig:target,origHtml:origHtml,appliedCode:raw,prevAttrs:savedB,added:newAdded,nodes:[]};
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
map[${keyJson}]={kind:"replace",orig:rec?rec.orig:target,origHtml:origHtml,appliedCode:raw,nodes:frag.nodes};
return {ok:true,mode:"html"};
}catch(err){return {ok:false,error:(err&&err.message)||String(err)};}})()`;
}

function buildRestoreHtmlInPageScript(issueId) {
  const keyJson = JSON.stringify(issueId);
  return `(function(){try{var map=window.__wcagHtmlPreviewBackups||{};var rec=map[${keyJson}];if(!rec)return {ok:false,error:"Nenhuma edição ativa para restaurar."};if(rec.kind==="style"){rec.styleEl&&rec.styleEl.parentNode&&rec.styleEl.parentNode.removeChild(rec.styleEl);delete map[${keyJson}];return {ok:true};}if(rec.kind==="attributes"){if(rec.prevAttrs){Object.keys(rec.prevAttrs).forEach(function(k){if(rec.prevAttrs[k]===null)rec.orig.removeAttribute(k);else rec.orig.setAttribute(k,rec.prevAttrs[k]);});}if(rec.prevTitle&&rec.prevTitle.el){rec.prevTitle.el.textContent=rec.prevTitle.text;}if(rec.added){rec.added.forEach(function(n){n.parentNode&&n.parentNode.removeChild(n);});}delete map[${keyJson}];return {ok:true};}var first=rec.nodes.find(function(n){return n.parentNode;});if(first&&first.parentNode){first.parentNode.insertBefore(rec.orig,first);}rec.nodes.forEach(function(n){n.parentNode&&n.parentNode.removeChild(n);});delete map[${keyJson}];return {ok:true};}catch(err){return {ok:false,error:(err&&err.message)||String(err)};}})()`;
}

function buildRestoreAllHtmlInPageScript() {
  return `(function(){try{var map=window.__wcagHtmlPreviewBackups||{};var keys=Object.keys(map);keys.forEach(function(k){var rec=map[k];if(!rec)return;if(rec.kind==="style"){rec.styleEl&&rec.styleEl.parentNode&&rec.styleEl.parentNode.removeChild(rec.styleEl);delete map[k];return;}if(rec.kind==="attributes"){if(rec.prevAttrs){Object.keys(rec.prevAttrs).forEach(function(a){if(rec.prevAttrs[a]===null)rec.orig.removeAttribute(a);else rec.orig.setAttribute(a,rec.prevAttrs[a]);});}if(rec.prevTitle&&rec.prevTitle.el){rec.prevTitle.el.textContent=rec.prevTitle.text;}if(rec.added){rec.added.forEach(function(n){n.parentNode&&n.parentNode.removeChild(n);});}delete map[k];return;}var first=rec.nodes&&rec.nodes.find(function(n){return n.parentNode;});if(first&&first.parentNode){first.parentNode.insertBefore(rec.orig,first);}if(rec.nodes){rec.nodes.forEach(function(n){n.parentNode&&n.parentNode.removeChild(n);});}delete map[k];});return {ok:true,restored:keys.length};}catch(err){return {ok:false,error:(err&&err.message)||String(err)};}})()`;
}

function buildReadActiveEditsInPageScript() {
  return `(function(){try{var map=window.__wcagHtmlPreviewBackups||{};return {ok:true,edits:Object.keys(map).map(function(k){var r=map[k];return {issueId:k,kind:r.kind||"replace",beforeHtml:r.origHtml||"",appliedCode:r.appliedCode||""};})};}catch(err){return {ok:false,error:(err&&err.message)||String(err)};}})()`;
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

function buildSuspendAllHtmlInPageScript() {
  return `(function(){try{var map=window.__wcagHtmlPreviewBackups||{};if(window.__wcagHtmlCompareSuspended)return {ok:true};window.__wcagHtmlCompareSuspended=true;var snaps={};Object.keys(map).forEach(function(k){var rec=map[k];if(!rec)return;if(rec.kind==="style"){snaps[k]={styleDisabled:Boolean(rec.styleEl&&rec.styleEl.disabled)};if(rec.styleEl)rec.styleEl.disabled=true;return;}if(rec.kind==="attributes"){var appAttrs={};if(rec.prevAttrs){Object.keys(rec.prevAttrs).forEach(function(a){appAttrs[a]=rec.orig.getAttribute(a);if(rec.prevAttrs[a]===null)rec.orig.removeAttribute(a);else rec.orig.setAttribute(a,rec.prevAttrs[a]);});}var appTitle=rec.prevTitle&&rec.prevTitle.el?rec.prevTitle.el.textContent:undefined;if(rec.prevTitle&&rec.prevTitle.el)rec.prevTitle.el.textContent=rec.prevTitle.text;var addedPos=[];if(rec.added){rec.added.forEach(function(n){if(n.parentNode){addedPos.push({node:n,parent:n.parentNode,next:n.nextSibling});n.parentNode.removeChild(n);}});}snaps[k]={appAttrs:appAttrs,appTitle:appTitle,addedPos:addedPos};return;}var first=rec.nodes&&rec.nodes.find(function(n){return n.parentNode;});if(first&&first.parentNode){var parent=first.parentNode;var last=[].concat(rec.nodes).reverse().find(function(n){return n.parentNode;});parent.insertBefore(rec.orig,first);var next=last?last.nextSibling:null;rec.nodes.forEach(function(n){n.parentNode&&n.parentNode.removeChild(n);});snaps[k]={parent:parent,next:next};}});window.__wcagHtmlCompareSnaps=snaps;return {ok:true};}catch(err){return {ok:false,error:(err&&err.message)||String(err)};}})()`;
}

function buildResumeAllHtmlInPageScript() {
  return `(function(){try{if(!window.__wcagHtmlCompareSuspended)return {ok:true};var map=window.__wcagHtmlPreviewBackups||{};var snaps=window.__wcagHtmlCompareSnaps||{};Object.keys(map).forEach(function(k){var rec=map[k];var s=snaps[k];if(!rec||!s)return;if(rec.kind==="style"){if(rec.styleEl)rec.styleEl.disabled=Boolean(s.styleDisabled);return;}if(rec.kind==="attributes"){if(s.appAttrs){Object.keys(s.appAttrs).forEach(function(a){if(s.appAttrs[a]===null)rec.orig.removeAttribute(a);else rec.orig.setAttribute(a,s.appAttrs[a]);});}if(rec.prevTitle&&rec.prevTitle.el&&s.appTitle!==undefined)rec.prevTitle.el.textContent=s.appTitle;if(s.addedPos){s.addedPos.forEach(function(p){p.parent.insertBefore(p.node,p.next);});}return;}if(rec.orig.parentNode){var parent=rec.orig.parentNode;rec.nodes.forEach(function(n){parent.insertBefore(n,rec.orig);});parent.removeChild(rec.orig);}else if(s.parent){rec.nodes.forEach(function(n){s.parent.insertBefore(n,s.next);});}});window.__wcagHtmlCompareSnaps={};window.__wcagHtmlCompareSuspended=false;return {ok:true};}catch(err){return {ok:false,error:(err&&err.message)||String(err)};}})()`;
}

async function clearHighlightInInspectedTab() {
  await evalInPage(
    `(function(){if(window.__wcagActiveHighlightEl){window.__wcagActiveHighlightEl.style.outline=window.__wcagActiveHighlightPrevOutline||'';window.__wcagActiveHighlightEl.style.outlineOffset=window.__wcagActiveHighlightPrevOffset||'';window.__wcagActiveHighlightEl=null;}return true;})()`,
  );
}

async function highlightSelectorInInspectedTab(selector) {
  const selJson = JSON.stringify(selector);
  await evalInPage(
    `(function(){${RESOLVE_ELEMENT_FN}if(window.__wcagActiveHighlightEl){window.__wcagActiveHighlightEl.style.outline=window.__wcagActiveHighlightPrevOutline||'';window.__wcagActiveHighlightEl.style.outlineOffset=window.__wcagActiveHighlightPrevOffset||'';window.__wcagActiveHighlightEl=null;}var el=__wcagResolveEl(${selJson});if(!el)return false;window.__wcagActiveHighlightEl=el;window.__wcagActiveHighlightPrevOutline=el.style.outline||'';window.__wcagActiveHighlightPrevOffset=el.style.outlineOffset||'';el.style.outline='3px solid #2563eb';el.style.outlineOffset='2px';return true;})()`,
  );
}

async function focusSelectorInInspectedTab(selector, applyHighlight = true) {
  const selJson = JSON.stringify(selector);
  await evalInPage(
    `(function(){${RESOLVE_ELEMENT_FN}var el=__wcagResolveEl(${selJson});if(!el)return false;el.scrollIntoView({behavior:'smooth',block:'center'});if(!el.hasAttribute('tabindex')&&!['A','BUTTON','INPUT','SELECT','TEXTAREA','SUMMARY'].includes(el.tagName)){el.setAttribute('tabindex','-1');el.addEventListener('blur',function(){el.removeAttribute('tabindex');},{once:true});}el.focus({preventScroll:true});return true;})()`,
  );
  if (applyHighlight && !cleanPageViewActive) {
    await highlightSelectorInInspectedTab(selector);
  }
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
    const failedAssetsJson = JSON.stringify(
      runtimeNetworkAlerts
        .filter((a) => typeof a.status === 'number' && a.status >= 400 && a.url)
        .map((a) => ({ url: a.url, status: a.status })),
    );
    const respHeadersJson = JSON.stringify(latestDocumentResponseHeaders || {});
    const rawPayload = await evalInPage(
      `(async function(){ var r = await window.WcagAuditorCore.runAccessibilityAuditAsync(document, window, ${optsJson}); var hdrs = ${respHeadersJson}; if (hdrs && Object.keys(hdrs).length > 0 && window.WcagAuditorCore.analyzeSecurityHeaders) { var hdrIssues = window.WcagAuditorCore.analyzeSecurityHeaders(hdrs, location.href); if (hdrIssues.length > 0) { r.issues = r.issues.concat(hdrIssues); r.summary.totalIssues = r.issues.length; r.summary.securityIssuesCount = (r.summary.securityIssuesCount || 0) + hdrIssues.length; if (window.WcagAuditorCore.calculateSecurityScore) r.summary.securityScore = window.WcagAuditorCore.calculateSecurityScore(r.issues); } } var failedAssets = ${failedAssetsJson}; if (failedAssets.length > 0 && window.WcagAuditorCore.buildBrokenAssetIssues) { var assetIssues = window.WcagAuditorCore.buildBrokenAssetIssues(document, window, failedAssets); if (assetIssues.length > 0) { r.issues = r.issues.concat(assetIssues); r.summary.totalIssues = r.issues.length; r.summary.warningCount += assetIssues.length; r.summary.usabilityIssuesCount = (r.summary.usabilityIssuesCount || 0) + assetIssues.length; if (window.WcagAuditorCore.calculateUsabilityScore) r.summary.usabilityScore = window.WcagAuditorCore.calculateUsabilityScore(r.issues); } } if (typeof getEventListeners === 'function' && window.WcagAuditorCore.isPotentiallyDeadButtonElement && window.WcagAuditorCore.buildDeadButtonIssues) { var deadCands = []; var actionTypes = { click:1, mousedown:1, pointerdown:1, mouseup:1, keydown:1, keyup:1, touchstart:1 }; var btns = document.querySelectorAll('button, [role="button"]'); for (var bi = 0; bi < btns.length && deadCands.length < 40; bi++) { var bEl = btns[bi]; if (!window.WcagAuditorCore.isPotentiallyDeadButtonElement(bEl, window)) continue; var ls = getEventListeners(bEl) || {}; var hasAct = Object.keys(ls).some(function(k){ return actionTypes[k] && Array.isArray(ls[k]) && ls[k].length > 0; }); if (!hasAct) { var br = bEl.getBoundingClientRect(); var bSel = bEl.id ? ('#' + bEl.id) : bEl.tagName.toLowerCase(); if (!bEl.id && bEl.className && typeof bEl.className === 'string') { var bc = bEl.className.trim().split(/\\s+/)[0]; if (bc) bSel += '.' + bc; } deadCands.push({ selector: bSel, snippet: (bEl.outerHTML || '').slice(0, 200), text: (bEl.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 80), tagName: bEl.tagName.toLowerCase(), box: { x: Math.round(br.left), y: Math.round(br.top), width: Math.round(br.width), height: Math.round(br.height) } }); } } if (deadCands.length > 0) { var deadIssues = window.WcagAuditorCore.buildDeadButtonIssues(deadCands, r.issues.length + 1); r.issues = r.issues.concat(deadIssues); r.summary.totalIssues = r.issues.length; r.summary.usabilityIssuesCount = (r.summary.usabilityIssuesCount || 0) + deadIssues.length; if (window.WcagAuditorCore.calculateUsabilityScore) r.summary.usabilityScore = window.WcagAuditorCore.calculateUsabilityScore(r.issues); } } var p = window.WcagAuditorCore.buildActionPlan(r); var editorIds = window.WcagAuditorCore.getContentEditorRuleIds ? window.WcagAuditorCore.getContentEditorRuleIds() : []; var autoFixableIds = window.WcagAuditorCore.hasAutoFixCandidate ? r.issues.filter(function(i){ return window.WcagAuditorCore.hasAutoFixCandidate(i); }).map(function(i){ return i.id; }) : []; var activeFixIds = Object.keys(window.__wcagHtmlPreviewBackups || {}); var qfMeta = {}; if (window.WcagAuditorCore.getQuickFieldSpecForRule) { r.issues.forEach(function(i){ var s = window.WcagAuditorCore.getQuickFieldSpecForRule(i.ruleId); if (s) { var draft = window.WcagAuditorCore.buildSuggestedLiveDraft ? window.WcagAuditorCore.buildSuggestedLiveDraft(i.elementRef, i).draft : ''; var val = (i.elementRef && window.WcagAuditorCore.readQuickFieldValue) ? window.WcagAuditorCore.readQuickFieldValue(i.elementRef, s, draft) : ''; var resolvedSugg = (i.elementRef && window.WcagAuditorCore.resolveQuickFieldSuggestions) ? window.WcagAuditorCore.resolveQuickFieldSuggestions(i.elementRef, s) : (s.suggestions || []); var clonedSpec = Object.assign({}, s, { suggestions: resolvedSugg }); qfMeta[i.id] = { spec: clonedSpec, value: val }; } }); } var tunerIds = window.WcagAuditorCore.CONTRAST_TUNER_RULE_IDS || []; var discovered = window.WcagAuditorCore.discoverPageAttachmentsAndMedia ? window.WcagAuditorCore.discoverPageAttachmentsAndMedia(document, location.href) : null; return JSON.stringify({ report: JSON.parse(window.WcagAuditorCore.serializeReportToJson(r)), plan: { summary: p.summary, issueMetaById: p.issueMetaById }, planMarkdown: window.WcagAuditorCore.formatActionPlanAsMarkdown(r, p), editorRuleIds: editorIds, autoFixableIds: autoFixableIds, activeFixIds: activeFixIds, qfMeta: qfMeta, tunerIds: tunerIds, discoveredAttachments: discovered }); })()`,
    );
    const parsed = JSON.parse(rawPayload);
    latestReport = parsed.report;
    latestActionPlan = parsed.plan;
    latestPlanMarkdown = parsed.planMarkdown || '';
    contentEditorRuleIds = new Set(Array.isArray(parsed.editorRuleIds) ? parsed.editorRuleIds : []);
    autoFixableIssueIds = new Set(
      Array.isArray(parsed.autoFixableIds) ? parsed.autoFixableIds : [],
    );
    quickFieldMetaById = parsed.qfMeta || {};
    contrastTunerRuleIds = new Set(Array.isArray(parsed.tunerIds) ? parsed.tunerIds : []);
    discoveredAttachmentsData = parsed.discoveredAttachments || null;
    attachmentsAuditSummary = null;
    showAttachmentsView = false;
    activeLiveFixIds.clear();
    for (const id of Array.isArray(parsed.activeFixIds) ? parsed.activeFixIds : []) {
      activeLiveFixIds.add(id);
    }
    for (const issue of latestReport.issues) {
      liveFixMetaById.set(issue.id, {
        ruleId: issue.ruleId,
        title: issue.title,
        selector: issue.selector,
      });
    }
    const attachBtn = document.getElementById('btn-toggle-attachments');
    if (attachBtn) {
      attachBtn.disabled = false;
      const totalFound = discoveredAttachmentsData
        ? discoveredAttachmentsData.attachments.length +
          discoveredAttachmentsData.mediaElements.length
        : 0;
      attachBtn.textContent = totalFound > 0 ? `📎 Anexos (${totalFound})` : '📎 Anexos';
    }
    localSuppressions = window.DevtoolsStorageHelper.loadSuppressions(latestReport.url);
    latestSessionDiff = window.DevtoolsStorageHelper.evaluateSessionBaseline(latestReport);
    showCoverageView = false;
    showStructureView = false;
    renderLiveFixesBar();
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

function getPendingAutoFixIssues() {
  if (!latestReport) return [];
  return latestReport.issues.filter(
    (issue) => autoFixableIssueIds.has(issue.id) && !activeLiveFixIds.has(issue.id),
  );
}

function renderLiveFixesBar() {
  const bar = document.getElementById('live-fixes-bar');
  const summary = document.getElementById('live-fixes-summary');
  const applyAllBtn = document.getElementById('btn-apply-all-fixes');
  const copyBtn = document.getElementById('btn-copy-live-fixes');
  const diffBtn = document.getElementById('btn-copy-live-diff');
  const jsonBtn = document.getElementById('btn-download-live-json');
  const holdBtn = document.getElementById('btn-hold-original-fixes');
  const cleanBtn = document.getElementById('btn-toggle-clean-page');
  const restoreBtn = document.getElementById('btn-restore-all-fixes');
  if (!bar || !summary || !applyAllBtn || !copyBtn || !restoreBtn) return;

  const activeCount = activeLiveFixIds.size;
  const pendingCount = getPendingAutoFixIssues().length;
  if (activeCount === 0 && pendingCount === 0) {
    bar.hidden = true;
    return;
  }

  bar.hidden = false;
  summary.textContent =
    activeCount > 0
      ? `${activeCount} correção(ões) aplicada(s) temporariamente na página`
      : `${pendingCount} correção(ões) automática(s) disponível(is)`;

  applyAllBtn.hidden = pendingCount === 0;
  applyAllBtn.textContent = `⚡ Aplicar ${pendingCount} automática(s)`;
  copyBtn.hidden = activeCount === 0;
  if (diffBtn) diffBtn.hidden = activeCount === 0;
  if (jsonBtn) jsonBtn.hidden = activeCount === 0;
  if (holdBtn) holdBtn.hidden = activeCount === 0;
  if (cleanBtn) {
    cleanBtn.hidden = activeCount === 0;
    cleanBtn.textContent = cleanPageViewActive ? '🎯 Mostrar marcações' : '👁️ Ver página limpa';
    cleanBtn.setAttribute('aria-pressed', String(cleanPageViewActive));
    cleanBtn.classList.toggle('btn-active', cleanPageViewActive);
  }
  restoreBtn.hidden = activeCount === 0;
}

function renderRecorderBar() {
  const bar = document.getElementById('recorder-bar');
  const summary = document.getElementById('recorder-summary');
  const stopBtn = document.getElementById('btn-recorder-stop');
  const copyBtn = document.getElementById('btn-recorder-copy-spec');
  const dlBtn = document.getElementById('btn-recorder-dl-spec');
  const clearBtn = document.getElementById('btn-recorder-clear');
  const hdrBtn = document.getElementById('btn-record-keyboard');
  if (hdrBtn) {
    hdrBtn.setAttribute('aria-pressed', String(isRecordingKeyboard));
    hdrBtn.textContent = isRecordingKeyboard ? '⏹ Parar Gravação' : '⏺ Gravar Teclado';
    hdrBtn.classList.toggle('btn-active', isRecordingKeyboard);
  }
  if (!bar || !summary) return;
  if (!isRecordingKeyboard && recordedKeyboardStepCount === 0) {
    bar.hidden = true;
    return;
  }
  bar.hidden = false;
  summary.textContent = isRecordingKeyboard
    ? `⏺ Gravando teclado… (${recordedKeyboardStepCount} passo(s))`
    : `Jornada de teclado gravada: ${recordedKeyboardStepCount} passo(s)`;
  if (stopBtn) stopBtn.textContent = isRecordingKeyboard ? '⏹ Parar' : '▶ Gravar';
  if (copyBtn) copyBtn.hidden = recordedKeyboardStepCount === 0;
  if (dlBtn) dlBtn.hidden = recordedKeyboardStepCount === 0;
  if (clearBtn) clearBtn.hidden = recordedKeyboardStepCount === 0;
}

async function verifyRuleInPage(issueId, ruleId, selector) {
  try {
    const profile = document.getElementById('opt-profile')?.value || 'emag-3.1';
    const keyJson = JSON.stringify(issueId);
    const ruleJson = JSON.stringify(ruleId);
    const selJson = JSON.stringify(selector);
    const profJson = JSON.stringify({ profile });
    const res = await evalInPage(
      `(function(){${RESOLVE_ELEMENT_FN}var map=window.__wcagHtmlPreviewBackups||{};var rec=map[${keyJson}];var el=(rec&&rec.nodes&&rec.nodes.find(function(n){return n.nodeType===1;}))||(rec&&rec.orig)||__wcagResolveEl(${selJson});if(window.WcagAuditorCore&&window.WcagAuditorCore.verifySingleRuleOnElement){return window.WcagAuditorCore.verifySingleRuleOnElement(document,window,${ruleJson},el,${profJson});}return null;})()`,
    );
    if (res) {
      liveRuleVerificationById.set(issueId, res);
    }
    return res;
  } catch {
    return null;
  }
}

function updateCardVerificationBadge(card, issueId, result) {
  const existing = card.querySelector(`[data-verification-badge="${issueId}"]`);
  if (!result) {
    existing?.remove();
    return;
  }
  const badge = existing || document.createElement('span');
  badge.setAttribute('data-verification-badge', issueId);
  badge.setAttribute('role', 'status');
  badge.className = `pill ${result.passed ? 'pill-live-pass' : 'pill-live-fail'}`;
  badge.textContent = result.passed ? '✓ Passou na regra' : '✗ Ainda falha';
  badge.title = result.message || '';
  if (!existing) {
    const metaEl = card.querySelector('.card-meta');
    if (metaEl) metaEl.appendChild(badge);
  }
}

async function readActiveLiveFixEntries() {
  const res = await evalInPage(buildReadActiveEditsInPageScript());
  if (!res || !res.ok || !Array.isArray(res.edits)) {
    return null;
  }
  return res.edits.map((rec) => {
    const meta = liveFixMetaById.get(rec.issueId) || {
      ruleId: rec.issueId,
      title: rec.issueId,
      selector: '',
    };
    return {
      ruleId: meta.ruleId,
      title: meta.title,
      selector: meta.selector,
      kind: rec.kind,
      beforeHtml: rec.beforeHtml,
      appliedCode: rec.appliedCode,
    };
  });
}

function bytesToBase64(bytes) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function formatLiveFixesMarkdownLocal(entries) {
  if (!entries.length) return '';
  const sections = entries.map((entry, idx) => {
    const lang = entry.kind === 'style' ? 'css' : 'html';
    const before =
      entry.beforeHtml.length > 1200
        ? `${entry.beforeHtml.slice(0, 1200)}\n<!-- … trecho truncado -->`
        : entry.beforeHtml;
    return [
      `### ${idx + 1}. ${entry.title} (\`${entry.ruleId}\`)`,
      `Seletor: \`${entry.selector}\``,
      '',
      'Antes:',
      '```html',
      before,
      '```',
      entry.kind === 'style' ? 'CSS a adicionar:' : 'Depois:',
      `\`\`\`${lang}`,
      entry.appliedCode,
      '```',
    ].join('\n');
  });
  return [
    `## Correções de acessibilidade testadas na página (${entries.length})`,
    '',
    sections.join('\n\n'),
  ].join('\n');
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
  const secScore = latestReport.summary.securityScore;
  const scoreLabel = score ? ` · WCAG ${score.score}/100 (${score.grade})` : '';
  const uxLabel = uxScore ? ` · UX ${uxScore.score}/100 (${uxScore.grade})` : '';
  const secLabel = secScore ? ` · SEC ${secScore.score}/100 (${secScore.grade})` : '';
  const iframeWarn =
    latestReport.skippedIframes && latestReport.skippedIframes.length > 0
      ? ` · ⚠ ${latestReport.skippedIframes.length} iframe(s) não auditado(s)`
      : '';
  summaryBar.className = `summary ${latestReport.summary.errorCount === 0 ? 'pass' : 'fail'}`;
  summaryBar.textContent =
    `${latestReport.pageTitle} — ${latestReport.summary.errorCount} erro(s), ` +
    `${latestReport.summary.warningCount} aviso(s)${scoreLabel}${uxLabel}${secLabel}${iframeWarn}`;
  const remErrors = latestReport.issues.filter(
    (i) => i.severity === 'error' && !activeLiveFixIds.has(i.id),
  ).length;
  const remWarnings = latestReport.issues.filter(
    (i) => i.severity === 'warning' && !activeLiveFixIds.has(i.id),
  ).length;
  const verdictStatus = remErrors > 0 ? 'blocked' : remWarnings > 0 ? 'caution' : 'ready';
  const verdictText =
    verdictStatus === 'blocked'
      ? '🔴 Bloqueada'
      : verdictStatus === 'caution'
        ? '🟡 Com ressalvas'
        : '🟢 Pronta';
  const verdictBadge = document.createElement('span');
  verdictBadge.className = `readiness-badge readiness-${verdictStatus}`;
  verdictBadge.textContent = verdictText;
  summaryBar.appendChild(verdictBadge);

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
  if (showAttachmentsView && attachmentsAuditSummary) {
    window.DevtoolsRendererHelper.renderAttachmentsView(resultsEl, attachmentsAuditSummary);
    return;
  }
  if (showStructureView) {
    window.DevtoolsRendererHelper.renderStructureView(
      resultsEl,
      latestReport,
      (sel) => {
        void evalInPage(
          `inspect((function(){${RESOLVE_ELEMENT_FN}return __wcagResolveEl(${JSON.stringify(sel)});})())`,
        );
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
      {
        query: structureSearchQuery,
        onlyProblems: structureOnlyProblems,
        onQueryChange: (q) => {
          structureSearchQuery = q;
          renderReport();
        },
        onToggleOnlyProblems: () => {
          structureOnlyProblems = !structureOnlyProblems;
          renderReport();
        },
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
  const rawQuery = normalizeSearch(document.getElementById('flt-search').value);
  const queryTokens = rawQuery ? rawQuery.split(/\s+/).filter(Boolean) : [];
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
    Boolean(rawQuery) ||
    groupByRule;
  const clearBtn = document.getElementById('btn-clear-filters');
  if (clearBtn) clearBtn.hidden = !hasActiveFilters;
  const saveFilterBtn = document.getElementById('btn-save-filter-preset');
  if (saveFilterBtn) saveFilterBtn.hidden = !hasActiveFilters;

  const advSummary = document.getElementById('devtools-advanced-filters-summary');
  if (advSummary) {
    let advCount = 0;
    if (lvl !== 'all') advCount += 1;
    if (disability !== 'all') advCount += 1;
    if (confidence !== 'all') advCount += 1;
    if (priority !== 'all') advCount += 1;
    if (editorMode) advCount += 1;
    if (groupByRule) advCount += 1;
    if (onlyNew) advCount += 1;
    if (showSuppressed) advCount += 1;
    advSummary.textContent = advCount > 0 ? `Filtros avançados (${advCount})` : 'Filtros avançados';
  }
  const activeTokens = new Set(queryTokens);
  for (const chip of document.querySelectorAll('[data-search-chip]')) {
    const tok = (chip.getAttribute('data-search-chip') || '').toLowerCase();
    const on = activeTokens.has(tok);
    chip.classList.toggle('active', on);
    chip.setAttribute('aria-pressed', String(on));
  }
  renderSavedFilterChips();
  renderRuntimeHealthBar();
  renderJourneyBar();
  if (journeyAccumulating && latestReport) {
    const key = (latestReport.url || latestReport.pageTitle || 'pagina').split('#')[0];
    journeyScreensByUrl.set(key, latestReport);
    renderJourneyBar();
  }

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
    if (hideReviewed && reviewedIssueKeys.has(getReviewedKey(issue))) {
      return false;
    }
    if (onlyAutoFixable && !autoFixableIssueIds.has(issue.id)) {
      return false;
    }
    if (queryTokens.length > 0) {
      const hay = normalizeSearch(
        `${issue.title} ${issue.description || ''} ${issue.ruleId} ${issue.selector} ${issue.snippet || ''} ${issue.wcagCriterion} ${issue.userImpactSummary || ''}`,
      );
      if (!queryTokens.every((tok) => matchesSearchToken(issue, tok, hay))) return false;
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

  if ((groupByRule || groupByComponent) && filtered.length > 0) {
    const groups = new Map();
    for (const issue of filtered) {
      const groupKey = groupByComponent
        ? `${issue.ruleId}::${String(issue.selector || '')
            .replace(/:nth-of-type\(\d+\)/g, '')
            .replace(/>\s*[^>\s]+$/, '')}`
        : issue.ruleId;
      const list = groups.get(groupKey) || [];
      list.push(issue);
      groups.set(groupKey, list);
    }
    for (const [ruleId, bucket] of groups.entries()) {
      const sample = bucket[0];
      const card = document.createElement('article');
      card.className = `card ${sample.severity === 'warning' ? 'warning' : ''}`;
      const meta = document.createElement('div');
      meta.className = 'card-meta';
      const sevPill = document.createElement('span');
      sevPill.className = 'pill';
      sevPill.textContent = sample.severity === 'error' ? 'ERRO' : 'AVISO';
      const countPill = document.createElement('span');
      countPill.className = 'pill';
      countPill.textContent = `${bucket.length}×`;
      meta.append(
        sevPill,
        countPill,
        document.createTextNode(`${sample.wcagCriterion} (${sample.wcagLevel}) · ${ruleId}`),
      );
      const titleBtn = document.createElement('button');
      titleBtn.type = 'button';
      titleBtn.className = 'card-title card-title-btn';
      titleBtn.textContent = sample.title;
      titleBtn.addEventListener('click', () => {
        void focusSelectorInInspectedTab(sample.selector, !unmarkedIssueIds.has(sample.id));
      });
      const desc = document.createElement('div');
      desc.className = 'card-desc';
      desc.textContent = `Ação: ${sample.recommendation}`;
      const chips = document.createElement('div');
      chips.className = 'selector-chips';
      for (const item of bucket) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'selector-chip';
        chip.textContent = item.selector;
        chip.addEventListener('click', () => {
          void focusSelectorInInspectedTab(item.selector, !unmarkedIssueIds.has(item.id));
        });
        chips.appendChild(chip);
      }
      const actions = document.createElement('div');
      actions.className = 'card-actions';
      const fixable = bucket.filter(
        (i) => autoFixableIssueIds.has(i.id) && !activeLiveFixIds.has(i.id),
      );
      const applied = bucket.filter((i) => activeLiveFixIds.has(i.id));
      if (fixable.length > 0) {
        const batchFixBtn = document.createElement('button');
        batchFixBtn.type = 'button';
        batchFixBtn.className = 'btn-sec';
        batchFixBtn.textContent = `⚡ Corrigir todas (${fixable.length}×)`;
        batchFixBtn.addEventListener('click', () => {
          void (async () => {
            batchFixBtn.disabled = true;
            await ensureCoreLibInjected();
            for (const item of fixable) {
              const draftRes = await evalInPage(buildReadSuggestedDraftInPageScript(item));
              const draftCode =
                (draftRes && draftRes.ok && draftRes.info && draftRes.info.draft) ||
                (item.fixExample && item.fixExample.after) ||
                '';
              if (!draftCode) continue;
              const applyRes = await evalInPage(
                buildApplyHtmlInPageScript(item.id, item.selector, draftCode, true),
              );
              if (applyRes && applyRes.ok) activeLiveFixIds.add(item.id);
            }
            renderLiveFixesBar();
            renderReport();
          })();
        });
        actions.appendChild(batchFixBtn);
      }
      if (applied.length > 0) {
        const batchUndoBtn = document.createElement('button');
        batchUndoBtn.type = 'button';
        batchUndoBtn.className = 'btn-sec';
        batchUndoBtn.textContent = `↩ Desfazer (${applied.length}×)`;
        batchUndoBtn.addEventListener('click', () => {
          void (async () => {
            for (const item of applied) {
              const res = await evalInPage(buildRestoreHtmlInPageScript(item.id));
              if (res && res.ok) activeLiveFixIds.delete(item.id);
            }
            renderLiveFixesBar();
            renderReport();
          })();
        });
        actions.appendChild(batchUndoBtn);
      }
      card.append(meta, titleBtn, desc, chips, actions);
      resultsEl.appendChild(card);
    }
    return;
  }

  if (!groupByRule && filtered.length > 0) {
    activeStepIndex = Math.min(Math.max(0, activeStepIndex), filtered.length - 1);
    const currentStep = filtered[activeStepIndex];
    activeStepIssueId = currentStep.id;
    const stepper = document.createElement('div');
    stepper.className = 'issue-stepper';
    const info = document.createElement('strong');
    info.textContent = `Erro ${activeStepIndex + 1} de ${filtered.length} — ${currentStep.title.slice(0, 48)}`;
    const btns = document.createElement('div');
    btns.className = 'card-actions';
    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'btn-sec';
    prevBtn.textContent = '←';
    prevBtn.disabled = activeStepIndex === 0;
    prevBtn.addEventListener('click', () => {
      activeStepIndex = Math.max(0, activeStepIndex - 1);
      const t = filtered[activeStepIndex];
      activeStepIssueId = t.id;
      void focusSelectorInInspectedTab(t.selector);
      renderReport();
    });
    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'btn-sec';
    nextBtn.textContent = '→';
    nextBtn.disabled = activeStepIndex >= filtered.length - 1;
    nextBtn.addEventListener('click', () => {
      activeStepIndex = Math.min(filtered.length - 1, activeStepIndex + 1);
      const t = filtered[activeStepIndex];
      activeStepIssueId = t.id;
      void focusSelectorInInspectedTab(t.selector);
      renderReport();
    });
    const focusStepBtn = document.createElement('button');
    focusStepBtn.type = 'button';
    focusStepBtn.className = 'btn-sec';
    focusStepBtn.textContent = '🎯 Focar';
    focusStepBtn.addEventListener(
      'click',
      () => void focusSelectorInInspectedTab(currentStep.selector),
    );
    const focusModeBtn = document.createElement('button');
    focusModeBtn.id = 'btn-focus-mode';
    focusModeBtn.type = 'button';
    focusModeBtn.className = 'btn-sec';
    focusModeBtn.setAttribute('aria-pressed', String(focusModeActive));
    focusModeBtn.textContent = focusModeActive ? '↩ Ver lista' : '🎯 Modo Foco';
    focusModeBtn.addEventListener('click', () => {
      focusModeActive = !focusModeActive;
      renderReport();
    });
    btns.append(prevBtn, nextBtn, focusStepBtn, focusModeBtn);
    stepper.append(info, btns);
    resultsEl.appendChild(stepper);
  }

  const issuesToRender =
    !groupByRule && focusModeActive && filtered.length > 0
      ? [filtered[Math.min(Math.max(0, activeStepIndex), filtered.length - 1)]]
      : filtered;

  for (const issue of issuesToRender) {
    const isExpanded = expandedIssueKey === issue.id;
    const card = document.createElement('article');
    card.className = `card ${issue.severity === 'warning' ? 'warning' : ''}${activeStepIssueId === issue.id ? ' card-active' : ''}${isExpanded ? '' : ' card-collapsed'}`;
    const collapsibleBody = document.createElement('div');
    collapsibleBody.className = 'card-collapsible-body';
    collapsibleBody.hidden = !isExpanded;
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

    const title = document.createElement('button');
    title.type = 'button';
    title.className = 'card-title card-title-btn';
    title.setAttribute('aria-expanded', String(isExpanded));
    const titleLabel = document.createElement('span');
    titleLabel.textContent = `${isExpanded ? '▾' : '▸'} ${issue.title}`;
    const badges = document.createElement('span');
    badges.className = 'card-title-badges';
    const sevIcon = issue.severity === 'error' ? '🔴' : '🟡';
    const hasFix = autoFixableIssueIds.has(issue.id);
    const isRev = reviewedIssueKeys.has(getReviewedKey(issue));
    badges.textContent = `${sevIcon}${hasFix ? ' ⚡' : ''}${isRev ? ' ✓' : ''}`;
    title.append(titleLabel, badges);
    title.addEventListener('click', () => {
      activeStepIssueId = issue.id;
      expandedIssueKey = expandedIssueKey === issue.id ? null : issue.id;
      void focusSelectorInInspectedTab(issue.selector, !unmarkedIssueIds.has(issue.id));
      renderIssues();
    });
    const desc = document.createElement('div');
    desc.className = 'card-desc';
    desc.textContent = `${issue.description} Ação: ${issue.recommendation}`;
    if ((document.getElementById('opt-persona')?.value || 'default') === 'manager') {
      const bizBox = document.createElement('div');
      bizBox.className = 'business-impact-box';
      const impactText =
        issue.userImpactSummary || 'Dificulta o uso do serviço por parte do cidadão.';
      const legalText = `${issue.wcagCriterion} (${issue.wcagLevel})${issue.emagRecommendation ? ` · eMAG ${issue.emagRecommendation}` : ''}${issue.category === 'security' ? ' · OWASP / LGPD' : ''}`;
      bizBox.textContent = `Impacto para o cidadão: ${impactText} — Enquadramento legal: ${legalText}`;
      collapsibleBody.appendChild(bizBox);
    }
    collapsibleBody.appendChild(meta);
    card.append(title, collapsibleBody);

    const detailsDisclosure = document.createElement('details');
    detailsDisclosure.className = 'card-details-disclosure';
    detailsDisclosure.open = uiMode === 'advanced';
    const detailsSummary = document.createElement('summary');
    detailsSummary.className = 'card-details-summary';
    detailsSummary.textContent = 'Detalhes, impacto e exemplo';
    detailsDisclosure.appendChild(detailsSummary);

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
      detailsDisclosure.appendChild(impactRow);
    }

    const techs = issue.assistiveTechnologies || [];
    if (techs.length > 0) {
      const atEl = document.createElement('div');
      atEl.className = 'impact-at';
      atEl.textContent = `TA: ${techs.map((t) => AT_SHORT_LABELS[t] || t).join(' · ')}`;
      detailsDisclosure.appendChild(atEl);
    }
    detailsDisclosure.append(desc);
    appendFixPreviewAndColor(detailsDisclosure, issue);
    collapsibleBody.appendChild(detailsDisclosure);
    if (liveRuleVerificationById.has(issue.id)) {
      updateCardVerificationBadge(card, issue.id, liveRuleVerificationById.get(issue.id));
    }

    const qfInfo = quickFieldMetaById[issue.id];
    if (qfInfo && qfInfo.spec && window.DevtoolsRendererHelper.buildQuickFieldControl) {
      const qfEl = window.DevtoolsRendererHelper.buildQuickFieldControl(
        issue,
        qfInfo.spec,
        qfInfo.value,
        async (val, statusEl, silent) => {
          try {
            await ensureCoreLibInjected();
            const htmlRes = await evalInPage(
              `(function(){${RESOLVE_ELEMENT_FN}var map=window.__wcagHtmlPreviewBackups||{};var rec=map[${JSON.stringify(issue.id)}];var el=(rec&&rec.orig)||__wcagResolveEl(${JSON.stringify(issue.selector)});if(!el||!window.WcagAuditorCore.buildHtmlFromQuickFieldValue)return {ok:false,error:"Elemento não encontrado."};return {ok:true,html:window.WcagAuditorCore.buildHtmlFromQuickFieldValue(el,${JSON.stringify(qfInfo.spec)},${JSON.stringify(val)},${JSON.stringify(issue.ruleId)})};})()`,
            );
            if (!htmlRes || !htmlRes.ok) {
              statusEl.textContent = 'Erro';
              return;
            }
            const applyRes = await evalInPage(
              buildApplyHtmlInPageScript(issue.id, issue.selector, htmlRes.html, silent),
            );
            if (applyRes && applyRes.ok) {
              qfInfo.value = val;
              activeLiveFixIds.add(issue.id);
              renderLiveFixesBar();
              const ver = await verifyRuleInPage(issue.id, issue.ruleId, issue.selector);
              updateCardVerificationBadge(card, issue.id, ver);
              statusEl.textContent = 'Aplicado';
            } else {
              statusEl.textContent = 'Erro';
            }
          } catch {
            statusEl.textContent = 'Erro';
          }
        },
      );
      card.appendChild(qfEl);
    }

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

    const aiPromptBtn = document.createElement('button');
    aiPromptBtn.type = 'button';
    aiPromptBtn.className = 'btn-sec';
    aiPromptBtn.textContent = '🤖 Prompt IA';
    aiPromptBtn.addEventListener('click', () => {
      const prompt = [
        'Corrija o problema de acessibilidade/usabilidade preservando comportamento e ARIA:',
        `- Regra: ${issue.ruleId} (${issue.severity})`,
        `- Critério: ${issue.wcagCriterion} (${issue.wcagLevel})`,
        `- Seletor: ${issue.selector}`,
        `- Recomendação: ${issue.recommendation}`,
        issue.snippet ? `\nHTML:\n${issue.snippet}` : '',
      ].join('\n');
      copyTextToClipboard(prompt, aiPromptBtn, '🤖 Prompt IA');
    });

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

    const quickFixBtn = document.createElement('button');
    quickFixBtn.type = 'button';
    quickFixBtn.className = 'btn-sec';
    const syncQuickFixButton = () => {
      const isActive = activeLiveFixIds.has(issue.id);
      quickFixBtn.textContent = isActive ? '↩ Desfazer' : '⚡ Corrigir';
      quickFixBtn.classList.toggle('btn-active', isActive);
      quickFixBtn.hidden = !isActive && !autoFixableIssueIds.has(issue.id);
    };
    syncQuickFixButton();
    quickFixBtn.addEventListener('click', () => {
      void (async () => {
        quickFixBtn.disabled = true;
        try {
          if (activeLiveFixIds.has(issue.id)) {
            const res = await evalInPage(buildRestoreHtmlInPageScript(issue.id));
            if (res && res.ok) {
              activeLiveFixIds.delete(issue.id);
              liveRuleVerificationById.delete(issue.id);
              updateCardVerificationBadge(card, issue.id, null);
              syncQuickFixButton();
              renderLiveFixesBar();
              summaryBar.textContent = `Elemento original restaurado (${issue.selector}).`;
            } else {
              summaryBar.textContent =
                (res && res.error) || 'Não foi possível restaurar o elemento.';
            }
            return;
          }
          await ensureCoreLibInjected();
          const draftRes = await evalInPage(buildReadSuggestedDraftInPageScript(issue));
          const draftCode =
            draftRes && draftRes.ok && draftRes.info && draftRes.info.draft
              ? draftRes.info.draft
              : issue.fixExample && issue.fixExample.after;
          if (!draftCode) {
            summaryBar.textContent =
              'Sem rascunho automático para esta ocorrência. Use ✏️ Ajustar.';
            return;
          }
          const applyRes = await evalInPage(
            buildApplyHtmlInPageScript(issue.id, issue.selector, draftCode, false),
          );
          if (applyRes && applyRes.ok) {
            activeLiveFixIds.add(issue.id);
            const ver = await verifyRuleInPage(issue.id, issue.ruleId, issue.selector);
            updateCardVerificationBadge(card, issue.id, ver);
            syncQuickFixButton();
            renderLiveFixesBar();
            summaryBar.textContent =
              applyRes.mode === 'css'
                ? `CSS aplicado temporariamente (${issue.selector}).`
                : `Correção aplicada temporariamente (${issue.selector}).`;
          } else {
            summaryBar.textContent = `Erro: ${(applyRes && applyRes.error) || 'Falha ao aplicar.'}`;
          }
        } catch (err) {
          summaryBar.textContent = `Erro ao aplicar: ${err instanceof Error ? err.message : String(err)}`;
        } finally {
          quickFixBtn.disabled = false;
        }
      })();
    });

    let openHtmlEditor = null;
    const adjustBtn = document.createElement('button');
    adjustBtn.type = 'button';
    adjustBtn.className = 'btn-sec';
    adjustBtn.textContent = '✏️ HTML';
    adjustBtn.setAttribute('aria-expanded', 'false');
    adjustBtn.addEventListener('click', () => {
      if (openHtmlEditor) {
        openHtmlEditor.remove();
        openHtmlEditor = null;
        adjustBtn.setAttribute('aria-expanded', 'false');
        adjustBtn.classList.remove('btn-active');
        return;
      }
      openHtmlEditor = window.DevtoolsRendererHelper.buildHtmlPreviewEditor(
        issue,
        async (html, onStatus, options) => {
          try {
            const res = await evalInPage(
              buildApplyHtmlInPageScript(issue.id, issue.selector, html, Boolean(options?.silent)),
            );
            if (res && res.ok) {
              onStatus(
                res.mode === 'css'
                  ? 'CSS aplicado na página (pode afetar outros elementos correspondentes).'
                  : 'Alteração aplicada na página.',
                true,
              );
              return res;
            }
            onStatus(
              `Erro: ${(res && res.error) || 'Não foi possível aplicar a alteração.'}`,
              false,
            );
            return res || { ok: false };
          } catch (err) {
            onStatus(`Erro ao aplicar: ${err instanceof Error ? err.message : String(err)}`, false);
            return { ok: false };
          }
        },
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
        () => {
          activeLiveFixIds.add(issue.id);
          void verifyRuleInPage(issue.id, issue.ruleId, issue.selector).then((ver) =>
            updateCardVerificationBadge(card, issue.id, ver),
          );
          syncQuickFixButton();
          renderLiveFixesBar();
        },
      );
      adjustBtn.setAttribute('aria-expanded', 'true');
      adjustBtn.classList.add('btn-active');
      card.appendChild(openHtmlEditor);
    });

    const reviewBtn = document.createElement('button');
    reviewBtn.type = 'button';
    reviewBtn.className = 'btn-sec';
    const isRev = reviewedIssueKeys.has(getReviewedKey(issue));
    reviewBtn.textContent = isRev ? '✓ Revisado' : 'Marcar revisado';
    reviewBtn.setAttribute('aria-pressed', String(isRev));
    reviewBtn.addEventListener('click', () => {
      const key = getReviewedKey(issue);
      if (reviewedIssueKeys.has(key)) {
        reviewedIssueKeys.delete(key);
      } else {
        reviewedIssueKeys.add(key);
      }
      syncReviewedButton();
      renderIssues();
    });
    const evCardBtn = document.createElement('button');
    evCardBtn.type = 'button';
    evCardBtn.className = 'btn-sec';
    evCardBtn.textContent = '📋 Evidência';
    evCardBtn.addEventListener('click', () => {
      const md = [
        `### [${issue.severity === 'error' ? 'ERRO' : 'AVISO'}] ${issue.title}`,
        `- **Regra:** \`${issue.ruleId}\` · **Critério:** ${issue.wcagCriterion} (${issue.wcagLevel})`,
        `- **Seletor:** \`${issue.selector}\``,
        `- **Descrição:** ${issue.description}`,
        `- **Recomendação:** ${issue.recommendation}`,
      ].join('\n');
      copyTextToClipboard(md, evCardBtn, '📋 Evidência');
    });
    actions.append(
      fpBtn,
      ticketBtn,
      aiPromptBtn,
      evCardBtn,
      inspectBtn,
      narrateBtn,
      evidenceBtn,
      quickFixBtn,
      adjustBtn,
      reviewBtn,
    );
    if (
      contrastTunerRuleIds.has(issue.ruleId) &&
      window.DevtoolsRendererHelper.buildContrastTunerControl
    ) {
      let openTuner = null;
      const tunerBtn = document.createElement('button');
      tunerBtn.type = 'button';
      tunerBtn.className = 'btn-sec';
      tunerBtn.textContent = '🎨 Contraste';
      tunerBtn.addEventListener('click', () => {
        if (openTuner) {
          openTuner.remove();
          openTuner = null;
          tunerBtn.classList.remove('btn-active');
          return;
        }
        void (async () => {
          await ensureCoreLibInjected();
          const initRes = await evalInPage(
            `(function(){${RESOLVE_ELEMENT_FN}var el=__wcagResolveEl(${JSON.stringify(issue.selector)});if(!el||!window.WcagAuditorCore.readElementInitialContrastState)return null;var s=window.WcagAuditorCore.readElementInitialContrastState(el,window,${JSON.stringify(issue.ruleId)},${JSON.stringify(issue.suggestedColorHex || '')});var m=window.WcagAuditorCore.evaluateLiveContrastPair(s.fgHex,s.bgHex,s.fontSizePx,s.fontWeight,${JSON.stringify(issue.ruleId)});return Object.assign({},s,{requiredAa:m.requiredAa,requiredAaa:m.requiredAaa});})()`,
          );
          if (!initRes) return;
          openTuner = window.DevtoolsRendererHelper.buildContrastTunerControl(
            issue,
            initRes,
            async (payload) => {
              const step = await evalInPage(
                `(function(){var fg=${JSON.stringify(payload.fgHex)};var bg=${JSON.stringify(payload.bgHex)};var lo=${payload.lightnessOverride === undefined ? 'null' : Number(payload.lightnessOverride)};if(lo!==null&&window.WcagAuditorCore.adjustHexLightness){fg=window.WcagAuditorCore.adjustHexLightness(fg,lo);}var m=window.WcagAuditorCore.evaluateLiveContrastPair(fg,bg,${Number(payload.fontSizePx || 14)},${Number(payload.fontWeight || 400)},${JSON.stringify(issue.ruleId)});var css=window.WcagAuditorCore.buildContrastCssRule(${JSON.stringify(issue.selector)},${JSON.stringify(issue.ruleId)},fg,bg);return {metrics:m,css:css};})()`,
              );
              if (payload.apply && step && step.css) {
                const applyRes = await evalInPage(
                  buildApplyHtmlInPageScript(issue.id, issue.selector, step.css, true),
                );
                if (applyRes && applyRes.ok) {
                  activeLiveFixIds.add(issue.id);
                  syncQuickFixButton();
                  renderLiveFixesBar();
                  const ver = await verifyRuleInPage(issue.id, issue.ruleId, issue.selector);
                  updateCardVerificationBadge(card, issue.id, ver);
                }
              }
              return step ? step.metrics : null;
            },
            async (fg, bg, reqRatio) =>
              evalInPage(
                `(function(){return window.WcagAuditorCore.suggestTunedColorForLevel(${JSON.stringify(fg)},${JSON.stringify(bg)},${Number(reqRatio)});})()`,
              ),
          );
          tunerBtn.classList.add('btn-active');
          card.appendChild(openTuner);
        })();
      });
      actions.appendChild(tunerBtn);
    }
    if (
      activeLiveFixIds.has(issue.id) ||
      unmarkedIssueIds.has(issue.id) ||
      activeStepIssueId === issue.id
    ) {
      const isUnmarked = unmarkedIssueIds.has(issue.id);
      const toggleMarkBtn = document.createElement('button');
      toggleMarkBtn.type = 'button';
      toggleMarkBtn.className = `btn-sec ${isUnmarked ? '' : 'btn-active'}`;
      toggleMarkBtn.textContent = isUnmarked ? '🎯 Destacar' : '👁️ Desmarcar';
      toggleMarkBtn.setAttribute('aria-pressed', String(!isUnmarked));
      toggleMarkBtn.addEventListener('click', () => {
        if (unmarkedIssueIds.has(issue.id)) {
          unmarkedIssueIds.delete(issue.id);
          void focusSelectorInInspectedTab(issue.selector, true);
        } else {
          unmarkedIssueIds.add(issue.id);
          void clearHighlightInInspectedTab();
        }
        renderReport();
      });
      actions.appendChild(toggleMarkBtn);
    }
    footer.append(code, actions);
    collapsibleBody.append(footer);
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
document.getElementById('btn-apply-all-fixes')?.addEventListener('click', () => {
  void (async () => {
    const pending = getPendingAutoFixIssues();
    if (!pending.length) return;
    const summaryBar = document.getElementById('summary-bar');
    const applyAllBtn = document.getElementById('btn-apply-all-fixes');
    if (applyAllBtn) applyAllBtn.disabled = true;
    let applied = 0;
    try {
      await ensureCoreLibInjected();
      for (const issue of pending) {
        const draftRes = await evalInPage(buildReadSuggestedDraftInPageScript(issue));
        const draftCode =
          draftRes && draftRes.ok && draftRes.info && draftRes.info.draft
            ? draftRes.info.draft
            : '';
        if (!draftCode) continue;
        const applyRes = await evalInPage(
          buildApplyHtmlInPageScript(issue.id, issue.selector, draftCode, true),
        );
        if (applyRes && applyRes.ok) {
          activeLiveFixIds.add(issue.id);
          applied += 1;
        }
      }
      renderLiveFixesBar();
      renderReport();
      if (summaryBar) {
        summaryBar.textContent = `${applied} correção(ões) automática(s) aplicada(s) na página.`;
      }
    } catch (err) {
      if (summaryBar) {
        summaryBar.textContent = `Erro ao aplicar correções em lote: ${err instanceof Error ? err.message : String(err)}`;
      }
    } finally {
      if (applyAllBtn) applyAllBtn.disabled = false;
    }
  })();
});
document.getElementById('btn-copy-live-fixes')?.addEventListener('click', () => {
  void (async () => {
    const btn = document.getElementById('btn-copy-live-fixes');
    const summaryBar = document.getElementById('summary-bar');
    try {
      const entries = await readActiveLiveFixEntries();
      if (!entries) {
        if (summaryBar) summaryBar.textContent = 'Não foi possível ler as alterações ativas.';
        return;
      }
      await ensureCoreLibInjected();
      const md = await evalInPage(
        `(function(){var e=${JSON.stringify(entries)};return window.WcagAuditorCore&&window.WcagAuditorCore.formatLiveFixesAsMarkdown?window.WcagAuditorCore.formatLiveFixesAsMarkdown(e):null;})()`,
      );
      window.DevtoolsRendererHelper.copyTextToClipboard(
        md || formatLiveFixesMarkdownLocal(entries),
        btn,
        'Copiar alterações',
      );
    } catch (err) {
      if (summaryBar) {
        summaryBar.textContent = `Erro ao copiar alterações: ${err instanceof Error ? err.message : String(err)}`;
      }
    }
  })();
});
document.getElementById('btn-copy-live-diff')?.addEventListener('click', () => {
  void (async () => {
    const btn = document.getElementById('btn-copy-live-diff');
    const summaryBar = document.getElementById('summary-bar');
    try {
      const entries = await readActiveLiveFixEntries();
      if (!entries) return;
      await ensureCoreLibInjected();
      const diff = await evalInPage(
        `(function(){return window.WcagAuditorCore.formatLiveFixesAsUnifiedDiffPreview?window.WcagAuditorCore.formatLiveFixesAsUnifiedDiffPreview(${JSON.stringify(entries)}):"";})()`,
      );
      window.DevtoolsRendererHelper.copyTextToClipboard(diff || '', btn, 'Copiar .diff');
    } catch (err) {
      if (summaryBar) {
        summaryBar.textContent = `Erro ao copiar .diff: ${err instanceof Error ? err.message : String(err)}`;
      }
    }
  })();
});
document.getElementById('btn-download-live-json')?.addEventListener('click', () => {
  void (async () => {
    const summaryBar = document.getElementById('summary-bar');
    try {
      const entries = await readActiveLiveFixEntries();
      if (!entries) return;
      await ensureCoreLibInjected();
      const url = (latestReport && latestReport.url) || '';
      const json = await evalInPage(
        `(function(){return window.WcagAuditorCore.serializeLiveFixesToJson(${JSON.stringify(url)},${JSON.stringify(entries)});})()`,
      );
      const blob = new Blob([json || '{}'], { type: 'application/json;charset=utf-8' });
      const dlUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = dlUrl;
      a.download = 'correcoes-acessibilidade.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(dlUrl), 1000);
    } catch (err) {
      if (summaryBar) {
        summaryBar.textContent = `Erro ao baixar .json: ${err instanceof Error ? err.message : String(err)}`;
      }
    }
  })();
});
async function syncRecordedKeyboardCount() {
  try {
    const count = await evalInPage(
      'window.__wcagKeyboardRecorder?window.__wcagKeyboardRecorder.getSteps().length:0',
    );
    recordedKeyboardStepCount = Number(count) || 0;
    renderRecorderBar();
  } catch {
    // Ignora se aba navegou
  }
}
let recorderPollTimer = null;
async function toggleKeyboardRecorderInPage() {
  await ensureCoreLibInjected();
  if (isRecordingKeyboard) {
    await evalInPage('window.__wcagKeyboardRecorder&&window.__wcagKeyboardRecorder.stop();true;');
    isRecordingKeyboard = false;
    if (recorderPollTimer) {
      clearInterval(recorderPollTimer);
      recorderPollTimer = null;
    }
    await syncRecordedKeyboardCount();
    return;
  }
  await evalInPage(
    'if(!window.__wcagKeyboardRecorder){window.__wcagKeyboardRecorder=new window.WcagAuditorCore.KeyboardJourneyRecorderController(document,window);}window.__wcagKeyboardRecorder.start();true;',
  );
  isRecordingKeyboard = true;
  renderRecorderBar();
  if (recorderPollTimer) clearInterval(recorderPollTimer);
  recorderPollTimer = setInterval(() => void syncRecordedKeyboardCount(), 800);
}
async function readPlaywrightSpecFromPage() {
  await ensureCoreLibInjected();
  const url = (latestReport && latestReport.url) || '';
  return evalInPage(
    `(function(){var steps=window.__wcagKeyboardRecorder?window.__wcagKeyboardRecorder.getSteps():[];return window.WcagAuditorCore.generatePlaywrightJourneySpec(steps,{url:${JSON.stringify(url)},includeA11yCheck:true});})()`,
  );
}
document
  .getElementById('btn-record-keyboard')
  ?.addEventListener('click', () => void toggleKeyboardRecorderInPage());
document
  .getElementById('btn-recorder-stop')
  ?.addEventListener('click', () => void toggleKeyboardRecorderInPage());
document.getElementById('btn-recorder-copy-spec')?.addEventListener('click', () => {
  void (async () => {
    const spec = await readPlaywrightSpecFromPage();
    window.DevtoolsRendererHelper.copyTextToClipboard(
      spec || '',
      document.getElementById('btn-recorder-copy-spec'),
      'Copiar .spec.ts',
    );
  })();
});
document.getElementById('btn-recorder-dl-spec')?.addEventListener('click', () => {
  void (async () => {
    const spec = await readPlaywrightSpecFromPage();
    const blob = new Blob([spec || ''], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'a11y-keyboard-journey.spec.ts';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  })();
});
document.getElementById('btn-recorder-clear')?.addEventListener('click', () => {
  void (async () => {
    await evalInPage('window.__wcagKeyboardRecorder&&window.__wcagKeyboardRecorder.clear();true;');
    recordedKeyboardStepCount = 0;
    renderRecorderBar();
  })();
});
document.getElementById('btn-toggle-attachments')?.addEventListener('click', () => {
  void (async () => {
    if (showAttachmentsView) {
      showAttachmentsView = false;
      renderReport();
      return;
    }
    const summaryBar = document.getElementById('summary-bar');
    if (summaryBar) summaryBar.textContent = 'Auditando anexos e mídia da página...';
    await ensureCoreLibInjected();
    if (!discoveredAttachmentsData) {
      discoveredAttachmentsData = await evalInPage(
        'window.WcagAuditorCore.discoverPageAttachmentsAndMedia(document,location.href)',
      );
    }
    const items = [];
    let totalErrors = 0;
    let totalWarnings = 0;
    let blockedCount = 0;
    for (const att of (discoveredAttachmentsData && discoveredAttachmentsData.attachments) || []) {
      try {
        const resp = await fetch(att.url);
        if (!resp.ok) {
          blockedCount += 1;
          items.push({ ...att, status: 'blocked', error: `HTTP ${resp.status}` });
          continue;
        }
        const buf = await resp.arrayBuffer();
        const b64 = bytesToBase64(new Uint8Array(buf));
        const ct = resp.headers.get('content-type') || '';
        const auditRes = await evalInPage(
          `(function(){var bin=atob(${JSON.stringify(b64)});var bytes=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++){bytes[i]=bin.charCodeAt(i);}return window.WcagAuditorCore.auditAttachmentBuffer(${JSON.stringify(att.url)},bytes,${JSON.stringify(att.kind)},${JSON.stringify(ct)});})()`,
        );
        totalErrors += auditRes.errorCount || 0;
        totalWarnings += auditRes.warningCount || 0;
        items.push({ ...att, status: 'audited', result: auditRes });
      } catch (err) {
        blockedCount += 1;
        items.push({
          ...att,
          status: 'blocked',
          error: `Bloqueado: ${err instanceof Error ? err.message : String(err)}`,
        });
      }
    }
    const mediaElements =
      (discoveredAttachmentsData && discoveredAttachmentsData.mediaElements) || [];
    attachmentsAuditSummary = {
      baseUrl: (discoveredAttachmentsData && discoveredAttachmentsData.baseUrl) || '',
      items,
      mediaElements,
      totalErrors,
      totalWarnings,
      blockedCount,
      mediaMissingCaptionsCount: mediaElements.filter(
        (m) => m.tagName === 'video' && !m.hasCaptionTrack,
      ).length,
    };
    showAttachmentsView = true;
    showCoverageView = false;
    showStructureView = false;
    renderReport();
    if (summaryBar) {
      summaryBar.textContent = `Anexos auditados: ${items.length} anexo(s), ${totalErrors} erro(s), ${blockedCount} bloqueado(s).`;
    }
  })();
});
document.getElementById('btn-toggle-clean-page')?.addEventListener('click', () => {
  cleanPageViewActive = !cleanPageViewActive;
  if (cleanPageViewActive) {
    void clearHighlightInInspectedTab();
  }
  renderLiveFixesBar();
  renderReport();
});
(function bindHoldOriginalButton() {
  const holdBtn = document.getElementById('btn-hold-original-fixes');
  if (!holdBtn) return;
  let holding = false;
  const setHolding = (next) => {
    if (holding === next) return;
    holding = next;
    holdBtn.classList.toggle('btn-active', holding);
    holdBtn.setAttribute('aria-pressed', String(holding));
    if (holding) {
      void evalInPage(buildSuspendAllHtmlInPageScript());
      void clearHighlightInInspectedTab();
    } else {
      void evalInPage(buildResumeAllHtmlInPageScript());
    }
  };
  holdBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    setHolding(true);
  });
  holdBtn.addEventListener('pointerup', () => setHolding(false));
  holdBtn.addEventListener('pointerleave', () => setHolding(false));
  holdBtn.addEventListener('pointercancel', () => setHolding(false));
  holdBtn.addEventListener('blur', () => setHolding(false));
  holdBtn.addEventListener('keydown', (e) => {
    if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
      e.preventDefault();
      setHolding(true);
    }
  });
  holdBtn.addEventListener('keyup', (e) => {
    if (e.key === ' ' || e.key === 'Enter') setHolding(false);
  });
})();
document.getElementById('btn-restore-all-fixes')?.addEventListener('click', () => {
  void (async () => {
    const summaryBar = document.getElementById('summary-bar');
    try {
      const res = await evalInPage(buildRestoreAllHtmlInPageScript());
      activeLiveFixIds.clear();
      liveRuleVerificationById.clear();
      renderLiveFixesBar();
      renderReport();
      if (summaryBar) {
        summaryBar.textContent =
          res && res.ok
            ? `${res.restored} correção(ões) restaurada(s) ao original.`
            : 'Nenhuma alteração ativa para restaurar.';
      }
    } catch (err) {
      if (summaryBar) {
        summaryBar.textContent = `Erro ao restaurar tudo: ${err instanceof Error ? err.message : String(err)}`;
      }
    }
  })();
});
document.getElementById('exp-azure')?.addEventListener('click', () => {
  const dd = document.getElementById('exports-dropdown');
  if (dd) dd.open = false;
  void downloadExport('azure-csv');
});
document.getElementById('btn-ui-mode')?.addEventListener('click', () => {
  uiMode = uiMode === 'simple' ? 'advanced' : 'simple';
  syncUiModeButton();
  try {
    window.DevtoolsStorageHelper?.saveDevtoolsPrefs?.({
      uiMode,
      persona: document.getElementById('opt-persona')?.value || 'default',
    });
  } catch {}
  renderReport();
});
function renderSavedFilterChips() {
  const bar = document.getElementById('saved-filters-bar');
  if (!bar) return;
  bar.innerHTML = '';
  bar.hidden = savedFilterPresets.length === 0;
  for (const p of savedFilterPresets) {
    const wrap = document.createElement('span');
    wrap.className = 'saved-filter-chip';
    const apply = document.createElement('button');
    apply.type = 'button';
    apply.className = 'saved-filter-apply';
    apply.textContent = `★ ${p.label}`;
    apply.addEventListener('click', () => {
      document.getElementById('flt-search').value = p.query || '';
      if (p.category) document.getElementById('flt-category').value = p.category;
      if (p.severity) document.getElementById('flt-severity').value = p.severity;
      renderReport();
    });
    const rm = document.createElement('button');
    rm.type = 'button';
    rm.className = 'saved-filter-remove';
    rm.textContent = '×';
    rm.setAttribute('aria-label', `Remover filtro ${p.label}`);
    rm.addEventListener('click', () => {
      savedFilterPresets = savedFilterPresets.filter((item) => item.id !== p.id);
      window.DevtoolsStorageHelper?.saveSavedFilterPresets?.(savedFilterPresets);
      renderSavedFilterChips();
    });
    wrap.append(apply, rm);
    bar.appendChild(wrap);
  }
}
function renderRuntimeHealthBar() {
  const bar = document.getElementById('runtime-health-bar');
  const sum = document.getElementById('runtime-health-summary');
  if (!bar || !sum) return;
  bar.hidden = runtimeNetworkAlerts.length === 0;
  if (runtimeNetworkAlerts.length > 0) {
    sum.textContent = `⚠ Saúde de Runtime: ${runtimeNetworkAlerts.length} falha(s) HTTP 4xx/5xx capturada(s) nesta aba.`;
  }
}
function renderJourneyBar() {
  const bar = document.getElementById('journey-bar');
  const sum = document.getElementById('journey-summary');
  if (!bar || !sum) return;
  bar.hidden = journeyScreensByUrl.size === 0;
  if (journeyScreensByUrl.size > 0) {
    const rawTotal = Array.from(journeyScreensByUrl.values()).reduce(
      (acc, r) => acc + (r.issues ? r.issues.length : 0),
      0,
    );
    sum.textContent = `🧭 Jornada: ${journeyScreensByUrl.size} tela(s) acumulada(s) (${rawTotal} ocorrência(s) brutas).`;
  }
}
for (const chip of document.querySelectorAll('[data-search-chip]')) {
  chip.addEventListener('click', () => {
    const input = document.getElementById('flt-search');
    const tok = chip.getAttribute('data-search-chip') || '';
    const tokens = String(input.value || '')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    const exists = tokens.some((t) => t.toLowerCase() === tok.toLowerCase());
    input.value = exists
      ? tokens.filter((t) => t.toLowerCase() !== tok.toLowerCase()).join(' ')
      : [...tokens, tok].join(' ');
    renderReport();
  });
}
document.getElementById('btn-save-filter-preset')?.addEventListener('click', () => {
  const q = String(document.getElementById('flt-search')?.value || '').trim();
  const cat = document.getElementById('flt-category')?.value || 'all';
  const sev = document.getElementById('flt-severity')?.value || 'all';
  const label =
    (q || `${cat !== 'all' ? cat : ''}${sev !== 'all' ? ` ${sev}` : ''}`).trim().slice(0, 28) ||
    `Filtro ${savedFilterPresets.length + 1}`;
  savedFilterPresets = [
    ...savedFilterPresets.slice(-7),
    { id: `sf-${Date.now()}`, label, query: q, category: cat, severity: sev },
  ];
  window.DevtoolsStorageHelper?.saveSavedFilterPresets?.(savedFilterPresets);
  renderSavedFilterChips();
});
document.getElementById('opt-persona')?.addEventListener('change', (e) => {
  const persona = e.target.value;
  document.getElementById('opt-editor-mode').checked = persona === 'content';
  document.getElementById('flt-confidence').value = persona === 'dev' ? 'certain' : 'all';
  document.getElementById('flt-priority').value = persona === 'manager' ? 'urgent' : 'all';
  uiMode = persona === 'dev' || persona === 'qa' ? 'advanced' : 'simple';
  syncUiModeButton();
  const isManager = persona === 'manager';
  document.getElementById('results')?.classList.toggle('business-mode', isManager);
  showCoverageView = persona === 'qa';
  if (showCoverageView) showStructureView = false;
  try {
    window.DevtoolsStorageHelper?.saveDevtoolsPrefs?.({ uiMode, persona });
  } catch {}
  renderReport();
});
document.getElementById('btn-toggle-journey')?.addEventListener('click', (e) => {
  journeyAccumulating = !journeyAccumulating;
  e.currentTarget.setAttribute('aria-pressed', String(journeyAccumulating));
  e.currentTarget.textContent = journeyAccumulating
    ? '✓ Acumulando Jornada'
    : '🧭 + Acumular Jornada';
  if (journeyAccumulating && latestReport) {
    journeyScreensByUrl.set(
      (latestReport.url || latestReport.pageTitle || 'pagina').split('#')[0],
      latestReport,
    );
  }
  renderJourneyBar();
});
document.getElementById('btn-clear-journey')?.addEventListener('click', () => {
  journeyScreensByUrl.clear();
  renderJourneyBar();
});
document.getElementById('btn-export-journey-json')?.addEventListener('click', () => {
  const payload = JSON.stringify(Array.from(journeyScreensByUrl.values()), null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'jornada-acessibilidade.json';
  a.click();
});
document.getElementById('btn-export-journey-html')?.addEventListener('click', () => {
  const screens = Array.from(journeyScreensByUrl.values());
  const rows = screens
    .map(
      (r) =>
        `<tr><td>${String(r.pageTitle || '').replace(/</g, '&lt;')}</td><td>${String(r.url || '').replace(/</g, '&lt;')}</td><td>${r.summary?.errorCount ?? 0}</td><td>${r.summary?.warningCount ?? 0}</td></tr>`,
    )
    .join('');
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="UTF-8"><title>Jornada Multi-Tela</title></head><body><h1>Jornada (${screens.length} telas)</h1><table border="1" cellpadding="6"><tr><th>Título</th><th>URL</th><th>Erros</th><th>Avisos</th></tr>${rows}</table></body></html>`;
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'jornada-acessibilidade.html';
  a.click();
});
document.getElementById('btn-clear-runtime-health')?.addEventListener('click', () => {
  runtimeNetworkAlerts.length = 0;
  renderRuntimeHealthBar();
});
for (const [id, fn] of [
  [
    'preset-keyboard',
    () => {
      document.getElementById('flt-category').value = 'keyboard';
    },
  ],
  [
    'preset-low-vision',
    () => {
      document.getElementById('flt-category').value = 'contrast';
    },
  ],
  [
    'preset-screen-reader',
    () => {
      document.getElementById('flt-category').value = 'screen-reader';
    },
  ],
  [
    'preset-content',
    () => {
      document.getElementById('opt-editor-mode').checked = true;
    },
  ],
]) {
  document.getElementById(id)?.addEventListener('click', () => {
    const dd = document.getElementById('presets-dropdown');
    if (dd) dd.open = false;
    fn();
    renderReport();
  });
}
if (typeof chrome !== 'undefined' && chrome.devtools?.network?.onRequestFinished) {
  chrome.devtools.network.onRequestFinished.addListener((req) => {
    const status = req?.response?.status;
    if (typeof status === 'number' && status >= 400 && runtimeNetworkAlerts.length < 40) {
      runtimeNetworkAlerts.push({ status, url: req?.request?.url || '' });
      renderRuntimeHealthBar();
    }
    if (req?._resourceType === 'document' && Array.isArray(req?.response?.headers)) {
      const captured = {};
      for (const h of req.response.headers) {
        if (!h || !h.name) continue;
        const key = String(h.name).toLowerCase();
        if (captured[key] === undefined) {
          captured[key] = h.value || '';
        } else if (Array.isArray(captured[key])) {
          captured[key].push(h.value || '');
        } else {
          captured[key] = [captured[key], h.value || ''];
        }
      }
      latestDocumentResponseHeaders = captured;
    }
  });
}
document.getElementById('btn-command-palette')?.addEventListener('click', () => {
  openDevtoolsCommandPalette();
});
document.getElementById('btn-test-form-validation')?.addEventListener('click', async () => {
  const summaryBar = document.getElementById('summary-bar');
  if (summaryBar) {
    summaryBar.className = 'summary';
    summaryBar.textContent = 'Testando validação de formulários...';
  }
  try {
    await ensureCoreLibInjected();
    const raw = await evalInPage(
      '(function(){ var res = window.WcagAuditorCore.runFormValidationAccessibilityTest(document, window); return JSON.stringify({ tested: res.testedFormsCount, passed: res.passedFormsCount, failed: res.failedFormsCount }); })()',
    );
    const parsed = JSON.parse(raw || '{}');
    if (summaryBar) {
      summaryBar.className = `summary ${parsed.failed > 0 ? 'fail' : 'pass'}`;
      summaryBar.textContent = `Validação de formulário: ${parsed.tested || 0} testado(s) · ${parsed.passed || 0} OK · ${parsed.failed || 0} com falha.`;
    }
  } catch (err) {
    if (summaryBar) {
      summaryBar.className = 'summary fail';
      summaryBar.textContent = `Erro ao testar formulário: ${err instanceof Error ? err.message : String(err)}`;
    }
  }
});
document.getElementById('btn-print-audit')?.addEventListener('click', async () => {
  const summaryBar = document.getElementById('summary-bar');
  try {
    await ensureCoreLibInjected();
    const raw = await evalInPage(
      '(function(){ return JSON.stringify(window.WcagAuditorCore.auditPrintMediaStyles(document, window)); })()',
    );
    const res = JSON.parse(raw || '{}');
    if (summaryBar) {
      summaryBar.className = `summary ${(res.findings || []).some((f) => f.severity === 'error') ? 'fail' : 'pass'}`;
      summaryBar.textContent = `🖨️ ${res.summary || 'Verificação de impressão concluída.'}`;
    }
  } catch (err) {
    if (summaryBar) {
      summaryBar.className = 'summary fail';
      summaryBar.textContent = `Erro ao verificar impressão: ${err instanceof Error ? err.message : String(err)}`;
    }
  }
});
document.getElementById('btn-skip-link-check')?.addEventListener('click', async () => {
  const summaryBar = document.getElementById('summary-bar');
  try {
    await ensureCoreLibInjected();
    const raw = await evalInPage(
      '(function(){ return JSON.stringify(window.WcagAuditorCore.verifySkipLinksLive(document, window)); })()',
    );
    const res = JSON.parse(raw || '{}');
    if (summaryBar) {
      summaryBar.className = `summary ${res.passed ? 'pass' : 'fail'}`;
      summaryBar.textContent = `⏭ ${res.summary || 'Teste de Skip-Link concluído.'}`;
    }
  } catch (err) {
    if (summaryBar) {
      summaryBar.className = 'summary fail';
      summaryBar.textContent = `Erro ao testar skip-link: ${err instanceof Error ? err.message : String(err)}`;
    }
  }
});
document.getElementById('btn-palette-matrix')?.addEventListener('click', async () => {
  const summaryBar = document.getElementById('summary-bar');
  try {
    await ensureCoreLibInjected();
    const raw = await evalInPage(
      '(function(){ return JSON.stringify(window.WcagAuditorCore.buildPagePaletteMatrix(document, window)); })()',
    );
    const res = JSON.parse(raw || '{}');
    if (summaryBar) {
      summaryBar.className = `summary ${res.failedCount > 0 ? 'fail' : 'pass'}`;
      summaryBar.textContent = `🎨 Paleta: ${res.totalPairs || 0} pares · ${res.passedAAACount || 0} AAA · ${res.passedAACount || 0} AA+ · ${res.failedCount || 0} reprovados`;
    }
  } catch (err) {
    if (summaryBar) {
      summaryBar.className = 'summary fail';
      summaryBar.textContent = `Erro ao gerar matriz de paleta: ${err instanceof Error ? err.message : String(err)}`;
    }
  }
});
document.getElementById('btn-tolerant-formats')?.addEventListener('click', async () => {
  const summaryBar = document.getElementById('summary-bar');
  try {
    await ensureCoreLibInjected();
    const raw = await evalInPage(
      '(function(){ return JSON.stringify(window.WcagAuditorCore.runTolerantFormatTest(document, window)); })()',
    );
    const res = JSON.parse(raw || '{}');
    if (summaryBar) {
      summaryBar.className = `summary ${res.passed ? 'pass' : 'fail'}`;
      summaryBar.textContent = `🧪 ${res.summary || 'Teste de formatos tolerantes concluído.'}`;
    }
  } catch (err) {
    if (summaryBar) {
      summaryBar.className = 'summary fail';
      summaryBar.textContent = `Erro ao testar formatos tolerantes: ${err instanceof Error ? err.message : String(err)}`;
    }
  }
});
document.getElementById('btn-group-component')?.addEventListener('click', () => {
  groupByComponent = !groupByComponent;
  const btn = document.getElementById('btn-group-component');
  if (btn) {
    btn.setAttribute('aria-pressed', String(groupByComponent));
    btn.classList.toggle('btn-active', groupByComponent);
  }
  renderIssues();
});
document.getElementById('btn-only-autofix')?.addEventListener('click', () => {
  onlyAutoFixable = !onlyAutoFixable;
  const btn = document.getElementById('btn-only-autofix');
  if (btn) {
    btn.setAttribute('aria-pressed', String(onlyAutoFixable));
    btn.classList.toggle('btn-active', onlyAutoFixable);
  }
  renderIssues();
});
document.getElementById('btn-hide-reviewed')?.addEventListener('click', () => {
  hideReviewed = !hideReviewed;
  syncReviewedButton();
  renderIssues();
});
document.getElementById('btn-executive-checkup')?.addEventListener('click', async () => {
  const summaryBar = document.getElementById('summary-bar');
  try {
    await ensureCoreLibInjected();
    const raw = await evalInPage(
      '(function(){ var skip = window.WcagAuditorCore.verifySkipLinksLive ? window.WcagAuditorCore.verifySkipLinksLive(document, window) : { items: [] }; var skipBroken = Array.isArray(skip.items) ? skip.items.filter(function(i){ return !i.passed; }).length : 0; var fc = window.WcagAuditorCore.scanFocusAndStateContrast ? window.WcagAuditorCore.scanFocusAndStateContrast(document, window) : { failedCount: 0, checkedCount: 0 }; var modal = window.WcagAuditorCore.auditActiveModalOrMenu ? window.WcagAuditorCore.auditActiveModalOrMenu(document, window) : { found: false }; var forms = window.WcagAuditorCore.buildFormAccessibilityGallery ? window.WcagAuditorCore.buildFormAccessibilityGallery(document, window) : []; return JSON.stringify({ skipBroken: skipBroken, fcFailed: fc.failedCount || 0, modalFound: Boolean(modal.found), modalOk: Boolean(modal.passedAll), forms: forms.length }); })()',
    );
    const res = JSON.parse(raw || '{}');
    const sc = latestReport?.summary?.accessibilityScore;
    const ux = latestReport?.summary?.usabilityScore;
    const sec = latestReport?.summary?.securityScore;
    if (summaryBar) {
      summaryBar.className = `summary ${res.skipBroken > 0 || res.fcFailed > 0 ? 'fail' : 'pass'}`;
      summaryBar.textContent = `🚀 Checkup 1-Clique — WCAG: ${sc ? `${sc.score} (${sc.grade})` : 'N/A'} · UX: ${ux ? `${ux.score} (${ux.grade})` : 'N/A'} · SEG: ${sec ? `${sec.score} (${sec.grade})` : 'N/A'} · Skip quebrados: ${res.skipBroken} · Foco falhas: ${res.fcFailed} · Forms: ${res.forms}${res.modalFound ? ` · Modal: ${res.modalOk ? 'OK' : 'Falhas'}` : ''}`;
    }
  } catch (err) {
    if (summaryBar) {
      summaryBar.className = 'summary fail';
      summaryBar.textContent = `Erro no Checkup 1-Clique: ${err instanceof Error ? err.message : String(err)}`;
    }
  }
});
document.getElementById('btn-table-xray')?.addEventListener('click', async () => {
  const summaryBar = document.getElementById('summary-bar');
  try {
    await ensureCoreLibInjected();
    const raw = await evalInPage(
      '(function(){ var list = window.WcagAuditorCore.analyzeTableHeadersMap ? window.WcagAuditorCore.analyzeTableHeadersMap(document) : []; var orphans = list.reduce(function(acc, t){ return acc + (t.orphanCellCount || 0); }, 0); return JSON.stringify({ tables: list.length, orphans: orphans }); })()',
    );
    const res = JSON.parse(raw || '{}');
    if (summaryBar) {
      summaryBar.className = `summary ${res.orphans > 0 ? 'fail' : 'pass'}`;
      summaryBar.textContent = `📊 Raio-X de Tabelas: ${res.tables || 0} tabela(s) · ${res.orphans || 0} célula(s) órfã(s).`;
    }
  } catch (err) {
    if (summaryBar) {
      summaryBar.className = 'summary fail';
      summaryBar.textContent = `Erro no Raio-X de Tabelas: ${err instanceof Error ? err.message : String(err)}`;
    }
  }
});
document.getElementById('btn-focus-contrast')?.addEventListener('click', async () => {
  const summaryBar = document.getElementById('summary-bar');
  try {
    await ensureCoreLibInjected();
    const raw = await evalInPage(
      '(function(){ return JSON.stringify(window.WcagAuditorCore.scanFocusAndStateContrast ? window.WcagAuditorCore.scanFocusAndStateContrast(document, window) : { checkedCount: 0, failedCount: 0 }); })()',
    );
    const res = JSON.parse(raw || '{}');
    if (summaryBar) {
      summaryBar.className = `summary ${res.failedCount > 0 ? 'fail' : 'pass'}`;
      summaryBar.textContent = `🎯 Contraste de Foco: ${res.checkedCount || 0} verificado(s) · ${res.failedCount || 0} abaixo do mínimo.`;
    }
  } catch (err) {
    if (summaryBar) {
      summaryBar.className = 'summary fail';
      summaryBar.textContent = `Erro no Contraste de Foco: ${err instanceof Error ? err.message : String(err)}`;
    }
  }
});
document.getElementById('btn-active-modal')?.addEventListener('click', async () => {
  const summaryBar = document.getElementById('summary-bar');
  try {
    await ensureCoreLibInjected();
    const raw = await evalInPage(
      '(function(){ return JSON.stringify(window.WcagAuditorCore.auditActiveModalOrMenu(document, window)); })()',
    );
    const res = JSON.parse(raw || '{}');
    if (summaryBar) {
      summaryBar.className = `summary ${res.found && res.passedAll ? 'pass' : 'fail'}`;
      summaryBar.textContent = `🪟 ${res.summary || 'Auditoria de modal/menu concluída.'}`;
    }
  } catch (err) {
    if (summaryBar) {
      summaryBar.className = 'summary fail';
      summaryBar.textContent = `Erro ao auditar modal/menu aberto: ${err instanceof Error ? err.message : String(err)}`;
    }
  }
});
document.getElementById('btn-form-gallery')?.addEventListener('click', async () => {
  const summaryBar = document.getElementById('summary-bar');
  try {
    await ensureCoreLibInjected();
    const raw = await evalInPage(
      '(function(){ var list = window.WcagAuditorCore.buildFormAccessibilityGallery(document, window); var errs = list.filter(function(i){ return i.status === "error"; }).length; var warns = list.filter(function(i){ return i.status === "warning"; }).length; return JSON.stringify({ total: list.length, errs: errs, warns: warns }); })()',
    );
    const res = JSON.parse(raw || '{}');
    if (summaryBar) {
      summaryBar.className = `summary ${res.errs > 0 ? 'fail' : 'pass'}`;
      summaryBar.textContent = `📝 Galeria de Formulários: ${res.total || 0} campo(s) · ${res.errs || 0} erro(s) · ${res.warns || 0} aviso(s).`;
    }
  } catch (err) {
    if (summaryBar) {
      summaryBar.className = 'summary fail';
      summaryBar.textContent = `Erro ao inspecionar formulários: ${err instanceof Error ? err.message : String(err)}`;
    }
  }
});
document.getElementById('btn-copy-short-summary')?.addEventListener('click', () => {
  if (!latestReport) return;
  const score = latestReport.summary.accessibilityScore;
  const ux = latestReport.summary.usabilityScore;
  const lines = [
    `Auditoria de Acessibilidade — ${latestReport.pageTitle || ''}`,
    `URL: ${latestReport.url || ''}`,
    `WCAG: ${score ? `${score.score}/100 (${score.grade})` : 'N/A'} | UX: ${ux ? `${ux.score}/100 (${ux.grade})` : 'N/A'} | Erros: ${latestReport.summary.errorCount} | Avisos: ${latestReport.summary.warningCount}`,
    ...latestReport.issues
      .slice(0, 3)
      .map((i) => `- [${i.wcagCriterion}] ${i.title} (${i.selector})`),
  ].join('\n');
  copyTextToClipboard(lines, document.getElementById('btn-copy-short-summary'), '📤 Resumo curto');
});
const initDark =
  (typeof chrome !== 'undefined' && chrome.devtools?.panels?.themeName === 'dark') ||
  window.matchMedia?.('(prefers-color-scheme: dark)')?.matches;
if (initDark) {
  document.body.classList.add('theme-dark');
}
document.getElementById('btn-theme-toggle')?.addEventListener('click', () => {
  const isDark = document.body.classList.toggle('theme-dark');
  const btn = document.getElementById('btn-theme-toggle');
  if (btn) {
    btn.setAttribute('aria-pressed', String(isDark));
    btn.textContent = isDark ? '☀️ Claro' : '🌙 Escuro';
  }
});
document.addEventListener('keydown', (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    openDevtoolsCommandPalette();
    return;
  }
  const tag = document.activeElement?.tagName?.toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select') {
    return;
  }
  const lower = event.key.toLowerCase();
  if ((lower === 'j' || lower === 'k') && !event.ctrlKey && !event.metaKey && !event.altKey) {
    const cardBtns = Array.from(document.querySelectorAll('.card-title-btn'));
    if (cardBtns.length > 0) {
      event.preventDefault();
      const delta = lower === 'j' ? 1 : -1;
      const curIdx = cardBtns.findIndex((b) => b.getAttribute('aria-expanded') === 'true');
      const nextIdx =
        curIdx === -1
          ? delta > 0
            ? 0
            : cardBtns.length - 1
          : (curIdx + delta + cardBtns.length) % cardBtns.length;
      cardBtns[nextIdx].click();
      setTimeout(() => {
        const refreshed = Array.from(document.querySelectorAll('.card-title-btn'));
        refreshed[nextIdx]?.focus();
      }, 0);
    }
  }
});

let sessionBaselineReport = null;
document.getElementById('btn-quick-baseline')?.addEventListener('click', () => {
  const btn = document.getElementById('btn-quick-baseline');
  if (!latestReport) return;
  if (sessionBaselineReport) {
    sessionBaselineReport = null;
    if (btn) btn.textContent = '📸 Baseline';
    setStatus('Baseline da sessão removido.');
    return;
  }
  sessionBaselineReport = latestReport;
  if (btn) btn.textContent = '📸 Base ativa';
  setStatus(
    `Baseline salvo (${latestReport.summary.errorCount} erro(s), ${latestReport.summary.warningCount} aviso(s)). Reaudite após corrigir.`,
  );
});

document.getElementById('btn-third-party-privacy')?.addEventListener('click', () => {
  if (typeof chrome === 'undefined' || !chrome.devtools?.inspectedWindow) return;
  const expr = `(function(){
    var origin = location.origin;
    var hosts = {};
    var add = function(url, kind, noSri){
      try {
        var u = new URL(url, location.href);
        if (u.origin === origin || (u.protocol !== 'http:' && u.protocol !== 'https:')) return;
        var h = u.hostname;
        if (!hosts[h]) hosts[h] = { s:0, c:0, i:0, ns:0 };
        hosts[h][kind] += 1;
        if (noSri) hosts[h].ns += 1;
      } catch(e){}
    };
    document.querySelectorAll('script[src]').forEach(function(el){ add(el.getAttribute('src'), 's', !el.getAttribute('integrity')); });
    document.querySelectorAll('link[rel="stylesheet"][href]').forEach(function(el){ add(el.getAttribute('href'), 'c', !el.getAttribute('integrity')); });
    document.querySelectorAll('iframe[src]').forEach(function(el){ add(el.getAttribute('src'), 'i', false); });
    var cookieNames = (document.cookie || '').split(';').map(function(p){ return p.split('=')[0].trim(); }).filter(Boolean);
    var keys = Object.keys(hosts);
    return { domains: keys.length, list: keys.slice(0, 8), cookies: cookieNames.length, missingSri: keys.reduce(function(a,k){ return a + hosts[k].ns; }, 0) };
  })()`;
  chrome.devtools.inspectedWindow.eval(expr, (res, err) => {
    if (err || !res) {
      setStatus('Não foi possível coletar o mapa de terceiros nesta aba.');
      return;
    }
    setStatus(
      `🌐 Terceiros: ${res.domains} domínio(s) (${(res.list || []).join(', ') || 'nenhum'}) · ${res.missingSri} sem SRI · ${res.cookies} cookie(s) JS (nomes).`,
    );
  });
});

document.getElementById('btn-headers-recipe')?.addEventListener('click', () => {
  const recipe = [
    '# Nginx — Cabeçalhos de Segurança recomendados (v16.0)',
    "add_header Content-Security-Policy \"default-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests\" always;",
    'add_header Strict-Transport-Security "max-age=31536000; includeSubDomains; preload" always;',
    'add_header X-Frame-Options "DENY" always;',
    'add_header X-Content-Type-Options "nosniff" always;',
    'add_header Referrer-Policy "strict-origin-when-cross-origin" always;',
    'add_header Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=()" always;',
    'add_header Cross-Origin-Opener-Policy "same-origin" always;',
    'add_header Cross-Origin-Resource-Policy "same-origin" always;',
    'add_header X-Permitted-Cross-Domain-Policies "none" always;',
    'add_header X-XSS-Protection "0" always;',
    'server_tokens off;',
  ].join('\n');
  copyTextToClipboard(recipe, document.getElementById('btn-headers-recipe'), '🔧 Receita Headers');
  setStatus('Receita Nginx de cabeçalhos de segurança copiada para a área de transferência.');
});

document.getElementById('btn-export-signoff')?.addEventListener('click', () => {
  if (!latestReport) {
    setStatus('Execute a auditoria primeiro para gerar o Termo de Homologação.');
    return;
  }
  const s = latestReport.summary;
  const wcag = s.accessibilityScore
    ? `${s.accessibilityScore.score}/100 (${s.accessibilityScore.grade})`
    : 'N/A';
  const ux = s.usabilityScore ? `${s.usabilityScore.score}/100 (${s.usabilityScore.grade})` : 'N/A';
  const sec = s.securityScore ? `${s.securityScore.score}/100 (${s.securityScore.grade})` : 'N/A';
  const md = [
    '# Termo de Homologação — Acessibilidade, Usabilidade e Segurança',
    `- Página: ${latestReport.pageTitle || '(sem título)'}`,
    `- URL: ${latestReport.url || ''}`,
    `- Notas: WCAG ${wcag} | UX ${ux} | SEC ${sec}`,
    `- Erros: ${s.errorCount} | Avisos: ${s.warningCount}`,
  ].join('\n');
  copyTextToClipboard(md, document.getElementById('btn-export-signoff'), '📋 Termo Homologação');
  setStatus('Termo de Homologação (Markdown) copiado para a área de transferência.');
});
