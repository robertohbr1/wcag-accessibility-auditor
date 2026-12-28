import { triggerBinaryDownload, triggerReportDownload } from '../exporters/report-basic-exporters';
import type { AuditIssue, AuditReport, BoundingBox } from '../types/audit';

export interface AnnotatedIssueMarker {
  index: number;
  id: string;
  selector: string;
  title: string;
  severity: AuditIssue['severity'];
  wcagCriterion: string;
  box: BoundingBox;
}

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function truncate(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > maxLen ? `${clean.slice(0, maxLen - 1)}…` : clean;
}

/**
 * Gera um mapa visual anotado completo em SVG com todos os marcadores numerados (`1..N`)
 * posicionados proporcionalmente à página e legenda alinhada 1:1 com a lista de problemas.
 */
export function buildAnnotatedPageMapSvg(
  report: AuditReport,
  issues: AuditIssue[] = report.issues,
  viewport: { width: number; height: number } = { width: 1280, height: 800 },
): string {
  const pageW = Math.max(viewport.width || 1280, 640);
  const maxBoxBottom = issues.reduce((acc, i) => Math.max(acc, i.box?.bottom ?? 0), 0);
  const pageH = Math.max(viewport.height || 800, maxBoxBottom + 60);

  const mapW = 540;
  const scale = mapW / pageW;
  const mapH = Math.min(900, Math.max(360, Math.round(pageH * scale)));
  const legendW = 460;
  const totalW = mapW + legendW + 60;
  const visibleMarkers = issues.slice(0, 40);
  const legendItemH = 26;
  const legendH = 72 + Math.max(1, visibleMarkers.length) * legendItemH;
  const totalH = Math.max(mapH + 80, legendH + 40);

  const markerRects: string[] = [];
  const legendRows: string[] = [];

  visibleMarkers.forEach((issue, idx) => {
    const num = idx + 1;
    const isError = issue.severity === 'error';
    const color = isError ? '#dc2626' : '#d97706';
    const bg = isError ? 'rgba(220,38,38,0.14)' : 'rgba(217,119,6,0.14)';

    if (issue.box && (issue.box.width > 0 || issue.box.height > 0)) {
      const rx = Math.round(24 + Math.max(0, Math.min(pageW - 12, issue.box.left)) * scale);
      const ry = Math.round(54 + Math.max(0, Math.min(pageH - 12, issue.box.top)) * scale);
      const rw = Math.max(14, Math.min(mapW - (rx - 24), Math.round(issue.box.width * scale)));
      const rh = Math.max(12, Math.min(mapH - (ry - 54), Math.round(issue.box.height * scale)));
      markerRects.push(
        `<rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" rx="3" fill="${bg}" stroke="${color}" stroke-width="2"/>` +
          `<circle cx="${rx}" cy="${ry}" r="10" fill="${color}"/>` +
          `<text x="${rx}" y="${ry + 4}" text-anchor="middle" font-family="system-ui,Segoe UI,sans-serif" font-size="10" font-weight="800" fill="#fff">${num}</text>`,
      );
    }

    const ly = 78 + idx * legendItemH;
    const title = truncate(`${issue.title} (${issue.selector})`, 54);
    legendRows.push(
      `<circle cx="${mapW + 52}" cy="${ly - 4}" r="9" fill="${color}"/>` +
        `<text x="${mapW + 52}" y="${ly}" text-anchor="middle" font-family="system-ui,Segoe UI,sans-serif" font-size="9" font-weight="800" fill="#fff">${num}</text>` +
        `<text x="${mapW + 68}" y="${ly}" font-family="system-ui,Segoe UI,sans-serif" font-size="11" fill="#0f172a">${escapeXml(title)}</text>`,
    );
  });

  const score = report.summary.accessibilityScore?.score;
  const subtitle = truncate(
    `${report.pageTitle || report.url} · Nota WCAG: ${score !== undefined ? `${score}/100` : 'N/A'} · ${issues.length} ocorrência(s)`,
    96,
  );

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${totalH}" viewBox="0 0 ${totalW} ${totalH}">` +
    `<rect width="${totalW}" height="${totalH}" fill="#f8fafc"/>` +
    `<text x="24" y="26" font-family="system-ui,Segoe UI,sans-serif" font-size="16" font-weight="800" fill="#0f172a">Mapa Anotado de Acessibilidade</text>` +
    `<text x="24" y="44" font-family="system-ui,Segoe UI,sans-serif" font-size="11" fill="#475569">${escapeXml(subtitle)}</text>` +
    `<rect x="24" y="54" width="${mapW}" height="${mapH}" rx="6" fill="#ffffff" stroke="#94a3b8" stroke-width="1.5"/>` +
    `<rect x="24" y="54" width="${mapW}" height="${Math.min(mapH, Math.round((viewport.height || 800) * scale))}" fill="rgba(59,130,246,0.04)" stroke="#93c5fd" stroke-dasharray="4 3"/>` +
    markerRects.join('') +
    `<text x="${mapW + 42}" y="54" font-family="system-ui,Segoe UI,sans-serif" font-size="13" font-weight="800" fill="#0f172a">Legenda numerada (${visibleMarkers.length}/${issues.length})</text>` +
    legendRows.join('') +
    `</svg>`
  );
}

/**
 * Exporta o mapa anotado da página inteira em PNG (via Canvas no navegador) ou SVG como fallback seguro.
 */
export async function exportAnnotatedPageScreenshot(
  doc: Document,
  report: AuditReport,
  issues: AuditIssue[] = report.issues,
): Promise<{ format: 'png' | 'svg'; filename: string }> {
  const win = doc.defaultView;
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  const svg = buildAnnotatedPageMapSvg(report, issues, {
    width: win?.innerWidth || 1280,
    height: win?.innerHeight || 800,
  });

  if (typeof doc.createElement === 'function' && typeof Image !== 'undefined') {
    try {
      const canvas = doc.createElement('canvas');
      const wMatch = svg.match(/width="(\d+)"/);
      const hMatch = svg.match(/height="(\d+)"/);
      const w = Number(wMatch?.[1] ?? 1060);
      const h = Number(hMatch?.[1] ?? 640);
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        try {
          await new Promise<void>((resolve, reject) => {
            const img = new Image();
            img.onload = () => {
              ctx.drawImage(img, 0, 0);
              resolve();
            };
            img.onerror = () => reject(new Error('Falha ao rasterizar SVG.'));
            img.src = url;
          });
          const pngBlob = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob((b) => resolve(b), 'image/png'),
          );
          if (pngBlob) {
            const bytes = new Uint8Array(await pngBlob.arrayBuffer());
            const filename = `mapa-anotado-acessibilidade-${stamp}.png`;
            triggerBinaryDownload(filename, bytes, 'image/png', doc);
            return { format: 'png', filename };
          }
        } finally {
          URL.revokeObjectURL(url);
        }
      }
    } catch {
      // Fallback para download SVG
    }
  }

  const filename = `mapa-anotado-acessibilidade-${stamp}.svg`;
  triggerReportDownload(filename, svg, 'image/svg+xml;charset=utf-8', doc);
  return { format: 'svg', filename };
}
