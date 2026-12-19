import { getCachedComputedStyle } from '../dom/layout-snapshot-cache';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isHiddenFromScreenReader,
  isVisuallyClippedSrOnly,
} from '../dom/element-inspector';
import { AuditIssue } from '../types/audit';

const LIVE_MEDIA_HINT_RE =
  /\b(?:live[-_ ]?stream|ao\s+vivo|transmiss[aã]o\s+ao\s+vivo|livestream|live\s+broadcast|webinar\s+ao\s+vivo)\b/i;
const LIVE_STREAM_SRC_RE = /(?:\.m3u8|\.mpd)(?:\?|$|#)/i;
const LIVE_IFRAME_RE =
  /(?:youtube\.com\/live|youtube-nocookie\.com\/live|vimeo\.com\/event|twitch\.tv|teams\.microsoft\.com\/l\/meetup|streamyard\.com)/i;
const CAPTIONS_CUE_RE =
  /\b(?:cc|closed\s+captions?|legendas?(?:\s+ao\s+vivo|\s+ocultas)?|transcri[cç][aã]o\s+ao\s+vivo)\b/i;

function hasDirectNonEmptyText(element: Element): boolean {
  return Array.from(element.childNodes).some(
    (node) => node.nodeType === 3 && Boolean((node.textContent || '').trim()),
  );
}

function isOverflowClipped(style: CSSStyleDeclaration): { x: boolean; y: boolean } {
  const clipY =
    style.overflow === 'hidden' ||
    style.overflow === 'clip' ||
    style.overflowY === 'hidden' ||
    style.overflowY === 'clip';
  const clipX =
    style.overflow === 'hidden' ||
    style.overflow === 'clip' ||
    style.overflowX === 'hidden' ||
    style.overflowX === 'clip';
  return { x: clipX, y: clipY };
}

function parsePixelValue(raw: string): number | null {
  const trimmed = (raw || '').trim().toLowerCase();
  if (!trimmed.endsWith('px')) {
    return null;
  }
  const num = Number.parseFloat(trimmed);
  return Number.isFinite(num) && num > 0 ? num : null;
}

const DECORATIVE_SHORT_TEXT_RE = /^[\p{P}\p{S}\s]{1,2}$/u;

function isIntentionalEllipsisTruncation(el: Element, style: CSSStyleDeclaration): boolean {
  const clampRaw =
    style.getPropertyValue('-webkit-line-clamp') ||
    (style as unknown as { webkitLineClamp?: string }).webkitLineClamp ||
    '';
  const clampVal = Number.parseInt(clampRaw, 10);
  if (Number.isFinite(clampVal) && clampVal > 0) {
    return true;
  }
  if (
    style.textOverflow === 'ellipsis' &&
    style.whiteSpace === 'nowrap' &&
    (el.hasAttribute('title') || el.hasAttribute('aria-label'))
  ) {
    return true;
  }
  return false;
}

function checkTextSpacingClipping(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const el of elements) {
    // Cheap DOM guards run before getComputedStyle / visibility checks for speed on large portals.
    const tag = el.tagName.toLowerCase();
    if (
      tag === 'input' ||
      tag === 'textarea' ||
      tag === 'select' ||
      tag === 'option' ||
      tag === 'svg' ||
      tag === 'canvas' ||
      !hasDirectNonEmptyText(el)
    ) {
      continue;
    }
    const rawTrimmed = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (!rawTrimmed || DECORATIVE_SHORT_TEXT_RE.test(rawTrimmed)) {
      continue;
    }
    if (
      !isElementVisible(el, win) ||
      isHiddenFromScreenReader(el, win) ||
      isVisuallyClippedSrOnly(el, win)
    ) {
      continue;
    }

    const style = getCachedComputedStyle(el, win);
    const clippedAxes = isOverflowClipped(style);
    if (!clippedAxes.x && !clippedAxes.y) {
      continue;
    }
    if (isIntentionalEllipsisTruncation(el, style)) {
      continue;
    }

    const htmlEl = el as HTMLElement;
    const realClipY =
      clippedAxes.y && htmlEl.clientHeight > 0 && htmlEl.scrollHeight > htmlEl.clientHeight + 2;
    const realClipX =
      clippedAxes.x && htmlEl.clientWidth > 0 && htmlEl.scrollWidth > htmlEl.clientWidth + 2;

    let deterministicRiskReason: string | null = null;
    if (!realClipY && !realClipX && clippedAxes.y) {
      const fontSize = parsePixelValue(style.fontSize) ?? 16;
      const fixedHeight = parsePixelValue(style.height);
      const maxHeight = parsePixelValue(style.maxHeight);
      const lineHeight = parsePixelValue(style.lineHeight);
      const effectiveCap =
        fixedHeight !== null && maxHeight !== null
          ? Math.min(fixedHeight, maxHeight)
          : (fixedHeight ?? maxHeight);

      if (effectiveCap !== null && effectiveCap <= fontSize * 1.45) {
        deterministicRiskReason = `altura fixa/máxima (${Math.round(effectiveCap)}px) <= 1.45× o tamanho da fonte (${Math.round(fontSize)}px) com overflow recortado`;
      } else if (
        lineHeight !== null &&
        lineHeight < fontSize * 1.4 &&
        effectiveCap !== null &&
        effectiveCap < lineHeight * 1.5
      ) {
        deterministicRiskReason = `line-height rígido (${Math.round(lineHeight)}px) e altura restrita (${Math.round(effectiveCap)}px) com overflow recortado`;
      }
    }

    if (!realClipY && !realClipX && !deterministicRiskReason) {
      continue;
    }

    const textSample = (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    issueCounter.value += 1;
    issues.push({
      id: `text-spacing-${issueCounter.value}`,
      ruleId: 'text-spacing-content-clipped',
      wcagCriterion: '1.4.12 Espaçamento de Texto',
      wcagLevel: 'AA',
      category: 'contrast',
      severity: 'warning',
      title:
        realClipY || realClipX
          ? 'Texto recortado por overflow ao aplicar espaçamento de texto (1.4.12)'
          : 'Risco de recorte de texto com espaçamento WCAG 1.4.12 (altura fixa + overflow hidden)',
      description: deterministicRiskReason
        ? `O elemento com texto "${textSample}" possui ${deterministicRiskReason}, podendo cortar conteúdo quando o usuário aumentar line-height (1.5×), letter-spacing (0.12em) ou word-spacing (0.16em).`
        : `O conteúdo textual "${textSample}" excede o container recortado (${realClipY ? 'verticalmente' : 'horizontalmente'}), gerando perda de informação sob ajustes de espaçamento.`,
      recommendation:
        'Use min-height em vez de height fixo, evite overflow: hidden em containers de texto e permita que o bloco cresça verticalmente.',
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box: getElementBoundingBox(el, win),
      elementRef: el,
    });
  }

  return issues;
}

function hasNearbyCaptionsSupport(el: Element): boolean {
  if (el.querySelector('track[kind="captions"], track[kind="subtitles"]')) {
    return true;
  }
  const src = el.getAttribute('src') || '';
  if (/[?&](?:cc_load_policy=1|captions?=1|subtitles?=1)/i.test(src)) {
    return true;
  }
  const container = el.parentElement;
  if (!container) {
    return false;
  }
  const siblingControls = Array.from(
    container.querySelectorAll('a, button, [role="button"], .cc-toggle, [data-captions]'),
  );
  return siblingControls.some((node) => {
    const label = `${node.textContent || ''} ${node.getAttribute('aria-label') || ''} ${node.getAttribute('title') || ''}`;
    return CAPTIONS_CUE_RE.test(label);
  });
}

function checkLiveMediaCaptions(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const el of elements) {
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }
    const tag = el.tagName.toLowerCase();
    if (tag !== 'video' && tag !== 'iframe') {
      continue;
    }

    const src = el.getAttribute('src') || '';
    const sourceSrcs = Array.from(el.querySelectorAll('source'))
      .map((s) => s.getAttribute('src') || '')
      .join(' ');
    const identity = `${el.id} ${el.getAttribute('class') || ''} ${el.getAttribute('aria-label') || ''} ${el.getAttribute('title') || ''}`;
    const dataLive = (el.getAttribute('data-live') || '').toLowerCase() === 'true';

    const isLiveVideo =
      tag === 'video' &&
      (dataLive ||
        LIVE_STREAM_SRC_RE.test(`${src} ${sourceSrcs}`) ||
        LIVE_MEDIA_HINT_RE.test(identity));
    const isLiveIframe =
      tag === 'iframe' &&
      (dataLive || LIVE_IFRAME_RE.test(src) || LIVE_MEDIA_HINT_RE.test(identity));

    if (!isLiveVideo && !isLiveIframe) {
      continue;
    }
    if (hasNearbyCaptionsSupport(el)) {
      continue;
    }

    issueCounter.value += 1;
    issues.push({
      id: `live-captions-${issueCounter.value}`,
      ruleId: 'live-media-missing-captions',
      wcagCriterion: '1.2.4 Legendas (Ao Vivo)',
      wcagLevel: 'AA',
      category: 'screen-reader',
      severity: 'warning',
      title: 'Transmissão ao vivo sem indicação de legendas em tempo real (CC)',
      description:
        'Foi detectado player de transmissão ao vivo (HLS/DASH, evento ou live embed) sem faixa <track kind="captions"> nem controle/link próximo de legendas ao vivo.',
      recommendation:
        'Disponibilize legendas sincronizadas em tempo real (ex.: Closed Captions/esteno/ASR revisado) ou link de transcrição ao vivo junto ao player.',
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box: getElementBoundingBox(el, win),
      elementRef: el,
    });
  }

  return issues;
}

/**
 * Avalia recorte de texto sob espaçamento WCAG 1.4.12 e legendas em transmissões ao vivo (WCAG 1.2.4).
 */
export function analyzeTextSpacingAndLiveMediaRules(
  _doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  return [
    ...checkTextSpacingClipping(win, elements, issueCounter),
    ...checkLiveMediaCaptions(win, elements, issueCounter),
  ];
}
