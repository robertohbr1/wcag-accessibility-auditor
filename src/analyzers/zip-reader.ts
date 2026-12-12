const MAX_UNCOMPRESSED_BYTES = 25 * 1024 * 1024;
const MAX_ZIP_ENTRIES = 4096;

const LENGTH_BASE = [
  3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131,
  163, 195, 227, 258,
];
const LENGTH_EXTRA = [
  0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0,
];
const DIST_BASE = [
  1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049,
  3073, 4097, 6145, 8193, 12289, 16385, 24577,
];
const DIST_EXTRA = [
  0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13,
];
const CL_ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

interface HuffmanTable {
  maxBits: number;
  counts: Int32Array;
  symbols: Int32Array;
}

function buildHuffmanTable(lengths: number[]): HuffmanTable {
  const maxBits = 15;
  const counts = new Int32Array(maxBits + 1);
  for (const len of lengths) {
    if (len > 0) {
      counts[len] += 1;
    }
  }

  const offsets = new Int32Array(maxBits + 1);
  let left = 1;
  for (let len = 1; len <= maxBits; len += 1) {
    left = (left << 1) - counts[len];
    if (left < 0) {
      throw new Error('Corrupted DEFLATE Huffman table (oversubscribed).');
    }
    offsets[len] = offsets[len - 1] + counts[len - 1];
  }

  const symbols = new Int32Array(lengths.length);
  for (let sym = 0; sym < lengths.length; sym += 1) {
    const len = lengths[sym];
    if (len > 0) {
      symbols[offsets[len]] = sym;
      offsets[len] += 1;
    }
  }

  return { maxBits, counts, symbols };
}

class BitReader {
  private readonly src: Uint8Array;
  private bytePos = 0;
  private bitBuf = 0;
  private bitCnt = 0;

  constructor(src: Uint8Array) {
    this.src = src;
  }

  public readBits(count: number): number {
    while (this.bitCnt < count) {
      if (this.bytePos >= this.src.length) {
        throw new Error('Unexpected end of compressed DEFLATE stream.');
      }
      this.bitBuf |= this.src[this.bytePos] << this.bitCnt;
      this.bytePos += 1;
      this.bitCnt += 8;
    }
    const val = this.bitBuf & ((1 << count) - 1);
    this.bitBuf >>>= count;
    this.bitCnt -= count;
    return val;
  }

  public alignToByte(): void {
    this.bitBuf = 0;
    this.bitCnt = 0;
  }

  public readUint16LEAligned(): number {
    this.alignToByte();
    if (this.bytePos + 2 > this.src.length) {
      throw new Error('Unexpected end of uncompressed DEFLATE block.');
    }
    const val = this.src[this.bytePos] | (this.src[this.bytePos + 1] << 8);
    this.bytePos += 2;
    return val;
  }

  public readBytesAligned(len: number): Uint8Array {
    this.alignToByte();
    if (this.bytePos + len > this.src.length) {
      throw new Error('Unexpected end of stored DEFLATE block payload.');
    }
    const slice = this.src.subarray(this.bytePos, this.bytePos + len);
    this.bytePos += len;
    return slice;
  }

  public decodeSymbol(table: HuffmanTable): number {
    let code = 0;
    let first = 0;
    let index = 0;
    for (let len = 1; len <= table.maxBits; len += 1) {
      code |= this.readBits(1);
      const count = table.counts[len];
      if (code - count < first) {
        return table.symbols[index + (code - first)];
      }
      index += count;
      first = (first + count) << 1;
      code <<= 1;
    }
    throw new Error('Invalid symbol encountered in DEFLATE Huffman stream.');
  }
}

function getFixedHuffmanTables(): { litTable: HuffmanTable; distTable: HuffmanTable } {
  const litLengths = new Array<number>(288);
  for (let i = 0; i <= 143; i += 1) litLengths[i] = 8;
  for (let i = 144; i <= 255; i += 1) litLengths[i] = 9;
  for (let i = 256; i <= 279; i += 1) litLengths[i] = 7;
  for (let i = 280; i <= 287; i += 1) litLengths[i] = 8;
  const distLengths = new Array<number>(32).fill(5);
  return {
    litTable: buildHuffmanTable(litLengths),
    distTable: buildHuffmanTable(distLengths),
  };
}

/**
 * Descomprime fluxo RFC 1951 DEFLATE bruto (usado no método 8 de arquivos ZIP/OOXML)
 * em TypeScript puro, sem depender de `node:zlib` para compatibilidade com browser e Node.
 */
export function inflateRawDeflate(compressed: Uint8Array, expectedSize?: number): Uint8Array {
  if (expectedSize !== undefined && expectedSize > MAX_UNCOMPRESSED_BYTES) {
    throw new Error(`ZIP entry exceeds safety limit of ${MAX_UNCOMPRESSED_BYTES} bytes.`);
  }

  const reader = new BitReader(compressed);
  const out: number[] = [];
  let isFinal = 0;

  do {
    isFinal = reader.readBits(1);
    const blockType = reader.readBits(2);

    if (blockType === 0) {
      const len = reader.readUint16LEAligned();
      const nlen = reader.readUint16LEAligned();
      if ((len ^ 0xffff) !== nlen) {
        throw new Error('Corrupted stored DEFLATE block length check.');
      }
      const chunk = reader.readBytesAligned(len);
      if (out.length + chunk.length > MAX_UNCOMPRESSED_BYTES) {
        throw new Error(`ZIP entry exceeds safety limit of ${MAX_UNCOMPRESSED_BYTES} bytes.`);
      }
      for (let i = 0; i < chunk.length; i += 1) {
        out.push(chunk[i]);
      }
      continue;
    }

    if (blockType !== 1 && blockType !== 2) {
      throw new Error(`Unsupported DEFLATE block type: ${blockType}.`);
    }

    let litTable: HuffmanTable;
    let distTable: HuffmanTable;

    if (blockType === 1) {
      const fixed = getFixedHuffmanTables();
      litTable = fixed.litTable;
      distTable = fixed.distTable;
    } else {
      const hlit = reader.readBits(5) + 257;
      const hdist = reader.readBits(5) + 1;
      const hclen = reader.readBits(4) + 4;
      const clLengths = new Array<number>(19).fill(0);
      for (let i = 0; i < hclen; i += 1) {
        clLengths[CL_ORDER[i]] = reader.readBits(3);
      }
      const clTable = buildHuffmanTable(clLengths);
      const totalCodes = hlit + hdist;
      const lengths = new Array<number>(totalCodes).fill(0);
      let idx = 0;
      while (idx < totalCodes) {
        const sym = reader.decodeSymbol(clTable);
        if (sym < 16) {
          lengths[idx] = sym;
          idx += 1;
        } else {
          let repeat = 0;
          let value = 0;
          if (sym === 16) {
            if (idx === 0) {
              throw new Error('Invalid DEFLATE repeat code at index 0.');
            }
            value = lengths[idx - 1];
            repeat = 3 + reader.readBits(2);
          } else if (sym === 17) {
            repeat = 3 + reader.readBits(3);
          } else {
            repeat = 11 + reader.readBits(7);
          }
          for (let r = 0; r < repeat && idx < totalCodes; r += 1) {
            lengths[idx] = value;
            idx += 1;
          }
        }
      }
      litTable = buildHuffmanTable(lengths.slice(0, hlit));
      distTable = buildHuffmanTable(lengths.slice(hlit));
    }

    while (true) {
      const sym = reader.decodeSymbol(litTable);
      if (sym < 256) {
        if (out.length + 1 > MAX_UNCOMPRESSED_BYTES) {
          throw new Error(`ZIP entry exceeds safety limit of ${MAX_UNCOMPRESSED_BYTES} bytes.`);
        }
        out.push(sym);
      } else if (sym === 256) {
        break;
      } else {
        const lenIdx = sym - 257;
        if (lenIdx < 0 || lenIdx >= LENGTH_BASE.length) {
          throw new Error(`Invalid DEFLATE length symbol: ${sym}.`);
        }
        const length = LENGTH_BASE[lenIdx] + reader.readBits(LENGTH_EXTRA[lenIdx]);
        const distSym = reader.decodeSymbol(distTable);
        if (distSym < 0 || distSym >= DIST_BASE.length) {
          throw new Error(`Invalid DEFLATE distance symbol: ${distSym}.`);
        }
        const distance = DIST_BASE[distSym] + reader.readBits(DIST_EXTRA[distSym]);
        if (distance > out.length) {
          throw new Error('DEFLATE back-reference points before start of output.');
        }
        if (out.length + length > MAX_UNCOMPRESSED_BYTES) {
          throw new Error(`ZIP entry exceeds safety limit of ${MAX_UNCOMPRESSED_BYTES} bytes.`);
        }
        for (let k = 0; k < length; k += 1) {
          out.push(out[out.length - distance]);
        }
      }
    }
  } while (isFinal === 0);

  return new Uint8Array(out);
}

function readUint16LE(bytes: Uint8Array, offset: number): number {
  return bytes[offset] | (bytes[offset + 1] << 8);
}

function readUint32LE(bytes: Uint8Array, offset: number): number {
  return (
    (bytes[offset] |
      (bytes[offset + 1] << 8) |
      (bytes[offset + 2] << 16) |
      (bytes[offset + 3] << 24)) >>>
    0
  );
}

function isSafeArchiveEntryPath(path: string): boolean {
  if (!path || path.startsWith('/') || path.startsWith('\\')) {
    return false;
  }
  return !path.split(/[/\\]/).some((segment) => segment === '..');
}

export interface ReadZipOptions {
  inflateRaw?: (compressed: Uint8Array) => Uint8Array;
}

/**
 * Extrai entradas de um arquivo ZIP/OOXML (`DOCX`, `XLSX`, `PPTX`) suportando método `0` (stored)
 * e método `8` (deflate), com proteção contra path traversal e limites de tamanho.
 */
export function readZipEntries(
  bytes: Uint8Array,
  options: ReadZipOptions = {},
): Map<string, Uint8Array> {
  if (!bytes || bytes.byteLength < 22) {
    throw new Error('Invalid ZIP buffer: smaller than minimum 22-byte EOCD record.');
  }

  let eocdOffset = -1;
  const searchStart = Math.max(0, bytes.byteLength - 65557);
  for (let i = bytes.byteLength - 22; i >= searchStart; i -= 1) {
    if (
      bytes[i] === 0x50 &&
      bytes[i + 1] === 0x4b &&
      bytes[i + 2] === 0x05 &&
      bytes[i + 3] === 0x06
    ) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    throw new Error('Invalid ZIP buffer: End of Central Directory (EOCD) signature not found.');
  }

  const totalEntries = readUint16LE(bytes, eocdOffset + 10);
  const centralDirSize = readUint32LE(bytes, eocdOffset + 12);
  const centralDirOffset = readUint32LE(bytes, eocdOffset + 16);

  if (totalEntries > MAX_ZIP_ENTRIES) {
    throw new Error(`ZIP entry count (${totalEntries}) exceeds limit (${MAX_ZIP_ENTRIES}).`);
  }
  if (centralDirOffset + centralDirSize > bytes.byteLength) {
    throw new Error('Corrupted ZIP Central Directory offset/size.');
  }

  const entries = new Map<string, Uint8Array>();
  const utf8Decoder = new TextDecoder('utf-8');
  let cursor = centralDirOffset;
  let totalUncompressed = 0;

  for (let idx = 0; idx < totalEntries; idx += 1) {
    if (cursor + 46 > bytes.byteLength || readUint32LE(bytes, cursor) !== 0x02014b50) {
      throw new Error(`Corrupted Central Directory entry at index ${idx}.`);
    }

    const compressionMethod = readUint16LE(bytes, cursor + 10);
    const compressedSize = readUint32LE(bytes, cursor + 20);
    const uncompressedSize = readUint32LE(bytes, cursor + 24);
    const nameLen = readUint16LE(bytes, cursor + 28);
    const extraLen = readUint16LE(bytes, cursor + 30);
    const commentLen = readUint16LE(bytes, cursor + 32);
    const localHeaderOffset = readUint32LE(bytes, cursor + 42);

    const entryName = utf8Decoder.decode(bytes.subarray(cursor + 46, cursor + 46 + nameLen));
    cursor += 46 + nameLen + extraLen + commentLen;

    if (!isSafeArchiveEntryPath(entryName) || entryName.endsWith('/')) {
      continue;
    }

    if (
      localHeaderOffset + 30 > bytes.byteLength ||
      readUint32LE(bytes, localHeaderOffset) !== 0x04034b50
    ) {
      throw new Error(`Corrupted Local File Header for "${entryName}".`);
    }

    const localNameLen = readUint16LE(bytes, localHeaderOffset + 26);
    const localExtraLen = readUint16LE(bytes, localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const dataEnd = dataStart + compressedSize;
    if (dataEnd > bytes.byteLength) {
      throw new Error(`Truncated ZIP payload for "${entryName}".`);
    }

    totalUncompressed += uncompressedSize;
    if (totalUncompressed > MAX_UNCOMPRESSED_BYTES) {
      throw new Error(
        `Archive exceeds total uncompressed safety limit (${MAX_UNCOMPRESSED_BYTES} bytes).`,
      );
    }

    const compressedSlice = bytes.subarray(dataStart, dataEnd);
    let payload: Uint8Array;
    if (compressionMethod === 0) {
      payload = compressedSlice.slice();
    } else if (compressionMethod === 8) {
      payload = options.inflateRaw
        ? options.inflateRaw(compressedSlice)
        : inflateRawDeflate(compressedSlice, uncompressedSize);
    } else {
      throw new Error(
        `Unsupported ZIP compression method ${compressionMethod} for "${entryName}".`,
      );
    }

    entries.set(entryName, payload);
  }

  return entries;
}

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc ^= bytes[i];
    for (let bit = 0; bit < 8; bit += 1) {
      const mask = -(crc & 1);
      crc = (crc >>> 1) ^ (0xedb88320 & mask);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function writeUint16LE(target: Uint8Array, offset: number, value: number): void {
  target[offset] = value & 0xff;
  target[offset + 1] = (value >>> 8) & 0xff;
}

function writeUint32LE(target: Uint8Array, offset: number, value: number): void {
  target[offset] = value & 0xff;
  target[offset + 1] = (value >>> 8) & 0xff;
  target[offset + 2] = (value >>> 16) & 0xff;
  target[offset + 3] = (value >>> 24) & 0xff;
}

/**
 * Empacota entradas de texto/binárias em um buffer ZIP válido (método stored),
 * útil para testes e geração de pacotes OOXML determinísticos.
 */
export function createStoredZipBuffer(entries: Record<string, string | Uint8Array>): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;
  let entryCount = 0;

  for (const [name, rawVal] of Object.entries(entries)) {
    const nameBytes = encoder.encode(name);
    const dataBytes = typeof rawVal === 'string' ? encoder.encode(rawVal) : rawVal;
    const checksum = crc32(dataBytes);

    const local = new Uint8Array(30 + nameBytes.length + dataBytes.length);
    writeUint32LE(local, 0, 0x04034b50);
    writeUint16LE(local, 4, 20);
    writeUint16LE(local, 6, 0x0800);
    writeUint16LE(local, 8, 0);
    writeUint32LE(local, 14, checksum);
    writeUint32LE(local, 18, dataBytes.length);
    writeUint32LE(local, 22, dataBytes.length);
    writeUint16LE(local, 26, nameBytes.length);
    writeUint16LE(local, 28, 0);
    local.set(nameBytes, 30);
    local.set(dataBytes, 30 + nameBytes.length);
    localParts.push(local);

    const central = new Uint8Array(46 + nameBytes.length);
    writeUint32LE(central, 0, 0x02014b50);
    writeUint16LE(central, 4, 20);
    writeUint16LE(central, 6, 20);
    writeUint16LE(central, 8, 0x0800);
    writeUint16LE(central, 10, 0);
    writeUint32LE(central, 16, checksum);
    writeUint32LE(central, 20, dataBytes.length);
    writeUint32LE(central, 24, dataBytes.length);
    writeUint16LE(central, 28, nameBytes.length);
    writeUint32LE(central, 42, offset);
    central.set(nameBytes, 46);
    centralParts.push(central);

    offset += local.length;
    entryCount += 1;
  }

  const centralSize = centralParts.reduce((acc, part) => acc + part.length, 0);
  const eocd = new Uint8Array(22);
  writeUint32LE(eocd, 0, 0x06054b50);
  writeUint16LE(eocd, 8, entryCount);
  writeUint16LE(eocd, 10, entryCount);
  writeUint32LE(eocd, 12, centralSize);
  writeUint32LE(eocd, 16, offset);

  const out = new Uint8Array(offset + centralSize + eocd.length);
  let pos = 0;
  for (const part of localParts) {
    out.set(part, pos);
    pos += part.length;
  }
  for (const part of centralParts) {
    out.set(part, pos);
    pos += part.length;
  }
  out.set(eocd, pos);
  return out;
}
