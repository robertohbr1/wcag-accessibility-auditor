import { buildUniqueSelector } from '../dom/element-inspector';
import { getCachedComputedStyle } from '../dom/layout-snapshot-cache';
import { AuditIssue, AuditReport } from '../types/audit';
import { resolveEffectiveBackground } from './background-resolver';
import { computeContrastRatio } from './color-math';
import { tryParseCssColor } from './color-parsers';

export type TouchTargetStatus = 'fail-aa' | 'pass-aa' | 'pass-aaa' | 'zero';

export interface ElementXrayReport {
  selector: string;
  tagName: string;
  touchWidthPx: number;
  touchHeightPx: number;
  touchStatus: TouchTargetStatus;
  contrastRatio?: number;
  contrastPassed?: boolean;
  focusOutlineInfo: string;
  matchedIssues: AuditIssue[];
  securityNotes: string[];
}

function collectElementSecurityNotes(el: Element, win: Window): string[] {
  const notes: string[] = [];
  const tag = el.tagName.toLowerCase();

  if (tag === 'form') {
    const action = (el.getAttribute('action') || '').trim();
    const method = (el.getAttribute('method') || 'get').trim().toLowerCase();
    const hasPwd = Boolean(el.querySelector('input[type="password"]'));
    if (/^http:\/\//i.test(action)) {
      notes.push('Form envia dados via HTTP inseguro (prefira HTTPS).');
    }
    if (hasPwd && method !== 'post') {
      notes.push('Form com senha usa método GET (altere para method="post").');
    }
    if (
      method === 'post' &&
      !Array.from(el.querySelectorAll('input[type="hidden"]')).some((inp) =>
        /(csrf|xsrf|_token|authenticity_token)/i.test(
          `${inp.getAttribute('name') || ''} ${inp.getAttribute('id') || ''}`,
        ),
      )
    ) {
      notes.push('Sem campo oculto anti-CSRF identificável.');
    }
  } else if (tag === 'a') {
    const href = (el.getAttribute('href') || '').trim();
    const target = (el.getAttribute('target') || '').trim().toLowerCase();
    const rel = (el.getAttribute('rel') || '').toLowerCase();
    if (/^javascript:/i.test(href)) {
      notes.push('Link utiliza protocolo javascript: (risco XSS/CSP).');
    }
    if (target === '_blank' && !rel.includes('noopener')) {
      notes.push('target="_blank" sem rel="noopener".');
    }
    if (/[?&](next|redirect|return|returnurl|url)=https?%3A|%2F%2F|\/\/|https?:\/\//i.test(href)) {
      try {
        const parsed = new URL(href, win.location?.href || 'https://portal.local');
        for (const [k, v] of parsed.searchParams.entries()) {
          if (
            /^(next|redirect|redirect_uri|return|returnurl|continue|goto|url|dest)$/i.test(k) &&
            /^(https?:)?\/\//i.test(v)
          ) {
            notes.push(`Parâmetro "${k}" aponta para destino externo (verificar Open Redirect).`);
            break;
          }
        }
      } catch {
        // Ignora URL malformada
      }
    }
  } else if (tag === 'iframe') {
    const sandbox = el.getAttribute('sandbox');
    if (sandbox === null) {
      notes.push('<iframe> sem atributo sandbox.');
    } else if (/allow-scripts/i.test(sandbox) && /allow-same-origin/i.test(sandbox)) {
      notes.push('sandbox combina allow-scripts + allow-same-origin (permite escape).');
    }
  } else if (tag === 'script') {
    const src = (el.getAttribute('src') || '').trim();
    if (/^https?:\/\//i.test(src) && !el.getAttribute('integrity')) {
      notes.push('Script externo sem integridade SRI (atributo integrity).');
    }
  } else if (tag === 'input' && (el.getAttribute('type') || '').toLowerCase() === 'password') {
    const ac = (el.getAttribute('autocomplete') || '').toLowerCase();
    if (!ac) {
      notes.push('Campo de senha sem autocomplete (ex.: current-password / new-password).');
    }
  }

  for (const attr of Array.from(el.attributes)) {
    if (attr.name.toLowerCase().startsWith('on')) {
      notes.push(`Handler inline "${attr.name}" dificulta CSP estrita.`);
      break;
    }
  }

  return notes;
}

/**
 * Constrói um raio-x consolidado de 1 elemento selecionado no inspetor:
 * dimensões de toque (WCAG 2.5.8/2.5.5), contraste normal, estilo de foco,
 * problemas já auditados neste nó e checagens rápidas de segurança.
 */
export function buildElementXrayReport(
  element: Element,
  _doc: Document,
  win: Window,
  report?: AuditReport,
): ElementXrayReport {
  const selector = buildUniqueSelector(element);
  const tagName = element.tagName.toLowerCase();
  const rect = element.getBoundingClientRect();
  const touchWidthPx = Math.round(rect.width);
  const touchHeightPx = Math.round(rect.height);
  const minDim = Math.min(touchWidthPx, touchHeightPx);
  const touchStatus: TouchTargetStatus =
    touchWidthPx <= 0 || touchHeightPx <= 0
      ? 'zero'
      : minDim < 24
        ? 'fail-aa'
        : minDim < 44
          ? 'pass-aa'
          : 'pass-aaa';

  const style = getCachedComputedStyle(element, win);
  let contrastRatio: number | undefined;
  let contrastPassed: boolean | undefined;
  const textSample = (element.textContent || '').trim();
  if (textSample.length > 0) {
    const fg = tryParseCssColor(style.color);
    const bgResolved = resolveEffectiveBackground(element, win);
    if (fg && bgResolved?.color) {
      const ratio = computeContrastRatio(fg, bgResolved.color);
      contrastRatio = Math.round(ratio * 100) / 100;
      const fontSize = parseFloat(style.fontSize || '16') || 16;
      const fontWeight = parseInt(style.fontWeight || '400', 10) || 400;
      const isLarge = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);
      contrastPassed = ratio >= (isLarge ? 3.0 : 4.5);
    }
  }

  const outlineStyle = style.outlineStyle || 'none';
  const outlineWidth = style.outlineWidth || '0px';
  const boxShadow =
    style.boxShadow && style.boxShadow !== 'none' ? 'box-shadow presente' : 'sem box-shadow';
  const focusOutlineInfo =
    outlineStyle === 'none' || outlineWidth === '0px'
      ? `outline: none · ${boxShadow}`
      : `outline: ${outlineWidth} ${outlineStyle} · ${boxShadow}`;

  const matchedIssues = (report?.issues ?? []).filter(
    (issue) => issue.elementRef === element || issue.selector === selector,
  );
  const securityNotes = collectElementSecurityNotes(element, win);

  return {
    selector,
    tagName,
    touchWidthPx,
    touchHeightPx,
    touchStatus,
    contrastRatio,
    contrastPassed,
    focusOutlineInfo,
    matchedIssues,
    securityNotes,
  };
}
