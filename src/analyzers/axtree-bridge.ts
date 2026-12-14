import {
  AuditReport,
  AxTreeCrossCheckReport,
  AxTreeDivergence,
  AxTreeNodeLike,
} from '../types/audit';

const INTERACTIVE_AX_ROLES = new Set([
  'button',
  'link',
  'textbox',
  'searchbox',
  'combobox',
  'listbox',
  'checkbox',
  'radio',
  'switch',
  'tab',
  'menuitem',
  'slider',
]);

const INTERNAL_NAME_RULES = new Set([
  'button-name-missing',
  'link-name-missing',
  'form-control-label-missing',
  'role-img-name-missing',
]);

/**
 * Cruza os achados do auditor DOM interno com a Árvore de Acessibilidade real do navegador (CDP `Accessibility.getFullAXTree`).
 */
export function crossCheckWithAxTree(
  report: AuditReport,
  axNodes: AxTreeNodeLike[],
): AxTreeCrossCheckReport {
  let ignoredAxNodes = 0;
  const unnamedInAxTree: AxTreeNodeLike[] = [];

  for (const node of axNodes) {
    if (node.ignored) {
      ignoredAxNodes += 1;
      continue;
    }
    const role = (node.role?.value || '').toLowerCase();
    if (!INTERACTIVE_AX_ROLES.has(role)) {
      continue;
    }
    const name = (node.name?.value || '').trim();
    if (!name) {
      unnamedInAxTree.push(node);
    }
  }

  const internalUnnamedIssues = report.issues.filter((i) => INTERNAL_NAME_RULES.has(i.ruleId));
  const divergences: AxTreeDivergence[] = [];

  for (const axNode of unnamedInAxTree.slice(0, 15)) {
    divergences.push({
      kind: 'unnamed-in-axtree',
      role: axNode.role?.value || 'unknown',
      nodeId: axNode.nodeId,
      details: `Nó AXTree (${axNode.nodeId}) com role="${axNode.role?.value || ''}" exposto sem nome acessível às tecnologias assistivas.`,
    });
  }

  if (internalUnnamedIssues.length > unnamedInAxTree.length) {
    for (const issue of internalUnnamedIssues.slice(unnamedInAxTree.length, 15)) {
      divergences.push({
        kind: 'only-internal',
        role: issue.category,
        selector: issue.selector,
        details: `Regra interna "${issue.ruleId}" em ${issue.selector} sem correspondência direta sem nome na AXTree.`,
      });
    }
  } else if (unnamedInAxTree.length > internalUnnamedIssues.length) {
    for (const axNode of unnamedInAxTree.slice(internalUnnamedIssues.length, 15)) {
      divergences.push({
        kind: 'only-axtree',
        role: axNode.role?.value || 'unknown',
        nodeId: axNode.nodeId,
        details: `Controle adicional sem nome exposto na AXTree (${axNode.role?.value || ''}, nodeId=${axNode.nodeId}) — possível Shadow DOM fechado ou ElementInternals.`,
      });
    }
  }

  const agreementSummary =
    unnamedInAxTree.length === internalUnnamedIssues.length
      ? `Consenso AXTree × DOM: ${unnamedInAxTree.length} controle(s) interativo(s) sem nome acessível.`
      : `AXTree reportou ${unnamedInAxTree.length} controle(s) sem nome vs. ${internalUnnamedIssues.length} na análise DOM (${divergences.length} divergência(s)).`;

  return {
    totalAxNodes: axNodes.length,
    ignoredAxNodes,
    unnamedInteractiveInAxTree: unnamedInAxTree.length,
    internalUnnamedCount: internalUnnamedIssues.length,
    divergences,
    agreementSummary,
  };
}
