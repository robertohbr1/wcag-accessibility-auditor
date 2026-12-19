import {
  ImportedScreenReaderLogReport,
  RealScreenReaderEngine,
  ScreenReaderLogEntry,
  UserTestingObservation,
} from '../types/audit';

const TIMESTAMP_PREFIX_RE = /^\[\d{1,2}:\d{2}(?::\d{2})?(?:\.\d+)?\]\s*/;
const JAWS_PREFIX_RE = /^(?:JAWS(?:\s+Speech)?\s*[:\-]\s*|\d{1,2}:\d{2}:\d{2}\s+)/i;

const LANDMARK_MAIN_RE =
  /\b(?:regi[aã]o\s+principal|marco\s+principal|main\s+(?:landmark|region))\b|^main,\s*marco$/i;
const FORM_ROLE_RE =
  /\b(?:edi[cç][aã]o|edit|campo\s+de\s+texto|text\s+field|caixa\s+de\s+combina[cç][aã]o|combo\s*box|pop-?up\s+button|caixa\s+de\s+sele[cç][aã]o|check\s*box|bot[aã]o\s+de\s+op[cç][aã]o|radio\s*button|selecionar)\b/i;

const ROLE_PATTERNS: Array<{ role: string; regex: RegExp }> = [
  { role: 'button', regex: /\b(?:bot[aã]o|button)\b/i },
  { role: 'link', regex: /\blink\b/i },
  { role: 'graphic', regex: /\b(?:gr[aá]fico|graphic|imagem|image)\b/i },
  { role: 'heading', regex: /\b(?:t[ií]tulo\s+n[ií]vel\s+\d|heading\s+level\s+\d)\b/i },
  { role: 'edit', regex: /\b(?:edi[cç][aã]o|edit|campo\s+de\s+texto|text\s+field)\b/i },
  { role: 'combobox', regex: /\b(?:caixa\s+de\s+combina[cç][aã]o|combo\s*box)\b/i },
  { role: 'checkbox', regex: /\b(?:caixa\s+de\s+sele[cç][aã]o|check\s*box)\b/i },
  { role: 'radio', regex: /\b(?:bot[aã]o\s+de\s+op[cç][aã]o|radio\s*button)\b/i },
  { role: 'main', regex: LANDMARK_MAIN_RE },
];

const UNLABELED_EXACT_RE =
  /^(?:bot[aã]o|button|link|gr[aá]fico|graphic|imagem|image|edi[cç][aã]o|edit|campo\s+de\s+texto|text\s+field|caixa\s+de\s+combina[cç][aã]o|combo\s*box|bot[aã]o\s+sem\s+r[oó]tulo|unlabeled\s+(?:button|link|graphic|image|edit)|sem\s+r[oó]tulo|unlabeled|clickable|clic[aá]vel)[.,:;\s]*$/i;

const UNLABELED_TOKEN_RE =
  /\b(?:unlabeled|sem\s+r[oó]tulo|missing\s+label|empty\s+button|bot[aã]o\s+vazio)\b/i;

function normalizeLine(raw: string, engine: RealScreenReaderEngine): string {
  let text = raw.replace(/\r/g, '').trim();
  text = text.replace(TIMESTAMP_PREFIX_RE, '');
  if (engine === 'jaws') {
    text = text.replace(JAWS_PREFIX_RE, '');
  }
  return text.replace(/\s+/g, ' ').trim();
}

function detectRole(text: string): string | undefined {
  for (const item of ROLE_PATTERNS) {
    if (item.regex.test(text)) {
      return item.role;
    }
  }
  return undefined;
}

function isUnlabeledLine(normalized: string, engine: RealScreenReaderEngine): boolean {
  if (UNLABELED_EXACT_RE.test(normalized) || UNLABELED_TOKEN_RE.test(normalized)) {
    return true;
  }
  if (engine === 'voiceover') {
    const parts = normalized
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length === 1 && UNLABELED_EXACT_RE.test(parts[0])) {
      return true;
    }
    if (parts.length === 2 && UNLABELED_EXACT_RE.test(parts[0])) {
      return true;
    }
  }
  return false;
}

/**
 * Importa logs de texto reais do NVDA Speech Viewer, JAWS Speech History ou VoiceOver Caption Panel,
 * detectando controles sem rótulo, custo de navegação até `<main>` e 1º campo de formulário,
 * frases repetitivas e sintetizando observações compatíveis com `summarizeUserTestingSession`.
 */
export function importScreenReaderLog(
  rawLog: string,
  engine: RealScreenReaderEngine = 'nvda',
  options: { participantCode?: string; taskId?: string } = {},
): ImportedScreenReaderLogReport {
  const participantCode = options.participantCode?.trim() || `SR-${engine.toUpperCase()}-01`;
  const taskId = options.taskId?.trim() || 'sr-log-journey';
  const lines = rawLog
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const entries: ScreenReaderLogEntry[] = [];
  const unlabeledControls: ScreenReaderLogEntry[] = [];
  const phraseCounts = new Map<string, number>();
  let stopsToMain: number | null = null;
  let stopsToFirstFormField: number | null = null;

  for (const rawText of lines) {
    const normalizedText = normalizeLine(rawText, engine);
    if (!normalizedText) {
      continue;
    }
    const index = entries.length + 1;
    const detectedRole = detectRole(normalizedText);
    const isUnlabeledControl = isUnlabeledLine(normalizedText, engine);
    const isLandmarkMain = LANDMARK_MAIN_RE.test(normalizedText);
    const isFormControl = FORM_ROLE_RE.test(normalizedText);

    if (stopsToMain === null && isLandmarkMain) {
      stopsToMain = index;
    }
    if (stopsToFirstFormField === null && isFormControl) {
      stopsToFirstFormField = index;
    }

    const freqKey = normalizedText.toLowerCase();
    phraseCounts.set(freqKey, (phraseCounts.get(freqKey) ?? 0) + 1);

    const entry: ScreenReaderLogEntry = {
      index,
      rawText,
      normalizedText,
      ...(detectedRole ? { detectedRole } : {}),
      isUnlabeledControl,
      isLandmarkMain,
      isFormControl,
    };
    entries.push(entry);
    if (isUnlabeledControl) {
      unlabeledControls.push(entry);
    }
  }

  const repeatedPhrases = Array.from(phraseCounts.entries())
    .filter(([, count]) => count >= 3)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([text, count]) => ({ text, count }));

  const profileId =
    engine === 'voiceover' ? 'screen-reader-voiceover-talkback' : 'screen-reader-nvda-jaws';
  const observations: UserTestingObservation[] = [];
  for (const ctrl of unlabeledControls) {
    observations.push({
      taskId,
      profileId,
      participantCode,
      completed: false,
      severity: 'blocker',
      notes: `[${engine.toUpperCase()} #${ctrl.index}] Controle sem rótulo anunciado: "${ctrl.normalizedText}".`,
    });
  }
  if (stopsToMain !== null && stopsToMain > 15) {
    observations.push({
      taskId,
      profileId,
      participantCode,
      completed: true,
      severity: 'major',
      notes: `[${engine.toUpperCase()}] Alto custo até a região principal (<main>): ${stopsToMain} paradas anunciadas.`,
    });
  }
  for (const rep of repeatedPhrases) {
    observations.push({
      taskId,
      profileId,
      participantCode,
      completed: true,
      severity: 'major',
      notes: `[${engine.toUpperCase()}] Frase repetida ${rep.count}× no leitor de tela: "${rep.text}".`,
    });
  }

  return {
    engine,
    totalUtterances: entries.length,
    entries,
    unlabeledControls,
    stopsToMain,
    stopsToFirstFormField,
    repeatedPhrases,
    observations,
  };
}
