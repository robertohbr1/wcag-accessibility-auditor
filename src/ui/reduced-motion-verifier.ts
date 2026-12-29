import {
  buildUniqueSelector,
  isElementVisible,
  isInsideAuditorHost,
} from '../dom/element-inspector';

export interface ReducedMotionViolation {
  selector: string;
  animationDuration: string;
  transitionDuration: string;
  reason: string;
}

export interface ReducedMotionAuditReport {
  checkedCount: number;
  violations: ReducedMotionViolation[];
  passed: boolean;
}

function parseMaxDurationMs(raw: string): number {
  if (!raw || raw === 'none') {
    return 0;
  }
  let maxMs = 0;
  for (const part of raw.split(',')) {
    const trimmed = part.trim().toLowerCase();
    if (!trimmed) continue;
    if (trimmed.endsWith('ms')) {
      maxMs = Math.max(maxMs, parseFloat(trimmed) || 0);
    } else if (trimmed.endsWith('s')) {
      maxMs = Math.max(maxMs, (parseFloat(trimmed) || 0) * 1000);
    }
  }
  return maxMs;
}

/**
 * Identifica elementos que mantiveram animações ou transições longas mesmo após
 * ativar a preferência `prefers-reduced-motion: reduce`.
 */
export function auditReducedMotionCompliance(doc: Document, win: Window): ReducedMotionAuditReport {
  const violations: ReducedMotionViolation[] = [];
  let checkedCount = 0;

  for (const el of Array.from(doc.querySelectorAll('*'))) {
    if (isInsideAuditorHost(el) || !isElementVisible(el, win)) {
      continue;
    }
    const style = win.getComputedStyle(el);
    const animMs = parseMaxDurationMs(style.animationDuration || '');
    const transMs = parseMaxDurationMs(style.transitionDuration || '');
    if (animMs === 0 && transMs === 0) {
      continue;
    }
    checkedCount += 1;
    const hasInfiniteAnim = style.animationIterationCount === 'infinite';
    if (hasInfiniteAnim || animMs > 200 || transMs > 250) {
      violations.push({
        selector: buildUniqueSelector(el),
        animationDuration: style.animationDuration || '0s',
        transitionDuration: style.transitionDuration || '0s',
        reason: hasInfiniteAnim
          ? 'Animação infinita permaneceu ativa sob Reduzir Movimento.'
          : animMs > 200
            ? `animation-duration (${style.animationDuration}) acima de 200ms.`
            : `transition-duration (${style.transitionDuration}) acima de 250ms.`,
      });
    }
  }

  return {
    checkedCount,
    violations: violations.slice(0, 30),
    passed: violations.length === 0,
  };
}
