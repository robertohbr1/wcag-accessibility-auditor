import { computeAccessibleName } from '../dom/accessible-name';
import { getOwnerWindow } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isHiddenFromScreenReader,
  isInsideAuditorHost,
} from '../dom/element-inspector';
import { getCachedComputedStyle } from '../dom/layout-snapshot-cache';
import { AuditCategory, AuditIssue } from '../types/audit';

const MAX_PER_RULE = 8;
const MAX_HOVER_RULES = 6;

const GENERIC_REPEATED_BUTTON_NAMES = new Set([
  'editar',
  'excluir',
  'remover',
  'apagar',
  'ver',
  'detalhes',
  'abrir',
  'baixar',
  'selecionar',
  'visualizar',
  'edit',
  'delete',
  'remove',
  'view',
  'details',
  'open',
  'download',
]);

const GENERIC_DOCUMENT_TITLES = new Set([
  'react app',
  'vite app',
  'vite + react',
  'vite + react + ts',
  'create next app',
  'angular',
  'vue app',
  'document',
  'untitled',
  'untitled document',
  'sem título',
  'sem titulo',
  'home',
  'index',
  'página inicial',
  'pagina inicial',
  'new tab',
  'localhost',
]);

const PLACEHOLDER_SKIP_TAGS = new Set([
  'code',
  'pre',
  'kbd',
  'samp',
  'script',
  'style',
  'noscript',
  'textarea',
  'svg',
]);

const PLACEHOLDER_TEXT_RE =
  /\b(?:lorem ipsum|dolor sit amet|consectetur adipiscing|FIXME|XXX|texto aqui|insira o texto aqui|escreva aqui seu texto)\b|\bTODO:\s/i;

const EMPTY_MESSAGE_RE =
  /\b(?:nenhum|vazi[oa]|sem\s+(?:dados|registros|resultados|itens)|no\s+(?:data|results|records|items)|empty)\b/i;

const TEXT_BLOCK_TAGS = new Set([
  'p',
  'article',
  'section',
  'main',
  'td',
  'li',
  'dd',
  'blockquote',
]);

function makeV10Issue(
  id: string,
  ruleId: string,
  wcagCriterion: string,
  wcagLevel: 'A' | 'AA',
  category: AuditCategory,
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
    wcagLevel,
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

function getDirectText(el: Element): string {
  const parts: string[] = [];
  for (const node of Array.from(el.childNodes)) {
    if (node.nodeType === 3 && node.nodeValue) {
      parts.push(node.nodeValue);
    }
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

function checkAmbiguousRepeatedButtonNames(
  doc: Document,
  win: Window,
  elements: Element[],
  counter: { value: number },
): AuditIssue[] {
  const groups = new Map<string, Element[]>();
  for (const el of elements) {
    if (
      isInsideAuditorHost(el) ||
      !isElementVisible(el, win) ||
      isHiddenFromScreenReader(el, win)
    ) {
      continue;
    }
    const isBtn = el.tagName.toLowerCase() === 'button' || el.getAttribute('role') === 'button';
    if (
      !isBtn ||
      (el as HTMLButtonElement).disabled ||
      el.getAttribute('aria-disabled') === 'true'
    ) {
      continue;
    }
    if (el.getAttribute('aria-describedby')) {
      continue;
    }
    const name = computeAccessibleName(el, doc).replace(/\s+/g, ' ').trim().toLowerCase();
    if (!name || !GENERIC_REPEATED_BUTTON_NAMES.has(name)) {
      continue;
    }
    const bucket = groups.get(name);
    if (bucket) {
      bucket.push(el);
    } else {
      groups.set(name, [el]);
    }
  }

  const issues: AuditIssue[] = [];
  for (const [name, list] of groups.entries()) {
    if (list.length < 3 || issues.length >= MAX_PER_RULE) {
      continue;
    }
    const sample = list[0];
    counter.value += 1;
    issues.push(
      makeV10Issue(
        `v10-rep-btn-${counter.value}`,
        'usability-ambiguous-repeated-button-names',
        '2.4.6 Cabeçalhos e Rótulos',
        'AA',
        'usability',
        `${list.length} botões repetidos com o mesmo nome genérico "${name}"`,
        `Existem ${list.length} botões com o rótulo idêntico "${name}" sem aria-describedby ou contexto único por linha.`,
        'Adicione aria-label específico (ex.: "Editar processo 001") ou vincule a coluna identificadora via aria-describedby.',
        sample,
        win,
      ),
    );
  }
  return issues;
}

function isHoverRevealBody(cssText: string): boolean {
  if (/display\s*:\s*(?!none\b)[a-z-]+/i.test(cssText)) return true;
  if (/visibility\s*:\s*visible/i.test(cssText)) return true;
  if (/pointer-events\s*:\s*auto/i.test(cssText)) return true;
  const opacityMatch = cssText.match(/opacity\s*:\s*([0-9.]+)/i);
  if (opacityMatch && parseFloat(opacityMatch[1]) >= 0.8) return true;
  const maxHeightMatch = cssText.match(/max-height\s*:\s*([0-9.]+)(px|rem|em|vh|%)/i);
  if (maxHeightMatch && parseFloat(maxHeightMatch[1]) > 0) return true;
  return false;
}

function checkHoverOnlyRevealNoFocus(
  doc: Document,
  win: Window,
  counter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const sheets = Array.from(doc.styleSheets || []);
  const focusNormalizedSelectors = new Set<string>();
  const hoverCandidates: Array<{ selector: string; baseSelector: string; cssText: string }> = [];

  for (const sheet of sheets) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }
    for (const rule of Array.from(rules || [])) {
      const styleRule = rule as CSSStyleRule;
      if (!styleRule.selectorText || !styleRule.style) {
        continue;
      }
      const parts = styleRule.selectorText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      for (const part of parts) {
        if (/:focus(?:-within|-visible)?\b/.test(part)) {
          focusNormalizedSelectors.add(
            part.replace(/:focus(?:-within|-visible)?\b/g, ':STATE').replace(/:hover\b/g, ':STATE'),
          );
        }
      }
      for (const part of parts) {
        if (!part.includes(':hover') || /:focus(?:-within|-visible)?\b/.test(part)) {
          continue;
        }
        const cssText = styleRule.style.cssText || '';
        if (!isHoverRevealBody(cssText)) {
          continue;
        }
        const normalized = part.replace(/:hover\b/g, ':STATE');
        if (focusNormalizedSelectors.has(normalized)) {
          continue;
        }
        const baseSelector = part.replace(/:hover\b/g, '').trim();
        hoverCandidates.push({ selector: part, baseSelector, cssText });
      }
    }
  }

  for (const candidate of hoverCandidates) {
    if (issues.length >= MAX_HOVER_RULES) {
      break;
    }
    const normalized = candidate.selector.replace(/:hover\b/g, ':STATE');
    if (focusNormalizedSelectors.has(normalized)) {
      continue;
    }
    let targetEl: Element | null = null;
    try {
      const matched = Array.from(doc.querySelectorAll(candidate.baseSelector)).find(
        (el) => !isInsideAuditorHost(el),
      );
      if (!matched) {
        continue;
      }
      targetEl = matched;
    } catch {
      continue;
    }
    counter.value += 1;
    issues.push(
      makeV10Issue(
        `v10-hover-${counter.value}`,
        'css-hover-only-reveal-no-focus',
        '2.1.1 Teclado',
        'A',
        'keyboard',
        `Regra CSS "${candidate.selector}" revela conteúdo apenas no :hover`,
        'Não foi encontrada regra equivalente com :focus, :focus-within ou :focus-visible, ocultando o conteúdo para usuários de teclado.',
        `Duplique o seletor usando :focus-within / :focus (ex.: ${candidate.selector}, ${candidate.selector.replace(/:hover/g, ':focus-within')}).`,
        targetEl,
        win,
      ),
    );
  }
  return issues;
}

function checkPlaceholderContent(
  doc: Document,
  win: Window,
  elements: Element[],
  counter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const protocol = (win.location?.protocol || doc.location?.protocol || '').toLowerCase();
  const host = (win.location?.hostname || doc.location?.hostname || '').toLowerCase();
  const isProdHttps = protocol === 'https:' && host !== 'localhost' && !host.endsWith('.local');

  for (const el of elements) {
    if (issues.length >= MAX_PER_RULE) break;
    const tag = el.tagName.toLowerCase();
    if (PLACEHOLDER_SKIP_TAGS.has(tag) || isInsideAuditorHost(el) || !isElementVisible(el, win)) {
      continue;
    }
    if (el.closest('code, pre, kbd, samp')) {
      continue;
    }
    const text = getDirectText(el);
    const match = text ? text.match(PLACEHOLDER_TEXT_RE) : null;
    if (match) {
      counter.value += 1;
      issues.push(
        makeV10Issue(
          `v10-lorem-${counter.value}`,
          'usability-placeholder-lorem-ipsum-content',
          '3.1.1 Idioma da Página',
          'A',
          'usability',
          `Texto provisório ou placeholder esquecido visível ("${match[0]}")`,
          `O elemento <${tag}> exibe texto de rascunho ("${match[0]}"), sugerindo conteúdo inacabado em produção.`,
          'Substitua pelo texto final revisado ou remova o bloco antes de publicar.',
          el,
          win,
        ),
      );
      continue;
    }
    if (tag === 'a' && el.hasAttribute('href')) {
      const href = (el.getAttribute('href') || '').trim();
      const isExampleDomain = /^https?:\/\/(?:www\.)?(?:example|exemplo)\.com\b/i.test(href);
      const isLocalLeak = isProdHttps && /^http:\/\/(?:localhost|127\.0\.0\.1)\b/i.test(href);
      if (isExampleDomain || isLocalLeak) {
        counter.value += 1;
        issues.push(
          makeV10Issue(
            `v10-lorem-${counter.value}`,
            'usability-placeholder-lorem-ipsum-content',
            '3.1.1 Idioma da Página',
            'A',
            'usability',
            `Link aponta para endereço de exemplo/desenvolvimento ("${href.slice(0, 48)}")`,
            'Links para example.com ou localhost não funcionam para o usuário final.',
            'Atualize o atributo href para a URL real de produção.',
            el,
            win,
          ),
        );
      }
    }
  }
  return issues;
}

function checkGenericDocumentTitle(
  doc: Document,
  win: Window,
  counter: { value: number },
): AuditIssue[] {
  const title = (doc.title || '').replace(/\s+/g, ' ').trim();
  if (!title || !GENERIC_DOCUMENT_TITLES.has(title.toLowerCase())) {
    return [];
  }
  const titleEl = doc.querySelector('title') || doc.documentElement || doc.body;
  if (!titleEl) {
    return [];
  }
  counter.value += 1;
  return [
    makeV10Issue(
      `v10-title-${counter.value}`,
      'usability-generic-document-title',
      '2.4.2 Página com Título',
      'A',
      'usability',
      `Título genérico de template detectado ("${title}")`,
      'O <title> da página ainda usa um texto padrão de framework ou não identifica o conteúdo específico.',
      'Defina um título único e descritivo no formato "Assunto da página — Nome do sistema".',
      titleEl,
      win,
    ),
  ];
}

function resolveFieldLabelMeta(el: Element, doc: Document): string {
  const id = el.getAttribute('id') || '';
  const name = el.getAttribute('name') || '';
  const ac = el.getAttribute('autocomplete') || '';
  const type = (el.getAttribute('type') || '').toLowerCase();
  const label = id ? doc.querySelector(`label[for="${id}"]`)?.textContent || '' : '';
  return `${type} ${ac} ${name} ${id} ${label}`.toLowerCase();
}

function checkRestrictiveMaxlength(
  doc: Document,
  win: Window,
  elements: Element[],
  counter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (issues.length >= MAX_PER_RULE) break;
    const tag = el.tagName.toLowerCase();
    if (
      (tag !== 'input' && tag !== 'textarea') ||
      isInsideAuditorHost(el) ||
      !isElementVisible(el, win)
    ) {
      continue;
    }
    const rawMax = el.getAttribute('maxlength');
    if (!rawMax) continue;
    const maxLen = parseInt(rawMax, 10);
    if (Number.isNaN(maxLen) || maxLen <= 0) continue;

    const ownerDoc = el.ownerDocument || doc;
    const type = (el.getAttribute('type') || 'text').toLowerCase();
    const meta = resolveFieldLabelMeta(el, ownerDoc);

    let minRecommended = 0;
    let fieldKind = '';
    if (type === 'email' || /\b(?:email|e-?mail)\b/.test(meta)) {
      minRecommended = 80;
      fieldKind = 'e-mail';
    } else if (type === 'password') {
      minRecommended = 32;
      fieldKind = 'senha';
    } else if (/\b(?:endereco|endereço|logradouro|address)\b/.test(meta)) {
      minRecommended = 80;
      fieldKind = 'endereço';
    } else if (/\b(?:nome\s+completo|full[\s_-]?name|^.*\bname\b.*|^.*\bnome\b.*)\b/.test(meta)) {
      minRecommended = 50;
      fieldKind = 'nome';
    }

    if (minRecommended > 0 && maxLen < minRecommended) {
      counter.value += 1;
      issues.push(
        makeV10Issue(
          `v10-maxl-${counter.value}`,
          'usability-restrictive-maxlength',
          '3.3.2 Rótulos ou Instruções',
          'A',
          'usability',
          `maxlength=${maxLen} restritivo demais para campo de ${fieldKind} (recomendado ≥ ${minRecommended})`,
          `Um limite de ${maxLen} caracteres pode cortar dados reais (ex.: nomes longos, e-mails corporativos ou senhas fortes).`,
          `Aumente maxlength para pelo menos ${minRecommended} (ou remova o limite quando o servidor já valida).`,
          el,
          win,
        ),
      );
    }
  }
  return issues;
}

function checkTextSelectionOrCopyBlocked(
  win: Window,
  elements: Element[],
  counter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (issues.length >= MAX_PER_RULE) break;
    if (isInsideAuditorHost(el) || !isElementVisible(el, win)) continue;
    const tag = el.tagName.toLowerCase();
    const isPassword =
      tag === 'input' && (el.getAttribute('type') || '').toLowerCase() === 'password';
    if (isPassword) continue;

    const copyAttr =
      el.getAttribute('oncopy') ||
      el.getAttribute('oncut') ||
      el.getAttribute('oncontextmenu') ||
      '';
    if (/return\s+false|preventDefault/i.test(copyAttr)) {
      counter.value += 1;
      issues.push(
        makeV10Issue(
          `v10-copy-${counter.value}`,
          'usability-text-selection-or-copy-blocked',
          '2.1.1 Teclado',
          'A',
          'usability',
          'Cópia ou menu de contexto bloqueado em elemento de conteúdo',
          'Handlers inline bloqueando oncopy/oncut/oncontextmenu prejudicam tradutores, leitores assistivos e gerenciadores de senha.',
          'Remova o bloqueio de cópia e menu de contexto em textos e campos comuns.',
          el,
          win,
        ),
      );
      continue;
    }

    if (!TEXT_BLOCK_TAGS.has(tag)) continue;
    const textLen = (el.textContent || '').replace(/\s+/g, ' ').trim().length;
    if (textLen < 40) continue;

    const style = getCachedComputedStyle(el, getOwnerWindow(el, win));
    const userSelect = (
      style.userSelect ||
      style.getPropertyValue('user-select') ||
      style.getPropertyValue('-webkit-user-select') ||
      ''
    )
      .trim()
      .toLowerCase();
    if (userSelect === 'none') {
      counter.value += 1;
      issues.push(
        makeV10Issue(
          `v10-sel-${counter.value}`,
          'usability-text-selection-or-copy-blocked',
          '2.1.1 Teclado',
          'A',
          'usability',
          'Seleção de texto desabilitada (user-select: none) em bloco informativo',
          `O bloco <${tag}> impede selecionar ou copiar texto (${textLen} caracteres), dificultando leitura assistida e tradução.`,
          'Remova user-select: none de parágrafos, artigos, tabelas e conteúdos informativos (use apenas em controles arrastáveis).',
          el,
          win,
        ),
      );
    }
  }
  return issues;
}

function checkScrollJacking(
  doc: Document,
  win: Window,
  elements: Element[],
  counter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const rootTargets = [doc.documentElement, doc.body, doc.querySelector('main')].filter(
    (el): el is HTMLElement => Boolean(el),
  );
  for (const root of rootTargets) {
    if (issues.length >= MAX_PER_RULE) break;
    const style = getCachedComputedStyle(root, getOwnerWindow(root, win));
    const snap = (
      style.scrollSnapType ||
      style.getPropertyValue('scroll-snap-type') ||
      ''
    ).toLowerCase();
    if (snap.includes('mandatory')) {
      counter.value += 1;
      issues.push(
        makeV10Issue(
          `v10-snap-${counter.value}`,
          'usability-scroll-jacking',
          '2.1.1 Teclado',
          'A',
          'usability',
          `Rolagem travada por scroll-snap-type: ${snap} em <${root.tagName.toLowerCase()}>`,
          'scroll-snap-type obrigatório no contêiner principal sequestra a rolagem nativa e impede posicionar trechos longos com zoom.',
          'Remova scroll-snap-type: mandatory ou substitua por proximity apenas em galerias/carrosséis.',
          root,
          win,
        ),
      );
    }
  }

  for (const el of elements) {
    if (issues.length >= MAX_PER_RULE) break;
    if (isInsideAuditorHost(el)) continue;
    const wheelAttr = el.getAttribute('onwheel') || el.getAttribute('onmousewheel') || '';
    if (/preventDefault|return\s+false/i.test(wheelAttr)) {
      counter.value += 1;
      issues.push(
        makeV10Issue(
          `v10-wheel-${counter.value}`,
          'usability-scroll-jacking',
          '2.1.1 Teclado',
          'A',
          'usability',
          'Evento de rolagem (wheel) interceptado com preventDefault',
          'Bloquear a roda do mouse quebra a rolagem natural do navegador e dificulta uso com leitores de tela e ampliadores.',
          'Respeite a rolagem nativa do navegador e evite preventDefault() em listeners wheel globais.',
          el,
          win,
        ),
      );
    }
  }
  return issues;
}

function checkOversizedImageAsset(
  win: Window,
  elements: Element[],
  counter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (issues.length >= MAX_PER_RULE) break;
    if (
      el.tagName.toLowerCase() !== 'img' ||
      isInsideAuditorHost(el) ||
      !isElementVisible(el, win)
    ) {
      continue;
    }
    const img = el as HTMLImageElement;
    const src = (img.currentSrc || img.getAttribute('src') || '').toLowerCase();
    if (!img.complete || img.naturalWidth < 800 || src.startsWith('data:image/svg+xml')) {
      continue;
    }
    const rect = img.getBoundingClientRect();
    const oversizedW = rect.width >= 32 && img.naturalWidth >= rect.width * 3;
    const oversizedH =
      rect.height >= 32 && img.naturalHeight >= 800 && img.naturalHeight >= rect.height * 3;
    if (!oversizedW && !oversizedH) {
      continue;
    }
    counter.value += 1;
    issues.push(
      makeV10Issue(
        `v10-img-size-${counter.value}`,
        'usability-oversized-image-asset',
        '1.4.10 Refluxo',
        'AA',
        'usability',
        `Imagem superdimensionada (${img.naturalWidth}×${img.naturalHeight}px exibida em ${Math.round(rect.width)}×${Math.round(rect.height)}px)`,
        'Arquivo de imagem tem 3× ou mais a largura/altura exibida, desperdiçando banda e degradando o tempo de carregamento em redes lentas.',
        'Sirva versões redimensionadas usando srcset/sizes ou formatos modernos (WebP/AVIF).',
        el,
        win,
      ),
    );
  }
  return issues;
}

function checkEmptyTablesWithoutMessage(
  win: Window,
  elements: Element[],
  counter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (issues.length >= MAX_PER_RULE) break;
    if (isInsideAuditorHost(el) || !isElementVisible(el, win)) continue;
    const tag = el.tagName.toLowerCase();
    const role = (el.getAttribute('role') || '').toLowerCase();
    if (role === 'presentation' || role === 'none') continue;
    const isTable = tag === 'table' || role === 'grid';
    if (!isTable) continue;

    const hasHeader = el.querySelector('thead, th, [role="columnheader"]') !== null;
    if (!hasHeader) continue;

    let dataRowCount = 0;
    if (tag === 'table') {
      const rows = Array.from(el.querySelectorAll('tbody tr, tr')).filter((row) => {
        if (row.closest('thead')) return false;
        const cells = Array.from(row.querySelectorAll('td'));
        return cells.length > 0;
      });
      dataRowCount = rows.length;
    } else {
      const rows = Array.from(el.querySelectorAll('[role="row"]')).filter(
        (row) => !row.querySelector('[role="columnheader"]'),
      );
      dataRowCount = rows.length;
    }
    if (dataRowCount > 0) continue;

    const nextText = (el.nextElementSibling?.textContent || '').trim();
    const ownText = (el.textContent || '').trim();
    const hasEmptyHint =
      EMPTY_MESSAGE_RE.test(ownText) ||
      EMPTY_MESSAGE_RE.test(nextText) ||
      Boolean(el.nextElementSibling?.matches?.('.empty-state, [role="status"]'));
    if (hasEmptyHint) continue;

    counter.value += 1;
    issues.push(
      makeV10Issue(
        `v10-empty-tbl-${counter.value}`,
        'usability-empty-table-without-message',
        '1.3.1 Informações e Relações',
        'A',
        'usability',
        'Tabela/grade com cabeçalho visível, mas sem linhas nem mensagem de estado vazio',
        'Usuários podem achar que a listagem não terminou de carregar ou que houve falha silenciosa.',
        'Exiba uma mensagem clara como "Nenhum registro encontrado" dentro de um elemento com role="status".',
        el,
        win,
      ),
    );
  }
  return issues;
}

/**
 * Executa as 9 regras v10.0 de usabilidade, CSS e erros reais de implementação.
 */
export function analyzeV10ImplementationQualityRules(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  return [
    ...checkAmbiguousRepeatedButtonNames(doc, win, elements, issueCounter),
    ...checkHoverOnlyRevealNoFocus(doc, win, issueCounter),
    ...checkPlaceholderContent(doc, win, elements, issueCounter),
    ...checkGenericDocumentTitle(doc, win, issueCounter),
    ...checkRestrictiveMaxlength(doc, win, elements, issueCounter),
    ...checkTextSelectionOrCopyBlocked(win, elements, issueCounter),
    ...checkScrollJacking(doc, win, elements, issueCounter),
    ...checkOversizedImageAsset(win, elements, issueCounter),
    ...checkEmptyTablesWithoutMessage(win, elements, issueCounter),
  ];
}
