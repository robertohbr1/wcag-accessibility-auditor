import { collectAuditableElements, getOwnerWindow } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isInactiveUiComponent,
  isVisuallyClippedSrOnly,
} from '../dom/element-inspector';
import {
  AuditIssue,
  AuditRunOptions,
  BoundingBox,
  ContrastMeasurement,
  RgbaColor,
} from '../types/audit';
import { BackgroundImageLookup } from './background-image-sampler';
import {
  BackgroundResolution,
  resolveEffectiveBackground,
  resolveEffectiveElementOpacity,
} from './background-resolver';
import {
  blendColors,
  computeContrastRatio,
  getRequiredContrastRatio,
  isLargeScaleText,
  parseFontWeightNumber,
  rgbaToHex,
  tryParseCssColor,
} from './color-math';
import { suggestAccessibleForegroundColor } from './color-suggestions';
import { evaluateApcaContrast } from './apca-contrast';
import { checkInlineLinkColorDistinction } from './link-distinction-rule';
import { analyzeNonTextContrast } from './non-text-contrast-rule';

const NON_TEXT_INPUT_TYPES = new Set([
  'hidden',
  'submit',
  'button',
  'reset',
  'image',
  'checkbox',
  'radio',
  'range',
  'color',
  'file',
]);
const NON_CONCRETE_COLOR_KEYWORDS = new Set([
  '',
  'initial',
  'inherit',
  'unset',
  'revert',
  'revert-layer',
]);

function getDirectTextContent(element: Element): string {
  const chunks: string[] = [];
  for (const child of Array.from(element.childNodes)) {
    if (child.nodeType === 3 && child.textContent) {
      const normalized = child.textContent.replace(/\s+/g, ' ').trim();
      if (normalized) {
        chunks.push(normalized);
      }
    }
  }
  if (chunks.length > 0) {
    return chunks.join(' ');
  }

  // Botões baseados em <input type="submit|button|reset"> exibem o texto via atributo value
  if (element.tagName === 'INPUT') {
    const input = element as HTMLInputElement;
    if (input.type === 'submit' || input.type === 'button' || input.type === 'reset') {
      return (input.value || '').trim();
    }
  }

  return '';
}

interface ContrastCheckContext {
  element: Element;
  selector: string;
  snippet: string;
  box: BoundingBox;
  rawSample: string;
  sourceType: 'text' | 'placeholder';
  effectiveFg: RgbaColor;
  bgResolution: BackgroundResolution;
  fontSizePx: number;
  fontWeight: number;
  issueCounter: { value: number };
}

function evaluateContrastSample(ctx: ContrastCheckContext): {
  measurement: ContrastMeasurement;
  issue: AuditIssue | null;
} {
  const largeText = isLargeScaleText(ctx.fontSizePx, ctx.fontWeight);
  const requiredRatio = getRequiredContrastRatio(ctx.fontSizePx, ctx.fontWeight);
  const ratio = computeContrastRatio(ctx.effectiveFg, ctx.bgResolution.color);
  const roundedRatio = Math.round(ratio * 100) / 100;
  const passed = ratio >= requiredRatio;
  const needsManualReview = !passed && ctx.bgResolution.hasUnreadableBackgroundImage;
  const apca = evaluateApcaContrast(
    ctx.effectiveFg,
    ctx.bgResolution.color,
    ctx.fontSizePx,
    ctx.fontWeight,
  );

  const foregroundHex = rgbaToHex(blendColors(ctx.effectiveFg, ctx.bgResolution.color));
  const backgroundHex = rgbaToHex(ctx.bgResolution.color);
  const suggestion =
    !passed && !needsManualReview
      ? suggestAccessibleForegroundColor(ctx.effectiveFg, ctx.bgResolution.color, requiredRatio)
      : null;

  const textSample =
    ctx.sourceType === 'placeholder'
      ? `[placeholder] ${ctx.rawSample.slice(0, 46)}`
      : ctx.rawSample.slice(0, 60);

  const measurement: ContrastMeasurement = {
    elementSelector: ctx.selector,
    elementSnippet: ctx.snippet,
    textSample,
    foregroundHex,
    backgroundHex,
    contrastRatio: roundedRatio,
    requiredRatio,
    fontSizePx: Math.round(ctx.fontSizePx * 10) / 10,
    fontWeight: ctx.fontWeight,
    isLargeText: largeText,
    passed,
    needsManualReview,
    apcaLc: apca.apcaLc,
    apcaRequiredLc: apca.apcaRequiredLc,
    apcaPassed: apca.apcaPassed,
    suggestedForegroundHex: suggestion?.hex,
    suggestedContrastRatio: suggestion?.contrastRatio,
    sourceType: ctx.sourceType,
    box: ctx.box,
    elementRef: ctx.element,
  };

  if (needsManualReview) {
    ctx.issueCounter.value += 1;
    return {
      measurement,
      issue: {
        id: `contrast-${ctx.issueCounter.value}`,
        ruleId: 'color-contrast-image-manual',
        wcagCriterion: '1.4.3 Contraste (Mínimo)',
        wcagLevel: 'AA',
        category: 'contrast',
        severity: 'warning',
        title: 'Verificação manual de contraste (imagem de fundo)',
        description: `O fundo usa imagem CSS cujos pixels não puderam ser lidos no navegador (ex.: bloqueio CORS). Texto ${foregroundHex} (${ctx.fontSizePx.toFixed(1)}px, mínimo ${requiredRatio.toFixed(1)}:1). Amostra: "${ctx.rawSample.slice(0, 50)}".`,
        recommendation: `Confirme visualmente se o contraste sobre a imagem de fundo atinge pelo menos ${requiredRatio.toFixed(1)}:1.`,
        selector: ctx.selector,
        snippet: ctx.snippet,
        box: ctx.box,
        elementRef: ctx.element,
      },
    };
  }

  if (passed) {
    return { measurement, issue: null };
  }

  ctx.issueCounter.value += 1;
  const textScaleLabel = largeText
    ? `Texto grande (${ctx.fontSizePx.toFixed(1)}px, peso ${ctx.fontWeight})`
    : `Texto normal (${ctx.fontSizePx.toFixed(1)}px, peso ${ctx.fontWeight})`;
  const isPlaceholder = ctx.sourceType === 'placeholder';
  const bgNote = ctx.bgResolution.hasBackgroundImage ? ' (com imagem/gradiente de fundo)' : '';

  const recommendation = isPlaceholder
    ? suggestion
      ? `Ajuste a cor do ::placeholder de ${foregroundHex} para ${suggestion.hex} com opacity: 1 (atinge ${suggestion.contrastRatio.toFixed(2)}:1 sobre ${backgroundHex}).`
      : `Ajuste a cor do ::placeholder (${foregroundHex}) com opacity: 1 para atingir pelo menos ${requiredRatio.toFixed(1)}:1 sobre ${backgroundHex}.`
    : suggestion
      ? `Ajuste a cor do texto de ${foregroundHex} para ${suggestion.hex} (atinge ${suggestion.contrastRatio.toFixed(2)}:1 sobre ${backgroundHex}) ou ajuste o fundo para atingir pelo menos ${requiredRatio.toFixed(1)}:1.`
      : `Ajuste a cor do texto (${foregroundHex}) ou do fundo (${backgroundHex}) para atingir pelo menos ${requiredRatio.toFixed(1)}:1.`;

  const cssPropPrefix = isPlaceholder ? `${ctx.selector}::placeholder { color:` : 'color:';
  const cssPropSuffix = isPlaceholder ? 'opacity: 1; }' : '';
  const fixExample = suggestion
    ? {
        before: `${cssPropPrefix} ${foregroundHex}; /* ${roundedRatio.toFixed(2)}:1 sobre ${backgroundHex} */${isPlaceholder ? ' }' : ''}`,
        after:
          `${cssPropPrefix} ${suggestion.hex}; ${cssPropSuffix} /* ${suggestion.contrastRatio.toFixed(2)}:1 — aprovado (>= ${requiredRatio.toFixed(1)}:1) */`.replace(
            /\s+\/\*/,
            ' /*',
          ),
      }
    : undefined;

  return {
    measurement,
    issue: {
      id: `contrast-${ctx.issueCounter.value}`,
      ruleId: isPlaceholder ? 'color-contrast-placeholder' : 'color-contrast-minimum',
      wcagCriterion: '1.4.3 Contraste (Mínimo)',
      wcagLevel: 'AA',
      category: 'contrast',
      severity: ctx.bgResolution.hasBackgroundImage ? 'warning' : 'error',
      title: isPlaceholder
        ? `Contraste insuficiente no placeholder (${roundedRatio.toFixed(2)}:1 — mínimo ${requiredRatio.toFixed(1)}:1)`
        : `Contraste insuficiente (${roundedRatio.toFixed(2)}:1 — mínimo ${requiredRatio.toFixed(1)}:1)`,
      description: `${isPlaceholder ? `Placeholder (${textScaleLabel})` : textScaleLabel} com cor ${foregroundHex} sobre fundo ${backgroundHex}${bgNote}. Amostra: "${ctx.rawSample.slice(0, 50)}".`,
      recommendation,
      fixExample,
      suggestedColorHex: suggestion?.hex,
      selector: ctx.selector,
      snippet: ctx.snippet,
      box: ctx.box,
      elementRef: ctx.element,
    },
  };
}

function isPlaceholderEligibleElement(element: Element): boolean {
  if (element.tagName === 'TEXTAREA') {
    return true;
  }
  if (element.tagName !== 'INPUT') {
    return false;
  }
  const type = ((element as HTMLInputElement).type || 'text').toLowerCase();
  return !NON_TEXT_INPUT_TYPES.has(type);
}

function evaluatePlaceholderContrast(
  element: Element,
  win: Window,
  selector: string,
  snippet: string,
  box: BoundingBox,
  imageLookup: BackgroundImageLookup | undefined,
  issueCounter: { value: number },
): { measurement: ContrastMeasurement; issue: AuditIssue | null } | null {
  if (!isPlaceholderEligibleElement(element)) {
    return null;
  }
  const placeholder = (element.getAttribute('placeholder') || '').trim();
  if (!placeholder) {
    return null;
  }
  const fieldValue = (element as HTMLInputElement | HTMLTextAreaElement).value || '';
  if (fieldValue.trim() !== '') {
    return null;
  }

  const ownerWin = getOwnerWindow(element, win);
  const isNativeJsdomGetComputedStyle =
    typeof ownerWin.navigator?.userAgent === 'string' &&
    /jsdom/i.test(ownerWin.navigator.userAgent) &&
    Function.prototype.toString.call(ownerWin.getComputedStyle).includes('notImplemented');
  if (isNativeJsdomGetComputedStyle) {
    return null;
  }

  let placeholderStyle: CSSStyleDeclaration;
  try {
    placeholderStyle = ownerWin.getComputedStyle(element, '::placeholder');
  } catch {
    return null;
  }

  const rawColorStr = (placeholderStyle.color || '').trim().toLowerCase();
  if (NON_CONCRETE_COLOR_KEYWORDS.has(rawColorStr)) {
    return null;
  }
  const rawPlaceholderFg = tryParseCssColor(rawColorStr);
  if (!rawPlaceholderFg || rawPlaceholderFg.a <= 0) {
    return null;
  }

  const placeholderOpacityRaw = parseFloat(placeholderStyle.opacity);
  const placeholderOpacity =
    !Number.isNaN(placeholderOpacityRaw) && placeholderOpacityRaw < 1
      ? Math.max(0, placeholderOpacityRaw)
      : 1;
  const effectiveOpacity = resolveEffectiveElementOpacity(element, win) * placeholderOpacity;
  const effectiveFg: RgbaColor = {
    ...rawPlaceholderFg,
    a: rawPlaceholderFg.a * effectiveOpacity,
  };

  const hostStyle = ownerWin.getComputedStyle(element);
  const fontSizePx = parseFloat(placeholderStyle.fontSize || hostStyle.fontSize) || 16;
  const fontWeight = parseFontWeightNumber(placeholderStyle.fontWeight || hostStyle.fontWeight);
  const bgResolution = resolveEffectiveBackground(element, win, imageLookup);

  return evaluateContrastSample({
    element,
    selector,
    snippet,
    box,
    rawSample: placeholder,
    sourceType: 'placeholder',
    effectiveFg,
    bgResolution,
    fontSizePx,
    fontWeight,
    issueCounter,
  });
}

export interface ContrastAuditResult {
  issues: AuditIssue[];
  measurements: ContrastMeasurement[];
}

/**
 * Audita o contraste de todos os textos visíveis conforme o tamanho/peso da fonte (WCAG 1.4.3)
 * e verifica distinção visual de links em blocos de texto (WCAG 1.4.1 Nível A).
 */
export function analyzePageContrast(
  doc: Document,
  win: Window,
  imageLookup?: BackgroundImageLookup,
  options?: AuditRunOptions,
): ContrastAuditResult {
  const issues: AuditIssue[] = [];
  const measurements: ContrastMeasurement[] = [];
  const issueCounter = { value: 0 };

  const allElements = collectAuditableElements(doc, {
    scopeRoot: options?.scopeRoot,
    excludedSelectors: options?.excludedSelectors,
  });

  for (const element of allElements) {
    if (
      !isElementVisible(element, win) ||
      isVisuallyClippedSrOnly(element, win) ||
      isInactiveUiComponent(element)
    ) {
      continue;
    }

    const textSample = getDirectTextContent(element);
    const mayHavePlaceholder =
      isPlaceholderEligibleElement(element) &&
      Boolean((element.getAttribute('placeholder') || '').trim());
    if (!textSample && !mayHavePlaceholder) {
      continue;
    }

    const selector = buildUniqueSelector(element);
    const snippet = buildElementSnippet(element);
    const box = getElementBoundingBox(element, win);

    if (mayHavePlaceholder) {
      const placeholderOutcome = evaluatePlaceholderContrast(
        element,
        win,
        selector,
        snippet,
        box,
        imageLookup,
        issueCounter,
      );
      if (placeholderOutcome) {
        measurements.push(placeholderOutcome.measurement);
        if (placeholderOutcome.issue) {
          issues.push(placeholderOutcome.issue);
        }
      }
    }

    if (!textSample) {
      continue;
    }

    const style = getOwnerWindow(element, win).getComputedStyle(element);
    const rawFg = tryParseCssColor(style.color);
    if (!rawFg) {
      continue;
    }

    const fontSizePx = parseFloat(style.fontSize) || 16;
    const fontWeight = parseFontWeightNumber(style.fontWeight);
    const bgResolution = resolveEffectiveBackground(element, win, imageLookup);
    const effectiveOpacity = resolveEffectiveElementOpacity(element, win);
    const effectiveFg: RgbaColor = {
      ...rawFg,
      a: rawFg.a * effectiveOpacity,
    };

    const textOutcome = evaluateContrastSample({
      element,
      selector,
      snippet,
      box,
      rawSample: textSample,
      sourceType: 'text',
      effectiveFg,
      bgResolution,
      fontSizePx,
      fontWeight,
      issueCounter,
    });
    measurements.push(textOutcome.measurement);
    if (textOutcome.issue) {
      issues.push(textOutcome.issue);
    }

    const linkDistinctionIssue = checkInlineLinkColorDistinction(
      element,
      win,
      selector,
      snippet,
      issueCounter,
    );
    if (linkDistinctionIssue) {
      issues.push(linkDistinctionIssue);
    }
  }

  issues.push(...analyzeNonTextContrast(allElements, win, imageLookup, issueCounter));

  return { issues, measurements };
}
