import { AuditIssue } from '../types/audit';

const VOLATILE_ID_RE = /(?:[-_](?:\d{4,}|[a-f0-9]{8,})|^radix-|^react-|^:r[0-9a-z]+:)/i;

function normalizeTextToken(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\b\d+\b/g, '#')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 64);
}

function extractAttrFromSnippet(snippet: string, attrName: string): string {
  const match = snippet.match(new RegExp(`\\b${attrName}\\s*=\\s*["']([^"']+)["']`, 'i'));
  return match ? match[1].trim() : '';
}

function extractTagFromSnippet(snippet: string): string {
  const match = snippet.match(/^\s*<([a-z0-9-]+)/i);
  return match ? match[1].toLowerCase() : 'el';
}

function stripTags(snippet: string): string {
  return snippet
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Calcula uma assinatura resiliente para um achado (independente de índices `:nth-child`
 * ou IDs voláteis de SPA) para preservar supressões e reduzir falsos "novos/resolvidos".
 */
export function computeResilientIssueFingerprint(
  issue: Pick<AuditIssue, 'ruleId' | 'selector' | 'snippet' | 'elementRef'>,
): string {
  const el = issue.elementRef;
  const snippet = issue.snippet || '';

  const testId =
    el?.getAttribute('data-testid')?.trim() ||
    el?.getAttribute('data-cy')?.trim() ||
    extractAttrFromSnippet(snippet, 'data-testid') ||
    extractAttrFromSnippet(snippet, 'data-cy');
  if (testId) {
    return `${issue.ruleId}|testid:${testId.toLowerCase()}`;
  }

  const rawId = el?.getAttribute('id')?.trim() || extractAttrFromSnippet(snippet, 'id');
  if (rawId && !VOLATILE_ID_RE.test(rawId)) {
    return `${issue.ruleId}|id:${rawId.toLowerCase()}`;
  }

  const tag = el?.tagName.toLowerCase() || extractTagFromSnippet(snippet);
  const role = (el?.getAttribute('role') || extractAttrFromSnippet(snippet, 'role')).toLowerCase();
  const semanticAttr =
    el?.getAttribute('name') ||
    el?.getAttribute('aria-label') ||
    el?.getAttribute('href') ||
    extractAttrFromSnippet(snippet, 'name') ||
    extractAttrFromSnippet(snippet, 'aria-label') ||
    extractAttrFromSnippet(snippet, 'href');
  if (semanticAttr) {
    return `${issue.ruleId}|${tag}:${role}:${normalizeTextToken(semanticAttr)}`;
  }

  const text = normalizeTextToken(el?.textContent || stripTags(snippet));
  if (text) {
    return `${issue.ruleId}|${tag}:${role}:txt:${text}`;
  }

  const cleanedSelector = (issue.selector || '')
    .replace(/:nth-(?:of-type|child)\(\d+\)/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
  return `${issue.ruleId}|sel:${cleanedSelector}`;
}
