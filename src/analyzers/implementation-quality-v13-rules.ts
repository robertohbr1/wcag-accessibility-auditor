import { getCachedComputedStyle } from '../dom/layout-snapshot-cache';
import { isElementVisible, isInsideAuditorHost } from '../dom/element-inspector';
import { AuditCategory, AuditIssue } from '../types/audit';
import { computeRelativeLuminance } from './color-math';
import { tryParseCssColor } from './color-parsers';
import { createImplementationQualityIssue } from './implementation-quality-shared';

const MODAL_LIKE_SELECTOR =
  'dialog, [role="dialog"], [role="alertdialog"], [aria-modal="true"], [popover]';
const NATIVE_SEMANTIC_ROLE_TAGS = new Set([
  'a',
  'article',
  'aside',
  'button',
  'dialog',
  'fieldset',
  'figure',
  'footer',
  'form',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'header',
  'img',
  'input',
  'li',
  'main',
  'nav',
  'ol',
  'section',
  'select',
  'summary',
  'table',
  'textarea',
  'ul',
]);
const RESERVED_KEYSHORTCUT_RE =
  /^(?:control\+c|control\+v|control\+f|control\+p|ctrl\+c|ctrl\+v|ctrl\+f|ctrl\+p|tab|enter|escape|[hlbdftkg])$/i;

function makeV13Issue(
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

function collectStyleTexts(doc: Document): string[] {
  const out: string[] = [];
  for (const styleEl of Array.from(doc.querySelectorAll('style'))) {
    if (isInsideAuditorHost(styleEl)) {
      continue;
    }
    const text = styleEl.textContent || '';
    if (text.trim()) {
      out.push(text);
    }
  }
  try {
    for (let i = 0; i < doc.styleSheets.length; i += 1) {
      const sheet = doc.styleSheets[i];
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
          out.push(chunk.join('\n'));
        }
      } catch {
        // Ignora folhas cross-origin
      }
    }
  } catch {
    // Indisponível no ambiente
  }
  return out;
}

/**
 * Executa as 8 novas regras DOM/CSS de usabilidade, acabamento de portal e ARIA (v13.0).
 */
export function analyzeV13ImplementationQualityRules(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const rootEl = doc.body || doc.documentElement;
  const styleTexts = collectStyleTexts(doc);
  const combinedCss = styleTexts.join('\n');

  // 1. <details> sem <summary> descritivo
  for (const details of Array.from(doc.querySelectorAll('details'))) {
    if (isInsideAuditorHost(details) || details.hasAttribute('hidden')) {
      continue;
    }
    const detailsStyle = getCachedComputedStyle(details, win);
    if (detailsStyle.display === 'none' || detailsStyle.visibility === 'hidden') {
      continue;
    }
    const summary = Array.from(details.children).find((c) => c.tagName.toLowerCase() === 'summary');
    const summaryText =
      (summary?.textContent || '').trim() || summary?.getAttribute('aria-label')?.trim() || '';
    if (!summary || !summaryText) {
      issueCounter.value += 1;
      issues.push(
        makeV13Issue(
          `iq13-details-${issueCounter.value}`,
          'usability-details-missing-summary',
          '4.1.2 Nome, Função, Valor',
          'A',
          'usability',
          'Acordeão <details> sem <summary> descritivo',
          'Sem um elemento <summary> filho com texto claro, o leitor de tela anuncia apenas "Detalhes" sem explicar o conteúdo expandido.',
          'Adicione <summary>Título da seção</summary> como primeiro filho direto de <details>.',
          details,
          win,
        ),
      );
    }
  }

  // 2. touch-action: none bloqueando rolagem ou zoom
  for (const el of elements) {
    if (isInsideAuditorHost(el) || !isElementVisible(el, win)) {
      continue;
    }
    const tag = el.tagName.toLowerCase();
    const role = (el.getAttribute('role') || '').toLowerCase();
    if (tag === 'canvas' || role === 'slider' || role === 'application') {
      continue;
    }
    const st = getCachedComputedStyle(el, win);
    const inline = (el.getAttribute('style') || '').toLowerCase();
    const blocksTouch = st.touchAction === 'none' || /\btouch-action\s*:\s*none\b/.test(inline);
    if (!blocksTouch) {
      continue;
    }
    const rect = el.getBoundingClientRect();
    const isLargeOrContainer =
      (rect.width >= 180 && rect.height >= 120) ||
      el.children.length > 0 ||
      (el.textContent || '').trim().length > 20;
    if (isLargeOrContainer) {
      issueCounter.value += 1;
      issues.push(
        makeV13Issue(
          `iq13-touch-${issueCounter.value}`,
          'usability-touch-action-blocks-scroll-or-zoom',
          '1.4.4 Redimensionar Texto',
          'AA',
          'usability',
          'CSS touch-action: none pode bloquear rolagem ou zoom em dispositivos móveis',
          'Aplicar touch-action: none em containers grandes impede gestos de rolagem e zoom por pinça em telas sensíveis ao toque.',
          'Use touch-action: pan-y pinch-zoom; (ou limite none apenas ao controle interativo de arraste).',
          el,
          win,
        ),
      );
    }
  }

  // 3. Tema escuro sem color-scheme: dark
  if (rootEl) {
    const bodyStyle = getCachedComputedStyle(rootEl, win);
    const bgParsed = tryParseCssColor(bodyStyle.backgroundColor);
    const hasOpaqueBg = Boolean(bgParsed && bgParsed.a >= 0.8);
    const isDarkBg = hasOpaqueBg && bgParsed ? computeRelativeLuminance(bgParsed) < 0.12 : false;
    if (isDarkBg) {
      const metaColorScheme = doc.querySelector('meta[name="color-scheme"]');
      const metaVal = (metaColorScheme?.getAttribute('content') || '').toLowerCase();
      const htmlStyle = doc.documentElement
        ? getCachedComputedStyle(doc.documentElement, win)
        : null;
      const cssHasDarkScheme =
        metaVal.includes('dark') ||
        (bodyStyle.colorScheme || '').toLowerCase().includes('dark') ||
        (htmlStyle?.colorScheme || '').toLowerCase().includes('dark') ||
        /color-scheme\s*:\s*[^;]*\bdark\b/i.test(combinedCss);
      if (!cssHasDarkScheme) {
        issueCounter.value += 1;
        issues.push(
          makeV13Issue(
            `iq13-color-scheme-${issueCounter.value}`,
            'usability-missing-color-scheme-for-dark-theme',
            '1.4.3 Contraste (Mínimo)',
            'AA',
            'usability',
            'Página com fundo escuro sem declaração color-scheme: dark',
            'Sem color-scheme: dark, barras de rolagem, <select>, checkboxes e calendários nativos permanecem claros, gerando contraste brusco.',
            'Adicione <meta name="color-scheme" content="dark light"> e color-scheme: dark; no CSS do tema escuro.',
            rootEl,
            win,
            `background-color: ${bodyStyle.backgroundColor}`,
          ),
        );
      }
    }
  }

  // 4. scroll-behavior: smooth sem prefers-reduced-motion
  if (rootEl) {
    const inlineHtmlSmooth = /scroll-behavior\s*:\s*smooth/i.test(
      `${doc.documentElement?.getAttribute('style') || ''} ${doc.body?.getAttribute('style') || ''}`,
    );
    const cssSmooth = /scroll-behavior\s*:\s*smooth/i.test(combinedCss);
    if (inlineHtmlSmooth || cssSmooth) {
      const hasReducedMotionFallback =
        /@media[^{]*prefers-reduced-motion\s*:\s*reduce[^{]*\{[\s\S]*?scroll-behavior\s*:\s*auto/i.test(
          combinedCss,
        );
      if (!hasReducedMotionFallback) {
        issueCounter.value += 1;
        issues.push(
          makeV13Issue(
            `iq13-smooth-scroll-${issueCounter.value}`,
            'usability-smooth-scroll-ignores-reduced-motion',
            '2.3.3 Animação por Interações',
            'AA',
            'usability',
            'scroll-behavior: smooth sem fallback em prefers-reduced-motion: reduce',
            'Rolagem animada global sem respeito à preferência de movimento reduzido pode causar desconforto vestibular.',
            'Adicione @media (prefers-reduced-motion: reduce) { html { scroll-behavior: auto; } }.',
            doc.documentElement || rootEl,
            win,
            'scroll-behavior: smooth',
          ),
        );
      }
    }
  }

  // 5. z-index extremo (>= 99999) em elementos não-modais
  let zIndexCount = 0;
  for (const el of elements) {
    if (zIndexCount >= 5 || isInsideAuditorHost(el) || !isElementVisible(el, win)) {
      continue;
    }
    if (el.matches(MODAL_LIKE_SELECTOR) || el.closest(MODAL_LIKE_SELECTOR)) {
      continue;
    }
    const st = getCachedComputedStyle(el, win);
    const zRaw = st.zIndex || (el as HTMLElement).style?.zIndex || '';
    const zNum = Number(zRaw);
    if (Number.isFinite(zNum) && zNum >= 99999) {
      zIndexCount += 1;
      issueCounter.value += 1;
      issues.push(
        makeV13Issue(
          `iq13-zindex-${issueCounter.value}`,
          'usability-extreme-z-index-layering',
          '2.4.11 Foco Não Obscurecido (Mínimo)',
          'AA',
          'usability',
          `z-index extremo (${zNum}) em elemento não-modal`,
          'Valores exagerados de z-index em banners/widgets flutuantes podem cobrir modais, menus e controles em foco.',
          'Adote uma escala de camadas documentada (ex.: header 100, dropdown 200, modal 1000, toast 1100).',
          el,
          win,
          `z-index: ${zNum}`,
        ),
      );
    }
  }

  // 6. <meta charset> ausente ou <meta name="viewport"> duplicada
  if (rootEl) {
    const hasHeadMetadata = Boolean(doc.head && doc.head.querySelector('title, meta, link, style'));
    const hasCharsetMeta =
      Boolean(doc.querySelector('meta[charset]')) ||
      Array.from(doc.querySelectorAll('meta[http-equiv]')).some(
        (m) =>
          (m.getAttribute('http-equiv') || '').toLowerCase() === 'content-type' &&
          /charset=/i.test(m.getAttribute('content') || ''),
      );
    const viewportMetas = Array.from(doc.querySelectorAll('meta[name="viewport"]'));
    if ((hasHeadMetadata && !hasCharsetMeta) || viewportMetas.length > 1) {
      const reasons: string[] = [];
      if (hasHeadMetadata && !hasCharsetMeta) {
        reasons.push('<meta charset="utf-8"> ausente');
      }
      if (viewportMetas.length > 1) {
        reasons.push(`${viewportMetas.length} tags <meta name="viewport"> duplicadas`);
      }
      issueCounter.value += 1;
      issues.push(
        makeV13Issue(
          `iq13-meta-${issueCounter.value}`,
          'usability-missing-charset-or-duplicate-viewport',
          '4.1.2 Nome, Função, Valor',
          'A',
          'usability',
          `Metadados críticos no <head>: ${reasons.join(' e ')}`,
          'Falta de charset pode corromper acentos PT-BR e viewports duplicadas criam comportamento imprevisível em celulares.',
          'Inclua exatamente uma <meta charset="utf-8"> e uma única <meta name="viewport" content="width=device-width, initial-scale=1">.',
          doc.head || rootEl,
          win,
          reasons.join('; '),
        ),
      );
    }
  }

  // 7. SVG inline excessivamente pesado (>50KB ou >300 nós internos)
  for (const svg of Array.from(doc.querySelectorAll('svg'))) {
    if (isInsideAuditorHost(svg)) {
      continue;
    }
    const htmlLen = svg.outerHTML.length;
    const nodeCount = svg.querySelectorAll('*').length;
    if (htmlLen > 50000 || nodeCount > 300) {
      issueCounter.value += 1;
      issues.push(
        makeV13Issue(
          `iq13-svg-bloat-${issueCounter.value}`,
          'usability-oversized-inline-svg-bloat',
          '1.1.1 Conteúdo Não Textual',
          'A',
          'usability',
          `SVG inline excessivo (${nodeCount} nós, ~${Math.round(htmlLen / 1024)} KB)`,
          'SVGs muito pesados embutidos no HTML aumentam o tamanho do DOM e degradam leitores de tela e dispositivos móveis.',
          'Otimize o arquivo (ex.: SVGO), remova nós redundantes ou carregue como <img src="..." alt="..."> externo.',
          svg,
          win,
          `<svg nodes=${nodeCount} bytes=${htmlLen}>`,
        ),
      );
    }
  }

  // 8. aria-roledescription / aria-keyshortcuts incorretos ou conflitantes
  for (const el of elements) {
    if (isInsideAuditorHost(el)) {
      continue;
    }
    const roleDesc = (el.getAttribute('aria-roledescription') || '').trim();
    const roleAttr = (el.getAttribute('role') || '').trim();
    const tag = el.tagName.toLowerCase();
    if (roleDesc && !roleAttr && !NATIVE_SEMANTIC_ROLE_TAGS.has(tag)) {
      issueCounter.value += 1;
      issues.push(
        makeV13Issue(
          `iq13-roledesc-${issueCounter.value}`,
          'a11y-aria-roledescription-or-keyshortcuts-misuse',
          '4.1.2 Nome, Função, Valor',
          'A',
          'screen-reader',
          `aria-roledescription="${roleDesc}" sem role semântico válido`,
          'Aplicar aria-roledescription em elemento genérico (<div>/<span>) sem role explícito confunde tecnologias assistivas.',
          'Defina um role válido (ex.: role="region") ou remova aria-roledescription.',
          el,
          win,
        ),
      );
    }

    const shortcuts = (el.getAttribute('aria-keyshortcuts') || '').trim();
    if (shortcuts) {
      const tokens = shortcuts.split(/\s+/).filter(Boolean);
      const conflict = tokens.find((tok) => RESERVED_KEYSHORTCUT_RE.test(tok));
      if (conflict) {
        issueCounter.value += 1;
        issues.push(
          makeV13Issue(
            `iq13-keyshortcut-${issueCounter.value}`,
            'a11y-aria-roledescription-or-keyshortcuts-misuse',
            '4.1.2 Nome, Função, Valor',
            'A',
            'screen-reader',
            `aria-keyshortcuts "${conflict}" conflita com atalho do navegador ou leitor de tela`,
            'Atalhos simples (H, L, B, D, F, T, K) ou comandos padrão (Ctrl+C/V/F/P, Tab, Enter, Escape) interferem em tecnologias assistivas.',
            'Escolha combinações com modificadores (ex.: Alt+Shift+A) ou permita desativar/remapear o atalho (WCAG 2.1.4).',
            el,
            win,
          ),
        );
      }
    }
  }

  return issues;
}
