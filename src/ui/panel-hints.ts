import { HintDisplayMode } from '../types/audit';

export interface PanelHintEntry {
  title: string;
  description: string;
}

export type PanelHintKey =
  | 'panel-dock'
  | 'panel-minimize'
  | 'panel-close'
  | 'toggle-toolbar-section'
  | 'toggle-filter-section'
  | 'toggle-expand-errors'
  | 'toolbar-revalidate'
  | 'toolbar-picker'
  | 'toolbar-export-html'
  | 'toolbar-export-csv'
  | 'toolbar-export-json'
  | 'toolbar-export-sarif'
  | 'toolbar-export-vpat'
  | 'toolbar-export-earl'
  | 'toolbar-export-evidence-zip'
  | 'toolbar-compare-json'
  | 'overlay-tab'
  | 'overlay-issues'
  | 'overlay-sr'
  | 'overlay-landmarks'
  | 'overlay-targets'
  | 'toolbar-vision-select'
  | 'toolbar-viewport-select'
  | 'sim-focus-tracker'
  | 'sim-keyboard-only'
  | 'toolbar-dynamic-focus-test'
  | 'toolbar-dynamic-states-test'
  | 'sim-text-spacing'
  | 'sim-reduced-motion'
  | 'sim-spa-watch'
  | 'sim-magnifier'
  | 'sim-voice-control'
  | 'sim-screen-curtain'
  | 'sim-motor-tremor'
  | 'sim-live-region'
  | 'sim-include-aaa'
  | 'toolbar-locale-select'
  | 'toolbar-profile-select'
  | 'toolbar-hints-select'
  | 'tab-issues'
  | 'tab-keyboard'
  | 'tab-contrast'
  | 'tab-screen-reader'
  | 'tab-language'
  | 'tab-manual'
  | 'filter-cat-all'
  | 'filter-cat-keyboard'
  | 'filter-cat-contrast'
  | 'filter-cat-screen-reader'
  | 'filter-cat-plain-language'
  | 'filter-sev-all'
  | 'filter-sev-error'
  | 'filter-sev-warning'
  | 'filter-lvl-all'
  | 'filter-lvl-A'
  | 'filter-lvl-AA'
  | 'filter-lvl-AAA'
  | 'filter-group-rule'
  | 'filter-disability'
  | 'filter-confidence'
  | 'restore-muted-rules'
  | 'copy-ignore-rules'
  | 'linear-filter-components'
  | 'linear-filter-linear-all'
  | 'linear-filter-linear-hidden'
  | 'lang-filter-all'
  | 'lang-filter-plain-language'
  | 'lang-filter-gender-neutral'
  | 'lang-filter-ambiguous-text'
  | 'card-test-color'
  | 'card-restore-color'
  | 'card-mute-rule'
  | 'card-copy-selector'
  | 'card-wcag-link'
  | 'card-focus-element'
  | 'banner-scope-to-inspected'
  | 'banner-clear-scope'
  | 'lang-copy-suggestion'
  | 'manual-status-pending'
  | 'manual-status-pass'
  | 'manual-status-fail'
  | 'manual-status-not-applicable'
  | 'triage-urgent'
  | 'triage-quick-wins'
  | 'triage-template'
  | 'triage-view-plan'
  | 'triage-sort'
  | 'triage-copy-plan'
  | 'filter-reset-all'
  | 'card-copy-ticket';

export const PANEL_HINTS: Record<PanelHintKey, PanelHintEntry> = {
  'panel-dock': {
    title: 'Posição do painel',
    description:
      'Alterna o acoplamento do painel entre direita, esquerda e base para não cobrir a área que você está inspecionando.',
  },
  'panel-minimize': {
    title: 'Minimizar ou expandir',
    description:
      'Recolhe o corpo do painel deixando só o cabeçalho visível (atalho: Esc quando não houver tooltip aberto).',
  },
  'panel-close': {
    title: 'Fechar auditor',
    description:
      'Remove o painel e desativa os destaques visuais e simuladores na página (atalho: Shift+Esc).',
  },
  'toggle-toolbar-section': {
    title: 'Recolher ferramentas e simuladores',
    description:
      'Oculta exportadores, overlays e simuladores para liberar mais altura vertical para a lista de ocorrências.',
  },
  'toggle-filter-section': {
    title: 'Recolher barra de filtros',
    description:
      'Oculta a busca e os filtros ativos preservando o resumo numérico de filtros aplicados.',
  },
  'toggle-expand-errors': {
    title: 'Ampliar área de erros',
    description:
      'Recolhe ou restaura simultaneamente a barra de ferramentas e os filtros para focar só nos problemas detectados.',
  },
  'toolbar-revalidate': {
    title: 'Revalidar página',
    description:
      'Executa novamente toda a auditoria WCAG/eMAG no estado atual do DOM, incluindo elementos recém-renderizados.',
  },
  'toolbar-picker': {
    title: 'Inspetor de acessibilidade',
    description:
      'Permite clicar em qualquer elemento da página para ver role ARIA, nome acessível, contraste WCAG/APCA e escopo isolado.',
  },
  'toolbar-export-html': {
    title: 'Relatório HTML completo',
    description:
      'Baixa uma página HTML autônoma com resumo executivo, impacto por deficiência, recomendações e exemplos Antes/Depois.',
  },
  'toolbar-export-csv': {
    title: 'Planilha CSV',
    description:
      'Exporta os achados em colunas CSV para importação em Excel, Jira, Azure DevOps ou planilhas de acompanhamento.',
  },
  'toolbar-export-json': {
    title: 'Dados estruturados JSON',
    description:
      'Exporta o relatório bruto completo em JSON. Pode ser reimportado depois via "Comparar JSON" para medir regressões.',
  },
  'toolbar-export-sarif': {
    title: 'SARIF v2.1.0 (CI/CD)',
    description:
      'Formato padronizado (Static Analysis Results Interchange Format) compatível com GitHub Code Scanning, VS Code e pipelines CI.',
  },
  'toolbar-export-vpat': {
    title: 'VPAT / ACR (Markdown)',
    description:
      'Gera rascunho de Voluntary Product Accessibility Template mapeado à EN 301 549 e WCAG 2.2 para auditorias e licitações.',
  },
  'toolbar-export-earl': {
    title: 'W3C EARL 1.0 (JSON-LD)',
    description:
      'Exporta asserções semânticas padronizadas no formato W3C Evaluation and Report Language para auditorias formais.',
  },
  'toolbar-export-evidence-zip': {
    title: 'Pacote ZIP de Evidências',
    description:
      'Empacota HTML, JSON, SARIF, VPAT Markdown e EARL 1.0 em um único arquivo ZIP auditável para SEI, Jira ou auditorias.',
  },
  'toolbar-compare-json': {
    title: 'Comparar com auditoria anterior',
    description:
      'Carrega um JSON salvo anteriormente para destacar erros resolvidos, novos problemas e variação líquida entre versões.',
  },
  'overlay-tab': {
    title: 'Overlay Ordem do Tab (Alt+1)',
    description:
      'Desenha a sequência numérica exata que um usuário de teclado percorre ao pressionar Tab (WCAG 2.4.3 Ordem de Foco).',
  },
  'overlay-issues': {
    title: 'Overlay Destaques de Erro (Alt+2)',
    description:
      'Marca diretamente na página os elementos com violações e avisos para identificação visual rápida.',
  },
  'overlay-sr': {
    title: 'Overlay Leitor de Tela (Alt+3)',
    description:
      'Exibe badges com role semântico e nome acessível calculado exatamente como NVDA, JAWS ou VoiceOver interpretam.',
  },
  'overlay-landmarks': {
    title: 'Overlay Landmarks e H1–H6 (Alt+4)',
    description:
      'Destaca regiões semânticas (<main>, <nav>, <header>, role=*) e níveis de título usados por leitores de tela para navegar por atalhos.',
  },
  'overlay-targets': {
    title: 'Overlay Áreas de Alvo (Alt+5)',
    description:
      'Sinaliza botões e links com área clicável menor que 24×24 CSS px (WCAG 2.5.8) que dificultam o toque para pessoas com tremor motor.',
  },
  'toolbar-vision-select': {
    title: 'Simulador de visão e daltonismo',
    description:
      'Aplica filtros SVG/CSS simulando protanopia, deuteranopia, tritanopia, acromatopsia, baixa visão, túnel, dislexia e Modo Alto Contraste.',
  },
  'toolbar-viewport-select': {
    title: 'Simulador de zoom e viewport',
    description:
      'Testa responsividade com zoom 200%, 400% e largura mínima de 320px (WCAG 1.4.10 Refluxo) sem rolagem horizontal dupla.',
  },
  'sim-focus-tracker': {
    title: 'Rastreador de foco ao vivo',
    description:
      'Exibe rastro e indicador destacado do elemento com foco atual ao navegar com Tab para validar visibilidade contínua (WCAG 2.4.7).',
  },
  'sim-keyboard-only': {
    title: 'Modo Somente Teclado',
    description:
      'Bloqueia cliques do mouse/ponteiro na página para forçar o teste real de todos os fluxos apenas com Tab, Enter, Espaço e setas.',
  },
  'toolbar-dynamic-focus-test': {
    title: 'Teste dinâmico de armadilhas de foco',
    description:
      'Percorre elementos focáveis programaticamente para detectar armadilhas de teclado (keyboard traps — WCAG 2.1.2) onde o Tab fica preso.',
  },
  'toolbar-dynamic-states-test': {
    title: 'Auditoria de estados dinâmicos',
    description:
      'Interage com modais, abas, acordeões e formulários ocultos para revelar e auditar conteúdos que não aparecem no carregamento inicial.',
  },
  'sim-text-spacing': {
    title: 'Espaçamento de Texto (WCAG 1.4.12)',
    description:
      'Injeta altura de linha 1.5×, espaçamento entre palavras/letras e parágrafos exigidos pela WCAG 1.4.12 para detectar cortes ou sobreposição.',
  },
  'sim-reduced-motion': {
    title: 'Reduzir Movimento (WCAG 2.3.3)',
    description:
      'Simula prefers-reduced-motion: reduce pausando transições e animações que causam desconforto vestibular ou crises fotossensíveis.',
  },
  'sim-live-region': {
    title: 'Monitor de regiões aria-live (4.1.3)',
    description:
      'Exibe HUD ao vivo com anúncios disparados em aria-live/status/alert e sinaliza anti-patterns como injeção preenchida ou excesso de assertive.',
  },
  'sim-spa-watch': {
    title: 'Monitoramento automático (SPA)',
    description:
      'Observa mutações no DOM com MutationObserver e reaudita automaticamente quando rotas ou modais mudam sem recarregar a página.',
  },
  'sim-magnifier': {
    title: 'Lupa de tela 2×',
    description:
      'Simula lente de aumento de 200% seguindo o cursor para verificar se rótulos ficam distantes dos campos ou controles dependem de visão global.',
  },
  'sim-voice-control': {
    title: 'Simulador de Controle por Voz (WCAG 2.5.3)',
    description:
      'Exibe etiquetas numéricas e verifica se o texto visível corresponde ao nome acessível, essencial para Voice Access e Dragon.',
  },
  'sim-screen-curtain': {
    title: 'Cortina de Tela',
    description:
      'Escurece visualmente a página simulando uso cego com leitor de tela para validar se a interface continua compreensível só pela semântica.',
  },
  'sim-motor-tremor': {
    title: 'Simulador de Tremor Motor',
    description:
      'Adiciona oscilação de ±8px ao cursor e exige precisão realista para evidenciar botões pequenos ou muito próximos (WCAG 2.5.8).',
  },
  'sim-include-aaa': {
    title: 'Incluir critérios Nível AAA',
    description:
      'Ativa verificações mais rigorosas (ex.: contraste 7:1, sem justificativa de bloco), recomendadas para maior inclusão além do nível AA.',
  },
  'toolbar-locale-select': {
    title: 'Idioma dos relatórios exportados',
    description:
      'Define o idioma (PT-BR, EN ou ES) usado ao gerar relatórios HTML, SARIF e VPAT para equipes e clientes internacionais.',
  },
  'toolbar-profile-select': {
    title: 'Perfil de conformidade normativa',
    description:
      'Seleciona o referencial legal exibido nos cards e exportações: eMAG 3.1 (Brasil), EN 301 549 (UE), RGAA 4.1 (França) ou WCAG 2.2 AA/AAA.',
  },
  'tab-issues': {
    title: 'Aba Problemas',
    description:
      'Lista todos os erros e avisos detectados com filtro por categoria, severidade, nível WCAG, deficiência atingida e busca.',
  },
  'tab-keyboard': {
    title: 'Aba Ordem de Teclado',
    description:
      'Mostra a lista sequencial de todos os elementos focáveis e identifica saltos quebrados ou tabindex positivo prejudicial.',
  },
  'tab-contrast': {
    title: 'Aba Contraste',
    description:
      'Inspeciona cada bloco de texto medindo razão WCAG 2.x (4.5:1 / 3:1), contraste perceptual APCA Lc e sugestão automática de cor acessível.',
  },
  'tab-screen-reader': {
    title: 'Aba Leitor de Tela',
    description:
      'Permite inspecionar nomes acessíveis, roles ARIA e a ordem linear de leitura incluindo textos ocultos com aria-hidden="true".',
  },
  'tab-language': {
    title: 'Aba Linguagem Simples',
    description:
      'Avalia legibilidade (índice Flesch), jargão jurídico, expressões com viés de gênero e textos vagos (WCAG 3.1.5 / Cognitiva).',
  },
  'tab-manual': {
    title: 'Aba Checklist Manual',
    description:
      'Roteiro persistente para validações que exigem julgamento humano (ex.: qualidade de alt text, legendas, atalhos), salvo por URL.',
  },
  'filter-cat-all': {
    title: 'Todas as categorias',
    description: 'Exibe ocorrências de teclado, contraste, leitor de tela e linguagem juntas.',
  },
  'filter-cat-keyboard': {
    title: 'Categoria Teclado',
    description:
      'Filtra barreiras de navegação sem mouse: foco invisível, armadilhas, área clicável pequena e ordem de Tab.',
  },
  'filter-cat-contrast': {
    title: 'Categoria Contraste',
    description:
      'Filtra textos e gráficos abaixo da razão mínima de luminância exigida para baixa visão e daltonismo.',
  },
  'filter-cat-screen-reader': {
    title: 'Categoria Leitor de Tela',
    description:
      'Filtra falhas de semântica HTML/ARIA, imagens sem alt, labels ausentes e hierarquia quebrada.',
  },
  'filter-cat-plain-language': {
    title: 'Categoria Linguagem',
    description:
      'Filtra trechos com frases longas, siglas sem explicação, linguagem excludente ou instruções ambíguas.',
  },
  'filter-sev-all': {
    title: 'Erros e Avisos',
    description: 'Exibe tanto falhas bloqueantes (Erros) quanto recomendações e alertas (Avisos).',
  },
  'filter-sev-error': {
    title: 'Somente Erros',
    description:
      'Exibe apenas violações diretas de critérios obrigatórios que bloqueiam ou impedem o uso por tecnologias assistivas.',
  },
  'filter-sev-warning': {
    title: 'Somente Avisos',
    description:
      'Exibe apenas alertas preventivos e boas práticas que precisam de verificação contextual ou melhoria recomendada.',
  },
  'filter-lvl-all': {
    title: 'Todos os níveis WCAG',
    description: 'Exibe critérios de conformidade A, AA e AAA sem restrição de nível.',
  },
  'filter-lvl-A': {
    title: 'WCAG Nível A (Essencial)',
    description:
      'Requisitos mínimos básicos; sem eles, barreiras graves tornam a página impossível de usar para vários grupos.',
  },
  'filter-lvl-AA': {
    title: 'WCAG Nível AA (Padrão Legal)',
    description:
      'Referência adotada pela maioria das leis e normas (LBI, eMAG, EN 301 549, ADA), incluindo contraste 4.5:1 e refluxo.',
  },
  'filter-lvl-AAA': {
    title: 'WCAG Nível AAA (Excelência)',
    description:
      'Nível mais alto de acessibilidade (ex.: contraste 7:1, sem tempo limite). Exige marcar "Nível AAA" na barra de ferramentas.',
  },
  'filter-group-rule': {
    title: 'Agrupar ocorrências por regra',
    description:
      'Consolida dezenas de repetições da mesma regra em um único card com chips clicáveis para cada seletor afetado.',
  },
  'filter-disability': {
    title: 'Filtrar por deficiência (EN 301 549 4.2)',
    description:
      'Mostra apenas problemas que atingem um perfil específico (ex.: cegueira, baixa visão, surdez, motora, cognitiva/dislexia).',
  },
  'filter-confidence': {
    title: 'Filtrar por confiança do achado',
    description:
      'Separa violações determinísticas (Certeza) de heurísticas contextuais que exigem revisão humana (Precisa revisar).',
  },
  'restore-muted-rules': {
    title: 'Restaurar regras silenciadas',
    description:
      'Volta a exibir todas as regras que foram temporariamente ocultadas nesta sessão com "Silenciar regra".',
  },
  'copy-ignore-rules': {
    title: 'Copiar flag para CLI/CI',
    description:
      'Copia `--ignore-rules ...` pronta para colar no comando de auditoria em terminal ou pipeline de integração contínua.',
  },
  'linear-filter-components': {
    title: 'Visão de componentes',
    description:
      'Lista botões, links, campos e landmarks com o nome acessível exato calculado conforme a especificação AccName.',
  },
  'linear-filter-linear-all': {
    title: 'Fluxo de leitura linear completo',
    description:
      'Mostra todo o texto da página na ordem sequencial em que um leitor de tela percorre o conteúdo do início ao fim.',
  },
  'linear-filter-linear-hidden': {
    title: 'Blocos ocultos com aria-hidden="true"',
    description:
      'Exibe conteúdo visível na tela que foi silenciado para leitores de tela — útil para achar textos importantes ocultos por engano.',
  },
  'lang-filter-all': {
    title: 'Todos os achados de linguagem',
    description: 'Mostra sugestões de linguagem simples, escrita inclusiva e clareza textual.',
  },
  'lang-filter-plain-language': {
    title: 'Linguagem Simples',
    description:
      'Identifica períodos muito longos, voz passiva excessiva e jargões difíceis para baixa escolaridade ou dislexia.',
  },
  'lang-filter-gender-neutral': {
    title: 'Linguagem Sem Gênero',
    description:
      'Detecta uso de masculino genérico e sugere formulações neutras e inclusivas equivalentes.',
  },
  'lang-filter-ambiguous-text': {
    title: 'Texto Dúbio ou Vago',
    description:
      'Sinaliza links genéricos ("clique aqui"), prazos imprecisos ("em tempo hábil") e siglas sem definição.',
  },
  'card-test-color': {
    title: 'Pré-visualizar cor acessível',
    description:
      'Aplica temporariamente a cor sugerida ao elemento na página ao vivo para testar legibilidade sem alterar seu código-fonte.',
  },
  'card-restore-color': {
    title: 'Restaurar cor original',
    description: 'Desfaz a pré-visualização temporária e volta às cores originais do elemento.',
  },
  'card-mute-rule': {
    title: 'Silenciar regra na sessão',
    description:
      'Oculta temporariamente todas as ocorrências desta ruleId na lista para focar em outras pendências (reversível a qualquer momento).',
  },
  'card-copy-selector': {
    title: 'Copiar seletor CSS',
    description:
      'Copia o caminho CSS único do elemento para localizar rápido no DevTools (Elements) ou no código-fonte.',
  },
  'card-wcag-link': {
    title: 'Documentação oficial WCAG',
    description:
      'Abre em nova aba o critério de sucesso correspondente da W3C com exemplos técnicos e exceções.',
  },
  'card-focus-element': {
    title: 'Localizar elemento na página',
    description: 'Rola a página até o elemento correspondente e destaca sua posição na tela.',
  },
  'banner-scope-to-inspected': {
    title: 'Restringir auditoria ao bloco',
    description:
      'Reaudita apenas este container e seus descendentes para validar componentes isolados sem ruído do restante da página.',
  },
  'banner-clear-scope': {
    title: 'Voltar para página inteira',
    description: 'Remove o recorte do componente inspecionado e audita novamente todo o documento.',
  },
  'lang-copy-suggestion': {
    title: 'Copiar reescrita sugerida',
    description: 'Copia o texto simplificado sugerido pronto para substituir no conteúdo original.',
  },
  'manual-status-pending': {
    title: 'Marcar como Pendente',
    description: 'Indica que este critério humano ainda precisa de validação na página atual.',
  },
  'manual-status-pass': {
    title: 'Marcar como Aprovado (OK)',
    description: 'Registra que o critério foi testado manualmente e atende à acessibilidade.',
  },
  'manual-status-fail': {
    title: 'Marcar como Falha',
    description:
      'Registra não conformidade manual para constar nos relatórios exportados (HTML, JSON e VPAT).',
  },
  'manual-status-not-applicable': {
    title: 'Marcar como Não Aplicável (N/A)',
    description:
      'Indica que a página não possui o recurso avaliado (ex.: áudio/vídeo ou limite de tempo).',
  },
  'triage-urgent': {
    title: 'Focar nos Urgentes (Bloqueadores e Críticos)',
    description:
      'Filtra apenas as falhas com maior impacto real nos usuários e maior recuperação de pontos na nota.',
  },
  'triage-quick-wins': {
    title: 'Focar em Ganhos Rápidos (~5 min)',
    description:
      'Mostra apenas correções simples de atributo ou CSS que podem ser aplicadas rapidamente para elevar a conformidade.',
  },
  'triage-template': {
    title: 'Focar no Template Global (Cabeçalho/Menu/Rodapé)',
    description:
      'Mostra problemas em áreas compartilhadas do portal; corrigir uma vez resolve todas as páginas que usam o mesmo layout.',
  },
  'triage-view-plan': {
    title: 'Modo Plano de Ação',
    description:
      'Exibe as tarefas agrupadas e ordenadas por prioridade real, com esforço estimado, região da página e ganho de pontos.',
  },
  'triage-sort': {
    title: 'Ordenação da lista de problemas',
    description:
      'Permite ordenar os problemas por prioridade de impacto, severidade (Erros antes) ou ordem original no DOM.',
  },
  'triage-copy-plan': {
    title: 'Copiar Plano de Ação em Markdown',
    description:
      'Copia um resumo executivo e técnico com lista de tarefas priorizadas e exemplos pronto para colar no Jira, GitHub ou SEI.',
  },
  'filter-reset-all': {
    title: 'Limpar todos os filtros ativos',
    description:
      'Restaura categoria, severidade, nível WCAG, deficiência, confiança, foco de prioridade e busca de texto.',
  },
  'card-copy-ticket': {
    title: 'Copiar tarefa pronta em Markdown',
    description:
      'Copia um chamado estruturado com prioridade, quem é afetado, o que alterar, seletor CSS e exemplo Antes/Depois.',
  },
  'toolbar-hints-select': {
    title: 'Exibição dos hints (dicas)',
    description:
      'Define se as dicas flutuantes aparecem por 3 segundos (padrão), ficam fixas até sair do controle ou ficam desativadas.',
  },
};

/**
 * Anexa hint padronizado ao elemento via `data-hint` e `data-hint-title` sem duplicar `title` nativo.
 */
export function applyControlHint(el: HTMLElement, key: PanelHintKey): void {
  const entry = PANEL_HINTS[key];
  el.setAttribute('data-hint-title', entry.title);
  el.setAttribute('data-hint', entry.description);
}

/**
 * Anexa texto dinâmico de hint ao elemento via `data-hint` e `data-hint-title` opcional.
 */
export function applyRawHint(el: HTMLElement, description: string, title?: string): void {
  el.setAttribute('data-hint', description);
  if (title) {
    el.setAttribute('data-hint-title', title);
  } else {
    el.removeAttribute('data-hint-title');
  }
}

export const HINT_MODE_STORAGE_KEY = 'wcag-auditor-hint-mode';
export const HINT_AUTO_HIDE_MS = 3000;

export const HINT_DISPLAY_MODE_LABELS: Readonly<Record<HintDisplayMode, string>> = {
  'auto-3s': 'Hints (3s)',
  off: 'Sem Hints',
  sticky: 'Hints Fixos',
};

function isValidHintDisplayMode(value: unknown): value is HintDisplayMode {
  return value === 'off' || value === 'auto-3s' || value === 'sticky';
}

/**
 * Carrega a preferência de exibição dos hints (`auto-3s` padrão, `off` ou `sticky`) de forma segura.
 */
export function loadPersistedHintMode(storage?: Storage): HintDisplayMode {
  try {
    const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    const saved = target?.getItem(HINT_MODE_STORAGE_KEY);
    return isValidHintDisplayMode(saved) ? saved : 'auto-3s';
  } catch {
    return 'auto-3s';
  }
}

/**
 * Persiste a preferência de exibição dos hints (`off`, `auto-3s` ou `sticky`) sem falhar em ambientes restritos.
 */
export function savePersistedHintMode(mode: HintDisplayMode, storage?: Storage): void {
  try {
    const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    target?.setItem(HINT_MODE_STORAGE_KEY, mode);
  } catch {
    // Ambiente sem suporte ou acesso restrito a localStorage
  }
}

const TOOLTIP_ID = 'wcag-panel-hint-tooltip';
const HIDE_DELAY_MS = 120;

/**
 * Controlador de tooltip acessível (WCAG 1.4.13: visível em hover/foco, hoverable e dispensável com Esc)
 * dentro do Shadow DOM do painel, com suporte a desligar (`off`), 3s (`auto-3s`) ou fixo (`sticky`).
 */
export class PanelHintTooltipController {
  private readonly doc: Document;
  private readonly panelEl: HTMLElement;
  private readonly tooltipEl: HTMLDivElement;
  private readonly titleEl: HTMLDivElement;
  private readonly bodyEl: HTMLDivElement;
  private mode: HintDisplayMode;
  private activeTrigger: HTMLElement | null = null;
  private previousDescribedBy: string | null = null;
  private hoveredTrigger: HTMLElement | null = null;
  private focusedTrigger: HTMLElement | null = null;
  private isPointerOverTooltip = false;
  private hideTimer: ReturnType<typeof setTimeout> | null = null;
  private autoHideTimer: ReturnType<typeof setTimeout> | null = null;
  private suppressFocusDepth = 0;

  constructor(doc: Document, panelEl: HTMLElement, initialMode: HintDisplayMode = 'auto-3s') {
    this.doc = doc;
    this.panelEl = panelEl;
    this.mode = initialMode;

    this.tooltipEl = doc.createElement('div');
    this.tooltipEl.id = TOOLTIP_ID;
    this.tooltipEl.className = 'hint-tooltip';
    this.tooltipEl.setAttribute('role', 'tooltip');
    this.tooltipEl.hidden = true;

    this.titleEl = doc.createElement('div');
    this.titleEl.className = 'hint-tooltip-title';
    this.bodyEl = doc.createElement('div');
    this.bodyEl.className = 'hint-tooltip-body';
    this.tooltipEl.append(this.titleEl, this.bodyEl);
    this.panelEl.appendChild(this.tooltipEl);

    this.bindEvents();
  }

  private bindEvents(): void {
    this.panelEl.addEventListener('mouseover', (event) => {
      const target = this.findHintTrigger(event.target);
      if (target) {
        this.hoveredTrigger = target;
        this.cancelScheduledHide();
        this.showForTrigger(target);
      }
    });

    this.panelEl.addEventListener('mouseout', (event) => {
      const target = this.findHintTrigger(event.target);
      if (!target) {
        return;
      }
      const nextTarget = event.relatedTarget as Node | null;
      if (nextTarget && (target.contains(nextTarget) || this.tooltipEl.contains(nextTarget))) {
        return;
      }
      if (this.hoveredTrigger === target) {
        this.hoveredTrigger = null;
      }
      this.scheduleHideIfInactive();
    });

    this.panelEl.addEventListener('focusin', (event) => {
      if (this.suppressFocusDepth > 0) {
        return;
      }
      const target = this.findHintTrigger(event.target);
      if (target) {
        this.focusedTrigger = target;
        this.cancelScheduledHide();
        this.showForTrigger(target);
      }
    });

    this.panelEl.addEventListener('focusout', (event) => {
      const target = this.findHintTrigger(event.target);
      if (target && this.focusedTrigger === target) {
        this.focusedTrigger = null;
      }
      const nextTarget = event.relatedTarget as Node | null;
      if (nextTarget && this.tooltipEl.contains(nextTarget)) {
        return;
      }
      this.scheduleHideIfInactive();
    });

    this.tooltipEl.addEventListener('mouseenter', () => {
      this.isPointerOverTooltip = true;
      this.cancelScheduledHide();
      this.cancelAutoHide();
    });

    this.tooltipEl.addEventListener('mouseleave', () => {
      this.isPointerOverTooltip = false;
      this.scheduleHideIfInactive();
      if (!this.tooltipEl.hidden && (this.hoveredTrigger || this.focusedTrigger)) {
        this.scheduleAutoHide();
      }
    });

    this.panelEl.addEventListener('click', (event) => {
      if (event.target instanceof Node && this.tooltipEl.contains(event.target)) {
        return;
      }
      if (this.findHintTrigger(event.target) && !this.tooltipEl.hidden) {
        this.hide();
      }
    });
  }

  /**
   * Retorna o modo atual de exibição dos hints (`off`, `auto-3s` ou `sticky`).
   */
  public getMode(): HintDisplayMode {
    return this.mode;
  }

  /**
   * Atualiza o modo de exibição dos hints (`Sem Hints`, `Hints (3s)` ou `Hints Fixos`).
   */
  public setMode(mode: HintDisplayMode): void {
    this.mode = mode;
    if (mode === 'off') {
      this.hide();
      return;
    }
    if (mode === 'sticky') {
      this.cancelAutoHide();
      return;
    }
    if (!this.tooltipEl.hidden && !this.isPointerOverTooltip) {
      this.scheduleAutoHide();
    }
  }

  private cancelAutoHide(): void {
    if (this.autoHideTimer !== null) {
      clearTimeout(this.autoHideTimer);
      this.autoHideTimer = null;
    }
  }

  private scheduleAutoHide(): void {
    this.cancelAutoHide();
    if (this.mode !== 'auto-3s') {
      return;
    }
    this.autoHideTimer = setTimeout(() => {
      this.autoHideTimer = null;
      if (this.mode === 'auto-3s' && !this.isPointerOverTooltip) {
        this.hide();
      }
    }, HINT_AUTO_HIDE_MS);
  }

  private findHintTrigger(rawTarget: EventTarget | null): HTMLElement | null {
    if (!rawTarget || !(rawTarget instanceof Element)) {
      return null;
    }
    const found = rawTarget.closest('[data-hint]');
    return found instanceof HTMLElement ? found : null;
  }

  private cancelScheduledHide(): void {
    if (this.hideTimer !== null) {
      clearTimeout(this.hideTimer);
      this.hideTimer = null;
    }
  }

  private scheduleHideIfInactive(): void {
    this.cancelScheduledHide();
    if (!this.hoveredTrigger && !this.focusedTrigger && !this.isPointerOverTooltip) {
      this.hideTimer = setTimeout(() => {
        if (!this.hoveredTrigger && !this.focusedTrigger && !this.isPointerOverTooltip) {
          this.hide();
        }
      }, HIDE_DELAY_MS);
    }
  }

  private restoreTriggerAria(): void {
    if (!this.activeTrigger) {
      return;
    }
    if (this.previousDescribedBy) {
      this.activeTrigger.setAttribute('aria-describedby', this.previousDescribedBy);
    } else {
      this.activeTrigger.removeAttribute('aria-describedby');
    }
    this.activeTrigger = null;
    this.previousDescribedBy = null;
  }

  private showForTrigger(trigger: HTMLElement): void {
    if (this.mode === 'off') {
      return;
    }
    const description = trigger.getAttribute('data-hint');
    if (!description) {
      return;
    }
    const title = trigger.getAttribute('data-hint-title') || '';

    if (this.activeTrigger && this.activeTrigger !== trigger) {
      this.restoreTriggerAria();
    }

    if (this.activeTrigger !== trigger) {
      const existingDescribedBy = trigger.getAttribute('aria-describedby');
      this.previousDescribedBy = existingDescribedBy;
      const tokens = existingDescribedBy
        ? existingDescribedBy.split(/\s+/).filter((t) => t && t !== TOOLTIP_ID)
        : [];
      tokens.push(TOOLTIP_ID);
      trigger.setAttribute('aria-describedby', tokens.join(' '));
      this.activeTrigger = trigger;
    }

    this.titleEl.textContent = title;
    this.titleEl.hidden = title.length === 0;
    this.bodyEl.textContent = description;
    this.tooltipEl.hidden = false;
    this.positionTooltip(trigger);
    if (this.mode === 'auto-3s') {
      this.scheduleAutoHide();
    } else {
      this.cancelAutoHide();
    }
  }

  private positionTooltip(trigger: HTMLElement): void {
    const panelRect = this.panelEl.getBoundingClientRect();
    const triggerRect = trigger.getBoundingClientRect();
    if (panelRect.width <= 0 || panelRect.height <= 0) {
      this.tooltipEl.style.top = '48px';
      this.tooltipEl.style.left = '12px';
      return;
    }

    const tooltipRect = this.tooltipEl.getBoundingClientRect();
    const estWidth = tooltipRect.width > 0 ? tooltipRect.width : 260;
    const estHeight = tooltipRect.height > 0 ? tooltipRect.height : 72;

    const padding = 8;
    const relLeft = triggerRect.left - panelRect.left;
    const maxLeft = Math.max(padding, panelRect.width - estWidth - padding);
    const clampedLeft = Math.min(Math.max(padding, relLeft), maxLeft);

    const belowTop = triggerRect.bottom - panelRect.top + 6;
    const aboveTop = triggerRect.top - panelRect.top - estHeight - 6;
    const fitsBelow = belowTop + estHeight <= panelRect.height - padding;
    const top = fitsBelow || aboveTop < padding ? Math.max(padding, belowTop) : aboveTop;

    this.tooltipEl.style.left = `${Math.round(clampedLeft)}px`;
    this.tooltipEl.style.top = `${Math.round(top)}px`;
  }

  /**
   * Garante que o tooltip esteja montado após re-renderizações e oculta estado obsoleto.
   */
  public hide(): void {
    this.cancelScheduledHide();
    this.cancelAutoHide();
    this.hoveredTrigger = null;
    this.focusedTrigger = null;
    this.isPointerOverTooltip = false;
    this.restoreTriggerAria();
    this.tooltipEl.hidden = true;
    if (this.tooltipEl.parentNode !== this.panelEl) {
      this.panelEl.appendChild(this.tooltipEl);
    }
  }

  /**
   * Fecha o tooltip se estiver visível (WCAG 1.4.13 — dispensável por Esc). Retorna `true` se fechou.
   */
  public dismiss(): boolean {
    if (this.tooltipEl.hidden) {
      return false;
    }
    this.hide();
    return true;
  }

  /**
   * Executa callback suprimindo eventos `focusin` programáticos (ex.: restauração de foco pós-render).
   */
  public runWithFocusSuppressed(fn: () => void): void {
    this.suppressFocusDepth += 1;
    try {
      fn();
    } finally {
      this.suppressFocusDepth -= 1;
    }
  }

  public getDocument(): Document {
    return this.doc;
  }
}
