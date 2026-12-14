import { AuditIssue, IssueFixExample } from '../types/audit';

function snippetOr(issue: AuditIssue, fallback: string): string {
  return issue.snippet && issue.snippet.trim() ? issue.snippet.trim() : fallback;
}

/**
 * Exemplos práticos Antes/Depois para todas as 13 regras adicionadas na v7.0.
 */
export const FIX_EXAMPLE_BUILDERS_V7: Record<string, (issue: AuditIssue) => IssueFixExample> = {
  'datagrid-sortable-header-missing-aria-sort': (issue) => ({
    before: snippetOr(issue, '<th class="sortable"><button>Data</button></th>'),
    after: '<th aria-sort="descending"><button type="button">Data</button></th>',
  }),
  'pagination-missing-current-page': (issue) => ({
    before: snippetOr(
      issue,
      '<nav aria-label="Paginação"><a href="?p=1">1</a><a href="?p=2">2</a></nav>',
    ),
    after:
      '<nav aria-label="Paginação"><a href="?p=1" aria-current="page">1</a><a href="?p=2">2</a></nav>',
  }),
  'scrollable-table-not-keyboard-focusable': (issue) => ({
    before: snippetOr(issue, '<div class="table-responsive"><table>...</table></div>'),
    after:
      '<div class="table-responsive" tabindex="0" role="region" aria-label="Tabela de dados"><table>...</table></div>',
  }),
  'virtualized-grid-missing-aria-counts': (issue) => ({
    before: snippetOr(
      issue,
      '<div role="grid" class="virtual-grid"><div role="row" aria-rowindex="1">...</div></div>',
    ),
    after:
      '<div role="grid" aria-rowcount="1500" aria-colcount="8"><div role="row" aria-rowindex="1">...</div></div>',
  }),
  'shadow-dom-cross-root-aria-broken': (issue) => ({
    before: snippetOr(issue, '<label for="campo-interno">Nome</label><meu-input></meu-input>'),
    after:
      '<meu-input aria-label="Nome"></meu-input> <!-- ou mova <label> para dentro do mesmo ShadowRoot -->',
  }),
  'popover-trigger-missing-accessible-state': (issue) => ({
    before: snippetOr(
      issue,
      '<button popovertarget="menu-ajuda">Ajuda</button><div id="menu-ajuda">...</div>',
    ),
    after:
      '<button type="button" popovertarget="menu-ajuda">Ajuda</button><div id="menu-ajuda" popover aria-label="Menu de ajuda">...</div>',
  }),
  'custom-element-interactive-no-semantics': (issue) => ({
    before: snippetOr(issue, '<portal-card-btn onclick="abrir()"></portal-card-btn>'),
    after:
      '<portal-card-btn role="button" tabindex="0" aria-label="Abrir serviço" onclick="abrir()"></portal-card-btn>',
  }),
  'chart-series-colorblind-indistinguishable': (issue) => ({
    before: snippetOr(issue, '<svg><rect fill="#e11d48" /><rect fill="#16a34a" /></svg>'),
    after:
      '<svg><rect fill="#e11d48" /><rect fill="url(#padrao-listras)" /><text>Série B</text></svg>',
  }),
  'mobile-input-missing-inputmode': (issue) => ({
    before: snippetOr(
      issue,
      '<input id="cpf" name="cpf" type="text" placeholder="000.000.000-00">',
    ),
    after:
      '<input id="cpf" name="cpf" type="text" inputmode="numeric" placeholder="000.000.000-00">',
  }),
  'breadcrumb-missing-current-page': (issue) => ({
    before: snippetOr(
      issue,
      '<nav aria-label="Breadcrumb"><a href="/">Início</a> / <span>Editais</span></nav>',
    ),
    after:
      '<nav aria-label="Breadcrumb"><a href="/">Início</a> / <a href="/editais" aria-current="page">Editais</a></nav>',
  }),
  'focus-partially-obscured-aaa': (issue) => ({
    before: snippetOr(issue, 'html { scroll-behavior: smooth; }'),
    after: 'html { scroll-padding-top: 84px; scroll-padding-bottom: 64px; }',
  }),
  'unsolicited-interruptive-popup': (issue) => ({
    before: snippetOr(issue, '<dialog open>Assine nossa newsletter com descontos!</dialog>'),
    after:
      '<section aria-label="Newsletter"><button type="button">Assinar newsletter</button></section>',
  }),
  'concurrent-input-locked-aaa': (issue) => ({
    before: snippetOr(issue, '<button type="button" style="pointer-events: none;">Enviar</button>'),
    after: '<button type="button">Enviar</button>',
  }),
};
