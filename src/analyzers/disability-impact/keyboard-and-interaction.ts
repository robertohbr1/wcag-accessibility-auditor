import { RuleUserImpactProfile } from '../../types/audit';
import { makeImpact } from '../disability-impact-metadata';

/**
 * Mapeamento de impacto por deficiência (EN 301 549 Cláusula 4.2) para regras de teclado, foco,
 * interação WCAG 2.2, widgets APG, gerenciamento de rota em SPAs e modais/estados dinâmicos.
 */
export const KEYBOARD_INTERACTION_IMPACT_MAP: Readonly<Record<string, RuleUserImpactProfile>> = {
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
  'focus-partially-obscured-aaa': makeImpact(
    [
      ['keyboard-motor', 'hinders'],
      ['low-vision', 'hinders'],
    ],
    ['keyboard-only', 'screen-magnifier'],
    'Quando barras fixas cobrem parte do elemento focado, pessoas com baixa visão ou lupa perdem parte do rótulo ou do contorno de foco.',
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
  'apg-composite-arrow-nav-broken': makeImpact(
    [
      ['keyboard-motor', 'blocks'],
      ['blind-screen-reader', 'blocks'],
      ['limited-reach', 'hinders'],
    ],
    ['keyboard-only', 'screen-reader', 'switch-control'],
    'Menus, abas, listas ou árvores que ignoram setas do teclado impedem escolher opções sem usar o mouse.',
  ),
  'apg-combobox-keyboard-broken': makeImpact(
    [
      ['keyboard-motor', 'blocks'],
      ['blind-screen-reader', 'blocks'],
      ['speech-voice-control', 'hinders'],
    ],
    ['keyboard-only', 'screen-reader', 'voice-control'],
    'Comboboxes que não abrem com ArrowDown nem fecham com Escape bloqueiam a seleção de opções via teclado e leitor de tela.',
  ),
  'apg-slider-keyboard-broken': makeImpact(
    [
      ['keyboard-motor', 'blocks'],
      ['blind-screen-reader', 'blocks'],
      ['limited-reach', 'hinders'],
    ],
    ['keyboard-only', 'screen-reader', 'switch-control'],
    'Controles deslizantes que não alteram aria-valuenow pelas setas impedem ajustar valores sem arrastar com mouse.',
  ),
  'spa-route-title-not-updated': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-reader', 'braille-display'],
    'Em SPAs que não atualizam o <title>, o leitor de tela e o histórico do navegador mantêm o nome da tela anterior.',
  ),
  'spa-route-focus-not-managed': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['keyboard-motor', 'blocks'],
      ['low-vision', 'hinders'],
    ],
    ['screen-reader', 'keyboard-only', 'screen-magnifier'],
    'Ao trocar de rota na SPA, o foco volta ao <body> em silêncio, obrigando o usuário a tabular tudo do início sem saber se a página mudou.',
  ),
  'unsolicited-interruptive-popup': makeImpact(
    [
      ['cognitive-dyslexia', 'blocks'],
      ['blind-screen-reader', 'hinders'],
      ['keyboard-motor', 'hinders'],
    ],
    ['reading-assistant', 'screen-reader', 'keyboard-only'],
    'Popups promocionais automáticos interrompem a leitura, desviam o foco do leitor de tela e causam desorientação cognitiva.',
  ),
  'concurrent-input-locked-aaa': makeImpact(
    [
      ['keyboard-motor', 'blocks'],
      ['limited-reach', 'blocks'],
      ['speech-voice-control', 'hinders'],
    ],
    ['keyboard-only', 'switch-control', 'voice-control'],
    'Bloquear modos de entrada com pointer-events: none ou eventos só de toque impede alternar entre teclado, mouse, toque e voz.',
  ),
};
