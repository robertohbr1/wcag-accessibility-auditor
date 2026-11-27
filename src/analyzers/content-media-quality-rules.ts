import { computeAccessibleName } from '../dom/accessible-name';
import { findElementByIdInRoot } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isHiddenFromScreenReader,
} from '../dom/element-inspector';
import { AuditIssue, AuditRunOptions } from '../types/audit';
import { GENERIC_LINK_TEXTS } from './screen-reader-rules';

const ALT_FILENAME_PATTERN = /\.(png|jpe?g|gif|webp|svg|bmp|ico|avif)$/i;
const ALT_CAMERA_NAME_PATTERN = /^(img|dsc|photo|foto|image|screenshot|captura)[-_ ]?\d+/i;
const ALT_REDUNDANT_PREFIX_PATTERN =
  /^(imagem|foto|fotografia|ilustra[cç][aã]o|gr[aá]fico|ícone|icone|image|picture|photo|graphic|icon)\s+(de|da|do|das|dos|of)\b/i;
const NEW_WINDOW_HINT_PATTERN = /(nova aba|nova janela|new tab|new window|abre em|extern[oa])/i;

function checkMediaAutoplay(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of elements) {
    const tag = el.tagName.toLowerCase();
    if (tag !== 'video' && tag !== 'audio') {
      continue;
    }
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }
    const hasAutoplay = el.hasAttribute('autoplay') || Boolean((el as HTMLMediaElement).autoplay);
    if (!hasAutoplay) {
      continue;
    }
    const isMuted = el.hasAttribute('muted') || Boolean((el as HTMLMediaElement).muted);
    if (isMuted) {
      continue;
    }

    issueCounter.value += 1;
    issues.push({
      id: `media-autoplay-${issueCounter.value}`,
      ruleId: 'media-autoplay-without-control',
      wcagCriterion: '1.4.2 / 2.2.2 Controle de Áudio e Movimento',
      wcagLevel: 'A',
      category: 'screen-reader',
      severity: 'error',
      title: `Elemento <${tag}> com autoplay sem muted`,
      description:
        'Áudio ou vídeo reproduzido automaticamente com som interfere na leitura do leitor de tela e dificulta a compreensão.',
      recommendation:
        'Remova autoplay ou adicione muted e controls para permitir que o usuário pause ou silencie a mídia.',
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box: getElementBoundingBox(el, win),
      elementRef: el,
    });
  }
  return issues;
}

function checkMetaRefreshAndObsoleteTags(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
  options?: AuditRunOptions,
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  if (!options?.scopeRoot) {
    for (const meta of Array.from(doc.querySelectorAll('meta[http-equiv="refresh" i]'))) {
      const content = (meta.getAttribute('content') || '').trim();
      const delayMatch = content.match(/^(\d+(?:\.\d+)?)/);
      if (!delayMatch) {
        continue;
      }
      const delay = parseFloat(delayMatch[1]);
      const hasRedirect = /url\s*=/i.test(content);
      if (delay <= 0 && !hasRedirect) {
        continue;
      }

      issueCounter.value += 1;
      issues.push({
        id: `meta-refresh-${issueCounter.value}`,
        ruleId: 'meta-refresh-or-obsolete-motion',
        wcagCriterion: '2.2.1 / 2.2.2 Tempo Ajustável e Pausar/Parar',
        wcagLevel: 'A',
        category: 'screen-reader',
        severity: delay > 0 ? 'error' : 'warning',
        title:
          delay > 0
            ? `Meta refresh automático após ${delay}s`
            : 'Meta refresh com redirecionamento imediato',
        description:
          'Atualizações ou redirecionamentos via <meta http-equiv="refresh"> tiram o controle de tempo do usuário e desorientam tecnologias assistivas.',
        recommendation:
          'Remova <meta http-equiv="refresh"> e use redirecionamento HTTP no servidor ou aviso com controle de extensão de tempo.',
        selector: buildUniqueSelector(meta),
        snippet: `<meta http-equiv="refresh" content="${content}">`,
        box: getElementBoundingBox(meta, win),
        elementRef: meta,
      });
    }
  }

  for (const el of elements) {
    const tag = el.tagName.toLowerCase();
    if (tag !== 'marquee' && tag !== 'blink') {
      continue;
    }
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }
    issueCounter.value += 1;
    issues.push({
      id: `obsolete-motion-${issueCounter.value}`,
      ruleId: 'meta-refresh-or-obsolete-motion',
      wcagCriterion: '2.2.2 Pausar, Parar, Ocultar',
      wcagLevel: 'A',
      category: 'screen-reader',
      severity: 'error',
      title: `Tag obsoleta <${tag}> cria movimento contínuo sem pausa`,
      description: `O elemento <${tag}> movimenta ou pisca texto continuamente sem mecanismo para pausar ou parar.`,
      recommendation: `Substitua <${tag}> por texto estático ou componente com botão explícito de pausa.`,
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box: getElementBoundingBox(el, win),
      elementRef: el,
    });
  }

  return issues;
}

function classifySuspectAlt(altText: string): string | null {
  if (ALT_FILENAME_PATTERN.test(altText) || ALT_CAMERA_NAME_PATTERN.test(altText)) {
    return 'O atributo alt parece ser um nome de arquivo em vez de uma descrição significativa.';
  }
  if (ALT_REDUNDANT_PREFIX_PATTERN.test(altText)) {
    return 'O atributo alt começa com prefixo redundante ("imagem de...", "foto de..."); o leitor de tela já anuncia que é uma imagem.';
  }
  if (altText.length > 150) {
    return `O atributo alt possui ${altText.length} caracteres; textos alternativos extensos prejudicam a leitura fluida.`;
  }
  return null;
}

function checkImageAltQuality(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (el.tagName.toLowerCase() !== 'img') {
      continue;
    }
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }
    const rawAlt = el.getAttribute('alt');
    if (rawAlt === null) {
      continue;
    }
    const trimmed = rawAlt.replace(/\s+/g, ' ').trim();
    if (!trimmed) {
      continue;
    }
    const reason = classifySuspectAlt(trimmed);
    if (!reason) {
      continue;
    }

    issueCounter.value += 1;
    issues.push({
      id: `img-alt-quality-${issueCounter.value}`,
      ruleId: 'img-alt-quality-suspect',
      wcagCriterion: '1.1.1 Conteúdo Não Textual',
      wcagLevel: 'A',
      category: 'screen-reader',
      severity: 'warning',
      title: 'Qualidade suspeita no texto alternativo (alt) da imagem',
      description: `${reason} Valor atual: "${trimmed.slice(0, 60)}".`,
      recommendation:
        'Descreva de forma concisa a informação transmitida pela imagem, sem prefixos como "imagem de" ou nomes de arquivo.',
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box: getElementBoundingBox(el, win),
      elementRef: el,
    });
  }
  return issues;
}

function normalizeLinkDestination(rawHref: string, doc: Document): string {
  const base = doc.baseURI || doc.URL || 'https://local.audit/';
  try {
    return new URL(rawHref, base).href;
  } catch {
    return rawHref;
  }
}

function collectDescribedByText(element: Element, doc: Document): string {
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

function checkLinkQualityRules(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const groupsByText = new Map<
    string,
    Array<{ el: Element; displayText: string; destination: string }>
  >();

  for (const el of elements) {
    if (el.tagName.toLowerCase() !== 'a' || !el.hasAttribute('href')) {
      continue;
    }
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }

    const ownerDoc = el.ownerDocument || doc;
    const accessibleName = computeAccessibleName(el, ownerDoc);
    const rawHref = (el.getAttribute('href') || '').trim();

    if (el.getAttribute('target') === '_blank') {
      const combinedHint = `${accessibleName} ${el.getAttribute('title') || ''} ${collectDescribedByText(el, ownerDoc)}`;
      if (!NEW_WINDOW_HINT_PATTERN.test(combinedHint)) {
        issueCounter.value += 1;
        issues.push({
          id: `link-new-tab-${issueCounter.value}`,
          ruleId: 'link-new-window-without-warning',
          wcagCriterion: '3.2.5 / 2.4.4 Abertura em Nova Aba',
          wcagLevel: 'AA',
          category: 'screen-reader',
          severity: 'warning',
          title: 'Link com target="_blank" sem indicação de nova aba',
          description:
            'Abrir uma nova aba inesperadamente desorienta usuários de leitores de tela e pessoas com baixa visão.',
          recommendation:
            'Informe "(abre em nova aba)" no texto do link, aria-label ou texto sr-only vinculado.',
          selector: buildUniqueSelector(el),
          snippet: buildElementSnippet(el),
          box: getElementBoundingBox(el, win),
          elementRef: el,
        });
      }
    }

    const normalizedText = accessibleName.replace(/\s+/g, ' ').trim().toLowerCase();
    if (
      normalizedText.length < 2 ||
      GENERIC_LINK_TEXTS.has(normalizedText) ||
      !rawHref ||
      rawHref === '#' ||
      /^javascript:/i.test(rawHref)
    ) {
      continue;
    }

    const destination = normalizeLinkDestination(rawHref, ownerDoc);
    const list = groupsByText.get(normalizedText) || [];
    list.push({ el, displayText: accessibleName, destination });
    groupsByText.set(normalizedText, list);
  }

  for (const entries of groupsByText.values()) {
    const distinctDestinations = new Set(entries.map((entry) => entry.destination));
    if (distinctDestinations.size < 2) {
      continue;
    }
    for (const entry of entries) {
      issueCounter.value += 1;
      issues.push({
        id: `link-dup-text-${issueCounter.value}`,
        ruleId: 'link-same-text-different-href',
        wcagCriterion: '2.4.4 Finalidade do Link',
        wcagLevel: 'A',
        category: 'screen-reader',
        severity: 'warning',
        title: `Texto de link repetido ("${entry.displayText}") aponta para destinos diferentes`,
        description: `Existem ${entries.length} links com o mesmo rótulo apontando para ${distinctDestinations.size} URLs distintas.`,
        recommendation:
          'Diferencie o texto ou aria-label de cada link para deixar claro o destino específico de cada um.',
        selector: buildUniqueSelector(entry.el),
        snippet: buildElementSnippet(entry.el),
        box: getElementBoundingBox(entry.el, win),
        elementRef: entry.el,
      });
    }
  }

  return issues;
}

/**
 * Avalia controles de mídia/movimento (1.4.2, 2.2.1, 2.2.2), qualidade de alt (1.1.1)
 * e ambiguidade ou abertura em nova aba de links (2.4.4, 3.2.5).
 */
export function analyzeContentAndMediaQualityRules(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
  options?: AuditRunOptions,
): AuditIssue[] {
  return [
    ...checkMediaAutoplay(win, elements, issueCounter),
    ...checkMetaRefreshAndObsoleteTags(doc, win, elements, issueCounter, options),
    ...checkImageAltQuality(win, elements, issueCounter),
    ...checkLinkQualityRules(doc, win, elements, issueCounter),
  ];
}
