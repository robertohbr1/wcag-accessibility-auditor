/**
 * Mapeamento oficial entre critérios WCAG 2.1/2.2 e as recomendações do
 * Modelo de Acessibilidade em Governo Eletrônico (eMAG 3.1).
 */
export const EMAG_RECOMMENDATION_LABELS: Readonly<Record<string, string>> = {
  'eMAG 1.1': '1.1 Respeitar os padrões Web',
  'eMAG 1.2': '1.2 Organizar o código HTML de forma lógica e semântica',
  'eMAG 1.3': '1.3 Utilizar corretamente os níveis de cabeçalho',
  'eMAG 1.4': '1.4 Ordenar de forma lógica e intuitiva a leitura e tabulação',
  'eMAG 1.5': '1.5 Fornecer âncoras para ir direto a um bloco de conteúdo',
  'eMAG 1.6': '1.6 Não utilizar tabelas para diagramação',
  'eMAG 1.7': '1.7 Separar links adjacentes',
  'eMAG 1.8': '1.8 Dividir as áreas de informação',
  'eMAG 1.9': '1.9 Não abrir novas instâncias sem a solicitação do usuário',
  'eMAG 2.1': '2.1 Disponibilizar todas as funções da página via teclado',
  'eMAG 2.2': '2.2 Garantir que os objetos programados sejam acessíveis',
  'eMAG 2.3': '2.3 Não criar páginas com atualização automática periódica',
  'eMAG 2.4': '2.4 Não utilizar redirecionamento automático de páginas',
  'eMAG 2.5': '2.5 Fornecer alternativa para modificar limite de tempo',
  'eMAG 2.6': '2.6 Não incluir situações com intermitência de tela',
  'eMAG 2.7': '2.7 Assegurar o controle do usuário sobre alterações temporais do conteúdo',
  'eMAG 3.1': '3.1 Identificar o idioma principal da página',
  'eMAG 3.2': '3.2 Informar mudança de idioma no conteúdo',
  'eMAG 3.3': '3.3 Oferecer um título descritivo e informativo à página',
  'eMAG 3.4': '3.4 Informar o usuário sobre sua localização na página',
  'eMAG 3.5': '3.5 Descrever links clara e sucintamente',
  'eMAG 3.6': '3.6 Fornecer alternativa em texto para as imagens do sítio',
  'eMAG 3.7': '3.7 Mapas de imagem devem possuir alternativa em texto',
  'eMAG 3.8': '3.8 Disponibilizar documentos em formatos acessíveis, sempre que possível',
  'eMAG 3.9': '3.9 Em tabelas, utilizar títulos e resumos de forma apropriada',
  'eMAG 3.10': '3.10 Associar as células de dados às células de cabeçalho',
  'eMAG 3.11': '3.11 Garantir a leitura e compreensão das informações',
  'eMAG 3.12': '3.12 Disponibilizar uma explicação para siglas, abreviaturas e palavras incomuns',
  'eMAG 4.1': '4.1 Oferecer contraste mínimo entre plano de fundo e primeiro plano',
  'eMAG 4.2':
    '4.2 Não utilizar apenas cor ou outras características sensoriais para diferenciar elementos',
  'eMAG 4.3': '4.3 Permitir redimensionamento sem perda de funcionalidade',
  'eMAG 4.4': '4.4 Possibilitar que o elemento com foco seja visualmente evidente',
  'eMAG 5.1': '5.1 Fornecer alternativa para vídeo',
  'eMAG 5.2': '5.2 Fornecer alternativa para áudio',
  'eMAG 5.3': '5.3 Oferecer audiodescrição para vídeo pré-gravado',
  'eMAG 5.4': '5.4 Fornecer controle de áudio para som',
  'eMAG 6.1': '6.1 Fornecer alternativa em texto para os botões de imagem de formulários',
  'eMAG 6.2': '6.2 Associar etiquetas aos seus campos',
  'eMAG 6.3': '6.3 Estabelecer uma ordem lógica de navegação',
  'eMAG 6.4': '6.4 Não provocar automaticamente alteração no contexto',
  'eMAG 6.5': '6.5 Fornecer instruções claras para entrada de dados',
  'eMAG 6.6':
    '6.6 Identificar e descrever erros de entrada de dados e confirmar o envio das informações',
  'eMAG 6.7': '6.7 Agrupar campos de formulário',
  'eMAG 6.8': '6.8 Fornecer estratégias de segurança específicas (CAPTCHA acessível)',
};

const RULE_ID_EMAG_OVERRIDES: Readonly<Record<string, string>> = {
  'heading-empty': 'eMAG 1.3',
  'heading-order-skip': 'eMAG 1.3',
  'page-missing-h1': 'eMAG 1.3',
  'fake-heading-detected': 'eMAG 1.3',
  'fake-list-detected': 'eMAG 1.2',
  'list-invalid-children': 'eMAG 1.2',
  'layout-table-semantic-conflict': 'eMAG 1.6',
  'table-missing-headers': 'eMAG 3.9',
  'table-complex-missing-scope': 'eMAG 3.10',
  'form-control-label-missing': 'eMAG 6.2',
  'radio-checkbox-group-missing-fieldset': 'eMAG 6.7',
  'input-autocomplete-missing': 'eMAG 6.5',
  'auth-paste-blocked-or-no-autocomplete': 'eMAG 6.8',
  'redundant-entry-duplicate-field': 'eMAG 6.5',
  'form-error-suggestion-missing': 'eMAG 6.6',
  'destructive-action-missing-confirmation': 'eMAG 6.6',
  'aria-invalid-missing-error-message': 'eMAG 6.6',
  'link-new-window-without-warning': 'eMAG 1.9',
  'skip-link-broken-target': 'eMAG 1.5',
  'bypass-blocks-missing': 'eMAG 1.5',
  'duplicate-accesskey': 'eMAG 2.1',
  'meta-refresh-or-obsolete-motion': 'eMAG 2.3',
  'animation-ignores-reduced-motion': 'eMAG 2.7',
  'multiple-main-landmarks': 'eMAG 1.8',
  'duplicate-landmark-missing-label': 'eMAG 1.8',
  'iframe-title-missing': 'eMAG 2.2',
  'image-of-text-suspect': 'eMAG 3.6',
  'sensory-characteristics-instruction': 'eMAG 4.2',
  'plain-language-complex-text': 'eMAG 3.12',
  'gender-neutral-language': 'eMAG 3.11',
  'ambiguous-text-clarity': 'eMAG 3.11',
};

const WCAG_TO_EMAG_MAP: Readonly<Record<string, string>> = {
  '1.1.1': 'eMAG 3.6',
  '1.2.1': 'eMAG 5.2',
  '1.2.2': 'eMAG 5.1',
  '1.3.1': 'eMAG 1.2',
  '1.3.2': 'eMAG 1.4',
  '1.3.3': 'eMAG 4.2',
  '1.3.4': 'eMAG 4.3',
  '1.3.5': 'eMAG 6.5',
  '1.4.1': 'eMAG 4.2',
  '1.4.2': 'eMAG 5.4',
  '1.4.3': 'eMAG 4.1',
  '1.4.4': 'eMAG 4.3',
  '1.4.5': 'eMAG 3.6',
  '1.4.10': 'eMAG 4.3',
  '1.4.11': 'eMAG 4.1',
  '1.4.12': 'eMAG 4.3',
  '1.4.13': 'eMAG 2.1',
  '2.1.1': 'eMAG 2.1',
  '2.1.2': 'eMAG 2.1',
  '2.2.1': 'eMAG 2.5',
  '2.2.2': 'eMAG 2.7',
  '2.3.3': 'eMAG 2.7',
  '2.4.1': 'eMAG 1.5',
  '2.4.2': 'eMAG 3.3',
  '2.4.3': 'eMAG 1.4',
  '2.4.4': 'eMAG 3.5',
  '2.4.5': 'eMAG 3.4',
  '2.4.6': 'eMAG 1.3',
  '2.4.7': 'eMAG 4.4',
  '2.4.11': 'eMAG 4.4',
  '2.5.1': 'eMAG 2.1',
  '2.5.2': 'eMAG 2.1',
  '2.5.3': 'eMAG 6.2',
  '2.5.7': 'eMAG 2.1',
  '2.5.8': 'eMAG 2.1',
  '3.1.1': 'eMAG 3.1',
  '3.1.2': 'eMAG 3.2',
  '3.1.3': 'eMAG 3.12',
  '3.1.4': 'eMAG 3.12',
  '3.1.5': 'eMAG 3.11',
  '3.2.1': 'eMAG 6.4',
  '3.2.2': 'eMAG 6.4',
  '3.2.3': 'eMAG 3.4',
  '3.2.4': 'eMAG 3.5',
  '3.2.5': 'eMAG 1.9',
  '3.2.6': 'eMAG 3.4',
  '3.3.1': 'eMAG 6.6',
  '3.3.2': 'eMAG 6.2',
  '3.3.3': 'eMAG 6.6',
  '3.3.4': 'eMAG 6.6',
  '3.3.7': 'eMAG 6.5',
  '3.3.8': 'eMAG 6.8',
  '4.1.2': 'eMAG 1.1',
  '4.1.3': 'eMAG 6.6',
};

/**
 * Resolve o código e descrição resumida da recomendação eMAG 3.1 correspondente ao critério WCAG ou `ruleId`.
 */
export function resolveEmagRecommendation(
  wcagCriterion: string,
  ruleId?: string,
): string | undefined {
  if (ruleId && RULE_ID_EMAG_OVERRIDES[ruleId]) {
    const code = RULE_ID_EMAG_OVERRIDES[ruleId];
    return EMAG_RECOMMENDATION_LABELS[code] || code;
  }
  const match = wcagCriterion.match(/\b(\d+\.\d+\.\d+)\b/);
  if (!match) {
    return undefined;
  }
  const code = WCAG_TO_EMAG_MAP[match[1]];
  if (!code) {
    return undefined;
  }
  return EMAG_RECOMMENDATION_LABELS[code] || code;
}
