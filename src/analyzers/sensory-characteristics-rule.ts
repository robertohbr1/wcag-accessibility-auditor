export interface SensoryCharacteristicsResult {
  hasSensoryReference: boolean;
  suggestedText: string;
  reasons: string[];
}

const SENSORY_INSTRUCTION_VERB_PATTERN =
  /\b(clique|pressione|selecione|escolha|toque|use|veja|observe|confira|acesse|abra|aperte|marque|preencha|click|press|select|see)\b/i;

const SENSORY_COLOR_REF_PATTERN =
  /(?:^|[^\p{L}\p{N}_])(?:bot[aã]o|link|campo|quadro|[ií]cone|card|cart[aã]o|barra|etiqueta|selo|c[ií]rculo|texto)\s+(?:verde|vermelh[oa]|azul|amarel[oa]|laranja|rox[oa]|cinza|pret[oa]|branc[oa])(?![\p{L}\p{N}_])/iu;

const SENSORY_POSITION_REF_PATTERN =
  /(?:^|[^\p{L}\p{N}_])(?:[àa]\s+(?:esquerda|direita)|acima|abaixo|no\s+canto\s+(?:superior|inferior)|do\s+lado\s+(?:esquerdo|direito)|na\s+parte\s+(?:superior|inferior))(?![\p{L}\p{N}_])/iu;

const SENSORY_SHAPE_OR_SIZE_REF_PATTERN =
  /(?:^|[^\p{L}\p{N}_])(?:[ií]cone\s+(?:redondo|quadrado|triangular|circular)|bot[aã]o\s+(?:redondo|maior|menor|grande|pequeno)|c[ií]rculo|tri[aâ]ngulo|quadrado|seta\s+(?:para\s+(?:cima|baixo|esquerda|direita)))(?![\p{L}\p{N}_])/iu;

const SENSORY_SOUND_REF_PATTERN =
  /(?:^|[^\p{L}\p{N}_])(?:ap[oó]s\s+o\s+(?:sinal\s+sonoro|bi[pb]|som|apito)|ao\s+ouvir\s+o\s+(?:som|aviso\s+sonoro))(?![\p{L}\p{N}_])/iu;

const EXPLICIT_QUOTED_NAME_PATTERN = /["“'«][^"”'»]{2,}["”'»]/;

/**
 * Detecta instruções que dependem apenas de características sensoriais (cor, forma, posição visual ou som)
 * sem citar o rótulo textual do elemento (WCAG 1.3.3 Nível A).
 */
export function analyzeSensoryCharacteristics(text: string): SensoryCharacteristicsResult {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized || !SENSORY_INSTRUCTION_VERB_PATTERN.test(normalized)) {
    return { hasSensoryReference: false, suggestedText: normalized, reasons: [] };
  }

  if (EXPLICIT_QUOTED_NAME_PATTERN.test(normalized)) {
    return { hasSensoryReference: false, suggestedText: normalized, reasons: [] };
  }

  const reasons: string[] = [];
  if (SENSORY_COLOR_REF_PATTERN.test(normalized)) {
    reasons.push(
      'Instrução referencia elemento apenas pela cor (ex.: "botão verde/vermelho"), inacessível a pessoas cegas ou daltônicas.',
    );
  }
  if (SENSORY_POSITION_REF_PATTERN.test(normalized)) {
    reasons.push(
      'Instrução depende exclusivamente da posição visual na tela (ex.: "à direita", "acima").',
    );
  }
  if (SENSORY_SHAPE_OR_SIZE_REF_PATTERN.test(normalized)) {
    reasons.push(
      'Instrução referencia apenas forma ou tamanho visual do componente sem informar seu nome textual.',
    );
  }
  if (SENSORY_SOUND_REF_PATTERN.test(normalized)) {
    reasons.push(
      'Instrução depende apenas de sinal sonoro sem equivalente textual/visual explícito.',
    );
  }

  if (reasons.length === 0) {
    return { hasSensoryReference: false, suggestedText: normalized, reasons: [] };
  }

  return {
    hasSensoryReference: true,
    suggestedText: `${normalized} [Inclua o rótulo exato do botão/campo, ex.: Clique em "Confirmar" (...)]`,
    reasons,
  };
}
