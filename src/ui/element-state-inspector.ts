import { evaluateApcaContrast } from '../analyzers/apca-contrast';
import { resolveEffectiveBackground } from '../analyzers/background-resolver';
import {
  computeContrastRatio,
  parseCssColor,
  parseFontWeightNumber,
  rgbaToHex,
  tryParseCssColor,
} from '../analyzers/color-math';
import { AuditReport } from '../types/audit';

export interface InteractiveStateSnapshot {
  state: 'rest' | 'hover' | 'focus-visible';
  label: string;
  fgHex: string;
  bgHex: string;
  contrastRatio: number;
  apcaLc: number;
  hasFocusIndicator: boolean;
  matchedCssRule: boolean;
}

export interface ElementInteractiveStateComparison {
  rest: InteractiveStateSnapshot;
  hover: InteractiveStateSnapshot;
  focus: InteractiveStateSnapshot;
}

export interface ScreenReaderPreviewEntry {
  role: string;
  text: string;
  selector: string;
  isCurrent: boolean;
}

interface PseudoStylePatch {
  color?: string;
  backgroundColor?: string;
  outlineStyle?: string;
  outlineWidth?: string;
  boxShadow?: string;
}

function stripPseudoSelectors(selector: string, pseudo: 'hover' | 'focus'): string | null {
  const re = pseudo === 'hover' ? /:hover\b/gi : /:(?:focus-visible|focus-within|focus)\b/gi;
  if (!re.test(selector)) {
    return null;
  }
  const stripped = selector.replace(re, '').replace(/\s+/g, ' ').trim();
  return stripped || null;
}

function collectMatchingPseudoPatch(
  element: Element,
  doc: Document,
  pseudo: 'hover' | 'focus',
): { patch: PseudoStylePatch; matched: boolean } {
  const patch: PseudoStylePatch = {};
  let matched = false;
  const sheets = Array.from(doc.styleSheets || []);

  for (const sheet of sheets) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }
    for (const rule of Array.from(rules || [])) {
      if (!('selectorText' in rule) || !('style' in rule)) {
        continue;
      }
      const styleRule = rule as CSSStyleRule;
      const parts = styleRule.selectorText.split(',');
      for (const part of parts) {
        const baseSelector = stripPseudoSelectors(part, pseudo);
        if (!baseSelector) {
          continue;
        }
        let isMatch = false;
        try {
          isMatch = element.matches(baseSelector);
        } catch {
          isMatch = false;
        }
        if (!isMatch) {
          continue;
        }
        matched = true;
        const readProp = (kebab: string, camel: keyof CSSStyleDeclaration): string =>
          (typeof styleRule.style.getPropertyValue === 'function'
            ? styleRule.style.getPropertyValue(kebab)
            : '') || String(styleRule.style[camel] || '');
        const col = readProp('color', 'color').trim();
        const bgCol = (
          readProp('background-color', 'backgroundColor') || readProp('background', 'background')
        ).trim();
        const oShorthand = readProp('outline', 'outline').trim();
        let oStyle = readProp('outline-style', 'outlineStyle').trim();
        let oWidth = readProp('outline-width', 'outlineWidth').trim();
        const bShadow = readProp('box-shadow', 'boxShadow').trim();
        if (oShorthand && (!oStyle || !oWidth)) {
          if (/^(?:none|0(?:px)?)$/i.test(oShorthand)) {
            if (!oStyle) oStyle = 'none';
            if (!oWidth) oWidth = '0px';
          } else {
            const wMatch = oShorthand.match(/\b(\d+(?:\.\d+)?(?:px|em|rem))\b/i);
            const sMatch = oShorthand.match(
              /\b(solid|dashed|dotted|double|groove|ridge|inset|outset|auto|none)\b/i,
            );
            if (!oWidth && wMatch) oWidth = wMatch[1];
            if (!oStyle && sMatch) oStyle = sMatch[1];
          }
        }
        if (col) patch.color = col;
        if (bgCol) patch.backgroundColor = bgCol;
        if (oStyle) patch.outlineStyle = oStyle;
        if (oWidth) patch.outlineWidth = oWidth;
        if (bShadow) patch.boxShadow = bShadow;
      }
    }
  }
  return { patch, matched };
}

function buildStateSnapshot(
  state: InteractiveStateSnapshot['state'],
  label: string,
  baseFgHex: string,
  baseBgHex: string,
  baseHasFocusRing: boolean,
  fontSizePx: number,
  fontWeight: number,
  patch?: PseudoStylePatch,
  matchedCssRule = false,
): InteractiveStateSnapshot {
  const fgParsed = (patch?.color && tryParseCssColor(patch.color)) || parseCssColor(baseFgHex);
  const bgParsed =
    (patch?.backgroundColor && tryParseCssColor(patch.backgroundColor)) || parseCssColor(baseBgHex);
  const fgHex = rgbaToHex(fgParsed);
  const bgHex = rgbaToHex(bgParsed);
  const contrastRatio = Math.round(computeContrastRatio(fgParsed, bgParsed) * 100) / 100;
  const apca = evaluateApcaContrast(fgParsed, bgParsed, fontSizePx, fontWeight);

  let hasFocusIndicator = baseHasFocusRing;
  if (patch) {
    const outlineDisabled = patch.outlineStyle === 'none' || patch.outlineWidth === '0px';
    const hasBoxShadow = Boolean(patch.boxShadow && patch.boxShadow !== 'none');
    const hasPositiveOutline = Boolean(
      patch.outlineStyle &&
      patch.outlineStyle !== 'none' &&
      patch.outlineWidth &&
      patch.outlineWidth !== '0px',
    );
    if (hasPositiveOutline || hasBoxShadow) {
      hasFocusIndicator = true;
    } else if (outlineDisabled && !hasBoxShadow) {
      hasFocusIndicator = false;
    }
  }

  return {
    state,
    label,
    fgHex,
    bgHex,
    contrastRatio,
    apcaLc: apca.apcaLc,
    hasFocusIndicator,
    matchedCssRule,
  };
}

/**
 * Inspeciona um elemento comparando contraste WCAG/APCA e presença de indicador de foco
 * nos estados `Repouso`, `:hover` e `:focus-visible` (via folhas CSS acessíveis).
 */
export function inspectElementInteractiveStates(
  element: Element,
  doc: Document,
  win: Window,
): ElementInteractiveStateComparison {
  const style = win.getComputedStyle(element);
  const fgHex = rgbaToHex(parseCssColor(style.color || '#0f172a'));
  const bgHex = rgbaToHex(resolveEffectiveBackground(element, win).color);
  const fontSizePx = Number.parseFloat(style.fontSize) || 16;
  const fontWeight = parseFontWeightNumber(style.fontWeight || '400');
  const outlineStyle = style.outlineStyle || 'none';
  const outlineWidth = style.outlineWidth || '0px';
  const boxShadow = style.boxShadow || 'none';
  const baseHasFocusRing =
    (outlineStyle !== 'none' && outlineWidth !== '0px') ||
    (boxShadow !== 'none' && Boolean(boxShadow));

  const hoverMatch = collectMatchingPseudoPatch(element, doc, 'hover');
  const focusMatch = collectMatchingPseudoPatch(element, doc, 'focus');

  return {
    rest: buildStateSnapshot(
      'rest',
      'Repouso',
      fgHex,
      bgHex,
      baseHasFocusRing,
      fontSizePx,
      fontWeight,
    ),
    hover: buildStateSnapshot(
      'hover',
      ':hover',
      fgHex,
      bgHex,
      baseHasFocusRing,
      fontSizePx,
      fontWeight,
      hoverMatch.patch,
      hoverMatch.matched,
    ),
    focus: buildStateSnapshot(
      'focus-visible',
      ':focus-visible',
      fgHex,
      bgHex,
      baseHasFocusRing,
      fontSizePx,
      fontWeight,
      focusMatch.patch,
      focusMatch.matched,
    ),
  };
}

/**
 * Gera uma prévia textual silenciosa dos próximos anúncios de leitor de tela a partir
 * do elemento inspecionado (útil para validar leitura sequencial sem áudio).
 */
export function buildScreenReaderPreviewFromElement(
  element: Element,
  report: AuditReport,
  maxItems = 5,
): ScreenReaderPreviewEntry[] {
  const limit = Math.max(1, maxItems);
  const srItems = report.screenReaderItems || [];
  if (srItems.length > 0) {
    let startIdx = srItems.findIndex((item) => item.elementRef === element);
    if (startIdx === -1) {
      startIdx = srItems.findIndex(
        (item) =>
          item.elementRef &&
          Boolean(element.compareDocumentPosition(item.elementRef) & 4 /* FOLLOWING */),
      );
    }
    if (startIdx === -1) {
      startIdx = 0;
    }
    return srItems.slice(startIdx, startIdx + limit).map((item, idx) => ({
      role: item.role,
      text: item.announcementPreview || item.accessibleName || item.selector,
      selector: item.selector,
      isCurrent: idx === 0 && item.elementRef === element,
    }));
  }

  const linear = (report.linearReadingFlow || []).filter((n) => n.status === 'spoken');
  if (linear.length === 0) {
    return [];
  }
  let startIdx = linear.findIndex((item) => item.elementRef === element);
  if (startIdx === -1) {
    startIdx = 0;
  }
  return linear.slice(startIdx, startIdx + limit).map((item, idx) => ({
    role: item.role,
    text: item.text || item.selector,
    selector: item.selector,
    isCurrent: idx === 0 && item.elementRef === element,
  }));
}
