import { AttachmentAuditResult, AttachmentKind } from '../types/audit';
import { auditCaptionTrack } from './caption-track-validator';
import { auditOfficeDocumentBuffer } from './office-document-analyzer';
import { auditPdfBuffer } from './pdf-accessibility-analyzer';

const ATTACHMENT_EXT_RE = /\.(pdf|docx|xlsx|pptx|vtt|srt)(?:[?#].*)?$/i;

function inferAttachmentKind(url: string, contentType?: string): AttachmentKind | null {
  const extMatch = url.match(ATTACHMENT_EXT_RE);
  if (extMatch) {
    return extMatch[1].toLowerCase() as AttachmentKind;
  }
  const ct = (contentType || '').toLowerCase();
  if (ct.includes('application/pdf')) return 'pdf';
  if (ct.includes('wordprocessingml')) return 'docx';
  if (ct.includes('spreadsheetml')) return 'xlsx';
  if (ct.includes('presentationml')) return 'pptx';
  if (ct.includes('text/vtt')) return 'vtt';
  if (ct.includes('application/x-subrip')) return 'srt';
  return null;
}

function extractFileName(url: string): string {
  try {
    const parsed = new URL(url, 'https://local.portal');
    const seg = parsed.pathname.split('/').filter(Boolean).pop();
    return seg || url;
  } catch {
    return url.split('/').pop() || url;
  }
}

/**
 * Descobre links de documentos anexos (`.pdf`, `.docx`, `.xlsx`, `.pptx`) e faixas de legenda (`.vtt`, `.srt`) em uma página.
 */
export function discoverAttachmentLinks(
  doc: Document,
  baseUrl: string,
): Array<{ url: string; kind: AttachmentKind }> {
  const discovered = new Map<string, AttachmentKind>();

  const candidates = Array.from(doc.querySelectorAll('a[href], track[src]'));
  for (const node of candidates) {
    const raw = (node.getAttribute('href') || node.getAttribute('src') || '').trim();
    if (!raw || raw.startsWith('#') || /^(mailto:|tel:|javascript:|data:)/i.test(raw)) {
      continue;
    }
    const kind = inferAttachmentKind(raw);
    if (!kind) {
      continue;
    }
    try {
      const resolved = new URL(raw, baseUrl);
      if (resolved.protocol === 'http:' || resolved.protocol === 'https:') {
        resolved.hash = '';
        discovered.set(resolved.href, kind);
      }
    } catch {
      // Ignora URL malformada
    }
  }

  return Array.from(discovered.entries()).map(([url, kind]) => ({ url, kind }));
}

/**
 * Audita o buffer binário/textual de um anexo descoberto roteando para PDF/UA, Office OOXML ou WebVTT/SRT.
 */
export function auditAttachmentBuffer(
  url: string,
  bytes: Uint8Array,
  kindHint?: AttachmentKind,
  contentType?: string,
): AttachmentAuditResult {
  const kind = kindHint ?? inferAttachmentKind(url, contentType);
  if (!kind) {
    throw new Error(`Formato de anexo não suportado para "${url}".`);
  }
  const fileName = extractFileName(url);

  if (kind === 'pdf') {
    const rep = auditPdfBuffer(bytes, fileName);
    const errorCount = rep.issues.filter((i) => i.severity === 'error').length;
    return {
      url,
      kind,
      fileName,
      byteLength: bytes.byteLength,
      score: rep.score.score,
      grade: rep.score.grade,
      errorCount,
      warningCount: rep.issues.length - errorCount,
      issues: rep.issues,
    };
  }

  if (kind === 'docx' || kind === 'xlsx' || kind === 'pptx') {
    const rep = auditOfficeDocumentBuffer(bytes, fileName);
    const errorCount = rep.issues.filter((i) => i.severity === 'error').length;
    return {
      url,
      kind,
      fileName,
      byteLength: bytes.byteLength,
      score: rep.score.score,
      grade: rep.score.grade,
      errorCount,
      warningCount: rep.issues.length - errorCount,
      issues: rep.issues,
    };
  }

  const text = new TextDecoder('utf-8').decode(bytes);
  const rep = auditCaptionTrack(text, fileName);
  const errorCount = rep.issues.filter((i) => i.severity === 'error').length;
  return {
    url,
    kind,
    fileName,
    byteLength: bytes.byteLength,
    score: rep.score.score,
    grade: rep.score.grade,
    errorCount,
    warningCount: rep.issues.length - errorCount,
    issues: rep.issues,
  };
}
