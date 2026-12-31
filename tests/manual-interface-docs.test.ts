import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  MANUAL_DEVTOOLS_ENTRIES,
  MANUAL_KEYBOARD_SHORTCUTS,
} from '../src/docs/manual-devtools-entries';
import { buildInterfaceManualHtml } from '../src/docs/manual-html-builder';
import { MANUAL_PANEL_ENTRIES } from '../src/docs/manual-panel-entries';
import { PANEL_HINTS } from '../src/ui/panel-hints-data';

describe('Manual Completo da Interface (docs/manual-interface.html) — guarda obrigatória', () => {
  it('cobre 100% das chaves de PANEL_HINTS em MANUAL_PANEL_ENTRIES', () => {
    const documentedIds = new Set(MANUAL_PANEL_ENTRIES.map((e) => e.id));
    const missing = Object.keys(PANEL_HINTS).filter((k) => !documentedIds.has(k));
    expect(missing).toEqual([]);
  });

  it('cobre 100% dos botões com id em extensions/chrome-devtools/panel.html', () => {
    const html = readFileSync(
      resolve(process.cwd(), 'extensions/chrome-devtools/panel.html'),
      'utf8',
    );
    const re = /<button\b([^>]*)>/gi;
    const ids = new Set<string>();
    let match: RegExpExecArray | null;
    while ((match = re.exec(html))) {
      const idMatch = match[1].match(/\bid="([^"]+)"/);
      if (idMatch?.[1]) {
        ids.add(idMatch[1]);
      }
    }
    expect(ids.size).toBeGreaterThan(50);
    const documented = new Set(MANUAL_DEVTOOLS_ENTRIES.map((e) => e.id));
    const missing = Array.from(ids).filter((id) => !documented.has(id));
    expect(missing).toEqual([]);
  });

  it('exige label, o que faz, objetivo e apresentação do resultado preenchidos em todas as entradas', () => {
    const all = [...MANUAL_PANEL_ENTRIES, ...MANUAL_DEVTOOLS_ENTRIES];
    expect(all.length).toBeGreaterThan(250);
    for (const entry of all) {
      expect(entry.label.trim().length, `label vazio em ${entry.id}`).toBeGreaterThanOrEqual(2);
      expect(
        entry.whatItDoes.trim().length,
        `whatItDoes curto em ${entry.id}`,
      ).toBeGreaterThanOrEqual(15);
      expect(
        entry.objective.trim().length,
        `objective curto em ${entry.id}`,
      ).toBeGreaterThanOrEqual(15);
      expect(
        entry.resultPresentation.trim().length,
        `resultPresentation curto em ${entry.id}`,
      ).toBeGreaterThanOrEqual(15);
    }
    expect(MANUAL_KEYBOARD_SHORTCUTS.length).toBeGreaterThanOrEqual(10);
  });

  it('mantém docs/manual-interface.html sincronizado e pronto para impressão/PDF', () => {
    const expected = buildInterfaceManualHtml();
    const actual = readFileSync(resolve(process.cwd(), 'docs/manual-interface.html'), 'utf8');
    expect(actual).toBe(expected);
    expect(actual).toContain('@media print');
    expect(actual).toContain('Imprimir / Salvar como PDF');
    expect(actual).toContain('v17.0');
    expect(actual).toContain('449 regras');
  });
});
