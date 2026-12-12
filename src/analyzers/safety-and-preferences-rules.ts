import { getOwnerWindow } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isHiddenFromScreenReader,
} from '../dom/element-inspector';
import { AuditIssue } from '../types/audit';

const FOCUS_PSEUDO_PATTERN = /:focus-visible|:focus-within|:focus/g;
const FLASH_PROPERTY_PATTERN = /(opacity|visibility|background-color|background|filter)/i;
const MOTION_INSTRUCTION_PATTERN =
  /\b(agite\s+(?:o|seu)?\s*(?:aparelho|celular|dispositivo|telefone)|incline\s+(?:o|seu)?\s*(?:aparelho|celular|dispositivo)|shake\s+(?:your\s+)?(?:device|phone)|tilt\s+(?:your\s+)?(?:device|phone))\b/i;
const MOTION_FALLBACK_BUTTON_PATTERN =
  /\b(atualizar|recarregar|desfazer|alternar|refresh|reload|undo|toggle)\b/i;

function parseDurationSeconds(raw: string): number {
  const first = (raw || '').split(',')[0]?.trim().toLowerCase() || '';
  if (!first) {
    return 0;
  }
  if (first.endsWith('ms')) {
    const val = parseFloat(first.slice(0, -2));
    return Number.isNaN(val) ? 0 : val / 1000;
  }
  if (first.endsWith('s')) {
    const val = parseFloat(first.slice(0, -1));
    return Number.isNaN(val) ? 0 : val;
  }
  return 0;
}

function parseIterationCount(raw: string): number {
  const first = (raw || '').split(',')[0]?.trim().toLowerCase() || '';
  if (first === 'infinite') {
    return Infinity;
  }
  const parsed = parseFloat(first);
  return Number.isNaN(parsed) ? 1 : parsed;
}

function collectFlashingKeyframeNames(doc: Document): Set<string> {
  const names = new Set<string>();
  const inspectKeyframesText = (name: string, bodyText: string): void => {
    if (name && FLASH_PROPERTY_PATTERN.test(bodyText)) {
      names.add(name.trim().toLowerCase());
    }
  };

  for (const sheet of Array.from(doc.styleSheets)) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }
    for (const rule of Array.from(rules)) {
      if ('name' in rule && 'cssRules' in rule) {
        const kfRule = rule as { name: string; cssRules: CSSRuleList };
        const bodyText = Array.from(kfRule.cssRules)
          .map((r) => r.cssText || '')
          .join(' ');
        inspectKeyframesText(kfRule.name, bodyText);
      }
    }
  }

  for (const styleEl of Array.from(doc.querySelectorAll('style'))) {
    const css = styleEl.textContent || '';
    for (const match of css.matchAll(/@keyframes\s+([a-zA-Z0-9_-]+)\s*\{([\s\S]*?\}\s*)\}/gi)) {
      inspectKeyframesText(match[1], match[2]);
    }
  }

  return names;
}

function checkFlashingAnimations(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const flashingKeyframes = collectFlashingKeyframeNames(doc);
  if (flashingKeyframes.size === 0) {
    return [];
  }

  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (!isElementVisible(el, win)) {
      continue;
    }
    const style = getOwnerWindow(el, win).getComputedStyle(el);
    const animName = (style.animationName || '').split(',')[0]?.trim().toLowerCase() || '';
    if (!animName || animName === 'none' || !flashingKeyframes.has(animName)) {
      continue;
    }

    const durationSec = parseDurationSeconds(style.animationDuration || '');
    const iterations = parseIterationCount(style.animationIterationCount || '');
    // WCAG 2.3.1: >= 3 flashes por segundo equivale a ciclo < 0.34s repetindo >= 3 vezes
    if (durationSec <= 0 || durationSec >= 0.34 || iterations < 3) {
      continue;
    }

    const hz = (1 / durationSec).toFixed(1);
    issueCounter.value += 1;
    issues.push({
      id: `safety-flash-${issueCounter.value}`,
      ruleId: 'flashing-animation-seizure-risk',
      wcagCriterion: '2.3.1 Três Flashes ou Abaixo do Limite',
      wcagLevel: 'A',
      category: 'keyboard',
      severity: 'error',
      title: `Animação intermitente rápida (~${hz} Hz) pode causar convulsões fotossensíveis`,
      description: `O elemento utiliza @keyframes "${animName}" com duração de ${durationSec.toFixed(2)}s (~${hz} flashes/s), acima do limite seguro de 3 flashes por segundo.`,
      recommendation:
        'Aumente a duração da animação para >= 0.5s, remova flashes abruptos de opacidade/cor e respeite prefers-reduced-motion: reduce.',
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box: getElementBoundingBox(el, win),
      elementRef: el,
    });
  }

  return issues;
}

function isSinglePrintableShortcutToken(token: string): boolean {
  const trimmed = token.trim();
  if (!trimmed || trimmed.includes('+')) {
    return false;
  }
  return trimmed.length === 1 && /[\p{L}\p{N}\p{P}\p{S}]/u.test(trimmed);
}

function checkSingleCharShortcuts(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const el of elements) {
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }
    const rawShortcuts = (
      el.getAttribute('aria-keyshortcuts') ||
      el.getAttribute('data-shortcut') ||
      ''
    ).trim();
    if (!rawShortcuts) {
      continue;
    }

    const tokens = rawShortcuts.split(/\s+/).filter(Boolean);
    const singleCharTokens = tokens.filter(isSinglePrintableShortcutToken);
    if (singleCharTokens.length === 0) {
      continue;
    }

    issueCounter.value += 1;
    issues.push({
      id: `safety-shortcut-${issueCounter.value}`,
      ruleId: 'single-char-shortcut-risk',
      wcagCriterion: '2.1.4 Atalhos de Tecla de Caractere',
      wcagLevel: 'A',
      category: 'keyboard',
      severity: 'warning',
      title: `Atalho de caractere único ("${singleCharTokens.join(', ')}") sem tecla modificadora`,
      description:
        'Atalhos baseados em uma única letra, número ou pontuação interferem com comandos de voz (controle por voz) e digitação assistiva.',
      recommendation:
        'Exija tecla modificadora (ex.: Alt+S ou Control+K), permita desativar/remapear o atalho ou ative-o somente quando o componente estiver focado.',
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box: getElementBoundingBox(el, win),
      elementRef: el,
    });
  }

  return issues;
}

function checkMotionActuationFallback(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const el of elements) {
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }
    const hasMotionAttr =
      el.hasAttribute('data-shake-action') ||
      el.hasAttribute('data-tilt-action') ||
      el.hasAttribute('ondevicemotion') ||
      el.hasAttribute('ondeviceorientation');

    const ownText = (el.textContent || '').replace(/\s+/g, ' ').trim();
    const isTextHost =
      el.tagName === 'P' ||
      el.tagName === 'DIV' ||
      el.tagName === 'SPAN' ||
      el.tagName === 'SECTION';
    const hasMotionText =
      isTextHost && ownText.length <= 220 && MOTION_INSTRUCTION_PATTERN.test(ownText);

    if (!hasMotionAttr && !hasMotionText) {
      continue;
    }

    const container = el.closest('section, form, main, article, div') || el.parentElement;
    const hasUiFallback = container
      ? Array.from(container.querySelectorAll('button, [role="button"], a[href]')).some(
          (btn) =>
            isElementVisible(btn, win) &&
            MOTION_FALLBACK_BUTTON_PATTERN.test(
              btn.textContent || btn.getAttribute('aria-label') || '',
            ),
        )
      : false;
    if (hasUiFallback) {
      continue;
    }

    issueCounter.value += 1;
    issues.push({
      id: `safety-motion-${issueCounter.value}`,
      ruleId: 'motion-actuation-no-ui-fallback',
      wcagCriterion: '2.5.4 Acionamento por Movimento',
      wcagLevel: 'A',
      category: 'keyboard',
      severity: 'warning',
      title: 'Ação acionada por movimento físico sem botão alternativo visível',
      description:
        'Funcionalidades disparadas ao agitar ou inclinar o aparelho impedem usuários com mobilidade reduzida ou dispositivos montados em suporte.',
      recommendation:
        'Forneça um botão visível equivalente (ex.: "Desfazer" ou "Atualizar") e permita desativar o acionamento por sensores.',
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box: getElementBoundingBox(el, win),
      elementRef: el,
    });
  }

  return issues;
}

function collectForcedColorsFocusSelectors(doc: Document): {
  boxShadowWithoutTransparentOutline: string[];
  hasForcedColorsMediaFocus: boolean;
} {
  const unsafeSelectors: string[] = [];
  let hasForcedColorsMediaFocus = false;

  for (const sheet of Array.from(doc.styleSheets)) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }

    for (const rule of Array.from(rules)) {
      if ('media' in rule && 'cssRules' in rule) {
        const mediaRule = rule as CSSMediaRule;
        if (/forced-colors\s*:\s*active/i.test(mediaRule.media.mediaText || '')) {
          for (const inner of Array.from(mediaRule.cssRules)) {
            if (
              'selectorText' in inner &&
              String((inner as CSSStyleRule).selectorText).includes(':focus')
            ) {
              hasForcedColorsMediaFocus = true;
            }
          }
        }
        continue;
      }

      if (!('selectorText' in rule) || !('style' in rule)) {
        continue;
      }
      const styleRule = rule as CSSStyleRule;
      if (!styleRule.selectorText.includes(':focus')) {
        continue;
      }
      const st = styleRule.style;
      const cssText = styleRule.cssText || '';
      const rawOutline = (st.outline || st.getPropertyValue('outline') || '').trim().toLowerCase();
      const outlineRemoved =
        rawOutline === 'none' ||
        rawOutline === '0' ||
        st.outlineStyle === 'none' ||
        st.outlineWidth === '0px' ||
        /\boutline\s*:\s*(?:none|0)\b/i.test(cssText);
      const rawBoxShadow = (st.boxShadow || st.getPropertyValue('box-shadow') || '').trim();
      const hasBoxShadow =
        (Boolean(rawBoxShadow) && rawBoxShadow !== 'none') ||
        /\bbox-shadow\s*:\s*(?!none\b)/i.test(cssText);
      const outlineColor = (st.outlineColor || st.getPropertyValue('outline-color') || '')
        .trim()
        .toLowerCase();
      const hasTransparentOutlineFallback =
        (outlineColor === 'transparent' ||
          /\boutline(?:-color)?\s*:[^;]*transparent/i.test(cssText)) &&
        st.outlineStyle !== 'none';

      if (outlineRemoved && hasBoxShadow && !hasTransparentOutlineFallback) {
        unsafeSelectors.push(styleRule.selectorText);
      }
    }
  }

  return { boxShadowWithoutTransparentOutline: unsafeSelectors, hasForcedColorsMediaFocus };
}

function stripFocusPseudos(rawSelector: string): string {
  return rawSelector
    .split(',')
    .map((part) => part.replace(FOCUS_PSEUDO_PATTERN, '').trim() || '*')
    .join(',');
}

function checkForcedColorsOutlineFocus(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const { boxShadowWithoutTransparentOutline, hasForcedColorsMediaFocus } =
    collectForcedColorsFocusSelectors(doc);

  if (boxShadowWithoutTransparentOutline.length === 0 || hasForcedColorsMediaFocus) {
    return [];
  }

  const issues: AuditIssue[] = [];
  const flaggedElements = new Set<Element>();

  for (const rawSelector of boxShadowWithoutTransparentOutline) {
    const baseSelector = stripFocusPseudos(rawSelector);
    for (const el of elements) {
      if (flaggedElements.has(el) || !isElementVisible(el, win)) {
        continue;
      }
      try {
        if (!el.matches(baseSelector)) {
          continue;
        }
      } catch {
        continue;
      }
      flaggedElements.add(el);
      issueCounter.value += 1;
      issues.push({
        id: `forced-colors-focus-${issueCounter.value}`,
        ruleId: 'forced-colors-outline-none',
        wcagCriterion: '1.4.11 / 2.4.7 Foco em Alto Contraste (Forced Colors)',
        wcagLevel: 'AA',
        category: 'keyboard',
        severity: 'warning',
        title: 'Foco usa apenas box-shadow com outline: none (invisível no modo Forced Colors)',
        description: `A regra "${rawSelector}" remove o outline e depende exclusivamente de box-shadow, que é descartado pelo modo de Alto Contraste do Windows (forced-colors: active).`,
        recommendation:
          'Substitua outline: none por outline: 2px solid transparent; outline-offset: 2px; ou defina contorno explícito dentro de @media (forced-colors: active).',
        selector: buildUniqueSelector(el),
        snippet: buildElementSnippet(el),
        box: getElementBoundingBox(el, win),
        elementRef: el,
      });
    }
  }

  return issues;
}

/**
 * Avalia espessura mínima do anel de foco (WCAG 2.4.13 Aparência do Foco — Nível AAA opt-in).
 */
export function checkFocusAppearanceAaa(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const thinRules: Array<{ selectorText: string; widthPx: number }> = [];

  for (const sheet of Array.from(doc.styleSheets)) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }
    for (const rule of Array.from(rules)) {
      if (!('selectorText' in rule) || !('style' in rule)) {
        continue;
      }
      const styleRule = rule as CSSStyleRule;
      if (!styleRule.selectorText.includes(':focus')) {
        continue;
      }
      const cssText = styleRule.cssText || '';
      const rawWidth =
        (styleRule.style.outlineWidth || '').trim().toLowerCase() ||
        (styleRule.style.outline || '').match(/(\d+(?:\.\d+)?px)/i)?.[1]?.toLowerCase() ||
        cssText.match(/\boutline(?:-width)?\s*:[^;]*?(\d+(?:\.\d+)?px)/i)?.[1]?.toLowerCase() ||
        '';
      if (!rawWidth.endsWith('px')) {
        continue;
      }
      const widthPx = parseFloat(rawWidth);
      if (!Number.isNaN(widthPx) && widthPx > 0 && widthPx < 2) {
        thinRules.push({ selectorText: styleRule.selectorText, widthPx });
      }
    }
  }

  if (thinRules.length === 0) {
    return [];
  }

  const issues: AuditIssue[] = [];
  const seen = new Set<Element>();
  for (const rule of thinRules) {
    const baseSelector = stripFocusPseudos(rule.selectorText);
    for (const el of elements) {
      if (seen.has(el) || !isElementVisible(el, win)) {
        continue;
      }
      try {
        if (!el.matches(baseSelector)) {
          continue;
        }
      } catch {
        continue;
      }
      seen.add(el);
      issueCounter.value += 1;
      issues.push({
        id: `aaa-focus-app-${issueCounter.value}`,
        ruleId: 'focus-appearance-aaa',
        wcagCriterion: '2.4.13 Aparência do Foco',
        wcagLevel: 'AAA',
        category: 'keyboard',
        severity: 'warning',
        title: `Contorno de foco fino (${rule.widthPx}px < 2px — AAA)`,
        description: `A regra "${rule.selectorText}" usa outline-width de ${rule.widthPx}px, abaixo da espessura mínima de 2px recomendada pelo critério 2.4.13 (AAA).`,
        recommendation: 'Aumente outline-width para pelo menos 2px com contraste >= 3.0:1.',
        selector: buildUniqueSelector(el),
        snippet: buildElementSnippet(el),
        box: getElementBoundingBox(el, win),
        elementRef: el,
      });
    }
  }

  return issues;
}

/**
 * Executa regras de segurança contra flashes (2.3.1), atalhos de caractere único (2.1.4),
 * acionamento por movimento (2.5.4) e foco compatível com Forced Colors (1.4.11 / 2.4.7).
 */
export function analyzeSafetyAndPreferencesRules(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  return [
    ...checkFlashingAnimations(doc, win, elements, issueCounter),
    ...checkSingleCharShortcuts(win, elements, issueCounter),
    ...checkMotionActuationFallback(win, elements, issueCounter),
    ...checkForcedColorsOutlineFocus(doc, win, elements, issueCounter),
  ];
}
