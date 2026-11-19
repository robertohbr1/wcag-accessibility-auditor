import { describe, expect, it } from 'vitest';
import {
  buildIssueFixExample,
  enrichIssueWithRemediation,
  resolveWcagReferenceUrl,
} from '../src/analyzers/remediation-guide';
import { AuditIssue } from '../src/types/audit';

function createBaseIssue(overrides: Partial<AuditIssue> = {}): AuditIssue {
  return {
    id: 'sr-img-alt-1',
    ruleId: 'img-alt-missing',
    wcagCriterion: '1.1.1 Conteúdo Não Textual',
    wcagLevel: 'A',
    category: 'screen-reader',
    severity: 'error',
    title: 'Imagem <img> sem atributo alt',
    description: 'Falta alt.',
    recommendation: 'Adicione alt.',
    selector: '#foto',
    snippet: '<img id="foto" src="logo.png">',
    ...overrides,
  };
}

describe('remediation-guide', () => {
  it('resolves official W3C Understanding URLs for known WCAG criteria and returns undefined for unknown', () => {
    expect(resolveWcagReferenceUrl('1.4.3 Contraste (Mínimo)')).toBe(
      'https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html',
    );
    expect(resolveWcagReferenceUrl('2.5.8 Tamanho do Alvo')).toBe(
      'https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html',
    );
    expect(resolveWcagReferenceUrl('Critério sem número')).toBeUndefined();
    expect(resolveWcagReferenceUrl('9.9.9 Desconhecido')).toBeUndefined();
  });

  it('builds concrete before/after fix examples tailored to the element snippet', () => {
    const imgFix = buildIssueFixExample(createBaseIssue());
    expect(imgFix?.before).toContain('<img id="foto" src="logo.png">');
    expect(imgFix?.after).toContain('alt="');

    const tabFix = buildIssueFixExample(
      createBaseIssue({
        ruleId: 'positive-tabindex',
        wcagCriterion: '2.4.3 Ordem do Foco',
        snippet: '<button tabindex="3">Avançar</button>',
      }),
    );
    expect(tabFix?.before).toContain('tabindex="3"');
    expect(tabFix?.after).toContain('tabindex="0"');
  });

  it('enriches issue without mutating input or overwriting existing fixExample', () => {
    const customFix = { before: 'color: #999;', after: 'color: #595959;' };
    const original = createBaseIssue({
      ruleId: 'color-contrast-minimum',
      wcagCriterion: '1.4.3 Contraste (Mínimo)',
      fixExample: customFix,
    });

    const enriched = enrichIssueWithRemediation(original);

    expect(original.wcagUrl).toBeUndefined();
    expect(enriched.wcagUrl).toBe(
      'https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html',
    );
    expect(enriched.fixExample).toEqual(customFix);
  });
});
