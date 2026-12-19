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
import { COMPLEX_EXPRESSION_REPLACEMENTS } from './plain-language-lexicon';

const NEW_WINDOW_WARN_RE = /(?:nova\s+janela|nova\s+aba|new\s+window|new\s+tab|externo|external)/i;
const META_REFRESH_RE = /^\s*(\d+)\s*(?:;|,)/;
const GLOSSARY_LINK_RE = /(?:gloss[aá]rio|glossary|dicion[aá]rio|significado\s+dos\s+termos)/i;
const GENERIC_LINK_ONLY_RE =
  /^(?:saiba\s+mais|leia\s+mais|ver\s+mais|clique\s+aqui|acesse|aqui|detalhes|mais|read\s+more|learn\s+more|click\s+here|details|more|view)[.!]?$/i;
const COMPLEX_FIELD_RE =
  /\b(?:protocolo|processo|renavam|pis|pasep|nit|cnpj|ie|inscri[cç][aã]o\s+estadual|codigo\s+de\s+barras|c[oó]digo\s+verificador|cei|cno|caepf|nire|cbo|cfop|ncm)\b/i;
const REAUTH_HINT_RE =
  /\b(?:sess[aã]o\s+expirada|reautenticar|fa[cç]a\s+login\s+novamente|entre\s+novamente|session\s+expired|re-?authenticate|sign\s+in\s+again)\b/i;
const PRESERVE_DATA_HINT_RE =
  /\b(?:dados\s+preservados|rascunho\s+salvo|salvo\s+automaticamente|mantidos|continuar\s+de\s+onde\s+parou|data\s+preserved|draft\s+saved|autosave)\b/i;

function makeAaaIssue(
  id: string,
  ruleId: string,
  wcagCriterion: string,
  category: 'keyboard' | 'screen-reader' | 'plain-language',
  title: string,
  description: string,
  recommendation: string,
  element: Element,
  win: Window,
): AuditIssue {
  return {
    id,
    ruleId,
    wcagCriterion,
    wcagLevel: 'AAA',
    category,
    severity: 'warning',
    title,
    description,
    recommendation,
    selector: buildUniqueSelector(element),
    snippet: buildElementSnippet(element),
    box: getElementBoundingBox(element, win),
    elementRef: element,
  };
}

function checkContextChangeOnRequestAaa(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const meta of Array.from(doc.querySelectorAll('meta[http-equiv="refresh" i]'))) {
    const content = meta.getAttribute('content') || '';
    if (META_REFRESH_RE.test(content)) {
      issueCounter.value += 1;
      issues.push(
        makeAaaIssue(
          `aaa-cor-meta-${issueCounter.value}`,
          'context-change-on-request-aaa',
          '3.2.5 Alteração mediante Solicitação',
          'keyboard',
          'Redirecionamento ou atualização automática via meta refresh (3.2.5 AAA)',
          'Mudanças de contexto iniciadas automaticamente violam o nível AAA quando não foram explicitamente solicitadas pelo usuário.',
          'Remova <meta http-equiv="refresh"> e ofereça botão ou link para atualizar/redirecionar sob demanda.',
          meta,
          win,
        ),
      );
    }
  }

  for (const el of elements) {
    if (el.tagName.toLowerCase() !== 'a' || !isElementVisible(el, win)) {
      continue;
    }
    const target = (el.getAttribute('target') || '').toLowerCase();
    if (target !== '_blank') {
      continue;
    }
    const accName = computeAccessibleName(el, el.ownerDocument || doc);
    if (NEW_WINDOW_WARN_RE.test(accName)) {
      continue;
    }
    issueCounter.value += 1;
    issues.push(
      makeAaaIssue(
        `aaa-cor-blank-${issueCounter.value}`,
        'context-change-on-request-aaa',
        '3.2.5 Alteração mediante Solicitação',
        'keyboard',
        'Link abre em nova janela/aba sem aviso prévio (3.2.5 AAA)',
        `O link "${accName || el.getAttribute('href') || ''}" usa target="_blank" sem indicar a mudança de contexto ao usuário.`,
        'Evite target="_blank" quando desnecessário ou inclua aviso claro como "(abre em nova aba)" no texto acessível.',
        el,
        win,
      ),
    );
  }

  return issues;
}

function checkUnusualWordsWithoutGlossaryAaa(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const hasGlossary =
    Boolean(doc.querySelector('dfn, dl')) ||
    Array.from(doc.querySelectorAll('a[href]')).some((a) =>
      GLOSSARY_LINK_RE.test(`${a.textContent || ''} ${a.getAttribute('href') || ''}`),
    );
  if (hasGlossary) {
    return [];
  }

  const jargonRules = COMPLEX_EXPRESSION_REPLACEMENTS.filter(
    (entry) =>
      entry.category === 'jargon' ||
      entry.category === 'bureaucracy' ||
      entry.category === 'technical',
  );
  const foundTerms = new Set<string>();
  let sampleEl: Element | null = null;

  for (const el of elements) {
    const tag = el.tagName.toLowerCase();
    if (tag !== 'p' && tag !== 'li' && tag !== 'td') {
      continue;
    }
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }
    const text = (el.textContent || '').trim();
    if (!text) {
      continue;
    }
    for (const rule of jargonRules) {
      rule.pattern.lastIndex = 0;
      if (rule.pattern.test(text)) {
        foundTerms.add(rule.label);
        if (!sampleEl) {
          sampleEl = el;
        }
      }
    }
    if (foundTerms.size >= 5) {
      break;
    }
  }

  if (foundTerms.size === 0 || !sampleEl) {
    return [];
  }

  issueCounter.value += 1;
  return [
    makeAaaIssue(
      `aaa-glossary-${issueCounter.value}`,
      'unusual-words-without-glossary-aaa',
      '3.1.3 Palavras Incomuns',
      'plain-language',
      `Termos técnicos/jurídicos sem glossário ou definição (<dfn>/<dl>): ${Array.from(foundTerms).slice(0, 4).join(', ')}`,
      'No nível AAA, palavras incomuns, jargões técnicos ou juridiquês devem possuir mecanismo de definição (glossário, <dfn> ou lista <dl>).',
      'Adicione um link para glossário, utilize <dfn> ou explique os termos em linguagem simples no próprio texto.',
      sampleEl,
      win,
    ),
  ];
}

function checkContextualHelpAaa(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const el of elements) {
    const tag = el.tagName.toLowerCase();
    if (tag !== 'input' && tag !== 'textarea' && tag !== 'select') {
      continue;
    }
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }
    const ownerDoc = el.ownerDocument || doc;
    const label = computeAccessibleName(el, ownerDoc);
    const identity = `${label} ${el.getAttribute('name') || ''} ${el.id}`;
    if (!COMPLEX_FIELD_RE.test(identity)) {
      continue;
    }
    const describedBy = (el.getAttribute('aria-describedby') || '').trim();
    const hasDescribedTarget =
      describedBy.length > 0 &&
      describedBy
        .split(/\s+/)
        .some((id) => Boolean(findElementByIdInRoot(el, id, ownerDoc)?.textContent?.trim()));
    const hasNearbyHelp = Boolean(
      el.parentElement?.querySelector('.help, .hint, .form-text, small, [data-help], details'),
    );
    if (hasDescribedTarget || hasNearbyHelp) {
      continue;
    }

    issueCounter.value += 1;
    issues.push(
      makeAaaIssue(
        `aaa-help-${issueCounter.value}`,
        'contextual-help-missing-aaa',
        '3.3.5 Ajuda',
        'screen-reader',
        `Campo complexo ("${label || el.getAttribute('name') || el.id}") sem ajuda contextual`,
        'Campos de domínio específico (protocolo, inscrição, códigos fiscais/técnicos) exigem ajuda contextual próxima ou vinculada via aria-describedby no nível AAA.',
        'Forneça instruções objetivas sobre onde encontrar o dado e formato esperado conectadas por aria-describedby.',
        el,
        win,
      ),
    );
  }

  return issues;
}

function checkLinkPurposeLinkOnlyAaa(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const el of elements) {
    if (el.tagName.toLowerCase() !== 'a' || !el.hasAttribute('href')) {
      continue;
    }
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }
    const accName = computeAccessibleName(el, el.ownerDocument || doc)
      .replace(/\s+/g, ' ')
      .trim();
    if (!accName || !GENERIC_LINK_ONLY_RE.test(accName)) {
      continue;
    }
    issueCounter.value += 1;
    issues.push(
      makeAaaIssue(
        `aaa-link-only-${issueCounter.value}`,
        'link-purpose-link-only-aaa',
        '2.4.9 Finalidade do Link (Apenas Link)',
        'screen-reader',
        `Link "${accName}" não é compreensível isoladamente (2.4.9 AAA)`,
        'No nível AAA, o propósito de cada link deve ser claro apenas pelo seu próprio texto/nome acessível, sem depender do parágrafo ao redor.',
        'Substitua por um texto autossuficiente (ex.: "Leia o relatório anual de 2026" em vez de "Leia mais").',
        el,
        win,
      ),
    );
  }

  return issues;
}

function checkReauthenticationDataLossAaa(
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
    if (tag !== 'div' && tag !== 'section' && tag !== 'dialog' && tag !== 'form') {
      continue;
    }
    const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (text.length === 0 || text.length > 500 || !REAUTH_HINT_RE.test(text)) {
      continue;
    }
    if (PRESERVE_DATA_HINT_RE.test(text)) {
      continue;
    }
    if (el.querySelector('form, div') && el !== doc.body) {
      const childMatch = Array.from(el.children).some((c) =>
        REAUTH_HINT_RE.test(c.textContent || ''),
      );
      if (childMatch) {
        continue;
      }
    }

    issueCounter.value += 1;
    issues.push(
      makeAaaIssue(
        `aaa-reauth-${issueCounter.value}`,
        'reauthentication-data-loss-aaa',
        '2.2.5 Reautenticação',
        'keyboard',
        'Aviso de reautenticação sem garantia visível de preservação de dados (2.2.5 AAA)',
        'Quando a sessão expira e o usuário precisa entrar novamente, o nível AAA exige que o trabalho já preenchido seja preservado sem perda de dados.',
        'Persista rascunhos automaticamente (session/server draft) e informe ao usuário que os dados serão restaurados após novo login.',
        el,
        win,
      ),
    );
  }
  return issues;
}

function checkBackgroundAudioAaa(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (el.tagName.toLowerCase() !== 'audio' || !isElementVisible(el, win)) {
      continue;
    }
    const isAutoplayLoop = el.hasAttribute('autoplay') || el.hasAttribute('loop');
    const isBgHint = /\b(?:bg|background|fundo|ambiente|ambient)\b/i.test(
      `${el.id} ${el.getAttribute('class') || ''} ${el.getAttribute('aria-label') || ''}`,
    );
    if (!isAutoplayLoop && !isBgHint) {
      continue;
    }
    if (el.hasAttribute('controls') && el.hasAttribute('muted')) {
      continue;
    }
    issueCounter.value += 1;
    issues.push(
      makeAaaIssue(
        `aaa-bgaudio-${issueCounter.value}`,
        'background-audio-not-controllable-aaa',
        '1.4.7 Áudio de Fundo Baixo ou Inexistente',
        'screen-reader',
        'Áudio de fundo sem controle explícito de desativação/silêncio (1.4.7 AAA)',
        'Sons de fundo contínuos dificultam a compreensão de fala por pessoas com perda auditiva, TDAH ou em uso de leitores de tela.',
        'Remova autoplay/loop de áudios de fundo ou disponibilize controle visível e acessível para desligar o áudio.',
        el,
        win,
      ),
    );
  }
  return issues;
}

/**
 * Executa as 6 regras adicionais do nível WCAG 2.2 AAA (opt-in):
 * `3.2.5`, `3.1.3`, `3.3.5`, `2.4.9`, `2.2.5` e `1.4.7`.
 */
export function analyzeWcagAaaExtraRules(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  return [
    ...checkContextChangeOnRequestAaa(doc, win, elements, issueCounter),
    ...checkUnusualWordsWithoutGlossaryAaa(doc, win, elements, issueCounter),
    ...checkContextualHelpAaa(doc, win, elements, issueCounter),
    ...checkLinkPurposeLinkOnlyAaa(doc, win, elements, issueCounter),
    ...checkReauthenticationDataLossAaa(doc, win, elements, issueCounter),
    ...checkBackgroundAudioAaa(win, elements, issueCounter),
  ];
}
