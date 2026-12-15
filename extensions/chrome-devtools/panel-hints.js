(function () {
  const HINT_MODE_STORAGE_KEY = 'wcag-auditor-hint-mode';
  const HINT_AUTO_HIDE_MS = 3000;

  function loadDevtoolsHintMode() {
    try {
      const saved = localStorage.getItem(HINT_MODE_STORAGE_KEY);
      return saved === 'off' || saved === 'auto-3s' || saved === 'sticky' ? saved : 'auto-3s';
    } catch {
      return 'auto-3s';
    }
  }

  function saveDevtoolsHintMode(mode) {
    try {
      localStorage.setItem(HINT_MODE_STORAGE_KEY, mode);
    } catch {}
  }

  function initDevtoolsHintTooltip() {
    const tooltipEl = document.getElementById('devtools-hint-tooltip');
    if (!tooltipEl) return;

    const titleEl = document.createElement('div');
    titleEl.className = 'hint-tooltip-title';
    const bodyEl = document.createElement('div');
    bodyEl.className = 'hint-tooltip-body';
    tooltipEl.append(titleEl, bodyEl);

    let hintMode = loadDevtoolsHintMode();
    const hintsSelect = document.getElementById('opt-hints');
    if (hintsSelect) {
      hintsSelect.value = hintMode;
    }

    let activeTrigger = null;
    let hoveredTrigger = null;
    let focusedTrigger = null;
    let isOverTooltip = false;
    let hideTimer = null;
    let autoHideTimer = null;

    function cancelAutoHide() {
      if (autoHideTimer !== null) {
        clearTimeout(autoHideTimer);
        autoHideTimer = null;
      }
    }

    function scheduleAutoHide() {
      cancelAutoHide();
      if (hintMode !== 'auto-3s') return;
      autoHideTimer = setTimeout(() => {
        autoHideTimer = null;
        if (hintMode === 'auto-3s' && !isOverTooltip) {
          hideTooltip();
        }
      }, HINT_AUTO_HIDE_MS);
    }

    function hideTooltip() {
      if (hideTimer !== null) {
        clearTimeout(hideTimer);
        hideTimer = null;
      }
      cancelAutoHide();
      if (activeTrigger) {
        activeTrigger.removeAttribute('aria-describedby');
        activeTrigger = null;
      }
      hoveredTrigger = null;
      focusedTrigger = null;
      isOverTooltip = false;
      tooltipEl.hidden = true;
    }

    function scheduleHide() {
      if (hideTimer !== null) clearTimeout(hideTimer);
      if (!hoveredTrigger && !focusedTrigger && !isOverTooltip) {
        hideTimer = setTimeout(() => {
          if (!hoveredTrigger && !focusedTrigger && !isOverTooltip) {
            hideTooltip();
          }
        }, 120);
      }
    }

    function showTooltip(trigger) {
      if (hintMode === 'off') return;
      const desc = trigger.getAttribute('data-hint');
      if (!desc) return;
      if (hideTimer !== null) {
        clearTimeout(hideTimer);
        hideTimer = null;
      }
      if (activeTrigger && activeTrigger !== trigger) {
        activeTrigger.removeAttribute('aria-describedby');
      }
      activeTrigger = trigger;
      trigger.setAttribute('aria-describedby', 'devtools-hint-tooltip');

      const title = trigger.getAttribute('data-hint-title') || '';
      titleEl.textContent = title;
      titleEl.hidden = !title;
      bodyEl.textContent = desc;
      tooltipEl.hidden = false;

      const rect = trigger.getBoundingClientRect();
      const tipRect = tooltipEl.getBoundingClientRect();
      const w = tipRect.width || 260;
      const h = tipRect.height || 68;
      const left = Math.min(Math.max(8, rect.left), Math.max(8, window.innerWidth - w - 8));
      const belowTop = rect.bottom + 6;
      const aboveTop = rect.top - h - 6;
      const top =
        belowTop + h <= window.innerHeight - 8 || aboveTop < 8 ? Math.max(8, belowTop) : aboveTop;
      tooltipEl.style.left = `${Math.round(left)}px`;
      tooltipEl.style.top = `${Math.round(top)}px`;

      if (hintMode === 'auto-3s') {
        scheduleAutoHide();
      } else {
        cancelAutoHide();
      }
    }

    if (hintsSelect) {
      hintsSelect.addEventListener('change', () => {
        const next = hintsSelect.value;
        hintMode = next === 'off' || next === 'auto-3s' || next === 'sticky' ? next : 'auto-3s';
        saveDevtoolsHintMode(hintMode);
        if (hintMode === 'off') {
          hideTooltip();
        } else if (hintMode === 'sticky') {
          cancelAutoHide();
        } else if (!tooltipEl.hidden && !isOverTooltip) {
          scheduleAutoHide();
        }
      });
    }

    document.addEventListener('mouseover', (e) => {
      const trigger = e.target instanceof Element ? e.target.closest('[data-hint]') : null;
      if (trigger instanceof HTMLElement) {
        hoveredTrigger = trigger;
        showTooltip(trigger);
      }
    });

    document.addEventListener('mouseout', (e) => {
      const trigger = e.target instanceof Element ? e.target.closest('[data-hint]') : null;
      if (!(trigger instanceof HTMLElement)) return;
      const next = e.relatedTarget instanceof Node ? e.relatedTarget : null;
      if (next && (trigger.contains(next) || tooltipEl.contains(next))) return;
      if (hoveredTrigger === trigger) hoveredTrigger = null;
      scheduleHide();
    });

    document.addEventListener('focusin', (e) => {
      const trigger = e.target instanceof Element ? e.target.closest('[data-hint]') : null;
      if (trigger instanceof HTMLElement) {
        focusedTrigger = trigger;
        showTooltip(trigger);
      }
    });

    document.addEventListener('focusout', (e) => {
      const trigger = e.target instanceof Element ? e.target.closest('[data-hint]') : null;
      if (trigger && focusedTrigger === trigger) focusedTrigger = null;
      const next = e.relatedTarget instanceof Node ? e.relatedTarget : null;
      if (next && tooltipEl.contains(next)) return;
      scheduleHide();
    });

    tooltipEl.addEventListener('mouseenter', () => {
      isOverTooltip = true;
      if (hideTimer !== null) clearTimeout(hideTimer);
      cancelAutoHide();
    });

    tooltipEl.addEventListener('mouseleave', () => {
      isOverTooltip = false;
      scheduleHide();
      if (!tooltipEl.hidden && (hoveredTrigger || focusedTrigger)) {
        scheduleAutoHide();
      }
    });

    document.addEventListener('click', (e) => {
      if (e.target instanceof Node && tooltipEl.contains(e.target)) return;
      const trigger = e.target instanceof Element ? e.target.closest('[data-hint]') : null;
      if (trigger && !tooltipEl.hidden) {
        hideTooltip();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !tooltipEl.hidden) {
        hideTooltip();
      }
    });
  }

  window.DevtoolsHintHelper = { initDevtoolsHintTooltip };
})();
