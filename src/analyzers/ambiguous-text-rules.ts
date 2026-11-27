import { buildPortugueseWordRegex, preserveWordCasing } from './plain-language-lexicon';

export interface AmbiguousTextAnalysisResult {
  isAmbiguous: boolean;
  suggestedText: string;
  reasons: string[];
}

interface AmbiguityRule {
  pattern: RegExp;
  replacement: string;
  reason: string;
}

const AMBIGUITY_PHRASE_RULES: ReadonlyArray<AmbiguityRule> = [
  {
    pattern: buildPortugueseWordRegex('n[ãa]o deixe de n[ãa]o'),
    replacement: 'evite',
    reason: 'Dupla negação confusa ("não deixe de não") dificulta entender o que fazer.',
  },
  {
    pattern: buildPortugueseWordRegex('n[ãa]o pode deixar de'),
    replacement: 'precisa',
    reason: 'Dupla negação ("não pode deixar de") pode ser substituída por afirmação direta.',
  },
  {
    pattern: buildPortugueseWordRegex('nunca deixe de'),
    replacement: 'sempre',
    reason: 'Dupla negação ("nunca deixe de") pode ser substituída por comando positivo direto.',
  },
  {
    pattern: buildPortugueseWordRegex('n[ãa]o deixe de'),
    replacement: 'lembre-se de',
    reason: 'Construção negativa ("não deixe de") fica mais clara de forma direta e afirmativa.',
  },
  {
    pattern: buildPortugueseWordRegex('n[ãa]o [ée] imposs[íi]vel'),
    replacement: 'é possível',
    reason: 'Dupla negação ("não é impossível") reduz a clareza imediata da frase.',
  },
  {
    pattern: buildPortugueseWordRegex('em tempo h[áa]bil'),
    replacement: 'no prazo definido ([informar quantos dias úteis])',
    reason: 'Prazo vago ("em tempo hábil") não informa exatamente até quando agir.',
  },
  {
    pattern: buildPortugueseWordRegex('no momento oportuno|oportunamente'),
    replacement: 'até [informar a data ou prazo]',
    reason: 'Expressão vaga de tempo ("oportunamente") gera dúvida sobre quando ocorrerá.',
  },
  {
    pattern: buildPortugueseWordRegex('assim que poss[íi]vel'),
    replacement: 'em até [informar o prazo]',
    reason: 'Prazo indefinido ("assim que possível") deve informar estimativa concreta.',
  },
  {
    pattern: buildPortugueseWordRegex('conforme o caso'),
    replacement: 'conforme os critérios definidos abaixo',
    reason: 'Condição vaga ("conforme o caso") não esclarece qual regra se aplica.',
  },
  {
    pattern: buildPortugueseWordRegex('se for o caso|quando aplic[áa]vel'),
    replacement: 'nos casos em que [especificar condição]',
    reason:
      'Expressão condicional vaga ("se for o caso" / "quando aplicável") não explicita o critério.',
  },
  {
    pattern: buildPortugueseWordRegex(
      'a crit[ée]rio d[ao]\\s+(?:administra[çc][ãa]o|setor|gestor)',
    ),
    replacement: 'segundo critérios objetivos publicados',
    reason: 'Expressão subjetiva ("a critério de...") deixa o critério de decisão obscuro.',
  },
  {
    pattern: buildPortugueseWordRegex('salvo disposi[çc][ãa]o em contr[áa]rio'),
    replacement: 'exceto se houver regra específica',
    reason: 'Ressalva jurídica ("salvo disposição em contrário") pode gerar interpretação dúbia.',
  },
];

const ACTOR_PATTERNS: ReadonlyArray<{ label: string; pattern: RegExp }> = [
  { label: 'pessoa avaliadora', pattern: buildPortugueseWordRegex('avaliador(?:a|es|as)?', 'iu') },
  { label: 'pessoa estudante', pattern: buildPortugueseWordRegex('alun[oa]s?|estudantes?', 'iu') },
  { label: 'pessoa gestora', pattern: buildPortugueseWordRegex('gestor(?:a|es|as)?', 'iu') },
  { label: 'pessoa servidora', pattern: buildPortugueseWordRegex('servidor(?:a|es|as)?', 'iu') },
  {
    label: 'pessoa colaboradora',
    pattern: buildPortugueseWordRegex('colaborador(?:a|es|as)?', 'iu'),
  },
  {
    label: 'pessoa docente',
    pattern: buildPortugueseWordRegex('professor(?:a|es|as)?|docentes?', 'iu'),
  },
  { label: 'pessoa advogada', pattern: buildPortugueseWordRegex('advogad[oa]s?', 'iu') },
  { label: 'pessoa cliente', pattern: buildPortugueseWordRegex('clientes?', 'iu') },
  {
    label: 'pessoa coordenadora',
    pattern: buildPortugueseWordRegex('coordenador(?:a|es|as)?', 'iu'),
  },
  { label: 'pessoa candidata', pattern: buildPortugueseWordRegex('candidat[oa]s?', 'iu') },
  { label: 'pessoa usuária', pattern: buildPortugueseWordRegex('usu[áa]ri[oa]s?', 'iu') },
  { label: 'pessoa requerente', pattern: buildPortugueseWordRegex('requerentes?', 'iu') },
];

const PRONOMINAL_MESMO_PATTERN = new RegExp(
  '(?<![\\p{L}\\p{N}_])(o mesmo|a mesma|os mesmos|as mesmas)(?=\\s*(?:$|[.,;:!?)]|(?:e|ou|que|para|com|em|por|de|ao|à|no|na|sem|é|foi|será|está|deve|pode|contém|possui|encontra-se|segue|permanece|fica)(?![\\p{L}\\p{N}_])))',
  'giu',
);

const CONTRADICTORY_CONFIRM_PATTERN = buildPortugueseWordRegex(
  '(?:deseja|quer)\\s+(?:cancelar\\s+a\\s+exclus[ãa]o|n[ãa]o\\s+(?:confirmar|cancelar|excluir))',
  'iu',
);

const GENERIC_ERROR_PATTERN = buildPortugueseWordRegex(
  '(?:ocorreu um erro|erro ao processar|dados inv[áa]lidos|opera[çc][ãa]o n[ãa]o permitida|falha na requisi[çc][ãa]o|algo deu errado|erro inesperado|a[çc][ãa]o inv[áa]lida|n[ãa]o foi poss[íi]vel processar)',
  'iu',
);

const ERROR_EXPLANATION_HINT = buildPortugueseWordRegex(
  '(?:porque|pois|devido|informe|verifique|tente|digite|preencha|corrija|clique)',
  'iu',
);

const E_OU_PAIR_PATTERN = new RegExp('([\\p{L}\\p{N}-]+)\\s+e\\/ou\\s+([\\p{L}\\p{N}-]+)', 'giu');

const POSSESSIVE_PATTERN = new RegExp(
  '(?<![\\p{L}\\p{N}_])(seus?|suas?)\\s+([\\p{L}\\p{N}-]{2,})(?![\\p{L}\\p{N}_])',
  'giu',
);

const GERUND_PATTERN = buildPortugueseWordRegex(
  '(?!(?:comando|dividendo|memorando|reverendo|minuendo|estupendo|horrendo|tremendo|agenda)\\b)[\\p{L}]{3,}(?:ando|endo|indo)',
  'giu',
);

function checkPossessiveAmbiguity(text: string, reasons: string[]): string {
  const sentences = text.split(/(?<=[.!?])\s+/);
  let changed = false;

  const rewritten = sentences.map((sentence) => {
    const matchedActors = ACTOR_PATTERNS.filter((actor) => actor.pattern.test(sentence)).map(
      (actor) => actor.label,
    );
    if (matchedActors.length < 2 || !POSSESSIVE_PATTERN.test(sentence)) {
      return sentence;
    }

    POSSESSIVE_PATTERN.lastIndex = 0;
    const actorHint = `${matchedActors[0]} ou ${matchedActors[1]}`;
    changed = true;
    return sentence.replace(POSSESSIVE_PATTERN, (_full, rawPoss: string, noun: string) => {
      const possLower = rawPoss.toLowerCase();
      const article =
        possLower === 'seus' ? 'os' : possLower === 'suas' ? 'as' : possLower === 'sua' ? 'a' : 'o';
      return `${preserveWordCasing(rawPoss, article)} ${noun} [especificar de quem: ${actorHint}]`;
    });
  });

  if (changed) {
    reasons.push(
      'Uso de "seu/sua" em frase com duas ou mais pessoas gera dúvida sobre a quem o termo se refere.',
    );
  }
  return rewritten.join(' ');
}

/**
 * Detecta construções dúbias, vagas ou contraditórias em português e sugere redação mais clara.
 */
export function analyzeAmbiguousText(text: string): AmbiguousTextAnalysisResult {
  const trimmed = text.replace(/\s+/g, ' ').trim();
  if (!trimmed) {
    return { isAmbiguous: false, suggestedText: trimmed, reasons: [] };
  }

  const reasons: string[] = [];
  let working = trimmed;

  if (CONTRADICTORY_CONFIRM_PATTERN.test(working)) {
    reasons.push(
      'Pergunta negativa ou sobre "cancelar exclusão" gera dúvida entre confirmar ou manter o estado atual.',
    );
    return {
      isAmbiguous: true,
      suggestedText: 'Deseja manter o item ou excluir definitivamente?',
      reasons,
    };
  }

  const wordCount = (working.match(/[\p{L}\p{N}]+/gu) || []).length;
  if (
    wordCount <= 12 &&
    GENERIC_ERROR_PATTERN.test(working) &&
    !ERROR_EXPLANATION_HINT.test(working)
  ) {
    reasons.push('Mensagem de erro genérica sem explicar a causa nem orientar o próximo passo.');
    return {
      isAmbiguous: true,
      suggestedText:
        'Não foi possível concluir a ação porque [informe o motivo]. Para resolver, [informe o próximo passo].',
      reasons,
    };
  }

  for (const rule of AMBIGUITY_PHRASE_RULES) {
    if (rule.pattern.test(working)) {
      rule.pattern.lastIndex = 0;
      working = working.replace(rule.pattern, (match) =>
        preserveWordCasing(match, rule.replacement),
      );
      reasons.push(rule.reason);
    }
  }

  if (PRONOMINAL_MESMO_PATTERN.test(working)) {
    PRONOMINAL_MESMO_PATTERN.lastIndex = 0;
    working = working.replace(PRONOMINAL_MESMO_PATTERN, (match) =>
      preserveWordCasing(match, 'esse item [especifique qual]'),
    );
    reasons.push(
      'Uso pronominal de "o mesmo/a mesma" cria ambiguidade sobre qual item anterior está sendo retomado.',
    );
  }

  if (E_OU_PAIR_PATTERN.test(working)) {
    E_OU_PAIR_PATTERN.lastIndex = 0;
    working = working.replace(E_OU_PAIR_PATTERN, '$1, $2 ou ambos');
    reasons.push('Expressão "e/ou" pode ser escrita de forma mais natural ("A, B ou ambos").');
  }

  working = checkPossessiveAmbiguity(working, reasons);

  for (const sentence of working.split(/(?<=[.!?])\s+/)) {
    const gerunds = sentence.match(GERUND_PATTERN) || [];
    if (gerunds.length >= 3) {
      reasons.push(
        `Encadeamento de ${gerunds.length} gerúndios na mesma frase dificulta saber a ordem das ações.`,
      );
      if (working === trimmed) {
        working = `${working} [Sugestão: divida em passos numerados na ordem das ações.]`;
      }
      break;
    }
  }

  const uniqueReasons = Array.from(new Set(reasons));
  if (uniqueReasons.length === 0 || working === trimmed) {
    return { isAmbiguous: false, suggestedText: trimmed, reasons: [] };
  }

  return {
    isAmbiguous: true,
    suggestedText: working,
    reasons: uniqueReasons,
  };
}
