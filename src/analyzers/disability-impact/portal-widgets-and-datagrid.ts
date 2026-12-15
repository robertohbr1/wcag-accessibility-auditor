import { RuleUserImpactProfile } from '../../types/audit';
import { makeImpact } from '../disability-impact-metadata';

/**
 * Mapeamento de impacto por deficiência (EN 301 549 Cláusula 4.2) para componentes de portais
 * e intranets: datagrids, paginação, Web Components/Shadow DOM, popovers, carrosséis e upload.
 */
export const PORTAL_WIDGETS_DATAGRID_IMPACT_MAP: Readonly<Record<string, RuleUserImpactProfile>> = {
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
  'datagrid-sortable-header-missing-aria-sort': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display'],
    'Sem aria-sort na coluna da tabela, usuários de leitor de tela não sabem se os registros estão ordenados de forma crescente ou decrescente.',
  ),
  'pagination-missing-current-page': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-reader', 'braille-display', 'reading-assistant'],
    'Sem aria-current="page" na paginação, o leitor de tela lê apenas números soltos sem informar em qual página da lista o usuário está.',
  ),
  'scrollable-table-not-keyboard-focusable': makeImpact(
    [
      ['keyboard-motor', 'blocks'],
      ['low-vision', 'hinders'],
      ['limited-reach', 'hinders'],
    ],
    ['keyboard-only', 'screen-magnifier', 'switch-control'],
    'Tabelas largas com rolagem horizontal que não recebem foco não podem ser roladas pelas setas do teclado ou na lupa.',
  ),
  'virtualized-grid-missing-aria-counts': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display'],
    'Sem aria-rowcount/aria-colcount em grids virtualizados, o leitor de tela anuncia apenas as linhas visíveis como se fossem o total da tabela.',
  ),
  'shadow-dom-cross-root-aria-broken': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['speech-voice-control', 'hinders'],
    ],
    ['screen-reader', 'braille-display', 'voice-control'],
    'Referências for/aria-labelledby entre Light DOM e Shadow DOM não resolvem no navegador, deixando campos e botões sem rótulo acessível.',
  ),
  'popover-trigger-missing-accessible-state': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['keyboard-motor', 'hinders'],
    ],
    ['screen-reader', 'keyboard-only'],
    'Gatilhos popovertarget sem destino válido ou sem rótulo acessível prejudicam o anúncio e fechamento por Esc em tecnologias assistivas.',
  ),
  'custom-element-interactive-no-semantics': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['keyboard-motor', 'hinders'],
      ['speech-voice-control', 'hinders'],
    ],
    ['screen-reader', 'keyboard-only', 'voice-control'],
    'Web Components clicáveis sem role nem controle nativo interno são ignorados como botões e não respondem ao controle por voz.',
  ),
  'breadcrumb-missing-current-page': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display', 'reading-assistant'],
    'Sem aria-current="page" no breadcrumb, quem navega por leitor de tela não confirma imediatamente sua localização atual no portal.',
  ),
  'carousel-autoplay-missing-controls': makeImpact(
    [
      ['cognitive-dyslexia', 'blocks'],
      ['keyboard-motor', 'hinders'],
      ['blind-screen-reader', 'hinders'],
      ['low-vision', 'hinders'],
    ],
    ['keyboard-only', 'screen-reader', 'screen-magnifier', 'reading-assistant'],
    'Banners que trocam de slide sozinhos sem botão de pausa tiram o texto da tela antes que usuários com dislexia, baixa visão ou leitor de tela terminem a leitura.',
  ),
  'cookie-consent-banner-inaccessible': makeImpact(
    [
      ['keyboard-motor', 'blocks'],
      ['blind-screen-reader', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['keyboard-only', 'screen-reader', 'switch-control', 'voice-control'],
    'Avisos de LGPD sem região rotulada ou com botões em <div> impedem aceitar ou recusar cookies pelo teclado e atrapalham a leitura do restante da página.',
  ),
  'file-upload-dropzone-inaccessible': makeImpact(
    [
      ['keyboard-motor', 'blocks'],
      ['blind-screen-reader', 'blocks'],
      ['limited-reach', 'blocks'],
      ['speech-voice-control', 'hinders'],
    ],
    ['keyboard-only', 'screen-reader', 'switch-control', 'voice-control'],
    'Áreas que só aceitam arrastar arquivos ou ocultam o input[type="file"] sem botão focável bloqueiam totalmente o envio de anexos sem mouse.',
  ),
  'rich-text-editor-missing-semantics': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['speech-voice-control', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display', 'voice-control'],
    'Sem role="textbox" e rótulo acessível, o leitor de tela não identifica que a área contenteditable é um campo de edição nem anuncia seu título.',
  ),
  'loading-indicator-not-announced': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display'],
    'Spinners e skeletons puramente visuais deixam o usuário de leitor de tela sem saber se o sistema travou ou está carregando dados.',
  ),
  'portal-search-missing-landmark': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['keyboard-motor', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display'],
    'Sem landmark <search> ou role="search", pessoas cegas não conseguem ir direto ao campo de busca pelo menu de regiões do leitor de tela.',
  ),
};
