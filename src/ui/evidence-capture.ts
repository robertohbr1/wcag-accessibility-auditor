import { AuditIssue } from '../types/audit';

const SAFE_DATA_URL_PATTERN = /^data:image\/(png|jpeg|webp|svg\+xml);base64,([A-Za-z0-9+/=]+)$/;

/**
 * Valida que uma evidência visual em `data:` URL é uma imagem base64 segura (PNG, JPEG, WebP ou SVG).
 */
export function isSafeEvidenceImageDataUrl(raw: string | undefined): raw is string {
  if (!raw) {
    return false;
  }
  return SAFE_DATA_URL_PATTERN.test(raw.trim());
}

/**
 * Decodifica uma `data:image/...;base64,...` válida em bytes e extensão de arquivo compatível com Browser e Node.
 */
export function decodeEvidenceDataUrl(dataUrl: string): { ext: string; bytes: Uint8Array } | null {
  const match = SAFE_DATA_URL_PATTERN.exec(dataUrl.trim());
  if (!match) {
    return null;
  }
  const mimeSubtype = match[1];
  const base64Payload = match[2];
  const ext = mimeSubtype === 'svg+xml' ? 'svg' : mimeSubtype === 'jpeg' ? 'jpg' : mimeSubtype;

  if (typeof globalThis.atob === 'function') {
    const binary = globalThis.atob(base64Payload);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return { ext, bytes };
  }

  const nodeBuffer = (
    globalThis as unknown as {
      Buffer?: { from: (data: string, encoding: string) => Uint8Array };
    }
  ).Buffer;
  if (nodeBuffer) {
    return { ext, bytes: new Uint8Array(nodeBuffer.from(base64Payload, 'base64')) };
  }
  return null;
}

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function encodeUtf8Base64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  if (typeof globalThis.btoa === 'function') {
    let binary = '';
    for (let i = 0; i < bytes.length; i += 1) {
      binary += String.fromCharCode(bytes[i]);
    }
    return globalThis.btoa(binary);
  }
  const nodeBuffer = (
    globalThis as unknown as {
      Buffer?: { from: (data: Uint8Array) => { toString: (encoding: string) => string } };
    }
  ).Buffer;
  if (nodeBuffer) {
    return nodeBuffer.from(bytes).toString('base64');
  }
  throw new Error('Base64 encoder unavailable in current runtime environment.');
}

function truncateLine(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > maxLen ? `${clean.slice(0, maxLen - 1)}…` : clean;
}

/**
 * Gera um cartão de evidência visual anotado em SVG (`data:image/svg+xml;base64,...`)
 * contendo severidade, critério WCAG, título, seletor, snippet e cor sugerida quando houver.
 */
export function buildAnnotatedEvidenceSvgDataUrl(issue: AuditIssue, pageUrl: string): string {
  const isError = issue.severity === 'error';
  const accent = isError ? '#dc2626' : '#d97706';
  const badgeBg = isError ? '#fee2e2' : '#fef3c7';
  const badgeFg = isError ? '#991b1b' : '#92400e';
  const badgeLabel = isError ? 'ERRO' : 'AVISO';
  const title = truncateLine(issue.title, 72);
  const criterion = truncateLine(`${issue.wcagCriterion} (${issue.wcagLevel})`, 66);
  const selector = truncateLine(issue.selector, 84);
  const snippet = truncateLine(issue.snippet || issue.description, 88);
  const urlLine = truncateLine(pageUrl || '(página local)', 76);
  const stamp = new Date().toISOString().slice(0, 19).replace('T', ' ');

  const swatchXml =
    issue.suggestedColorHex && /^#[0-9a-fA-F]{3,8}$/.test(issue.suggestedColorHex)
      ? `<rect x="44" y="218" width="16" height="16" rx="3" fill="${escapeXml(issue.suggestedColorHex)}" stroke="#334155"/>` +
        `<text x="68" y="231" font-family="system-ui,Segoe UI,sans-serif" font-size="12" font-weight="700" fill="#0f172a">Cor sugerida: ${escapeXml(issue.suggestedColorHex)}</text>`
      : '';

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="760" height="290" viewBox="0 0 760 290">` +
    `<rect width="760" height="290" rx="10" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2"/>` +
    `<rect x="0" y="0" width="12" height="290" rx="4" fill="${accent}"/>` +
    `<rect x="28" y="22" width="66" height="24" rx="12" fill="${badgeBg}"/>` +
    `<text x="61" y="38" text-anchor="middle" font-family="system-ui,Segoe UI,sans-serif" font-size="11" font-weight="800" fill="${badgeFg}">${badgeLabel}</text>` +
    `<text x="108" y="38" font-family="system-ui,Segoe UI,sans-serif" font-size="13" font-weight="700" fill="#334155">${escapeXml(criterion)}</text>` +
    `<text x="28" y="76" font-family="system-ui,Segoe UI,sans-serif" font-size="18" font-weight="800" fill="#0f172a">${escapeXml(title)}</text>` +
    `<text x="28" y="106" font-family="system-ui,Segoe UI,sans-serif" font-size="12" font-weight="700" fill="#475569">Seletor CSS</text>` +
    `<rect x="28" y="114" width="704" height="32" rx="6" fill="#e2e8f0"/>` +
    `<text x="40" y="135" font-family="Consolas,monospace" font-size="12" fill="#0f172a">${escapeXml(selector)}</text>` +
    `<text x="28" y="168" font-family="system-ui,Segoe UI,sans-serif" font-size="12" font-weight="700" fill="#475569">Trecho capturado</text>` +
    `<rect x="28" y="176" width="704" height="32" rx="6" fill="#fff" stroke="#cbd5e1"/>` +
    `<text x="40" y="197" font-family="Consolas,monospace" font-size="11" fill="#1e293b">${escapeXml(snippet)}</text>` +
    swatchXml +
    `<line x1="28" y1="248" x2="732" y2="248" stroke="#cbd5e1"/>` +
    `<text x="28" y="270" font-family="system-ui,Segoe UI,sans-serif" font-size="11" fill="#475569">${escapeXml(urlLine)}</text>` +
    `<text x="732" y="270" text-anchor="end" font-family="system-ui,Segoe UI,sans-serif" font-size="11" fill="#64748b">${escapeXml(stamp)} UTC</text>` +
    `</svg>`;

  return `data:image/svg+xml;base64,${encodeUtf8Base64(svg)}`;
}
