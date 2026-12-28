import {
  buildElementSnippet,
  buildUniqueSelector,
  isInsideAuditorHost,
} from '../dom/element-inspector';
import { AuditIssue } from '../types/audit';

export type SupportedContentLang = 'pt' | 'en' | 'es' | 'fr' | 'de';

const STOP_WORDS: Readonly<Record<SupportedContentLang, ReadonlySet<string>>> = {
  pt: new Set([
    'para',
    'como',
    'mais',
    'sobre',
    'pelo',
    'pela',
    'isso',
    'este',
    'esta',
    'esses',
    'estas',
    'você',
    'voce',
    'seus',
    'suas',
    'pode',
    'fazer',
    'também',
    'tambem',
    'quando',
    'muito',
    'onde',
    'sempre',
    'ainda',
    'depois',
    'antes',
    'todos',
    'todas',
    'nosso',
    'nossa',
    'são',
    'sao',
    'está',
    'não',
    'nao',
    'uma',
    'com',
    'que',
    'dos',
    'das',
    'por',
  ]),
  en: new Set([
    'the',
    'and',
    'for',
    'that',
    'with',
    'this',
    'from',
    'have',
    'not',
    'are',
    'your',
    'you',
    'will',
    'can',
    'about',
    'which',
    'their',
    'there',
    'would',
    'what',
    'when',
    'make',
    'more',
    'other',
    'into',
    'than',
    'only',
    'also',
    'after',
    'should',
    'these',
    'those',
    'between',
    'through',
    'before',
    'without',
    'because',
    'page',
    'click',
  ]),
  es: new Set([
    'para',
    'como',
    'pero',
    'sobre',
    'esta',
    'este',
    'estos',
    'estas',
    'también',
    'tambien',
    'puede',
    'hacer',
    'cuando',
    'muy',
    'donde',
    'siempre',
    'después',
    'antes',
    'todos',
    'todas',
    'nuestro',
    'nuestra',
    'más',
    'sin',
    'porque',
    'desde',
    'hasta',
    'mientras',
    'según',
    'los',
    'las',
    'una',
    'del',
    'con',
    'que',
    'por',
    'sus',
  ]),
  fr: new Set([
    'pour',
    'avec',
    'dans',
    'plus',
    'sont',
    'mais',
    'nous',
    'vous',
    'leur',
    'cette',
    'tout',
    'être',
    'etre',
    'avoir',
    'faire',
    'aussi',
    'comme',
    'même',
    'meme',
    'après',
    'sans',
    'entre',
    'dont',
    'où',
    'sous',
    'vers',
    'chez',
    'des',
    'les',
    'une',
    'est',
    'pas',
    'que',
    'sur',
    'qui',
  ]),
  de: new Set([
    'und',
    'der',
    'die',
    'das',
    'ist',
    'für',
    'mit',
    'nicht',
    'auch',
    'auf',
    'ein',
    'eine',
    'einer',
    'einem',
    'sich',
    'sind',
    'wird',
    'oder',
    'aber',
    'wenn',
    'über',
    'nach',
    'noch',
    'wie',
    'aus',
    'zum',
    'zur',
    'bei',
    'nur',
    'kann',
    'haben',
    'werden',
    'dieser',
    'diese',
    'dieses',
  ]),
};

export interface DominantLanguageResult {
  lang: SupportedContentLang | null;
  scores: Record<SupportedContentLang, number>;
  wordCount: number;
}

/**
 * Estima o idioma dominante de um texto com base em stop-words características.
 */
export function detectDominantLanguage(text: string): DominantLanguageResult {
  const tokens = (text || '').toLowerCase().match(/[\p{L}]{2,}/gu) ?? [];
  const scores: Record<SupportedContentLang, number> = {
    pt: 0,
    en: 0,
    es: 0,
    fr: 0,
    de: 0,
  };

  for (const token of tokens) {
    for (const lang of Object.keys(STOP_WORDS) as SupportedContentLang[]) {
      if (STOP_WORDS[lang].has(token)) {
        scores[lang] += 1;
      }
    }
  }

  let bestLang: SupportedContentLang | null = null;
  let bestScore = 0;
  for (const lang of Object.keys(scores) as SupportedContentLang[]) {
    if (scores[lang] > bestScore) {
      bestScore = scores[lang];
      bestLang = lang;
    }
  }

  return {
    lang: bestScore >= 4 ? bestLang : null,
    scores,
    wordCount: tokens.length,
  };
}

function collectVisibleBodyText(doc: Document): string {
  if (!doc.body) {
    return '';
  }
  const chunks: string[] = [];
  const walker = doc.createTreeWalker(doc.body, 4 /* NodeFilter.SHOW_TEXT */);
  let node = walker.nextNode();
  while (node) {
    const parent = node.parentElement;
    node = walker.nextNode();
    if (!parent || isInsideAuditorHost(parent)) {
      continue;
    }
    if (parent.closest('script, style, noscript, code, pre, svg')) {
      continue;
    }
    const text = (parent.textContent || '').trim();
    if (text) {
      chunks.push(text);
    }
    if (chunks.join(' ').length > 6000) {
      break;
    }
  }
  return chunks.join(' ');
}

/**
 * Compara o atributo `<html lang="...">` declarado contra o idioma real predominante do conteúdo
 * (evita pronúncia incorreta em leitores de tela, WCAG 3.1.1).
 */
export function analyzeContentLanguageMismatch(
  doc: Document,
  _win: Window,
  issueCounter: { value: number },
): AuditIssue[] {
  const htmlEl = doc.documentElement;
  const rawLang = (htmlEl?.getAttribute('lang') || '').trim().toLowerCase();
  if (!rawLang) {
    return [];
  }
  const declaredBase = rawLang.split(/[-_]/)[0] as SupportedContentLang;
  if (!(declaredBase in STOP_WORDS)) {
    return [];
  }

  const bodyText = collectVisibleBodyText(doc);
  const detected = detectDominantLanguage(bodyText);
  if (detected.wordCount < 30 || !detected.lang || detected.lang === declaredBase) {
    return [];
  }
  const detectedScore = detected.scores[detected.lang];
  const declaredScore = detected.scores[declaredBase];
  if (detectedScore < 6 || detectedScore < declaredScore * 2.5) {
    return [];
  }

  issueCounter.value += 1;
  return [
    {
      id: `v10-lang-mismatch-${issueCounter.value}`,
      ruleId: 'html-lang-content-mismatch',
      wcagCriterion: '3.1.1 Idioma da Página',
      wcagLevel: 'A',
      category: 'screen-reader',
      severity: 'error',
      title: `Idioma declarado (<html lang="${rawLang}">) diverge do conteúdo real (aparenta "${detected.lang}")`,
      description: `O texto visível (${detected.wordCount} palavras) apresentou forte predominância de "${detected.lang}" (${detectedScore} vs ${declaredScore} marcadores para "${declaredBase}"), fazendo leitores de tela pronunciarem o conteúdo incorretamente.`,
      recommendation: `Atualize o atributo lang em <html> para "${detected.lang === 'pt' ? 'pt-BR' : detected.lang}" (ou revise o idioma do texto principal).`,
      selector: buildUniqueSelector(htmlEl),
      snippet: buildElementSnippet(htmlEl),
      elementRef: htmlEl,
    },
  ];
}
