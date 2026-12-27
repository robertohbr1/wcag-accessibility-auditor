import {
  buildUniqueSelector,
  isElementVisible,
  isInsideAuditorHost,
} from '../dom/element-inspector';
import type { ApplyHtmlEditHandler } from './live-html-preview';
import { createUiElement } from './panel-filter-bar';

export type MediaItemKind = 'img' | 'svg' | 'video';
export type MediaItemStatus = 'missing' | 'suspect' | 'decorative' | 'ok';

export interface PageMediaGalleryItem {
  id: string;
  kind: MediaItemKind;
  selector: string;
  src?: string;
  alt: string | null;
  ariaLabel: string | null;
  ariaHidden: boolean;
  role: string | null;
  width: number;
  height: number;
  status: MediaItemStatus;
  element: Element;
}

export interface MediaGalleryCallbacks {
  onApplyHtmlEdit?: ApplyHtmlEditHandler;
  onHighlightElement?: (element: Element) => void;
  onAnnounce?: (message: string) => void;
}

const SUSPECT_ALT_RE =
  /^(?:img|image|imagem|foto|photo|picture|banner|logo|icon|icone|\d+)(?:\.(?:png|jpe?g|webp|svg|gif))?$/i;

function classifyMediaStatus(
  kind: MediaItemKind,
  alt: string | null,
  ariaLabel: string | null,
  ariaHidden: boolean,
  role: string | null,
): MediaItemStatus {
  if (ariaHidden || role === 'presentation' || role === 'none') {
    return 'decorative';
  }
  if (kind === 'img') {
    if (alt === null) {
      return ariaLabel && ariaLabel.trim() ? 'ok' : 'missing';
    }
    const clean = alt.trim();
    if (!clean) {
      return 'decorative';
    }
    if (SUSPECT_ALT_RE.test(clean)) {
      return 'suspect';
    }
    return 'ok';
  }
  if (ariaLabel && ariaLabel.trim()) {
    return 'ok';
  }
  if (kind === 'svg') {
    return 'missing';
  }
  return 'suspect';
}

/**
 * Coleta as imagens, SVGs visíveis e vídeos da página para revisão e edição em lote na Galeria de Mídias.
 */
export function collectPageMediaItems(doc: Document, win: Window): PageMediaGalleryItem[] {
  const items: PageMediaGalleryItem[] = [];
  const elements = Array.from(doc.querySelectorAll('img, svg, video'));
  let counter = 0;

  for (const el of elements) {
    if (isInsideAuditorHost(el) || !isElementVisible(el, win)) {
      continue;
    }
    const tag = el.tagName.toLowerCase() as MediaItemKind;
    const rect = el.getBoundingClientRect();
    const width = Math.round(rect.width || (el as HTMLImageElement).naturalWidth || 0);
    const height = Math.round(rect.height || (el as HTMLImageElement).naturalHeight || 0);
    if (tag === 'svg' && el.closest('svg') !== el) {
      continue;
    }
    const alt = tag === 'img' ? el.getAttribute('alt') : null;
    const ariaLabel = el.getAttribute('aria-label');
    const ariaHidden = el.getAttribute('aria-hidden') === 'true';
    const role = el.getAttribute('role');
    const src =
      tag === 'img'
        ? (el as HTMLImageElement).currentSrc || el.getAttribute('src') || ''
        : tag === 'video'
          ? el.getAttribute('src') || el.querySelector('source')?.getAttribute('src') || ''
          : undefined;
    counter += 1;
    items.push({
      id: `media-gallery-${counter}`,
      kind: tag,
      selector: buildUniqueSelector(el),
      ...(src !== undefined ? { src } : {}),
      alt,
      ariaLabel,
      ariaHidden,
      role,
      width,
      height,
      status: classifyMediaStatus(tag, alt, ariaLabel, ariaHidden, role),
      element: el,
    });
    if (items.length >= 120) {
      break;
    }
  }
  return items;
}

const STATUS_BADGE_LABELS: Record<MediaItemStatus, string> = {
  missing: 'Sem alt',
  suspect: 'Revisar',
  decorative: 'Decorativa',
  ok: 'OK',
};

/**
 * Renderiza o modal da Galeria Visual de Mídias & Alt Texts com edição inline e marcação decorativa em 1 clique.
 */
export function buildMediaGalleryModal(
  doc: Document,
  items: PageMediaGalleryItem[],
  callbacks: MediaGalleryCallbacks,
  onClose: () => void,
): HTMLElement {
  let onlyPending = false;

  const backdrop = createUiElement(doc, 'div', 'shortcuts-modal-backdrop media-gallery-backdrop');
  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) {
      onClose();
    }
  });

  const modal = createUiElement(doc, 'div', 'shortcuts-modal media-gallery-modal');
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', 'Galeria Visual de Mídias e Alt Texts');

  const header = createUiElement(doc, 'div', 'shortcuts-modal-header');
  header.appendChild(createUiElement(doc, 'h3', '', 'Galeria Visual de Mídias & Alt Texts'));
  const closeBtn = createUiElement(doc, 'button', 'icon-btn', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Fechar galeria de mídias');
  closeBtn.setAttribute('data-focus-key', 'media-gallery-close');
  closeBtn.addEventListener('click', onClose);
  header.appendChild(closeBtn);
  modal.appendChild(header);

  const summaryBar = createUiElement(doc, 'div', 'media-gallery-toolbar');
  const summaryText = createUiElement(doc, 'span', 'media-gallery-summary', '');
  const filterBtn = createUiElement(doc, 'button', 'copy-btn', 'Só pendentes');
  filterBtn.type = 'button';
  filterBtn.setAttribute('aria-pressed', 'false');
  summaryBar.append(summaryText, filterBtn);
  modal.appendChild(summaryBar);

  const grid = createUiElement(doc, 'div', 'media-gallery-grid');
  modal.appendChild(grid);

  const updateSummary = (): void => {
    const missing = items.filter((i) => i.status === 'missing').length;
    const suspect = items.filter((i) => i.status === 'suspect').length;
    const deco = items.filter((i) => i.status === 'decorative').length;
    const ok = items.filter((i) => i.status === 'ok').length;
    summaryText.textContent = `${items.length} mídias · ${missing} sem alt · ${suspect} revisar · ${deco} decorativas · ${ok} OK`;
  };

  const applyEdit = (
    item: PageMediaGalleryItem,
    nextAlt: string | null,
    makeDecorative: boolean,
  ): void => {
    const clone = item.element.cloneNode(true) as Element;
    if (item.kind === 'img') {
      if (makeDecorative) {
        clone.setAttribute('alt', '');
        item.alt = '';
        item.status = 'decorative';
      } else {
        const val = (nextAlt || '').trim();
        clone.setAttribute('alt', val);
        clone.removeAttribute('aria-hidden');
        item.alt = val;
        item.ariaHidden = false;
        item.status = classifyMediaStatus(item.kind, item.alt, item.ariaLabel, false, item.role);
      }
    } else if (makeDecorative) {
      clone.setAttribute('aria-hidden', 'true');
      item.ariaHidden = true;
      item.status = 'decorative';
    } else {
      const val = (nextAlt || '').trim();
      clone.setAttribute('aria-label', val);
      clone.removeAttribute('aria-hidden');
      item.ariaLabel = val;
      item.ariaHidden = false;
      item.status = classifyMediaStatus(item.kind, item.alt, item.ariaLabel, false, item.role);
    }

    if (callbacks.onApplyHtmlEdit) {
      callbacks.onApplyHtmlEdit(`media-gallery-${item.id}`, item.element, clone.outerHTML);
    } else if (item.kind === 'img') {
      item.element.setAttribute('alt', item.alt ?? '');
    } else if (makeDecorative) {
      item.element.setAttribute('aria-hidden', 'true');
    } else {
      item.element.setAttribute('aria-label', item.ariaLabel ?? '');
    }
    callbacks.onAnnounce?.(
      makeDecorative
        ? `${item.kind.toUpperCase()} marcada como decorativa.`
        : `Texto alternativo atualizado em ${item.selector}.`,
    );
    updateSummary();
    renderGrid();
  };

  const renderGrid = (): void => {
    grid.innerHTML = '';
    const visible = onlyPending
      ? items.filter((i) => i.status === 'missing' || i.status === 'suspect')
      : items;
    if (visible.length === 0) {
      grid.appendChild(
        createUiElement(doc, 'div', 'empty-state', 'Nenhuma mídia encontrada neste filtro.'),
      );
      return;
    }

    for (const item of visible) {
      const card = createUiElement(doc, 'article', `media-card media-status-${item.status}`);
      const thumb = createUiElement(doc, 'div', 'media-card-thumb');
      if (item.kind === 'img' && item.src) {
        const img = doc.createElement('img');
        img.src = item.src;
        img.alt = item.alt ?? '';
        img.loading = 'lazy';
        thumb.appendChild(img);
      } else {
        thumb.appendChild(
          createUiElement(doc, 'span', 'media-kind-badge', item.kind.toUpperCase()),
        );
      }
      card.appendChild(thumb);

      const meta = createUiElement(doc, 'div', 'media-card-meta');
      meta.appendChild(
        createUiElement(
          doc,
          'span',
          `pill pill-media-${item.status}`,
          STATUS_BADGE_LABELS[item.status],
        ),
      );
      if (item.width > 0 || item.height > 0) {
        meta.appendChild(
          createUiElement(doc, 'span', 'media-card-dims', `${item.width}×${item.height}px`),
        );
      }
      card.appendChild(meta);

      const input = doc.createElement('input');
      input.type = 'text';
      input.className = 'media-alt-input';
      input.placeholder =
        item.kind === 'img' ? 'Texto alternativo (alt)...' : 'aria-label descritivo...';
      input.value = item.kind === 'img' ? (item.alt ?? '') : (item.ariaLabel ?? '');
      input.setAttribute('aria-label', `Texto alternativo de ${item.selector}`);
      card.appendChild(input);

      const actions = createUiElement(doc, 'div', 'media-card-actions');
      const saveBtn = createUiElement(doc, 'button', 'copy-btn', 'Aplicar');
      saveBtn.type = 'button';
      saveBtn.addEventListener('click', () => applyEdit(item, input.value, false));

      const decoBtn = createUiElement(
        doc,
        'button',
        'copy-btn',
        item.kind === 'img' ? 'Decorativa (alt="")' : 'Decorativa (hidden)',
      );
      decoBtn.type = 'button';
      decoBtn.addEventListener('click', () => applyEdit(item, '', true));

      actions.append(saveBtn, decoBtn);
      if (callbacks.onHighlightElement) {
        const focusBtn = createUiElement(doc, 'button', 'copy-btn', '⌖');
        focusBtn.type = 'button';
        focusBtn.setAttribute('aria-label', `Destacar ${item.selector}`);
        focusBtn.addEventListener('click', () => callbacks.onHighlightElement?.(item.element));
        actions.appendChild(focusBtn);
      }
      card.appendChild(actions);
      grid.appendChild(card);
    }
  };

  filterBtn.addEventListener('click', () => {
    onlyPending = !onlyPending;
    filterBtn.setAttribute('aria-pressed', String(onlyPending));
    filterBtn.textContent = onlyPending ? 'Mostrar todas' : 'Só pendentes';
    renderGrid();
  });

  updateSummary();
  renderGrid();
  backdrop.appendChild(modal);
  return backdrop;
}
