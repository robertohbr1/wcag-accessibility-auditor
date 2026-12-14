import { JSDOM } from 'jsdom';
import { describe, expect, it, vi } from 'vitest';
import {
  auditAttachmentBuffer,
  discoverAttachmentLinks,
} from '../src/analyzers/attachment-audit-orchestrator';
import { deduplicateMultipageIssues } from '../src/analyzers/template-deduplicator';
import { createStoredZipBuffer, readZipEntries } from '../src/analyzers/zip-reader';
import { buildAuditEvidenceZip } from '../src/exporters/evidence-bundle-exporter';
import { AuditReport } from '../src/types/audit';
import { ScreenCurtainController } from '../src/ui/screen-curtain';
import { crawlSiteUrls } from '../scripts/url-crawler';

function makeMinimalDocxBuffer(text: string): Uint8Array {
  return createStoredZipBuffer({
    '[Content_Types].xml':
      '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"></Types>',
    'word/document.xml': `<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>${text}</w:t></w:r></w:p></w:body></w:document>`,
    'docProps/core.xml':
      '<?xml version="1.0"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties"><dc:title xmlns:dc="http://purl.org/dc/elements/1.1/">Edital</dc:title></cp:coreProperties>',
  });
}

function makeFakeReport(
  url: string,
  selectors: Array<{ ruleId: string; selector: string }>,
): AuditReport {
  return {
    url,
    pageTitle: `Página ${url}`,
    documentLang: 'pt-BR',
    auditedAtIso: '2026-12-14T10:00:00.000Z',
    summary: {
      totalIssues: selectors.length,
      errorCount: selectors.length,
      warningCount: 0,
      keyboardIssuesCount: 0,
      contrastIssuesCount: 0,
      screenReaderIssuesCount: selectors.length,
      totalFocusableElements: 4,
      totalContrastChecks: 2,
      passedContrastChecks: 2,
      totalScreenReaderItems: 2,
      meetsMinimumWcagAPlusContrast: false,
      accessibilityScore: { score: 80, grade: 'B', errorPenalty: 20, warningPenalty: 0 },
    },
    issues: selectors.map((item, idx) => ({
      id: `i-${idx}`,
      ruleId: item.ruleId,
      wcagCriterion: '1.1.1 Conteúdo Não Textual',
      wcagLevel: 'A',
      category: 'screen-reader',
      severity: 'error',
      title: `Falha ${item.ruleId}`,
      description: 'Descrição',
      recommendation: 'Correção',
      selector: item.selector,
      snippet: '<img>',
    })),
    keyboardStops: [],
    contrastMeasurements: [],
    screenReaderItems: [],
  };
}

describe('v7.0 workflows: Template Deduplication, Attachments, Evidence ZIP & Screen Curtain Speech', () => {
  it('deduplicates repeated header/nav/footer issues across pages while keeping main findings separate', () => {
    const pages = [
      {
        url: 'https://portal.gov.br/a',
        report: makeFakeReport('https://portal.gov.br/a', [
          { ruleId: 'img-alt-missing', selector: 'header > img.logo' },
          { ruleId: 'link-missing-name', selector: 'main > a:nth-child(2).cta' },
        ]),
      },
      {
        url: 'https://portal.gov.br/b',
        report: makeFakeReport('https://portal.gov.br/b', [
          { ruleId: 'img-alt-missing', selector: 'header > img.logo' },
        ]),
      },
      {
        url: 'https://portal.gov.br/c',
        report: makeFakeReport('https://portal.gov.br/c', [
          { ruleId: 'img-alt-missing', selector: 'header > img.logo' },
        ]),
      },
    ];

    const dedup = deduplicateMultipageIssues(pages);
    expect(dedup.totalRawIssues).toBe(4);
    expect(dedup.uniqueTemplateClustersCount).toBe(1);
    expect(dedup.deduplicatedTemplateOccurrences).toBe(3);
    expect(dedup.pageSpecificIssuesCount).toBe(1);
    expect(dedup.deduplicationSavingsPercent).toBeGreaterThanOrEqual(50);
    expect(dedup.templateFindings[0].affectedPagesCount).toBe(3);
    expect(dedup.templateFindings[0].region).toBe('header');
    expect(dedup.templateFindings[0].impactStatement).toContain('3 página(s)');
  });

  it('discovers attachment links and routes DOCX, PDF, and WebVTT during crawling', async () => {
    const dom = new JSDOM(
      `<html lang="pt-BR"><body>
        <a href="/docs/edital.docx">Edital</a>
        <a href="/media/legenda.vtt">Legenda</a>
        <a href="/contato">Contato</a>
      </body></html>`,
      { url: 'https://portal.gov.br/' },
    );
    const links = discoverAttachmentLinks(dom.window.document, 'https://portal.gov.br/');
    dom.window.close();

    expect(links.map((l) => l.kind)).toEqual(['docx', 'vtt']);

    const vttRes = auditAttachmentBuffer(
      'https://portal.gov.br/media/legenda.vtt',
      new TextEncoder().encode('WEBVTT\n\n00:00:00.000 --> 00:00:02.000\n[Música] Olá mundo.\n'),
    );
    expect(vttRes.kind).toBe('vtt');
    expect(vttRes.score).toBeGreaterThanOrEqual(70);

    const crawl = await crawlSiteUrls('https://portal.gov.br/', {
      maxPages: 2,
      maxDepth: 1,
      includeAttachments: true,
      maxAttachments: 3,
      fetcher: async (url) => {
        if (url === 'https://portal.gov.br/servicos') {
          return {
            statusCode: 200,
            html: '<html lang="pt-BR"><head><title>Serviços</title></head><body><header><img src="/logo.png"></header><main><h1>Serviços</h1></main></body></html>',
          };
        }
        return {
          statusCode: 200,
          html: '<html lang="pt-BR"><head><title>Início</title></head><body><header><img src="/logo.png"></header><main><h1>Início</h1><a href="/servicos">Serviços</a><a href="/edital.docx">Edital DOCX</a></main></body></html>',
        };
      },
      attachmentFetcher: async () => ({
        bytes: makeMinimalDocxBuffer('Texto do edital sem estilos de título.'),
      }),
    });

    expect(crawl.totalPages).toBe(2);
    expect(crawl.templateDeduplication?.templateFindings.length).toBeGreaterThanOrEqual(1);
    expect(crawl.attachments).toHaveLength(1);
    expect(crawl.attachments![0].kind).toBe('docx');
  });

  it('builds a complete ZIP evidence bundle readable by readZipEntries', () => {
    const report = makeFakeReport('https://portal.gov.br', [
      { ruleId: 'img-alt-missing', selector: 'img.hero' },
    ]);
    const zipBytes = buildAuditEvidenceZip(report, {
      productName: 'Portal Transparência',
      auditorName: 'QA Acessibilidade',
      extraFiles: { 'notas.txt': 'Evidência complementar' },
    });

    const entries = readZipEntries(zipBytes);
    const names = Array.from(entries.keys());

    expect(names).toContain('manifest.json');
    expect(names).toContain('relatorio.html');
    expect(names).toContain('relatorio.json');
    expect(names).toContain('relatorio.csv');
    expect(names).toContain('relatorio.sarif');
    expect(names).toContain('vpat-2.5.md');
    expect(names).toContain('relatorio.earl.jsonld');
    expect(names).toContain('checklist-manual.json');
    expect(names).toContain('notas.txt');

    const manifestText = new TextDecoder().decode(entries.get('manifest.json')!);
    expect(manifestText).toContain('"schemaVersion": "7.0.0"');
    expect(manifestText).toContain('Portal Transparência');
  });

  it('speaks announcements in ScreenCurtainController when speechSynthesis toggle is enabled and cancels on close', () => {
    const dom = new JSDOM(`
      <!doctype html>
      <html lang="pt-BR">
        <body>
          <main><button id="save-btn" type="button">Salvar Cadastro</button></main>
        </body>
      </html>
    `);

    try {
      const speak = vi.fn();
      const cancel = vi.fn();
      class MockUtterance {
        public text: string;
        public lang = '';
        constructor(t: string) {
          this.text = t;
        }
      }

      const winAny = dom.window as unknown as Record<string, unknown>;
      winAny.speechSynthesis = { speak, cancel };
      winAny.SpeechSynthesisUtterance = MockUtterance;

      const host = dom.window.document.createElement('div');
      dom.window.document.body.appendChild(host);
      const shadow = host.attachShadow({ mode: 'open' });

      const controller = new ScreenCurtainController(
        dom.window.document,
        dom.window as unknown as Window,
        shadow,
      );
      controller.setEnabled(true);
      expect(speak).not.toHaveBeenCalled();

      controller.setSpeechEnabled(true);
      expect(speak).toHaveBeenCalledTimes(1);

      const btn = dom.window.document.getElementById('save-btn')!;
      btn.dispatchEvent(new dom.window.FocusEvent('focusin', { bubbles: true }));
      expect(speak).toHaveBeenCalledTimes(2);
      const lastUtterance = speak.mock.calls[1][0] as MockUtterance;
      expect(lastUtterance.text).toContain('Salvar Cadastro');
      expect(lastUtterance.lang).toBe('pt-BR');

      controller.setEnabled(false);
      expect(cancel).toHaveBeenCalled();
    } finally {
      dom.window.close();
    }
  });
});
