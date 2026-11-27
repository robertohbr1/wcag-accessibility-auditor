import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
} from '../dom/element-inspector';
import { AuditIssue, RgbaColor } from '../types/audit';
import { BackgroundImageLookup } from './background-image-sampler';
import { resolveEffectiveBackground } from './background-resolver';
import { blendColors, computeContrastRatio, rgbaToHex, tryParseCssColor } from './color-math';
import { suggestAccessibleForegroundColor } from './color-suggestions';

const MIN_FOCUS_INDICATOR_RATIO = 3.0;
const FOCUS_PSEUDO_PATTERN = /:focus-visible|:focus-within|:focus/g;
const CSS_COLOR_CANDIDATE_PATTERN =
  /rgba?\([^)]+\)|hsla?\([^)]+\)|color\([^)]+\)|#[0-9a-f]{3,8}\b|\b[a-z]{3,20}\b/gi;
const NON_COLOR_KEYWORDS = new Set([
  'none',
  'inset',
  'solid',
  'dashed',
  'dotted',
  'double',
  'groove',
  'ridge',
  'outset',
  'auto',
  'inherit',
  'initial',
  'unset',
  'revert',
  'currentcolor',
]);

export interface CustomFocusIndicatorRule {
  selectorText: string;
  color: RgbaColor;
  property: 'outline' | 'box-shadow';
}

export interface FocusStyleInspection {
  suppressedSelectors: string[];
  customFocusIndicatorRules: CustomFocusIndicatorRule[];
}

function isCssStyleRule(rule: CSSRule): rule is CSSStyleRule {
  return 'selectorText' in rule && 'style' in rule;
}

function stripFocusPseudos(rawSelector: string): string {
  return rawSelector
    .split(',')
    .map((part) => part.replace(FOCUS_PSEUDO_PATTERN, '').trim() || '*')
    .join(',');
}

function extractFirstColorFromCssValue(rawValue: string): RgbaColor | null {
  if (!rawValue) {
    return null;
  }
  const matches = rawValue.match(CSS_COLOR_CANDIDATE_PATTERN);
  if (!matches) {
    return null;
  }
  for (const token of matches) {
    const normalized = token.trim().toLowerCase();
    if (NON_COLOR_KEYWORDS.has(normalized)) {
      continue;
    }
    const parsed = tryParseCssColor(token);
    if (parsed && parsed.a > 0) {
      return parsed;
    }
  }
  return null;
}

function isRuleSuppressingOutline(style: CSSStyleDeclaration): boolean {
  const outlineColor = (style.outlineColor || '').trim().toLowerCase();
  const isTransparentOutline =
    outlineColor === 'transparent' || /rgba\([^)]*,\s*0(?:\.0+)?\s*\)/i.test(outlineColor);
  const hasZeroOutline =
    style.outline === 'none' ||
    style.outline === '0' ||
    style.outlineStyle === 'none' ||
    style.outlineWidth === '0px' ||
    isTransparentOutline;
  const hasAlternativeIndicator =
    Boolean(style.boxShadow && style.boxShadow !== 'none') || Boolean(style.borderColor);
  return hasZeroOutline && !hasAlternativeIndicator;
}

function extractCustomFocusIndicator(
  selectorText: string,
  style: CSSStyleDeclaration,
): CustomFocusIndicatorRule | null {
  const outlineStyle = (style.outlineStyle || '').trim().toLowerCase();
  const outlineWidth = (style.outlineWidth || '').trim().toLowerCase();
  const outlineDisabled =
    style.outline === 'none' ||
    style.outline === '0' ||
    outlineStyle === 'none' ||
    outlineWidth === '0px';

  if (!outlineDisabled) {
    const outlineColor =
      extractFirstColorFromCssValue(style.outlineColor || '') ||
      extractFirstColorFromCssValue(style.outline || '');
    if (outlineColor) {
      return { selectorText, color: outlineColor, property: 'outline' };
    }
  }

  if (style.boxShadow && style.boxShadow !== 'none') {
    const shadowColor = extractFirstColorFromCssValue(style.boxShadow);
    if (shadowColor) {
      return { selectorText, color: shadowColor, property: 'box-shadow' };
    }
  }

  return null;
}

/**
 * Inspeciona folhas de estilo acessíveis buscando regras `:focus` / `:focus-visible` que
 * removem o `outline` padrão ou definem indicadores customizados passíveis de medição de contraste.
 */
export function collectFocusStyleRules(doc: Document): FocusStyleInspection {
  const suppressedSelectors: string[] = [];
  const customFocusIndicatorRules: CustomFocusIndicatorRule[] = [];

  for (const sheet of Array.from(doc.styleSheets)) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      // Folhas de estilo cross-origin bloqueiam leitura via cssRules por CORS
      continue;
    }

    for (const rule of Array.from(rules)) {
      if (!isCssStyleRule(rule) || !rule.selectorText.includes(':focus')) {
        continue;
      }

      if (isRuleSuppressingOutline(rule.style)) {
        suppressedSelectors.push(rule.selectorText);
        continue;
      }

      const customRule = extractCustomFocusIndicator(rule.selectorText, rule.style);
      if (customRule) {
        customFocusIndicatorRules.push(customRule);
      }
    }
  }

  return { suppressedSelectors, customFocusIndicatorRules };
}

/**
 * Coleta apenas os seletores `:focus` que suprimem `outline` sem indicador alternativo.
 */
export function collectOutlineSuppressionSelectors(doc: Document): string[] {
  return collectFocusStyleRules(doc).suppressedSelectors;
}

/**
 * Verifica se o elemento casa com algum seletor `:focus` que suprime o contorno visual.
 */
export function matchesSuppressedFocusRule(element: Element, focusSelectors: string[]): boolean {
  for (const rawSelector of focusSelectors) {
    const baseSelector = stripFocusPseudos(rawSelector);
    try {
      if (element.matches(baseSelector)) {
        return true;
      }
    } catch {
      continue;
    }
  }
  return false;
}

/**
 * Verifica se o indicador de foco customizado (`outline` ou `box-shadow`) aplicado ao elemento
 * atinge contraste mínimo de 3.0:1 frente ao fundo adjacente (WCAG 1.4.11 / 2.4.7).
 */
export function checkFocusIndicatorContrast(
  element: Element,
  inspection: FocusStyleInspection,
  win: Window,
  imageLookup: BackgroundImageLookup | undefined,
  issueCounter: { value: number },
): AuditIssue | null {
  let matchedRule: CustomFocusIndicatorRule | null = null;
  for (const rule of inspection.customFocusIndicatorRules) {
    const baseSelector = stripFocusPseudos(rule.selectorText);
    try {
      if (element.matches(baseSelector)) {
        matchedRule = rule;
      }
    } catch {
      continue;
    }
  }

  if (!matchedRule) {
    return null;
  }

  const adjacentBg = resolveEffectiveBackground(element.parentElement || element, win, imageLookup);
  if (adjacentBg.hasUnreadableBackgroundImage) {
    return null;
  }

  const ratio = computeContrastRatio(matchedRule.color, adjacentBg.color);
  if (ratio >= MIN_FOCUS_INDICATOR_RATIO) {
    return null;
  }

  const roundedRatio = Math.round(ratio * 100) / 100;
  const indicatorHex = rgbaToHex(blendColors(matchedRule.color, adjacentBg.color));
  const bgHex = rgbaToHex(adjacentBg.color);
  const suggestion = suggestAccessibleForegroundColor(
    matchedRule.color,
    adjacentBg.color,
    MIN_FOCUS_INDICATOR_RATIO,
  );
  const selector = buildUniqueSelector(element);
  const cssProp = matchedRule.property === 'box-shadow' ? 'box-shadow' : 'outline-color';

  issueCounter.value += 1;
  return {
    id: `kbd-focus-contrast-${issueCounter.value}`,
    ruleId: 'focus-indicator-low-contrast',
    wcagCriterion: '1.4.11 / 2.4.7 Contraste do Indicador de Foco',
    wcagLevel: 'AA',
    category: 'keyboard',
    severity: 'warning',
    title: `Indicador de foco com contraste insuficiente (${roundedRatio.toFixed(2)}:1 — mínimo 3.0:1)`,
    description: `A regra "${matchedRule.selectorText}" aplica cor ${indicatorHex} (${matchedRule.property}) sobre fundo ${bgHex}, abaixo de 3.0:1.`,
    recommendation: suggestion
      ? `Ajuste ${cssProp} no foco de ${indicatorHex} para ${suggestion.hex} (atinge ${suggestion.contrastRatio.toFixed(2)}:1 sobre ${bgHex}).`
      : `Aumente o contraste de ${cssProp} no foco para atingir pelo menos 3.0:1 sobre ${bgHex}.`,
    suggestedColorHex: suggestion?.hex,
    fixExample: suggestion
      ? {
          before: `${selector}:focus-visible { ${cssProp}: ${indicatorHex}; /* ${roundedRatio.toFixed(2)}:1 */ }`,
          after: `${selector}:focus-visible { ${cssProp}: ${suggestion.hex}; /* ${suggestion.contrastRatio.toFixed(2)}:1 */ }`,
        }
      : undefined,
    selector,
    snippet: buildElementSnippet(element),
    box: getElementBoundingBox(element, win),
    elementRef: element,
  };
}
