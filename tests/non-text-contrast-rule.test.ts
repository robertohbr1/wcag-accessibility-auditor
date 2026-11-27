import { beforeEach, describe, expect, it } from 'vitest';
import { analyzePageContrast } from '../src/analyzers/contrast-analyzer';

describe('non-text-contrast-rule', () => {
  beforeEach(() => {
    document.body.style.backgroundColor = '#ffffff';
    document.body.innerHTML = '';
  });

  it('flags low-contrast input border and skips high-contrast filled button or disabled input', () => {
    document.body.innerHTML = `
      <input id="input-weak" type="text" style="border: 1px solid #e2e8f0; background-color: #ffffff;">
      <button id="btn-filled" type="button" style="background-color: #1d4ed8; border: 1px solid #e2e8f0; color: #ffffff;">Salvar</button>
      <input id="input-disabled" type="text" disabled style="border: 1px solid #e2e8f0; background-color: #ffffff;">
    `;

    const result = analyzePageContrast(document, window);
    const borderIssues = result.issues.filter((i) => i.ruleId === 'non-text-contrast-border');

    expect(borderIssues).toHaveLength(1);
    expect(borderIssues[0].selector).toBe('#input-weak');
    expect(borderIssues[0].suggestedColorHex).toMatch(/^#[0-9A-F]{6}$/);
    expect(borderIssues[0].fixExample?.after).toContain('border-color');
  });

  it('flags low-contrast functional SVG icon inside button with suggested accessible color', () => {
    document.body.innerHTML = `
      <button id="help-btn" type="button" aria-label="Ajuda" style="background-color: #ffffff;">
        <svg id="weak-svg" style="fill: #cbd5e1;"></svg>
      </button>
      <button id="hidden-svg-btn" type="button" style="background-color: #ffffff; color: #0f172a;">
        <svg id="hidden-svg" aria-hidden="true" style="fill: #cbd5e1;"></svg> Info
      </button>
    `;

    const result = analyzePageContrast(document, window);
    const iconIssues = result.issues.filter((i) => i.ruleId === 'non-text-contrast-icon');

    expect(iconIssues).toHaveLength(1);
    expect(iconIssues[0].selector).toBe('#weak-svg');
    expect(iconIssues[0].suggestedColorHex).toMatch(/^#[0-9A-F]{6}$/);
    expect(iconIssues[0].fixExample?.after).toContain('fill:');
  });

  it('still validates aria-hidden="true" SVG icon contrast in icon-only buttons with aria-label', () => {
    document.body.innerHTML = `
      <button id="icon-only-btn" type="button" aria-label="Fechar" style="background-color: #ffffff;">
        <svg id="icon-only-svg" aria-hidden="true" style="fill: #cbd5e1;"></svg>
      </button>
    `;

    const result = analyzePageContrast(document, window);
    const iconIssues = result.issues.filter((i) => i.ruleId === 'non-text-contrast-icon');

    expect(iconIssues).toHaveLength(1);
    expect(iconIssues[0].selector).toBe('#icon-only-svg');
  });
});
