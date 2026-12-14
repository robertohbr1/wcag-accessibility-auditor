import { RuleUserImpactProfile } from '../types/audit';
import { makeImpact } from './disability-impact-metadata';

/**
 * Mapeamento explícito de impacto por deficiência (EN 301 549 Cláusula 4.2) para todas as 23 novas regras da v6.0
 * voltadas a Portais Públicos, Intranets, CSS layout, DataViz, APG, SPA, Legendas, Live Regions e Design Tokens.
 */
export const V6_RULE_DISABILITY_IMPACT_MAP: Readonly<Record<string, RuleUserImpactProfile>> = {
  'css-visual-order-mismatch': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['keyboard-motor', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
      ['low-vision', 'inconveniences'],
    ],
    ['screen-reader', 'keyboard-only', 'screen-magnifier'],
    'A ordem visual exibida na tela contradiz a ordem de leitura e Tab no DOM, desorientando quem navega por leitor de tela, teclado ou lupa.',
  ),
  'css-generated-informative-content': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display', 'reading-assistant'],
    'Textos ou avisos inseridos apenas por ::before/::after em CSS podem não ser lidos nem traduzidos por tecnologias assistivas.',
  ),
  'font-size-fixed-px-root': makeImpact(
    [
      ['low-vision', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-magnifier', 'reading-assistant'],
    'Fixar font-size em px na raiz impede que a preferência de tamanho de fonte do navegador amplie o texto para quem tem baixa visão.',
  ),
  'web-visual-presentation-aaa': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['low-vision', 'hinders'],
    ],
    ['reading-assistant', 'screen-magnifier'],
    'Texto justificado, linhas muito longas ou entrelinha apertada criam "rios em branco" e dificultam acompanhar a leitura linha a linha.',
  ),
  'chart-canvas-missing-alternative': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['low-vision', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display', 'reading-assistant'],
    'Gráficos em <canvas> sem descrição ou tabela equivalente ficam totalmente mudos no leitor de tela, impedindo o acesso aos dados.',
  ),
  'chart-svg-missing-accessible-summary': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display'],
    'Gráficos SVG complexos sem <title>/<desc> ou tabela próxima obrigam o leitor de tela a ler dezenas de formas isoladas sem contexto.',
  ),
  'interactive-map-accessibility-barrier': makeImpact(
    [
      ['keyboard-motor', 'blocks'],
      ['blind-screen-reader', 'blocks'],
      ['limited-reach', 'hinders'],
    ],
    ['keyboard-only', 'screen-reader', 'switch-control'],
    'Mapas interativos sem lista textual ou alternativa de teclado impedem consultar endereços e pontos sem arrastar com mouse.',
  ),
  'portal-accessibility-statement-missing': makeImpact(
    [
      ['blind-screen-reader', 'inconveniences'],
      ['keyboard-motor', 'inconveniences'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'keyboard-only', 'reading-assistant'],
    'Sem link visível de Acessibilidade, pessoas usuárias de tecnologias assistivas não encontram atalhos, recursos nem canal para relatar barreiras.',
  ),
  'third-party-overlay-conflict': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['keyboard-motor', 'hinders'],
      ['privacy-assistive', 'inconveniences'],
    ],
    ['screen-reader', 'keyboard-only', 'braille-display'],
    'Widgets de overlay mal configurados ou scripts automáticos podem sequestrar atalhos, duplicar foco e conflitar com NVDA/JAWS/VoiceOver.',
  ),
  'video-sign-language-missing-aaa': makeImpact(
    [
      ['deaf-hard-of-hearing', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['captions-transcript'],
    'Pessoas surdas usuárias de Libras como primeira língua dependem de janela de intérprete para compreensão plena de vídeos institucionais.',
  ),
  'inline-foreign-language-unmarked': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display'],
    'Trechos em outro idioma sem lang específico são lidos pelo sintetizador de voz com pronúncia do idioma principal, tornando a fala confusa.',
  ),
  'caption-file-invalid-or-empty': makeImpact(
    [
      ['deaf-hard-of-hearing', 'blocks'],
      ['limited-hearing', 'blocks'],
    ],
    ['captions-transcript'],
    'Legendas vazias ou com timestamps quebrados deixam pessoas surdas ou com perda auditiva sem qualquer acesso ao áudio do vídeo.',
  ),
  'caption-reading-speed-excessive': makeImpact(
    [
      ['deaf-hard-of-hearing', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
      ['low-vision', 'inconveniences'],
    ],
    ['captions-transcript', 'reading-assistant'],
    'Legendas acima de 21 caracteres por segundo somem rápido demais antes que o espectador consiga ler o conteúdo.',
  ),
  'caption-cue-too-many-lines': makeImpact(
    [
      ['deaf-hard-of-hearing', 'inconveniences'],
      ['low-vision', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['captions-transcript', 'screen-magnifier'],
    'Blocos de legenda com 3+ linhas ou linhas longas cobrem parte da cena e cansam a leitura contínua.',
  ),
  'caption-missing-non-speech-or-speaker': makeImpact(
    [
      ['deaf-hard-of-hearing', 'hinders'],
      ['limited-hearing', 'hinders'],
    ],
    ['captions-transcript'],
    'Sem identificar quem fala ou sons relevantes ([aplausos], [alerta]), pessoas surdas perdem o contexto da cena e trocas de interlocutor.',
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
  'live-region-injected-with-content': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['low-vision', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display'],
    'Regiões aria-live inseridas já preenchidas frequentemente não disparam anúncio inicial em leitores de tela como NVDA e JAWS.',
  ),
  'live-region-assertive-overuse': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-reader', 'reading-assistant'],
    'Disparos assertivos repetidos cortam a leitura atual do usuário e causam sobrecarga auditiva e cognitiva.',
  ),
  'design-token-contrast-failure': makeImpact(
    [
      ['low-vision', 'blocks'],
      ['color-blind', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-magnifier', 'high-contrast-mode'],
    'Pares de tokens do Design System abaixo de 4.5:1 propagam texto ilegível em escala por todo o portal ou intranet.',
  ),
};
