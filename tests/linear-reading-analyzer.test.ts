import { beforeEach, describe, expect, it } from 'vitest';
import { buildLinearReadingFlow } from '../src/analyzers/linear-reading-analyzer';
import { collectAuditableElements } from '../src/dom/dom-traverser';

describe('linear-reading-analyzer', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('captures spoken prose, interactive controls, images, and aria-hidden blocks without duplicating hidden children', () => {
    document.body.innerHTML = `
      <main aria-label="Área principal">
        <h1>Relatório Anual</h1>
        <p id="intro">Resumo executivo de desempenho.</p>
        <div id="hidden-block" aria-hidden="true">
          <span>Decoração visual</span>
          <button type="button">Ignorado junto</button>
        </div>
        <button type="button" aria-label="Fechar"><span id="close-glyph" aria-hidden="true">×</span></button>
        <img id="chart" src="grafico.png" alt="Crescimento de 15%">
      </main>
    `;

    const flow = buildLinearReadingFlow(document, window, collectAuditableElements(document));

    const spokenNodes = flow.filter((n) => n.status === 'spoken');
    const hiddenNodes = flow.filter((n) => n.status === 'aria-hidden');

    expect(spokenNodes.some((n) => n.kind === 'landmark' && n.text === 'Área principal')).toBe(
      true,
    );
    expect(spokenNodes.some((n) => n.kind === 'heading' && n.text === 'Relatório Anual')).toBe(
      true,
    );
    expect(
      spokenNodes.some((n) => n.kind === 'text' && n.text === 'Resumo executivo de desempenho.'),
    ).toBe(true);
    expect(spokenNodes.some((n) => n.kind === 'interactive' && n.text === 'Fechar')).toBe(true);
    expect(spokenNodes.some((n) => n.kind === 'image' && n.text === 'Crescimento de 15%')).toBe(
      true,
    );

    expect(hiddenNodes).toHaveLength(2);
    expect(hiddenNodes[0].selector).toBe('#hidden-block');
    expect(hiddenNodes[1].selector).toBe('#close-glyph');
    expect(hiddenNodes[1].text).toBe('×');
  });
});
