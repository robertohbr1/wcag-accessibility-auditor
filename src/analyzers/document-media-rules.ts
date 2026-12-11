import { computeAccessibleName } from '../dom/accessible-name';
import { findElementByIdInRoot } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isHiddenFromScreenReader,
} from '../dom/element-inspector';
import { AuditIssue } from '../types/audit';

const DOCUMENT_EXT_PATTERN = /\.(pdf|docx?|xlsx?|pptx?|odt|ods|odp|rtf)(?:[?#]|$)/i;
const FORMAT_LABELS_PATTERN =
  /\b(pdf|doc|docx|xls|xlsx|ppt|pptx|odt|ods|odp|rtf|arquivo|planilha|documento)\b/i;
const AUDIO_DESC_HINT_PATTERN =
  /\b(audiodescri[çc][ãa]o|audio\s*description|transcri[çc][ãa]o|transcript|vers[ãa]o\s+acess[íi]vel)\b/i;
const EMBEDDED_MEDIA_HOST_PATTERN =
  /(youtube\.com|youtu\.be|vimeo\.com|dailymotion\.com|player\.)/i;
const BCP47_SHORT_PATTERN = /^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i;

function collectDescribedText(element: Element, doc: Document): string {
  const raw = (element.getAttribute('aria-describedby') || '').trim();
  if (!raw) {
    return '';
  }
  return raw
    .split(/\s+/)
    .filter(Boolean)
    .map((id) => findElementByIdInRoot(element, id, doc)?.textContent || '')
    .join(' ');
}

function checkLinkedDocuments(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const el of elements) {
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }
    const tag = el.tagName.toLowerCase();

    if (tag === 'a' && el.hasAttribute('href')) {
      const href = (el.getAttribute('href') || '').trim();
      const extMatch = href.match(DOCUMENT_EXT_PATTERN);
      if (!extMatch) {
        continue;
      }
      const extUpper = extMatch[1].toUpperCase();
      const ownerDoc = el.ownerDocument || doc;
      const accessibleName = computeAccessibleName(el, ownerDoc);
      const hintText = `${accessibleName} ${el.getAttribute('title') || ''} ${collectDescribedText(el, ownerDoc)}`;
      if (FORMAT_LABELS_PATTERN.test(hintText)) {
        continue;
      }

      issueCounter.value += 1;
      issues.push({
        id: `doc-link-${issueCounter.value}`,
        ruleId: 'linked-document-missing-format-notice',
        wcagCriterion: '2.4.4 / 1.3.1 Documentos em Formatos Acessíveis',
        wcagLevel: 'A',
        category: 'screen-reader',
        severity: 'warning',
        title: `Link para documento ${extUpper} sem indicação de formato no rótulo`,
        description: `O link aponta para um arquivo .${extUpper.toLowerCase()}, mas não informa o formato ao usuário antes do download/abertura (recomendado pelo eMAG 3.8).`,
        recommendation: `Informe o formato e, se possível, o tamanho no texto do link (ex.: "Manual do Usuário (${extUpper}, 1,2 MB)") e garanta que o ${extUpper} esteja marcado/acessível (PDF/UA).`,
        selector: buildUniqueSelector(el),
        snippet: buildElementSnippet(el),
        box: getElementBoundingBox(el, win),
        elementRef: el,
      });
      continue;
    }

    if (tag === 'embed' || tag === 'object') {
      const type = (el.getAttribute('type') || '').toLowerCase();
      const src = (el.getAttribute('src') || el.getAttribute('data') || '').trim();
      const isPdfEmbed = type === 'application/pdf' || /\.pdf(?:[?#]|$)/i.test(src);
      if (!isPdfEmbed) {
        continue;
      }
      const hasFallbackText = tag === 'object' && (el.textContent || '').trim().length > 0;
      const hasAccessibleLabel = Boolean(
        computeAccessibleName(el, el.ownerDocument || doc) || hasFallbackText,
      );
      if (hasAccessibleLabel) {
        continue;
      }

      issueCounter.value += 1;
      issues.push({
        id: `doc-embed-${issueCounter.value}`,
        ruleId: 'linked-document-missing-format-notice',
        wcagCriterion: '1.1.1 / 1.3.1 Documentos em Formatos Acessíveis',
        wcagLevel: 'A',
        category: 'screen-reader',
        severity: 'warning',
        title: `Documento PDF incorporado (<${tag}>) sem título ou alternativa HTML acessível`,
        description:
          'PDFs incorporados diretamente via <embed>/<object> frequentemente são inacessíveis sem título descritivo e link alternativo em HTML ou PDF/UA.',
        recommendation:
          'Adicione title descritivo ao elemento incorporado e ofereça link alternativo acessível em HTML ou PDF marcado (PDF/UA).',
        selector: buildUniqueSelector(el),
        snippet: buildElementSnippet(el),
        box: getElementBoundingBox(el, win),
        elementRef: el,
      });
    }
  }

  return issues;
}

function checkTemporalMediaDetails(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const el of elements) {
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }
    const tag = el.tagName.toLowerCase();

    if (tag === 'iframe') {
      const src = (el.getAttribute('src') || '').trim();
      if (!EMBEDDED_MEDIA_HOST_PATTERN.test(src)) {
        continue;
      }
      const hasAutoplayParam = /[?&]autoplay=(?:1|true)\b/i.test(src);
      const hasMuteParam = /[?&](?:mute|muted)=(?:1|true)\b/i.test(src);
      if (hasAutoplayParam && !hasMuteParam) {
        issueCounter.value += 1;
        issues.push({
          id: `media-embed-autoplay-${issueCounter.value}`,
          ruleId: 'media-autoplay-extended-or-embed',
          wcagCriterion: '1.4.2 / 2.2.2 Controle de Áudio e Vídeo',
          wcagLevel: 'A',
          category: 'screen-reader',
          severity: 'error',
          title: 'Player incorporado em <iframe> com autoplay=1 sem silenciamento inicial',
          description:
            'Reprodutores incorporados iniciando automaticamente com áudio interferem em leitores de tela e consomem atenção sem consentimento.',
          recommendation:
            'Remova autoplay=1 da URL do iframe ou combine com mute=1 e controles visíveis.',
          selector: buildUniqueSelector(el),
          snippet: buildElementSnippet(el),
          box: getElementBoundingBox(el, win),
          elementRef: el,
        });
      }
      continue;
    }

    if (tag !== 'video' && tag !== 'audio') {
      continue;
    }

    const tracks = Array.from(el.querySelectorAll('track'));
    for (const track of tracks) {
      const kind = (track.getAttribute('kind') || 'subtitles').trim().toLowerCase();
      const trackSrc = (track.getAttribute('src') || '').trim();
      const srclang = (track.getAttribute('srclang') || '').trim();
      const label = (track.getAttribute('label') || '').trim();
      if (
        !trackSrc ||
        ((kind === 'captions' || kind === 'subtitles' || kind === 'descriptions') &&
          (!srclang || !BCP47_SHORT_PATTERN.test(srclang) || !label))
      ) {
        issueCounter.value += 1;
        issues.push({
          id: `media-track-${issueCounter.value}`,
          ruleId: 'media-track-invalid-or-empty',
          wcagCriterion: '1.2.2 Legendas (Pré-gravado)',
          wcagLevel: 'A',
          category: 'screen-reader',
          severity: 'error',
          title: `Faixa <track kind="${kind}"> incompleta (src, srclang ou label ausente)`,
          description:
            'Um elemento <track> sem src válido, código de idioma srclang BCP-47 ou label descritivo não é carregado corretamente pelos navegadores.',
          recommendation:
            'Defina src válido (.vtt), srclang="pt-BR" e label descritivo (ex.: "Português") em cada <track>.',
          selector: buildUniqueSelector(track),
          snippet: buildElementSnippet(track),
          box: getElementBoundingBox(el, win),
          elementRef: track,
        });
      }
    }

    const media = el as HTMLMediaElement;
    const hasAutoplay = el.hasAttribute('autoplay') || Boolean(media.autoplay);
    const isMuted = el.hasAttribute('muted') || Boolean(media.muted);
    const hasControls = el.hasAttribute('controls') || Boolean(media.controls);
    const hasLoop = el.hasAttribute('loop') || Boolean(media.loop);
    const rawDuration = Number.isFinite(media.duration)
      ? media.duration
      : parseFloat(el.getAttribute('data-duration') || '');

    if (
      hasAutoplay &&
      ((!isMuted && !Number.isNaN(rawDuration) && rawDuration > 3) || (hasLoop && !hasControls))
    ) {
      issueCounter.value += 1;
      issues.push({
        id: `media-dur-${issueCounter.value}`,
        ruleId: 'media-autoplay-extended-or-embed',
        wcagCriterion: '1.4.2 / 2.2.2 Controle de Áudio e Movimento',
        wcagLevel: 'A',
        category: 'screen-reader',
        severity: 'error',
        title: `Mídia <${tag}> com reprodução automática contínua (> 3s ou em loop) sem controle de pausa`,
        description:
          'Áudio ou vídeo automático acima de 3 segundos ou em loop contínuo sem controls impede o usuário de pausar/silenciar a reprodução.',
        recommendation:
          'Adicione o atributo controls, pause após 3 segundos ou remova autoplay/loop.',
        selector: buildUniqueSelector(el),
        snippet: buildElementSnippet(el),
        box: getElementBoundingBox(el, win),
        elementRef: el,
      });
    }

    if (tag === 'video') {
      const isDecorativeMutedLoop = isMuted && hasLoop && !hasControls;
      if (isDecorativeMutedLoop) {
        continue;
      }
      const hasDescriptionTrack = tracks.some(
        (t) => (t.getAttribute('kind') || '').trim().toLowerCase() === 'descriptions',
      );
      const ownerDoc = el.ownerDocument || doc;
      const describedText = collectDescribedText(el, ownerDoc);
      const siblingHint = `${el.parentElement?.textContent || ''} ${describedText}`;
      if (!hasDescriptionTrack && !AUDIO_DESC_HINT_PATTERN.test(siblingHint)) {
        issueCounter.value += 1;
        issues.push({
          id: `media-ad-${issueCounter.value}`,
          ruleId: 'media-audio-description-missing',
          wcagCriterion: '1.2.3 / 1.2.5 Audiodescrição (Pré-gravado)',
          wcagLevel: 'AA',
          category: 'screen-reader',
          severity: 'warning',
          title:
            'Vídeo sem faixa de audiodescrição (<track kind="descriptions">) ou alternativa textual',
          description:
            'Vídeos com informações visuais importantes precisam de audiodescrição sincronizada (1.2.5) ou alternativa textual descritiva vinculada.',
          recommendation:
            'Inclua <track kind="descriptions" src="..." srclang="pt-BR" label="Audiodescrição"> ou associe uma transcrição com descrição visual via aria-describedby.',
          selector: buildUniqueSelector(el),
          snippet: buildElementSnippet(el),
          box: getElementBoundingBox(el, win),
          elementRef: el,
        });
      }
    }
  }

  return issues;
}

/**
 * Audita links/embeds para documentos (PDF/Office — eMAG 3.8) e requisitos avançados
 * de mídia temporal (audiodescrição 1.2.3/1.2.5, faixas `<track>` e autoplay > 3s / embeds).
 */
export function analyzeDocumentAndMediaRules(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  return [
    ...checkLinkedDocuments(doc, win, elements, issueCounter),
    ...checkTemporalMediaDetails(doc, win, elements, issueCounter),
  ];
}
