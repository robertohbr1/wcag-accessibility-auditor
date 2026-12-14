import { RuleUserImpactProfile } from '../types/audit';
import { makeImpact } from './disability-impact-metadata';

/**
 * Mapeamento explícito de impacto por deficiência (EN 301 549 Cláusula 4.2) para todas as 13 novas regras da v7.0
 * (Datagrids, Web Components/Shadow DOM, Daltonismo em Gráficos, Mobile e Critérios AAA 2.4.8/2.4.12/2.2.4/2.5.6).
 */
export const V7_RULE_DISABILITY_IMPACT_MAP: Readonly<Record<string, RuleUserImpactProfile>> = {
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
  'chart-series-colorblind-indistinguishable': makeImpact(
    [
      ['color-blind', 'blocks'],
      ['low-vision', 'hinders'],
    ],
    ['high-contrast-mode', 'screen-magnifier'],
    'Séries de gráfico diferenciadas apenas por cores que colidem em Protanopia/Deuteranopia se confundem totalmente sem padrão ou rótulo.',
  ),
  'mobile-input-missing-inputmode': makeImpact(
    [
      ['limited-reach', 'hinders'],
      ['keyboard-motor', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['switch-control', 'reading-assistant'],
    'Campos numéricos (CPF, CEP, telefone) sem inputmode abrem teclado completo no celular, exigindo mais toques e aumentando erros de digitação.',
  ),
  'breadcrumb-missing-current-page': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display', 'reading-assistant'],
    'Sem aria-current="page" no breadcrumb, quem navega por leitor de tela não confirma imediatamente sua localização atual no portal.',
  ),
  'focus-partially-obscured-aaa': makeImpact(
    [
      ['keyboard-motor', 'hinders'],
      ['low-vision', 'hinders'],
    ],
    ['keyboard-only', 'screen-magnifier'],
    'Quando barras fixas cobrem parte do elemento focado, pessoas com baixa visão ou lupa perdem parte do rótulo ou do contorno de foco.',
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
