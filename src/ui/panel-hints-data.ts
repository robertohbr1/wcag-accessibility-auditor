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
  | 'toggle-triage-section'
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
  | 'toolbar-route-history'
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
  | 'sim-narrator'
  | 'sim-text-zoom'
  | 'sim-forced-colors'
  | 'sim-include-aaa'
  | 'toolbar-locale-select'
  | 'toolbar-profile-select'
  | 'toolbar-hints-select'
  | 'tab-issues'
  | 'tab-keyboard'
  | 'tab-contrast'
  | 'tab-screen-reader'
  | 'tab-structure'
  | 'tab-language'
  | 'tab-manual'
  | 'tab-coverage'
  | 'filter-cat-all'
  | 'filter-cat-keyboard'
  | 'filter-cat-contrast'
  | 'filter-cat-screen-reader'
  | 'filter-cat-plain-language'
  | 'filter-cat-usability'
  | 'filter-content-editor'
  | 'toolbar-export-statement'
  | 'toolbar-export-jira'
  | 'toolbar-export-azure'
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
  | 'filter-only-new'
  | 'pin-session-baseline'
  | 'filter-show-suppressed'
  | 'copy-suppressions-rc'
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
  | 'card-suppress-issue'
  | 'card-goto-manual'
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
  | 'guided-review-start'
  | 'guided-review-prev'
  | 'guided-review-next'
  | 'guided-review-exit'
  | 'triage-urgent'
  | 'triage-quick-wins'
  | 'triage-template'
  | 'triage-view-plan'
  | 'triage-sort'
  | 'triage-copy-plan'
  | 'triage-close'
  | 'filter-reset-all'
  | 'card-copy-ticket'
  | 'card-speak-element'
  | 'card-win-narrator'
  | 'card-html-preview'
  | 'card-capture-evidence'
  | 'structure-filter-outline'
  | 'structure-filter-landmarks'
  | 'structure-filter-headings'
  | 'structure-filter-links'
  | 'structure-filter-buttons'
  | 'structure-filter-visual-order'
  | 'structure-search'
  | 'structure-only-problems'
  | 'structure-quick-fix'
  | 'banner-restore-html-edits'
  | 'card-live-fix-quick'
  | 'banner-apply-all-fixes'
  | 'banner-copy-html-edits'
  | 'banner-copy-live-diff'
  | 'banner-download-live-json'
  | 'toolbar-audit-attachments'
  | 'sim-keyboard-recorder'
  | 'panel-ui-mode'
  | 'panel-width-toggle'
  | 'panel-shortcuts-help'
  | 'quick-revalidate'
  | 'quick-picker'
  | 'quick-export-toggle'
  | 'quick-presets-toggle'
  | 'quick-command-palette'
  | 'reset-all-simulators'
  | 'stepper-prev'
  | 'stepper-next'
  | 'stepper-focus'
  | 'stepper-fix'
  | 'toggle-hide-passed-fixes'
  | 'group-fix-rule'
  | 'card-more-menu'
  | 'filter-in-viewport'
  | 'filter-follow-focus'
  | 'persona-select'
  | 'save-filter-preset'
  | 'sim-keyboard-smoke'
  | 'sim-journey-accumulator'
  | 'sim-diff-audit'
  | 'banner-filter-element'
  | 'banner-export-before-after'
  | 'card-toggle-unmark'
  | 'banner-toggle-clean-view'
  | 'banner-hold-original'
  | 'quick-region-scope'
  | 'stepper-focus-mode'
  | 'toolbar-form-validation-test'
  | 'toggle-search-operators'
  | 'toggle-more-tabs'
  | 'live-fixes-undo'
  | 'live-fixes-redo'
  | 'panel-theme-toggle'
  | 'sim-no-css'
  | 'toolbar-quick-matrix'
  | 'toolbar-print-audit'
  | 'quick-copy-short-summary'
  | 'card-copy-ai-prompt'
  | 'preset-guided-workflow'
  | 'toolbar-skip-link-check'
  | 'sim-text-expansion-rtl'
  | 'toolbar-media-gallery'
  | 'toolbar-palette-matrix'
  | 'toolbar-tolerant-formats'
  | 'filter-cat-security'
  | 'toolbar-active-modal'
  | 'toolbar-form-gallery'
  | 'toolbar-table-xray'
  | 'toolbar-return-focus'
  | 'toolbar-third-party-privacy'
  | 'toolbar-hover-content'
  | 'toolbar-headers-recipe'
  | 'toolbar-security-xray'
  | 'toolbar-export-signoff'
  | 'panel-manual-guide'
  | 'quick-baseline-toggle'
  | 'quick-viewport-filter'
  | 'quick-export-annotated-map'
  | 'quick-open-calibrator'
  | 'quick-export-team-config'
  | 'quick-import-team-config'
  | 'preset-keyboard'
  | 'preset-low-vision'
  | 'preset-screen-reader'
  | 'preset-content'
  | 'preset-onboarding-tour'
  | 'preset-reset'
  | 'status-score-wcag'
  | 'status-score-usability'
  | 'status-score-security'
  | 'status-session-diff'
  | 'banner-copy-pr-summary'
  | 'card-group-ai-prompt'
  | 'card-toggle-accordion'
  | 'filter-clear-search'
  | 'filter-clear-suppressions'
  | 'page-type-suggest'
  | 'minimized-pill-expand'
  | 'toolbar-focus-contrast'
  | 'filter-group-component'
  | 'filter-hide-reviewed'
  | 'card-toggle-reviewed'
  | 'toolbar-executive-checkup'
  | 'filter-only-autofix'
  | 'card-copy-evidence';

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
  'toggle-triage-section': {
    title: 'Recolher faixa "Por onde começar"',
    description:
      'Oculta os atalhos de triagem rápida e ordenação para liberar mais altura vertical para a lista de ocorrências.',
  },
  'toggle-expand-errors': {
    title: 'Ampliar área de erros',
    description:
      'Recolhe ou restaura simultaneamente a barra de ferramentas, os filtros e a faixa "Por onde começar" para focar só nos problemas detectados.',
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
      'Baixa uma página HTML autônoma com resumo executivo, impacto por deficiência, matriz de cobertura e exemplos Antes/Depois.',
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
      'Gera rascunho de Voluntary Product Accessibility Template mapeado à EN 301 549 e WCAG 2.2 com matriz de cobertura honesta.',
  },
  'toolbar-export-earl': {
    title: 'W3C EARL 1.0 (JSON-LD)',
    description:
      'Exporta asserções semânticas padronizadas no formato W3C Evaluation and Report Language para auditorias formais.',
  },
  'toolbar-export-evidence-zip': {
    title: 'Pacote ZIP de Evidências',
    description:
      'Empacota HTML, JSON, SARIF, VPAT Markdown, EARL 1.0 e Matriz de Cobertura em um único arquivo ZIP auditável.',
  },
  'toolbar-compare-json': {
    title: 'Comparar com auditoria anterior',
    description:
      'Carrega um JSON salvo anteriormente para destacar erros resolvidos, novos problemas e variação líquida entre versões.',
  },
  'toolbar-route-history': {
    title: 'Histórico e tendência da rota',
    description:
      'Exibe gráfico SVG de evolução da nota WCAG, tabela cronológica com deltas e opção de copiar ou limpar o histórico local.',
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
      'Roteiro persistente para validações que exigem julgamento humano e Revisão Guiada passo a passo, salvo por URL.',
  },
  'tab-coverage': {
    title: 'Aba Matriz de Cobertura & Tempos',
    description:
      'Mostra quais critérios WCAG têm cobertura automatizada, heurística, manual ou não testada, além do tempo por analisador.',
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
  'filter-only-new': {
    title: 'Filtrar somente novos achados',
    description:
      'Compara com a auditoria base da sessão nesta URL e exibe apenas problemas que surgiram após o baseline fixado.',
  },
  'pin-session-baseline': {
    title: 'Fixar execução atual como base',
    description:
      'Salva os achados atuais desta URL como referência para destacar regressões futuras com o selo NOVO.',
  },
  'filter-show-suppressed': {
    title: 'Mostrar ou ocultar itens suprimidos',
    description:
      'Alterna a exibição de ocorrências marcadas localmente como falso positivo ou risco aceito nesta página.',
  },
  'copy-suppressions-rc': {
    title: 'Copiar bloco para .a11yrc.json',
    description:
      'Copia o JSON governado de suppressions (regra, seletor, motivo, responsável e validade) pronto para o arquivo de configuração.',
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
  'card-suppress-issue': {
    title: 'Marcar falso positivo / risco aceito',
    description:
      'Suprime apenas este seletor nesta regra com justificativa, responsável e validade, e gera o trecho para .a11yrc.json.',
  },
  'card-goto-manual': {
    title: 'Abrir item correspondente no Checklist Manual',
    description:
      'Salta para a aba Manual destacando o critério humano associado a este achado para validação e anotações.',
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
  'guided-review-start': {
    title: 'Iniciar Revisão Guiada',
    description:
      'Percorre passo a passo os achados heurísticos (Revisar) e os itens pendentes do checklist manual com destaque automático na página.',
  },
  'guided-review-prev': {
    title: 'Passo anterior da revisão',
    description: 'Volta para o achado ou item manual anterior na Revisão Guiada.',
  },
  'guided-review-next': {
    title: 'Próximo passo da revisão',
    description: 'Avança para o próximo item pendente ou heurístico na Revisão Guiada.',
  },
  'guided-review-exit': {
    title: 'Sair da Revisão Guiada',
    description: 'Retorna para a visualização completa do Checklist Manual.',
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
  'triage-close': {
    title: 'Fechar "Por onde começar"',
    description:
      'Recolhe o quadro "Por onde começar". Você pode reabri-lo a qualquer momento no botão "Mostrar Por onde começar".',
  },
  'filter-reset-all': {
    title: 'Limpar todos os filtros ativos',
    description:
      'Restaura categoria, severidade, nível WCAG, deficiência, confiança, foco de prioridade, novos e busca de texto.',
  },
  'card-copy-ticket': {
    title: 'Copiar tarefa pronta em Markdown',
    description:
      'Copia um chamado estruturado com prioridade, quem é afetado, o que alterar, seletor CSS e exemplo Antes/Depois.',
  },
  'sim-narrator': {
    title: 'Narrador integrado (Speech Viewer)',
    description:
      'Lê o elemento atual em voz alta (pt-BR) e mostra o histórico de anúncios ARIA e regiões live em tempo real.',
  },
  'sim-text-zoom': {
    title: 'Zoom só de texto 200% (WCAG 1.4.4)',
    description:
      'Duplica o tamanho da fonte dos textos visíveis da página e destaca containers com overflow que passaram a recortar conteúdo.',
  },
  'sim-forced-colors': {
    title: 'Alto Contraste (Forced Colors)',
    description:
      'Simula o modo de alto contraste do Windows destacando bordas, links, ícones SVG e indicadores de foco que somem.',
  },
  'tab-structure': {
    title: 'Árvore de estrutura da página',
    description:
      'Lista navegável (estilo Insert+F7) de landmarks, cabeçalhos H1–H6 com alertas de salto de nível, links e botões.',
  },
  'card-speak-element': {
    title: 'Ouvir elemento no Narrador integrado',
    description:
      'Move o foco para o elemento selecionado e anuncia função, nome acessível, descrição, estados ARIA e landmark em voz alta.',
  },
  'card-win-narrator': {
    title: 'Focar para o Narrador do Windows',
    description:
      'Rola e foca o elemento selecionado minimizando o painel para você pressionar Win+Ctrl+Enter e testar no Narrador real.',
  },
  'card-html-preview': {
    title: 'Ajustar a correção manualmente',
    description:
      'Abre o editor da correção: o HTML/CSS é aplicado sozinho na página ao parar de digitar (Ctrl+Enter aplica na hora).',
  },
  'card-live-fix-quick': {
    title: 'Corrigir em 1 clique',
    description:
      'Aplica temporariamente a correção sugerida no elemento real da página. Clique de novo (↩ Desfazer) para voltar ao original.',
  },
  'card-capture-evidence': {
    title: 'Gerar/anexar evidência visual',
    description:
      'Gera um cartão SVG anotado (ou anexa um print PNG/JPG) embutido automaticamente no relatório HTML e no ZIP de evidências.',
  },
  'structure-filter-outline': {
    title: 'Árvore semântica (Outline)',
    description:
      'Exibe landmarks e cabeçalhos H1–H6 na ordem da página destacando saltos de nível.',
  },
  'structure-filter-landmarks': {
    title: 'Filtrar Landmarks',
    description: 'Lista regiões semânticas (header, nav, main, footer, aside, search).',
  },
  'structure-filter-headings': {
    title: 'Filtrar Cabeçalhos H1–H6',
    description: 'Mostra a hierarquia indentada de títulos e sinaliza pulos de nível.',
  },
  'structure-filter-links': {
    title: 'Filtrar Links',
    description: 'Lista os links da página e destaca aqueles sem nome acessível.',
  },
  'structure-filter-buttons': {
    title: 'Filtrar Botões',
    description: 'Lista os botões da página e destaca aqueles sem nome acessível.',
  },
  'structure-filter-visual-order': {
    title: 'Ordem Visual × DOM',
    description:
      'Destaca elementos onde flex-direction reverse ou CSS order fazem a ordem visual divergir da ordem de leitura/Tab no DOM.',
  },
  'structure-search': {
    title: 'Buscar na estrutura',
    description:
      'Filtra landmarks, cabeçalhos, links e botões por texto, role ou seletor (sem diferenciar acentos).',
  },
  'structure-only-problems': {
    title: 'Filtrar só com problema',
    description: 'Mostra apenas itens com salto de heading, nome vazio ou outra falha estrutural.',
  },
  'structure-quick-fix': {
    title: 'Correção rápida na árvore',
    description:
      'Permite ajustar o nível de um título ou definir aria-label em link/botão sem sair da aba Estrutura.',
  },
  'banner-restore-html-edits': {
    title: 'Restaurar todas as prévias HTML',
    description:
      'Reverte imediatamente todos os trechos HTML aplicados temporariamente na página para seus elementos originais.',
  },
  'banner-apply-all-fixes': {
    title: 'Aplicar todas as correções automáticas',
    description:
      'Aplica de uma vez as correções confiáveis (alt, aria-label, lang, rel, CSS de contraste etc.) para revalidar a página corrigida.',
  },
  'banner-copy-html-edits': {
    title: 'Copiar alterações em Markdown',
    description:
      'Copia o antes/depois de todas as correções aplicadas, pronto para colar em ticket ou pull request.',
  },
  'banner-copy-live-diff': {
    title: 'Copiar patch unificado (.diff)',
    description: 'Copia uma prévia em formato unified diff das alterações testadas na página.',
  },
  'banner-download-live-json': {
    title: 'Baixar JSON para audit:patch',
    description:
      'Baixa o pacote JSON das correções testadas para gerar/aplicar um patch local com npm run audit:patch.',
  },
  'toolbar-audit-attachments': {
    title: 'Auditar anexos e mídia da página',
    description:
      'Descobre links PDF/Office/legendas e elementos de vídeo/áudio e verifica acessibilidade em 1 clique.',
  },
  'sim-keyboard-recorder': {
    title: 'Gravar jornada de teclado (Playwright)',
    description:
      'Registra Tab, Shift+Tab, Enter, Espaço, Escape e setas para exportar um teste *.spec.ts pronto.',
  },
  'toolbar-hints-select': {
    title: 'Exibição dos hints (dicas)',
    description:
      'Define se as dicas flutuantes ficam desativadas (Sem Hints, padrão), aparecem por 3 segundos ou ficam fixas até sair do controle.',
  },
  'filter-cat-usability': {
    title: 'Filtrar Usabilidade (Heurísticas)',
    description:
      'Exibe apenas alertas de facilidade de uso (Nielsen/ISO 9241-110), com nota separada que não penaliza a conformidade WCAG.',
  },
  'filter-content-editor': {
    title: 'Modo Editor de Conteúdo',
    description:
      'Filtra apenas problemas corrigíveis no CMS por quem publica conteúdo (alt, títulos, links, tabelas, PDFs, legendas e linguagem).',
  },
  'toolbar-export-statement': {
    title: 'Exportar Declaração de Acessibilidade',
    description:
      'Gera rascunho em Markdown (LBI art. 63 / eMAG 3.1 / W3C) com conformidade, limitações conhecidas e canal de contato.',
  },
  'toolbar-export-jira': {
    title: 'Exportar CSV para Jira',
    description:
      'Baixa chamados prontos para importação no Jira, priorizados por impacto e agrupando falhas de Template Global.',
  },
  'toolbar-export-azure': {
    title: 'Exportar CSV para Azure DevOps',
    description:
      'Baixa Work Items prontos para importação no Azure Boards com prioridade, tags e seletores CSS.',
  },
  'panel-ui-mode': {
    title: 'Modo da interface (Simples / Avançado)',
    description:
      'Alterna entre visualização compacta (foco em validar e corrigir) e visualização completa com detalhes técnicos e ações abertas.',
  },
  'panel-width-toggle': {
    title: 'Largura do painel',
    description:
      'Alterna entre largura compacta (470px) e larga (660px). Você também pode arrastar a borda lateral do painel.',
  },
  'panel-shortcuts-help': {
    title: 'Atalhos de teclado (?)',
    description:
      'Mostra a lista de atalhos rápidos do painel: Ctrl+K, ?, Esc, Shift+Esc, Alt+1–5, Alt+←/→ e Ctrl+Enter.',
  },
  'quick-revalidate': {
    title: 'Revalidar página agora',
    description:
      'Reexecuta a auditoria WCAG/eMAG no DOM atual sem precisar abrir a barra de ferramentas completa.',
  },
  'quick-picker': {
    title: 'Inspecionar elemento na página',
    description:
      'Ativa o modo conta-gotas para clicar em qualquer item da página e ver role, nome acessível, contraste e ARIA.',
  },
  'quick-export-toggle': {
    title: 'Menu de exportação',
    description:
      'Reúne todos os formatos de relatório (HTML, ZIP, CSV, JSON, SARIF, VPAT, EARL, Declaração, Jira e Azure) em um só lugar.',
  },
  'quick-presets-toggle': {
    title: 'Pacotes rápidos de teste',
    description:
      'Ativa combinações prontas de camadas e simuladores para testar Teclado, Baixa Visão, Leitor de Tela ou Conteúdo em 1 clique.',
  },
  'quick-command-palette': {
    title: 'Paleta rápida de comandos (Ctrl+K)',
    description:
      'Abre uma busca rápida para acionar qualquer aba, simulador, pacote de teste ou exportação pelo teclado.',
  },
  'reset-all-simulators': {
    title: 'Desligar todos os simuladores',
    description:
      'Remove todas as simulações visuais, leitores, filtros de tela e camadas sobrepostas ativas na página de uma só vez.',
  },
  'stepper-prev': {
    title: 'Erro anterior (Alt+←)',
    description:
      'Volta para a ocorrência anterior da lista filtrada e destaca automaticamente o elemento correspondente na página.',
  },
  'stepper-next': {
    title: 'Próximo erro (Alt+→)',
    description:
      'Avança para a próxima ocorrência da lista filtrada e destaca automaticamente o elemento correspondente na página.',
  },
  'stepper-focus': {
    title: 'Focar elemento atual',
    description:
      'Rola a página até o elemento do erro selecionado e aplica um anel de destaque visível ao redor dele.',
  },
  'stepper-fix': {
    title: 'Corrigir ou desfazer erro atual',
    description:
      'Aplica a correção sugerida em 1 clique para o item selecionado no navegador passo a passo ou desfaz a alteração.',
  },
  'toggle-hide-passed-fixes': {
    title: 'Ocultar já corrigidos ao vivo',
    description:
      'Esconde temporariamente os cards cuja revalidação instantânea já exibiu aprovação para focar apenas no que ainda falha.',
  },
  'group-fix-rule': {
    title: 'Corrigir todas as ocorrências desta regra',
    description:
      'Aplica automaticamente a correção sugerida em lote para todas as ocorrências pendentes agrupadas sob este mesmo ruleId.',
  },
  'card-more-menu': {
    title: 'Mais ações para esta ocorrência',
    description:
      'Abre ações secundárias como Narrador do Windows, evidência visual, falso positivo, checklist manual, silenciar regra e copiar tarefa/seletor.',
  },
  'filter-in-viewport': {
    title: 'Filtrar apenas o que está visível na tela agora',
    description:
      'Mostra apenas problemas cujos elementos aparecem na área visível atual da página, ideal para validar seção por seção.',
  },
  'filter-follow-focus': {
    title: 'Seguir foco do teclado (Tab)',
    description:
      'Ativa o Rastreador de Foco e destaca automaticamente no painel o problema correspondente ao elemento focado na página.',
  },
  'persona-select': {
    title: 'Perfil de uso (Persona)',
    description:
      'Adapta em 1 clique o modo da interface, filtros e aba inicial para Dev, QA/Auditor, Editor de Conteúdo ou Gestor.',
  },
  'save-filter-preset': {
    title: 'Salvar combinação de filtros atual',
    description:
      'Guarda os filtros e termos de busca atuais localmente para reaplicar em 1 clique em auditorias futuras.',
  },
  'sim-keyboard-smoke': {
    title: 'Passeio guiado de teclado (Smoke Test)',
    description:
      'Monitora Tab, Shift+Tab e Escape marcando 5 verificações essenciais (skip link, foco visível, barra fixa, perda para <body> e armadilhas).',
  },
  'sim-journey-accumulator': {
    title: 'Acumular telas da jornada',
    description:
      'Registra cada URL/rota visitada na sessão, deduplica problemas de Template Global e exporta um relatório único da jornada.',
  },
  'sim-diff-audit': {
    title: 'Auditar diferença neste simulador',
    description:
      'Reaudita a página sob o simulador ativo e isola apenas os problemas novos causados por ele.',
  },
  'banner-filter-element': {
    title: 'Filtrar erros deste elemento',
    description: 'Restringe a lista de problemas ao elemento inspecionado e seus descendentes.',
  },
  'banner-export-before-after': {
    title: 'Exportar relatório Antes × Depois',
    description:
      'Gera um HTML autocontido comparando notas originais vs. projetadas e todas as correções validadas ao vivo.',
  },
  'card-toggle-unmark': {
    title: 'Desmarcar ou destacar elemento na página',
    description:
      'Oculta a borda e o destaque deste item na página para inspecionar visualmente o resultado real da alteração.',
  },
  'banner-toggle-clean-view': {
    title: 'Ver página limpa sem marcações',
    description:
      'Oculta temporariamente os destaques dos itens corrigidos e o anel de foco para conferir o visual final na página.',
  },
  'banner-hold-original': {
    title: 'Segurar para ver original (Alt)',
    description:
      'Enquanto pressionado (ou ao segurar a tecla Alt), suspende temporariamente as correções e marcações para comparar Antes × Depois sem perder seus rascunhos.',
  },
  'quick-region-scope': {
    title: 'Escopo rápido por região',
    description:
      'Restringe a auditoria a um landmark, formulário ou modal visível em 1 clique, sem ruído do restante da página.',
  },
  'stepper-focus-mode': {
    title: 'Modo Foco (1 erro por vez)',
    description:
      'Oculta filtros e a lista longa para validar um problema por vez com botões diretos de correção, falso positivo e avanço.',
  },
  'toolbar-form-validation-test': {
    title: 'Testar validação de formulários',
    description:
      'Intercepta o submit (sem enviar dados reais) e verifica foco, aria-invalid e anúncio de erro em envio vazio e formato inválido.',
  },
  'toggle-search-operators': {
    title: 'Operadores de busca',
    description:
      'Mostra ou oculta os atalhos de filtro rápido como autofix:sim, tipo:erro, regiao:cabecalho e exclusões com hífen.',
  },
  'toggle-more-tabs': {
    title: 'Mais abas de análise',
    description:
      'Expande ou recolhe as abas secundárias (Contraste, Leitor, Linguagem e Cobertura) mantendo todas acessíveis via teclado.',
  },
  'live-fixes-undo': {
    title: 'Desfazer última alteração (Ctrl+Z)',
    description: 'Reverte a edição HTML/CSS ao vivo mais recente.',
  },
  'live-fixes-redo': {
    title: 'Refazer alteração (Ctrl+Y)',
    description: 'Reaplica a edição HTML/CSS ao vivo desfeita anteriormente.',
  },
  'panel-theme-toggle': {
    title: 'Tema da interface (Auto / Claro / Escuro)',
    description:
      'Alterna entre seguir o tema do sistema, modo claro ou modo escuro de alto contraste.',
  },
  'sim-no-css': {
    title: 'Simulador Sem CSS (WCAG 1.3.2 / eMAG 1.1)',
    description:
      'Desabilita temporariamente folhas de estilo e estilos inline da página para conferir a ordem semântica pura.',
  },
  'toolbar-quick-matrix': {
    title: 'Matriz Rápida em 1 clique',
    description:
      'Executa 320px, Texto 200%, Espaçamento 1.4.12 e Alto Contraste em sequência e mostra apenas os problemas exclusivos de cada modo.',
  },
  'toolbar-print-audit': {
    title: 'Verificar @media print',
    description:
      'Analisa se o conteúdo principal fica oculto na impressão e se há barras fixas ou tabelas largas sem ajuste.',
  },
  'quick-copy-short-summary': {
    title: 'Copiar resumo curto',
    description:
      'Gera um texto compacto (6–8 linhas) pronto para colar no Teams, Slack, WhatsApp ou despacho SEI.',
  },
  'card-copy-ai-prompt': {
    title: 'Copiar prompt para IA',
    description:
      'Copia contexto técnico, seletor, snippet e restrições ARIA para colar diretamente em seu assistente de código.',
  },
  'preset-guided-workflow': {
    title: 'Auditoria Guiada (4 passos)',
    description:
      'Exibe uma trilha curta com progresso automático: Automático, Teclado, Refluxo/Zoom e Formulários/Estados.',
  },
  'toolbar-skip-link-check': {
    title: 'Testar Skip-Link real',
    description:
      'Foca os links "Pular para o conteúdo", confirma visibilidade no :focus e verifica se o foco move para o alvo.',
  },
  'sim-text-expansion-rtl': {
    title: 'Simulador +35% Texto / RTL',
    description:
      'Alonga textos em 35% (pseudo-localização) ou ativa dir="rtl" para revelar botões e abas que cortam ou estouram.',
  },
  'toolbar-media-gallery': {
    title: 'Galeria Visual de Mídias & Alt Texts',
    description:
      'Exibe imagens, SVGs e vídeos em grade com edição inline de alt e marcação decorativa em 1 clique.',
  },
  'toolbar-palette-matrix': {
    title: 'Matriz Visual da Paleta (WCAG + APCA)',
    description:
      'Cruza as cores reais de texto e fundo da página mostrando aprovações AA, AAA e valores APCA Lc.',
  },
  'toolbar-tolerant-formats': {
    title: 'Teste de Formatos Tolerantes',
    description:
      'Testa telefone, CPF, CNPJ, CEP e e-mail com pontuação, espaços e maiúsculas para achar validações rígidas demais.',
  },
  'filter-cat-security': {
    title: 'Filtrar por Segurança Frontend',
    description:
      'Mostra apenas verificações de segurança frontend e cabeçalhos HTTP (OWASP/ASVS/LGPD). Não altera a nota WCAG.',
  },
  'toolbar-active-modal': {
    title: 'Auditar Modal ou Menu Aberto',
    description:
      'Valida nome acessível, foco inicial, focus trap, fundo inert/aria-hidden e fechamento do diálogo aberto manualmente.',
  },
  'toolbar-form-gallery': {
    title: 'Galeria de Formulários',
    description:
      'Lista todos os campos visíveis com anúncio real do leitor de tela e edição rápida de aria-label/autocomplete/inputmode.',
  },
  'toolbar-table-xray': {
    title: 'Raio-X de Tabelas',
    description:
      'Mostra quais cabeçalhos <th> estão associados a cada <td>, destacando células órfãs e colspan/rowspan.',
  },
  'toolbar-focus-contrast': {
    title: 'Varredura de Contraste de Foco',
    description:
      'Mede em lote o contraste dos indicadores de foco e estados ativos (aria-current="page") contra o fundo real.',
  },
  'filter-group-component': {
    title: 'Agrupar por componente',
    description:
      'Agrupa ocorrências pelo mesmo padrão estrutural de seletor/classe para mostrar qual ajuste corrige várias instâncias de uma vez.',
  },
  'filter-hide-reviewed': {
    title: 'Ocultar itens revisados',
    description:
      'Esconde temporariamente os cards marcados como "Revisado" na triagem local sem criar supressão no .a11yrc.json.',
  },
  'card-toggle-reviewed': {
    title: 'Marcar como revisado',
    description:
      'Sinaliza que o time já conferiu esta ocorrência na sprint atual (persistido localmente, separado de Falsos Positivos).',
  },
  'toolbar-executive-checkup': {
    title: 'Checkup Executivo 1-Clique',
    description:
      'Consolida notas WCAG, UX e Segurança, Skip-Links, Contraste de Foco, Formulários, Modal Aberto e Top 3 bloqueadores em um só cartão.',
  },
  'filter-only-autofix': {
    title: 'Só corrigíveis em 1 clique',
    description: 'Exibe apenas ocorrências que possuem rascunho de correção automática disponível.',
  },
  'card-copy-evidence': {
    title: 'Copiar Cartão de Evidência',
    description: 'Copia um bloco Markdown completo pronto para Jira, GitHub Issues, GLPI ou SEI.',
  },
  'toolbar-return-focus': {
    title: 'Testar Retorno de Foco (WCAG 2.4.3)',
    description:
      'Abre até 5 disparadores de modal/popover/disclosure, envia Escape e verifica se o foco volta ao botão de origem.',
  },
  'toolbar-third-party-privacy': {
    title: 'Mapa de Terceiros & Privacidade (LGPD)',
    description:
      'Lista domínios externos, scripts/CSS sem SRI, possíveis pixels de rastreio e apenas os nomes de cookies acessíveis via JS.',
  },
  'toolbar-hover-content': {
    title: 'Testar Hover Persistente & Escape (WCAG 1.4.13)',
    description:
      'Simula hover/foco em até 6 gatilhos de tooltip e valida se o conteúdo aparece e fecha ao pressionar Escape.',
  },
  'toolbar-headers-recipe': {
    title: 'Receita de Cabeçalhos HTTP',
    description:
      'Gera configuração pronta de cabeçalhos de segurança para Nginx, Apache, Express ou Next.js.',
  },
  'toolbar-security-xray': {
    title: 'Raio-X de Segurança (OWASP / LGPD)',
    description:
      'Abre um resumo instantâneo de HTTPS, formulários sensíveis, scripts sem SRI, iframes sem sandbox, cookies JS e atalho para filtrar alertas.',
  },
  'panel-manual-guide': {
    title: 'Guia rápido dos botões',
    description:
      'Abre o guia pesquisável explicando o que cada botão faz, seu objetivo e como o resultado é apresentado.',
  },
  'toolbar-export-signoff': {
    title: 'Exportar Termo de Homologação (MD)',
    description:
      'Gera um resumo executivo de 1 página em Markdown com notas WCAG/UX/SEG, bloqueadores e checklist manual para SEI/PR.',
  },
  'quick-baseline-toggle': {
    title: 'Baseline da Sessão',
    description:
      'Marca ou remove o estado atual como referência para ver quantos problemas foram corrigidos ou surgiram na próxima revalidação.',
  },
  'quick-viewport-filter': {
    title: 'Filtrar só na tela atual',
    description:
      'Mostra apenas problemas cujos elementos estão visíveis dentro da área rolada neste momento.',
  },
  'quick-export-annotated-map': {
    title: 'Mapa Anotado da Página (PNG)',
    description:
      'Gera uma imagem anotada com marcadores numerados correspondentes aos problemas filtrados.',
  },
  'quick-open-calibrator': {
    title: 'Calibrar Falsos Positivos',
    description:
      'Agrupa supressões locais recorrentes e gera regras sugeridas para o arquivo .a11yrc.json.',
  },
  'quick-export-team-config': {
    title: 'Exportar Config da Equipe',
    description:
      'Baixa um arquivo JSON com filtros salvos, persona e supressões para compartilhar com o time.',
  },
  'quick-import-team-config': {
    title: 'Importar Config da Equipe',
    description:
      'Carrega um arquivo JSON de configuração compartilhada (filtros, persona e supressões).',
  },
  'preset-keyboard': {
    title: 'Pacote: Teste de Teclado',
    description:
      'Ativa rastreamento de foco, modo só teclado, ordem Tab e destaca problemas de navegação por teclado.',
  },
  'preset-low-vision': {
    title: 'Pacote: Baixa Visão',
    description:
      'Ativa espaçamento 1.4.12, zoom de texto 200%, tela 320px e foca em contraste e legibilidade.',
  },
  'preset-screen-reader': {
    title: 'Pacote: Leitor de Tela',
    description:
      'Ativa narrador simulado, monitor aria-live, badges semânticos e filtra falhas para leitores de tela.',
  },
  'preset-content': {
    title: 'Pacote: Revisão de Conteúdo',
    description:
      'Filtra problemas voltados a editores de conteúdo (alt, títulos, links genéricos e linguagem simples).',
  },
  'preset-onboarding-tour': {
    title: 'Tour da Interface (5 passos)',
    description:
      'Guia rápido apresentando os principais botões, filtros e fluxos de validação do painel.',
  },
  'preset-reset': {
    title: 'Limpar Simulações',
    description: 'Desativa todos os simuladores, overlays e modos de teste ativos na página.',
  },
  'status-score-wcag': {
    title: 'Frente Acessibilidade (WCAG)',
    description: 'Clique para alternar o filtro nos erros prioritários que impactam a nota WCAG.',
  },
  'status-score-usability': {
    title: 'Frente Usabilidade (UX)',
    description: 'Clique para filtrar apenas problemas de usabilidade e acabamento.',
  },
  'status-score-security': {
    title: 'Frente Segurança Frontend',
    description: 'Clique para filtrar apenas alertas de segurança, headers HTTP e privacidade.',
  },
  'status-session-diff': {
    title: 'Comparação desde a última visita',
    description: 'Clique para filtrar apenas os problemas novos encontrados nesta rota.',
  },
  'banner-copy-pr-summary': {
    title: 'Copiar Resumo para PR',
    description:
      'Copia um resumo conciso em Markdown das correções aplicadas ao vivo, pronto para colar na descrição do Pull Request.',
  },
  'card-group-ai-prompt': {
    title: 'Copiar Prompt IA do Componente',
    description:
      'Gera um único prompt consolidado para corrigir todas as ocorrências agrupadas neste componente.',
  },
  'card-toggle-accordion': {
    title: 'Abrir ou recolher problema',
    description:
      'Clique para expandir os detalhes deste problema, fechando os outros cards, e destacar o elemento na página.',
  },
  'filter-clear-search': {
    title: 'Limpar busca',
    description: 'Apaga o texto digitado no campo de busca mantendo os demais filtros.',
  },
  'filter-clear-suppressions': {
    title: 'Limpar supressões locais',
    description: 'Remove todas as marcações locais de falso positivo salvas para esta rota.',
  },
  'page-type-suggest': {
    title: 'Aplicar pacote sugerido',
    description:
      'Configura automaticamente os filtros e verificações mais relevantes para o tipo de página detectado.',
  },
  'minimized-pill-expand': {
    title: 'Expandir painel',
    description: 'Reabre o painel completo do validador mantendo o estado atual da auditoria.',
  },
};
