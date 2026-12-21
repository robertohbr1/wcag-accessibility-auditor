import {
  auditAttachmentBuffer,
  discoverAttachmentLinks,
} from '../analyzers/attachment-audit-orchestrator';
import type { AttachmentAuditResult, AttachmentKind } from '../types/audit';

export interface DiscoveredAttachmentItem {
  url: string;
  kind: AttachmentKind;
  fileName: string;
  cliCommand: string;
}

export interface DiscoveredMediaElement {
  tagName: 'video' | 'audio';
  src: string;
  hasControls: boolean;
  hasCaptionTrack: boolean;
  trackUrls: string[];
}

export interface DiscoveredPageAttachments {
  baseUrl: string;
  attachments: DiscoveredAttachmentItem[];
  mediaElements: DiscoveredMediaElement[];
}

export interface AttachmentBrowserAuditItem extends DiscoveredAttachmentItem {
  status: 'audited' | 'blocked';
  result?: AttachmentAuditResult;
  error?: string;
}

export interface PageAttachmentsAuditSummary {
  baseUrl: string;
  auditedAtIso: string;
  items: AttachmentBrowserAuditItem[];
  mediaElements: DiscoveredMediaElement[];
  totalErrors: number;
  totalWarnings: number;
  blockedCount: number;
  mediaMissingCaptionsCount: number;
}

const DEFAULT_MAX_ATTACHMENT_BYTES = 15 * 1024 * 1024;

function extractFileNameFromUrl(url: string): string {
  try {
    const parsed = new URL(url, 'https://local.portal');
    return parsed.pathname.split('/').filter(Boolean).pop() || url;
  } catch {
    return url.split('/').pop() || url;
  }
}

/**
 * Monta o comando CLI sugerido para auditar localmente um anexo bloqueado por CORS/tamanho.
 */
export function buildAttachmentCliHint(item: {
  url: string;
  kind: AttachmentKind;
  fileName: string;
}): string {
  if (item.kind === 'pdf') {
    return `npm run audit:pdf -- "${item.fileName}"`;
  }
  if (item.kind === 'docx' || item.kind === 'xlsx' || item.kind === 'pptx') {
    return `npm run audit:office -- "${item.fileName}"`;
  }
  return `npm run audit:captions -- "${item.fileName}"`;
}

/**
 * Descobre links de anexos (`.pdf`, `.docx`, `.xlsx`, `.pptx`, `.vtt`, `.srt`) e elementos
 * `<video>`/`<audio>` com seus respectivos status de controle e faixas de legenda.
 */
export function discoverPageAttachmentsAndMedia(
  doc: Document,
  baseUrl: string,
): DiscoveredPageAttachments {
  const rawLinks = discoverAttachmentLinks(doc, baseUrl);
  const attachments: DiscoveredAttachmentItem[] = rawLinks.map((entry) => {
    const fileName = extractFileNameFromUrl(entry.url);
    return {
      url: entry.url,
      kind: entry.kind,
      fileName,
      cliCommand: buildAttachmentCliHint({ url: entry.url, kind: entry.kind, fileName }),
    };
  });

  const mediaElements: DiscoveredMediaElement[] = [];
  for (const el of Array.from(doc.querySelectorAll('video, audio'))) {
    const tagName = el.tagName.toLowerCase() === 'video' ? 'video' : 'audio';
    const directSrc = el.getAttribute('src')?.trim() || '';
    const sourceChildSrc = el.querySelector('source[src]')?.getAttribute('src')?.trim() || '';
    const tracks = Array.from(el.querySelectorAll('track'));
    const trackUrls = tracks.map((t) => t.getAttribute('src')?.trim() || '').filter(Boolean);
    const hasCaptionTrack = tracks.some((t) => {
      const kind = (t.getAttribute('kind') || '').toLowerCase();
      return kind === 'captions' || kind === 'subtitles';
    });
    mediaElements.push({
      tagName,
      src: directSrc || sourceChildSrc || '(embed/stream)',
      hasControls: el.hasAttribute('controls'),
      hasCaptionTrack,
      trackUrls,
    });
  }

  return {
    baseUrl,
    attachments,
    mediaElements,
  };
}

/**
 * Audita no navegador todos os anexos descobertos usando `fetch` + `auditAttachmentBuffer`.
 * Falhas de CORS, HTTP ou limite de tamanho viram `status: 'blocked'` com comando CLI sugerido.
 */
export async function auditDiscoveredAttachmentsInBrowser(
  discovered: DiscoveredPageAttachments,
  options?: { fetcher?: typeof fetch; maxBytes?: number },
): Promise<PageAttachmentsAuditSummary> {
  const fetcher = options?.fetcher ?? fetch;
  const maxBytes = options?.maxBytes ?? DEFAULT_MAX_ATTACHMENT_BYTES;
  const items: AttachmentBrowserAuditItem[] = [];
  let totalErrors = 0;
  let totalWarnings = 0;
  let blockedCount = 0;

  for (const attachment of discovered.attachments) {
    try {
      const response = await fetcher(attachment.url);
      if (!response.ok) {
        blockedCount += 1;
        items.push({
          ...attachment,
          status: 'blocked',
          error: `HTTP ${response.status} ao baixar o anexo.`,
        });
        continue;
      }

      const contentLengthHeader = response.headers?.get?.('content-length');
      const declaredSize = contentLengthHeader ? Number.parseInt(contentLengthHeader, 10) : 0;
      if (Number.isFinite(declaredSize) && declaredSize > maxBytes) {
        blockedCount += 1;
        items.push({
          ...attachment,
          status: 'blocked',
          error: `Arquivo excede o limite de ${(maxBytes / (1024 * 1024)).toFixed(0)} MB para análise no navegador.`,
        });
        continue;
      }

      const buffer = await response.arrayBuffer();
      if (buffer.byteLength > maxBytes) {
        blockedCount += 1;
        items.push({
          ...attachment,
          status: 'blocked',
          error: `Arquivo excede o limite de ${(maxBytes / (1024 * 1024)).toFixed(0)} MB para análise no navegador.`,
        });
        continue;
      }

      const contentType = response.headers?.get?.('content-type') || undefined;
      const result = auditAttachmentBuffer(
        attachment.url,
        new Uint8Array(buffer),
        attachment.kind,
        contentType,
      );
      totalErrors += result.errorCount;
      totalWarnings += result.warningCount;
      items.push({
        ...attachment,
        status: 'audited',
        result,
      });
    } catch (err) {
      blockedCount += 1;
      const message = err instanceof Error ? err.message : String(err);
      items.push({
        ...attachment,
        status: 'blocked',
        error: `Bloqueado (CORS/rede): ${message}`,
      });
    }
  }

  const mediaMissingCaptionsCount = discovered.mediaElements.filter(
    (m) => m.tagName === 'video' && !m.hasCaptionTrack,
  ).length;

  return {
    baseUrl: discovered.baseUrl,
    auditedAtIso: new Date().toISOString(),
    items,
    mediaElements: discovered.mediaElements,
    totalErrors,
    totalWarnings,
    blockedCount,
    mediaMissingCaptionsCount,
  };
}
