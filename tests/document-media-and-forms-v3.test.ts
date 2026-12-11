import { beforeEach, describe, expect, it } from 'vitest';
import { runCoreAccessibilityAudit } from '../src/analyzers/core-audit-runner';

describe('document-media-rules & advanced forms-status-rules', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = '';
    document.documentElement.setAttribute('lang', 'pt-BR');
    document.title = 'Documentos, Mídia e Formulários';
  });

  it('flags linked PDFs without format notice, missing audio descriptions, invalid <track>, and iframe autoplay', () => {
    document.body.innerHTML = `
      <main>
        <h1>Central de Mídia e Editais</h1>
        <a id="edital-sem-aviso" href="/arquivos/edital-2026.pdf">Baixar Edital</a>
        <a id="edital-ok" href="/arquivos/manual-2026.pdf">Baixar Manual (PDF, 1 MB)</a>
        <embed id="pdf-embed" type="application/pdf" src="/doc.pdf">
        <video id="vid-no-ad" controls>
          <track kind="captions" src="/cap.vtt" srclang="pt-BR" label="Português">
          <track id="bad-track" kind="subtitles">
        </video>
        <video id="vid-loop" autoplay loop data-duration="12"></video>
        <iframe id="yt-auto" title="Vídeo" src="https://www.youtube.com/embed/12345?autoplay=1"></iframe>
      </main>
    `;

    const report = runCoreAccessibilityAudit(document, window);
    const rules = new Set(report.issues.map((i) => i.ruleId));

    expect(rules.has('linked-document-missing-format-notice')).toBe(true);
    expect(report.issues.some((i) => i.selector === '#edital-ok')).toBe(false);
    expect(rules.has('media-audio-description-missing')).toBe(true);
    expect(rules.has('media-track-invalid-or-empty')).toBe(true);
    expect(rules.has('media-autoplay-extended-or-embed')).toBe(true);
  });

  it('flags mismatch between visual required indicator and required attribute, non-live error messages, and new autocomplete tokens', () => {
    document.body.innerHTML = `
      <main>
        <h1>Pagamento</h1>
        <form>
          <label for="card-num">Número do cartão *</label>
          <input id="card-num" type="text">

          <label for="org-name">Empresa</label>
          <input id="org-name" type="text" required>

          <label for="cpf-inv">CPF (obrigatório)</label>
          <input id="cpf-inv" type="text" required aria-invalid="true" aria-describedby="cpf-err-msg">
          <span id="cpf-err-msg">Informe os 11 dígitos do CPF (ex.: 123.456.789-00).</span>
        </form>
      </main>
    `;

    const report = runCoreAccessibilityAudit(document, window);
    const rules = new Set(report.issues.map((i) => i.ruleId));

    expect(rules.has('form-required-indicator-missing')).toBe(true);
    expect(rules.has('form-error-not-announced-live')).toBe(true);
    const autocompleteIssues = report.issues.filter(
      (i) => i.ruleId === 'input-autocomplete-missing',
    );
    expect(autocompleteIssues.some((i) => i.recommendation.includes('cc-number'))).toBe(true);
    expect(autocompleteIssues.some((i) => i.recommendation.includes('organization'))).toBe(true);
  });
});
