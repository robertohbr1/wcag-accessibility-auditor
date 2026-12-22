(function () {
  const SUP_PREFIX = 'wcag-a11y-local-suppressions::';
  const BASELINE_PREFIX = 'wcag-a11y-session-baseline::';

  function routeKey(prefix, rawUrl) {
    const trimmed = (rawUrl || '').trim();
    if (!trimmed) return `${prefix}default`;
    try {
      const u = new URL(trimmed);
      const origin = u.origin && u.origin !== 'null' ? u.origin : u.protocol;
      return `${prefix}${origin}${u.pathname}`;
    } catch {
      return `${prefix}${trimmed.split('#')[0].split('?')[0] || 'default'}`;
    }
  }

  function loadSuppressions(url) {
    try {
      const raw = localStorage.getItem(routeKey(SUP_PREFIX, url));
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveSuppressions(url, list) {
    try {
      localStorage.setItem(routeKey(SUP_PREFIX, url), JSON.stringify(list));
    } catch {}
  }

  function findActiveSuppression(issue, list) {
    const now = Date.now();
    return list.find((sup) => {
      if (sup.ruleId !== issue.ruleId) return false;
      if (sup.expiresAt) {
        const exp = Date.parse(sup.expiresAt);
        if (!Number.isNaN(exp) && exp < now) return false;
      }
      return !sup.selector || sup.selector === issue.selector;
    });
  }

  function formatA11yRcSnippet(list) {
    const suppressions = list.map((s) => ({
      ruleId: s.ruleId,
      ...(s.selector ? { selector: s.selector } : {}),
      reason: s.reason,
      ...(s.owner ? { owner: s.owner } : {}),
      ...(s.expiresAt ? { expiresAt: s.expiresAt } : {}),
    }));
    return JSON.stringify({ suppressions }, null, 2);
  }

  function indexSignatures(issues) {
    const counts = new Map();
    return issues.map((issue) => {
      const base = `${issue.ruleId}::${issue.selector}`;
      const c = counts.get(base) || 0;
      counts.set(base, c + 1);
      return { id: issue.id, key: `${base}::${c}` };
    });
  }

  function evaluateSessionBaseline(report) {
    const key = routeKey(BASELINE_PREFIX, report.url);
    let baseline = null;
    try {
      const raw = localStorage.getItem(key);
      if (raw) baseline = JSON.parse(raw);
    } catch {}

    if (!baseline || !Array.isArray(baseline.signatures)) {
      pinSessionBaseline(report);
      return { hasBaseline: false, newIds: new Set() };
    }

    const baseSet = new Set(baseline.signatures);
    const newIds = new Set();
    for (const entry of indexSignatures(report.issues)) {
      if (!baseSet.has(entry.key)) {
        newIds.add(entry.id);
      }
    }
    return { hasBaseline: true, newIds };
  }

  function pinSessionBaseline(report) {
    const key = routeKey(BASELINE_PREFIX, report.url);
    const snapshot = {
      url: report.url,
      savedAtIso: report.auditedAtIso || new Date().toISOString(),
      signatures: indexSignatures(report.issues).map((e) => e.key),
    };
    try {
      localStorage.setItem(key, JSON.stringify(snapshot));
    } catch {}
    return { hasBaseline: true, newIds: new Set() };
  }

  const PREFS_KEY = 'wcag-a11y-devtools-prefs';
  const SAVED_FILTERS_KEY = 'wcag-a11y-devtools-saved-filters';

  function loadDevtoolsPrefs() {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  function saveDevtoolsPrefs(prefs) {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs || {}));
    } catch {}
  }

  function loadSavedFilterPresets() {
    try {
      const raw = localStorage.getItem(SAVED_FILTERS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveSavedFilterPresets(list) {
    try {
      localStorage.setItem(SAVED_FILTERS_KEY, JSON.stringify(Array.isArray(list) ? list : []));
    } catch {}
  }

  window.DevtoolsStorageHelper = {
    loadSuppressions,
    saveSuppressions,
    findActiveSuppression,
    formatA11yRcSnippet,
    evaluateSessionBaseline,
    pinSessionBaseline,
    loadDevtoolsPrefs,
    saveDevtoolsPrefs,
    loadSavedFilterPresets,
    saveSavedFilterPresets,
  };
})();
