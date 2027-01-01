export interface MountPanelModalOptions {
  shadowRoot: ShadowRoot;
  panelEl: HTMLElement;
  closeExisting: () => boolean;
  onMounted: (modalEl: HTMLElement, previousFocus: HTMLElement | null) => void;
  modalEl: HTMLElement;
  focusSelector?: string;
  announcement?: string;
  onAnnounce?: (message: string) => void;
}

/**
 * Monta um modal dentro do Painel Flutuante preservando o foco anterior,
 * fechando qualquer modal ativo, movendo foco inicial e anunciando via `aria-live`.
 */
export function mountPanelModal(options: MountPanelModalOptions): HTMLElement {
  const previousFocus = options.shadowRoot.activeElement as HTMLElement | null;
  options.closeExisting();
  options.onMounted(options.modalEl, previousFocus);
  options.panelEl.appendChild(options.modalEl);
  if (options.focusSelector) {
    (options.modalEl.querySelector(options.focusSelector) as HTMLElement | null)?.focus();
  }
  if (options.announcement && options.onAnnounce) {
    options.onAnnounce(options.announcement);
  }
  return options.modalEl;
}
