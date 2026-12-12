import { deflateRawSync } from 'node:zlib';
import { beforeEach, describe, expect, it } from 'vitest';
import { auditHtmlEmail } from '../src/analyzers/email-accessibility-analyzer';
import { auditOfficeDocumentBuffer } from '../src/analyzers/office-document-analyzer';
import { createStoredZipBuffer, inflateRawDeflate } from '../src/analyzers/zip-reader';

describe('Office OOXML (DOCX/XLSX/PPTX) & HTML Email Accessibility Analyzers (v4.0)', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = '';
  });

  it('decompresses RFC 1951 DEFLATE streams compatible with node:zlib deflateRawSync', () => {
    const sample =
      'Texto XML OOXML repetido para testar compressão Huffman dinâmica e estática! '.repeat(25);
    const compressed = new Uint8Array(deflateRawSync(Buffer.from(sample, 'utf8')));
    const inflated = inflateRawDeflate(compressed);
    expect(new TextDecoder('utf-8').decode(inflated)).toBe(sample);
  });

  it('audits DOCX, PPTX, and XLSX packages and flags missing accessibility metadata and structure', () => {
    const badDocx = createStoredZipBuffer({
      'docProps/core.xml': '<cp:coreProperties></cp:coreProperties>',
      'word/document.xml': `
        <w:document>
          <w:body>
            <w:p><w:r><w:t>P1</w:t></w:r></w:p>
            <w:p><w:r><w:t>P2</w:t></w:r></w:p>
            <w:p><w:r><w:t>P3</w:t></w:r></w:p>
            <w:p><w:r><w:t>P4</w:t></w:r></w:p>
            <wp:docPr id="1" name="Picture 1"/>
            <w:tbl><w:tr><w:tc><w:p><w:r><w:t>Col 1</w:t></w:r></w:p></w:tc></w:tr></w:tbl>
            <w:hyperlink><w:r><w:t>Clique aqui</w:t></w:r></w:hyperlink>
          </w:body>
        </w:document>
      `,
    });

    const docxReport = auditOfficeDocumentBuffer(badDocx, 'edital.docx');
    const docxRules = new Set(docxReport.issues.map((i) => i.ruleId));
    expect(docxReport.format).toBe('docx');
    expect(docxRules.has('office-title-missing')).toBe(true);
    expect(docxRules.has('office-lang-missing')).toBe(true);
    expect(docxRules.has('office-image-alt-missing')).toBe(true);
    expect(docxRules.has('office-docx-headings-missing')).toBe(true);
    expect(docxRules.has('office-docx-table-header-missing')).toBe(true);
    expect(docxRules.has('office-generic-link-text')).toBe(true);

    const badPptx = createStoredZipBuffer({
      'docProps/core.xml':
        '<cp:coreProperties><dc:title>Apresentação</dc:title></cp:coreProperties>',
      'ppt/presentation.xml': '<p:presentation lang="pt-BR"></p:presentation>',
      'ppt/slides/slide1.xml':
        '<p:sld><p:cSld><p:spTree><p:cNvPr id="2" name="Img"/></p:spTree></p:cSld></p:sld>',
    });
    const pptxReport = auditOfficeDocumentBuffer(badPptx, 'slides.pptx');
    const pptxRules = new Set(pptxReport.issues.map((i) => i.ruleId));
    expect(pptxRules.has('office-pptx-slide-title-missing')).toBe(true);
    expect(pptxRules.has('office-image-alt-missing')).toBe(true);

    const goodXlsx = createStoredZipBuffer({
      'docProps/core.xml':
        '<cp:coreProperties><dc:title>Receitas 2026</dc:title><dc:language>pt-BR</dc:language></cp:coreProperties>',
      'xl/workbook.xml':
        '<workbook><sheets><sheet name="Receitas Mensais" sheetId="1"/></sheets></workbook>',
      'xl/worksheets/sheet1.xml': '<worksheet><sheetData><row r="1"/></sheetData></worksheet>',
    });
    const xlsxOk = auditOfficeDocumentBuffer(goodXlsx, 'receitas.xlsx');
    expect(xlsxOk.issues).toHaveLength(0);
    expect(xlsxOk.score.grade).toBe('A');
  });

  it('audits HTML emails for layout tables without presentation role, missing lang/dir, image fallback dimensions, and typography', () => {
    document.documentElement.removeAttribute('lang');
    document.documentElement.removeAttribute('dir');
    document.title = '';
    document.body.innerHTML = `
      <table width="600">
        <tr>
          <td>
            <img src="https://cdn.exemplo/banner.png">
            <p style="font-size: 11px; line-height: 1.1; text-align: justify;">Texto curto.</p>
          </td>
        </tr>
      </table>
    `;

    const report = auditHtmlEmail(document, window, 'newsletter.html');
    const rules = new Set(report.issues.map((i) => i.ruleId));
    expect(rules.has('email-lang-or-dir-missing')).toBe(true);
    expect(rules.has('email-title-missing')).toBe(true);
    expect(rules.has('email-layout-table-missing-role')).toBe(true);
    expect(rules.has('email-image-alt-or-dimensions-missing')).toBe(true);
    expect(rules.has('email-small-font-or-tight-line-height')).toBe(true);
    expect(rules.has('email-justified-text')).toBe(true);
    expect(rules.has('email-image-only-low-text')).toBe(true);
  });
});
