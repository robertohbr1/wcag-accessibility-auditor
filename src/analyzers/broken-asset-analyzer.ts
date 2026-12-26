import { getOwnerWindow } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isInsideAuditorHost,
} from '../dom/element-inspector';
import { getCachedComputedStyle } from '../dom/layout-snapshot-cache';
import { AuditIssue } from '../types/audit';

export interface FailedAssetEntry {
  url: string;
  status?: number;
}

const FONT_URL_RE = /\.(?:woff2?|ttf|otf|eot)(?:$|[?#])/i;

function normalizeUrlForMatch(raw: string): string {
  return raw
    .trim()
    .replace(/^['"]|['"]$/g, '')
    .split('#')[0];
}

function urlMatches(candidate: string, failedUrl: string): boolean {
  const a = normalizeUrlForMatch(candidate);
  const b = normalizeUrlForMatch(failedUrl);
  if (!a || !b) {
    return false;
  }
  if (a === b) {
    return true;
  }
  const bPath = b.replace(/^https?:\/\/[^/]+/i, '');
  const aPath = a.replace(/^https?:\/\/[^/]+/i, '');
  return Boolean(bPath && aPath && bPath === aPath && bPath.length > 4);
}

/**
 * Cruza URLs de recursos que retornaram erro HTTP (4xx/5xx) contra `background-image`,
 * folhas de estilo `<link rel="stylesheet">` e fontes (`@font-face`) da página atual.
 */
export function buildBrokenAssetIssues(
  doc: Document,
  win: Window,
  failedUrls: ReadonlyArray<FailedAssetEntry>,
): AuditIssue[] {
  if (!failedUrls || failedUrls.length === 0) {
    return [];
  }

  const issues: AuditIssue[] = [];
  const reportedKeys = new Set<string>();
  const allElements = Array.from(doc.querySelectorAll('*'));

  for (const failed of failedUrls) {
    const cleanUrl = normalizeUrlForMatch(failed.url);
    if (!cleanUrl) {
      continue;
    }
    const statusLabel = failed.status ? `HTTP ${failed.status}` : 'erro de rede';
    let matchedAny = false;

    for (const el of allElements) {
      if (isInsideAuditorHost(el)) {
        continue;
      }
      const tag = el.tagName.toLowerCase();
      if (tag === 'link') {
        const rel = (el.getAttribute('rel') || '').toLowerCase();
        const href = el.getAttribute('href') || '';
        if (rel.includes('stylesheet') && href && urlMatches(href, cleanUrl)) {
          const key = `css::${cleanUrl}`;
          if (!reportedKeys.has(key)) {
            reportedKeys.add(key);
            matchedAny = true;
            issues.push({
              id: `v97-asset-${issues.length + 1}`,
              ruleId: 'usability-broken-css-or-font-asset',
              wcagCriterion: '1.4.11 Contraste Não Textual',
              wcagLevel: 'AA',
              category: 'usability',
              severity: 'warning',
              title: `Folha de estilo falhou ao carregar (${statusLabel})`,
              description: `O recurso CSS "${cleanUrl.slice(0, 100)}" retornou ${statusLabel}, podendo quebrar layout, contraste e foco visível.`,
              recommendation:
                'Verifique o caminho, build ou permissão CORS da folha de estilo referenciada.',
              selector: buildUniqueSelector(el),
              snippet: buildElementSnippet(el),
              box: getElementBoundingBox(doc.documentElement || el, win),
              elementRef: doc.documentElement || el,
            });
          }
        }
        continue;
      }

      if (!isElementVisible(el, win)) {
        continue;
      }
      const style = getCachedComputedStyle(el, getOwnerWindow(el, win));
      const bgImg = style.backgroundImage || '';
      if (
        bgImg &&
        bgImg !== 'none' &&
        bgImg.includes('url(') &&
        urlMatchesBgImage(bgImg, cleanUrl)
      ) {
        const selector = buildUniqueSelector(el);
        const key = `bg::${selector}::${cleanUrl}`;
        if (!reportedKeys.has(key)) {
          reportedKeys.add(key);
          matchedAny = true;
          issues.push({
            id: `v97-asset-${issues.length + 1}`,
            ruleId: 'usability-broken-css-or-font-asset',
            wcagCriterion: '1.4.11 Contraste Não Textual',
            wcagLevel: 'AA',
            category: 'usability',
            severity: 'warning',
            title: `Imagem de fundo CSS falhou ao carregar (${statusLabel})`,
            description: `O elemento usa background-image apontando para "${cleanUrl.slice(0, 100)}", que falhou (${statusLabel}), afetando contraste e hierarquia visual.`,
            recommendation:
              'Corrija a URL da imagem CSS ou defina um background-color de fallback com contraste adequado.',
            selector,
            snippet: buildElementSnippet(el),
            box: getElementBoundingBox(el, win),
            elementRef: el,
          });
        }
      }
    }

    if (!matchedAny && FONT_URL_RE.test(cleanUrl)) {
      const key = `font::${cleanUrl}`;
      if (!reportedKeys.has(key) && doc.documentElement) {
        reportedKeys.add(key);
        issues.push({
          id: `v97-asset-${issues.length + 1}`,
          ruleId: 'usability-broken-css-or-font-asset',
          wcagCriterion: '1.4.11 Contraste Não Textual',
          wcagLevel: 'AA',
          category: 'usability',
          severity: 'warning',
          title: `Fonte web falhou ao carregar (${statusLabel})`,
          description: `A fonte "${cleanUrl.slice(0, 100)}" retornou ${statusLabel}, podendo gerar caracteres quebrados (tofu) em ícones ou tipografia inconsistente.`,
          recommendation:
            'Corrija o arquivo/URL da fonte e mantenha uma família fallback legível ou migre ícones para SVG inline.',
          selector: 'html',
          snippet: '<html>',
          box: getElementBoundingBox(doc.documentElement, win),
          elementRef: doc.documentElement,
        });
      }
    }
  }

  return issues;
}

function urlMatchesBgImage(bgImageValue: string, failedUrl: string): boolean {
  const re = /url\(\s*([^)]+)\s*\)/gi;
  let match: RegExpExecArray | null = re.exec(bgImageValue);
  while (match !== null) {
    if (urlMatches(match[1], failedUrl)) {
      return true;
    }
    match = re.exec(bgImageValue);
  }
  return false;
}
