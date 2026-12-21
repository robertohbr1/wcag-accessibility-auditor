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
