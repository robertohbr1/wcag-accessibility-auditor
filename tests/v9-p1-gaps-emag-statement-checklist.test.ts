import { describe, expect, it } from 'vitest';
import { runAccessibilityAudit } from '../src/analyzers/audit-runner';
import { buildMatrixDrivenManualChecklist } from '../src/analyzers/manual-checklist';
import { readZipEntries } from '../src/analyzers/zip-reader';
import {
  generateAccessibilityStatementHtml,
  generateAccessibilityStatementMarkdown,
} from '../src/exporters/accessibility-statement-exporter';
import { buildAuditEvidenceZip } from '../src/exporters/evidence-bundle-exporter';

describe('v9.0 P1: WCAG 1.4.12, 1.2.4, 2.4.6/3.3.4 strengthened, eMAG bar, statement & matrix checklist', () => {
  it('detects text-spacing clipping risk (1.4.12), live media missing captions (1.2.4), generic numbered headings/labels (2.4.6) and transactional actions (3.3.4)', () => {
    document.documentElement.setAttribute('lang', 'pt-BR');
    document.head.innerHTML = '<title>Teste P1</title>';
    document.body.innerHTML = `
      <main>
        <h1>Portal de Serviços</h1>
        <p id="clipped-box" style="height: 20px; font-size: 16px; overflow: hidden;">Texto que pode cortar com espaçamento</p>
        <video id="live-vid" src="https://cdn.exemplo.gov.br/evento/live.m3u8" data-live="true" controls></video>
        <iframe id="live-yt" src="https://www.youtube.com/live/abc123" title="Transmissão ao vivo"></iframe>
        <h2>Campo 1</h2>
        <h3>Dados</h3>
        <form>
          <label for="f1">Informações</label>
          <input id="f1" type="text">
          <button type="submit">Protocolar requerimento</button>
          <button type="button">Pagar guia</button>
        </form>
      </main>
    `;

    const report = runAccessibilityAudit(document, window);
    const ruleIds = new Set(report.issues.map((i) => i.ruleId));

    expect(ruleIds.has('text-spacing-content-clipped')).toBe(true);
    expect(ruleIds.has('live-media-missing-captions')).toBe(true);
    expect(ruleIds.has('heading-or-label-not-descriptive')).toBe(true);
    expect(ruleIds.has('destructive-action-missing-confirmation')).toBe(true);

    const liveIssues = report.issues.filter((i) => i.ruleId === 'live-media-missing-captions');
    expect(liveIssues.length).toBeGreaterThanOrEqual(2);
  });

  it('does not flag live media with captions track or nearby CC control', () => {
    document.documentElement.setAttribute('lang', 'pt-BR');
    document.head.innerHTML = '<title>Live Acessível</title>';
    document.body.innerHTML = `
      <main>
        <h1>Evento</h1>
        <div>
          <video src="https://cdn.exemplo.gov.br/evento/stream.m3u8" controls>
            <track kind="captions" src="live.vtt" srclang="pt-BR" label="Português" default>
          </video>
        </div>
        <div>
          <iframe src="https://www.youtube.com/live/xyz" title="Live com CC"></iframe>
          <button type="button">Ativar legendas (CC)</button>
        </div>
      </main>
    `;

    const report = runAccessibilityAudit(document, window);
    expect(report.issues.some((i) => i.ruleId === 'live-media-missing-captions')).toBe(false);
  });

  it('enforces eMAG access bar only under emag-3.1 profile and validates accesskey 1-4 targets', () => {
    document.documentElement.setAttribute('lang', 'pt-BR');
    document.head.innerHTML = '<title>Portal Institucional</title>';
    document.body.innerHTML = `
      <header>
        <a href="#conteudo-inexistente" accesskey="1">Ir para o conteúdo</a>
        <a href="#menu" accesskey="2">Ir para o menu</a>
        <nav id="menu">
          <a href="/a">A</a><a href="/b">B</a><a href="/c">C</a>
          <a href="/d">D</a><a href="/e">E</a>
        </nav>
      </header>
      <main><h1>Início</h1></main>
      <footer><a href="/sobre">Sobre</a></footer>
    `;

    const defaultReport = runAccessibilityAudit(document, window, undefined, {
      profile: 'wcag22-aa',
    });
    expect(defaultReport.issues.some((i) => i.ruleId === 'emag-access-bar-missing')).toBe(false);
    expect(defaultReport.issues.some((i) => i.ruleId === 'emag-accesskey-target-missing')).toBe(
      true,
    );

    const emagReport = runAccessibilityAudit(document, window, undefined, {
      profile: 'emag-3.1',
    });
    const barIssue = emagReport.issues.find((i) => i.ruleId === 'emag-access-bar-missing');
    expect(barIssue).toBeDefined();
    expect(barIssue?.description).toContain('Alt+3');
    expect(barIssue?.description).toContain('Alto Contraste');
    expect(emagReport.issues.some((i) => i.ruleId === 'emag-accesskey-target-missing')).toBe(true);
  });

  it('generates Accessibility Statement (MD/HTML) and embeds it in the evidence ZIP alongside matrix-driven manual checklist', () => {
    document.documentElement.setAttribute('lang', 'pt-BR');
    document.head.innerHTML = '<title>Portal da Transparência</title>';
    document.body.innerHTML = `
      <main>
        <h1>Transparência</h1>
        <img id="missing-alt" src="banner.png">
      </main>
    `;

    const report = runAccessibilityAudit(document, window);
    const expandedChecklist = buildMatrixDrivenManualChecklist(report, undefined, document);
    expect(expandedChecklist.some((item) => item.id === 'manual-matrix-1.2.4')).toBe(true);
    const liveItem = expandedChecklist.find((item) => item.id === 'manual-matrix-1.2.4');
    expect(liveItem?.notes).toContain('Não Aplicável');

    const statementOpts = {
      organizationName: 'Secretaria Digital',
      productName: 'Portal da Transparência',
      contactEmail: 'acessibilidade@exemplo.gov.br',
      suppressions: [
        {
          ruleId: 'img-alt-missing',
          selector: '#legacy',
          reason: 'Acervo histórico em digitalização',
          expiresAt: '2027-06-30',
        },
      ],
    };
    const md = generateAccessibilityStatementMarkdown(report, statementOpts);
    expect(md).toContain('Lei nº 13.146/2015, art. 63');
    expect(md).toContain('eMAG 3.1');
    expect(md).toContain('acessibilidade@exemplo.gov.br');
    expect(md).toContain('Acervo histórico em digitalização');

    const html = generateAccessibilityStatementHtml(report, statementOpts);
    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain('Portal da Transparência');

    const zipBytes = buildAuditEvidenceZip(report, {
      productName: 'Portal da Transparência',
      auditorName: 'Secretaria Digital',
    });
    const zipEntries = readZipEntries(zipBytes);
    expect(zipEntries.has('declaracao-acessibilidade.md')).toBe(true);
  });
});
