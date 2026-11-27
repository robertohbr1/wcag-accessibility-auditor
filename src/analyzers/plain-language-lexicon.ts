export type ComplexTermCategory = 'jargon' | 'bureaucracy' | 'technical';

export interface ComplexExpressionRule {
  pattern: RegExp;
  replacement: string;
  label: string;
  category: ComplexTermCategory;
}

/**
 * Compila uma expressão regular com fronteiras Unicode compatíveis com acentos do português.
 */
export function buildPortugueseWordRegex(patternBody: string, flags = 'giu'): RegExp {
  return new RegExp(`(?<![\\p{L}\\p{N}_])(?:${patternBody})(?![\\p{L}\\p{N}_])`, flags);
}

function rule(
  patternBody: string,
  replacement: string,
  label: string,
  category: ComplexTermCategory,
): ComplexExpressionRule {
  return {
    pattern: buildPortugueseWordRegex(patternBody),
    replacement,
    label,
    category,
  };
}

/**
 * Regras ordenadas de locuções compostas para termos isolados visando simplificar juridiquês,
 * burocratês e jargão técnico para leitores não especialistas.
 */
export const COMPLEX_EXPRESSION_REPLACEMENTS: ReadonlyArray<ComplexExpressionRule> = [
  rule(
    'no prazo improrrog[áa]vel de',
    'no prazo máximo de',
    'no prazo improrrogável de',
    'bureaucracy',
  ),
  rule(
    'sob pena de indeferimento',
    'caso contrário o pedido será negado',
    'sob pena de indeferimento',
    'jargon',
  ),
  rule(
    'cumpre (?:salientar|ressaltar) que',
    'vale destacar que',
    'cumpre salientar/ressaltar que',
    'bureaucracy',
  ),
  rule(
    'em (?:conson[âa]ncia|conformidade) com',
    'de acordo com',
    'em consonância/conformidade com',
    'bureaucracy',
  ),
  rule(
    'indisponibilidade tempor[áa]ria',
    'sistema fora do ar por alguns instantes',
    'indisponibilidade temporária',
    'technical',
  ),
  rule(
    'inconsist[êe]ncia sist[êe]mica',
    'erro no sistema',
    'inconsistência sistêmica',
    'technical',
  ),
  rule('credenciais de acesso', 'login e senha', 'credenciais de acesso', 'technical'),
  rule('token de autentica[çc][ãa]o', 'código de acesso', 'token de autenticação', 'technical'),
  rule('transitado em julgado', 'com decisão definitiva', 'transitado em julgado', 'jargon'),
  rule(
    'tr[âa]nsito em julgado',
    'decisão definitiva (sem recurso)',
    'trânsito em julgado',
    'jargon',
  ),
  rule(
    'decis[ãa]o interlocut[óo]ria',
    'decisão durante o processo',
    'decisão interlocutória',
    'jargon',
  ),
  rule('gratuidade da justi[çc]a', 'isenção de taxas judiciais', 'gratuidade da justiça', 'jargon'),
  rule('custas processuais', 'taxas do processo', 'custas processuais', 'jargon'),
  rule('tutela de urg[êe]ncia', 'decisão urgente', 'tutela de urgência', 'jargon'),
  rule('tutela antecipada', 'decisão antecipada', 'tutela antecipada', 'jargon'),
  rule('autos do processo', 'documentos do processo', 'autos do processo', 'jargon'),
  rule('[ôo]nus da prova', 'obrigação de provar', 'ônus da prova', 'jargon'),
  rule('pe[çc]a exordial', 'petição inicial', 'peça exordial', 'jargon'),
  rule('efetuar o pagamento', 'pagar', 'efetuar o pagamento', 'bureaucracy'),
  rule('efetuar o cadastro', 'fazer o cadastro', 'efetuar o cadastro', 'bureaucracy'),
  rule('efetuar o login', 'entrar na conta', 'efetuar o login', 'bureaucracy'),
  rule('realizar a solicita[çc][ãa]o', 'fazer o pedido', 'realizar a solicitação', 'bureaucracy'),
  rule('realizar a consulta', 'consultar', 'realizar a consulta', 'bureaucracy'),
  rule('realizar o download', 'baixar', 'realizar o download', 'technical'),
  rule('realizar o upload', 'enviar o arquivo', 'realizar o upload', 'technical'),
  rule('por interm[ée]dio do', 'por meio do', 'por intermédio do', 'bureaucracy'),
  rule('por interm[ée]dio da', 'por meio da', 'por intermédio da', 'bureaucracy'),
  rule('por interm[ée]dio de', 'por meio de', 'por intermédio de', 'bureaucracy'),
  rule('nos termos dos', 'conforme os', 'nos termos dos', 'jargon'),
  rule('nos termos das', 'conforme as', 'nos termos das', 'jargon'),
  rule('nos termos do', 'conforme o', 'nos termos do', 'jargon'),
  rule('nos termos da', 'conforme a', 'nos termos da', 'jargon'),
  rule('nos termos de', 'conforme', 'nos termos de', 'jargon'),
  rule('no [âa]mbito do', 'dentro do', 'no âmbito do', 'bureaucracy'),
  rule('no [âa]mbito da', 'dentro da', 'no âmbito da', 'bureaucracy'),
  rule('no [âa]mbito de', 'dentro de', 'no âmbito de', 'bureaucracy'),
  rule('dever[áa] ser preenchido', 'preencha', 'deverá ser preenchido', 'bureaucracy'),
  rule('dever[áa] ser informado', 'informe', 'deverá ser informado', 'bureaucracy'),
  rule('dever[áa] ser efetuado', 'faça', 'deverá ser efetuado', 'bureaucracy'),
  rule('dever[áa] ser enviado', 'envie', 'deverá ser enviado', 'bureaucracy'),
  rule('poder[áa] ser solicitado', 'você pode pedir', 'poderá ser solicitado', 'bureaucracy'),
  rule('ser[áa] disponibilizado', 'ficará disponível', 'será disponibilizado', 'bureaucracy'),
  rule('sem preju[íi]zo de', 'além de', 'sem prejuízo de', 'jargon'),
  rule('tendo em vista', 'considerando', 'tendo em vista', 'bureaucracy'),
  rule('faz-se mister', 'é necessário', 'faz-se mister', 'jargon'),
  rule('com vistas a', 'para', 'com vistas a', 'bureaucracy'),
  rule('a despeito de', 'apesar de', 'a despeito de', 'jargon'),
  rule('a fim de que', 'para que', 'a fim de que', 'bureaucracy'),
  rule('n[ãa]o obstante', 'apesar disso', 'não obstante', 'jargon'),
  rule('proceder com', 'fazer', 'proceder com', 'bureaucracy'),
  rule('proceder [àa]', 'fazer a', 'proceder à', 'bureaucracy'),
  rule('fazer jus a', 'ter direito a', 'fazer jus a', 'jargon'),
  rule('sob pena de', 'caso contrário haverá', 'sob pena de', 'jargon'),
  rule('em face de', 'diante de', 'em face de', 'jargon'),
  rule('haja vista', 'já que', 'haja vista', 'bureaucracy'),
  rule('autenticar-se', 'entrar na conta', 'autenticar-se', 'technical'),
  rule('operacionalizar', 'colocar em prática', 'operacionalizar', 'bureaucracy'),
  rule('disponibilizar', 'oferecer', 'disponibilizar', 'bureaucracy'),
  rule('parametriza[çc][ãa]o', 'configuração', 'parametrização', 'technical'),
  rule('hipossuficiente', 'com baixa renda', 'hipossuficiente', 'jargon'),
  rule('supramencionado', 'mencionado acima', 'supramencionado', 'jargon'),
  rule('litispend[êe]ncia', 'processo repetido', 'litispendência', 'jargon'),
  rule('inadimplemento', 'falta de pagamento', 'inadimplemento', 'jargon'),
  rule('indeferimento', 'negativa', 'indeferimento', 'jargon'),
  rule('obstaculizar', 'impedir', 'obstaculizar', 'jargon'),
  rule('parametrizar', 'configurar', 'parametrizar', 'technical'),
  rule('protocolizar', 'registrar', 'protocolizar', 'bureaucracy'),
  rule('inadimplente', 'em atraso', 'inadimplente', 'jargon'),
  rule('homologa[çc][ãa]o', 'confirmação', 'homologação', 'jargon'),
  rule('retifica[çc][ãa]o', 'correção', 'retificação', 'bureaucracy'),
  rule('ratifica[çc][ãa]o', 'confirmação', 'ratificação', 'jargon'),
  rule('supracitado', 'citado acima', 'supracitado', 'jargon'),
  rule('infracitado', 'citado abaixo', 'infracitado', 'jargon'),
  rule('impugna[çc][ãa]o', 'contestação', 'impugnação', 'jargon'),
  rule('deferimento', 'aprovação', 'deferimento', 'jargon'),
  rule('viabilizar', 'tornar possível', 'viabilizar', 'bureaucracy'),
  rule('dilig[êe]ncia', 'verificação', 'diligência', 'jargon'),
  rule('preceituar', 'determinar', 'preceituar', 'jargon'),
  rule('corroborar', 'confirmar', 'corroborar', 'jargon'),
  rule('subscrever', 'assinar', 'subscrever', 'jargon'),
  rule('indeferido', 'negado', 'indeferido', 'jargon'),
  rule('indeferida', 'negada', 'indeferida', 'jargon'),
  rule('subscrito', 'assinado', 'subscrito', 'jargon'),
  rule('preclus[ãa]o', 'perda do prazo', 'preclusão', 'jargon'),
  rule('peticionar', 'enviar pedido', 'peticionar', 'jargon'),
  rule('conquanto', 'embora', 'conquanto', 'jargon'),
  rule('porquanto', 'porque', 'porquanto', 'jargon'),
  rule('outrossim', 'além disso', 'outrossim', 'jargon'),
  rule('consoante', 'conforme', 'consoante', 'jargon'),
  rule('doravante', 'a partir de agora', 'doravante', 'jargon'),
  rule('indeferir', 'negar', 'indeferir', 'jargon'),
  rule('homologar', 'confirmar', 'homologar', 'jargon'),
  rule('retificar', 'corrigir', 'retificar', 'bureaucracy'),
  rule('ratificar', 'confirmar', 'ratificar', 'jargon'),
  rule('elencados', 'listados', 'elencados', 'bureaucracy'),
  rule('facultado', 'opcional', 'facultado', 'jargon'),
  rule('facultada', 'opcional', 'facultada', 'jargon'),
  rule('prolatada', 'publicada', 'prolatada', 'jargon'),
  rule('anu[êe]ncia', 'concordância', 'anuência', 'jargon'),
  rule('destarte', 'assim', 'destarte', 'jargon'),
  rule('malgrado', 'apesar de', 'malgrado', 'jargon'),
  rule('estipular', 'definir', 'estipular', 'bureaucracy'),
  rule('impugnar', 'contestar', 'impugnar', 'jargon'),
  rule('pleitear', 'pedir', 'pleitear', 'jargon'),
  rule('prolatar', 'publicar', 'prolatar', 'jargon'),
  rule('suscitar', 'levantar', 'suscitar', 'jargon'),
  rule('adimplir', 'pagar', 'adimplir', 'jargon'),
  rule('elencado', 'listado', 'elencado', 'bureaucracy'),
  rule('deferido', 'aprovado', 'deferido', 'jargon'),
  rule('deferida', 'aprovada', 'deferida', 'jargon'),
  rule('lat[êe]ncia', 'lentidão', 'latência', 'technical'),
  rule('endpoint', 'endereço do serviço', 'endpoint', 'technical'),
  rule('alhures', 'em outro lugar', 'alhures', 'jargon'),
  rule('elencar', 'listar', 'elencar', 'bureaucracy'),
  rule('ensejar', 'gerar', 'ensejar', 'jargon'),
  rule('dirimir', 'resolver', 'dirimir', 'jargon'),
  rule('aludido', 'citado', 'aludido', 'jargon'),
  rule('outorga', 'autorização', 'outorga', 'jargon'),
  rule('exarado', 'emitido', 'exarado', 'jargon'),
  rule('exarada', 'emitida', 'exarada', 'jargon'),
  rule('deferir', 'aprovar', 'deferir', 'jargon'),
  rule('timeout', 'tempo esgotado', 'timeout', 'technical'),
  rule('payload', 'dados enviados', 'payload', 'technical'),
  rule('veda[çc][ãa]o', 'proibição', 'vedação', 'jargon'),
  rule('aduzir', 'apresentar', 'aduzir', 'jargon'),
  rule('aludir', 'citar', 'aludir', 'jargon'),
  rule('exarar', 'emitir', 'exarar', 'jargon'),
  rule('pleito', 'pedido', 'pleito', 'jargon'),
  rule('vedado', 'proibido', 'vedado', 'jargon'),
  rule('vedada', 'proibida', 'vedada', 'jargon'),
  rule('deploy', 'publicação', 'deploy', 'technical'),
  rule('upload', 'envio de arquivo', 'upload', 'technical'),
];

export const COMMON_ABBREVIATIONS_ALLOWLIST = new Set([
  'CPF',
  'CNPJ',
  'RG',
  'CEP',
  'SUS',
  'PIX',
  'PDF',
  'SMS',
  'URL',
  'HTML',
  'CSS',
  'FAQ',
  'QR',
  'RH',
  'TI',
  'UF',
  'OK',
  'BR',
  'PT',
  'TV',
  'ID',
  'APP',
  'API',
  'GPS',
  'DDD',
  'INSS',
  'FGTS',
  'CNH',
  'WCAG',
  'ARIA',
  'JSON',
  'CSV',
  'SVG',
  'DOM',
  'HTTP',
  'HTTPS',
  'SPA',
  'CLI',
  'IIFE',
  'BOM',
  'UTF',
  'ISO',
  'ABNT',
  'A11Y',
]);

export const KNOWN_ACRONYM_EXPANSIONS: Record<string, string> = {
  SEI: 'Sistema Eletrônico de Informações (SEI)',
  PJE: 'Processo Judicial Eletrônico (PJe)',
  LGPD: 'Lei Geral de Proteção de Dados (LGPD)',
  CNJ: 'Conselho Nacional de Justiça (CNJ)',
  DJE: 'Diário da Justiça Eletrônico (DJE)',
  GRU: 'Guia de Recolhimento da União (GRU)',
  DARF: 'Documento de Arrecadação de Receitas Federais (DARF)',
  OAB: 'Ordem dos Advogados do Brasil (OAB)',
  STJ: 'Superior Tribunal de Justiça (STJ)',
  STF: 'Supremo Tribunal Federal (STF)',
  TJRS: 'Tribunal de Justiça do Rio Grande do Sul (TJRS)',
  SLA: 'prazo máximo de atendimento (SLA)',
};

/**
 * Preserva maiúsculas/minúsculas do trecho original na palavra ou expressão substituta.
 */
export function preserveWordCasing(source: string, replacement: string): string {
  if (!source || !replacement) {
    return replacement;
  }
  const hasLetters = source !== source.toLowerCase() || source !== source.toUpperCase();
  if (hasLetters && source === source.toUpperCase() && source.length > 1) {
    return replacement.toUpperCase();
  }
  const first = source[0];
  if (first === first.toUpperCase() && first !== first.toLowerCase()) {
    return replacement[0].toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

/**
 * Estima a quantidade de sílabas de uma palavra em português para o índice Flesch PT-BR.
 */
export function countPortugueseSyllables(word: string): number {
  const clean = word.toLowerCase().replace(/[^\p{L}]/gu, '');
  if (!clean) {
    return 0;
  }
  const groups = clean.match(/[aeiouáàâãéêíóôõúü]+/gi);
  return Math.max(1, groups ? groups.length : 1);
}

/**
 * Calcula o índice Flesch adaptado ao português (Martins et al.) entre 0 (muito difícil) e 100 (muito fácil).
 */
export function computePortugueseFleschScore(text: string): number {
  const words = text.match(/[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*/gu) || [];
  if (words.length === 0) {
    return 100;
  }
  const sentences = text
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const sentenceCount = Math.max(1, sentences.length);

  let totalSyllables = 0;
  for (const word of words) {
    totalSyllables += countPortugueseSyllables(word);
  }

  const asl = words.length / sentenceCount;
  const asw = totalSyllables / words.length;
  const rawScore = 248.835 - 1.015 * asl - 84.6 * asw;
  return Math.max(0, Math.min(100, Math.round(rawScore)));
}
