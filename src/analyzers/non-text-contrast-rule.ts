import { getOwnerWindow, isElementNode } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isHiddenFromScreenReader,
  isInactiveUiComponent,
  isVisuallyClippedSrOnly,
} from '../dom/element-inspector';
import { AuditIssue, RgbaColor } from '../types/audit';
import { BackgroundImageLookup } from './background-image-sampler';
import { resolveEffectiveBackground, resolveEffectiveElementOpacity } from './background-resolver';
import { blendColors, computeContrastRatio, rgbaToHex, tryParseCssColor } from './color-math';
import { suggestAccessibleForegroundColor } from './color-suggestions';

const BORDER_CONTROL_SELECTOR =
  'input:not([type="hidden"]), textarea, select, button, [role="checkbox"], [role="radio"], [role="switch"], [role="combobox"]';
const MIN_NON_TEXT_RATIO = 3.0;

function checkControlBorderContrast(
  element: Element,
  win: Window,
  imageLookup: BackgroundImageLookup | undefined,
  issueCounter: { value: number },
): AuditIssue | null {
  if (!element.matches(BORDER_CONTROL_SELECTOR)) {
    return null;
  }
  const style = getOwnerWindow(element, win).getComputedStyle(element);
  const borderWidth = parseFloat(style.borderTopWidth) || 0;
  if (borderWidth < 1 || style.borderTopStyle === 'none' || style.borderTopStyle === 'hidden') {
    return null;
  }

  const rawBorder = tryParseCssColor(style.borderTopColor);
  if (!rawBorder || rawBorder.a <= 0) {
    return null;
  }

  const adjacentBg = resolveEffectiveBackground(element.parentElement || element, win, imageLookup);
  if (adjacentBg.hasUnreadableBackgroundImage) {
    return null;
  }

  const ownBg = tryParseCssColor(style.backgroundColor);
  if (ownBg && ownBg.a > 0) {
    const composedOwnBg = ownBg.a < 1 ? blendColors(ownBg, adjacentBg.color) : ownBg;
    // Se o próprio preenchimento do controle já contrasta >= 3:1 com o entorno, a borda não é o único identificador
    if (computeContrastRatio(composedOwnBg, adjacentBg.color) >= MIN_NON_TEXT_RATIO) {
      return null;
    }
  }

  const effectiveBorder: RgbaColor = {
    ...rawBorder,
    a: rawBorder.a * resolveEffectiveElementOpacity(element, win),
  };
  const ratio = computeContrastRatio(effectiveBorder, adjacentBg.color);
  if (ratio >= MIN_NON_TEXT_RATIO) {
    return null;
  }

  const roundedRatio = Math.round(ratio * 100) / 100;
  const borderHex = rgbaToHex(blendColors(effectiveBorder, adjacentBg.color));
  const bgHex = rgbaToHex(adjacentBg.color);
  const suggestion = suggestAccessibleForegroundColor(
    effectiveBorder,
    adjacentBg.color,
    MIN_NON_TEXT_RATIO,
  );
  const selector = buildUniqueSelector(element);

  issueCounter.value += 1;
  return {
    id: `contrast-nontext-border-${issueCounter.value}`,
    ruleId: 'non-text-contrast-border',
    wcagCriterion: '1.4.11 Contraste Não Textual',
    wcagLevel: 'AA',
    category: 'contrast',
    severity: 'warning',
    title: `Contraste insuficiente na borda do controle (${roundedRatio.toFixed(2)}:1 — mínimo 3.0:1)`,
    description: `A borda ${borderHex} sobre fundo ${bgHex} tem contraste abaixo de 3.0:1, dificultando a identificação dos limites do componente.`,
    recommendation: suggestion
      ? `Escureça ou ajuste border-color de ${borderHex} para ${suggestion.hex} (atinge ${suggestion.contrastRatio.toFixed(2)}:1 sobre ${bgHex}).`
      : `Ajuste border-color (${borderHex}) para atingir pelo menos 3.0:1 frente ao fundo ${bgHex}.`,
    suggestedColorHex: suggestion?.hex,
    fixExample: suggestion
      ? {
          before: `${selector} { border-color: ${borderHex}; /* ${roundedRatio.toFixed(2)}:1 */ }`,
          after: `${selector} { border-color: ${suggestion.hex}; /* ${suggestion.contrastRatio.toFixed(2)}:1 */ }`,
        }
      : undefined,
    selector,
    snippet: buildElementSnippet(element),
    box: getElementBoundingBox(element, win),
    elementRef: element,
  };
}

function resolveSvgIconColor(svg: Element, style: CSSStyleDeclaration): RgbaColor | null {
  const fillRaw = (style.fill || svg.getAttribute('fill') || '').trim().toLowerCase();
  const strokeRaw = (style.stroke || svg.getAttribute('stroke') || '').trim().toLowerCase();

  const resolveToken = (token: string): RgbaColor | null => {
    if (!token || token === 'none') {
      return null;
    }
    if (token === 'currentcolor') {
      return tryParseCssColor(style.color);
    }
    return tryParseCssColor(token);
  };

  return resolveToken(fillRaw) || resolveToken(strokeRaw);
}

function hostHasVisibleTextOutsideSvg(node: Node, win: Window): boolean {
  for (const child of Array.from(node.childNodes)) {
    if (child.nodeType === 3) {
      if ((child.textContent || '').trim()) {
        return true;
      }
      continue;
    }
    if (!isElementNode(child)) {
      continue;
    }
    if (
      child.tagName.toLowerCase() === 'svg' ||
      child.getAttribute('aria-hidden') === 'true' ||
      !isElementVisible(child, win) ||
      isVisuallyClippedSrOnly(child, win)
    ) {
      continue;
    }
    if (hostHasVisibleTextOutsideSvg(child, win)) {
      return true;
    }
  }
  return false;
}

function checkSvgIconContrast(
  element: Element,
  win: Window,
  imageLookup: BackgroundImageLookup | undefined,
  issueCounter: { value: number },
): AuditIssue | null {
  if (element.tagName.toLowerCase() !== 'svg') {
    return null;
  }
  const interactiveHost = element.closest('button, a[href], [role="button"], [role="link"]');
  if (!interactiveHost || isHiddenFromScreenReader(interactiveHost, win)) {
    return null;
  }
  // SVG marcado com aria-hidden="true" só é decorativo quando o botão/link tem outro texto visível;
  // em botões somente-ícone (com aria-label), o ícone é o indicador visual funcional (WCAG 1.4.11).
  if (
    isHiddenFromScreenReader(element, win) &&
    hostHasVisibleTextOutsideSvg(interactiveHost, win)
  ) {
    return null;
  }

  const style = getOwnerWindow(element, win).getComputedStyle(element);
  const rawIconColor = resolveSvgIconColor(element, style);
  if (!rawIconColor || rawIconColor.a <= 0) {
    return null;
  }

  const bgResolution = resolveEffectiveBackground(element, win, imageLookup);
  if (bgResolution.hasUnreadableBackgroundImage) {
    return null;
  }

  const effectiveIcon: RgbaColor = {
    ...rawIconColor,
    a: rawIconColor.a * resolveEffectiveElementOpacity(element, win),
  };
  const ratio = computeContrastRatio(effectiveIcon, bgResolution.color);
  if (ratio >= MIN_NON_TEXT_RATIO) {
    return null;
  }

  const roundedRatio = Math.round(ratio * 100) / 100;
  const iconHex = rgbaToHex(blendColors(effectiveIcon, bgResolution.color));
  const bgHex = rgbaToHex(bgResolution.color);
  const suggestion = suggestAccessibleForegroundColor(
    effectiveIcon,
    bgResolution.color,
    MIN_NON_TEXT_RATIO,
  );
  const selector = buildUniqueSelector(element);

  issueCounter.value += 1;
  return {
    id: `contrast-nontext-icon-${issueCounter.value}`,
    ruleId: 'non-text-contrast-icon',
    wcagCriterion: '1.4.11 Contraste Não Textual',
    wcagLevel: 'AA',
    category: 'contrast',
    severity: 'warning',
    title: `Contraste insuficiente em ícone gráfico (${roundedRatio.toFixed(2)}:1 — mínimo 3.0:1)`,
    description: `Ícone SVG com cor ${iconHex} sobre fundo ${bgHex} abaixo do mínimo de 3.0:1 para objetos gráficos funcionais.`,
    recommendation: suggestion
      ? `Ajuste fill/color do ícone de ${iconHex} para ${suggestion.hex} (atinge ${suggestion.contrastRatio.toFixed(2)}:1).`
      : `Ajuste fill/color do ícone (${iconHex}) para atingir pelo menos 3.0:1 sobre ${bgHex}.`,
    suggestedColorHex: suggestion?.hex,
    fixExample: suggestion
      ? {
          before: `${selector} { fill: ${iconHex}; /* ${roundedRatio.toFixed(2)}:1 */ }`,
          after: `${selector} { fill: ${suggestion.hex}; /* ${suggestion.contrastRatio.toFixed(2)}:1 */ }`,
        }
      : undefined,
    selector,
    snippet: buildElementSnippet(element),
    box: getElementBoundingBox(element, win),
    elementRef: element,
  };
}

/**
 * Avalia contraste não textual WCAG 1.4.11 (AA >= 3.0:1) para bordas de campos/controles
 * e ícones gráficos `<svg>` funcionais dentro de botões e links.
 */
export function analyzeNonTextContrast(
  allElements: Element[],
  win: Window,
  imageLookup: BackgroundImageLookup | undefined,
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const element of allElements) {
    if (!isElementVisible(element, win) || isInactiveUiComponent(element)) {
      continue;
    }

    const borderIssue = checkControlBorderContrast(element, win, imageLookup, issueCounter);
    if (borderIssue) {
      issues.push(borderIssue);
      continue;
    }

    const iconIssue = checkSvgIconContrast(element, win, imageLookup, issueCounter);
    if (iconIssue) {
      issues.push(iconIssue);
    }
  }

  return issues;
}
