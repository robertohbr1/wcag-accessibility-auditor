import { getComposedParentElement, getOwnerWindow } from '../dom/dom-traverser';
import { isInsideAuditorHost } from '../dom/element-inspector';
import { RgbaColor } from '../types/audit';
import { BackgroundImageLookup, extractBackgroundImageUrls } from './background-image-sampler';
import { blendColors, extractGradientBackgroundColor, tryParseCssColor } from './color-math';

const DEFAULT_CANVAS_WHITE: RgbaColor = { r: 255, g: 255, b: 255, a: 1 };

export interface BackgroundResolution {
  color: RgbaColor;
  hasBackgroundImage: boolean;
  hasUnreadableBackgroundImage: boolean;
}

function doesRectCoverPoint(rect: DOMRect, x: number, y: number): boolean {
  return (
    rect.width > 0 &&
    rect.height > 0 &&
    x >= rect.left - 1 &&
    x <= rect.right + 1 &&
    y >= rect.top - 1 &&
    y <= rect.bottom + 1
  );
}

function collectVisualStackAndAncestors(element: Element, win: Window): Element[] {
  const ordered: Element[] = [];
  const seen = new Set<Element>();
  const doc = element.ownerDocument;
  const targetRect = element.getBoundingClientRect();
  const bodyRect = doc.body?.getBoundingClientRect();
  const hasFullBrowserLayout = Boolean(bodyRect && (bodyRect.width > 0 || bodyRect.height > 0));
  const centerX = targetRect.left + targetRect.width / 2;
  const centerY = targetRect.top + targetRect.height / 2;

  const tryAddCandidate = (candidate: Element | null): void => {
    if (
      !candidate ||
      candidate.tagName === 'BODY' ||
      candidate.tagName === 'HTML' ||
      seen.has(candidate) ||
      isInsideAuditorHost(candidate)
    ) {
      return;
    }
    if (candidate !== element) {
      const cRect = candidate.getBoundingClientRect();
      const checkGeometry = hasFullBrowserLayout || cRect.width > 0 || cRect.height > 0;
      if (checkGeometry && !doesRectCoverPoint(cRect, centerX, centerY)) {
        return;
      }
    }
    seen.add(candidate);
    ordered.push(candidate);
  };

  const domAncestors: Element[] = [];
  let cursor: Element | null = element;
  while (cursor !== null) {
    domAncestors.push(cursor);
    cursor = getComposedParentElement(cursor);
  }

  const ownerWin = getOwnerWindow(element, win);
  const hasVisibleBox = targetRect.width > 0 && targetRect.height > 0;
  const insideViewport =
    centerX >= 0 &&
    centerY >= 0 &&
    centerX <= (ownerWin.innerWidth || 1024) &&
    centerY <= (ownerWin.innerHeight || 768);

  if (hasVisibleBox && insideViewport && typeof doc.elementsFromPoint === 'function') {
    const stack = doc.elementsFromPoint(centerX, centerY);
    const selfIndex = stack.findIndex((c) => c === element || element.contains(c));
    if (selfIndex >= 0) {
      tryAddCandidate(element);
      for (let i = selfIndex; i < stack.length; i += 1) {
        const c = stack[i];
        if (!element.contains(c) || c === element) {
          tryAddCandidate(c);
        }
      }
    }
  }

  for (const ancestor of domAncestors) {
    tryAddCandidate(ancestor);
  }
  if (doc.body && !seen.has(doc.body)) {
    ordered.push(doc.body);
  }
  if (doc.documentElement && !seen.has(doc.documentElement)) {
    ordered.push(doc.documentElement);
  }
  return ordered;
}

function hasZeroScaleTransform(transformValue: string): boolean {
  const match = transformValue.match(/^matrix\(([^)]+)\)$/);
  if (!match) {
    return false;
  }
  const nums = match[1].split(',').map((n) => parseFloat(n.trim()));
  if (nums.length < 4 || nums.some(Number.isNaN)) {
    return false;
  }
  return (
    (Math.abs(nums[0]) < 0.01 && Math.abs(nums[1]) < 0.01) ||
    (Math.abs(nums[2]) < 0.01 && Math.abs(nums[3]) < 0.01)
  );
}

function resolveFullBleedPseudoBackground(
  element: Element,
  pseudoName: '::before' | '::after',
  hostRect: DOMRect,
  win: Window,
  imageLookup?: BackgroundImageLookup,
): RgbaColor | null {
  const ownerWin = getOwnerWindow(element, win);
  if ((ownerWin.navigator?.userAgent || '').includes('jsdom')) {
    return null;
  }
  const ps = ownerWin.getComputedStyle(element, pseudoName);
  if (
    !ps.content ||
    ps.content === 'none' ||
    ps.content === 'normal' ||
    ps.display === 'none' ||
    ps.visibility === 'hidden' ||
    parseFloat(ps.opacity) === 0 ||
    hasZeroScaleTransform(ps.transform)
  ) {
    return null;
  }
  if (ps.position !== 'absolute' && ps.position !== 'fixed') {
    return null;
  }

  const pW = parseFloat(ps.width);
  const pH = parseFloat(ps.height);
  const minW = Math.max(20, hostRect.width * 0.6);
  const minH = Math.max(12, hostRect.height * 0.6);
  const coversWidth = ps.width === '100%' || (!Number.isNaN(pW) && pW >= minW);
  const coversHeight = ps.height === '100%' || (!Number.isNaN(pH) && pH >= minH);
  if (!coversWidth || !coversHeight) {
    return null;
  }

  const grad = extractGradientBackgroundColor(ps.backgroundImage);
  if (grad && grad.a > 0) {
    return grad;
  }
  if (imageLookup) {
    for (const url of extractBackgroundImageUrls(ps.backgroundImage)) {
      const sample = imageLookup(url);
      if (sample?.status === 'sampled' && sample.color.a > 0) {
        return sample.color;
      }
    }
  }
  const parsedBg = tryParseCssColor(ps.backgroundColor);
  return parsedBg && parsedBg.a > 0 ? parsedBg : null;
}

function hasDecorativeGradientSize(backgroundSize: string): boolean {
  if (
    !backgroundSize ||
    backgroundSize === 'auto' ||
    backgroundSize === 'cover' ||
    backgroundSize === 'contain'
  ) {
    return false;
  }
  const firstLayer = backgroundSize.split(',')[0].trim();
  const dims = firstLayer.split(/\s+/);
  return dims.some((dim) => {
    if (dim === '0%') {
      return true;
    }
    if (!dim.endsWith('px')) {
      return false;
    }
    const px = parseFloat(dim);
    return !Number.isNaN(px) && px <= 5;
  });
}

function resolveBorderOrInsetShadow(
  element: Element,
  style: CSSStyleDeclaration,
  targetRect: DOMRect,
  centerY: number,
): RgbaColor | null {
  const borderTopW = parseFloat(style.borderTopWidth) || 0;
  if (style.borderTopStyle !== 'none' && borderTopW >= Math.max(12, targetRect.height * 0.8)) {
    const elRect = element.getBoundingClientRect();
    if (elRect.height === 0 || (centerY >= elRect.top && centerY <= elRect.top + borderTopW)) {
      const borderColor = tryParseCssColor(style.borderTopColor);
      if (borderColor && borderColor.a > 0) {
        return borderColor;
      }
    }
  }
  if (style.boxShadow && style.boxShadow !== 'none' && style.boxShadow.includes('inset')) {
    const colorMatch = style.boxShadow.match(/(?:rgba?|hsla?)\([^)]+\)|#[0-9a-fA-F]{3,8}/);
    const numbers = style.boxShadow
      .replace(/(?:rgba?|hsla?)\([^)]+\)|#[0-9a-fA-F]{3,8}/g, '')
      .match(/-?\d+(?:\.\d+)?px/g);
    const maxPx = numbers ? Math.max(...numbers.map((n) => Math.abs(parseFloat(n)))) : 0;
    if (colorMatch && maxPx >= Math.max(12, targetRect.height * 0.6)) {
      const shadowColor = tryParseCssColor(colorMatch[0]);
      if (shadowColor && shadowColor.a > 0) {
        return shadowColor;
      }
    }
  }
  return null;
}

/**
 * Resolve a cor de fundo efetiva atrás de um elemento combinando pilha visual (`elementsFromPoint`),
 * ancestrais DOM, gradientes CSS, imagens `url()` amostradas, pseudo-elementos e bordas/sombras internas.
 */
export function resolveEffectiveBackground(
  element: Element,
  win: Window,
  imageLookup?: BackgroundImageLookup,
): BackgroundResolution {
  const layersBottomToTop: RgbaColor[] = [];
  let hasBackgroundImage = false;
  let hasUnreadableBackgroundImage = false;
  const chain = collectVisualStackAndAncestors(element, win);
  const targetRect = element.getBoundingClientRect();
  const centerY = targetRect.top + targetRect.height / 2;

  const pushLayer = (color: RgbaColor | null, opacityFactor: number): boolean => {
    if (!color || color.a <= 0) {
      return false;
    }
    const alpha = color.a * opacityFactor;
    layersBottomToTop.unshift({ ...color, a: alpha });
    return alpha >= 0.999;
  };

  for (const current of chain) {
    const style = getOwnerWindow(current, win).getComputedStyle(current);
    const rawOp = parseFloat(style.opacity);
    const op = !Number.isNaN(rawOp) && rawOp < 1 ? rawOp : 1;

    let stopped = false;
    for (const pseudo of ['::after', '::before'] as const) {
      if (
        pushLayer(
          resolveFullBleedPseudoBackground(current, pseudo, targetRect, win, imageLookup),
          op,
        )
      ) {
        stopped = true;
        break;
      }
    }
    if (stopped) {
      break;
    }

    if (!hasDecorativeGradientSize(style.backgroundSize)) {
      const gradBg = extractGradientBackgroundColor(style.backgroundImage);
      if (gradBg) {
        if (pushLayer(gradBg, op)) {
          break;
        }
      } else {
        const bgUrls = extractBackgroundImageUrls(style.backgroundImage);
        let sampledUrlStopped = false;
        for (const imageUrl of bgUrls) {
          const sample = imageLookup ? imageLookup(imageUrl) : undefined;
          if (sample?.status === 'sampled') {
            hasBackgroundImage = true;
            if (pushLayer(sample.color, op)) {
              sampledUrlStopped = true;
              break;
            }
          } else {
            hasBackgroundImage = true;
            hasUnreadableBackgroundImage = true;
          }
        }
        if (sampledUrlStopped) {
          break;
        }
        if (bgUrls.length === 0 && style.backgroundImage && style.backgroundImage !== 'none') {
          hasBackgroundImage = true;
          hasUnreadableBackgroundImage = true;
        }
      }
    }

    if (
      pushLayer(resolveBorderOrInsetShadow(current, style, targetRect, centerY), op) ||
      pushLayer(tryParseCssColor(style.backgroundColor), op)
    ) {
      break;
    }
  }

  let composed = { ...DEFAULT_CANVAS_WHITE };
  for (const layer of layersBottomToTop) {
    composed = blendColors(layer, composed);
  }
  return { color: composed, hasBackgroundImage, hasUnreadableBackgroundImage };
}

/**
 * Calcula a opacidade acumulada do elemento e seus ancestrais para o cálculo da cor do texto.
 */
export function resolveEffectiveElementOpacity(element: Element, win: Window): number {
  let opacity = 1;
  let current: Element | null = element;
  while (current !== null) {
    const parsed = parseFloat(getOwnerWindow(current, win).getComputedStyle(current).opacity);
    if (!Number.isNaN(parsed) && parsed < 1) {
      opacity *= parsed;
    }
    current = getComposedParentElement(current);
  }
  return Math.max(0, Math.min(1, opacity));
}
