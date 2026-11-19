import { collectAuditableElements, getOwnerWindow } from '../dom/dom-traverser';
import { isInsideAuditorHost } from '../dom/element-inspector';
import { RgbaColor } from '../types/audit';

/**
 * Resultado da amostragem de uma imagem de fundo CSS (`background-image: url(...)`).
 * `unreadable` cobre imagens cross-origin (canvas "tainted"), falhas de carga e timeout.
 */
export type BackgroundImageSample =
  { status: 'sampled'; color: RgbaColor } | { status: 'unreadable'; reason: string };

export type BackgroundImageLookup = (imageUrl: string) => BackgroundImageSample | undefined;

const CSS_URL_PATTERN = /url\(\s*(['"]?)(.*?)\1\s*\)/g;
const MAX_SAMPLE_EDGE_PX = 64;

/**
 * Extrai as URLs declaradas em `background-image`, na ordem de pintura (primeira = camada superior).
 */
export function extractBackgroundImageUrls(backgroundImage: string): string[] {
  if (!backgroundImage || backgroundImage === 'none') {
    return [];
  }
  return Array.from(backgroundImage.matchAll(CSS_URL_PATTERN))
    .map((match) => match[2].trim())
    .filter((rawUrl) => rawUrl.length > 0);
}

/**
 * Normaliza URLs relativas para absolutas, garantindo que coleta e consulta usem a mesma chave.
 */
export function normalizeImageUrl(rawUrl: string, baseUri: string): string {
  try {
    return new URL(rawUrl, baseUri).href;
  } catch {
    return rawUrl;
  }
}

/**
 * Média dos pixels ponderada pelo alfa, para que áreas transparentes não "clareiem" a cor estimada.
 */
export function averagePixelColor(pixels: Uint8ClampedArray): RgbaColor | null {
  let weightedR = 0;
  let weightedG = 0;
  let weightedB = 0;
  let alphaSum = 0;
  const pixelCount = pixels.length / 4;

  for (let i = 0; i < pixels.length; i += 4) {
    const alpha = pixels[i + 3] / 255;
    weightedR += pixels[i] * alpha;
    weightedG += pixels[i + 1] * alpha;
    weightedB += pixels[i + 2] * alpha;
    alphaSum += alpha;
  }

  if (pixelCount === 0 || alphaSum === 0) {
    return null;
  }
  return {
    r: weightedR / alphaSum,
    g: weightedG / alphaSum,
    b: weightedB / alphaSum,
    a: alphaSum / pixelCount,
  };
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`Timeout after ${timeoutMs}ms loading "${label}".`)),
      timeoutMs,
    );
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

function isCrossOriginHttpUrl(imageUrl: string, win: Window): boolean {
  try {
    const parsed = new URL(imageUrl, win.location?.href || undefined);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    return Boolean(win.location?.origin && parsed.origin !== win.location.origin);
  } catch {
    return false;
  }
}

async function sampleImageColor(
  imageUrl: string,
  doc: Document,
  win: Window,
  timeoutMs: number,
): Promise<BackgroundImageSample> {
  try {
    const img = doc.createElement('img');
    // Só envia crossOrigin="anonymous" em URLs externas para não quebrar cookies em intranets de mesma origem
    if (isCrossOriginHttpUrl(imageUrl, win)) {
      img.crossOrigin = 'anonymous';
    }
    img.src = imageUrl;
    await withTimeout(img.decode(), timeoutMs, imageUrl);

    if (img.naturalWidth <= 0 || img.naturalHeight <= 0) {
      return { status: 'unreadable', reason: 'Imagem sem dimensões intrínsecas.' };
    }

    const scale = Math.min(1, MAX_SAMPLE_EDGE_PX / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = doc.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      return { status: 'unreadable', reason: 'Canvas 2D indisponível.' };
    }
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    // getImageData lança SecurityError quando a imagem é cross-origin sem CORS
    const color = averagePixelColor(ctx.getImageData(0, 0, canvas.width, canvas.height).data);
    if (!color) {
      return { status: 'unreadable', reason: 'Imagem totalmente transparente.' };
    }
    return { status: 'sampled', color };
  } catch (error: unknown) {
    return {
      status: 'unreadable',
      reason: error instanceof Error ? error.message : String(error),
    };
  }
}

function collectStyleUrlsFromElement(
  element: Element,
  win: Window,
  baseUri: string,
  uniqueUrls: Set<string>,
  supportsPseudo: boolean,
): void {
  const style = getOwnerWindow(element, win).getComputedStyle(element);
  for (const rawUrl of extractBackgroundImageUrls(style.backgroundImage)) {
    uniqueUrls.add(normalizeImageUrl(rawUrl, baseUri));
  }
  if (!supportsPseudo) {
    return;
  }
  for (const pseudo of ['::before', '::after'] as const) {
    const ps = getOwnerWindow(element, win).getComputedStyle(element, pseudo);
    if (!ps.content || ps.content === 'none' || ps.content === 'normal') {
      continue;
    }
    for (const rawUrl of extractBackgroundImageUrls(ps.backgroundImage)) {
      uniqueUrls.add(normalizeImageUrl(rawUrl, baseUri));
    }
  }
}

/**
 * Carrega e amostra (de forma assíncrona) todas as imagens de fundo da página antes da auditoria,
 * pois o cálculo de contraste é síncrono e o CSS não informa a cor de uma imagem `url()`.
 */
export async function preloadBackgroundImageSamples(
  doc: Document,
  win: Window,
  timeoutMs = 3000,
): Promise<BackgroundImageLookup> {
  const uniqueUrls = new Set<string>();
  const baseUri = doc.baseURI || win.location?.href || '';
  const supportsPseudo = !(win.navigator?.userAgent || '').includes('jsdom');
  const elements = collectAuditableElements(doc);

  for (const element of [doc.documentElement, doc.body, ...elements]) {
    if (!element || isInsideAuditorHost(element)) {
      continue;
    }
    const elementBaseUri = element.ownerDocument?.baseURI || baseUri;
    collectStyleUrlsFromElement(element, win, elementBaseUri, uniqueUrls, supportsPseudo);
  }

  const samples = new Map<string, BackgroundImageSample>();
  await Promise.all(
    Array.from(uniqueUrls).map(async (imageUrl) => {
      samples.set(imageUrl, await sampleImageColor(imageUrl, doc, win, timeoutMs));
    }),
  );

  return (imageUrl: string) => samples.get(normalizeImageUrl(imageUrl, baseUri));
}
