import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isInsideAuditorHost,
} from '../dom/element-inspector';
import { AuditIssue, ScreenReaderCategory } from '../types/audit';

export const GENERIC_LINK_TEXTS = new Set([
  'clique aqui',
  'saiba mais',
  'leia mais',
  'ver mais',
  'acesse aqui',
  'aqui',
  'mais',
  'link',
  'detalhes',
  'click here',
  'read more',
  'learn more',
  'more',
]);

/**
 * Verifica requisitos de documento exigidos no Nível A (2.4.2 `<title>` e 3.1.1 `<html lang>`).
 */
export function checkDocumentLevelRequirements(
  doc: Document,
  win: Window,
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const htmlEl = doc.documentElement;

  if (!doc.title || !doc.title.trim()) {
    issueCounter.value += 1;
    issues.push({
      id: `sr-title-${issueCounter.value}`,
      ruleId: 'document-title-missing',
      wcagCriterion: '2.4.2 Página com Título',
      wcagLevel: 'A',
      category: 'screen-reader',
      severity: 'error',
      title: 'Página sem elemento <title> preenchido',
      description:
        'Leitores de tela anunciam o <title> ao carregar a aba. Sem ele, o usuário não identifica em qual sistema ou tela está.',
      recommendation: 'Defina um <title> descritivo e único no <head> da página.',
      selector: 'head > title',
      snippet: '<title></title>',
    });
  }

  const rawLang = (htmlEl.getAttribute('lang') || htmlEl.getAttribute('xml:lang') || '').trim();
  const isValidLangTag = /^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i.test(rawLang);
  if (!rawLang || !isValidLangTag) {
    issueCounter.value += 1;
    issues.push({
      id: `sr-lang-${issueCounter.value}`,
      ruleId: 'html-lang-missing',
      wcagCriterion: '3.1.1 Idioma da Página',
      wcagLevel: 'A',
      category: 'screen-reader',
      severity: 'error',
      title: rawLang
        ? `Atributo lang inválido no <html> ("${rawLang}")`
        : 'Elemento <html> sem atributo lang',
      description:
        'Sem o idioma definido corretamente, o sintetizador de voz do leitor de tela pode ler textos em português com pronúncia inglesa.',
      recommendation: 'Adicione lang="pt-BR" (ou o código BCP-47 correspondente) na tag <html>.',
      selector: 'html',
      snippet: `<html lang="${htmlEl.getAttribute('lang') || ''}">`,
      box: getElementBoundingBox(htmlEl, win),
      elementRef: htmlEl,
    });
  }

  return issues;
}

/**
 * Detecta IDs duplicados que quebram a associação de `<label for>`, `aria-labelledby` e `aria-describedby`.
 */
export function checkDuplicateReferencedIds(
  doc: Document,
  win: Window,
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const idCounts = new Map<string, Element[]>();

  for (const el of Array.from(doc.querySelectorAll('[id]'))) {
    if (isInsideAuditorHost(el)) {
      continue;
    }
    const idVal = el.id.trim();
    if (!idVal) {
      continue;
    }
    const list = idCounts.get(idVal) || [];
    list.push(el);
    idCounts.set(idVal, list);
  }

  const referencedIds = new Set<string>();
  for (const label of Array.from(doc.querySelectorAll('label[for]'))) {
    const targetId = (label.getAttribute('for') || '').trim();
    if (targetId) {
      referencedIds.add(targetId);
    }
  }
  for (const ariaEl of Array.from(doc.querySelectorAll('[aria-labelledby], [aria-describedby]'))) {
    const raw = `${ariaEl.getAttribute('aria-labelledby') || ''} ${ariaEl.getAttribute('aria-describedby') || ''}`;
    for (const token of raw.trim().split(/\s+/)) {
      if (token) {
        referencedIds.add(token);
      }
    }
  }

  for (const [idVal, elements] of idCounts.entries()) {
    if (elements.length <= 1 || !referencedIds.has(idVal)) {
      continue;
    }
    const duplicateTarget = elements[1];
    issueCounter.value += 1;
    issues.push({
      id: `sr-duplicate-id-${issueCounter.value}`,
      ruleId: 'duplicate-accessibility-id',
      wcagCriterion: '1.3.1 Informações e Relações',
      wcagLevel: 'A',
      category: 'screen-reader',
      severity: 'error',
      title: `ID duplicado "${idVal}" referenciado por label ou ARIA`,
      description: `Existem ${elements.length} elementos com id="${idVal}". Leitores de tela vinculam rótulos apenas à primeira ocorrência.`,
      recommendation:
        'Garanta que todo atributo id referenciado por for/aria-labelledby seja único na página.',
      selector: buildUniqueSelector(duplicateTarget),
      snippet: buildElementSnippet(duplicateTarget),
      box: getElementBoundingBox(duplicateTarget, win),
      elementRef: duplicateTarget,
    });
  }

  return issues;
}

function isFocusableCandidate(element: Element): boolean {
  const tag = element.tagName.toLowerCase();
  const tabindexAttr = element.getAttribute('tabindex');
  if (tabindexAttr !== null) {
    const parsed = parseInt(tabindexAttr.trim(), 10);
    return !Number.isNaN(parsed) && parsed >= 0;
  }
  if (tag === 'a' || tag === 'area') {
    return element.hasAttribute('href');
  }
  if (tag === 'button' || tag === 'select' || tag === 'textarea') {
    return !element.hasAttribute('disabled');
  }
  if (tag === 'input') {
    const input = element as HTMLInputElement;
    return (input.type || '').toLowerCase() !== 'hidden' && !element.hasAttribute('disabled');
  }
  return false;
}

/**
 * Sinaliza elementos alcançáveis via Tab que estão dentro de `aria-hidden="true"` (WCAG 4.1.2).
 */
export function checkFocusableAriaHiddenConflict(
  element: Element,
  win: Window,
  issueCounter: { value: number },
): AuditIssue | null {
  if (!isElementVisible(element, win) || !isFocusableCandidate(element)) {
    return null;
  }
  if (!element.closest('[aria-hidden="true"]')) {
    return null;
  }

  issueCounter.value += 1;
  return {
    id: `sr-focusable-hidden-${issueCounter.value}`,
    ruleId: 'focusable-aria-hidden',
    wcagCriterion: '4.1.2 Nome, Função e Valor',
    wcagLevel: 'A',
    category: 'screen-reader',
    severity: 'error',
    title: 'Elemento focável por teclado oculto com aria-hidden="true"',
    description:
      'O usuário de teclado consegue focar este elemento via Tab, mas ele (ou um ancestral) possui aria-hidden="true", tornando-o mudo para leitores de tela.',
    recommendation:
      'Remova aria-hidden="true" do elemento/ancestral ou remova-o da ordem de foco (tabindex="-1") se for realmente decorativo.',
    selector: buildUniqueSelector(element),
    snippet: buildElementSnippet(element),
    box: getElementBoundingBox(element, win),
    elementRef: element,
  };
}

function validateImageItem(
  element: Element,
  accessibleName: string,
  selector: string,
  snippet: string,
  box: ReturnType<typeof getElementBoundingBox>,
  issueCounter: { value: number },
): AuditIssue[] {
  const tag = element.tagName.toLowerCase();
  if (tag === 'img' && element.getAttribute('alt') === null && !accessibleName) {
    issueCounter.value += 1;
    return [
      {
        id: `sr-img-alt-${issueCounter.value}`,
        ruleId: 'img-alt-missing',
        wcagCriterion: '1.1.1 Conteúdo Não Textual',
        wcagLevel: 'A',
        category: 'screen-reader',
        severity: 'error',
        title: 'Imagem <img> sem atributo alt',
        description:
          'Sem o atributo alt, leitores de tela costumam ler o nome bruto do arquivo de imagem.',
        recommendation:
          'Adicione alt="descrição objetiva" para imagens informativas ou alt="" se for puramente decorativa.',
        selector,
        snippet,
        box,
        elementRef: element,
      },
    ];
  }
  if (tag !== 'img' && !accessibleName) {
    issueCounter.value += 1;
    return [
      {
        id: `sr-role-img-${issueCounter.value}`,
        ruleId: 'role-img-name-missing',
        wcagCriterion: '1.1.1 Conteúdo Não Textual',
        wcagLevel: 'A',
        category: 'screen-reader',
        severity: 'error',
        title: 'Elemento com função de imagem sem nome acessível',
        description:
          'Ícone SVG ou elemento role="img" não possui aria-label, aria-labelledby ou <title>.',
        recommendation:
          'Adicione aria-label descritivo ao elemento ou marque como aria-hidden="true" se for decorativo.',
        selector,
        snippet,
        box,
        elementRef: element,
      },
    ];
  }
  return [];
}

function validateLinkItem(
  element: Element,
  accessibleName: string,
  selector: string,
  snippet: string,
  box: ReturnType<typeof getElementBoundingBox>,
  issueCounter: { value: number },
): AuditIssue[] {
  if (!accessibleName) {
    issueCounter.value += 1;
    return [
      {
        id: `sr-link-name-${issueCounter.value}`,
        ruleId: 'link-name-missing',
        wcagCriterion: '2.4.4 / 4.1.2 Finalidade e Nome do Link',
        wcagLevel: 'A',
        category: 'screen-reader',
        severity: 'error',
        title: 'Link sem nome acessível',
        description:
          'Um link vazio ou contendo apenas imagem sem alt impede o leitor de tela de anunciar o destino.',
        recommendation: 'Adicione texto descritivo no link, alt na imagem interna ou aria-label.',
        selector,
        snippet,
        box,
        elementRef: element,
      },
    ];
  }

  const normalized = accessibleName.toLowerCase();
  const hasExtraDesc = element.hasAttribute('aria-describedby') || element.hasAttribute('title');
  if (GENERIC_LINK_TEXTS.has(normalized) && !hasExtraDesc) {
    issueCounter.value += 1;
    return [
      {
        id: `sr-link-generic-${issueCounter.value}`,
        ruleId: 'link-generic-text',
        wcagCriterion: '2.4.4 Finalidade do Link',
        wcagLevel: 'A',
        category: 'screen-reader',
        severity: 'error',
        title: `Texto de link genérico ("${accessibleName}")`,
        description:
          'Usuários de leitor de tela frequentemente navegam pela lista de links fora de contexto; rótulos como "clique aqui" ou "saiba mais" ficam ambíguos.',
        recommendation:
          'Reescreva o texto do link descrevendo o destino (ex.: "Baixar manual de RH") ou complemente com aria-label.',
        selector,
        snippet,
        box,
        elementRef: element,
      },
    ];
  }
  return [];
}

function validateHeadingItem(
  element: Element,
  accessibleName: string,
  headingLevel: number | undefined,
  previousHeadingLevel: { value: number | null },
  selector: string,
  snippet: string,
  box: ReturnType<typeof getElementBoundingBox>,
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const tag = element.tagName.toLowerCase();

  if (!accessibleName) {
    issueCounter.value += 1;
    issues.push({
      id: `sr-heading-empty-${issueCounter.value}`,
      ruleId: 'heading-empty',
      wcagCriterion: '1.3.1 Informações e Relações',
      wcagLevel: 'A',
      category: 'screen-reader',
      severity: 'error',
      title: `Cabeçalho <${tag}> vazio`,
      description:
        'Cabeçalhos vazios criam paradas inúteis na navegação por títulos do leitor de tela.',
      recommendation: 'Preencha o título da seção ou remova a tag de cabeçalho vazia.',
      selector,
      snippet,
      box,
      elementRef: element,
    });
  }

  if (
    headingLevel !== undefined &&
    previousHeadingLevel.value !== null &&
    headingLevel > previousHeadingLevel.value + 1
  ) {
    issueCounter.value += 1;
    issues.push({
      id: `sr-heading-skip-${issueCounter.value}`,
      ruleId: 'heading-order-skip',
      wcagCriterion: '1.3.1 Informações e Relações',
      wcagLevel: 'A',
      category: 'screen-reader',
      severity: 'warning',
      title: `Salto na hierarquia de cabeçalhos (h${previousHeadingLevel.value} para h${headingLevel})`,
      description: `O cabeçalho "${accessibleName.slice(0, 40)}" pula níveis na estrutura de tópicos usada por leitores de tela.`,
      recommendation: `Utilize <h${previousHeadingLevel.value + 1}> para manter a hierarquia lógica sem saltar níveis.`,
      selector,
      snippet,
      box,
      elementRef: element,
    });
  }

  if (headingLevel !== undefined) {
    previousHeadingLevel.value = headingLevel;
  }
  return issues;
}

/**
 * Executa regras de acessibilidade WCAG Nível A específicas para cada categoria de componente de leitor de tela.
 */
export function validateScreenReaderItem(
  element: Element,
  category: ScreenReaderCategory,
  role: string,
  accessibleName: string,
  headingLevel: number | undefined,
  previousHeadingLevel: { value: number | null },
  win: Window,
  selector: string,
  snippet: string,
  issueCounter: { value: number },
): AuditIssue[] {
  const box = getElementBoundingBox(element, win);
  const tag = element.tagName.toLowerCase();

  if (category === 'image') {
    return validateImageItem(element, accessibleName, selector, snippet, box, issueCounter);
  }
  if (category === 'link') {
    return validateLinkItem(element, accessibleName, selector, snippet, box, issueCounter);
  }
  if (category === 'heading') {
    return validateHeadingItem(
      element,
      accessibleName,
      headingLevel,
      previousHeadingLevel,
      selector,
      snippet,
      box,
      issueCounter,
    );
  }
  if (category === 'form-control' && !accessibleName) {
    const placeholder = element.getAttribute('placeholder');
    const placeholderNote = placeholder
      ? ` Apenas placeholder="${placeholder}" foi encontrado, mas placeholders somem ao digitar e não substituem <label>.`
      : '';
    issueCounter.value += 1;
    return [
      {
        id: `sr-input-label-${issueCounter.value}`,
        ruleId: 'form-control-label-missing',
        wcagCriterion: '1.3.1 / 3.3.2 / 4.1.2 Rótulo de Campo',
        wcagLevel: 'A',
        category: 'screen-reader',
        severity: 'error',
        title: `Campo de formulário (${role}) sem rótulo acessível`,
        description: `O leitor de tela anuncia o campo sem explicar o que deve ser preenchido.${placeholderNote}`,
        recommendation:
          'Associe um <label for="id"> visível ou defina aria-label / aria-labelledby.',
        selector,
        snippet,
        box,
        elementRef: element,
      },
    ];
  }
  if (category === 'button' && !accessibleName) {
    issueCounter.value += 1;
    return [
      {
        id: `sr-button-name-${issueCounter.value}`,
        ruleId: 'button-name-missing',
        wcagCriterion: '4.1.2 Nome, Função e Valor',
        wcagLevel: 'A',
        category: 'screen-reader',
        severity: 'error',
        title: 'Botão sem texto ou nome acessível',
        description:
          'Botões compostos apenas por ícone (ex.: <i> ou <svg>) sem aria-label são lidos apenas como "botão".',
        recommendation:
          'Adicione texto visível, span.sr-only ou aria-label descrevendo a ação do botão.',
        selector,
        snippet,
        box,
        elementRef: element,
      },
    ];
  }
  if (category === 'table' && tag === 'table') {
    const hasHeaders = Boolean(
      element.querySelector('th, [role="columnheader"], [role="rowheader"]'),
    );
    const hasDataCells = Boolean(element.querySelector('td'));
    if (hasDataCells && !hasHeaders) {
      issueCounter.value += 1;
      return [
        {
          id: `sr-table-headers-${issueCounter.value}`,
          ruleId: 'table-missing-headers',
          wcagCriterion: '1.3.1 Informações e Relações',
          wcagLevel: 'A',
          category: 'screen-reader',
          severity: 'error',
          title: 'Tabela de dados sem células de cabeçalho <th>',
          description:
            'Sem elementos <th>, leitores de tela não conseguem associar os valores das células às suas colunas/linhas.',
          recommendation:
            'Use <th scope="col"> ou <th scope="row"> nos cabeçalhos, ou role="presentation" se a tabela for apenas layout.',
          selector,
          snippet,
          box,
          elementRef: element,
        },
      ];
    }
  }
  return [];
}
