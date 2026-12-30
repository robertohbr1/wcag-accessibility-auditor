/**
 * Consolida as correções testadas ao vivo na página em um texto Markdown pronto para
 * colar em ticket/PR, para que o time de desenvolvimento replique as alterações no código-fonte.
 */

export interface LiveFixExportEntry {
  ruleId: string;
  title: string;
  selector: string;
  kind: 'replace' | 'attributes' | 'style';
  beforeHtml: string;
  appliedCode: string;
}

const MAX_BEFORE_HTML_LENGTH = 1200;

function truncateForExport(html: string): string {
  if (html.length <= MAX_BEFORE_HTML_LENGTH) {
    return html;
  }
  return `${html.slice(0, MAX_BEFORE_HTML_LENGTH)}\n<!-- … trecho truncado (${html.length} caracteres) -->`;
}

export function formatLiveFixesAsMarkdown(entries: readonly LiveFixExportEntry[]): string {
  if (entries.length === 0) {
    return '';
  }
  const sections = entries.map((entry, index) => {
    const lang = entry.kind === 'style' ? 'css' : 'html';
    return [
      `### ${index + 1}. ${entry.title} (\`${entry.ruleId}\`)`,
      `Seletor: \`${entry.selector}\``,
      '',
      'Antes:',
      '```html',
      truncateForExport(entry.beforeHtml),
      '```',
      entry.kind === 'style' ? 'CSS a adicionar:' : 'Depois:',
      `\`\`\`${lang}`,
      entry.appliedCode,
      '```',
    ].join('\n');
  });
  return [
    `## Correções de acessibilidade testadas na página (${entries.length})`,
    '',
    sections.join('\n\n'),
  ].join('\n');
}

/**
 * Gera um resumo conciso "Minhas Correções" em Markdown pronto para Pull Request,
 * com tabela de regras/seletores, delta projetado na nota e checklist de revisão.
 */
export function formatLiveFixesAsPrSummary(
  entries: readonly LiveFixExportEntry[],
  scoreMeta?: { baseScore?: number; projectedScore?: number },
): string {
  if (entries.length === 0) {
    return '';
  }
  const deltaLine =
    scoreMeta?.baseScore !== undefined && scoreMeta?.projectedScore !== undefined
      ? `- **Nota WCAG projetada:** ${scoreMeta.baseScore} → **${scoreMeta.projectedScore}** (${scoreMeta.projectedScore - scoreMeta.baseScore >= 0 ? '+' : ''}${scoreMeta.projectedScore - scoreMeta.baseScore} pts)`
      : `- **Total de correções testadas ao vivo:** ${entries.length}`;
  const rows = entries.map(
    (entry) => `| \`${entry.ruleId}\` | \`${entry.selector}\` | ${entry.kind} | ${entry.title} |`,
  );
  return [
    '## Resumo de Acessibilidade (Minhas Correções)',
    '',
    deltaLine,
    '',
    '| Regra | Seletor | Tipo | Descrição |',
    '| --- | --- | --- | --- |',
    ...rows,
    '',
    '### Checklist de revisão',
    '- [ ] Reproduzido e validado com teclado (`Tab` / `Enter` / `Escape`)',
    '- [ ] Verificado com leitor de tela / aba Estrutura',
    '- [ ] Nota e CI Gate revalidados sem regressões',
  ].join('\n');
}
