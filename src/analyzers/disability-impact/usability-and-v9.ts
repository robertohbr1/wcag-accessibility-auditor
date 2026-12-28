import { RuleUserImpactProfile } from '../../types/audit';
import { makeImpact } from '../disability-impact-metadata';

/**
 * Mapeamento explícito EN 301 549 Cláusula 4.2 para as 22 regras adicionadas na v9.0.0.
 */
export const USABILITY_AND_V9_IMPACT_MAP: Readonly<Record<string, RuleUserImpactProfile>> = {
  'text-spacing-content-clipped': makeImpact(
    [
      ['low-vision', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-magnifier', 'reading-assistant'],
    'Quando o usuário amplia o espaçamento de linhas e letras para ler melhor, o texto desaparece atrás do recorte de overflow.',
  ),
  'live-media-missing-captions': makeImpact(
    [
      ['deaf-hard-of-hearing', 'blocks'],
      ['limited-hearing', 'hinders'],
    ],
    ['captions-transcript'],
    'Sem legendas em tempo real em transmissões ao vivo, pessoas surdas ou com perda auditiva não acompanham o evento.',
  ),
  'emag-access-bar-missing': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['keyboard-motor', 'hinders'],
      ['low-vision', 'inconveniences'],
    ],
    ['screen-reader', 'keyboard-only', 'high-contrast-mode'],
    'Sem a barra de acessibilidade padrão eMAG/gov.br, usuários de teclado e baixa visão perdem atalhos diretos e alto contraste.',
  ),
  'emag-accesskey-target-missing': makeImpact(
    [
      ['keyboard-motor', 'blocks'],
      ['blind-screen-reader', 'hinders'],
    ],
    ['keyboard-only', 'screen-reader'],
    'Ao acionar o atalho Alt+1..4 da barra eMAG, o foco não salta para a seção esperada porque o id alvo não existe ou está oculto.',
  ),
  'usability-generic-error-message': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['blind-screen-reader', 'hinders'],
    ],
    ['screen-reader', 'reading-assistant'],
    'Mensagens vagas como "Erro" ou "Inválido" obrigam tentativa e erro, aumentando ansiedade e abandono do formulário.',
  ),
  'usability-form-missing-error-summary': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['keyboard-motor', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-reader', 'keyboard-only'],
    'Sem resumo de erros no topo com links diretos, usuários de teclado e leitor de tela precisam percorrer todo o formulário caçando campos inválidos.',
  ),
  'usability-long-form-without-steps': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['limited-reach', 'inconveniences'],
    ],
    ['reading-assistant', 'keyboard-only'],
    'Formulários muito extensos sem divisão em etapas ou seções sobrecarregam a memória de trabalho e dificultam o acompanhamento do progresso.',
  ),
  'usability-formatted-input-missing-hint': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['blind-screen-reader', 'inconveniences'],
    ],
    ['screen-reader', 'reading-assistant'],
    'Sem exemplo visível de formato (CPF, CEP, data), o usuário só descobre o padrão esperado depois de errar e reenviar o formulário.',
  ),
  'usability-competing-primary-actions': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['low-vision', 'inconveniences'],
    ],
    ['reading-assistant', 'screen-magnifier'],
    'Vários botões primários lado a lado geram dúvida sobre qual ação conclui a tarefa e aumentam cliques equivocados.',
  ),
  'usability-unhelpful-empty-search': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['blind-screen-reader', 'inconveniences'],
    ],
    ['reading-assistant', 'screen-reader'],
    'Receber apenas "Nenhum resultado" sem opção de limpar filtros ou sugestões deixa o usuário sem caminho para concluir a busca.',
  ),
  'usability-long-table-missing-controls': makeImpact(
    [
      ['keyboard-motor', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
      ['blind-screen-reader', 'inconveniences'],
    ],
    ['keyboard-only', 'screen-reader'],
    'Tabelas com dezenas de linhas sem busca, paginação ou ordenação tornam lenta a localização de registros para quem navega sem mouse.',
  ),
  'usability-broken-internal-anchor': makeImpact(
    [
      ['keyboard-motor', 'hinders'],
      ['blind-screen-reader', 'hinders'],
    ],
    ['keyboard-only', 'screen-reader'],
    'Clicar em um sumário ou atalho interno que não leva a lugar nenhum interrompe a navegação e desorienta o usuário.',
  ),
  'usability-icon-only-navigation': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['low-vision', 'hinders'],
      ['speech-voice-control', 'inconveniences'],
    ],
    ['reading-assistant', 'screen-magnifier', 'voice-control'],
    'Ícones sem rótulo visível exigem memorizar significados abstratos e dificultam acionar o menu por comando de voz.',
  ),
  'usability-overloaded-navigation-menu': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['keyboard-motor', 'hinders'],
      ['low-vision', 'inconveniences'],
    ],
    ['keyboard-only', 'screen-magnifier', 'reading-assistant'],
    'Menus com muitos itens ou subníveis profundos aumentam a carga visual e o número de Tab até o conteúdo principal.',
  ),
  'usability-broken-link-http': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
      ['keyboard-motor', 'inconveniences'],
    ],
    ['screen-reader', 'keyboard-only'],
    'Links que retornam erro 404 ou 500 quebram jornadas essenciais do portal e desperdiçam esforço de navegação.',
  ),
  'usability-inconsistent-action-terminology': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['blind-screen-reader', 'inconveniences'],
    ],
    ['reading-assistant', 'screen-reader'],
    'Alternar termos como "Enviar", "Submeter" e "Protocolar" para a mesma ação gera dúvida se são funções diferentes.',
  ),
  'context-change-on-request-aaa': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
      ['low-vision', 'inconveniences'],
    ],
    ['screen-reader', 'screen-magnifier'],
    'Atualizações automáticas ou novas abas inesperadas desorientam leitores de tela e fazem o usuário perder o botão Voltar.',
  ),
  'unusual-words-without-glossary-aaa': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['deaf-hard-of-hearing', 'inconveniences'],
    ],
    ['reading-assistant'],
    'Jargões jurídicos ou técnicos sem explicação criam barreira de compreensão para cidadãos, surdos sinalizantes e pessoas com dislexia.',
  ),
  'contextual-help-missing-aaa': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['blind-screen-reader', 'inconveniences'],
    ],
    ['reading-assistant', 'screen-reader'],
    'Sem ajuda contextual em campos técnicos como NIT/RENAVAM/protocolo, o usuário pode abandonar a solicitação ou errar o código.',
  ),
  'link-purpose-link-only-aaa': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['speech-voice-control', 'inconveniences'],
    ],
    ['screen-reader', 'voice-control'],
    'Ao listar todos os links fora de contexto no NVDA (Insert+F7), textos genéricos como "Saiba mais" ficam indistinguíveis.',
  ),
  'reauthentication-data-loss-aaa': makeImpact(
    [
      ['cognitive-dyslexia', 'blocks'],
      ['keyboard-motor', 'hinders'],
    ],
    ['keyboard-only', 'reading-assistant'],
    'Perder todo o texto digitado após expirar a sessão penaliza quem precisa de mais tempo para ler e preencher formulários.',
  ),
  'background-audio-not-controllable-aaa': makeImpact(
    [
      ['limited-hearing', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
      ['blind-screen-reader', 'hinders'],
    ],
    ['screen-reader', 'captions-transcript'],
    'Áudio de fundo contínuo compete com a voz do leitor de tela e dificulta distinguir a fala principal.',
  ),
  'usability-interactive-control-obscured': makeImpact(
    [
      ['keyboard-motor', 'blocks'],
      ['limited-reach', 'blocks'],
    ],
    ['switch-control', 'voice-control'],
    'Quando um overlay ou pointer-events bloqueia o controle, usuários de mouse, toque ou ponteiro não conseguem acioná-lo.',
  ),
  'usability-button-missing-type-in-form': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['keyboard-motor', 'hinders'],
    ],
    ['keyboard-only', 'screen-reader'],
    'Um botão de cancelar/limpar sem type="button" envia o formulário por engano e causa perda de dados ou retrabalho.',
  ),
  'usability-dead-hash-link': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['keyboard-motor', 'inconveniences'],
    ],
    ['screen-reader', 'keyboard-only'],
    'Links sem destino real enganam quem navega por teclado ou leitor de tela esperando abrir outra página ou seção.',
  ),
  'usability-truncated-text-no-tooltip': makeImpact(
    [
      ['low-vision', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-magnifier', 'reading-assistant'],
    'Textos cortados com reticências sem opção de leitura completa impedem compreender rótulos e informações essenciais.',
  ),
  'usability-broken-or-distorted-image': makeImpact(
    [
      ['low-vision', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-magnifier', 'reading-assistant'],
    'Imagens quebradas ou muito esticadas dificultam reconhecer gráficos, ícones, produtos e informações visuais.',
  ),
  'usability-disabled-submit-without-explanation': makeImpact(
    [
      ['cognitive-dyslexia', 'blocks'],
      ['blind-screen-reader', 'hinders'],
    ],
    ['screen-reader', 'reading-assistant'],
    'Sem explicar por que o botão está desabilitado, usuários ficam travados no formulário sem saber qual campo corrigir.',
  ),
  'usability-sibling-visual-overlap': makeImpact(
    [
      ['low-vision', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-magnifier', 'reading-assistant'],
    'Textos ou controles sobrepostos tornam o conteúdo ilegível e provocam cliques acidentais, especialmente sob zoom.',
  ),
  'usability-label-for-broken': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['keyboard-motor', 'hinders'],
    ],
    ['screen-reader', 'voice-control'],
    'Quando o atributo for não encontra o id do campo, leitores de tela não anunciam o rótulo e clicar no texto não foca o input.',
  ),
  'usability-nested-or-broken-form': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['keyboard-motor', 'hinders'],
    ],
    ['keyboard-only', 'screen-reader'],
    'Formulários aninhados, radios solitários ou campos sem name causam perda silenciosa de dados e frustram o envio.',
  ),
  'usability-broken-select-or-datalist': makeImpact(
    [
      ['cognitive-dyslexia', 'blocks'],
      ['blind-screen-reader', 'hinders'],
    ],
    ['screen-reader', 'keyboard-only'],
    'Listas suspensas vazias ou sugestões quebradas impedem o usuário de concluir a escolha esperada no formulário.',
  ),
  'usability-mask-maxlength-conflict': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['keyboard-motor', 'inconveniences'],
    ],
    ['reading-assistant', 'keyboard-only'],
    'Quando maxlength é menor que a máscara exibida, o usuário tem dígitos cortados ao colar CPF, CEP ou data com pontuação.',
  ),
  'usability-false-affordance-pointer': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['keyboard-motor', 'hinders'],
    ],
    ['keyboard-only', 'voice-control'],
    'O cursor de clique em elemento não interativo engana quem usa mouse e esconde uma ação inacessível via teclado.',
  ),
  'usability-icon-font-unloaded-tofu': makeImpact(
    [
      ['low-vision', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-magnifier', 'reading-assistant'],
    'Quando a fonte de ícones não carrega, símbolos de ação aparecem como quadrados vazios impossíveis de reconhecer.',
  ),
  'usability-sticky-header-excessive-height': makeImpact(
    [
      ['low-vision', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-magnifier'],
    'Barras fixas altas demais deixam uma faixa mínima de leitura visível, especialmente com zoom de tela ou notebook compacto.',
  ),
  'usability-horizontal-overflow-culprits': makeImpact(
    [
      ['low-vision', 'blocks'],
      ['keyboard-motor', 'hinders'],
    ],
    ['screen-magnifier', 'keyboard-only'],
    'Elementos que extrapolam a largura da tela obrigam rolagem bidimensional, dificultando a leitura contínua.',
  ),
  'usability-unsafe-blank-or-mixed-content': makeImpact(
    [
      ['cognitive-dyslexia', 'inconveniences'],
      ['low-vision', 'inconveniences'],
    ],
    ['screen-magnifier', 'reading-assistant'],
    'Recursos HTTP em página HTTPS são bloqueados silenciosamente quebrando imagens/scripts, e target="_blank" sem noopener expõe risco.',
  ),
  'usability-dropdown-or-modal-clipped': makeImpact(
    [
      ['low-vision', 'blocks'],
      ['keyboard-motor', 'hinders'],
    ],
    ['screen-magnifier', 'keyboard-only'],
    'Menus ou modais recortados por overflow oculto escondem opções e botões essenciais para finalizar a ação.',
  ),
  'src-button-missing-type-in-form': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['keyboard-motor', 'hinders'],
    ],
    ['keyboard-only', 'screen-reader'],
    'Botões auxiliares sem type="button" dentro de <form> podem disparar envio acidental e perder alterações.',
  ),
  'src-nested-form': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['keyboard-motor', 'inconveniences'],
    ],
    ['keyboard-only'],
    'Formulários aninhados no HTML/JSX produzem comportamento imprevisível ao pressionar Enter ou enviar dados.',
  ),
  'src-dead-hash-link': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['keyboard-motor', 'inconveniences'],
    ],
    ['screen-reader', 'keyboard-only'],
    'Links com href="#" sem handler confundem usuários de teclado e leitor de tela ao anunciar uma navegação inexistente.',
  ),
  'src-label-for-missing-target': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['keyboard-motor', 'hinders'],
    ],
    ['screen-reader', 'voice-control'],
    'Um atributo for/htmlFor órfão quebra o vínculo acessível entre rótulo e campo já no código-fonte.',
  ),
  'usability-duplicate-form-field-name': makeImpact(
    [
      ['cognitive-dyslexia', 'blocks'],
      ['blind-screen-reader', 'hinders'],
    ],
    ['screen-reader', 'reading-assistant'],
    'Campos com name duplicado sobrescrevem silenciosamente os dados enviados, gerando falhas difíceis de diagnosticar.',
  ),
  'usability-broken-svg-zero-size': makeImpact(
    [
      ['low-vision', 'blocks'],
      ['cognitive-dyslexia', 'blocks'],
    ],
    ['screen-magnifier', 'reading-assistant'],
    'Um controle sem texto cujo ícone <svg> colapsa para 0×0 fica completamente invisível e sem affordance visual.',
  ),
  'usability-password-no-visibility-toggle': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['keyboard-motor', 'hinders'],
      ['low-vision', 'hinders'],
    ],
    ['keyboard-only', 'reading-assistant'],
    'Sem botão de mostrar/ocultar senha, usuários não conseguem conferir erros de digitação antes de enviar o formulário.',
  ),
  'usability-input-generic-text-type': makeImpact(
    [
      ['keyboard-motor', 'inconveniences'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['keyboard-only', 'reading-assistant'],
    'Usar type="text" para e-mail, telefone ou data remove o teclado otimizado e a validação nativa do navegador.',
  ),
  'usability-tiny-font-size': makeImpact(
    [
      ['low-vision', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-magnifier', 'high-contrast-mode'],
    'Textos menores que 12px forçam zoom constante e dificultam a leitura em telas compactas ou para quem tem baixa visão.',
  ),
  'usability-long-all-caps-text': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['blind-screen-reader', 'inconveniences'],
    ],
    ['reading-assistant', 'screen-reader'],
    'Blocos extensos em caixa alta reduzem a velocidade de leitura e podem ser soletrados como siglas por leitores de tela.',
  ),
  'usability-infinite-css-animation': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['photosensitive-vestibular', 'hinders'],
    ],
    ['reduced-motion-os', 'reading-assistant'],
    'Animações infinitas sem botão de pausa desviam continuamente o foco visual e causam desconforto cognitivo ou vestibular.',
  ),
  'usability-modal-missing-background-inert': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['keyboard-motor', 'blocks'],
    ],
    ['screen-reader', 'keyboard-only'],
    'Sem inert ou aria-hidden no fundo, foco de teclado e leitores de tela vazam para trás do modal aberto.',
  ),
  'usability-dead-button-no-listener': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['keyboard-motor', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-reader', 'keyboard-only'],
    'Um botão clicável sem nenhum handler ativo frustra a interação e passa a falsa impressão de que o sistema travou.',
  ),
  'usability-unrendered-template-or-i18n-key': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['blind-screen-reader', 'hinders'],
    ],
    ['screen-reader', 'reading-assistant'],
    'Chaves técnicas ou variáveis não renderizadas tornam instruções incompreensíveis para pessoas usuárias e leitores de tela.',
  ),
  'usability-hidden-required-blocks-submit': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['keyboard-motor', 'blocks'],
      ['cognitive-dyslexia', 'blocks'],
    ],
    ['screen-reader', 'keyboard-only'],
    'Um campo obrigatório oculto trava silenciosamente o envio do formulário sem permitir focar ou corrigir o erro.',
  ),
  'usability-orphan-submit-or-broken-form-attr': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['keyboard-motor', 'blocks'],
    ],
    ['screen-reader', 'keyboard-only'],
    'O botão de envio fora de um formulário válido não executa a ação esperada, impedindo concluir a tarefa.',
  ),
  'usability-body-scroll-locked-no-modal': makeImpact(
    [
      ['low-vision', 'blocks'],
      ['keyboard-motor', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-magnifier', 'keyboard-only'],
    'A rolagem travada impede alcançar o restante do conteúdo, formulários e botões abaixo da dobra.',
  ),
  'usability-number-input-for-identifier': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['keyboard-motor', 'hinders'],
    ],
    ['keyboard-only', 'reading-assistant'],
    'Campos de documentos em type="number" apagam zeros à esquerda e alteram dígitos acidentalmente com o scroll.',
  ),
  'usability-malformed-link-href': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-reader', 'keyboard-only'],
    'Links com URLs quebradas levam a páginas de erro ou falham ao abrir clientes de e-mail e discador.',
  ),
  'usability-placeholder-as-only-label': makeImpact(
    [
      ['cognitive-dyslexia', 'blocks'],
      ['low-vision', 'hinders'],
      ['blind-screen-reader', 'hinders'],
    ],
    ['reading-assistant', 'screen-magnifier', 'screen-reader'],
    'Sem rótulo visível, a identificação do campo some ao digitar ou usar autopreenchimento, aumentando erros.',
  ),
  'usability-unbreakable-text-overflow': makeImpact(
    [
      ['low-vision', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-magnifier'],
    'Tokens longos sem quebra ultrapassam a borda do card ou tabela, ocultando parte da informação ou sobrepondo colunas.',
  ),
  'usability-clipped-scrollable-container': makeImpact(
    [
      ['low-vision', 'blocks'],
      ['keyboard-motor', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-magnifier', 'keyboard-only'],
    'Containers com overflow: hidden recortam textos ou botões internos sem forma de rolar ou expandir.',
  ),
  'usability-broken-css-or-font-asset': makeImpact(
    [
      ['low-vision', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-magnifier', 'high-contrast-mode'],
    'Estilos, imagens CSS ou fontes com erro 404 degradam contraste, foco visível e reconhecimento de ícones.',
  ),
  'usability-serialization-glitch-value': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['blind-screen-reader', 'hinders'],
    ],
    ['screen-reader', 'reading-assistant'],
    'Datas ou valores exibidos como Invalid Date ou R$ NaN confundem a leitura e passam falta de confiabilidade na informação.',
  ),
  'usability-invalid-input-constraints': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['keyboard-motor', 'blocks'],
      ['cognitive-dyslexia', 'blocks'],
    ],
    ['screen-reader', 'keyboard-only'],
    'Regras de validação impossíveis ou corrompidas impedem concluir o envio mesmo quando os dados estão corretos.',
  ),
  'usability-invisible-click-blocker-overlay': makeImpact(
    [
      ['keyboard-motor', 'blocks'],
      ['low-vision', 'blocks'],
      ['cognitive-dyslexia', 'blocks'],
    ],
    ['screen-magnifier', 'switch-control'],
    'Um overlay invisível com pointer-events ativo intercepta cliques e toques, fazendo a página parecer travada.',
  ),
  'usability-hidden-internal-anchor-target': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['keyboard-motor', 'hinders'],
    ],
    ['screen-reader', 'keyboard-only'],
    'Links internos para seções ocultas não movem o foco nem exibem o conteúdo esperado após o acionamento.',
  ),
  'usability-crowded-interactive-targets': makeImpact(
    [
      ['keyboard-motor', 'hinders'],
      ['low-vision', 'hinders'],
    ],
    ['switch-control', 'screen-magnifier'],
    'Botões pequenos colados uns nos outros aumentam acionamentos acidentais para quem tem tremor motor ou usa toque.',
  ),
  'usability-autocomplete-off-blocks-autofill': makeImpact(
    [
      ['keyboard-motor', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['keyboard-only', 'reading-assistant'],
    'Desabilitar autocomplete impede o uso de gerenciadores de senha e obriga digitar dados extensos repetidamente.',
  ),
  'usability-fixed-width-unresponsive-embed': makeImpact(
    [
      ['low-vision', 'blocks'],
      ['keyboard-motor', 'hinders'],
    ],
    ['screen-magnifier', 'keyboard-only'],
    'Vídeos, iframes ou tabelas com largura fixa exigem rolagem bidimensional em telas compactas e zoom 400%.',
  ),
  'usability-download-link-missing-hint': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'reading-assistant'],
    'Sem aviso de download ou quando cross-origin ignora o atributo, o usuário não sabe se vai abrir uma página ou baixar um arquivo.',
  ),
  'usability-duplicate-interactive-id': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['keyboard-motor', 'hinders'],
    ],
    ['screen-reader', 'keyboard-only'],
    'IDs duplicados quebram vínculos de rótulos, scripts de acessibilidade e foco de âncoras na página.',
  ),
  'usability-clickable-table-row-no-keyboard': makeImpact(
    [
      ['keyboard-motor', 'blocks'],
      ['blind-screen-reader', 'blocks'],
    ],
    ['keyboard-only', 'screen-reader'],
    'Linhas de tabela clicáveis sem suporte de teclado impedem acessar detalhes de registros sem usar o mouse.',
  ),
  'usability-reset-button-near-submit': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['keyboard-motor', 'hinders'],
      ['low-vision', 'hinders'],
    ],
    ['keyboard-only', 'switch-control'],
    'Acionar reset por engano próximo ao Enviar apaga todo o progresso digitado sem chance de recuperação.',
  ),
  'usability-negative-tabindex-on-visible-cta': makeImpact(
    [
      ['keyboard-motor', 'blocks'],
      ['blind-screen-reader', 'blocks'],
    ],
    ['keyboard-only', 'screen-reader'],
    'Um botão ou link visível com tabindex="-1" fica invisível para navegação por Tab e inacessível sem mouse.',
  ),
  'usability-empty-or-self-reload-link': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'keyboard-only'],
    'Links que recarregam a própria página sem indicar aria-current="page" fazem perder foco e confundem a navegação.',
  ),
  'usability-readonly-styled-as-editable': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['blind-screen-reader', 'inconveniences'],
    ],
    ['reading-assistant', 'screen-reader'],
    'Campos readonly idênticos a campos editáveis levam o usuário a tentar digitar sem entender por que nada acontece.',
  ),
  'usability-select-single-or-huge-unsearchable': makeImpact(
    [
      ['keyboard-motor', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['keyboard-only', 'switch-control'],
    'Listas suspensas com opção única desperdiçam interação, e listas enormes sem busca cansam a navegação por teclado.',
  ),
  'usability-form-missing-submit-control': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['cognitive-dyslexia', 'blocks'],
      ['keyboard-motor', 'hinders'],
    ],
    ['screen-reader', 'keyboard-only'],
    'Sem botão de envio visível, o usuário não sabe como concluir nem enviar os dados preenchidos no formulário.',
  ),
  'usability-modal-behind-fixed-header': makeImpact(
    [
      ['low-vision', 'blocks'],
      ['keyboard-motor', 'blocks'],
      ['cognitive-dyslexia', 'blocks'],
    ],
    ['screen-magnifier', 'keyboard-only'],
    'Um diálogo atrás do cabeçalho fixo esconde o título e o botão Fechar, impedindo concluir ou sair da tarefa.',
  ),
  'usability-sticky-footer-obscures-controls': makeImpact(
    [
      ['keyboard-motor', 'blocks'],
      ['low-vision', 'hinders'],
    ],
    ['keyboard-only', 'screen-magnifier'],
    'Barras fixas inferiores cobrem controles focados ou reduzem demais a área útil de leitura da página.',
  ),
  'ui-state-color-only-distinction': makeImpact(
    [
      ['color-blind', 'blocks'],
      ['low-vision', 'hinders'],
    ],
    ['screen-magnifier', 'reading-assistant'],
    'Estados de aba, erro ou status diferenciados apenas por cor ficam invisíveis para daltônicos e usuários em alto contraste.',
  ),
  'src-autocomplete-off': makeImpact(
    [
      ['keyboard-motor', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['keyboard-only', 'reading-assistant'],
    'Desabilitar autocomplete no código-fonte bloqueia gerenciadores de senha e obriga redigitar dados pessoais.',
  ),
  'src-number-input-identifier': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['keyboard-motor', 'hinders'],
    ],
    ['keyboard-only', 'screen-reader'],
    'Campos type="number" para CPF/CEP/telefone removem zeros à esquerda e alteram o valor ao rolar a página.',
  ),
  'src-malformed-href': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['keyboard-motor', 'blocks'],
    ],
    ['screen-reader', 'keyboard-only'],
    'Links com URLs malformadas no código-fonte levam a páginas de erro ou falham ao abrir e-mail/telefone.',
  ),
  'src-invalid-input-constraints': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['keyboard-motor', 'blocks'],
    ],
    ['screen-reader', 'keyboard-only'],
    'Restrições impossíveis ou regex inválida no código-fonte bloqueiam o envio válido do formulário em produção.',
  ),
  'src-unsafe-target-blank': makeImpact(
    [
      ['cognitive-dyslexia', 'inconveniences'],
      ['blind-screen-reader', 'inconveniences'],
    ],
    ['screen-reader', 'keyboard-only'],
    'Links externos em nova aba sem noopener expõem a sessão anterior a manipulação maliciosa de contexto.',
  ),
  'src-fixed-width-embed': makeImpact(
    [
      ['low-vision', 'blocks'],
      ['keyboard-motor', 'hinders'],
    ],
    ['screen-magnifier', 'keyboard-only'],
    'Conteúdos incorporados com largura fixa forçam rolagem horizontal em telas menores e zoom de ampliação.',
  ),
  'usability-ambiguous-repeated-button-names': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-reader', 'voice-control'],
    'Vários botões anunciados só como "Editar" ou "Excluir" impedem diferenciar qual item será alterado ou apagado.',
  ),
  'css-hover-only-reveal-no-focus': makeImpact(
    [
      ['keyboard-motor', 'blocks'],
      ['blind-screen-reader', 'blocks'],
    ],
    ['keyboard-only', 'switch-control'],
    'Menus e detalhes que abrem apenas com :hover ficam totalmente inacessíveis para quem navega sem mouse.',
  ),
  'usability-placeholder-lorem-ipsum-content': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['blind-screen-reader', 'hinders'],
    ],
    ['screen-reader', 'reading-assistant'],
    'Textos provisórios ou links para example.com em produção confundem o usuário e comprometem a compreensão da tarefa.',
  ),
  'usability-generic-document-title': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'reading-assistant'],
    'Títulos genéricos como "React App" ou "Home" dificultam identificar abas abertas e saber se a rota mudou.',
  ),
  'usability-restrictive-maxlength': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['keyboard-motor', 'hinders'],
    ],
    ['keyboard-only', 'reading-assistant'],
    'Limites curtos de maxlength cortam nomes, endereços ou senhas longas de gerenciadores, bloqueando o cadastro.',
  ),
  'usability-text-selection-or-copy-blocked': makeImpact(
    [
      ['low-vision', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
      ['keyboard-motor', 'hinders'],
    ],
    ['reading-assistant', 'screen-magnifier'],
    'Impedir seleção e cópia bloqueia ferramentas de leitura em voz alta, tradutores e preenchimento assistido.',
  ),
  'usability-scroll-jacking': makeImpact(
    [
      ['low-vision', 'blocks'],
      ['keyboard-motor', 'hinders'],
    ],
    ['screen-magnifier', 'switch-control'],
    'Alterar a rolagem nativa impede ler parágrafos longos com zoom e desorienta a navegação assistiva.',
  ),
  'usability-oversized-image-asset': makeImpact(
    [
      ['low-vision', 'inconveniences'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-magnifier', 'reading-assistant'],
    'Imagens muito maiores que o necessário tornam o carregamento lento em conexões móveis e atrasam a interação.',
  ),
  'usability-empty-table-without-message': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-reader', 'reading-assistant'],
    'Tabelas vazias sem aviso deixam o usuário sem saber se os dados ainda estão carregando ou se não há registros.',
  ),
  'html-lang-content-mismatch': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-reader', 'reading-assistant'],
    'Quando o atributo lang diverge do texto real, leitores de tela usam o sintetizador de outro idioma e tornam a fala incompreensível.',
  ),
};
