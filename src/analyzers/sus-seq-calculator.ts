import { SusScoreResult, SusSurveyResponse, UserTestingObservation } from '../types/audit';

/**
 * As 10 afirmações oficiais da System Usability Scale (SUS — John Brooke, 1986) traduzidas para PT-BR.
 * Escala de resposta: 1 (Discordo totalmente) a 5 (Concordo totalmente).
 */
export const SUS_QUESTIONS_PT_BR: ReadonlyArray<string> = [
  'Eu acho que gostaria de usar este sistema com frequência.',
  'Eu achei o sistema desnecessariamente complexo.',
  'Eu achei o sistema fácil de usar.',
  'Eu acho que precisaria de ajuda de uma pessoa com conhecimentos técnicos para usar o sistema.',
  'Eu achei que as várias funções do sistema estavam muito bem integradas.',
  'Eu achei que havia muita inconsistência neste sistema.',
  'Eu imagino que a maioria das pessoas aprenderia a usar este sistema rapidamente.',
  'Eu achei o sistema muito pesado ou difícil de usar.',
  'Eu me senti muito confiante usando o sistema.',
  'Eu precisei aprender muitas coisas antes de conseguir usar o sistema.',
];

function scoreToSusGradeAndAdjective(score: number): {
  grade: SusScoreResult['grade'];
  adjective: string;
} {
  if (score >= 80.3) {
    return { grade: 'A', adjective: 'Excelente' };
  }
  if (score >= 68) {
    return { grade: 'B', adjective: 'Bom (acima da média)' };
  }
  if (score >= 51) {
    return { grade: 'C', adjective: 'Aceitável (abaixo da média)' };
  }
  if (score >= 35) {
    return { grade: 'D', adjective: 'Ruim' };
  }
  return { grade: 'F', adjective: 'Crítico / Inaceitável' };
}

/**
 * Calcula a pontuação System Usability Scale (SUS, 0–100) segundo a fórmula oficial de Brooke:
 * itens ímpares `(nota - 1)`, itens pares `(5 - nota)`, soma multiplicada por `2.5`.
 */
export function calculateSusScore(answers: number[]): SusScoreResult {
  if (!Array.isArray(answers) || answers.length !== 10) {
    throw new Error(
      `Invalid SUS answers length (${answers?.length ?? 0}). Expected 10 values between 1 and 5.`,
    );
  }
  let rawSum = 0;
  for (let i = 0; i < 10; i += 1) {
    const val = answers[i];
    if (typeof val !== 'number' || Number.isNaN(val) || val < 1 || val > 5) {
      throw new Error(`Invalid SUS answer at item ${i + 1} ("${val}"). Expected integer 1..5.`);
    }
    rawSum += i % 2 === 0 ? val - 1 : 5 - val;
  }
  const score = Math.round(rawSum * 2.5 * 10) / 10;
  const { grade, adjective } = scoreToSusGradeAndAdjective(score);
  return { score, grade, adjective };
}

export interface SusSeqAggregateResult {
  susScoreAverage?: number;
  susGrade?: SusScoreResult['grade'];
  seqAverage?: number;
  avgDurationSeconds?: number;
  susByProfile: Record<string, number>;
  seqByProfile: Record<string, number>;
  durationByProfile: Record<string, number>;
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function averageOf(nums: number[]): number | undefined {
  if (nums.length === 0) {
    return undefined;
  }
  return round1(nums.reduce((acc, n) => acc + n, 0) / nums.length);
}

/**
 * Agrega métricas SUS (0–100), SEQ (1–7) e tempo médio de tarefa de forma global e por perfil de deficiência.
 */
export function summarizeSusAndSeq(
  observations: UserTestingObservation[],
  susResponses: SusSurveyResponse[] = [],
): SusSeqAggregateResult {
  const allSus: number[] = [];
  const susBuckets = new Map<string, number[]>();
  for (const resp of susResponses) {
    const result = calculateSusScore(resp.answers);
    allSus.push(result.score);
    const list = susBuckets.get(resp.profileId) ?? [];
    list.push(result.score);
    susBuckets.set(resp.profileId, list);
  }

  const allSeq: number[] = [];
  const seqBuckets = new Map<string, number[]>();
  const allDur: number[] = [];
  const durBuckets = new Map<string, number[]>();
  for (const obs of observations) {
    if (typeof obs.seqRating === 'number' && obs.seqRating >= 1 && obs.seqRating <= 7) {
      allSeq.push(obs.seqRating);
      const sList = seqBuckets.get(obs.profileId) ?? [];
      sList.push(obs.seqRating);
      seqBuckets.set(obs.profileId, sList);
    }
    if (typeof obs.durationSeconds === 'number' && obs.durationSeconds >= 0) {
      allDur.push(obs.durationSeconds);
      const dList = durBuckets.get(obs.profileId) ?? [];
      dList.push(obs.durationSeconds);
      durBuckets.set(obs.profileId, dList);
    }
  }

  const susByProfile: Record<string, number> = {};
  for (const [profile, vals] of susBuckets.entries()) {
    const avg = averageOf(vals);
    if (avg !== undefined) susByProfile[profile] = avg;
  }
  const seqByProfile: Record<string, number> = {};
  for (const [profile, vals] of seqBuckets.entries()) {
    const avg = averageOf(vals);
    if (avg !== undefined) seqByProfile[profile] = avg;
  }
  const durationByProfile: Record<string, number> = {};
  for (const [profile, vals] of durBuckets.entries()) {
    const avg = averageOf(vals);
    if (avg !== undefined) durationByProfile[profile] = avg;
  }

  const susScoreAverage = averageOf(allSus);
  const susGrade =
    susScoreAverage !== undefined ? scoreToSusGradeAndAdjective(susScoreAverage).grade : undefined;

  return {
    ...(susScoreAverage !== undefined ? { susScoreAverage, susGrade } : {}),
    ...(averageOf(allSeq) !== undefined ? { seqAverage: averageOf(allSeq) } : {}),
    ...(averageOf(allDur) !== undefined ? { avgDurationSeconds: averageOf(allDur) } : {}),
    susByProfile,
    seqByProfile,
    durationByProfile,
  };
}
