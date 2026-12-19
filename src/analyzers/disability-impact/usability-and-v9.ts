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
};
