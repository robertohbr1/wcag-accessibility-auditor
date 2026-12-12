import { RuleUserImpactProfile } from '../types/audit';
import { makeImpact } from './disability-impact-metadata';

/**
 * Mapeamento explícito de impacto por deficiência (EN 301 549 Cláusula 4.2) para todas as regras Web,
 * Contraste, Teclado, Leitor de Tela, Linguagem Simples, AAA, Estados Dinâmicos, Sessão e Consistência.
 */
export const WEB_RULE_DISABILITY_IMPACT_MAP: Readonly<Record<string, RuleUserImpactProfile>> = {
  // --- Teclado, Foco e Interação ---
  'focus-order-visual-jump': makeImpact(
    [
      ['keyboard-motor', 'blocks'],
      ['low-vision', 'hinders'],
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['keyboard-only', 'screen-magnifier', 'screen-reader', 'switch-control'],
    'Ao pressionar Tab, o cursor salta para partes inesperadas da tela, desorientando quem navega por teclado, lupa ou leitor de tela.',
  ),
  'positive-tabindex': makeImpact(
    [
      ['keyboard-motor', 'hinders'],
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['keyboard-only', 'screen-reader', 'switch-control'],
    'A ordem de Tab deixa de seguir o layout natural, obrigando o usuário de teclado a percorrer a página em sequência confusa.',
  ),
  'anchor-without-href': makeImpact(
    [
      ['keyboard-motor', 'blocks'],
      ['blind-screen-reader', 'blocks'],
      ['speech-voice-control', 'hinders'],
    ],
    ['keyboard-only', 'screen-reader', 'switch-control', 'voice-control'],
    'Links sem href não recebem foco via Tab e não são reconhecidos como links por leitores de tela nem acionadores.',
  ),
  'interactive-role-not-focusable': makeImpact(
    [
      ['keyboard-motor', 'blocks'],
      ['blind-screen-reader', 'blocks'],
      ['speech-voice-control', 'hinders'],
    ],
    ['keyboard-only', 'screen-reader', 'switch-control', 'voice-control'],
    'O controle parece clicável na tela, mas não recebe foco do teclado e impede que pessoas sem mouse o ativem.',
  ),
  'clickable-element-not-focusable': makeImpact(
    [
      ['keyboard-motor', 'blocks'],
      ['blind-screen-reader', 'blocks'],
      ['speech-voice-control', 'hinders'],
    ],
    ['keyboard-only', 'screen-reader', 'switch-control', 'voice-control'],
    'Um elemento genérico clicável ignora Tab, Enter e Espaço, bloqueando usuários de teclado, acionadores e leitores de tela.',
  ),
  'bypass-blocks-missing': makeImpact(
    [
      ['keyboard-motor', 'hinders'],
      ['blind-screen-reader', 'hinders'],
      ['limited-reach', 'hinders'],
    ],
    ['keyboard-only', 'screen-reader', 'switch-control'],
    'Sem link de salto ou <main>, quem navega por teclado ou acionador precisa tabular por dezenas de itens de menu em cada página.',
  ),
  'skip-link-broken-target': makeImpact(
    [
      ['keyboard-motor', 'blocks'],
      ['blind-screen-reader', 'blocks'],
    ],
    ['keyboard-only', 'screen-reader'],
    'Ao ativar "Pular para o conteúdo", o foco não se move para o conteúdo principal, deixando o usuário preso no topo.',
  ),
  'duplicate-accesskey': makeImpact(
    [
      ['keyboard-motor', 'hinders'],
      ['blind-screen-reader', 'hinders'],
    ],
    ['keyboard-only', 'screen-reader'],
    'Atalhos repetidos disparam ações ambíguas ou conflitam com atalhos do navegador e do leitor de tela.',
  ),
  'dialog-missing-label': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-reader', 'braille-display'],
    'Ao abrir o modal, o leitor de tela anuncia apenas "diálogo" sem informar título ou finalidade da janela.',
  ),
  'dialog-missing-modal-trap': makeImpact(
    [
      ['keyboard-motor', 'hinders'],
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['keyboard-only', 'screen-reader'],
    'O foco do Tab escapa para elementos atrás do modal aberto, confundindo quem usa teclado ou leitor de tela.',
  ),
  'focus-outline-suppressed': makeImpact(
    [
      ['keyboard-motor', 'blocks'],
      ['low-vision', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['keyboard-only', 'screen-magnifier', 'switch-control'],
    'Sem indicador visual de foco, quem usa apenas teclado ou lupa não consegue enxergar qual botão ou link está selecionado.',
  ),
  'focus-indicator-low-contrast': makeImpact(
    [
      ['low-vision', 'hinders'],
      ['keyboard-motor', 'hinders'],
      ['color-blind', 'inconveniences'],
    ],
    ['keyboard-only', 'screen-magnifier', 'high-contrast-mode'],
    'O contorno de foco tem contraste fraco frente ao fundo e desaparece para pessoas com baixa visão ou em telas com brilho alto.',
  ),
  'focus-obscured-by-fixed': makeImpact(
    [
      ['keyboard-motor', 'blocks'],
      ['low-vision', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['keyboard-only', 'screen-magnifier'],
    'Barras fixas cobrem o elemento focado, impedindo que usuários de teclado e lupa vejam o botão ou campo que vão acionar.',
  ),
  'target-size-minimum': makeImpact(
    [
      ['limited-reach', 'blocks'],
      ['keyboard-motor', 'hinders'],
      ['low-vision', 'hinders'],
    ],
    ['switch-control', 'screen-magnifier'],
    'Botões menores que 24×24px causam cliques acidentais em pessoas com tremor motor, destreza reduzida ou em telas sensíveis ao toque.',
  ),
  'animation-ignores-reduced-motion': makeImpact(
    [
      ['photosensitive-vestibular', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['reduced-motion-os', 'reading-assistant'],
    'Animações contínuas ignoram a preferência do sistema por movimento reduzido, podendo causar tontura, enjoo e distração severa.',
  ),
  'dragging-without-alternative': makeImpact(
    [
      ['keyboard-motor', 'blocks'],
      ['limited-reach', 'blocks'],
      ['speech-voice-control', 'blocks'],
      ['blind-screen-reader', 'blocks'],
    ],
    ['keyboard-only', 'switch-control', 'voice-control', 'screen-reader'],
    'Ações que exigem arrastar e soltar bloqueiam quem usa teclado, controle por voz, acionador ou tem dificuldade em manter pressão contínua.',
  ),
  'hover-focus-content-not-dismissible': makeImpact(
    [
      ['keyboard-motor', 'blocks'],
      ['low-vision', 'hinders'],
      ['blind-screen-reader', 'hinders'],
    ],
    ['keyboard-only', 'screen-magnifier', 'screen-reader'],
    'Tooltips ou menus que só abrem com mouse (:hover) ficam inacessíveis via teclado e podem tampar conteúdo sob a lupa.',
  ),
  'pointer-gesture-without-alternative': makeImpact(
    [
      ['limited-reach', 'blocks'],
      ['keyboard-motor', 'blocks'],
      ['speech-voice-control', 'hinders'],
    ],
    ['switch-control', 'keyboard-only', 'voice-control'],
    'Gestos de deslize ou pinça sem botões simples impedem o uso por pessoas com tremor, próteses ou ponteiros adaptados.',
  ),
  'pointer-down-event-cancellation': makeImpact(
    [
      ['limited-reach', 'hinders'],
      ['keyboard-motor', 'hinders'],
      ['low-vision', 'inconveniences'],
    ],
    ['switch-control', 'screen-magnifier'],
    'Ações disparadas ao tocar (mousedown/touchstart) impedem cancelar um toque acidental antes de soltar o dedo ou botão.',
  ),
  'unexpected-context-change-on-focus-or-input': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['keyboard-motor', 'blocks'],
      ['cognitive-dyslexia', 'blocks'],
    ],
    ['screen-reader', 'keyboard-only'],
    'Redirecionar ou enviar o formulário ao mover as setas ou focar um campo pega o usuário de surpresa antes de concluir sua escolha.',
  ),
  'flashing-animation-seizure-risk': makeImpact(
    [
      ['photosensitive-vestibular', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['reduced-motion-os'],
    'Piscadas rápidas acima de 3 Hz oferecem risco direto de crise convulsiva em pessoas com epilepsia fotossensível.',
  ),
  'single-char-shortcut-risk': makeImpact(
    [
      ['speech-voice-control', 'blocks'],
      ['keyboard-motor', 'hinders'],
    ],
    ['voice-control', 'keyboard-only'],
    'Atalhos de uma única letra disparam comandos indesejados quando o usuário dita texto pelo controle por voz.',
  ),
  'motion-actuation-no-ui-fallback': makeImpact(
    [
      ['keyboard-motor', 'blocks'],
      ['limited-reach', 'blocks'],
      ['speech-voice-control', 'blocks'],
    ],
    ['switch-control', 'keyboard-only', 'voice-control'],
    'Funções acionadas apenas ao agitar ou inclinar o aparelho bloqueiam quem usa dispositivo fixado em cadeira de rodas ou suporte.',
  ),
  'forced-colors-outline-none': makeImpact(
    [
      ['low-vision', 'blocks'],
      ['keyboard-motor', 'hinders'],
    ],
    ['high-contrast-mode', 'keyboard-only'],
    'O modo Alto Contraste do Windows descarta box-shadow; com outline: none, o indicador de foco desaparece totalmente.',
  ),
  'focus-appearance-aaa': makeImpact(
    [
      ['low-vision', 'hinders'],
      ['keyboard-motor', 'inconveniences'],
    ],
    ['screen-magnifier', 'keyboard-only'],
    'Contornos de foco muito finos (< 2px) são difíceis de localizar rapidamente por pessoas com visão subnormal.',
  ),
  'disclosure-aria-expanded-not-toggled': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display'],
    'O leitor de tela continua anunciando "recolhido" mesmo após o painel abrir, fazendo a pessoa achar que o botão não funcionou.',
  ),
  'tab-selection-not-updated': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['keyboard-motor', 'hinders'],
    ],
    ['screen-reader', 'keyboard-only'],
    'Ao trocar de aba, aria-selected não atualiza e o leitor de tela não informa qual aba está ativa no momento.',
  ),
  'modal-focus-not-moved-on-open': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['keyboard-motor', 'blocks'],
      ['low-vision', 'hinders'],
    ],
    ['screen-reader', 'keyboard-only', 'screen-magnifier'],
    'O foco permanece fora do modal aberto, obrigando o usuário a tabular pela página inteira até encontrar a janela.',
  ),
  'modal-escape-not-closing': makeImpact(
    [
      ['keyboard-motor', 'hinders'],
      ['blind-screen-reader', 'hinders'],
    ],
    ['keyboard-only', 'screen-reader'],
    'Pressionar Escape não fecha o modal, dificultando a saída rápida para quem depende exclusivamente do teclado.',
  ),
  'modal-focus-not-restored-on-close': makeImpact(
    [
      ['keyboard-motor', 'hinders'],
      ['blind-screen-reader', 'hinders'],
      ['low-vision', 'inconveniences'],
    ],
    ['keyboard-only', 'screen-reader', 'screen-magnifier'],
    'Ao fechar o modal, o foco volta ao topo da página em vez do botão de origem, obrigando o usuário a refazer toda a navegação.',
  ),
  'form-submit-error-not-announced': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
      ['low-vision', 'hinders'],
    ],
    ['screen-reader', 'screen-magnifier'],
    'Erros após enviar o formulário não são anunciados em região viva nem recebem foco, deixando a pessoa sem saber por que não avançou.',
  ),

  // --- Contraste, Refluxo e Mídia Visual ---
  'color-contrast-minimum': makeImpact(
    [
      ['low-vision', 'blocks'],
      ['color-blind', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-magnifier', 'high-contrast-mode'],
    'Texto com pouco contraste fica ilegível para pessoas com baixa visão, daltonismo, presbiopia ou em ambientes muito iluminados.',
  ),
  'color-contrast-placeholder': makeImpact(
    [
      ['low-vision', 'hinders'],
      ['color-blind', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-magnifier', 'high-contrast-mode'],
    'Placeholders claros demais somem para quem tem baixa visão, escondendo dicas de preenchimento do campo.',
  ),
  'color-contrast-image-manual': makeImpact(
    [
      ['low-vision', 'hinders'],
      ['color-blind', 'inconveniences'],
    ],
    ['screen-magnifier', 'high-contrast-mode'],
    'Texto sobre fotografia ou imagem externa pode se misturar ao fundo e ficar ilegível sem camada de contraste.',
  ),
  'link-color-distinction': makeImpact(
    [
      ['color-blind', 'blocks'],
      ['low-vision', 'hinders'],
    ],
    ['high-contrast-mode', 'screen-magnifier'],
    'Links diferenciados só pela cor sem sublinhado ficam invisíveis no meio do parágrafo para pessoas com daltonismo ou acromatopsia.',
  ),
  'non-text-contrast-border': makeImpact(
    [
      ['low-vision', 'hinders'],
      ['color-blind', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-magnifier', 'high-contrast-mode'],
    'Bordas de campos muito claras impedem identificar onde clicar ou digitar em formulários para quem tem visão limitada.',
  ),
  'non-text-contrast-icon': makeImpact(
    [
      ['low-vision', 'hinders'],
      ['color-blind', 'hinders'],
    ],
    ['screen-magnifier', 'high-contrast-mode'],
    'Ícones funcionais com contraste abaixo de 3:1 desaparecem para pessoas com baixa visão ou daltonismo.',
  ),
  'reflow-horizontal-overflow': makeImpact(
    [
      ['low-vision', 'blocks'],
      ['limited-reach', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-magnifier', 'keyboard-only'],
    'Com zoom de 400% ou tela de 320px, a página exige rolar horizontalmente a cada linha, tornando a leitura exaustiva.',
  ),
  'text-overflow-clipped': makeImpact(
    [
      ['low-vision', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-magnifier', 'reading-assistant'],
    'Ao aumentar o espaçamento ou tamanho da fonte, palavras são cortadas e desaparecem dentro de caixas com altura fixa.',
  ),
  'orientation-lock-detected': makeImpact(
    [
      ['limited-reach', 'blocks'],
      ['keyboard-motor', 'blocks'],
      ['low-vision', 'hinders'],
    ],
    ['switch-control', 'screen-magnifier'],
    'Travar a tela em retrato ou paisagem impede o uso por pessoas cujo tablet ou celular está fixado em apenas uma posição.',
  ),
  'image-of-text-suspect': makeImpact(
    [
      ['low-vision', 'hinders'],
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-magnifier', 'screen-reader', 'high-contrast-mode'],
    'Texto dentro de imagem pixeliza ao ampliar na lupa e não se adapta a fontes de dislexia nem ao modo Alto Contraste.',
  ),

  // --- Leitores de Tela, WAI-ARIA, Semântica e Formulários ---
  'document-title-missing': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-reader', 'braille-display'],
    'Ao abrir ou alternar abas do navegador, o leitor de tela anuncia apenas a URL em vez de identificar a página.',
  ),
  'html-lang-missing': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-reader', 'braille-display', 'reading-assistant'],
    'Sem <html lang>, o sintetizador de voz lê português com sotaque em inglês ou outro idioma, tornando a fala incompreensível.',
  ),
  'duplicate-accessibility-id': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['speech-voice-control', 'hinders'],
    ],
    ['screen-reader', 'voice-control'],
    'IDs repetidos quebram vínculos de <label> e aria-labelledby, fazendo o leitor de tela anunciar o rótulo errado.',
  ),
  'focusable-aria-hidden': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['keyboard-motor', 'hinders'],
    ],
    ['screen-reader', 'braille-display', 'keyboard-only'],
    'O Tab para em um botão invisível para o leitor de tela, criando um "elemento fantasma" silencioso na navegação.',
  ),
  'img-alt-missing': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['low-vision', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display'],
    'Quem usa NVDA, JAWS ou VoiceOver ouve o nome do arquivo ou nada, perdendo totalmente o conteúdo da imagem.',
  ),
  'img-alt-quality-suspect': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display'],
    'Textos alternativos como "IMG_001.jpg" ou "imagem" não comunicam a informação visual ao usuário de leitor de tela.',
  ),
  'role-img-name-missing': makeImpact(
    [['blind-screen-reader', 'blocks']],
    ['screen-reader', 'braille-display'],
    'Gráficos ou SVGs marcados como imagem sem aria-label são anunciados como "gráfico" vazio sem descrição.',
  ),
  'link-name-missing': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['speech-voice-control', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-reader', 'braille-display', 'voice-control'],
    'Links só com ícone sem texto acessível são lidos apenas como "link", sem indicar para onde levam nem permitir comando de voz.',
  ),
  'link-generic-text': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
      ['speech-voice-control', 'hinders'],
    ],
    ['screen-reader', 'voice-control'],
    'Ao listar os links da página no leitor de tela ou ditar um link por voz, vários "Clique aqui" não distinguem os destinos.',
  ),
  'link-same-text-different-href': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
      ['speech-voice-control', 'hinders'],
    ],
    ['screen-reader', 'voice-control'],
    'Links com texto idêntico para destinos diferentes confundem quem navega pela lista de links ou escolhe comandos de voz.',
  ),
  'link-new-window-without-warning': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
      ['low-vision', 'inconveniences'],
    ],
    ['screen-reader', 'screen-magnifier'],
    'Abrir nova aba sem aviso quebra o botão Voltar do navegador e desorienta usuários de leitor de tela, lupa e cognitivo.',
  ),
  'heading-empty': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display'],
    'Cabeçalhos vazios poluem a lista de títulos no leitor de tela com paradas mudas que não levam a nenhuma seção.',
  ),
  'heading-order-skip': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display'],
    'Pular de h1 para h3 quebra a árvore hierárquica usada por leitores de tela para entender a estrutura e navegar por seções.',
  ),
  'heading-or-label-not-descriptive': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['blind-screen-reader', 'hinders'],
      ['speech-voice-control', 'inconveniences'],
    ],
    ['screen-reader', 'reading-assistant', 'voice-control'],
    'Títulos ou rótulos genéricos/repetidos dificultam entender qual seção ou campo deve ser preenchido.',
  ),
  'form-control-label-missing': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['speech-voice-control', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-reader', 'braille-display', 'voice-control'],
    'Quem usa leitor de tela ouve apenas "caixa de edição" sem saber que dado digitar, e quem usa voz não consegue focar o campo pelo nome.',
  ),
  'button-name-missing': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['speech-voice-control', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-reader', 'braille-display', 'voice-control'],
    'Quem usa leitor de tela ouve apenas "botão" sem saber o que ele faz, e quem usa controle por voz não consegue acioná-lo pelo nome.',
  ),
  'table-missing-headers': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-reader', 'braille-display'],
    'Sem células <th>, o leitor de tela lê valores soltos na tabela sem anunciar a qual coluna ou linha cada dado pertence.',
  ),
  'table-complex-missing-scope': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display'],
    'Em tabelas com múltiplos cabeçalhos, a falta de scope/headers impede associar corretamente cada célula ao seu cabeçalho.',
  ),
  'layout-table-semantic-conflict': makeImpact(
    [['blind-screen-reader', 'hinders']],
    ['screen-reader', 'braille-display'],
    'Tabelas usadas só para layout são anunciadas com contagem de linhas e colunas, poluindo a leitura linear.',
  ),
  'list-invalid-children': makeImpact(
    [['blind-screen-reader', 'hinders']],
    ['screen-reader', 'braille-display'],
    'Elementos fora de <li> quebram a contagem de itens anunciada por leitores de tela em listas.',
  ),
  'fake-list-detected': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display'],
    'Listas feitas com traços ou bolinhas em parágrafos não permitem atalhos de navegação por lista nem anunciam quantos itens existem.',
  ),
  'fake-heading-detected': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display'],
    'Textos grandes e em negrito sem <h2>–<h6> impedem que usuários de leitor de tela saltem rapidamente entre seções pela tecla H.',
  ),
  'broken-aria-reference': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-reader', 'braille-display'],
    'Atributos aria-labelledby/aria-describedby apontam para um ID inexistente, deixando o controle ou erro sem descrição.',
  ),
  'invalid-aria-role': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['speech-voice-control', 'hinders'],
    ],
    ['screen-reader', 'voice-control'],
    'Papel ARIA inválido impede o leitor de tela e ferramentas de comando de voz de reconhecerem o tipo do componente.',
  ),
  'invalid-aria-attribute': makeImpact(
    [['blind-screen-reader', 'hinders']],
    ['screen-reader', 'braille-display'],
    'Atributos aria-* desconhecidos são ignorados pelos leitores de tela, omitindo estados importantes.',
  ),
  'invalid-aria-attribute-value': makeImpact(
    [['blind-screen-reader', 'hinders']],
    ['screen-reader', 'braille-display'],
    'Valores inválidos (como "sim" em vez de "true") fazem tecnologias assistivas descartarem o estado do controle.',
  ),
  'aria-required-attr-missing': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['keyboard-motor', 'hinders'],
    ],
    ['screen-reader', 'braille-display'],
    'Sem atributos obrigatórios como aria-checked ou aria-valuenow, o leitor não anuncia se o componente está marcado ou seu valor.',
  ),
  'aria-required-parent-missing': makeImpact(
    [['blind-screen-reader', 'hinders']],
    ['screen-reader', 'braille-display'],
    'Papéis filhos soltos fora do container pai (ex.: tab fora de tablist) quebram a navegação estruturada do leitor de tela.',
  ),
  'nested-interactive-control': makeImpact(
    [
      ['keyboard-motor', 'blocks'],
      ['blind-screen-reader', 'blocks'],
      ['speech-voice-control', 'hinders'],
    ],
    ['keyboard-only', 'screen-reader', 'voice-control'],
    'Colocar um botão dentro de outro ou dentro de um link causa duplo disparo de ações e confusão no anúncio do leitor de tela.',
  ),
  'label-in-name-mismatch': makeImpact(
    [
      ['speech-voice-control', 'blocks'],
      ['blind-screen-reader', 'hinders'],
    ],
    ['voice-control', 'screen-reader'],
    'Quem usa controle por voz diz o texto visível na tela (ex.: "Salvar"), mas o comando falha porque o aria-label diz outra palavra.',
  ),
  'decorative-svg-missing-aria-hidden': makeImpact(
    [['blind-screen-reader', 'inconveniences']],
    ['screen-reader'],
    'Leitores de tela param em SVGs decorativos ou leem códigos internos sem significado útil.',
  ),
  'icon-font-missing-aria-hidden': makeImpact(
    [['blind-screen-reader', 'inconveniences']],
    ['screen-reader'],
    'Ícones de fonte decorativos podem ser lidos como caracteres privados estranhos ou glifos sem sentido.',
  ),
  'decorative-separator-missing-aria-hidden': makeImpact(
    [['blind-screen-reader', 'inconveniences']],
    ['screen-reader'],
    'Separadores visuais como "/", "|" ou "•" interrompem a leitura contínua de breadcrumbs e menus com pausas repetitivas.',
  ),
  'redundant-title-attribute': makeImpact(
    [
      ['blind-screen-reader', 'inconveniences'],
      ['low-vision', 'inconveniences'],
    ],
    ['screen-reader', 'screen-magnifier'],
    'O leitor de tela lê o mesmo rótulo duas vezes seguidas e tooltips nativos podem obstruir texto ampliado na lupa.',
  ),
  'viewport-zoom-disabled': makeImpact(
    [
      ['low-vision', 'blocks'],
      ['limited-reach', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-magnifier'],
    'Bloquear o gesto de pinça no celular impede que pessoas com baixa visão ampliem o texto para conseguir ler.',
  ),
  'iframe-title-missing': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display'],
    'Ao navegar por quadros/frames, o leitor de tela anuncia apenas "frame" ou a URL técnica sem explicar o conteúdo embutido.',
  ),
  'media-captions-missing': makeImpact(
    [
      ['deaf-hard-of-hearing', 'blocks'],
      ['limited-hearing', 'blocks'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['captions-transcript'],
    'Pessoas surdas ou com deficiência auditiva ficam totalmente impedidas de compreender falas e sons importantes do vídeo ou áudio.',
  ),
  'media-autoplay-without-control': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
      ['limited-hearing', 'hinders'],
      ['privacy-assistive', 'inconveniences'],
    ],
    ['screen-reader', 'captions-transcript'],
    'Áudio que toca sozinho fala por cima do leitor de tela (impedindo ouvir a navegação), distrai o foco cognitivo e expõe som em público.',
  ),
  'meta-refresh-or-obsolete-motion': makeImpact(
    [
      ['cognitive-dyslexia', 'blocks'],
      ['blind-screen-reader', 'blocks'],
      ['photosensitive-vestibular', 'hinders'],
      ['low-vision', 'hinders'],
    ],
    ['screen-reader', 'screen-magnifier', 'reduced-motion-os'],
    'Recarregar a página sozinha ou usar texto piscante tira o usuário do ponto de leitura sem aviso.',
  ),
  'radio-checkbox-group-missing-fieldset': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-reader', 'braille-display'],
    'Ao navegar entre opções de rádio ou checkbox, o leitor de tela lê "Sim" ou "Não" sem repetir a pergunta principal do grupo.',
  ),
  'aria-invalid-missing-error-message': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-reader', 'braille-display'],
    'O leitor anuncia que o campo está inválido, mas não lê o motivo do erro nem como corrigi-lo.',
  ),
  'form-error-suggestion-missing': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['blind-screen-reader', 'hinders'],
    ],
    ['reading-assistant', 'screen-reader'],
    'Mensagens vagas como "Campo inválido" não explicam o formato aceito, aumentando erros repetidos e frustração.',
  ),
  'destructive-action-missing-confirmation': makeImpact(
    [
      ['cognitive-dyslexia', 'blocks'],
      ['limited-reach', 'blocks'],
      ['keyboard-motor', 'hinders'],
      ['blind-screen-reader', 'hinders'],
    ],
    ['keyboard-only', 'switch-control', 'screen-reader'],
    'Um clique ou Enter acidental por tremor motor ou leitura apressada pode excluir dados ou finalizar pagamentos irreversivelmente.',
  ),
  'input-autocomplete-missing': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['keyboard-motor', 'hinders'],
      ['low-vision', 'inconveniences'],
    ],
    ['reading-assistant', 'keyboard-only'],
    'Impede preenchimento automático do navegador e ícones cognitivos de propósito, exigindo digitar tudo manualmente.',
  ),
  'auth-paste-blocked-or-no-autocomplete': makeImpact(
    [
      ['cognitive-dyslexia', 'blocks'],
      ['blind-screen-reader', 'hinders'],
      ['keyboard-motor', 'hinders'],
      ['privacy-assistive', 'inconveniences'],
    ],
    ['reading-assistant', 'keyboard-only', 'screen-reader'],
    'Bloquear colagem ou autocomplete impede uso de gerenciadores de senhas e CAPTCHAs visuais bloqueiam quem não enxerga ou tem dislexia.',
  ),
  'redundant-entry-duplicate-field': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['keyboard-motor', 'hinders'],
      ['limited-reach', 'inconveniences'],
    ],
    ['keyboard-only', 'reading-assistant'],
    'Pedir o mesmo dado duas vezes na mesma jornada multiplica a fadiga motora, de memória e o risco de erro.',
  ),
  'consistent-help-missing-contact': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['blind-screen-reader', 'inconveniences'],
    ],
    ['reading-assistant', 'screen-reader'],
    'Sem link consistente de ajuda ou suporte, pessoas com dificuldades cognitivas não sabem onde buscar auxílio quando travam.',
  ),
  'status-message-missing-live-region': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['low-vision', 'hinders'],
    ],
    ['screen-reader', 'braille-display', 'screen-magnifier'],
    'Avisos dinâmicos ("Salvo com sucesso", "Erro") aparecem na tela sem que o leitor de tela os anuncie automaticamente.',
  ),
  'inline-lang-invalid': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display'],
    'Idioma inválido em um trecho impede a troca de pronúncia ou tabela Braille do leitor de tela.',
  ),
  'multiple-main-landmarks': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['keyboard-motor', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display'],
    'Múltiplas regiões <main> confundem o atalho de ir direto ao conteúdo principal em leitores de tela.',
  ),
  'duplicate-landmark-missing-label': makeImpact(
    [['blind-screen-reader', 'hinders']],
    ['screen-reader', 'braille-display'],
    'Menus <nav> ou <aside> repetidos sem aria-label distinto aparecem idênticos na lista de regiões do leitor de tela.',
  ),
  'page-missing-h1': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display'],
    'Sem <h1>, quem navega por cabeçalhos não identifica de imediato o assunto principal ao abrir a página.',
  ),
  'linked-document-missing-format-notice': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
      ['low-vision', 'inconveniences'],
    ],
    ['screen-reader', 'reading-assistant'],
    'O usuário abre um PDF ou documento externo de surpresa sem saber o formato nem ter alternativa acessível avisada.',
  ),
  'media-audio-description-missing': makeImpact(
    [['blind-screen-reader', 'blocks']],
    ['screen-reader', 'braille-display'],
    'Pessoas cegas perdem informações visuais cruciais do vídeo (ações silenciosas, textos na tela, gráficos) sem audiodescrição.',
  ),
  'media-track-invalid-or-empty': makeImpact(
    [
      ['deaf-hard-of-hearing', 'blocks'],
      ['limited-hearing', 'blocks'],
    ],
    ['captions-transcript'],
    'Faixas <track> quebradas impedem o carregamento das legendas, deixando pessoas surdas sem acesso ao áudio.',
  ),
  'media-autoplay-extended-or-embed': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
      ['limited-hearing', 'hinders'],
      ['privacy-assistive', 'inconveniences'],
    ],
    ['screen-reader', 'captions-transcript'],
    'Players incorporados tocando som automaticamente abafam a voz do leitor de tela e quebram a concentração.',
  ),
  'form-required-indicator-missing': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
      ['low-vision', 'inconveniences'],
    ],
    ['screen-reader', 'reading-assistant'],
    'Divergência entre o asterisco visual e o atributo required faz o usuário descobrir só após enviar que o campo era obrigatório.',
  ),
  'form-error-not-announced-live': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['low-vision', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display'],
    'Erros exibidos dinamicamente sem aria-live/role="alert" passam despercebidos por quem não enxerga a mudança visual.',
  ),

  // --- Linguagem Simples, Clareza e Características Sensoriais ---
  'plain-language-complex-text': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['deaf-hard-of-hearing', 'hinders'],
      ['blind-screen-reader', 'inconveniences'],
    ],
    ['reading-assistant', 'screen-reader'],
    'Juridiquês, siglas e frases longas dificultam a compreensão para pessoas com dislexia, deficiência intelectual, TDAH ou surdos sinalizantes de Libras.',
  ),
  'gender-neutral-language': makeImpact(
    [['cognitive-dyslexia', 'inconveniences']],
    ['reading-assistant'],
    'Linguagem mais inclusiva e clara evita ambiguidade e torna a comunicação pública mais acolhedora e compreensível.',
  ),
  'ambiguous-text-clarity': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['blind-screen-reader', 'inconveniences'],
    ],
    ['reading-assistant', 'screen-reader'],
    'Duplas negações e prazos vagos geram dúvidas e erros para pessoas com deficiência cognitiva, TDAH ou ansiedade.',
  ),
  'sensory-characteristics-instruction': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['color-blind', 'blocks'],
      ['low-vision', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'screen-magnifier'],
    'Instruções como "clique no botão verde à direita" não fazem sentido para quem é cego, daltônico ou usa zoom ampliado.',
  ),

  // --- Nível AAA Seletivo (opt-in) ---
  'contrast-enhanced-aaa': makeImpact(
    [
      ['low-vision', 'hinders'],
      ['color-blind', 'inconveniences'],
    ],
    ['screen-magnifier', 'high-contrast-mode'],
    'Contraste entre 4.5:1 e 7.0:1 ainda pode cansar ou dificultar a leitura para pessoas com baixa visão acentuada.',
  ),
  'target-size-enhanced-aaa': makeImpact(
    [
      ['limited-reach', 'hinders'],
      ['keyboard-motor', 'inconveniences'],
      ['low-vision', 'inconveniences'],
    ],
    ['switch-control'],
    'Alvos menores que 44×44px aumentam o esforço motor e erros de toque em pessoas com tremor severo ou baixa destreza.',
  ),
  'section-headings-missing-aaa': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['blind-screen-reader', 'hinders'],
    ],
    ['screen-reader', 'reading-assistant'],
    'Textos extensos sem subtítulos dificultam a leitura escaneada e a navegação rápida por cabeçalhos no leitor de tela.',
  ),
  'abbreviation-expansion-missing-aaa': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['blind-screen-reader', 'hinders'],
      ['deaf-hard-of-hearing', 'inconveniences'],
    ],
    ['screen-reader', 'reading-assistant'],
    'Siglas sem significado por extenso impedem entender termos técnicos e podem ser soletradas de forma confusa pelo leitor de tela.',
  ),
  'reading-level-complex-aaa': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['deaf-hard-of-hearing', 'hinders'],
    ],
    ['reading-assistant'],
    'Textos muito densos ou acadêmicos sem resumo dificultam a autonomia de leitores com dislexia, deficiência cognitiva ou escolaridade básica.',
  ),

  // --- Novas Regras v5.0 (3.2.3, 3.2.4, 2.2.1, 2.2.6, 1.3.6, 3.3.9) ---
  'inconsistent-navigation-order': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['blind-screen-reader', 'hinders'],
      ['low-vision', 'hinders'],
    ],
    ['screen-reader', 'screen-magnifier', 'reading-assistant'],
    'Menus que mudam a ordem dos links entre páginas forçam o usuário a reaprender a navegação a cada tela, quebrando a memória espacial.',
  ),
  'inconsistent-component-identification': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['blind-screen-reader', 'hinders'],
      ['speech-voice-control', 'hinders'],
    ],
    ['screen-reader', 'voice-control', 'reading-assistant'],
    'A mesma ação receber nomes diferentes entre páginas ("Buscar" vs "Pesquisar") confunde o leitor de tela, a memória cognitiva e comandos de voz.',
  ),
  'session-timeout-without-extension': makeImpact(
    [
      ['cognitive-dyslexia', 'blocks'],
      ['keyboard-motor', 'blocks'],
      ['blind-screen-reader', 'blocks'],
      ['low-vision', 'hinders'],
    ],
    ['keyboard-only', 'screen-reader', 'switch-control', 'screen-magnifier'],
    'Sessão expirar sem botão para estender o tempo faz quem lê ou digita mais devagar com tecnologias assistivas perder o trabalho feito.',
  ),
  'timeout-data-loss-warning-missing-aaa': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['keyboard-motor', 'hinders'],
      ['blind-screen-reader', 'inconveniences'],
    ],
    ['reading-assistant', 'keyboard-only', 'screen-reader'],
    'Formulários extensos sem aviso de tempo de inatividade ou salvamento automático colocam o usuário em risco de perder tudo sem saber o prazo.',
  ),
  'purpose-not-programmatically-determinable-aaa': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['blind-screen-reader', 'inconveniences'],
      ['low-vision', 'inconveniences'],
    ],
    ['reading-assistant', 'screen-reader'],
    'Sem marcas semânticas/landmarks e tipos de entrada claros, ferramentas de simplificação e extensões cognitivas não conseguem adaptar a página.',
  ),
  'auth-cognitive-test-no-exception-aaa': makeImpact(
    [
      ['cognitive-dyslexia', 'blocks'],
      ['blind-screen-reader', 'hinders'],
      ['keyboard-motor', 'hinders'],
      ['privacy-assistive', 'inconveniences'],
    ],
    ['reading-assistant', 'screen-reader', 'keyboard-only'],
    'Testes de memória, quebra-cabeças ou reconhecimento de objetos sem passkey/link mágico bloqueiam pessoas com deficiência cognitiva ou de memória.',
  ),
};
