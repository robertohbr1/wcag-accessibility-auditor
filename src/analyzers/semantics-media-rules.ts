import { computeAccessibleRole } from '../dom/accessible-name';
import { findElementByIdInRoot } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isHiddenFromScreenReader,
  resolveAuthorAccessibleName,
} from '../dom/element-inspector';
import { AuditIssue } from '../types/audit';

function checkViewportZoomDisabled(
  doc: Document,
  win: Window,
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const metas = Array.from(doc.querySelectorAll('meta[name="viewport" i]'));

  for (const meta of metas) {
    const content = meta.getAttribute('content') || '';
    const directives = content.split(/[,;]/).map((part) => part.trim().toLowerCase());
    let blocksZoom = false;

    for (const directive of directives) {
      const [rawKey, rawVal] = directive.split('=').map((s) => (s || '').trim());
      if (rawKey === 'user-scalable' && (rawVal === 'no' || rawVal === '0')) {
        blocksZoom = true;
      }
      if (rawKey === 'maximum-scale') {
        const scale = parseFloat(rawVal);
        if (!Number.isNaN(scale) && scale < 2) {
          blocksZoom = true;
        }
      }
    }

    if (!blocksZoom) {
      continue;
    }

    issueCounter.value += 1;
    issues.push({
      id: `sem-viewport-${issueCounter.value}`,
      ruleId: 'viewport-zoom-disabled',
      wcagCriterion: '1.4.4 Redimensionar Texto',
      wcagLevel: 'AA',
      category: 'screen-reader',
      severity: 'error',
      title: 'Meta viewport impede zoom pelo usuário',
      description: `A diretiva "${content}" bloqueia ou restringe ampliação abaixo de 200% em dispositivos móveis e navegadores.`,
      recommendation:
        'Remova user-scalable=no e evite maximum-scale menor que 2 (use apenas width=device-width, initial-scale=1).',
      selector: buildUniqueSelector(meta),
      snippet: `<meta name="viewport" content="${content}">`,
      box: getElementBoundingBox(meta, win),
      elementRef: meta,
    });
  }

  return issues;
}

function checkIframeTitles(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (el.tagName.toLowerCase() !== 'iframe') {
      continue;
    }
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }
    if (resolveAuthorAccessibleName(el, doc)) {
      continue;
    }
    issueCounter.value += 1;
    issues.push({
      id: `sem-iframe-${issueCounter.value}`,
      ruleId: 'iframe-title-missing',
      wcagCriterion: '4.1.2 / 2.4.1 Título de Iframe',
      wcagLevel: 'A',
      category: 'screen-reader',
      severity: 'error',
      title: 'Elemento <iframe> sem atributo title ou nome acessível',
      description:
        'Leitores de tela anunciam iframes pelo seu title; sem ele, o usuário não sabe qual conteúdo incorporado será aberto.',
      recommendation:
        'Adicione um atributo title descritivo ao <iframe> (ex.: title="Mapa de unidades").',
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box: getElementBoundingBox(el, win),
      elementRef: el,
    });
  }
  return issues;
}

function checkMediaCaptionsAndTranscripts(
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

    if (tag === 'video') {
      const hasCaptionTrack = Array.from(el.querySelectorAll('track')).some((track) => {
        const kind = (track.getAttribute('kind') || '').trim().toLowerCase();
        return kind === 'captions' || kind === 'subtitles';
      });
      if (hasCaptionTrack) {
        continue;
      }
      issueCounter.value += 1;
      issues.push({
        id: `sem-media-${issueCounter.value}`,
        ruleId: 'media-captions-missing',
        wcagCriterion: '1.2.2 Legendas (Pré-gravado)',
        wcagLevel: 'A',
        category: 'screen-reader',
        severity: 'warning',
        title: 'Elemento <video> sem faixa de legendas (<track kind="captions">)',
        description:
          'Vídeos sem legendas sincronizadas impedem o acesso por pessoas surdas ou com deficiência auditiva.',
        recommendation:
          'Adicione <track kind="captions" src="..." srclang="pt-BR"> dentro do <video>.',
        selector: buildUniqueSelector(el),
        snippet: buildElementSnippet(el),
        box: getElementBoundingBox(el, win),
        elementRef: el,
      });
      continue;
    }

    if (!el.hasAttribute('aria-describedby')) {
      issueCounter.value += 1;
      issues.push({
        id: `sem-media-${issueCounter.value}`,
        ruleId: 'media-captions-missing',
        wcagCriterion: '1.2.1 Apenas Áudio e Apenas Vídeo',
        wcagLevel: 'A',
        category: 'screen-reader',
        severity: 'warning',
        title: 'Elemento <audio> sem transcrição textual vinculada',
        description:
          'Conteúdos em áudio precisam de transcrição textual acessível próxima ao reprodutor e associada via aria-describedby.',
        recommendation:
          'Disponibilize a transcrição em texto na página e associe o bloco usando aria-describedby.',
        selector: buildUniqueSelector(el),
        snippet: buildElementSnippet(el),
        box: getElementBoundingBox(el, win),
        elementRef: el,
      });
    }
  }
  return issues;
}

function isControlGroupedAccessibly(control: Element, doc: Document): boolean {
  const fieldset = control.closest('fieldset');
  if (fieldset) {
    const legend = fieldset.querySelector(':scope > legend');
    if (legend && (legend.textContent || '').trim()) {
      return true;
    }
  }
  const ariaGroup = control.closest('[role="group"], [role="radiogroup"]');
  return Boolean(ariaGroup && resolveAuthorAccessibleName(ariaGroup, doc));
}

function checkRadioCheckboxGroups(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const groups = new Map<string, Element[]>();
  const forms = Array.from(doc.forms || []);

  for (const el of elements) {
    if (el.tagName.toLowerCase() !== 'input') {
      continue;
    }
    const input = el as HTMLInputElement;
    const type = (input.type || '').toLowerCase();
    const name = (input.getAttribute('name') || '').trim();
    if ((type !== 'radio' && type !== 'checkbox') || !name) {
      continue;
    }
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }

    const parentForm = el.closest('form');
    const formIdx = parentForm ? forms.indexOf(parentForm) : -1;
    const key = `${formIdx}::${type}::${name}`;
    const list = groups.get(key) || [];
    list.push(el);
    groups.set(key, list);
  }

  const issues: AuditIssue[] = [];
  for (const members of groups.values()) {
    if (members.length < 2) {
      continue;
    }
    if (members.every((member) => isControlGroupedAccessibly(member, doc))) {
      continue;
    }
    const first = members[0];
    issueCounter.value += 1;
    issues.push({
      id: `sem-group-${issueCounter.value}`,
      ruleId: 'radio-checkbox-group-missing-fieldset',
      wcagCriterion: '1.3.1 / 3.3.2 Agrupamento de Opções',
      wcagLevel: 'A',
      category: 'screen-reader',
      severity: 'warning',
      title: `Grupo de opções (${members.length}×) sem <fieldset> e <legend>`,
      description:
        'Grupos de radio/checkbox sem <fieldset> + <legend> (ou role="radiogroup"/"group" rotulado) fazem o leitor anunciar opções sem a pergunta principal.',
      recommendation:
        'Envolva o grupo em <fieldset> com <legend> descrevendo a pergunta comum às opções.',
      selector: buildUniqueSelector(first),
      snippet: buildElementSnippet(first),
      box: getElementBoundingBox(first, win),
      elementRef: first,
    });
  }
  return issues;
}

function checkAriaInvalidErrorMessages(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if ((el.getAttribute('aria-invalid') || '').trim().toLowerCase() !== 'true') {
      continue;
    }
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }

    const rawIds = `${el.getAttribute('aria-errormessage') || ''} ${el.getAttribute('aria-describedby') || ''}`;
    const tokens = rawIds.trim().split(/\s+/).filter(Boolean);
    const hasLinkedMessage = tokens.some((id) => {
      const target = findElementByIdInRoot(el, id, doc);
      return Boolean(target && (target.textContent || '').trim());
    });

    if (hasLinkedMessage) {
      continue;
    }
    issueCounter.value += 1;
    issues.push({
      id: `sem-invalid-${issueCounter.value}`,
      ruleId: 'aria-invalid-missing-error-message',
      wcagCriterion: '3.3.1 Identificação de Erro',
      wcagLevel: 'A',
      category: 'screen-reader',
      severity: 'error',
      title: 'Campo com aria-invalid="true" sem mensagem de erro associada',
      description:
        'Campos marcados como inválidos precisam apontar para uma explicação textual via aria-describedby ou aria-errormessage.',
      recommendation:
        'Exiba a mensagem de erro no DOM e associe seu id usando aria-describedby (ou aria-errormessage).',
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box: getElementBoundingBox(el, win),
      elementRef: el,
    });
  }
  return issues;
}

function validateUniqueLandmarkLabels(
  groupList: Element[],
  groupLabel: string,
  doc: Document,
  win: Window,
  issueCounter: { value: number },
): AuditIssue[] {
  if (groupList.length < 2) {
    return [];
  }
  const issues: AuditIssue[] = [];
  const labelCounts = new Map<string, number>();
  const names = groupList.map((el) =>
    resolveAuthorAccessibleName(el, el.ownerDocument || doc).toLowerCase(),
  );

  for (const name of names) {
    if (name) {
      labelCounts.set(name, (labelCounts.get(name) || 0) + 1);
    }
  }

  groupList.forEach((el, idx) => {
    const name = names[idx];
    if (name && (labelCounts.get(name) || 0) === 1) {
      return;
    }
    issueCounter.value += 1;
    issues.push({
      id: `sem-landmark-label-${issueCounter.value}`,
      ruleId: 'duplicate-landmark-missing-label',
      wcagCriterion: '1.3.1 Informações e Relações',
      wcagLevel: 'A',
      category: 'screen-reader',
      severity: 'warning',
      title: `Múltiplas regiões de ${groupLabel} sem rótulo único`,
      description:
        'Quando há duas ou mais regiões do mesmo tipo, leitores de tela não conseguem diferenciá-las sem aria-label ou aria-labelledby distintos.',
      recommendation:
        'Adicione aria-label descritivo e único em cada região (ex.: aria-label="Menu principal" e aria-label="Rodapé").',
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box: getElementBoundingBox(el, win),
      elementRef: el,
    });
  });

  return issues;
}

function countDirectTextChars(element: Element): number {
  let count = 0;
  for (const child of Array.from(element.childNodes)) {
    if (child.nodeType === 3 && child.textContent) {
      count += child.textContent.trim().length;
    }
  }
  return count;
}

function checkLandmarksAndHeadingOne(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
  isScoped = false,
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const mains: Element[] = [];
  const navs: Element[] = [];
  const asides: Element[] = [];
  let hasH1 = false;
  let structuralCount = 0;
  let totalVisibleTextChars = 0;

  for (const el of elements) {
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }
    const tag = el.tagName.toLowerCase();
    const role = computeAccessibleRole(el);
    totalVisibleTextChars += countDirectTextChars(el);

    if (role === 'main') {
      mains.push(el);
    } else if (role === 'navigation') {
      navs.push(el);
    } else if (role === 'complementary') {
      asides.push(el);
    }

    if (tag === 'h1' || (role === 'heading' && el.getAttribute('aria-level') === '1')) {
      hasH1 = true;
    }
    if (['main', 'nav', 'form', 'table', 'a', 'button', 'input'].includes(tag)) {
      structuralCount += 1;
    }
  }

  for (const extraMain of mains.slice(1)) {
    issueCounter.value += 1;
    issues.push({
      id: `sem-main-dup-${issueCounter.value}`,
      ruleId: 'multiple-main-landmarks',
      wcagCriterion: '1.3.1 Informações e Relações',
      wcagLevel: 'A',
      category: 'screen-reader',
      severity: 'error',
      title: 'Múltiplas regiões <main> visíveis na mesma página',
      description:
        'Deve haver apenas uma região <main> (ou role="main") visível para identificar o conteúdo principal.',
      recommendation:
        'Mantenha apenas um <main> principal e use <section> ou <div> nos demais blocos.',
      selector: buildUniqueSelector(extraMain),
      snippet: buildElementSnippet(extraMain),
      box: getElementBoundingBox(extraMain, win),
      elementRef: extraMain,
    });
  }

  issues.push(
    ...validateUniqueLandmarkLabels(navs, 'navegação (<nav>)', doc, win, issueCounter),
    ...validateUniqueLandmarkLabels(asides, 'complementar (<aside>)', doc, win, issueCounter),
  );

  if (!isScoped && !hasH1 && (totalVisibleTextChars >= 20 || structuralCount >= 2)) {
    const anchor = doc.body || doc.documentElement;
    issueCounter.value += 1;
    issues.push({
      id: `sem-h1-${issueCounter.value}`,
      ruleId: 'page-missing-h1',
      wcagCriterion: '1.3.1 Informações e Relações',
      wcagLevel: 'A',
      category: 'screen-reader',
      severity: 'warning',
      title: 'Página sem cabeçalho principal <h1>',
      description:
        'A ausência de um <h1> visível dificulta a identificação imediata do tema principal na navegação por cabeçalhos.',
      recommendation: 'Adicione um <h1> único no topo do conteúdo principal descrevendo a tela.',
      selector: buildUniqueSelector(anchor),
      snippet: buildElementSnippet(anchor),
      box: getElementBoundingBox(anchor, win),
      elementRef: anchor,
    });
  }

  return issues;
}

/**
 * Avalia regras semânticas, de formulários e multimídia (viewport, iframe, vídeo/áudio,
 * fieldsets de opções, aria-invalid, landmarks e <h1>).
 */
export function analyzeSemanticsAndMediaRules(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
  isScoped = false,
): AuditIssue[] {
  return [
    ...(isScoped ? [] : checkViewportZoomDisabled(doc, win, issueCounter)),
    ...checkIframeTitles(doc, win, elements, issueCounter),
    ...checkMediaCaptionsAndTranscripts(win, elements, issueCounter),
    ...checkRadioCheckboxGroups(doc, win, elements, issueCounter),
    ...checkAriaInvalidErrorMessages(doc, win, elements, issueCounter),
    ...checkLandmarksAndHeadingOne(doc, win, elements, issueCounter, isScoped),
  ];
}
