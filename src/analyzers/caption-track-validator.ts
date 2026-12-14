import {
  AuditIssue,
  CaptionCueItem,
  CaptionTrackFormat,
  CaptionValidationReport,
} from '../types/audit';
import { calculateAccessibilityScore } from './audit-score';
import { enrichIssueWithRemediation } from './remediation-guide';

const NON_SPEECH_OR_SPEAKER_RE =
  /(?:\[[^\]]{2,}\]|\([^)]{2,}\)|♪|>>|<v\s+[^>]+>|^[A-ZÁÉÍÓÚÂÊÔÃÕÇ][A-ZÁÉÍÓÚÂÊÔÃÕÇ\s]{1,20}:)/m;

function parseTimestampToSeconds(raw: string): number | null {
  const cleaned = raw.trim().replace(',', '.');
  const parts = cleaned.split(':');
  if (parts.length < 2 || parts.length > 3) {
    return null;
  }
  const nums = parts.map((p) => Number(p));
  if (nums.some((n) => Number.isNaN(n) || n < 0)) {
    return null;
  }
  if (nums.length === 2) {
    return nums[0] * 60 + nums[1];
  }
  return nums[0] * 3600 + nums[1] * 60 + nums[2];
}

function stripCaptionTags(text: string): string {
  return text
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Faz o parsing de legendas WebVTT (`.vtt`) e SubRip (`.srt`) para análise de acessibilidade.
 */
export function parseCaptionTrack(content: string): {
  format: CaptionTrackFormat;
  cues: CaptionCueItem[];
  invalidTimestampCount: number;
} {
  const normalized = content
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .trim();
  const isVtt = /^WEBVTT\b/i.test(normalized);
  const format: CaptionTrackFormat = isVtt ? 'vtt' : 'srt';

  if (!normalized) {
    return { format, cues: [], invalidTimestampCount: 0 };
  }

  const blocks = normalized.split(/\n{2,}/);
  const cues: CaptionCueItem[] = [];
  let invalidTimestampCount = 0;

  for (const block of blocks) {
    const rawLines = block
      .split('\n')
      .map((l) => l.trimEnd())
      .filter((l) => l.trim().length > 0);
    if (rawLines.length === 0) {
      continue;
    }
    if (
      isVtt &&
      (rawLines[0].startsWith('WEBVTT') ||
        rawLines[0].startsWith('NOTE') ||
        rawLines[0].startsWith('STYLE') ||
        rawLines[0].startsWith('REGION'))
    ) {
      continue;
    }

    const timeLineIndex = rawLines.findIndex((line) => line.includes('-->'));
    if (timeLineIndex === -1) {
      continue;
    }

    const timeLine = rawLines[timeLineIndex];
    const [rawStart, rawEndPart] = timeLine.split('-->');
    const rawEnd = (rawEndPart || '').trim().split(/\s+/)[0] || '';
    const startSec = parseTimestampToSeconds(rawStart || '');
    const endSec = parseTimestampToSeconds(rawEnd);
    if (startSec === null || endSec === null) {
      invalidTimestampCount += 1;
      continue;
    }

    const textLines = rawLines.slice(timeLineIndex + 1).map((l) => l.trim());
    const plainText = stripCaptionTags(textLines.join(' '));
    const duration = Math.max(0.05, endSec - startSec);
    const cps = plainText.length > 0 ? Math.round((plainText.length / duration) * 10) / 10 : 0;

    cues.push({
      index: cues.length + 1,
      startSec,
      endSec,
      lines: textLines,
      text: plainText,
      cps,
    });
  }

  return { format, cues, invalidTimestampCount };
}

/**
 * Audita qualidade acessível de arquivos de legenda `.vtt` / `.srt` (WCAG 1.2.2):
 * integridade de timestamps, velocidade de leitura (CPS), quebra de linhas e indicação sonora/falante.
 */
export function auditCaptionTrack(
  content: string,
  sourceName = 'captions.vtt',
): CaptionValidationReport {
  const { format, cues, invalidTimestampCount } = parseCaptionTrack(content);
  const issues: AuditIssue[] = [];
  let counter = 0;

  const pushIssue = (
    ruleId: string,
    severity: 'error' | 'warning',
    title: string,
    description: string,
    recommendation: string,
    selector: string,
    snippet: string,
  ): void => {
    counter += 1;
    issues.push(
      enrichIssueWithRemediation({
        id: `caption-${counter}`,
        ruleId,
        wcagCriterion: '1.2.2 Legendas (Pré-gravado)',
        wcagLevel: 'A',
        category: 'screen-reader',
        severity,
        title,
        description,
        recommendation,
        selector,
        snippet,
      }),
    );
  };

  if (cues.length === 0 || invalidTimestampCount > 0) {
    pushIssue(
      'caption-file-invalid-or-empty',
      'error',
      cues.length === 0
        ? `Arquivo de legenda "${sourceName}" vazio ou sem blocos de tempo válidos`
        : `Arquivo "${sourceName}" contém ${invalidTimestampCount} bloco(s) com timestamp inválido`,
      'Arquivos WebVTT/SRT sem cues válidos ou com marcações malformadas falham ao exibir legendas no player.',
      'Garanta cabeçalho WEBVTT (para .vtt) e intervalos válidos no formato HH:MM:SS.mmm --> HH:MM:SS.mmm.',
      sourceName,
      content.slice(0, 120),
    );
  }

  const invalidDurationCues = cues.filter((c) => c.endSec <= c.startSec || !c.text);
  if (invalidDurationCues.length > 0) {
    const first = invalidDurationCues[0];
    pushIssue(
      'caption-file-invalid-or-empty',
      'error',
      `Bloco de legenda #${first.index} com duração nula/invertida ou texto vazio`,
      `Foram encontrados ${invalidDurationCues.length} bloco(s) com tempo final menor/igual ao inicial ou sem texto visível.`,
      'Corrija os timestamps para que o fim seja posterior ao início e remova blocos vazios.',
      `${sourceName}#cue-${first.index}`,
      first.text || '(cue vazio)',
    );
  }

  const fastCues = cues.filter(
    (c) =>
      c.endSec > c.startSec && c.text.length >= 8 && (c.cps > 21 || c.endSec - c.startSec < 0.7),
  );
  if (fastCues.length > 0) {
    const worst = [...fastCues].sort((a, b) => b.cps - a.cps)[0];
    pushIssue(
      'caption-reading-speed-excessive',
      'warning',
      `Velocidade de legenda excessiva (${worst.cps} car/s no bloco #${worst.index})`,
      `${fastCues.length} bloco(s) ultrapassam 21 caracteres/segundo ou duram menos de 0,7s, dificultando a leitura confortável.`,
      'Divida frases longas em dois blocos consecutivos ou amplie a duração mantendo até 17–20 caracteres por segundo.',
      `${sourceName}#cue-${worst.index}`,
      worst.text.slice(0, 120),
    );
  }

  const denseLineCues = cues.filter(
    (c) => c.lines.length > 2 || c.lines.some((line) => stripCaptionTags(line).length > 42),
  );
  if (denseLineCues.length > 0) {
    const first = denseLineCues[0];
    pushIssue(
      'caption-cue-too-many-lines',
      'warning',
      `Bloco de legenda #${first.index} excede 2 linhas ou 42 caracteres por linha`,
      `${denseLineCues.length} bloco(s) quebram em excesso de linhas ou largura, cobrindo área grande do vídeo.`,
      'Limite cada legenda a no máximo 2 linhas balanceadas com até 42 caracteres cada.',
      `${sourceName}#cue-${first.index}`,
      first.lines.join(' / ').slice(0, 120),
    );
  }

  const hasSpeakerOrSoundCue = cues.some((c) => NON_SPEECH_OR_SPEAKER_RE.test(c.lines.join('\n')));
  if (cues.length >= 8 && !hasSpeakerOrSoundCue) {
    pushIssue(
      'caption-missing-non-speech-or-speaker',
      'warning',
      'Legenda longa sem identificação de falantes ou sons não verbais ([música], [aplausos])',
      'Para acessibilidade plena (Closed Captions / WCAG 1.2.2), legendas extensas devem indicar trocas de falante e efeitos sonoros relevantes.',
      'Adicione identificadores de falante (ex.: "MARIA:" ou "<v Maria>") e descrições sonoras entre colchetes (ex.: "[música suave]").',
      sourceName,
      cues[0]?.text.slice(0, 120) || '',
    );
  }

  const cpsSum = cues.reduce((acc, c) => acc + c.cps, 0);
  const averageCps = cues.length > 0 ? Math.round((cpsSum / cues.length) * 10) / 10 : 0;
  const maxCps = cues.reduce((max, c) => Math.max(max, c.cps), 0);

  return {
    sourceName,
    format,
    cueCount: cues.length,
    averageCps,
    maxCps,
    hasSpeakerOrSoundCue,
    score: calculateAccessibilityScore(issues),
    issues,
  };
}
