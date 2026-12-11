import { describe, expect, it } from 'vitest';
import { auditPdfBuffer } from '../src/analyzers/pdf-accessibility-analyzer';

describe('pdf-accessibility-analyzer', () => {
  it('passes all checks for a well-structured tagged PDF/UA buffer', () => {
    const accessiblePdf = [
      '%PDF-1.7',
      '1 0 obj << /Type /Catalog /Lang (pt-BR) /MarkInfo << /Marked true >> /StructTreeRoot 2 0 R /ViewerPreferences << /DisplayDocTitle true >> /Outlines 3 0 R >> endobj',
      '2 0 obj << /Type /StructTreeRoot /K [ << /S /Figure /Alt (Logo institucional) >> ] >> endobj',
      '4 0 obj << /Type /Pages /Count 6 >> endobj',
      '5 0 obj << /Title (Relatorio Anual 2026) >> endobj',
      '6 0 obj << /Font << /F1 7 0 R >> >> BT (Texto pesquisavel) Tj ET endobj',
      '<x:xmpmeta><pdfuaid:part>1</pdfuaid:part></x:xmpmeta>',
      '%%EOF',
    ].join('\n');

    const report = auditPdfBuffer(Buffer.from(accessiblePdf, 'latin1'), 'acessivel.pdf');
    expect(report.pdfVersion).toBe('1.7');
    expect(report.isTagged).toBe(true);
    expect(report.isPdfUaCandidate).toBe(true);
    expect(report.documentLang).toBe('pt-BR');
    expect(report.documentTitle).toBe('Relatorio Anual 2026');
    expect(report.pageCount).toBe(6);
    expect(report.issues).toHaveLength(0);
    expect(report.score.score).toBe(100);
  });

  it('detects untagged scanned PDF missing lang, title, PDF/UA, figure alt, outlines, and locked permissions', () => {
    const brokenPdf = [
      '%PDF-1.5',
      '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
      '2 0 obj << /Type /Pages /Count 8 >> endobj',
      '3 0 obj << /Subtype /Image /Width 800 /Height 600 >> endobj',
      '4 0 obj << /S /Figure >> endobj',
      '5 0 obj << /Encrypt 6 0 R /P -3904 >> endobj',
      '%%EOF',
    ].join('\n');

    const report = auditPdfBuffer(Buffer.from(brokenPdf, 'latin1'), 'escaneado.pdf');
    const ruleIds = new Set(report.issues.map((i) => i.ruleId));

    expect(ruleIds.has('pdf-untagged-structure')).toBe(true);
    expect(ruleIds.has('pdf-lang-missing')).toBe(true);
    expect(ruleIds.has('pdf-title-missing')).toBe(true);
    expect(ruleIds.has('pdf-ua-identifier-missing')).toBe(true);
    expect(ruleIds.has('pdf-figure-alt-missing')).toBe(true);
    expect(ruleIds.has('pdf-scanned-no-text-layer')).toBe(true);
    expect(ruleIds.has('pdf-bookmarks-missing')).toBe(true);
    expect(ruleIds.has('pdf-accessibility-permission-blocked')).toBe(true);
    expect(report.score.grade).toBe('F');
  });

  it('throws descriptive error for non-PDF input', () => {
    expect(() => auditPdfBuffer(Buffer.from('<html>not pdf</html>', 'utf8'), 'fake.pdf')).toThrow(
      /Invalid PDF header/,
    );
  });
});
