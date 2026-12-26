import {
  buildUniqueSelector,
  isElementVisible,
  isInsideAuditorHost,
} from '../dom/element-inspector';

export interface AuditableRegionOption {
  id: string;
  label: string;
  selector: string;
  elementRef: Element;
}

const REGION_SELECTOR = 'dialog[open], [role="dialog"], header, nav, main, form, aside, footer';

function formatRegionLabel(el: Element, counters: Map<string, number>): string {
  const tag = el.tagName.toLowerCase();
  const isDialog = tag === 'dialog' || el.getAttribute('role') === 'dialog';
  const ariaLabel = (el.getAttribute('aria-label') || '').trim();
  const key = isDialog ? 'dialog' : tag;
  const count = (counters.get(key) ?? 0) + 1;
  counters.set(key, count);

  const baseName = isDialog
    ? 'Modal aberto'
    : tag === 'header'
      ? 'Cabeçalho'
      : tag === 'nav'
        ? 'Menu / Nav'
        : tag === 'main'
          ? 'Conteúdo (<main>)'
          : tag === 'form'
            ? 'Formulário'
            : tag === 'aside'
              ? 'Barra lateral'
              : 'Rodapé';

  if (ariaLabel) {
    return `${baseName}: ${ariaLabel.slice(0, 26)}`;
  }
  return count > 1 || tag === 'form' || tag === 'nav' ? `${baseName} #${count}` : baseName;
}

/**
 * Descobre landmarks, modais abertos e formulários visíveis na página para oferecer
 * escopo rápido de auditoria em 1 clique.
 */
export function discoverAuditableRegions(doc: Document, win: Window): AuditableRegionOption[] {
  const options: AuditableRegionOption[] = [];
  const seen = new Set<Element>();
  const counters = new Map<string, number>();

  for (const el of Array.from(doc.querySelectorAll(REGION_SELECTOR))) {
    if (options.length >= 16 || seen.has(el) || isInsideAuditorHost(el)) {
      continue;
    }
    if (!isElementVisible(el, win)) {
      continue;
    }
    seen.add(el);
    const selector = buildUniqueSelector(el);
    options.push({
      id: `region-${options.length + 1}`,
      label: formatRegionLabel(el, counters),
      selector,
      elementRef: el,
    });
  }
  return options;
}
