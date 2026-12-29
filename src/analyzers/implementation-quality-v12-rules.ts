import { getOwnerWindow } from '../dom/dom-traverser';
import { getCachedComputedStyle } from '../dom/layout-snapshot-cache';
import {
  isElementVisible,
  isHiddenFromScreenReader,
  isInsideAuditorHost,
} from '../dom/element-inspector';
import { AuditCategory, AuditIssue } from '../types/audit';
import { createImplementationQualityIssue } from './implementation-quality-shared';

const DATE_OR_CURRENCY_HINT_RE =
  /\b(data|date|nascimento|vencimento|validade|valor|preco|preço|salario|salário|moeda|currency|montante|orcamento|orçamento)\b/i;
const EXPLICIT_FORMAT_HINT_RE =
  /(dd\/mm|mm\/dd|aaaa|yyyy|r\$|brl|usd|eur|€|\$|0,00|0\.00|exemplo|ex\.|formato)/i;
const AMBIGUOUS_DATE_RE = /\b(0?[1-9]|1[0-2])\/(0?[1-9]|1[0-2])\/(19|20)\d{2}\b/;
const DRAFT_OR_SAVE_RE =
  /(rascunho|salvar\s+progresso|salvo\s+automaticamente|salvamento\s+autom[aá]tico|draft|autosave|auto-save)/i;
const DEFINED_VAR_RE = /(--[a-zA-Z0-9_-]+)\s*:/g;
const USED_VAR_RE = /var\(\s*(--[a-zA-Z0-9_-]+)\s*(\)|,)/g;

function makeV12Issue(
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
  snippetOverride?: string,
): AuditIssue {
  const base = createImplementationQualityIssue({
    id,
    ruleId,
    wcagCriterion,
    wcagLevel,
    title,
    description,
    recommendation,
    element,
    win,
  });
  return {
    ...base,
    category,
    ...(snippetOverride ? { snippet: snippetOverride.slice(0, 180) } : {}),
  };
}

function collectCssSources(doc: Document): string[] {
  const sources: string[] = [];
  for (const styleEl of Array.from(doc.querySelectorAll('style'))) {
    if (isInsideAuditorHost(styleEl)) {
      continue;
    }
    const text = styleEl.textContent || '';
    if (text.trim()) {
      sources.push(text);
    }
  }
  try {
    const sheets = doc.styleSheets;
    for (let i = 0; i < sheets.length; i += 1) {
      const sheet = sheets[i];
      if (sheet.ownerNode instanceof Element && isInsideAuditorHost(sheet.ownerNode)) {
        continue;
      }
      if (sheet.ownerNode instanceof Element && sheet.ownerNode.tagName.toLowerCase() === 'style') {
        continue;
      }
      try {
        const rules = sheet.cssRules;
        if (!rules) {
          continue;
        }
        const chunk: string[] = [];
        for (let r = 0; r < rules.length; r += 1) {
          chunk.push(rules[r].cssText);
        }
        if (chunk.length > 0) {
          sources.push(chunk.join('\n'));
        }
      } catch {
        // Folhas cross-origin podem lançar SecurityError ao ler cssRules
      }
    }
  } catch {
    // document.styleSheets indisponível no ambiente
  }
  return sources;
}

function checkUndefinedCssCustomProperties(
  doc: Document,
  win: Window,
  elements: Element[],
  cssSources: string[],
  issueCounter: { value: number },
): AuditIssue[] {
  const defined = new Set<string>();
  const used: Array<{ name: string; snippet: string; element: Element }> = [];
  const rootEl = doc.body || doc.documentElement;

  for (const src of cssSources) {
    for (const match of src.matchAll(DEFINED_VAR_RE)) {
      defined.add(match[1]);
    }
  }
  for (const el of elements) {
    if (isInsideAuditorHost(el)) {
      continue;
    }
    const inlineStyle = el.getAttribute('style') || '';
    if (!inlineStyle) {
      continue;
    }
    for (const match of inlineStyle.matchAll(DEFINED_VAR_RE)) {
      defined.add(match[1]);
    }
  }

  const seenUndefined = new Set<string>();
  for (const src of cssSources) {
    for (const match of src.matchAll(USED_VAR_RE)) {
      const varName = match[1];
      const terminator = match[2];
      if (terminator === ',' || defined.has(varName) || seenUndefined.has(varName)) {
        continue;
      }
      seenUndefined.add(varName);
      if (rootEl) {
        used.push({ name: varName, snippet: match[0], element: rootEl });
      }
    }
  }
  for (const el of elements) {
    if (isInsideAuditorHost(el)) {
      continue;
    }
    const inlineStyle = el.getAttribute('style') || '';
    if (!inlineStyle.includes('var(')) {
      continue;
    }
    for (const match of inlineStyle.matchAll(USED_VAR_RE)) {
      const varName = match[1];
      const terminator = match[2];
      if (terminator === ',' || defined.has(varName) || seenUndefined.has(varName)) {
        continue;
      }
      seenUndefined.add(varName);
      used.push({ name: varName, snippet: inlineStyle.trim(), element: el });
    }
  }

  const issues: AuditIssue[] = [];
  for (const entry of used.slice(0, 5)) {
    issueCounter.value += 1;
    issues.push(
      makeV12Issue(
        `iq12-css-var-${issueCounter.value}`,
        'usability-undefined-css-custom-property',
        '1.4.3 Contraste (Mínimo)',
        'AA',
        'usability',
        `Variável CSS ${entry.name} usada sem definição nem fallback`,
        `A referência var(${entry.name}) não encontrou definição em :root/folhas/inline e não possui valor de fallback, podendo causar cor transparente ou layout quebrado.`,
        `Defina ${entry.name} no escopo :root ou forneça um fallback explícito: var(${entry.name}, #valor-padrao).`,
        entry.element,
        win,
        entry.snippet,
      ),
    );
  }
  return issues;
}

function checkFontDisplayMissingFoit(
  doc: Document,
  win: Window,
  cssSources: string[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const rootEl = doc.body || doc.documentElement;
  if (!rootEl) {
    return issues;
  }

  const fontFaceRe = /@font-face\s*\{([^}]*)\}/gi;
  let emitted = 0;
  for (const src of cssSources) {
    for (const match of src.matchAll(fontFaceRe)) {
      if (emitted >= 5) {
        return issues;
      }
      const body = match[1] || '';
      const displayMatch = body.match(/font-display\s*:\s*([a-z-]+)/i);
      const displayVal = (displayMatch?.[1] || '').toLowerCase();
      if (!displayVal || displayVal === 'block') {
        const familyMatch = body.match(/font-family\s*:\s*['"]?([^;'"]+)['"]?/i);
        const family = familyMatch?.[1]?.trim() || 'desconhecida';
        emitted += 1;
        issueCounter.value += 1;
        issues.push(
          makeV12Issue(
            `iq12-font-display-${issueCounter.value}`,
            'usability-font-display-missing-foit',
            '1.4.4 Redimensionar Texto',
            'AA',
            'usability',
            displayVal === 'block'
              ? `@font-face "${family}" usa font-display: block (risco de FOIT)`
              : `@font-face "${family}" sem font-display (risco de texto invisível)`,
            'Sem font-display: swap, fallback ou optional, o texto pode ficar invisível durante o carregamento da fonte em conexões lentas.',
            'Adicione font-display: swap; (ou optional/fallback) na declaração @font-face.',
            rootEl,
            win,
            match[0].replace(/\s+/g, ' ').trim(),
          ),
        );
      }
    }
  }
  return issues;
}

function checkLazyImagesAboveTheFold(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const vh = win.innerHeight || 800;

  for (const el of elements) {
    if (el.tagName.toLowerCase() !== 'img' || isInsideAuditorHost(el)) {
      continue;
    }
    const loading = (el.getAttribute('loading') || '').trim().toLowerCase();
    if (loading !== 'lazy' || !isElementVisible(el, win)) {
      continue;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width >= 80 && rect.height >= 80 && rect.top >= 0 && rect.top < vh) {
      issueCounter.value += 1;
      issues.push(
        makeV12Issue(
          `iq12-lazy-atf-${issueCounter.value}`,
          'usability-lazy-image-above-the-fold',
          '1.1.1 Conteúdo Não Textual',
          'A',
          'usability',
          'Imagem visível acima da dobra marcada com loading="lazy"',
          'Aplicar lazy loading em imagens já visíveis na tela inicial atrasa a exibição do conteúdo principal (piora o LCP).',
          'Remova loading="lazy" desta imagem ou utilize loading="eager" / fetchpriority="high" para imagens hero.',
          el,
          win,
        ),
      );
    }
  }
  return issues;
}

function computeDomDepth(el: Element): number {
  let depth = 0;
  let current: Element | null = el;
  while (current) {
    depth += 1;
    current = current.parentElement;
  }
  return depth;
}

function checkExcessiveDomSizeOrDepth(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const rootEl = doc.body || doc.documentElement;
  if (!rootEl) {
    return [];
  }
  const visibleNodes = elements.filter((el) => !isInsideAuditorHost(el));
  const totalCount = visibleNodes.length;
  let maxDepth = 0;
  for (const el of visibleNodes) {
    const depth = computeDomDepth(el);
    if (depth > maxDepth) {
      maxDepth = depth;
    }
  }
  if (totalCount <= 2500 && maxDepth <= 32) {
    return [];
  }
  issueCounter.value += 1;
  return [
    makeV12Issue(
      `iq12-dom-size-${issueCounter.value}`,
      'usability-excessive-dom-size-or-depth',
      '4.1.2 Nome, Função, Valor',
      'A',
      'usability',
      `DOM excessivo (${totalCount} nós, profundidade máxima ${maxDepth})`,
      'Árvores DOM muito grandes (>2.500 nós) ou profundas (>32 níveis) degradam performance em celulares e tornam leitores de tela mais lentos.',
      'Reduza wrappers desnecessários, aplique virtualização em listas/tabelas longas e divida telas extensas em etapas ou abas.',
      rootEl,
      win,
      `nodes=${totalCount}; maxDepth=${maxDepth}`,
    ),
  ];
}

function isScrollableOverflow(overflowValue: string): boolean {
  return overflowValue === 'auto' || overflowValue === 'scroll';
}

function hasActualScrollOverflow(el: Element): boolean {
  const htmlEl = el as HTMLElement;
  return (
    htmlEl.scrollHeight > htmlEl.clientHeight + 8 || htmlEl.scrollWidth > htmlEl.clientWidth + 8
  );
}

function checkNestedScrollContainerTrap(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const docEl = doc.documentElement;
  const bodyEl = doc.body;

  for (const el of elements) {
    if (isInsideAuditorHost(el) || el === docEl || el === bodyEl) {
      continue;
    }
    const ownerWin = getOwnerWindow(el, win);
    const style = getCachedComputedStyle(el, ownerWin);
    if (!isScrollableOverflow(style.overflowY) && !isScrollableOverflow(style.overflowX)) {
      continue;
    }
    if (!hasActualScrollOverflow(el)) {
      continue;
    }

    let ancestor = el.parentElement;
    let foundScrollAncestor = false;
    while (ancestor && ancestor !== docEl && ancestor !== bodyEl) {
      const aStyle = getCachedComputedStyle(ancestor, ownerWin);
      if (isScrollableOverflow(aStyle.overflowY) || isScrollableOverflow(aStyle.overflowX)) {
        foundScrollAncestor = true;
        break;
      }
      ancestor = ancestor.parentElement;
    }

    if (foundScrollAncestor) {
      issueCounter.value += 1;
      issues.push(
        makeV12Issue(
          `iq12-scroll-trap-${issueCounter.value}`,
          'usability-nested-scroll-container-trap',
          '1.4.10 Refluxo',
          'AA',
          'usability',
          'Container rolável aninhado dentro de outro container rolável',
          'Áreas com overflow: auto/scroll aninhadas prendem o gesto de rolagem em touchpads e celulares, dificultando alcançar o restante da página.',
          'Mantenha apenas um eixo de rolagem principal na região ou expanda o conteúdo interno sem altura fixa.',
          el,
          win,
        ),
      );
    }
  }
  return issues;
}

function getAssociatedLabelText(doc: Document, el: Element): string {
  const id = el.getAttribute('id');
  if (id) {
    const label = doc.querySelector(`label[for="${id.replace(/"/g, '\\"')}"]`);
    if (label?.textContent) {
      return label.textContent.trim();
    }
  }
  const wrappingLabel = el.closest('label');
  if (wrappingLabel?.textContent) {
    return wrappingLabel.textContent.trim();
  }
  return el.getAttribute('aria-label') || '';
}

function checkAmbiguousDateOrCurrencyFormat(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const el of elements) {
    if (
      isInsideAuditorHost(el) ||
      !isElementVisible(el, win) ||
      isHiddenFromScreenReader(el, win)
    ) {
      continue;
    }
    const tag = el.tagName.toLowerCase();
    if (tag === 'input') {
      const type = (el.getAttribute('type') || 'text').toLowerCase();
      if (type !== 'text') {
        continue;
      }
      const labelText = getAssociatedLabelText(doc, el);
      const sig = `${el.getAttribute('name') || ''} ${el.getAttribute('id') || ''} ${labelText}`;
      if (!DATE_OR_CURRENCY_HINT_RE.test(sig)) {
        continue;
      }
      const describedByIds = (el.getAttribute('aria-describedby') || '')
        .split(/\s+/)
        .filter(Boolean);
      const describedText = describedByIds
        .map((id) => doc.getElementById(id)?.textContent || '')
        .join(' ');
      const context = `${labelText} ${el.getAttribute('placeholder') || ''} ${describedText} ${el.getAttribute('pattern') || ''}`;
      if (el.hasAttribute('pattern') || EXPLICIT_FORMAT_HINT_RE.test(context)) {
        continue;
      }
      issueCounter.value += 1;
      issues.push(
        makeV12Issue(
          `iq12-fmt-input-${issueCounter.value}`,
          'usability-ambiguous-date-or-currency-format',
          '3.3.2 Rótulos ou Instruções',
          'A',
          'usability',
          'Campo de data ou moeda sem indicação clara de formato esperado',
          `O campo "${labelText || el.getAttribute('name') || 'texto'}" parece esperar data ou valor monetário, mas não informa o formato (ex.: DD/MM/AAAA ou R$ 0,00).`,
          'Adicione uma instrução visível ligada via aria-describedby (ex.: "Formato: DD/MM/AAAA" ou "Valor em R$") ou use input type="date".',
          el,
          win,
        ),
      );
      continue;
    }

    if (tag === 'label' || tag === 'p' || tag === 'span') {
      if (el.children.length > 0) {
        continue;
      }
      const text = (el.textContent || '').trim();
      const dateMatch = text.match(AMBIGUOUS_DATE_RE);
      if (!dateMatch) {
        continue;
      }
      const p1 = Number(dateMatch[1]);
      const p2 = Number(dateMatch[2]);
      if (p1 !== p2 && !EXPLICIT_FORMAT_HINT_RE.test(text)) {
        issueCounter.value += 1;
        issues.push(
          makeV12Issue(
            `iq12-fmt-date-${issueCounter.value}`,
            'usability-ambiguous-date-or-currency-format',
            '3.3.2 Rótulos ou Instruções',
            'A',
            'usability',
            `Data numérica potencialmente ambígua (${dateMatch[0]}) sem dica de formato`,
            'Quando dia e mês são ambos menores ou iguais a 12, o formato numérico pode gerar dúvida entre DD/MM/AAAA e MM/DD/AAAA.',
            'Escreva o mês por extenso (ex.: "04 de maio de 2026") ou indique explicitamente "(DD/MM/AAAA)".',
            el,
            win,
            text,
          ),
        );
      }
    }
  }
  return issues;
}

function checkLongFormWithoutDraftGuard(
  doc: Document,
  win: Window,
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const hasWindowBeforeUnload =
    typeof (win as unknown as { onbeforeunload?: unknown }).onbeforeunload === 'function' ||
    Boolean(doc.body?.hasAttribute('onbeforeunload'));

  for (const form of Array.from(doc.querySelectorAll('form'))) {
    if (isInsideAuditorHost(form) || !isElementVisible(form, win)) {
      continue;
    }
    const manualControls = Array.from(form.querySelectorAll('input, textarea, select')).filter(
      (ctrl) => {
        if (ctrl.tagName.toLowerCase() !== 'input') {
          return isElementVisible(ctrl, win);
        }
        const type = (ctrl.getAttribute('type') || 'text').toLowerCase();
        if (type === 'hidden' || type === 'submit' || type === 'button' || type === 'reset') {
          return false;
        }
        return isElementVisible(ctrl, win);
      },
    );
    if (manualControls.length < 8) {
      continue;
    }
    const hasGuardAttr =
      hasWindowBeforeUnload ||
      form.hasAttribute('data-autosave') ||
      form.hasAttribute('data-unsaved-guard') ||
      form.hasAttribute('onbeforeunload');
    const formText = form.textContent || '';
    if (hasGuardAttr || DRAFT_OR_SAVE_RE.test(formText)) {
      continue;
    }
    issueCounter.value += 1;
    issues.push(
      makeV12Issue(
        `iq12-long-form-${issueCounter.value}`,
        'usability-long-form-without-draft-or-leave-guard',
        '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
        'AA',
        'usability',
        `Formulário longo (${manualControls.length} campos) sem aviso de rascunho ou proteção ao sair`,
        'Se o usuário recarregar ou fechar a aba acidentalmente em um formulário extenso, pode perder todo o preenchimento.',
        'Implemente salvamento automático de rascunho ou alerta beforeunload (e informe essa proteção ao usuário).',
        form,
        win,
      ),
    );
  }
  return issues;
}

function checkWallOfTextCognitive(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (
      isInsideAuditorHost(el) ||
      !isElementVisible(el, win) ||
      isHiddenFromScreenReader(el, win)
    ) {
      continue;
    }
    const tag = el.tagName.toLowerCase();
    if (tag !== 'p' && tag !== 'div' && tag !== 'article') {
      continue;
    }
    if (tag === 'div' && el.children.length > 0) {
      continue;
    }
    if (el.querySelector('h2, h3, h4, h5, h6, ul, ol')) {
      continue;
    }
    const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (!text) {
      continue;
    }
    const words = text.split(' ').filter(Boolean);
    if (words.length <= 120) {
      continue;
    }
    issueCounter.value += 1;
    issues.push(
      makeV12Issue(
        `iq12-wall-text-${issueCounter.value}`,
        'usability-wall-of-text-cognitive',
        '3.1.5 Nível de Leitura',
        'AA',
        'plain-language',
        `Bloco contínuo de texto muito longo (${words.length} palavras sem quebras estruturais)`,
        'Paredes de texto com mais de 120 palavras sem subtítulos ou listas aumentam a fadiga visual e a carga cognitiva.',
        'Quebre o conteúdo em parágrafos curtos (até 60–80 palavras), subtítulos descritivos ou listas com marcadores.',
        el,
        win,
        text,
      ),
    );
  }
  return issues;
}

/**
 * Executa as 8 novas regras DOM/CSS de usabilidade, performance percebida e carga cognitiva (v12.0).
 */
export function analyzeV12ImplementationQualityRules(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const cssSources = collectCssSources(doc);
  return [
    ...checkUndefinedCssCustomProperties(doc, win, elements, cssSources, issueCounter),
    ...checkFontDisplayMissingFoit(doc, win, cssSources, issueCounter),
    ...checkLazyImagesAboveTheFold(win, elements, issueCounter),
    ...checkExcessiveDomSizeOrDepth(doc, win, elements, issueCounter),
    ...checkNestedScrollContainerTrap(doc, win, elements, issueCounter),
    ...checkAmbiguousDateOrCurrencyFormat(doc, win, elements, issueCounter),
    ...checkLongFormWithoutDraftGuard(doc, win, issueCounter),
    ...checkWallOfTextCognitive(win, elements, issueCounter),
  ];
}
