/**
 * Escapa caracteres especiais HTML/XML (`&`, `<`, `>`, `"`, `'`) para inserção segura em markup.
 */
export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Normaliza espaços consecutivos e trunca a string com reticências (`…`) quando exceder `maxLen`.
 */
export function truncateText(raw: string, maxLen: number): string {
  const clean = raw.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) {
    return clean;
  }
  return `${clean.slice(0, Math.max(1, maxLen - 1)).trimEnd()}…`;
}
