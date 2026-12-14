import { RuleCatalogEntry } from '../types/audit';

export type RawRuleCatalogV7Entry = Omit<
  RuleCatalogEntry,
  | 'wcagUrl'
  | 'emagRecommendation'
  | 'affectedUsers'
  | 'assistiveTechnologies'
  | 'howItAffects'
  | 'confidence'
>;

/**
 * Novas regras da v7.0 (Datagrids, Web Components/Shadow DOM, Daltonismo em Gráficos, Mobile e AAA 2.4.8/2.4.12/2.2.4/2.5.6).
 */
export const RAW_RULE_CATALOG_V7: ReadonlyArray<RawRuleCatalogV7Entry> = [
  {
    ruleId: 'datagrid-sortable-header-missing-aria-sort',
    wcagCriterion: '4.1.2 Nome, Função e Valor',
    wcagLevel: 'A',
    category: 'screen-reader',
    severity: 'warning',
    title: 'Cabeçalho de coluna ordenável sem atributo aria-sort válido',
    recommendation:
      'Adicione aria-sort="none", "ascending" ou "descending" no <th>/[role="columnheader"].',
  },
  {
    ruleId: 'pagination-missing-current-page',
    wcagCriterion: '1.3.1 / 4.1.2 Paginação Acessível',
    wcagLevel: 'A',
    category: 'screen-reader',
    severity: 'warning',
    title: 'Componente de paginação sem aria-current="page" na página ativa',
    recommendation: 'Defina aria-current="page" no controle da página atualmente selecionada.',
  },
  {
    ruleId: 'scrollable-table-not-keyboard-focusable',
    wcagCriterion: '2.1.1 Teclado',
    wcagLevel: 'A',
    category: 'keyboard',
    severity: 'warning',
    title: 'Container de tabela com rolagem horizontal inacessível via teclado',
    recommendation: 'Adicione tabindex="0", role="region" e aria-label ao wrapper com overflow-x.',
  },
  {
    ruleId: 'virtualized-grid-missing-aria-counts',
    wcagCriterion: '1.3.1 / 4.1.2 Grid Virtualizado',
    wcagLevel: 'A',
    category: 'screen-reader',
    severity: 'warning',
    title: 'Grid virtualizado sem aria-rowcount / aria-colcount declarados',
    recommendation: 'Informe o total real de linhas/colunas com aria-rowcount e aria-colcount.',
  },
  {
    ruleId: 'shadow-dom-cross-root-aria-broken',
    wcagCriterion: '1.3.1 / 4.1.2 Referência Shadow DOM',
    wcagLevel: 'A',
    category: 'screen-reader',
    severity: 'error',
    title: 'Referência ARIA/for aponta para ID isolado em outra raiz de Shadow DOM',
    recommendation: 'Mantenha o ID na mesma raiz ou utilize aria-label / ElementInternals.',
  },
  {
    ruleId: 'popover-trigger-missing-accessible-state',
    wcagCriterion: '4.1.2 Nome, Função e Valor',
    wcagLevel: 'A',
    category: 'keyboard',
    severity: 'warning',
    title: 'Gatilho popovertarget sem destino [popover] válido ou sem rótulo',
    recommendation:
      'Vincule a um elemento com atributo popover e forneça aria-label quando modal/menu.',
  },
  {
    ruleId: 'custom-element-interactive-no-semantics',
    wcagCriterion: '4.1.2 Nome, Função e Valor',
    wcagLevel: 'A',
    category: 'keyboard',
    severity: 'warning',
    title: 'Web Component interativo sem role, controle nativo interno nem nome acessível',
    recommendation:
      'Exponha controle HTML nativo no Shadow DOM ou defina role, tabindex e aria-label.',
  },
  {
    ruleId: 'chart-series-colorblind-indistinguishable',
    wcagCriterion: '1.4.1 Uso da Cor',
    wcagLevel: 'A',
    category: 'contrast',
    severity: 'warning',
    title: 'Séries do gráfico SVG colidem sob simulação de daltonismo sem padrão/rótulo',
    recommendation: 'Use hachuras (<pattern>), tracejados (stroke-dasharray) ou rótulos diretos.',
  },
  {
    ruleId: 'mobile-input-missing-inputmode',
    wcagCriterion: '1.3.5 / 3.3.2 Teclado Virtual Mobile',
    wcagLevel: 'AA',
    category: 'keyboard',
    severity: 'warning',
    title: 'Campo numérico/telefone/monetário sem inputmode para teclado mobile',
    recommendation: 'Adicione inputmode="numeric", "tel" ou "decimal" no campo <input>.',
  },
  {
    ruleId: 'breadcrumb-missing-current-page',
    wcagCriterion: '2.4.8 Localização',
    wcagLevel: 'AAA',
    category: 'screen-reader',
    severity: 'warning',
    title: 'Breadcrumb sem aria-current="page" indicando a localização atual (AAA)',
    recommendation: 'Adicione aria-current="page" no último item da trilha de navegação.',
  },
  {
    ruleId: 'focus-partially-obscured-aaa',
    wcagCriterion: '2.4.12 Foco Não Obscurecido (Aprimorado)',
    wcagLevel: 'AAA',
    category: 'keyboard',
    severity: 'warning',
    title: 'Elemento focável parcialmente coberto por barra fixa/sticky (2.4.12 AAA)',
    recommendation: 'Configure scroll-padding-top/bottom para manter o item focado 100% visível.',
  },
  {
    ruleId: 'unsolicited-interruptive-popup',
    wcagCriterion: '2.2.4 Interrupções',
    wcagLevel: 'AAA',
    category: 'keyboard',
    severity: 'warning',
    title: 'Popup promocional aberto automaticamente interrompendo a leitura (2.2.4 AAA)',
    recommendation: 'Evite popups automáticos no carregamento; exiba somente sob ação do usuário.',
  },
  {
    ruleId: 'concurrent-input-locked-aaa',
    wcagCriterion: '2.5.6 Mecanismos de Entrada Simultâneos',
    wcagLevel: 'AAA',
    category: 'keyboard',
    severity: 'warning',
    title: 'Controle ativo restringe modalidades de entrada (pointer-events: none ou só toque)',
    recommendation: 'Permita interação simultânea por mouse, toque, teclado e voz sem bloqueios.',
  },
];
