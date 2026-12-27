import { buildUniqueSelector, isInsideAuditorHost } from '../dom/element-inspector';

const SKIP_TEXT_RE = /\b(?:pular|ir\s+para|saltar|skip|conte[uú]do|main)\b/i;

export interface SkipLinkVerificationItem {
  selector: string;
  text: string;
  href: string;
  visibleOnFocus: boolean;
  targetExists: boolean;
  targetFocusableOrReceivedFocus: boolean;
  passed: boolean;
  notes: string[];
}

export interface SkipLinkVerificationReport {
  ranAtIso: string;
  testedCount: number;
  passed: boolean;
  summary: string;
  items: SkipLinkVerificationItem[];
}

function isVisuallyShownOnFocus(el: Element, win: Window): boolean {
  const style = win.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden') {
    return false;
  }
  const opacity = parseFloat(style.opacity || '1');
  if (Number.isFinite(opacity) && opacity <= 0.05) {
    return false;
  }
  const clip = (style.clip || '').replace(/\s+/g, '');
  if (clip === 'rect(0px,0px,0px,0px)' || clip === 'rect(0,0,0,0)') {
    return false;
  }
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) {
    // Em ambientes headless sem layout real (ex.: JSDOM), não reprovar apenas por retângulo 0x0
    // se não houver CSS explícito escondendo fora da tela.
    const leftVal = parseFloat(style.left || '0');
    const topVal = parseFloat(style.top || '0');
    if (leftVal <= -500 || topVal <= -500) {
      return false;
    }
    return true;
  }
  return rect.width > 4 && rect.height > 4 && rect.right > 0 && rect.bottom > 0;
}

function isSkipCandidate(link: HTMLAnchorElement): boolean {
  const href = (link.getAttribute('href') || '').trim();
  if (!href.startsWith('#') || href.length <= 1) {
    return false;
  }
  const text = (link.textContent || '').trim();
  return (
    SKIP_TEXT_RE.test(text) ||
    link.classList.contains('skip-link') ||
    link.classList.contains('skip-to-content')
  );
}

/**
 * Testa em tempo real os skip-links da página: foca o link, confirma se fica visível no `:focus`,
 * aciona o clique e verifica se o foco moveu para o alvo (`tabindex="-1"` ou descendente focável).
 */
export function verifySkipLinksLive(doc: Document, win: Window): SkipLinkVerificationReport {
  const allAnchors = Array.from(doc.querySelectorAll('a[href^="#"]'))
    .filter((el): el is HTMLAnchorElement => !isInsideAuditorHost(el))
    .slice(0, 12);
  const candidates = allAnchors.filter(isSkipCandidate);

  if (candidates.length === 0) {
    return {
      ranAtIso: new Date().toISOString(),
      testedCount: 0,
      passed: false,
      summary: 'Nenhum skip-link encontrado nos primeiros 12 links da página.',
      items: [],
    };
  }

  const prevActive = doc.activeElement as HTMLElement | null;
  const prevScrollX = win.scrollX || 0;
  const prevScrollY = win.scrollY || 0;
  const items: SkipLinkVerificationItem[] = [];

  try {
    for (const link of candidates.slice(0, 4)) {
      const href = (link.getAttribute('href') || '').trim();
      const targetId = href.slice(1);
      const notes: string[] = [];

      if (typeof link.focus === 'function') {
        link.focus({ preventScroll: true });
      }
      const visibleOnFocus = isVisuallyShownOnFocus(link, win);
      if (!visibleOnFocus) {
        notes.push('O skip-link permanece oculto/fora da tela mesmo ao receber foco.');
      }

      const target = targetId ? doc.getElementById(targetId) : null;
      const targetExists = Boolean(target);
      let targetFocusableOrReceivedFocus = false;

      if (!target) {
        notes.push(`Alvo "#${targetId}" não encontrado no DOM.`);
      } else {
        if (typeof link.click === 'function') {
          link.click();
        }
        const activeAfter = doc.activeElement;
        const movedToTarget = Boolean(
          activeAfter && (activeAfter === target || target.contains(activeAfter)),
        );
        const targetTabIndex = target.getAttribute('tabindex');
        const hasValidTabIndex = targetTabIndex !== null && /^-?\d+$/.test(targetTabIndex.trim());
        const nativeFocusable = target.matches('a[href], button, input, select, textarea');

        if (
          !movedToTarget &&
          hasValidTabIndex &&
          typeof (target as HTMLElement).focus === 'function'
        ) {
          (target as HTMLElement).focus({ preventScroll: true });
        }
        const activePostFocus = doc.activeElement;
        targetFocusableOrReceivedFocus =
          movedToTarget ||
          Boolean(
            activePostFocus && (activePostFocus === target || target.contains(activePostFocus)),
          ) ||
          hasValidTabIndex ||
          nativeFocusable;

        if (!targetFocusableOrReceivedFocus) {
          notes.push(
            `O alvo "#${targetId}" não recebeu foco nem possui tabindex="-1" para fixar a leitura.`,
          );
        }
      }

      const passed = visibleOnFocus && targetExists && targetFocusableOrReceivedFocus;
      items.push({
        selector: buildUniqueSelector(link),
        text: (link.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60),
        href,
        visibleOnFocus,
        targetExists,
        targetFocusableOrReceivedFocus,
        passed,
        notes,
      });
    }
  } finally {
    if (prevActive && prevActive.isConnected && typeof prevActive.focus === 'function') {
      try {
        prevActive.focus({ preventScroll: true });
      } catch {
        // Ignora caso o elemento anterior não aceite foco
      }
    }
    if (typeof win.scrollTo === 'function') {
      try {
        win.scrollTo(prevScrollX, prevScrollY);
      } catch {
        // Ambientes sem suporte a scrollTo (JSDOM)
      }
    }
  }

  const passedCount = items.filter((item) => item.passed).length;
  const allPassed = passedCount === items.length;
  return {
    ranAtIso: new Date().toISOString(),
    testedCount: items.length,
    passed: allPassed,
    summary: allPassed
      ? `${passedCount}/${items.length} skip-link(s) visíveis no foco e com destino funcional.`
      : `${passedCount}/${items.length} skip-link(s) aprovados; revise os alertas de foco/visibilidade.`,
    items,
  };
}
