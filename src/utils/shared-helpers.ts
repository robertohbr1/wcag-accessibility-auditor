import type { AuditIssue } from '../types/audit';

/**
 * Arredonda uma medição em milissegundos para duas casas decimais.
 */
export function roundMs(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Extrai o código numérico `X.Y.Z` de um critério WCAG textual.
 */
export function extractWcagCriterionCode(raw: string): string | undefined {
  return raw.match(/\b(\d+\.\d+\.\d+)\b/)?.[1];
}

/**
 * Indica se o hostname/protocolo corresponde a ambiente local de desenvolvimento ou arquivo.
 */
export function isLocalHostname(hostname: string, protocol = ''): boolean {
  const host = hostname.toLowerCase();
  const proto = protocol.toLowerCase();
  return (
    !host ||
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host === '[::1]' ||
    proto === 'file:'
  );
}

/**
 * Indica se o elemento possui pelo menos um nó de texto filho direto não vazio.
 */
export function hasDirectReadableText(element: Element): boolean {
  return Array.from(element.childNodes).some(
    (node) => node.nodeType === 3 && Boolean((node.textContent || '').trim()),
  );
}

/**
 * Obtém o texto combinado de `<label for="...">` (com escape seguro de seletor)
 * e `<label>` envolvente, opcionalmente usando `aria-label` como fallback.
 */
export function getAssociatedFormLabelText(
  doc: Document,
  el: Element,
  options?: { includeAriaLabel?: boolean },
): string {
  const id = (el.getAttribute('id') || '').trim();
  const parts: string[] = [];
  if (id) {
    const escaped =
      typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
        ? CSS.escape(id)
        : id.replace(/"/g, '\\"');
    const lbl = doc.querySelector(`label[for="${escaped}"]`);
    if (lbl?.textContent) {
      parts.push(lbl.textContent);
    }
  }
  const wrappingLabel = el.closest('label');
  if (wrappingLabel?.textContent) {
    parts.push(wrappingLabel.textContent);
  }
  const combined = parts.join(' ').replace(/\s+/g, ' ').trim();
  if (combined) {
    return combined;
  }
  return options?.includeAriaLabel ? (el.getAttribute('aria-label') || '').trim() : '';
}

/**
 * Chave simples `ruleId::selector` para comparação rápida de achados em estados dinâmicos e matrizes.
 */
export function buildSimpleIssueKey(issue: Pick<AuditIssue, 'ruleId' | 'selector'>): string {
  return `${issue.ruleId}::${issue.selector}`;
}
