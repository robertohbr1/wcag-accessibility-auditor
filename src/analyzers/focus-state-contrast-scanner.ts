import {
  buildUniqueSelector,
  isElementVisible,
  isInsideAuditorHost,
} from '../dom/element-inspector';
import { resolveEffectiveBackground } from './background-resolver';
import { computeContrastRatio } from './color-math';
import { tryParseCssColor } from './color-parsers';

export interface FocusStateContrastFinding {
  selector: string;
  state: 'focus-visible' | 'hover' | 'active' | 'selection' | 'aria-current';
  indicatorColor: string;
  backgroundColor: string;
  contrastRatio: number;
  requiredRatio: number;
  passed: boolean;
  detail: string;
}

export interface FocusStateContrastScanReport {
  checkedCount: number;
  failedCount: number;
  findings: FocusStateContrastFinding[];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number): string =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0');
  return `#${clamp(r)}${clamp(g)}${clamp(b)}`;
}

/**
 * Varredura em lote de contraste do indicador de foco (`:focus` / `:focus-visible`, WCAG 2.4.11 / 2.4.13)
 * e estados ativos (`[aria-current="page"]`, `:hover` declarados em `<style>`) contra o fundo real adjacente.
 */
export function scanFocusAndStateContrast(
  doc: Document,
  win: Window,
  elements?: Element[],
): FocusStateContrastScanReport {
  const findings: FocusStateContrastFinding[] = [];
  const targets =
    elements ??
    Array.from(
      doc.querySelectorAll(
        'a[href], button, input:not([type="hidden"]), select, textarea, [aria-current="page"]',
      ),
    );

  const cssRules: Array<{ selector: string; body: string }> = [];
  for (const styleEl of Array.from(doc.querySelectorAll('style'))) {
    if (isInsideAuditorHost(styleEl)) continue;
    const text = styleEl.textContent || '';
    for (const match of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      cssRules.push({ selector: (match[1] || '').trim(), body: match[2] || '' });
    }
  }

  let checkedCount = 0;
  let failedCount = 0;

  for (const el of targets) {
    if (isInsideAuditorHost(el) || !isElementVisible(el, win)) continue;
    const st = win.getComputedStyle(el);
    const parentBg = el.parentElement
      ? resolveEffectiveBackground(el.parentElement, win).color
      : { r: 255, g: 255, b: 255, a: 1 };
    const fgColor = tryParseCssColor(st.color);
    const bgHex = rgbToHex(parentBg.r, parentBg.g, parentBg.b);

    const outlineColor = tryParseCssColor(st.outlineColor);
    const outlineWidth = parseFloat(st.outlineWidth || '0') || 0;
    if (outlineWidth > 0 && st.outlineStyle !== 'none' && outlineColor) {
      checkedCount += 1;
      const ratio = computeContrastRatio(outlineColor, parentBg);
      const passed = ratio >= 3.0;
      if (!passed) {
        failedCount += 1;
        findings.push({
          selector: buildUniqueSelector(el),
          state: 'focus-visible',
          indicatorColor: rgbToHex(outlineColor.r, outlineColor.g, outlineColor.b),
          backgroundColor: bgHex,
          contrastRatio: Math.round(ratio * 100) / 100,
          requiredRatio: 3.0,
          passed: false,
          detail: `Anel de foco (${ratio.toFixed(2)}:1) abaixo de 3.0:1 contra o fundo ${bgHex}.`,
        });
      }
    }

    if (el.getAttribute('aria-current') === 'page' && fgColor) {
      const ownBg = resolveEffectiveBackground(el, win).color;
      checkedCount += 1;
      const ratio = computeContrastRatio(fgColor, ownBg);
      const passed = ratio >= 4.5;
      if (!passed) {
        failedCount += 1;
        findings.push({
          selector: buildUniqueSelector(el),
          state: 'aria-current',
          indicatorColor: rgbToHex(fgColor.r, fgColor.g, fgColor.b),
          backgroundColor: rgbToHex(ownBg.r, ownBg.g, ownBg.b),
          contrastRatio: Math.round(ratio * 100) / 100,
          requiredRatio: 4.5,
          passed: false,
          detail: `Item ativo aria-current="page" com contraste ${ratio.toFixed(2)}:1 (< 4.5:1).`,
        });
      }
    }
  }

  for (const rule of cssRules) {
    if (/:focus(?:-visible)?\b/i.test(rule.selector)) {
      const outlineMatch = rule.body.match(/outline-color\s*:\s*([^;]+)/i);
      if (outlineMatch) {
        const c = tryParseCssColor(outlineMatch[1].trim());
        if (c) {
          const bg = doc.body
            ? resolveEffectiveBackground(doc.body, win).color
            : { r: 255, g: 255, b: 255, a: 1 };
          checkedCount += 1;
          const ratio = computeContrastRatio(c, bg);
          if (ratio < 3.0) {
            failedCount += 1;
            findings.push({
              selector: rule.selector.slice(0, 80),
              state: 'focus-visible',
              indicatorColor: rgbToHex(c.r, c.g, c.b),
              backgroundColor: rgbToHex(bg.r, bg.g, bg.b),
              contrastRatio: Math.round(ratio * 100) / 100,
              requiredRatio: 3.0,
              passed: false,
              detail: `Regra CSS ${rule.selector} usa outline com contraste ${ratio.toFixed(2)}:1 (< 3.0:1).`,
            });
          }
        }
      }
    }

    const stateKind: 'hover' | 'active' | 'selection' | null = /::selection\b/i.test(rule.selector)
      ? 'selection'
      : /:hover\b/i.test(rule.selector)
        ? 'hover'
        : /:active\b/i.test(rule.selector)
          ? 'active'
          : null;
    if (!stateKind) continue;

    const colorMatch = rule.body.match(/(?:^|;|\s)color\s*:\s*([^;!]+)/i);
    if (!colorMatch) continue;
    const fg = tryParseCssColor(colorMatch[1].trim());
    if (!fg) continue;
    const bgMatch = rule.body.match(/background(?:-color)?\s*:\s*([^;!]+)/i);
    const parsedBg = bgMatch ? tryParseCssColor(bgMatch[1].trim()) : null;
    const bg =
      parsedBg && parsedBg.a >= 0.8
        ? parsedBg
        : doc.body
          ? resolveEffectiveBackground(doc.body, win).color
          : { r: 255, g: 255, b: 255, a: 1 };
    checkedCount += 1;
    const ratio = computeContrastRatio(fg, bg);
    if (ratio < 4.5) {
      failedCount += 1;
      findings.push({
        selector: rule.selector.slice(0, 80),
        state: stateKind,
        indicatorColor: rgbToHex(fg.r, fg.g, fg.b),
        backgroundColor: rgbToHex(bg.r, bg.g, bg.b),
        contrastRatio: Math.round(ratio * 100) / 100,
        requiredRatio: 4.5,
        passed: false,
        detail: `Estado ${stateKind === 'selection' ? '::selection' : `:${stateKind}`} em "${rule.selector.slice(0, 60)}" tem contraste ${ratio.toFixed(2)}:1 (< 4.5:1).`,
      });
    }
  }

  return { checkedCount, failedCount, findings };
}
