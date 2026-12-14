import { beforeEach, describe, expect, it } from 'vitest';
import { runAccessibilityAudit } from '../src/analyzers/audit-runner';
import { auditCaptionTrack, parseCaptionTrack } from '../src/analyzers/caption-track-validator';

describe('v6.0 Portal & Intranet Rules: CSS Order, DataViz, Maps, Overlays, Lang & Captions', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = '';
    document.documentElement.removeAttribute('style');
    document.documentElement.setAttribute('lang', 'pt-BR');
  });

  it('detects CSS flex-direction reverse, order mismatch, generated content, fixed px root, and AAA visual presentation', () => {
    document.head.innerHTML = `
      <title>CSS Anti-patterns</title>
      <style>
        :root { font-size: 14px; }
        .campo-obrigatorio::after { content: " * obrigatório"; }
        .decorativo::before { content: ""; }
      </style>
    `;
    document.body.innerHTML = `
      <main>
        <h1>Formulário</h1>
        <div id="rev-box" style="display: flex; flex-direction: row-reverse;">
          <button type="button">Salvar</button>
          <button type="button">Cancelar</button>
        </div>
        <div id="ord-box" style="display: flex;">
          <span style="order: 2;">Segundo visual</span>
          <span style="order: 1;">Primeiro visual</span>
        </div>
        <label class="campo-obrigatorio" for="nome">Nome</label>
        <input id="nome" type="text">
        <p id="justificado" style="text-align: justify; line-height: 1.2;">
          Este parágrafo extenso apresenta texto contínuo formatado com alinhamento justificado e entrelinha apertada para validar a regra 1.4.8 AAA na web.
        </p>
      </main>
    `;

    const aaReport = runAccessibilityAudit(document, window, undefined, {
      includeAAA: false,
      includePlainLanguage: false,
    });
    const ruleIds = new Set(aaReport.issues.map((i) => i.ruleId));
    expect(ruleIds.has('css-visual-order-mismatch')).toBe(true);
    expect(ruleIds.has('css-generated-informative-content')).toBe(true);
    expect(ruleIds.has('font-size-fixed-px-root')).toBe(true);
    expect(ruleIds.has('web-visual-presentation-aaa')).toBe(false);

    const aaaReport = runAccessibilityAudit(document, window, undefined, {
      includeAAA: true,
      includePlainLanguage: false,
    });
    expect(aaaReport.issues.some((i) => i.ruleId === 'web-visual-presentation-aaa')).toBe(true);
  });

  it('detects chart canvas/svg without data alternative, interactive maps, overlay conflicts, and video Libras AAA', () => {
    document.head.innerHTML =
      '<title>Portal BI</title><script src="https://cdn.userway.org/widget.js"></script>';
    document.body.innerHTML = `
      <header>
        <nav>
          <a href="/1">1</a><a href="/2">2</a><a href="/3">3</a><a href="/4">4</a>
          <a href="/5">5</a><a href="/6">6</a><a href="/7">7</a><a href="/8">8</a>
        </nav>
      </header>
      <main>
        <h1>Painel de Transparência</h1>
        <canvas id="grafico-receita" width="400" height="220"></canvas>
        <div class="chart-wrapper">
          <svg id="svg-despesas">
            <rect /><rect /><rect /><rect /><rect /><rect />
          </svg>
        </div>
        <div id="mapa-unidades" class="leaflet-container"></div>
        <div vw><button type="button" tabindex="3"></button></div>
      </main>
      <footer><a href="/contato">Contato</a></footer>
    `;

    const report = runAccessibilityAudit(document, window, undefined, {
      includeAAA: false,
      includePlainLanguage: false,
    });
    const ids = new Set(report.issues.map((i) => i.ruleId));

    expect(ids.has('chart-canvas-missing-alternative')).toBe(true);
    expect(ids.has('chart-svg-missing-accessible-summary')).toBe(true);
    expect(ids.has('interactive-map-accessibility-barrier')).toBe(true);
    expect(ids.has('portal-accessibility-statement-missing')).toBe(true);
    expect(ids.has('third-party-overlay-conflict')).toBe(true);

    document.body.innerHTML = `
      <main>
        <h1>Vídeo Institucional</h1>
        <video id="institucional" src="video.mp4" controls>
          <track kind="captions" src="leg.vtt" srclang="pt-BR" label="Português">
        </video>
      </main>
    `;
    const aaaVideoReport = runAccessibilityAudit(document, window, undefined, {
      includeAAA: true,
      includePlainLanguage: false,
    });
    expect(aaaVideoReport.issues.some((i) => i.ruleId === 'video-sign-language-missing-aaa')).toBe(
      true,
    );
  });

  it('does not trigger portal-accessibility-statement-missing on small isolated snippets or when link exists', () => {
    document.head.innerHTML = '<title>Trecho</title>';
    document.body.innerHTML = '<main><h1>Card simples</h1><p>Conteúdo curto.</p></main>';
    const snippetReport = runAccessibilityAudit(document, window, undefined, {
      includePlainLanguage: false,
    });
    expect(
      snippetReport.issues.some((i) => i.ruleId === 'portal-accessibility-statement-missing'),
    ).toBe(false);

    document.body.innerHTML = `
      <header><nav>
        <a href="/1">1</a><a href="/2">2</a><a href="/3">3</a><a href="/4">4</a>
        <a href="/5">5</a><a href="/6">6</a><a href="/7">7</a>
        <a href="/acessibilidade">Acessibilidade</a>
      </nav></header>
      <main><h1>Portal</h1></main>
    `;
    const portalReport = runAccessibilityAudit(document, window, undefined, {
      includePlainLanguage: false,
    });
    expect(
      portalReport.issues.some((i) => i.ruleId === 'portal-accessibility-statement-missing'),
    ).toBe(false);
  });

  it('detects unmarked foreign language spans (3.1.2) and ignores marked <span lang="en">', () => {
    document.head.innerHTML = '<title>Idioma</title>';
    document.body.innerHTML = `
      <main>
        <h1>Termos</h1>
        <p id="unmarked">Leia os documentos completos: Please click here for terms and privacy policy.</p>
        <p id="marked">Leia os documentos: <span lang="en">Please click here for terms and privacy policy.</span></p>
      </main>
    `;

    const report = runAccessibilityAudit(document, window, undefined, {
      includePlainLanguage: false,
    });
    const langIssues = report.issues.filter((i) => i.ruleId === 'inline-foreign-language-unmarked');
    expect(langIssues).toHaveLength(1);
    expect(langIssues[0].selector).toBe('#unmarked');
  });

  it('validates VTT and SRT caption tracks for speed, line count, timestamps, and speaker/sound cues', () => {
    const vttBad = `WEBVTT

00:00:01.000 --> 00:00:02.000
Esta frase é extremamente rápida para ser lida em apenas um segundo pelo usuário surdo.

00:00:03.000 --> 00:00:07.000
Linha 1
Linha 2
Linha 3

00:00:09.000 --> 00:00:08.000
Tempo invertido
`;
    const parsed = parseCaptionTrack(vttBad);
    expect(parsed.format).toBe('vtt');
    expect(parsed.cues).toHaveLength(3);

    const report = auditCaptionTrack(vttBad, 'edital.vtt');
    const ruleIds = new Set(report.issues.map((i) => i.ruleId));
    expect(ruleIds.has('caption-file-invalid-or-empty')).toBe(true);
    expect(ruleIds.has('caption-reading-speed-excessive')).toBe(true);
    expect(ruleIds.has('caption-cue-too-many-lines')).toBe(true);

    const srtLongNoCue = Array.from({ length: 8 }, (_, idx) => {
      const s = idx * 3;
      return `${idx + 1}\n00:00:${String(s).padStart(2, '0')},000 --> 00:00:${String(s + 2).padStart(2, '0')},500\nFala simples bloco ${idx + 1}`;
    }).join('\n\n');
    const srtReport = auditCaptionTrack(srtLongNoCue, 'curso.srt');
    expect(srtReport.format).toBe('srt');
    expect(srtReport.issues.some((i) => i.ruleId === 'caption-missing-non-speech-or-speaker')).toBe(
      true,
    );
  });
});
