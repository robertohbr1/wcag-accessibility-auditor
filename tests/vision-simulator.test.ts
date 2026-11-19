import { beforeEach, describe, expect, it } from 'vitest';
import { AUDITOR_HOST_ID } from '../src/types/audit';
import { VISION_FILTERS_SVG_ID, VisionSimulatorController } from '../src/ui/vision-simulator';

describe('vision-simulator', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('applies color deficiency SVG filters to page roots while leaving auditor host untouched and restores original filters', () => {
    document.body.innerHTML = `
      <main id="app-root" style="filter: brightness(0.95);">Conteúdo</main>
      <footer id="app-footer">Rodapé</footer>
      <div id="${AUDITOR_HOST_ID}">Painel</div>
    `;

    const simulator = new VisionSimulatorController(document);
    const appRoot = document.getElementById('app-root') as HTMLElement;
    const appFooter = document.getElementById('app-footer') as HTMLElement;
    const auditorHost = document.getElementById(AUDITOR_HOST_ID) as HTMLElement;

    simulator.apply('deuteranopia');

    expect(document.getElementById(VISION_FILTERS_SVG_ID)).not.toBeNull();
    expect(document.getElementById('wcag-sim-protanopia')).not.toBeNull();
    expect(document.getElementById('wcag-sim-deuteranopia')).not.toBeNull();
    expect(document.getElementById('wcag-sim-tritanopia')).not.toBeNull();
    expect(document.getElementById('wcag-sim-achromatopsia')).not.toBeNull();

    expect(appRoot.style.filter).toBe('url(#wcag-sim-deuteranopia)');
    expect(appFooter.style.filter).toBe('url(#wcag-sim-deuteranopia)');
    expect(auditorHost.style.filter).toBe('');

    simulator.apply('none');
    expect(appRoot.style.filter).toBe('brightness(0.95)');
    expect(appFooter.style.filter).toBe('');

    simulator.apply('achromatopsia');
    expect(appRoot.style.filter).toBe('url(#wcag-sim-achromatopsia)');

    simulator.dispose();
    expect(appRoot.style.filter).toBe('brightness(0.95)');
    expect(document.getElementById(VISION_FILTERS_SVG_ID)).toBeNull();
  });
});
