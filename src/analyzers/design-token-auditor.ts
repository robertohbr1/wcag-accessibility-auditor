import {
  AuditIssue,
  DesignTokenColor,
  DesignTokenContrastReport,
  DesignTokenPairResult,
} from '../types/audit';
import { evaluateApcaContrast } from './apca-contrast';
import { computeContrastRatio, rgbaToHex, tryParseCssColor } from './color-math';
import { suggestAccessibleForegroundColor } from './color-suggestions';
import { enrichIssueWithRemediation } from './remediation-guide';

const FOREGROUND_HINT_RE =
  /(?:^|[-_.])(text|fg|foreground|ink|label|link|icon|heading|title|body-color|muted|caption|placeholder)(?:[-_.]|$)/i;
const BACKGROUND_HINT_RE =
  /(?:^|[-_.])(bg|background|surface|canvas|card|page|panel|sheet|backdrop|container)(?:[-_.]|$)/i;

function inferTokenRole(name: string): DesignTokenColor['roleHint'] {
  if (FOREGROUND_HINT_RE.test(name)) {
    return 'foreground';
  }
  if (BACKGROUND_HINT_RE.test(name)) {
    return 'background';
  }
  return 'unknown';
}

function collectCssCustomProperties(
  blockBody: string,
  theme: string,
  out: DesignTokenColor[],
): void {
  const declRe = /(--[a-zA-Z0-9_-]+)\s*:\s*([^;}{]+);?/g;
  for (const match of blockBody.matchAll(declRe)) {
    const name = match[1].trim();
    const rawVal = match[2].trim();
    const parsed = tryParseCssColor(rawVal);
    if (!parsed) {
      continue;
    }
    out.push({
      name,
      hex: rgbaToHex(parsed),
      theme,
      roleHint: inferTokenRole(name),
    });
  }
}

/**
 * Extrai tokens de cor (`--*`) de folhas CSS separando contexto padrão e tema escuro (`dark`).
 */
export function parseDesignTokensFromCss(cssText: string): DesignTokenColor[] {
  const tokens: DesignTokenColor[] = [];
  const cleaned = cssText.replace(/\/\*[\s\S]*?\*\//g, '');

  let remaining = cleaned;
  const darkMediaRe =
    /@media\s*\([^)]*prefers-color-scheme\s*:\s*dark[^)]*\)\s*\{((?:[^{}]|\{[^{}]*\})*)\}/gi;
  remaining = remaining.replace(darkMediaRe, (_full, inner: string) => {
    collectCssCustomProperties(inner, 'dark', tokens);
    return '';
  });

  const blockRe = /([^{}]+)\{([^{}]*)\}/g;
  for (const match of remaining.matchAll(blockRe)) {
    const selector = (match[1] || '').trim().toLowerCase();
    const body = match[2] || '';
    const isDarkSelector =
      selector.includes('dark') || selector.includes('high-contrast') || selector.includes('hc');
    collectCssCustomProperties(body, isDarkSelector ? 'dark' : 'default', tokens);
  }

  return tokens;
}

function walkJsonTokenTree(
  node: unknown,
  pathParts: string[],
  theme: string,
  out: DesignTokenColor[],
): void {
  if (typeof node === 'string') {
    const parsed = tryParseCssColor(node);
    if (parsed && pathParts.length > 0) {
      const name = pathParts.join('.');
      out.push({
        name,
        hex: rgbaToHex(parsed),
        theme,
        roleHint: inferTokenRole(name),
      });
    }
    return;
  }
  if (typeof node !== 'object' || node === null || Array.isArray(node)) {
    return;
  }
  const rec = node as Record<string, unknown>;
  const directVal =
    typeof rec.$value === 'string' ? rec.$value : typeof rec.value === 'string' ? rec.value : null;
  if (directVal) {
    const parsed = tryParseCssColor(directVal);
    if (parsed && pathParts.length > 0) {
      const name = pathParts.join('.');
      out.push({
        name,
        hex: rgbaToHex(parsed),
        theme,
        roleHint: inferTokenRole(name),
      });
    }
    return;
  }

  for (const [key, value] of Object.entries(rec)) {
    if (key.startsWith('$')) {
      continue;
    }
    const nextTheme =
      key.toLowerCase() === 'dark' || key.toLowerCase() === 'darkmode' ? 'dark' : theme;
    walkJsonTokenTree(value, [...pathParts, key], nextTheme, out);
  }
}

/**
 * Extrai tokens de cor de um JSON no formato W3C Design Tokens (`$value`/`value`) ou mapa plano.
 */
export function parseDesignTokensFromJson(jsonText: string): DesignTokenColor[] {
  const parsed = JSON.parse(jsonText) as unknown;
  const tokens: DesignTokenColor[] = [];
  walkJsonTokenTree(parsed, [], 'default', tokens);
  return tokens;
}

export interface DesignTokenAuditOptions {
  minRatio?: number;
  pairs?: Array<{ foreground: string; background: string; theme?: string }>;
}

/**
 * Audita contraste WCAG 2.2 e APCA de pares de tokens de design (texto × superfície) por tema.
 */
export function auditDesignTokenContrast(
  tokens: DesignTokenColor[],
  options: DesignTokenAuditOptions = {},
): DesignTokenContrastReport {
  const minRatio = options.minRatio ?? 4.5;
  const pairs: DesignTokenPairResult[] = [];
  const issues: AuditIssue[] = [];

  const byTheme = new Map<string, DesignTokenColor[]>();
  for (const t of tokens) {
    const list = byTheme.get(t.theme) || [];
    list.push(t);
    byTheme.set(t.theme, list);
  }

  const candidatePairs: Array<{ fg: DesignTokenColor; bg: DesignTokenColor }> = [];
  if (options.pairs && options.pairs.length > 0) {
    for (const pairSpec of options.pairs) {
      const theme = pairSpec.theme || 'default';
      const pool = byTheme.get(theme) || tokens;
      const fg = pool.find((t) => t.name === pairSpec.foreground);
      const bg = pool.find((t) => t.name === pairSpec.background);
      if (fg && bg) {
        candidatePairs.push({ fg, bg });
      }
    }
  } else {
    for (const [, themeTokens] of byTheme) {
      const fgTokens = themeTokens.filter((t) => t.roleHint === 'foreground');
      const bgTokens = themeTokens.filter((t) => t.roleHint === 'background');
      for (const fg of fgTokens) {
        for (const bg of bgTokens) {
          candidatePairs.push({ fg, bg });
        }
      }
    }
  }

  let counter = 0;
  for (const { fg, bg } of candidatePairs) {
    const fgRgba = tryParseCssColor(fg.hex);
    const bgRgba = tryParseCssColor(bg.hex);
    if (!fgRgba || !bgRgba) {
      continue;
    }

    const ratio = Math.round(computeContrastRatio(fgRgba, bgRgba) * 100) / 100;
    const apca = evaluateApcaContrast(fgRgba, bgRgba, 16, 400);
    const passedAA = ratio >= minRatio;
    const passedAALarge = ratio >= 3.0;
    const passedAAA = ratio >= 7.0;
    const suggestion = passedAA ? null : suggestAccessibleForegroundColor(fgRgba, bgRgba, minRatio);

    pairs.push({
      foregroundToken: fg.name,
      backgroundToken: bg.name,
      theme: fg.theme,
      foregroundHex: fg.hex,
      backgroundHex: bg.hex,
      contrastRatio: ratio,
      passedAA,
      passedAALarge,
      passedAAA,
      apcaLc: apca.apcaLc,
      apcaPassed: apca.apcaPassed,
      ...(suggestion ? { suggestedForegroundHex: suggestion.hex } : {}),
    });

    if (!passedAA) {
      counter += 1;
      issues.push(
        enrichIssueWithRemediation({
          id: `token-contrast-${counter}`,
          ruleId: 'design-token-contrast-failure',
          wcagCriterion: '1.4.3 Contraste (Mínimo)',
          wcagLevel: 'AA',
          category: 'contrast',
          severity: 'error',
          title: `Token ${fg.name} (${fg.hex}) sobre ${bg.name} (${bg.hex}) atinge ${ratio.toFixed(2)}:1 [< ${minRatio}:1]`,
          description: `No tema "${fg.theme}", o par semântico ${fg.name} sobre ${bg.name} falha no contraste mínimo WCAG AA (${ratio.toFixed(2)}:1; APCA Lc ${apca.apcaLc}).`,
          recommendation: suggestion
            ? `Ajuste o token ${fg.name} de ${fg.hex} para ${suggestion.hex} (atinge ${suggestion.contrastRatio.toFixed(2)}:1 sobre ${bg.hex}).`
            : `Escureça ou clareie o token ${fg.name} até atingir pelo menos ${minRatio}:1 sobre ${bg.name}.`,
          ...(suggestion ? { suggestedColorHex: suggestion.hex } : {}),
          selector: `[data-theme="${fg.theme}"] ${fg.name} / ${bg.name}`,
          snippet: `${fg.name}: ${fg.hex}; /* sobre ${bg.name}: ${bg.hex} */`,
        }),
      );
    }
  }

  return {
    tokensCount: tokens.length,
    pairsChecked: pairs.length,
    failuresCount: issues.length,
    pairs,
    issues,
    passed: issues.length === 0,
  };
}
