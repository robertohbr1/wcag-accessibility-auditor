import { buildPortugueseWordRegex, preserveWordCasing } from './plain-language-lexicon';

export interface GenderNeutralAnalysisResult {
  hasSuggestion: boolean;
  suggestedText: string;
  reasons: string[];
  matchedTerms: string[];
}

interface RoleLexiconEntry {
  singularPattern: string;
  pluralPattern: string;
  singularNeutralWithArticle: string;
  singularNeutralBare: string;
  pluralNeutralWithArticle: string;
  pluralNeutralBare: string;
  requireArticleOnly?: boolean;
  contextGuard?: 'server' | 'client' | 'user';
}

const ROLE_ENTRIES: ReadonlyArray<RoleLexiconEntry> = [
  {
    singularPattern: 'aluno',
    pluralPattern: 'alunos',
    singularNeutralWithArticle: 'pessoa estudante',
    singularNeutralBare: 'estudante',
    pluralNeutralWithArticle: 'pessoas estudantes',
    pluralNeutralBare: 'estudantes',
  },
  {
    singularPattern: 'avaliador',
    pluralPattern: 'avaliadores',
    singularNeutralWithArticle: 'pessoa avaliadora',
    singularNeutralBare: 'pessoa avaliadora',
    pluralNeutralWithArticle: 'pessoas avaliadoras',
    pluralNeutralBare: 'pessoas avaliadoras',
  },
  {
    singularPattern: 'professor',
    pluralPattern: 'professores',
    singularNeutralWithArticle: 'pessoa docente',
    singularNeutralBare: 'docente',
    pluralNeutralWithArticle: 'pessoas docentes',
    pluralNeutralBare: 'docentes',
  },
  {
    singularPattern: 'usu[áa]rio',
    pluralPattern: 'usu[áa]rios',
    singularNeutralWithArticle: 'pessoa usuária',
    singularNeutralBare: 'pessoa usuária',
    pluralNeutralWithArticle: 'pessoas usuárias',
    pluralNeutralBare: 'pessoas usuárias',
    contextGuard: 'user',
  },
  {
    singularPattern: 'colaborador',
    pluralPattern: 'colaboradores',
    singularNeutralWithArticle: 'pessoa colaboradora',
    singularNeutralBare: 'pessoa colaboradora',
    pluralNeutralWithArticle: 'pessoas colaboradoras',
    pluralNeutralBare: 'pessoas colaboradoras',
  },
  {
    singularPattern: 'candidato',
    pluralPattern: 'candidatos',
    singularNeutralWithArticle: 'pessoa candidata',
    singularNeutralBare: 'pessoa candidata',
    pluralNeutralWithArticle: 'pessoas candidatas',
    pluralNeutralBare: 'pessoas candidatas',
  },
  {
    singularPattern: 'interessado',
    pluralPattern: 'interessados',
    singularNeutralWithArticle: 'pessoa interessada',
    singularNeutralBare: 'pessoa interessada',
    pluralNeutralWithArticle: 'pessoas interessadas',
    pluralNeutralBare: 'pessoas interessadas',
  },
  {
    singularPattern: 'benefici[áa]rio',
    pluralPattern: 'benefici[áa]rios',
    singularNeutralWithArticle: 'pessoa beneficiária',
    singularNeutralBare: 'pessoa beneficiária',
    pluralNeutralWithArticle: 'pessoas beneficiárias',
    pluralNeutralBare: 'pessoas beneficiárias',
  },
  {
    singularPattern: 'funcion[áa]rio',
    pluralPattern: 'funcion[áa]rios',
    singularNeutralWithArticle: 'pessoa funcionária',
    singularNeutralBare: 'pessoa funcionária',
    pluralNeutralWithArticle: 'pessoas funcionárias',
    pluralNeutralBare: 'pessoas funcionárias',
  },
  {
    singularPattern: 'coordenador',
    pluralPattern: 'coordenadores',
    singularNeutralWithArticle: 'pessoa coordenadora',
    singularNeutralBare: 'pessoa coordenadora',
    pluralNeutralWithArticle: 'pessoas coordenadoras',
    pluralNeutralBare: 'pessoas coordenadoras',
  },
  {
    singularPattern: 'gestor',
    pluralPattern: 'gestores',
    singularNeutralWithArticle: 'pessoa gestora',
    singularNeutralBare: 'pessoa gestora',
    pluralNeutralWithArticle: 'pessoas gestoras',
    pluralNeutralBare: 'pessoas gestoras',
  },
  {
    singularPattern: 'estagi[áa]rio',
    pluralPattern: 'estagi[áa]rios',
    singularNeutralWithArticle: 'pessoa estagiária',
    singularNeutralBare: 'pessoa estagiária',
    pluralNeutralWithArticle: 'pessoas estagiárias',
    pluralNeutralBare: 'pessoas estagiárias',
  },
  {
    singularPattern: 'advogado',
    pluralPattern: 'advogados',
    singularNeutralWithArticle: 'pessoa advogada',
    singularNeutralBare: 'pessoa advogada',
    pluralNeutralWithArticle: 'pessoas advogadas',
    pluralNeutralBare: 'pessoas advogadas',
  },
  {
    singularPattern: 'magistrado',
    pluralPattern: 'magistrados',
    singularNeutralWithArticle: 'pessoa magistrada',
    singularNeutralBare: 'pessoa magistrada',
    pluralNeutralWithArticle: 'pessoas magistradas',
    pluralNeutralBare: 'pessoas magistradas',
  },
  {
    singularPattern: 'servidor',
    pluralPattern: 'servidores',
    singularNeutralWithArticle: 'pessoa servidora',
    singularNeutralBare: 'pessoa servidora',
    pluralNeutralWithArticle: 'pessoas servidoras',
    pluralNeutralBare: 'pessoas servidoras',
    contextGuard: 'server',
  },
  {
    singularPattern: 'cidad[ãa]o',
    pluralPattern: 'cidad[ãa]os',
    singularNeutralWithArticle: 'pessoa cidadã',
    singularNeutralBare: 'pessoa cidadã',
    pluralNeutralWithArticle: 'pessoas cidadãs',
    pluralNeutralBare: 'pessoas cidadãs',
  },
  {
    singularPattern: 'requerente',
    pluralPattern: 'requerentes',
    singularNeutralWithArticle: 'pessoa requerente',
    singularNeutralBare: 'requerente',
    pluralNeutralWithArticle: 'pessoas requerentes',
    pluralNeutralBare: 'requerentes',
    requireArticleOnly: true,
  },
  {
    singularPattern: 'respons[áa]vel',
    pluralPattern: 'respons[áa]veis',
    singularNeutralWithArticle: 'pessoa responsável',
    singularNeutralBare: 'responsável',
    pluralNeutralWithArticle: 'pessoas responsáveis',
    pluralNeutralBare: 'responsáveis',
    requireArticleOnly: true,
  },
  {
    singularPattern: 'participante',
    pluralPattern: 'participantes',
    singularNeutralWithArticle: 'pessoa participante',
    singularNeutralBare: 'participante',
    pluralNeutralWithArticle: 'pessoas participantes',
    pluralNeutralBare: 'participantes',
    requireArticleOnly: true,
  },
  {
    singularPattern: 'contribuinte',
    pluralPattern: 'contribuintes',
    singularNeutralWithArticle: 'pessoa contribuinte',
    singularNeutralBare: 'contribuinte',
    pluralNeutralWithArticle: 'pessoas contribuintes',
    pluralNeutralBare: 'contribuintes',
    requireArticleOnly: true,
  },
  {
    singularPattern: 'cliente',
    pluralPattern: 'clientes',
    singularNeutralWithArticle: 'pessoa cliente',
    singularNeutralBare: 'cliente',
    pluralNeutralWithArticle: 'pessoas clientes',
    pluralNeutralBare: 'clientes',
    requireArticleOnly: true,
    contextGuard: 'client',
  },
  {
    singularPattern: 'solicitante',
    pluralPattern: 'solicitantes',
    singularNeutralWithArticle: 'pessoa solicitante',
    singularNeutralBare: 'solicitante',
    pluralNeutralWithArticle: 'pessoas solicitantes',
    pluralNeutralBare: 'solicitantes',
    requireArticleOnly: true,
  },
];

const SINGULAR_DETERMINER_MAP: Record<string, string> = {
  o: 'a',
  do: 'da',
  ao: 'à',
  pelo: 'pela',
  no: 'na',
  um: 'uma',
  todo: 'toda',
  'todo o': 'toda a',
};

const PLURAL_DETERMINER_MAP: Record<string, string> = {
  os: '',
  dos: 'de',
  aos: 'a',
  pelos: 'por',
  nos: 'entre',
  'todos os': 'todas as',
};

const ADJECTIVE_STEMS =
  'aprovad|selecionad|cadastrad|inscrit|vinculad|habilitad|convocad|ativ|conectad|autorizad|designad|indicad|notificad|interessad';

const TECH_SERVER_CONTEXT = buildPortugueseWordRegex(
  'web|http|https|smtp|ftp|dns|ssh|proxy|banco de dados|arquivos|aplica[çc][ãa]o|nuvem|cloud|remoto|local|offline|online|erro|500|502|503|504|reiniciar|porta|ip|lat[êe]ncia|conex[ãa]o|indispon[íi]vel|cache|api|rede',
  'iu',
);
const HUMAN_SERVER_CONTEXT = buildPortugueseWordRegex(
  'p[úu]blico|portal do servidor|matr[íi]cula|f[ée]rias|capacita[çc][ãa]o|benef[íi]cio|contracheque|ponto|lota[çc][ãa]o|carreira|atendimento|afastamento|remunera[çc][ãa]o|treinamento|gestor|avaliador|folha',
  'iu',
);
const TECH_CLIENT_CONTEXT = buildPortugueseWordRegex(
  'http|rest|api|lado cliente|software|tcp|socket|navegador|browser',
  'iu',
);
const TECH_USER_PHRASE = buildPortugueseWordRegex(
  '(?:nome|login|id|conta)\\s+(?:de|do)\\s+usu[áa]rio|usu[áa]rio\\s+(?:root|admin|padr[ãa]o|e\\s+senha)',
  'iu',
);
const MASCULINE_PRONOUN_PATTERN = buildPortugueseWordRegex('ele|eles|dele|deles|nele|neles', 'iu');
const INCLUSIVE_AFTER_PATTERN =
  /^(?:\s*(?:\(a\)|\(as\)|\/a\b|\/as\b)|\s+(?:e|ou)\s+(?:alunas?|avaliadoras?|professoras?|usu[áa]rias?|colaboradoras?|candidatas?|servidoras?|gestoras?|coordenadoras?))(?![\p{L}\p{N}_])/iu;

const NON_PROPER_NAME_CAPITALIZED = new Set([
  'para',
  'com',
  'sem',
  'por',
  'em',
  'de',
  'do',
  'da',
  'dos',
  'das',
  'que',
  'se',
  'e',
  'ou',
  'no',
  'na',
  'nos',
  'nas',
  'ao',
  'aos',
  'pelo',
  'pelos',
  'pela',
  'pelas',
  'deve',
  'pode',
  'não',
  'sim',
  'público',
  'geral',
  'local',
  'aprovado',
  'selecionado',
  'cadastrado',
  'inscrito',
]);

function isFollowedByProperName(after: string): boolean {
  const match = after.match(/^\s+([A-ZÁÀÂÃÉÊÍÓÔÕÚÜÇ][a-záàâãéêíóôõúüç]{2,})/u);
  if (!match) {
    return false;
  }
  return !NON_PROPER_NAME_CAPITALIZED.has(match[1].toLowerCase());
}

function shouldSkipByContextGuard(
  entry: RoleLexiconEntry,
  fullText: string,
  matchStart: number,
  matchText: string,
): boolean {
  const after = fullText.slice(matchStart + matchText.length);
  const before = fullText.slice(Math.max(0, matchStart - 16), matchStart);
  if (
    INCLUSIVE_AFTER_PATTERN.test(after) ||
    /pessoa\s+$/iu.test(before) ||
    /\(a\)\s+$/iu.test(before)
  ) {
    return true;
  }
  if (isFollowedByProperName(after)) {
    return true;
  }
  if (entry.contextGuard === 'server') {
    return TECH_SERVER_CONTEXT.test(fullText) || !HUMAN_SERVER_CONTEXT.test(fullText);
  }
  if (entry.contextGuard === 'client') {
    return TECH_CLIENT_CONTEXT.test(fullText);
  }
  if (entry.contextGuard === 'user') {
    const windowSlice = fullText.slice(
      Math.max(0, matchStart - 20),
      Math.min(fullText.length, matchStart + matchText.length + 18),
    );
    return TECH_USER_PHRASE.test(windowSlice);
  }
  return false;
}

function inflectAdjacentAdjective(rawAdj: string | undefined, isPlural: boolean): string {
  if (!rawAdj) {
    return '';
  }
  const stem = rawAdj.replace(/os?$/iu, '');
  return ` ${preserveWordCasing(rawAdj, `${stem}${isPlural ? 'as' : 'a'}`)}`;
}

function replaceGreetings(text: string, matchedTerms: string[]): string {
  let updated = text.replace(buildPortugueseWordRegex('sejam?\\s+bem-vindos?'), (full) => {
    matchedTerms.push(full);
    return preserveWordCasing(full, 'boas-vindas');
  });
  updated = updated.replace(buildPortugueseWordRegex('bem-vindos?'), (full) => {
    matchedTerms.push(full);
    return preserveWordCasing(full, 'boas-vindas');
  });
  return updated;
}

function applyEntryReplacements(
  text: string,
  entry: RoleLexiconEntry,
  matchedTerms: string[],
): string {
  const singularDets = 'todo\\s+o|o|do|ao|pelo|no|um|todo';
  const pluralDets = 'todos\\s+os|os|dos|aos|pelos|nos';
  const detAlt = `(?:${pluralDets}|${singularDets})`;
  const roleAlt = `(?:${entry.pluralPattern}|${entry.singularPattern})`;
  const adjOpt = `(?:\\s+((?:${ADJECTIVE_STEMS})os?))?`;

  const body = entry.requireArticleOnly
    ? `(${detAlt})\\s+(${roleAlt})${adjOpt}`
    : `(?:(${detAlt})\\s+)?(${roleAlt})${adjOpt}`;

  const regex = new RegExp(`(?<![\\p{L}\\p{N}_])${body}(?![\\p{L}\\p{N}_])`, 'giu');
  const pluralCheck = buildPortugueseWordRegex(entry.pluralPattern, 'iu');

  return text.replace(
    regex,
    (
      full,
      rawDet: string | undefined,
      rawNoun: string,
      rawAdj: string | undefined,
      offset: number,
    ) => {
      if (shouldSkipByContextGuard(entry, text, offset, full)) {
        return full;
      }
      const isPlural = pluralCheck.test(rawNoun);
      const detLower = rawDet ? rawDet.replace(/\s+/g, ' ').trim().toLowerCase() : '';
      matchedTerms.push(full.trim());

      if (!detLower) {
        const neutralBare = isPlural ? entry.pluralNeutralBare : entry.singularNeutralBare;
        const baseReplaced = preserveWordCasing(rawNoun, neutralBare);
        if (rawAdj) {
          const forcedPlural = preserveWordCasing(rawNoun, entry.pluralNeutralWithArticle);
          return `${isPlural ? forcedPlural : baseReplaced}${inflectAdjacentAdjective(rawAdj, isPlural)}`;
        }
        return baseReplaced;
      }

      if (isPlural) {
        const mappedDet = PLURAL_DETERMINER_MAP[detLower] ?? '';
        const useFemininePlural = Boolean(rawAdj) || detLower === 'todos os';
        const targetNoun = useFemininePlural
          ? entry.pluralNeutralWithArticle
          : entry.pluralNeutralBare;
        const detPrefix = mappedDet
          ? `${preserveWordCasing(rawDet || '', detLower === 'todos os' ? 'todas as' : mappedDet)} `
          : '';
        const nounPart = mappedDet ? targetNoun : preserveWordCasing(rawDet || rawNoun, targetNoun);
        return `${detPrefix}${nounPart}${inflectAdjacentAdjective(rawAdj, true)}`;
      }

      const mappedSing = SINGULAR_DETERMINER_MAP[detLower] ?? detLower;
      return `${preserveWordCasing(rawDet || '', mappedSing)} ${entry.singularNeutralWithArticle}${inflectAdjacentAdjective(rawAdj, false)}`;
    },
  );
}

/**
 * Avalia masculino genérico em papéis humanos e sugere redação sem gênero quando não houver dubiedade.
 */
export function analyzeGenderNeutralText(text: string): GenderNeutralAnalysisResult {
  const trimmed = text.replace(/\s+/g, ' ').trim();
  if (!trimmed || MASCULINE_PRONOUN_PATTERN.test(trimmed)) {
    return { hasSuggestion: false, suggestedText: trimmed, reasons: [], matchedTerms: [] };
  }

  const matchedTerms: string[] = [];
  let working = replaceGreetings(trimmed, matchedTerms);

  for (const entry of ROLE_ENTRIES) {
    working = applyEntryReplacements(working, entry, matchedTerms);
  }

  if (matchedTerms.length === 0 || working === trimmed) {
    return { hasSuggestion: false, suggestedText: trimmed, reasons: [], matchedTerms: [] };
  }

  const uniqueTerms = Array.from(new Set(matchedTerms));
  return {
    hasSuggestion: true,
    suggestedText: working,
    reasons: [
      `Termo(s) no masculino genérico (${uniqueTerms.slice(0, 3).join(', ')}) podem ser substituídos por linguagem sem gênero sem causar dubiedade.`,
    ],
    matchedTerms: uniqueTerms,
  };
}
