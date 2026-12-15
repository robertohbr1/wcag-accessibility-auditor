import { RuleUserImpactProfile } from '../types/audit';
import { makeImpact } from './disability-impact-metadata';

/**
 * Mapeamento explícito de impacto por deficiência (EN 301 549 Cláusula 4.2) para as 6 novas regras v8.0
 * voltadas a Portais Web e Intranets.
 */
export const V8_RULE_DISABILITY_IMPACT_MAP: Readonly<Record<string, RuleUserImpactProfile>> = {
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
