import { PANEL_HINTS, type PanelHintKey } from '../ui/panel-hints-data';
import type { ManualControlEntry, ManualPillar } from './manual-types';

type PanelManualMeta = {
  section: string;
  pillar: ManualPillar;
  shortcut?: string;
  objective: string;
  resultPresentation: string;
  whatItDoes?: string;
};

const PANEL_MANUAL_META: Record<PanelHintKey, PanelManualMeta> = {
  // Cabeçalho do Painel
  'persona-select': {
    section: 'Cabeçalho do Painel',
    pillar: 'Interface',
    objective:
      'Adaptar rapidamente o painel ao papel de quem está auditando (Dev, QA, Conteúdo ou Gestor).',
    resultPresentation:
      'Altera modo de exibição, filtros padrão e visão executiva instantaneamente com aviso no leitor de tela.',
  },
  'panel-ui-mode': {
    section: 'Cabeçalho do Painel',
    pillar: 'Interface',
    objective:
      'Reduzir ruído visual para iniciantes (Simples) ou liberar todas as ações técnicas (Avançado).',
    resultPresentation:
      'Alterna o texto do botão e expande ou recolhe seções técnicas nos cards de ocorrência.',
  },
  'panel-theme-toggle': {
    section: 'Cabeçalho do Painel',
    pillar: 'Interface',
    objective:
      'Conforto visual em ambientes claros, escuros ou seguindo a preferência do sistema operacional.',
    resultPresentation:
      'Alterna as cores do painel entre Auto, Claro e Escuro preservando contraste WCAG AA.',
  },
  'panel-manual-guide': {
    section: 'Cabeçalho do Painel',
    pillar: 'Interface',
    objective:
      'Consultar rapidamente o funcionamento de qualquer botão sem sair da página auditada.',
    resultPresentation:
      'Abre o modal pesquisável "Guia Rápido dos Botões" dentro do painel (fecha com Esc).',
  },
  'panel-width-toggle': {
    section: 'Cabeçalho do Painel',
    pillar: 'Interface',
    objective:
      'Dar mais espaço horizontal para leitura de tabelas, exemplos Antes/Depois e código.',
    resultPresentation: 'Alterna a largura do painel entre compacta (470px) e expandida.',
  },
  'panel-shortcuts-help': {
    section: 'Cabeçalho do Painel',
    pillar: 'Interface',
    shortcut: '?',
    objective: 'Acelerar a auditoria diária dominando os atalhos de teclado disponíveis.',
    resultPresentation:
      'Abre um modal listando todos os atalhos organizados por função (fecha com Esc).',
  },
  'panel-dock': {
    section: 'Cabeçalho do Painel',
    pillar: 'Interface',
    objective: 'Reposicionar o painel para não encobrir menus, formulários ou gráficos em análise.',
    resultPresentation:
      'Move o painel ciclicamente entre direita, esquerda e parte inferior da tela.',
  },
  'panel-minimize': {
    section: 'Cabeçalho do Painel',
    pillar: 'Interface',
    shortcut: 'Esc',
    objective: 'Liberar a visualização completa da página sem perder o estado da auditoria atual.',
    resultPresentation:
      'Recolhe o painel em uma pílula compacta com semáforo de prontidão e botão de expandir.',
  },
  'minimized-pill-expand': {
    section: 'Cabeçalho do Painel',
    pillar: 'Interface',
    objective: 'Retornar rapidamente ao painel completo após inspecionar a página limpa.',
    resultPresentation:
      'Reabre o painel exatamente na aba, filtros e posição em que estava antes de minimizar.',
  },
  'panel-close': {
    section: 'Cabeçalho do Painel',
    pillar: 'Interface',
    shortcut: 'Shift+Esc',
    objective: 'Encerrar a sessão de auditoria devolvendo a página ao estado normal.',
    resultPresentation:
      'Remove o painel Shadow DOM e desativa todos os overlays, simuladores e marcadores.',
  },

  // Faixa de Status, Notas & Auto-Diff
  'status-score-wcag': {
    section: 'Status, Notas & Progresso',
    pillar: 'Acessibilidade',
    objective:
      'Visualizar a nota geral de acessibilidade WCAG e isolar rapidamente seus problemas.',
    resultPresentation:
      'Exibe pílula com nota 0–100; ao clicar, filtra a lista para achados de acessibilidade.',
  },
  'status-score-usability': {
    section: 'Status, Notas & Progresso',
    pillar: 'Usabilidade',
    objective: 'Acompanhar a qualidade de UX/heurísticas separada da nota legal WCAG.',
    resultPresentation:
      'Exibe pílula de Usabilidade (0–100); ao clicar, filtra a aba Problemas para categoria UX.',
  },
  'status-score-security': {
    section: 'Status, Notas & Progresso',
    pillar: 'Segurança',
    objective: 'Monitorar riscos OWASP/ASVS/LGPD e cabeçalhos HTTP de forma independente.',
    resultPresentation:
      'Exibe pílula de Segurança (0–100); ao clicar, filtra a aba Problemas para alertas de segurança.',
  },
  'status-session-diff': {
    section: 'Status, Notas & Progresso',
    pillar: 'Governança',
    objective:
      'Detectar regressões e validar correções comparando com a última visita na mesma rota.',
    resultPresentation:
      'Mostra "N novo(s) · M corrigido(s)" e ao clicar filtra apenas os itens novos da sessão.',
  },

  // Barra de Ações Rápidas
  'quick-revalidate': {
    section: 'Barra Rápida de Ações',
    pillar: 'Acessibilidade',
    objective: 'Atualizar a auditoria após alterações no DOM, abertura de menus ou edição de HTML.',
    resultPresentation:
      'Executa nova varredura completa, recalcula notas/diffs e atualiza a lista e overlays.',
  },
  'quick-picker': {
    section: 'Barra Rápida de Ações',
    pillar: 'Implementação',
    objective:
      'Identificar rapidamente acessibilidade, contraste, foco e erros de um único componente.',
    resultPresentation:
      'Ativa mira visual com HUD ao passar o mouse; ao clicar, abre o banner Raio-X do elemento.',
  },
  'quick-export-toggle': {
    section: 'Barra Rápida de Ações',
    pillar: 'Governança',
    objective:
      'Acessar todos os formatos de relatório sem precisar expandir a barra de ferramentas.',
    resultPresentation:
      'Abre menu dropdown com HTML, ZIP de Evidências, CSV, JSON, SARIF, VPAT, Termo, EARL, Jira e Azure.',
  },
  'quick-copy-short-summary': {
    section: 'Barra Rápida de Ações',
    pillar: 'Governança',
    objective: 'Compartilhar o status da página de forma direta em chat ou comentário rápido.',
    resultPresentation:
      'Copia 6–8 linhas em texto/Markdown para a área de transferência com confirmação visual.',
  },
  'quick-export-annotated-map': {
    section: 'Barra Rápida de Ações',
    pillar: 'Governança',
    objective: 'Gerar uma imagem panorâmica marcando visualmente onde estão os erros da página.',
    resultPresentation:
      'Baixa um arquivo PNG anotado com caixas numeradas e legenda de severidade.',
  },
  'quick-open-calibrator': {
    section: 'Barra Rápida de Ações',
    pillar: 'Governança',
    objective: 'Reduzir ruído revisando regras frequentemente marcadas como falso positivo.',
    resultPresentation:
      'Abre modal com recomendações de ignorar/ajustar regras e prévia JSON para .a11yrc.json.',
  },
  'quick-export-team-config': {
    section: 'Barra Rápida de Ações',
    pillar: 'Governança',
    objective: 'Padronizar perfil, filtros, supressões e preferências entre toda a equipe.',
    resultPresentation: 'Dispara download de um arquivo JSON portátil de configuração da equipe.',
  },
  'quick-import-team-config': {
    section: 'Barra Rápida de Ações',
    pillar: 'Governança',
    objective: 'Carregar rapidamente o padrão compartilhado pelo time em uma nova máquina ou aba.',
    resultPresentation:
      'Lê o arquivo JSON selecionado, aplica as preferências e re-renderiza o painel.',
  },
  'quick-presets-toggle': {
    section: 'Barra Rápida de Ações',
    pillar: 'Interface',
    objective:
      'Configurar em 1 clique um pacote pronto de filtros e simuladores para um objetivo específico.',
    resultPresentation:
      'Abre dropdown com pacotes (Teclado, Baixa Visão, Leitor, Conteúdo, Guia e Tour).',
  },
  'preset-keyboard': {
    section: 'Barra Rápida de Ações',
    pillar: 'Acessibilidade',
    objective: 'Iniciar uma auditoria focada em foco visível, ordem Tab e armadilhas de teclado.',
    resultPresentation:
      'Ativa overlays de teclado, filtro de categoria Teclado e destaca controles sem foco.',
  },
  'preset-low-vision': {
    section: 'Barra Rápida de Ações',
    pillar: 'Acessibilidade',
    objective: 'Validar legibilidade, contraste e comportamento sob zoom/baixa visão.',
    resultPresentation:
      'Filtra problemas de contraste/visão e prepara simuladores visuais compatíveis.',
  },
  'preset-screen-reader': {
    section: 'Barra Rápida de Ações',
    pillar: 'Acessibilidade',
    objective: 'Focar em semântica HTML, landmarks, nomes acessíveis e atributos ARIA.',
    resultPresentation: 'Ativa filtro de Leitor de Tela e camada de badges/landmarks na página.',
  },
  'preset-content': {
    section: 'Barra Rápida de Ações',
    pillar: 'Usabilidade',
    objective:
      'Apoiar editores na revisão de clareza, textos alternativos, títulos e links genéricos.',
    resultPresentation: 'Ativa filtro editorial e destaca problemas de linguagem e conteúdo.',
  },
  'preset-guided-workflow': {
    section: 'Barra Rápida de Ações',
    pillar: 'Acessibilidade',
    objective: 'Conduzir iniciantes por um roteiro ordenado de 4 etapas de auditoria.',
    resultPresentation:
      'Exibe banner interativo com etapas marcáveis de progresso no topo do painel.',
  },
  'preset-onboarding-tour': {
    section: 'Barra Rápida de Ações',
    pillar: 'Interface',
    objective:
      'Apresentar os principais recursos da ferramenta para quem está usando pela primeira vez.',
    resultPresentation:
      'Exibe banner sequencial de 5 passos explicando onde ficam filtros, simuladores e exportação.',
  },
  'preset-reset': {
    section: 'Barra Rápida de Ações',
    pillar: 'Interface',
    objective:
      'Voltar rapidamente para o estado limpo após combinar vários filtros ou simuladores.',
    resultPresentation:
      'Desliga simuladores ativos, limpa filtros e restaura a exibição padrão da página.',
  },
  'quick-command-palette': {
    section: 'Barra Rápida de Ações',
    pillar: 'Interface',
    shortcut: 'Ctrl+K',
    objective:
      'Executar qualquer ação, filtro, simulador ou exportação sem procurar menus com o mouse.',
    resultPresentation:
      'Abre modal com busca instantânea insensível a acentos navegável por setas e Enter.',
  },
  'quick-region-scope': {
    section: 'Barra Rápida de Ações',
    pillar: 'Usabilidade',
    objective: 'Auditar isoladamente uma região semântica (ex.: header, main, nav, footer).',
    resultPresentation: 'Restringe a listagem e exibe banner amarelo indicando o escopo ativo.',
  },
  'quick-baseline-toggle': {
    section: 'Barra Rápida de Ações',
    pillar: 'Governança',
    objective:
      'Fotografar o estado atual para medir exatamente o que foi corrigido ou quebrou depois.',
    resultPresentation:
      'Salva ou limpa a referência e exibe banner comparativo com deltas de erros e avisos.',
  },
  'quick-viewport-filter': {
    section: 'Barra Rápida de Ações',
    pillar: 'Usabilidade',
    objective: 'Trabalhar apenas nos problemas visíveis na janela atual enquanto rola a página.',
    resultPresentation: 'Filtra a lista mantendo somente ocorrências dentro da viewport visível.',
  },
  'page-type-suggest': {
    section: 'Barra Rápida de Ações',
    pillar: 'Interface',
    objective:
      'Acelerar a configuração sugerindo verificações ideais para formulários, portais ou tabelas.',
    resultPresentation:
      'Pílula contextual exibida acima da lista; ao clicar, aplica o preset recomendado.',
  },
  'reset-all-simulators': {
    section: 'Barra Rápida de Ações',
    pillar: 'Interface',
    objective:
      'Desligar com 1 clique todos os simuladores ativos que alteram visual ou comportamento da página.',
    resultPresentation:
      'Restaura cores, movimento, zoom, cortina, lupa e remove a faixa amarela de simuladores ativos.',
  },

  // Controles de Seções Retráteis
  'toggle-toolbar-section': {
    section: 'Controle de Seções Retráteis',
    pillar: 'Interface',
    objective:
      'Alternar entre acesso completo às ferramentas e mais altura livre para ler os problemas.',
    resultPresentation:
      'Expande ou recolhe a área rolável "Ferramentas e simuladores" atualizando aria-expanded.',
  },
  'toggle-filter-section': {
    section: 'Controle de Seções Retráteis',
    pillar: 'Interface',
    objective: 'Economizar espaço vertical quando os filtros desejados já foram aplicados.',
    resultPresentation:
      'Oculta ou exibe a barra de filtros mantendo um resumo numérico dos filtros ativos.',
  },
  'toggle-triage-section': {
    section: 'Controle de Seções Retráteis',
    pillar: 'Interface',
    objective: 'Abrir ou fechar o resumo de priorização conforme a necessidade de espaço na tela.',
    resultPresentation:
      'Recolhe ou expande o quadro "Por onde começar" exibindo nota e urgências no resumo.',
  },
  'toggle-expand-errors': {
    section: 'Controle de Seções Retráteis',
    pillar: 'Interface',
    objective: 'Maximizar imediatamente a área dedicada à lista de erros em telas menores.',
    resultPresentation:
      'Recolhe simultaneamente ferramentas, filtros e triagem deixando quase toda a altura para a lista.',
  },

  // Grupo Auditoria
  'toolbar-revalidate': {
    section: 'Ferramentas · Grupo Auditoria',
    pillar: 'Acessibilidade',
    objective: 'Reexecutar todas as 449 regras após interações ou correções na página.',
    resultPresentation: 'Atualiza contadores, notas WCAG/UX/SEG, lista de cards e camada visual.',
  },
  'toolbar-picker': {
    section: 'Ferramentas · Grupo Auditoria',
    pillar: 'Implementação',
    objective:
      'Selecionar diretamente um elemento na tela para inspecionar falhas e atributos reais.',
    resultPresentation:
      'Exibe HUD ao passar o mouse e, ao clicar, abre o banner Raio-X com atalho para filtrar.',
  },
  'toolbar-compare-json': {
    section: 'Ferramentas · Grupo Auditoria',
    pillar: 'Governança',
    objective:
      'Comparar a auditoria atual contra um relatório JSON salvo anteriormente (ex.: pré-deploy).',
    resultPresentation:
      'Exibe banner comparativo listando problemas novos, resolvidos e persistentes.',
  },
  'toolbar-route-history': {
    section: 'Ferramentas · Grupo Auditoria',
    pillar: 'Governança',
    objective:
      'Acompanhar a evolução histórica das notas WCAG/UX e erros desta rota ao longo do tempo.',
    resultPresentation:
      'Abre modal com gráfico SVG de tendência, tabela cronológica com deltas, cópia em Markdown e limpeza do histórico.',
  },
  'toolbar-audit-attachments': {
    section: 'Ferramentas · Grupo Auditoria',
    pillar: 'Acessibilidade',
    objective:
      'Identificar anexos (PDF, DOCX, XLSX, PPTX, legendas VTT/SRT) e checar metadados acessíveis.',
    resultPresentation:
      'Exibe banner listando links encontrados, alertas de formato e status da checagem.',
  },
  'toolbar-executive-checkup': {
    section: 'Ferramentas · Grupo Auditoria',
    pillar: 'Governança',
    objective:
      'Obter uma fotografia consolidada da página em um único clique antes de uma reunião ou PR.',
    resultPresentation:
      'Exibe banner executivo com notas WCAG/UX/SEG, skip-link, foco, forms e Top 3 bloqueadores.',
  },
  'toolbar-locale-select': {
    section: 'Ferramentas · Grupo Auditoria',
    pillar: 'Governança',
    objective:
      'Emitir relatórios formais em português, inglês ou espanhol para times internacionais.',
    resultPresentation:
      'Define o idioma usado nos arquivos HTML, VPAT, EARL, Declaração e CSV exportados.',
  },
  'toolbar-profile-select': {
    section: 'Ferramentas · Grupo Auditoria',
    pillar: 'Governança',
    objective:
      'Alinhar a auditoria à norma exigida (eMAG 3.1, EN 301 549, RGAA 4.1 ou WCAG 2.2 AA/AAA).',
    resultPresentation:
      'Ajusta critérios, referências normativas e status de conformidade no painel e nos relatórios.',
  },
  'toolbar-hints-select': {
    section: 'Ferramentas · Grupo Auditoria',
    pillar: 'Interface',
    objective: 'Escolher como as dicas explicativas (hints) aparecem sobre os botões e filtros.',
    resultPresentation:
      'Alterna entre Sem Hints, Hints (3s) e Hints Fixos (salvo em armazenamento local).',
  },

  // Camadas Visuais (Overlays)
  'overlay-tab': {
    section: 'Camadas Visuais (Overlays)',
    pillar: 'Acessibilidade',
    shortcut: 'Alt+1',
    objective: 'Enxergar visualmente a sequência de navegação por Tab e saltos anômalos na página.',
    resultPresentation:
      'Desenha badges numerados e linhas tracejadas sobre cada parada de teclado na tela.',
  },
  'overlay-issues': {
    section: 'Camadas Visuais (Overlays)',
    pillar: 'Acessibilidade',
    shortcut: 'Alt+2',
    objective: 'Localizar espacialmente onde estão erros (vermelho) e avisos (âmbar) na interface.',
    resultPresentation:
      'Desenha caixas e etiquetas clicáveis; clicar abre popover com ações e foco no card.',
  },
  'overlay-sr': {
    section: 'Camadas Visuais (Overlays)',
    pillar: 'Acessibilidade',
    shortcut: 'Alt+3',
    objective:
      'Conferir visualmente o nome acessível lido por leitores de tela sem abrir o DevTools.',
    resultPresentation:
      'Exibe etiquetas verdes/vermelhas indicando o texto anunciado por elemento.',
  },
  'overlay-landmarks': {
    section: 'Camadas Visuais (Overlays)',
    pillar: 'Acessibilidade',
    shortcut: 'Alt+4',
    objective:
      'Validar a hierarquia de cabeçalhos H1–H6 e regiões semânticas (header/nav/main/footer).',
    resultPresentation:
      'Contorna regiões em azul e títulos H1–H6 em roxo com etiquetas identificadoras.',
  },
  'overlay-targets': {
    section: 'Camadas Visuais (Overlays)',
    pillar: 'Usabilidade',
    shortcut: 'Alt+5',
    objective:
      'Detectar botões/links pequenos demais para toque e espaçamento insuficiente (WCAG 2.5.8).',
    resultPresentation:
      'Pinta alvos em 3 cores (vermelho <24px, âmbar 24–43px, verde ≥44px) e linhas de distância.',
  },

  // Testes Ativos
  'toolbar-dynamic-focus-test': {
    section: 'Simuladores · Testes Ativos',
    pillar: 'Acessibilidade',
    objective:
      'Descobrir armadilhas de teclado ou saltos inesperados percorrendo a sequência de foco real.',
    resultPresentation:
      'Exibe banner com paradas testadas, falhas de trap/perda de foco e seletores.',
  },
  'toolbar-dynamic-states-test': {
    section: 'Simuladores · Testes Ativos',
    pillar: 'Acessibilidade',
    objective:
      'Validar estados dinâmicos de abas, accordions, menus e modais conforme WAI-ARIA APG.',
    resultPresentation:
      'Exibe banner com checklist passo a passo por widget e falhas de aria-expanded/Escape.',
  },
  'toolbar-form-validation-test': {
    section: 'Simuladores · Testes Ativos',
    pillar: 'Usabilidade',
    objective: 'Verificar se formulários exibem erros acessíveis sem disparar requisições reais.',
    resultPresentation:
      'Exibe banner informando campos sem aviso claro ou sem anúncio em live region.',
  },
  'toolbar-skip-link-check': {
    section: 'Simuladores · Testes Ativos',
    pillar: 'Acessibilidade',
    objective:
      'Garantir que o link "Ir para o conteúdo" realmente transfere o foco para a área principal.',
    resultPresentation:
      'Exibe banner confirmando sucesso ou apontando alvo inexistente/não focável.',
  },
  'toolbar-tolerant-formats': {
    section: 'Simuladores · Testes Ativos',
    pillar: 'Usabilidade',
    objective:
      'Testar se CPF, CEP, telefone e e-mail aceitam máscara e espaços sem rejeição frustrante.',
    resultPresentation: 'Exibe banner listando os campos testados e padrões rígidos encontrados.',
  },
  'toolbar-active-modal': {
    section: 'Simuladores · Testes Ativos',
    pillar: 'Acessibilidade',
    objective:
      'Auditar um modal/menu já aberto pelo usuário verificando role, título, foco e inert.',
    resultPresentation: 'Exibe banner com checklist verde/vermelho do diálogo ou menu ativo.',
  },
  'toolbar-return-focus': {
    section: 'Simuladores · Testes Ativos',
    pillar: 'Acessibilidade',
    objective: 'Assegurar que ao fechar modais/menus com Escape o foco retorna ao botão de origem.',
    resultPresentation:
      'Exibe banner contabilizando disparadores aprovados e falhos no retorno de foco.',
  },
  'toolbar-third-party-privacy': {
    section: 'Simuladores · Testes Ativos',
    pillar: 'Segurança',
    objective: 'Mapear dependências externas, riscos de supply chain e privacidade (LGPD).',
    resultPresentation:
      'Abre modal tabular listando domínios, falta de SRI, pixels rastreadores e nomes de cookies JS.',
  },
  'toolbar-hover-content': {
    section: 'Simuladores · Testes Ativos',
    pillar: 'Acessibilidade',
    objective:
      'Validar se tooltips e menus em hover/foco são persistentes e fecham com Escape (1.4.13).',
    resultPresentation: 'Exibe banner com gatilhos testados, aprovados e reprovados.',
  },
  'toolbar-headers-recipe': {
    section: 'Simuladores · Testes Ativos',
    pillar: 'Segurança',
    objective: 'Transformar alertas de cabeçalhos HTTP em configuração pronta para produção.',
    resultPresentation:
      'Abre modal com seletores Nginx, Apache, Express e Next.js e botão de cópia em 1 clique.',
  },
  'toolbar-security-xray': {
    section: 'Simuladores · Testes Ativos',
    pillar: 'Segurança',
    objective:
      'Visualizar em 1 tela o panorama de segurança frontend/LGPD e filtrar alertas rapidamente.',
    resultPresentation:
      'Abre modal resumo (HTTPS, SRI, sandbox, data-*, cookies) com botões Filtrar e Copiar Checklist OWASP.',
  },
  'toolbar-form-gallery': {
    section: 'Simuladores · Testes Ativos',
    pillar: 'Usabilidade',
    objective: 'Inspecionar todos os campos de formulário da página lado a lado.',
    resultPresentation:
      'Abre modal listando rótulo, tipo, autocomplete, obrigatório e falhas por campo.',
  },
  'toolbar-table-xray': {
    section: 'Simuladores · Testes Ativos',
    pillar: 'Implementação',
    objective: 'Auditar tabelas complexas destacando células órfãs ou cabeçalhos sem scope/id.',
    resultPresentation: 'Abre modal com mapa de cabeçalhos e destaque para células sem associação.',
  },
  'toolbar-focus-contrast': {
    section: 'Simuladores · Testes Ativos',
    pillar: 'Acessibilidade',
    objective: 'Medir o contraste real de indicadores de foco, :hover, :active e ::selection.',
    resultPresentation:
      'Exibe banner listando elementos cujo foco/hover não atinge o contraste mínimo.',
  },
  'toolbar-media-gallery': {
    section: 'Simuladores · Testes Ativos',
    pillar: 'Acessibilidade',
    objective:
      'Revisar visualmente todas as imagens/SVGs da página e editar seus textos alternativos.',
    resultPresentation:
      'Abre modal em grade com miniaturas, status de alt, edição ao vivo e destaque no elemento.',
  },
  'toolbar-palette-matrix': {
    section: 'Simuladores · Testes Ativos',
    pillar: 'Acessibilidade',
    objective: 'Planejar combinações acessíveis de cores do site com métricas WCAG e APCA.',
    resultPresentation:
      'Abre modal com matriz cruzada de foreground/background mostrando razão e nota.',
  },
  'toolbar-quick-matrix': {
    section: 'Simuladores · Testes Ativos',
    pillar: 'Usabilidade',
    objective:
      'Testar rapidamente múltiplos cenários (Mobile, Zoom, Dark Mode, Movimento) de uma só vez.',
    resultPresentation: 'Exibe banner resumo com resultado aprovado/falho em cada cenário testado.',
  },
  'toolbar-print-audit': {
    section: 'Simuladores · Testes Ativos',
    pillar: 'Usabilidade',
    objective: 'Verificar se o conteúdo continua legível e completo ao imprimir ou gerar PDF.',
    resultPresentation:
      'Exibe banner apontando blocos ocultados indevidamente ou falhas em @media print.',
  },

  // Visão & Layout
  'toolbar-vision-select': {
    section: 'Simuladores · Visão & Layout',
    pillar: 'Acessibilidade',
    objective: 'Simular daltonismo e baixa nitidez para validar se a interface depende só de cor.',
    resultPresentation: 'Aplica filtro SVG em tempo real sobre a página auditada.',
  },
  'toolbar-viewport-select': {
    section: 'Simuladores · Visão & Layout',
    pillar: 'Usabilidade',
    objective: 'Simular larguras mobile/tablet e reflow 320px/400% (WCAG 1.4.10).',
    resultPresentation:
      'Redimensiona a área de visualização e alerta sobre overflow horizontal ou elementos ocultos.',
  },
  'sim-text-spacing': {
    section: 'Simuladores · Visão & Layout',
    pillar: 'Acessibilidade',
    objective:
      'Verificar se textos cortam ou sobrepõem quando o usuário aumenta espaçamentos (1.4.12).',
    resultPresentation: 'Injeta CSS de espaçamento ampliado e destaca blocos com recorte.',
  },
  'sim-text-zoom': {
    section: 'Simuladores · Visão & Layout',
    pillar: 'Acessibilidade',
    objective: 'Testar ampliação apenas da fonte para 200% conforme critério WCAG 1.4.4.',
    resultPresentation:
      'Aumenta o tamanho base das fontes e reporta contagem de containers com corte.',
  },
  'sim-text-expansion-rtl': {
    section: 'Simuladores · Visão & Layout',
    pillar: 'Usabilidade',
    objective:
      'Antecipar quebras de layout em traduções longas (+35%) ou idiomas da direita para esquerda (RTL).',
    resultPresentation: 'Alterna ciclicamente entre Off, +35% texto e direção RTL na página.',
  },
  'sim-no-css': {
    section: 'Simuladores · Visão & Layout',
    pillar: 'Implementação',
    objective:
      'Validar a ordem lógica e semântica do HTML sem nenhum estilo visual (WCAG 1.3.2 / eMAG 1.1).',
    resultPresentation:
      'Desabilita folhas de estilo do site temporariamente preservando apenas o painel.',
  },
  'sim-reduced-motion': {
    section: 'Simuladores · Visão & Layout',
    pillar: 'Acessibilidade',
    objective: 'Testar se animações e transições respeitam prefers-reduced-motion (WCAG 2.3.3).',
    resultPresentation:
      'Aplica simulação e exibe banner indicando animações que ignoraram a preferência.',
  },
  'sim-forced-colors': {
    section: 'Simuladores · Visão & Layout',
    pillar: 'Acessibilidade',
    objective:
      'Conferir se bordas, ícones e foco continuam visíveis no modo Alto Contraste do sistema.',
    resultPresentation:
      'Aplica paleta de alto contraste forçada sobre a página para inspeção visual.',
  },
  'sim-magnifier': {
    section: 'Simuladores · Visão & Layout',
    pillar: 'Acessibilidade',
    objective: 'Avaliar detalhes de foco, ícones e textos finos como uma pessoa com baixa visão.',
    resultPresentation: 'Exibe lente flutuante 2× acompanhando o cursor com mini HUD de contexto.',
  },
  'sim-screen-curtain': {
    section: 'Simuladores · Visão & Layout',
    pillar: 'Acessibilidade',
    objective:
      'Experimentar o site às cegas como um usuário de leitor de tela para validar clareza semântica.',
    resultPresentation: 'Cobre a tela com máscara escura e exibe HUD de fala/navegação.',
  },
  'sim-motor-tremor': {
    section: 'Simuladores · Visão & Layout',
    pillar: 'Usabilidade',
    objective: 'Sentir a dificuldade real de clicar em alvos pequenos com tremor motor simulado.',
    resultPresentation:
      'Exibe cursor instável que fica vermelho sobre alvos de risco e HUD de feedback.',
  },
  'sim-include-aaa': {
    section: 'Simuladores · Visão & Layout',
    pillar: 'Acessibilidade',
    objective:
      'Ativar verificações extras de excelência (contraste 7:1, alvo 44px, apresentação visual).',
    resultPresentation:
      'Inclui ou exclui regras Nível AAA na próxima auditoria e atualiza o placar.',
  },

  // Assistivas & Jornada
  'sim-focus-tracker': {
    section: 'Simuladores · Assistivas & Jornada',
    pillar: 'Acessibilidade',
    objective:
      'Acompanhar o foco do teclado em tempo real incluindo perdas de foco e saltos de scroll.',
    resultPresentation:
      'Desenha anel roxo no elemento focado, trilha dos últimos 5 focos e HUD ao vivo.',
  },
  'sim-keyboard-only': {
    section: 'Simuladores · Assistivas & Jornada',
    pillar: 'Acessibilidade',
    objective: 'Forçar testes reais de navegação sem usar mouse ou trackpad.',
    resultPresentation: 'Bloqueia cliques de mouse na página auditada e destaca o foco de teclado.',
  },
  'sim-keyboard-smoke': {
    section: 'Simuladores · Assistivas & Jornada',
    pillar: 'Acessibilidade',
    objective: 'Validar rapidamente se tarefas básicas (Tab, Enter, Escape, skip-link) funcionam.',
    resultPresentation:
      'Exibe checklist flutuante marcando cada etapa como aprovada, falha ou pendente.',
  },
  'sim-narrator': {
    section: 'Simuladores · Assistivas & Jornada',
    pillar: 'Acessibilidade',
    objective:
      'Simular atalhos reais de leitores de tela (H, L, B, D, F, T, G) e ver o texto anunciado.',
    resultPresentation:
      'Abre HUD Speech Viewer com anúncio atual, histórico e botões rápidos de salto.',
  },
  'sim-live-region': {
    section: 'Simuladores · Assistivas & Jornada',
    pillar: 'Acessibilidade',
    objective:
      'Confirmar se notificações, erros e carregamentos são anunciados via aria-live (4.1.3).',
    resultPresentation:
      'Exibe HUD em tempo real listando cada mudança capturada em regiões polite/assertive.',
  },
  'sim-voice-control': {
    section: 'Simuladores · Assistivas & Jornada',
    pillar: 'Acessibilidade',
    objective:
      'Validar se os rótulos visíveis correspondem aos nomes acessíveis para ditado por voz (2.5.3).',
    resultPresentation: 'Exibe badges numerados/nomeados sobre controles destacando divergências.',
  },
  'sim-spa-watch': {
    section: 'Simuladores · Assistivas & Jornada',
    pillar: 'Implementação',
    objective:
      'Reauditar automaticamente após navegação em SPAs (React/Angular/Vue) sem recarregar.',
    resultPresentation:
      'Monitora mudanças de rota/DOM via MutationObserver e atualiza o relatório automaticamente.',
  },
  'sim-keyboard-recorder': {
    section: 'Simuladores · Assistivas & Jornada',
    pillar: 'Implementação',
    objective:
      'Transformar uma jornada manual de teclado em código de teste automatizado Playwright.',
    resultPresentation:
      'Exibe banner com contagem de passos e botões para copiar ou baixar arquivo .spec.ts.',
  },
  'sim-journey-accumulator': {
    section: 'Simuladores · Assistivas & Jornada',
    pillar: 'Governança',
    objective:
      'Consolidar múltiplas telas de um fluxo (ex.: Login → Busca → Protocolo) em um único relatório.',
    resultPresentation:
      'Exibe banner acumulado com total de páginas e botões para exportar HTML/JSON da jornada.',
  },
  'sim-diff-audit': {
    section: 'Simuladores · Assistivas & Jornada',
    pillar: 'Acessibilidade',
    objective:
      'Detectar problemas que só surgem quando um simulador (ex.: zoom, espaçamento) está ativo.',
    resultPresentation:
      'Exibe banner listando apenas as falhas novas introduzidas pelo estado simulado.',
  },

  // Exportação (Toolbar)
  'toolbar-export-html': {
    section: 'Exportação & Relatórios',
    pillar: 'Governança',
    objective:
      'Gerar relatório visual completo e navegável para envio a gestores e desenvolvedores.',
    resultPresentation:
      'Faz download de um arquivo .html autocontido com filtros, impacto humano e Antes/Depois.',
  },
  'toolbar-export-csv': {
    section: 'Exportação & Relatórios',
    pillar: 'Governança',
    objective: 'Analisar ocorrências em planilhas Excel/LibreOffice ou dashboards externos.',
    resultPresentation:
      'Baixa arquivo .csv codificado em UTF-8 contendo todas as colunas do relatório.',
  },
  'toolbar-export-json': {
    section: 'Exportação & Relatórios',
    pillar: 'Implementação',
    objective: 'Alimentar automações, comparadores e arquivamento histórico de auditorias.',
    resultPresentation: 'Baixa arquivo .json estruturado com notas, regras, seletores e metadados.',
  },
  'toolbar-export-sarif': {
    section: 'Exportação & Relatórios',
    pillar: 'Implementação',
    objective: 'Integrar resultados com GitHub Code Scanning, Azure e pipelines CI/CD.',
    resultPresentation: 'Baixa arquivo .sarif compatível com SARIF v2.1.0.',
  },
  'toolbar-export-vpat': {
    section: 'Exportação & Relatórios',
    pillar: 'Governança',
    objective:
      'Apoiar processos licitatórios e conformidade internacional (EN 301 549 / Section 508).',
    resultPresentation: 'Baixa rascunho VPAT/ACR em Markdown preenchido com os achados da página.',
  },
  'toolbar-export-earl': {
    section: 'Exportação & Relatórios',
    pillar: 'Governança',
    objective: 'Intercambiar asserções semânticas padronizadas em auditorias formais W3C.',
    resultPresentation: 'Baixa arquivo .earl.jsonld seguindo a especificação W3C EARL 1.0.',
  },
  'toolbar-export-evidence-zip': {
    section: 'Exportação & Relatórios',
    pillar: 'Governança',
    objective: 'Entregar pacote único e auditável reunindo todos os artefatos de uma homologação.',
    resultPresentation: 'Baixa arquivo .zip contendo HTML, JSON, SARIF, VPAT, Declaração e EARL.',
  },
  'toolbar-export-statement': {
    section: 'Exportação & Relatórios',
    pillar: 'Governança',
    objective: 'Publicar Declaração de Acessibilidade exigida por LBI art. 63 e eMAG 3.1.',
    resultPresentation:
      'Baixa rascunho em Markdown com nível de conformidade, limitações e canais de contato.',
  },
  'toolbar-export-signoff': {
    section: 'Exportação & Relatórios',
    pillar: 'Governança',
    objective: 'Formalizar aceite ou pendências de entrega em apenas 1 página.',
    resultPresentation:
      'Baixa Termo de Homologação em Markdown com notas WCAG/UX/SEG pronto para SEI/PR.',
  },
  'toolbar-export-jira': {
    section: 'Exportação & Relatórios',
    pillar: 'Governança',
    objective: 'Abrir chamados rapidamente no Jira agrupando falhas de template global.',
    resultPresentation:
      'Baixa arquivo .jira.csv pronto para importação com prioridade e descrição técnica.',
  },
  'toolbar-export-azure': {
    section: 'Exportação & Relatórios',
    pillar: 'Governança',
    objective: 'Criar Work Items diretamente no Azure Boards a partir da auditoria.',
    resultPresentation: 'Baixa arquivo .azure-devops.csv mapeado com título, severidade e tags.',
  },

  // Abas de Navegação
  'tab-issues': {
    section: 'Abas do Painel',
    pillar: 'Interface',
    objective: 'Listar e triar todos os erros e avisos encontrados na página.',
    resultPresentation:
      'Exibe cards em accordion exclusivo ordenados e filtráveis por pilar, severidade e busca.',
  },
  'tab-keyboard': {
    section: 'Abas do Painel',
    pillar: 'Acessibilidade',
    objective: 'Inspecionar a ordem linear de paradas de Tab e anomalias de foco.',
    resultPresentation:
      'Exibe lista numerada de elementos focáveis com indicador de saltos e destaque ao clicar.',
  },
  'tab-contrast': {
    section: 'Abas do Painel',
    pillar: 'Acessibilidade',
    objective: 'Conferir medições numéricas de contraste WCAG 2.x e APCA em textos e bordas.',
    resultPresentation:
      'Exibe tabela/cards com amostras de cor, razão medida, nível AA/AAA e sugestão acessível.',
  },
  'tab-screen-reader': {
    section: 'Abas do Painel',
    pillar: 'Acessibilidade',
    objective: 'Revisar como a página é linearizada para leitores de tela.',
    resultPresentation:
      'Exibe fluxo linear com filtros de componentes, leitura completa e blocos aria-hidden.',
  },
  'tab-structure': {
    section: 'Abas do Painel',
    pillar: 'Acessibilidade',
    objective: 'Avaliar outline H1–H6, landmarks, links, botões e ordem DOM × Visual.',
    resultPresentation:
      'Exibe árvore navegável com destaque bidirecional na página e simulador de hierarquia H1–H6.',
  },
  'tab-language': {
    section: 'Abas do Painel',
    pillar: 'Usabilidade',
    objective:
      'Simplificar textos complexos, remover jargões e corrigir frases ambíguas ou sem inclusão.',
    resultPresentation:
      'Exibe comparativo Versão Atual × Versão Sugerida com botão de cópia rápida.',
  },
  'tab-manual': {
    section: 'Abas do Painel',
    pillar: 'Acessibilidade',
    objective: 'Registrar verificações que exigem julgamento humano (13 itens normativos).',
    resultPresentation:
      'Exibe checklist salvo localmente com status, anotações e modo Revisão Guiada.',
  },
  'tab-coverage': {
    section: 'Abas do Painel',
    pillar: 'Governança',
    objective:
      'Auditar quais critérios WCAG foram avaliados, aprovados ou falharam e o tempo de execução.',
    resultPresentation:
      'Exibe matriz de cobertura normativa e resumo de performance dos analisadores.',
  },
  'toggle-more-tabs': {
    section: 'Abas do Painel',
    pillar: 'Interface',
    objective: 'Manter a faixa de abas limpa no modo Simples sem perder acesso às abas avançadas.',
    resultPresentation:
      'Expande ou recolhe abas secundárias (Contraste, Leitor, Linguagem, Cobertura).',
  },

  // Filtros e Busca
  'filter-cat-all': {
    section: 'Filtros & Busca',
    pillar: 'Interface',
    objective: 'Remover filtro de categoria para voltar a ver todos os achados.',
    resultPresentation:
      'Exibe problemas de acessibilidade, usabilidade, implementação e segurança juntos.',
  },
  'filter-cat-keyboard': {
    section: 'Filtros & Busca',
    pillar: 'Acessibilidade',
    objective: 'Isolar apenas problemas de navegação por teclado e gerenciamento de foco.',
    resultPresentation: 'Atualiza a lista para mostrar somente itens da categoria Teclado.',
  },
  'filter-cat-contrast': {
    section: 'Filtros & Busca',
    pillar: 'Acessibilidade',
    objective: 'Isolar problemas de contraste de texto, ícones, bordas e cores.',
    resultPresentation: 'Atualiza a lista para mostrar somente itens da categoria Contraste.',
  },
  'filter-cat-screen-reader': {
    section: 'Filtros & Busca',
    pillar: 'Acessibilidade',
    objective: 'Isolar falhas semânticas, nomes acessíveis, rótulos e ARIA.',
    resultPresentation: 'Atualiza a lista para mostrar somente itens da categoria Leitor de Tela.',
  },
  'filter-cat-plain-language': {
    section: 'Filtros & Busca',
    pillar: 'Usabilidade',
    objective: 'Isolar problemas de clareza, jargões e linguagem simples.',
    resultPresentation: 'Atualiza a lista exibindo apenas achados da categoria Linguagem.',
  },
  'filter-cat-usability': {
    section: 'Filtros & Busca',
    pillar: 'Usabilidade',
    objective: 'Isolar problemas de heurísticas de usabilidade (Nielsen/ISO) e acabamento.',
    resultPresentation: 'Atualiza a lista mostrando somente achados da categoria Usabilidade.',
  },
  'filter-cat-security': {
    section: 'Filtros & Busca',
    pillar: 'Segurança',
    objective: 'Isolar alertas de segurança frontend, cabeçalhos HTTP e privacidade.',
    resultPresentation: 'Atualiza a lista exibindo somente achados da categoria Segurança.',
  },
  'filter-content-editor': {
    section: 'Filtros & Busca',
    pillar: 'Usabilidade',
    objective:
      'Focar em correções feitas por redatores e editores sem depender de deploy de código.',
    resultPresentation:
      'Mostra apenas itens editoriais (alt, títulos, links genéricos, linguagem).',
  },
  'filter-sev-all': {
    section: 'Filtros & Busca',
    pillar: 'Interface',
    objective: 'Exibir tanto erros críticos quanto avisos preventivos.',
    resultPresentation: 'Remove o filtro de severidade na lista de ocorrências.',
  },
  'filter-sev-error': {
    section: 'Filtros & Busca',
    pillar: 'Acessibilidade',
    objective: 'Priorizar exclusivamente violações obrigatórias de severidade Erro.',
    resultPresentation: 'Filtra a lista mantendo apenas cards marcados com badge vermelho de Erro.',
  },
  'filter-sev-warning': {
    section: 'Filtros & Busca',
    pillar: 'Usabilidade',
    objective: 'Revisar recomendações, melhorias e pontos que pedem verificação manual.',
    resultPresentation: 'Filtra a lista mantendo apenas cards marcados com badge âmbar de Aviso.',
  },
  'filter-lvl-all': {
    section: 'Filtros & Busca',
    pillar: 'Interface',
    objective: 'Visualizar ocorrências dos níveis A, AA e AAA simultaneamente.',
    resultPresentation: 'Remove qualquer restrição de nível WCAG.',
  },
  'filter-lvl-A': {
    section: 'Filtros & Busca',
    pillar: 'Acessibilidade',
    objective: 'Focar nos critérios essenciais que bloqueiam o acesso básico.',
    resultPresentation: 'Filtra apenas regras classificadas como WCAG Nível A.',
  },
  'filter-lvl-AA': {
    section: 'Filtros & Busca',
    pillar: 'Acessibilidade',
    objective: 'Focar no padrão legal adotado por LBI, eMAG e EN 301 549.',
    resultPresentation: 'Filtra apenas regras classificadas como WCAG Nível AA.',
  },
  'filter-lvl-AAA': {
    section: 'Filtros & Busca',
    pillar: 'Acessibilidade',
    objective: 'Focar nas melhorias avançadas de excelência em acessibilidade.',
    resultPresentation: 'Filtra apenas regras classificadas como WCAG Nível AAA.',
  },
  'filter-group-rule': {
    section: 'Filtros & Busca',
    pillar: 'Interface',
    objective: 'Evitar centenas de cards repetidos quando uma mesma regra falha em vários pontos.',
    resultPresentation:
      'Consolida ocorrências iguais em um único card com contagem e chips de seletor.',
  },
  'filter-group-component': {
    section: 'Filtros & Busca',
    pillar: 'Implementação',
    objective:
      'Corrigir múltiplos erros na origem compartilhada (ex.: mesmo componente ou template).',
    resultPresentation:
      'Agrupa ocorrências por padrão de seletor com botão de Prompt IA por grupo.',
  },
  'filter-only-autofix': {
    section: 'Filtros & Busca',
    pillar: 'Implementação',
    objective: 'Descobrir ganhos rápidos que podem ser testados instantaneamente com 1 clique.',
    resultPresentation: 'Filtra a lista mantendo somente itens com correção automática disponível.',
  },
  'filter-hide-reviewed': {
    section: 'Filtros & Busca',
    pillar: 'Governança',
    objective: 'Limpar a fila de trabalho escondendo itens já conferidos manualmente na sessão.',
    resultPresentation: 'Oculta cards marcados com ✓ Revisado mantendo o contador no botão.',
  },
  'filter-disability': {
    section: 'Filtros & Busca',
    pillar: 'Acessibilidade',
    objective: 'Priorizar barreiras que atingem um grupo específico (EN 301 549 4.2).',
    resultPresentation: 'Filtra apenas regras que impactam o tipo de deficiência selecionado.',
  },
  'filter-confidence': {
    section: 'Filtros & Busca',
    pillar: 'Governança',
    objective: 'Separar erros de alta certeza de heurísticas que demandam validação humana.',
    resultPresentation: 'Filtra a lista pelo grau de confiança (Alta, Média, Baixa/Manual).',
  },
  'filter-only-new': {
    section: 'Filtros & Busca',
    pillar: 'Governança',
    objective: 'Focar apenas em regressões introduzidas desde a base fixada.',
    resultPresentation: 'Oculta ocorrências antigas e exibe somente itens marcados como Novos.',
  },
  'pin-session-baseline': {
    section: 'Filtros & Busca',
    pillar: 'Governança',
    objective: 'Estabelecer um marco de referência local para acompanhar a evolução na rota.',
    resultPresentation: 'Salva o snapshot atual em armazenamento local para comparação futura.',
  },
  'filter-show-suppressed': {
    section: 'Filtros & Busca',
    pillar: 'Governança',
    objective: 'Revisar ou restaurar falsos positivos e riscos aceitos ocultos.',
    resultPresentation: 'Mostra ou esconde cards suprimidos na lista com badge tracejado.',
  },
  'filter-in-viewport': {
    section: 'Filtros & Busca',
    pillar: 'Usabilidade',
    objective: 'Concentrar a revisão exatamente no trecho visível da página neste instante.',
    resultPresentation: 'Atualiza a lista ao rolar exibindo apenas elementos dentro da tela.',
  },
  'filter-follow-focus': {
    section: 'Filtros & Busca',
    pillar: 'Acessibilidade',
    objective: 'Sincronizar a lista de problemas enquanto você navega usando apenas Tab.',
    resultPresentation: 'Filtra ou destaca automaticamente ocorrências ligadas ao elemento focado.',
  },
  'toggle-search-operators': {
    section: 'Filtros & Busca',
    pillar: 'Interface',
    objective:
      'Descobrir e inserir operadores avançados (ex.: wcag:1.4.3, tipo:erro, -regiao:rodape).',
    resultPresentation: 'Mostra ou oculta chips clicáveis logo abaixo da barra de busca.',
  },
  'save-filter-preset': {
    section: 'Filtros & Busca',
    pillar: 'Interface',
    objective: 'Reaproveitar combinações complexas de busca e filtros em auditorias recorrentes.',
    resultPresentation: 'Adiciona um chip clicável salvo localmente logo abaixo dos filtros.',
  },
  'filter-clear-search': {
    section: 'Filtros & Busca',
    pillar: 'Interface',
    objective: 'Apagar rapidamente o texto pesquisado sem perder os demais filtros selecionados.',
    resultPresentation: 'Limpa o campo de busca e atualiza a contagem imediatamente.',
  },
  'filter-clear-suppressions': {
    section: 'Filtros & Busca',
    pillar: 'Governança',
    objective: 'Desfazer todas as marcações locais de falso positivo da rota atual.',
    resultPresentation: 'Remove supressões locais e volta a exibir os itens normalmente.',
  },
  'copy-suppressions-rc': {
    section: 'Filtros & Busca',
    pillar: 'Governança',
    objective: 'Versionar supressões aprovadas no repositório do projeto.',
    resultPresentation: 'Copia o bloco JSON formatado pronto para colar em .a11yrc.json.',
  },
  'restore-muted-rules': {
    section: 'Filtros & Busca',
    pillar: 'Interface',
    objective: 'Trazer de volta regras silenciadas temporariamente durante a análise.',
    resultPresentation:
      'Remove o silenciamento da sessão e reexibe todos os cards correspondentes.',
  },
  'copy-ignore-rules': {
    section: 'Filtros & Busca',
    pillar: 'Implementação',
    objective: 'Replicar regras ignoradas na sessão em scripts de CLI/CI.',
    resultPresentation:
      'Copia a flag --ignore-rules=... pronta para colar no terminal ou workflow.',
  },
  'filter-reset-all': {
    section: 'Filtros & Busca',
    pillar: 'Interface',
    objective:
      'Voltar para a listagem completa quando vários filtros combinados zerarem os resultados.',
    resultPresentation:
      'Reseta categoria, severidade, nível, busca, confiança e filtros ativos em 1 clique.',
  },

  // Triagem "Por onde começar"
  'triage-urgent': {
    section: 'Triagem ("Por onde começar")',
    pillar: 'Acessibilidade',
    objective: 'Atacar primeiro as barreiras bloqueadoras e críticas de maior risco.',
    resultPresentation: 'Filtra a lista para ocorrências classificadas como Bloqueador ou Crítico.',
  },
  'triage-quick-wins': {
    section: 'Triagem ("Por onde começar")',
    pillar: 'Usabilidade',
    objective: 'Elevar a nota rapidamente corrigindo problemas simples (~5 min).',
    resultPresentation: 'Filtra a lista exibindo apenas itens de baixo esforço e alto retorno.',
  },
  'triage-template': {
    section: 'Triagem ("Por onde começar")',
    pillar: 'Implementação',
    objective: 'Multiplicar o impacto corrigindo falhas repetidas em header, menu ou footer.',
    resultPresentation: 'Filtra apenas ocorrências identificadas em regiões de template global.',
  },
  'triage-view-plan': {
    section: 'Triagem ("Por onde começar")',
    pillar: 'Governança',
    objective: 'Visualizar a fila ordenada como plano executivo de correção.',
    resultPresentation: 'Alterna a exibição para modo Plano de Ação com prioridade e esforço.',
  },
  'triage-sort': {
    section: 'Triagem ("Por onde começar")',
    pillar: 'Interface',
    objective: 'Ordenar os cards por prioridade, severidade, esforço ou ordem no DOM.',
    resultPresentation:
      'Reordena imediatamente a lista de ocorrências conforme o critério escolhido.',
  },
  'triage-copy-plan': {
    section: 'Triagem ("Por onde começar")',
    pillar: 'Governança',
    objective: 'Levar o plano de ação pronto para issues, atas ou documentos SEI.',
    resultPresentation: 'Copia o Markdown estruturado com prioridades e ganhos estimados.',
  },
  'triage-close': {
    section: 'Triagem ("Por onde começar")',
    pillar: 'Interface',
    objective: 'Recolher o bloco de triagem quando já souber quais filtros usar.',
    resultPresentation: 'Oculta o quadro mantendo o botão "Mostrar Por onde começar" disponível.',
  },

  // Stepper & Cards de Problema
  'stepper-prev': {
    section: 'Stepper & Cards de Ocorrência',
    pillar: 'Interface',
    shortcut: 'Alt+← / K',
    objective: 'Voltar para o problema anterior mantendo foco e contexto visual na página.',
    resultPresentation:
      'Seleciona o card anterior em accordion exclusivo e destaca o elemento no HTML.',
  },
  'stepper-next': {
    section: 'Stepper & Cards de Ocorrência',
    pillar: 'Interface',
    shortcut: 'Alt+→ / J',
    objective: 'Avançar metodicamente erro por erro sem perder a conta na lista.',
    resultPresentation:
      'Abre o próximo card, fecha o anterior e rola/destaca o elemento na página.',
  },
  'stepper-focus': {
    section: 'Stepper & Cards de Ocorrência',
    pillar: 'Implementação',
    objective: 'Rolar a página exatamente até o elemento correspondente ao erro selecionado.',
    resultPresentation: 'Aplica anel de destaque (spotlight) ao redor do nó HTML alvo.',
  },
  'stepper-fix': {
    section: 'Stepper & Cards de Ocorrência',
    pillar: 'Implementação',
    objective: 'Testar ou desfazer a correção automática diretamente no passo atual.',
    resultPresentation: 'Aplica/reverte o patch ao vivo no DOM e atualiza o status visual do card.',
  },
  'stepper-focus-mode': {
    section: 'Stepper & Cards de Ocorrência',
    pillar: 'Interface',
    objective: 'Eliminar distrações resolvendo apenas um problema por vez na tela.',
    resultPresentation:
      'Exibe workspace focado com detalhes, diff inline e botões Anterior/Próximo.',
  },
  'toggle-hide-passed-fixes': {
    section: 'Stepper & Cards de Ocorrência',
    pillar: 'Implementação',
    objective: 'Focar apenas no que ainda precisa ser corrigido após aplicar prévias ao vivo.',
    resultPresentation: 'Esconde cards já validados como corrigidos na sessão.',
  },
  'card-toggle-accordion': {
    section: 'Stepper & Cards de Ocorrência',
    pillar: 'Interface',
    objective:
      'Manter a lista compacta e abrir apenas o detalhe do problema que está sendo analisado.',
    resultPresentation: 'Expande o card clicado, fecha todos os demais e seleciona o erro no HTML.',
  },
  'card-focus-element': {
    section: 'Stepper & Cards de Ocorrência',
    pillar: 'Implementação',
    objective: 'Localizar visualmente o elemento exato na interface auditada.',
    resultPresentation: 'Rola a viewport até o nó e exibe o anel azul de destaque.',
  },
  'card-toggle-unmark': {
    section: 'Stepper & Cards de Ocorrência',
    pillar: 'Interface',
    objective: 'Ocultar temporariamente o destaque de um erro já visto para ver a página limpa.',
    resultPresentation: 'Liga/desliga o box visual daquele elemento sem apagá-lo da lista.',
  },
  'card-live-fix-quick': {
    section: 'Stepper & Cards de Ocorrência',
    pillar: 'Implementação',
    objective: 'Validar a correção recomendada ao vivo sem editar o código-fonte ainda.',
    resultPresentation: 'Aplica alteração reversível no DOM e marca o card como corrigido/testado.',
  },
  'group-fix-rule': {
    section: 'Stepper & Cards de Ocorrência',
    pillar: 'Implementação',
    objective: 'Testar de uma vez a correção para todas as ocorrências agrupadas da mesma regra.',
    resultPresentation:
      'Aplica lote de edições reversíveis e atualiza o banner de correções ao vivo.',
  },
  'card-html-preview': {
    section: 'Stepper & Cards de Ocorrência',
    pillar: 'Implementação',
    objective: 'Editar manualmente o trecho HTML/atributo para testar uma solução customizada.',
    resultPresentation: 'Abre editor inline com prévia em tempo real e botão de restauração.',
  },
  'card-test-color': {
    section: 'Stepper & Cards de Ocorrência',
    pillar: 'Acessibilidade',
    objective: 'Testar uma cor acessível sugerida diretamente no texto/fundo real da página.',
    resultPresentation:
      'Aplica a nova cor temporariamente e exibe métricas de contraste atualizadas.',
  },
  'card-restore-color': {
    section: 'Stepper & Cards de Ocorrência',
    pillar: 'Acessibilidade',
    objective: 'Reverter a prévia de cor para comparar antes e depois.',
    resultPresentation: 'Restaura o estilo CSS original do elemento.',
  },
  'card-toggle-reviewed': {
    section: 'Stepper & Cards de Ocorrência',
    pillar: 'Governança',
    objective: 'Acompanhar o progresso pessoal de revisão sem marcar o item como falso positivo.',
    resultPresentation:
      'Alterna o selo ✓ Revisado no título do card e atualiza o contador de progresso.',
  },
  'card-more-menu': {
    section: 'Stepper & Cards de Ocorrência',
    pillar: 'Interface',
    objective: 'Manter o card enxuto no modo Simples reunindo ações secundárias em um menu.',
    resultPresentation:
      'Expande botões extras (Silenciar, Suprimir, Evidência, Ticket, Narrador, IA).',
  },
  'card-copy-selector': {
    section: 'Stepper & Cards de Ocorrência',
    pillar: 'Implementação',
    objective: 'Encontrar rapidamente o nó no editor ou DevTools Elements.',
    resultPresentation: 'Copia o seletor CSS único do elemento para a área de transferência.',
  },
  'card-copy-ticket': {
    section: 'Stepper & Cards de Ocorrência',
    pillar: 'Governança',
    objective: 'Abrir rapidamente uma tarefa completa em Jira, GitHub ou GLPI.',
    resultPresentation: 'Copia descrição em Markdown com critério, impacto, seletor e exemplo.',
  },
  'card-copy-evidence': {
    section: 'Stepper & Cards de Ocorrência',
    pillar: 'Governança',
    objective: 'Anexar um cartão padronizado de evidência em chamados, SEI ou PRs.',
    resultPresentation:
      'Copia bloco Markdown com passos de reprodução, critério WCAG/EN e correção.',
  },
  'card-copy-ai-prompt': {
    section: 'Stepper & Cards de Ocorrência',
    pillar: 'Implementação',
    objective: 'Gerar prompt pronto para assistente de IA corrigir o trecho específico.',
    resultPresentation: 'Copia instruções contextualizadas com snippet, erro e critério esperado.',
  },
  'card-group-ai-prompt': {
    section: 'Stepper & Cards de Ocorrência',
    pillar: 'Implementação',
    objective:
      'Pedir correção consolidada de todas as ocorrências agrupadas em um único componente.',
    resultPresentation: 'Copia um prompt único listando as falhas e seletores do grupo.',
  },
  'card-capture-evidence': {
    section: 'Stepper & Cards de Ocorrência',
    pillar: 'Governança',
    objective: 'Registrar miniatura visual do problema encontrado para anexar ao relatório.',
    resultPresentation:
      'Renderiza preview da evidência dentro do card e inclui no pacote exportável.',
  },
  'card-speak-element': {
    section: 'Stepper & Cards de Ocorrência',
    pillar: 'Acessibilidade',
    objective: 'Ouvir exatamente como o texto/função do elemento é pronunciado.',
    resultPresentation:
      'Dispara leitura no Narrador integrado (Speech Viewer) com atualização do HUD.',
  },
  'card-win-narrator': {
    section: 'Stepper & Cards de Ocorrência',
    pillar: 'Acessibilidade',
    objective: 'Validar a experiência no Narrador nativo do Windows.',
    resultPresentation:
      'Move o foco ao elemento e exibe orientação/handoff para o Narrador do Windows.',
  },
  'card-wcag-link': {
    section: 'Stepper & Cards de Ocorrência',
    pillar: 'Acessibilidade',
    objective: 'Estudar a regra oficial W3C/WCAG para esclarecer dúvidas técnicas.',
    resultPresentation: 'Abre a documentação oficial Understanding WCAG em nova aba.',
  },
  'card-goto-manual': {
    section: 'Stepper & Cards de Ocorrência',
    pillar: 'Acessibilidade',
    objective: 'Pular direto ao item manual relacionado para registrar a validação humana.',
    resultPresentation: 'Troca para a aba Checklist Manual destacando o critério correspondente.',
  },
  'card-mute-rule': {
    section: 'Stepper & Cards de Ocorrência',
    pillar: 'Interface',
    objective: 'Ocultar temporariamente uma regra ruidosa durante esta sessão de análise.',
    resultPresentation: 'Remove os cards dessa regra da visualização e exibe botão para restaurar.',
  },
  'card-suppress-issue': {
    section: 'Stepper & Cards de Ocorrência',
    pillar: 'Governança',
    objective: 'Registrar justificativa para falsos positivos ou riscos formalmente aceitos.',
    resultPresentation:
      'Abre formulário inline para motivo; ao salvar, oculta o item e persiste localmente.',
  },

  // Banners & Correções ao Vivo
  'banner-scope-to-inspected': {
    section: 'Banners & Correções ao Vivo',
    pillar: 'Implementação',
    objective: 'Focar a auditoria inteira apenas no elemento/seção inspecionado pelo picker.',
    resultPresentation: 'Reexecuta o escopo restrito e ativa o banner amarelo de escopo ativo.',
  },
  'banner-clear-scope': {
    section: 'Banners & Correções ao Vivo',
    pillar: 'Interface',
    objective: 'Retornar à auditoria da página completa após inspecionar um componente isolado.',
    resultPresentation: 'Remove o escopo restrito e exibe todos os problemas da página.',
  },
  'banner-filter-element': {
    section: 'Banners & Correções ao Vivo',
    pillar: 'Implementação',
    objective: 'Isolar na lista apenas os erros pertencentes ao nó selecionado no Raio-X.',
    resultPresentation: 'Aplica filtro direto pelo seletor do elemento inspecionado.',
  },
  'banner-apply-all-fixes': {
    section: 'Banners & Correções ao Vivo',
    pillar: 'Implementação',
    objective: 'Simular rapidamente o impacto de aplicar todas as correções seguras de 1 clique.',
    resultPresentation: 'Modifica o DOM temporariamente e atualiza a projeção da nota no banner.',
  },
  'live-fixes-undo': {
    section: 'Banners & Correções ao Vivo',
    pillar: 'Implementação',
    shortcut: 'Ctrl+Z',
    objective: 'Voltar atrás após uma prévia de correção que alterou o layout de forma indesejada.',
    resultPresentation: 'Desfaz a última edição ao vivo e atualiza o contador do banner.',
  },
  'live-fixes-redo': {
    section: 'Banners & Correções ao Vivo',
    pillar: 'Implementação',
    shortcut: 'Ctrl+Y',
    objective: 'Reaplicar uma alteração recém-desfeita para comparar estados.',
    resultPresentation: 'Reaplica a edição no DOM e atualiza o banner de correções.',
  },
  'banner-toggle-clean-view': {
    section: 'Banners & Correções ao Vivo',
    pillar: 'Interface',
    objective: 'Avaliar a estética final da página sem caixas, números ou badges sobrepostos.',
    resultPresentation: 'Oculta ou restaura temporariamente todas as marcações visuais.',
  },
  'banner-hold-original': {
    section: 'Banners & Correções ao Vivo',
    pillar: 'Interface',
    shortcut: 'Segurar Alt',
    objective: 'Fazer comparação visual instantânea entre a página original e a corrigida.',
    resultPresentation: 'Enquanto pressionado, reverte temporariamente os estilos/HTML alterados.',
  },
  'banner-copy-html-edits': {
    section: 'Banners & Correções ao Vivo',
    pillar: 'Implementação',
    objective: 'Documentar o antes/depois das correções testadas em formato legível.',
    resultPresentation: 'Copia relatório Markdown das edições para a área de transferência.',
  },
  'banner-copy-pr-summary': {
    section: 'Banners & Correções ao Vivo',
    pillar: 'Governança',
    objective: 'Preencher rapidamente a descrição de um Pull Request com o que foi corrigido.',
    resultPresentation: 'Copia resumo conciso em Markdown pronto para colar no GitHub/GitLab.',
  },
  'banner-copy-live-diff': {
    section: 'Banners & Correções ao Vivo',
    pillar: 'Implementação',
    objective: 'Aplicar ou revisar as edições como patch padrão de código.',
    resultPresentation: 'Copia unified diff (.diff) com todas as alterações realizadas ao vivo.',
  },
  'banner-download-live-json': {
    section: 'Banners & Correções ao Vivo',
    pillar: 'Implementação',
    objective: 'Exportar alterações para reaplicar automaticamente em código via CLI audit:patch.',
    resultPresentation: 'Baixa arquivo JSON compatível com o comando npm run audit:patch.',
  },
  'banner-export-before-after': {
    section: 'Banners & Correções ao Vivo',
    pillar: 'Governança',
    objective: 'Comprovar ganho de nota e qualidade após uma rodada de correções ao vivo.',
    resultPresentation:
      'Baixa/gera relatório comparando a auditoria inicial com o estado pós-edições.',
  },
  'banner-restore-html-edits': {
    section: 'Banners & Correções ao Vivo',
    pillar: 'Implementação',
    objective: 'Descartar todas as prévias ao vivo e devolver o DOM ao estado original.',
    resultPresentation: 'Reverte todas as edições, limpa a pilha Undo/Redo e fecha o banner.',
  },

  // Abas Leitor de Tela, Estrutura, Linguagem e Checklist Manual
  'linear-filter-components': {
    section: 'Abas Leitor, Estrutura & Linguagem',
    pillar: 'Acessibilidade',
    objective:
      'Analisar elementos interativos/estruturais agrupados por tipo na aba Leitor de Tela.',
    resultPresentation: 'Exibe resumo compacto dos componentes detectados no fluxo.',
  },
  'linear-filter-linear-all': {
    section: 'Abas Leitor, Estrutura & Linguagem',
    pillar: 'Acessibilidade',
    objective: 'Ler a página de cima a baixo na ordem exata de um leitor de tela.',
    resultPresentation:
      'Renderiza sequência linear completa de textos, links, controles e cabeçalhos.',
  },
  'linear-filter-linear-hidden': {
    section: 'Abas Leitor, Estrutura & Linguagem',
    pillar: 'Acessibilidade',
    objective:
      'Identificar conteúdo visível que está acidentalmente escondido com aria-hidden="true".',
    resultPresentation: 'Lista apenas blocos ocultados para tecnologias assistivas.',
  },
  'structure-filter-outline': {
    section: 'Abas Leitor, Estrutura & Linguagem',
    pillar: 'Acessibilidade',
    objective: 'Conferir a árvore completa de cabeçalhos e seções da página.',
    resultPresentation: 'Exibe hierarquia indentada com indicador de níveis pulados.',
  },
  'structure-filter-landmarks': {
    section: 'Abas Leitor, Estrutura & Linguagem',
    pillar: 'Acessibilidade',
    objective: 'Validar presença e rótulos únicos de header, nav, main, aside e footer.',
    resultPresentation: 'Lista regiões semânticas clicáveis com destaque ao focar na página.',
  },
  'structure-filter-headings': {
    section: 'Abas Leitor, Estrutura & Linguagem',
    pillar: 'Acessibilidade',
    objective: 'Inspecionar todos os títulos H1–H6 e simular correção de níveis ao vivo.',
    resultPresentation: 'Mostra lista H1–H6 com seletores para testar novo nível de título.',
  },
  'structure-filter-links': {
    section: 'Abas Leitor, Estrutura & Linguagem',
    pillar: 'Usabilidade',
    objective: 'Revisar clareza de textos de links e detectar links genéricos ou vazios.',
    resultPresentation: 'Lista todos os links com alerta visual nos que possuem problema.',
  },
  'structure-filter-buttons': {
    section: 'Abas Leitor, Estrutura & Linguagem',
    pillar: 'Usabilidade',
    objective:
      'Revisar todos os botões garantindo nome acessível claro e ausência de ícones mudos.',
    resultPresentation: 'Lista todos os botões com destaque ao passar o mouse/clicar.',
  },
  'structure-filter-visual-order': {
    section: 'Abas Leitor, Estrutura & Linguagem',
    pillar: 'Acessibilidade',
    objective:
      'Localizar divergências entre ordem visual (CSS flex/grid/order) e ordem DOM (1.3.2).',
    resultPresentation: 'Destaca elementos fora de sequência com badges laranja na página.',
  },
  'structure-search': {
    section: 'Abas Leitor, Estrutura & Linguagem',
    pillar: 'Interface',
    objective: 'Encontrar rapidamente um título, link, botão ou landmark específico na árvore.',
    resultPresentation: 'Filtra as linhas da aba Estrutura em tempo real.',
  },
  'structure-only-problems': {
    section: 'Abas Leitor, Estrutura & Linguagem',
    pillar: 'Interface',
    objective: 'Exibir somente nós estruturais que apresentam algum erro ou aviso.',
    resultPresentation: 'Oculta linhas sem pendências deixando o diagnóstico direto.',
  },
  'structure-quick-fix': {
    section: 'Abas Leitor, Estrutura & Linguagem',
    pillar: 'Implementação',
    objective: 'Aplicar correção rápida diretamente a partir de uma linha da árvore de estrutura.',
    resultPresentation: 'Atualiza o elemento ao vivo e remove o alerta da linha.',
  },
  'lang-filter-all': {
    section: 'Abas Leitor, Estrutura & Linguagem',
    pillar: 'Usabilidade',
    objective: 'Revisar todos os achados editoriais juntos na aba Linguagem.',
    resultPresentation: 'Lista sugestões de linguagem simples, inclusiva e textos ambíguos.',
  },
  'lang-filter-plain-language': {
    section: 'Abas Leitor, Estrutura & Linguagem',
    pillar: 'Usabilidade',
    objective: 'Substituir jargões técnicos/jurídicos e frases longas por escrita clara.',
    resultPresentation: 'Filtra apenas alertas de complexidade de leitura.',
  },
  'lang-filter-gender-neutral': {
    section: 'Abas Leitor, Estrutura & Linguagem',
    pillar: 'Usabilidade',
    objective: 'Revisar termos com marcação de gênero sugerindo alternativas neutras.',
    resultPresentation: 'Filtra apenas achados de linguagem inclusiva.',
  },
  'lang-filter-ambiguous-text': {
    section: 'Abas Leitor, Estrutura & Linguagem',
    pillar: 'Usabilidade',
    objective: 'Eliminar comandos vagos ou textos que dependem só de cor/posição.',
    resultPresentation: 'Filtra apenas alertas de ambiguidade ou instruções sensoriais.',
  },
  'lang-copy-suggestion': {
    section: 'Abas Leitor, Estrutura & Linguagem',
    pillar: 'Usabilidade',
    objective: 'Reaproveitar rapidamente a reescrita sugerida no CMS ou código.',
    resultPresentation: 'Copia o texto sugerido com confirmação visual no botão.',
  },
  'manual-status-pending': {
    section: 'Checklist Manual & Revisão Guiada',
    pillar: 'Acessibilidade',
    objective: 'Marcar um critério manual como ainda não avaliado.',
    resultPresentation: 'Atualiza o contador da aba Manual e persiste em localStorage.',
  },
  'manual-status-pass': {
    section: 'Checklist Manual & Revisão Guiada',
    pillar: 'Acessibilidade',
    objective: 'Registrar que o critério manual foi aprovado após inspeção humana.',
    resultPresentation: 'Destaca o botão ativo e atualiza a barra de progresso e o Termo/VPAT.',
  },
  'manual-status-fail': {
    section: 'Checklist Manual & Revisão Guiada',
    pillar: 'Acessibilidade',
    objective: 'Registrar reprovação humana em um critério manual com notas/evidências.',
    resultPresentation: 'Destaca o status Falha e inclui o item nos relatórios exportados.',
  },
  'manual-status-not-applicable': {
    section: 'Checklist Manual & Revisão Guiada',
    pillar: 'Acessibilidade',
    objective: 'Indicar quando o critério não se aplica à página (ex.: página sem vídeo).',
    resultPresentation: 'Desconsidera o item nas pendências e atualiza o percentual concluído.',
  },
  'guided-review-start': {
    section: 'Checklist Manual & Revisão Guiada',
    pillar: 'Acessibilidade',
    objective: 'Avaliar os 13 itens manuais um por um sem se perder em uma lista longa.',
    resultPresentation: 'Abre o modo passo a passo exibindo critério, instruções, status e notas.',
  },
  'guided-review-prev': {
    section: 'Checklist Manual & Revisão Guiada',
    pillar: 'Interface',
    objective: 'Retornar ao critério manual anterior para revisar resposta ou observação.',
    resultPresentation: 'Recarrega o card anterior mantendo o que já foi preenchido.',
  },
  'guided-review-next': {
    section: 'Checklist Manual & Revisão Guiada',
    pillar: 'Interface',
    objective: 'Avançar para o próximo item da revisão manual guiada.',
    resultPresentation: 'Exibe o próximo critério e atualiza o indicador de progresso (X/13).',
  },
  'guided-review-exit': {
    section: 'Checklist Manual & Revisão Guiada',
    pillar: 'Interface',
    objective: 'Voltar para a lista completa do Checklist Manual.',
    resultPresentation: 'Fecha a visão guiada preservando todos os status e notas salvas.',
  },
};

/**
 * Lista estruturada cobrindo 100% de todas as chaves de `PANEL_HINTS`.
 */
export const MANUAL_PANEL_ENTRIES: ReadonlyArray<ManualControlEntry> = (
  Object.keys(PANEL_HINTS) as PanelHintKey[]
).map((key) => {
  const hint = PANEL_HINTS[key];
  const meta = PANEL_MANUAL_META[key];
  return {
    id: key,
    surface: 'panel',
    section: meta.section,
    label: hint.title,
    shortcut: meta.shortcut,
    pillar: meta.pillar,
    whatItDoes: meta.whatItDoes ?? hint.description,
    objective: meta.objective,
    resultPresentation: meta.resultPresentation,
  };
});
