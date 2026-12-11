import { deflateSync, inflateSync } from 'node:zlib';
import {
  VisualDiffStateResult,
  VisualRegressionReport,
  VisualRegressionStateName,
} from '../types/audit';
import {
  comparePixelBuffers,
  PixelCompareOptions,
  PixelCompareResult,
  RgbaImageBuffer,
} from './visual-regression';

export interface PngCompareResult extends PixelCompareResult {
  diffPng?: Uint8Array;
}

export interface VisualStateComparisonInput {
  state: VisualRegressionStateName;
  baselinePng?: Uint8Array;
  currentPng?: Uint8Array;
  baselinePath?: string;
  currentPath?: string;
  diffPath?: string;
}

const PNG_SIGNATURE = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]);

const CRC32_TABLE: Uint32Array = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function computeCrc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function writeUint32Be(target: Uint8Array, offset: number, value: number): void {
  target[offset] = (value >>> 24) & 0xff;
  target[offset + 1] = (value >>> 16) & 0xff;
  target[offset + 2] = (value >>> 8) & 0xff;
  target[offset + 3] = value & 0xff;
}

function readUint32Be(source: Uint8Array, offset: number): number {
  return (
    ((source[offset] << 24) |
      (source[offset + 1] << 16) |
      (source[offset + 2] << 8) |
      source[offset + 3]) >>>
    0
  );
}

function makePngChunk(type: string, payload: Uint8Array): Uint8Array {
  const chunk = new Uint8Array(12 + payload.length);
  writeUint32Be(chunk, 0, payload.length);
  chunk[4] = type.charCodeAt(0);
  chunk[5] = type.charCodeAt(1);
  chunk[6] = type.charCodeAt(2);
  chunk[7] = type.charCodeAt(3);
  chunk.set(payload, 8);
  const crc = computeCrc32(chunk.subarray(4, 8 + payload.length));
  writeUint32Be(chunk, 8 + payload.length, crc);
  return chunk;
}

/**
 * Codifica um buffer RGBA (`width * height * 4` bytes) em um arquivo PNG padrão (8-bit RGBA).
 */
export function encodeRgbaToPng(image: RgbaImageBuffer): Uint8Array {
  const { width, height, data } = image;
  if (width <= 0 || height <= 0 || data.length !== width * height * 4) {
    throw new Error(`Invalid RGBA buffer dimensions (${width}x${height}, ${data.length} bytes).`);
  }

  const ihdr = new Uint8Array(13);
  writeUint32Be(ihdr, 0, width);
  writeUint32Be(ihdr, 4, height);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const rawScanlines = new Uint8Array(height * (stride + 1));
  for (let y = 0; y < height; y += 1) {
    const destOffset = y * (stride + 1);
    rawScanlines[destOffset] = 0;
    rawScanlines.set(data.subarray(y * stride, (y + 1) * stride), destOffset + 1);
  }

  const compressed = new Uint8Array(deflateSync(rawScanlines));
  const ihdrChunk = makePngChunk('IHDR', ihdr);
  const idatChunk = makePngChunk('IDAT', compressed);
  const iendChunk = makePngChunk('IEND', new Uint8Array(0));

  const out = new Uint8Array(
    PNG_SIGNATURE.length + ihdrChunk.length + idatChunk.length + iendChunk.length,
  );
  let pos = 0;
  out.set(PNG_SIGNATURE, pos);
  pos += PNG_SIGNATURE.length;
  out.set(ihdrChunk, pos);
  pos += ihdrChunk.length;
  out.set(idatChunk, pos);
  pos += idatChunk.length;
  out.set(iendChunk, pos);
  return out;
}

function paethPredictor(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) {
    return a;
  }
  if (pb <= pc) {
    return b;
  }
  return c;
}

/**
 * Decodifica um PNG não-entrelaçado de 8 bits (RGB ou RGBA) para buffer RGBA bruto.
 */
export function decodePngToRgba(pngBytes: Uint8Array): RgbaImageBuffer {
  if (pngBytes.length < 33) {
    throw new Error('Invalid PNG buffer: payload too short.');
  }
  for (let i = 0; i < PNG_SIGNATURE.length; i += 1) {
    if (pngBytes[i] !== PNG_SIGNATURE[i]) {
      throw new Error('Invalid PNG signature.');
    }
  }

  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  const idatChunks: Uint8Array[] = [];

  while (offset + 8 <= pngBytes.length) {
    const length = readUint32Be(pngBytes, offset);
    const type = String.fromCharCode(
      pngBytes[offset + 4],
      pngBytes[offset + 5],
      pngBytes[offset + 6],
      pngBytes[offset + 7],
    );
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd + 4 > pngBytes.length) {
      throw new Error(`Corrupted PNG chunk "${type}".`);
    }
    const payload = pngBytes.subarray(dataStart, dataEnd);

    if (type === 'IHDR') {
      width = readUint32Be(payload, 0);
      height = readUint32Be(payload, 4);
      bitDepth = payload[8];
      colorType = payload[9];
      const interlace = payload[12];
      if (bitDepth !== 8 || (colorType !== 2 && colorType !== 6) || interlace !== 0) {
        throw new Error(
          `Unsupported PNG format (bitDepth=${bitDepth}, colorType=${colorType}, interlace=${interlace}). Expected 8-bit non-interlaced RGB or RGBA.`,
        );
      }
    } else if (type === 'IDAT') {
      idatChunks.push(payload);
    } else if (type === 'IEND') {
      break;
    }

    offset = dataEnd + 4;
  }

  if (width <= 0 || height <= 0 || idatChunks.length === 0) {
    throw new Error('Incomplete PNG image: missing IHDR or IDAT chunks.');
  }

  const totalIdatLen = idatChunks.reduce((sum, c) => sum + c.length, 0);
  const mergedIdat = new Uint8Array(totalIdatLen);
  let idatPos = 0;
  for (const c of idatChunks) {
    mergedIdat.set(c, idatPos);
    idatPos += c.length;
  }

  const decompressed = new Uint8Array(inflateSync(mergedIdat));
  const bpp = colorType === 6 ? 4 : 3;
  const stride = width * bpp;
  if (decompressed.length < height * (stride + 1)) {
    throw new Error('Corrupted PNG image: decompressed scanline data shorter than expected.');
  }

  const unfiltered = new Uint8Array(height * stride);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (stride + 1);
    const filterType = decompressed[rowStart];
    const outRow = y * stride;
    const prevRow = (y - 1) * stride;

    for (let x = 0; x < stride; x += 1) {
      const rawByte = decompressed[rowStart + 1 + x];
      const left = x >= bpp ? unfiltered[outRow + x - bpp] : 0;
      const up = y > 0 ? unfiltered[prevRow + x] : 0;
      const upLeft = y > 0 && x >= bpp ? unfiltered[prevRow + x - bpp] : 0;

      let recon: number;
      if (filterType === 0) {
        recon = rawByte;
      } else if (filterType === 1) {
        recon = (rawByte + left) & 0xff;
      } else if (filterType === 2) {
        recon = (rawByte + up) & 0xff;
      } else if (filterType === 3) {
        recon = (rawByte + ((left + up) >> 1)) & 0xff;
      } else if (filterType === 4) {
        recon = (rawByte + paethPredictor(left, up, upLeft)) & 0xff;
      } else {
        throw new Error(`Unsupported PNG scanline filter type ${filterType}.`);
      }
      unfiltered[outRow + x] = recon;
    }
  }

  if (bpp === 4) {
    return { width, height, data: unfiltered };
  }

  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0, j = 0; i < unfiltered.length; i += 3, j += 4) {
    rgba[j] = unfiltered[i];
    rgba[j + 1] = unfiltered[i + 1];
    rgba[j + 2] = unfiltered[i + 2];
    rgba[j + 3] = 255;
  }
  return { width, height, data: rgba };
}

/**
 * Decodifica dois arquivos PNG e realiza diff visual pixel a pixel.
 */
export function comparePngBuffers(
  baselinePng: Uint8Array,
  currentPng: Uint8Array,
  options: PixelCompareOptions = {},
): PngCompareResult {
  const baseImg = decodePngToRgba(baselinePng);
  const currImg = decodePngToRgba(currentPng);
  const comparison = comparePixelBuffers(baseImg, currImg, options);
  const diffPng = comparison.diffImage ? encodeRgbaToPng(comparison.diffImage) : undefined;
  return {
    ...comparison,
    ...(diffPng ? { diffPng } : {}),
  };
}

/**
 * Avalia um conjunto de estados visuais (`default`, `focus-ring`, `zoom-200`, `reflow-400-320px`, `text-spacing-1412`)
 * comparando suas capturas PNG contra um limiar máximo de diferença (`maxDiffRatio`).
 */
export function evaluateVisualRegression(
  inputs: VisualStateComparisonInput[],
  maxDiffRatio = 0.01,
): { report: VisualRegressionReport; diffPngByState: Map<VisualRegressionStateName, Uint8Array> } {
  const states: VisualDiffStateResult[] = [];
  const diffPngByState = new Map<VisualRegressionStateName, Uint8Array>();

  for (const input of inputs) {
    if (!input.baselinePng || !input.currentPng) {
      states.push({
        state: input.state,
        passed: false,
        width: 0,
        height: 0,
        totalPixels: 0,
        diffPixelCount: 0,
        diffRatio: 1,
        reason: !input.baselinePng
          ? `Baseline PNG ausente para o estado "${input.state}".`
          : `Captura atual PNG ausente para o estado "${input.state}".`,
        ...(input.baselinePath ? { baselinePath: input.baselinePath } : {}),
        ...(input.currentPath ? { currentPath: input.currentPath } : {}),
      });
      continue;
    }

    const cmp = comparePngBuffers(input.baselinePng, input.currentPng, {
      generateDiffImage: true,
    });
    if (cmp.diffPng) {
      diffPngByState.set(input.state, cmp.diffPng);
    }

    const passed = !cmp.dimensionMismatch && cmp.diffRatio <= maxDiffRatio;
    states.push({
      state: input.state,
      passed,
      width: cmp.width,
      height: cmp.height,
      totalPixels: cmp.totalPixels,
      diffPixelCount: cmp.diffPixelCount,
      diffRatio: cmp.diffRatio,
      ...(cmp.dimensionMismatch
        ? { reason: 'Dimensões da imagem mudaram entre baseline e captura atual.' }
        : !passed
          ? {
              reason: `Diferença visual de ${(cmp.diffRatio * 100).toFixed(2)}% excede o limite de ${(maxDiffRatio * 100).toFixed(2)}%.`,
            }
          : {}),
      ...(input.baselinePath ? { baselinePath: input.baselinePath } : {}),
      ...(input.currentPath ? { currentPath: input.currentPath } : {}),
      ...(input.diffPath && cmp.diffPng ? { diffPath: input.diffPath } : {}),
    });
  }

  const failedStatesCount = states.filter((s) => !s.passed).length;
  return {
    report: {
      passed: failedStatesCount === 0,
      maxDiffRatio,
      states,
      failedStatesCount,
    },
    diffPngByState,
  };
}
