import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
} from '../dom/element-inspector';
import { AuditCategory, AuditIssue, IssueSeverity } from '../types/audit';

export interface ImplementationQualityIssueParams {
  id: string;
  ruleId: string;
  wcagCriterion: string;
  wcagLevel: 'A' | 'AA';
  category?: AuditCategory;
  severity?: IssueSeverity;
  title: string;
  description: string;
  recommendation: string;
  element: Element;
  win: Window;
}

/**
 * Constrói um `AuditIssue` padronizado com seletor único, snippet e bounding box para regras de qualidade de implementação.
 */
export function createImplementationQualityIssue(
  params: ImplementationQualityIssueParams,
): AuditIssue {
  return {
    id: params.id,
    ruleId: params.ruleId,
    wcagCriterion: params.wcagCriterion,
    wcagLevel: params.wcagLevel,
    category: params.category ?? 'usability',
    severity: params.severity ?? 'warning',
    title: params.title,
    description: params.description,
    recommendation: params.recommendation,
    selector: buildUniqueSelector(params.element),
    snippet: buildElementSnippet(params.element),
    box: getElementBoundingBox(params.element, params.win),
    elementRef: params.element,
  };
}

/**
 * Concatena apenas os nós de texto diretos do elemento, normalizando espaços em branco.
 */
export function getDirectTextContent(el: Element): string {
  const parts: string[] = [];
  for (const node of Array.from(el.childNodes)) {
    if (node.nodeType === 3 && node.nodeValue) {
      parts.push(node.nodeValue);
    }
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

/**
 * Indica se o elemento possui pelo menos um nó de texto filho direto não vazio.
 */
export function hasDirectNonEmptyText(el: Element): boolean {
  for (const node of Array.from(el.childNodes)) {
    if (node.nodeType === 3 && node.nodeValue && node.nodeValue.trim().length > 0) {
      return true;
    }
  }
  return false;
}
