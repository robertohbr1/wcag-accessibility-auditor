import { RuleUserImpactProfile } from '../../types/audit';
import { makeImpact } from '../disability-impact-metadata';

/**
 * Mapeamento de impacto por deficiência (EN 301 549 Cláusula 4.2) para contraste, refluxo,
 * layout CSS, apresentação visual, design tokens e visualização de dados/gráficos/mapas.
 */
export const CONTRAST_VISUAL_IMPACT_MAP: Readonly<Record<string, RuleUserImpactProfile>> = {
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
  'viewport-zoom-disabled': makeImpact(
    [
      ['low-vision', 'blocks'],
      ['limited-reach', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-magnifier'],
    'Bloquear o gesto de pinça no celular impede que pessoas com baixa visão ampliem o texto para conseguir ler.',
  ),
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
  'design-token-contrast-failure': makeImpact(
    [
      ['low-vision', 'blocks'],
      ['color-blind', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-magnifier', 'high-contrast-mode'],
    'Pares de tokens do Design System abaixo de 4.5:1 propagam texto ilegível em escala por todo o portal ou intranet.',
  ),
  'chart-series-colorblind-indistinguishable': makeImpact(
    [
      ['color-blind', 'blocks'],
      ['low-vision', 'hinders'],
    ],
    ['high-contrast-mode', 'screen-magnifier'],
    'Séries de gráfico diferenciadas apenas por cores que colidem em Protanopia/Deuteranopia se confundem totalmente sem padrão ou rótulo.',
  ),
};
