import { createUiElement } from './panel-filter-bar';
import { normalizeSearchText } from './panel-filter-engine';

export interface CommandPaletteItem {
  id: string;
  label: string;
  group: string;
  keywords: string;
  shortcut?: string;
  isActive?: boolean;
  run: () => void;
}

/**
 * Filtra itens da paleta rápida de comandos ignorando acentos e maiúsculas/minúsculas.
 */
export function filterCommandPaletteItems(
  items: CommandPaletteItem[],
  query: string,
): CommandPaletteItem[] {
  const normalized = normalizeSearchText(query);
  if (!normalized) {
    return items;
  }
  const tokens = normalized.split(/\s+/).filter(Boolean);
  return items.filter((item) => {
    const haystack = normalizeSearchText(`${item.label} ${item.group} ${item.keywords}`);
    return tokens.every((token) => haystack.includes(token));
  });
}

/**
 * Constrói o modal da Paleta Rápida de Comandos (`Ctrl+K`) com busca e navegação por setas.
 */
export function buildCommandPaletteModal(
  doc: Document,
  items: CommandPaletteItem[],
  onClose: () => void,
  onAnnounce?: (message: string) => void,
): HTMLElement {
  const backdrop = createUiElement(doc, 'div', 'modal-backdrop');
  backdrop.setAttribute('data-modal-kind', 'command-palette');
  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) {
      onClose();
    }
  });

  const dialog = createUiElement(doc, 'div', 'command-palette');
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-label', 'Paleta rápida de comandos');

  const header = createUiElement(doc, 'div', 'command-palette-header');
  const input = createUiElement(doc, 'input', 'search-input command-palette-input');
  input.type = 'search';
  input.placeholder = 'Buscar ação, simulador, aba ou exportação...';
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-expanded', 'true');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-controls', 'wcag-cmd-listbox');
  input.setAttribute('aria-label', 'Buscar comando');
  input.setAttribute('data-focus-key', 'command-palette-input');

  const closeBtn = createUiElement(doc, 'button', 'copy-btn', 'Esc');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Fechar paleta de comandos');
  closeBtn.addEventListener('click', onClose);
  header.append(input, closeBtn);

  const listEl = createUiElement(doc, 'div', 'command-palette-list');
  listEl.id = 'wcag-cmd-listbox';
  listEl.setAttribute('role', 'listbox');
  listEl.setAttribute('aria-label', 'Comandos disponíveis');

  let filtered: CommandPaletteItem[] = [...items];
  let selectedIndex = 0;

  const executeItem = (item: CommandPaletteItem | undefined): void => {
    if (!item) {
      return;
    }
    onClose();
    item.run();
    onAnnounce?.(`Comando executado: ${item.label}.`);
  };

  const syncSelection = (): void => {
    const optionButtons = Array.from(listEl.querySelectorAll('.command-palette-item'));
    optionButtons.forEach((node, nodeIdx) => {
      const isSelected = nodeIdx === selectedIndex;
      node.classList.toggle('selected', isSelected);
      node.setAttribute('aria-selected', String(isSelected));
      if (isSelected) {
        input.setAttribute('aria-activedescendant', node.id);
        if (typeof (node as HTMLElement).scrollIntoView === 'function') {
          (node as HTMLElement).scrollIntoView({ block: 'nearest' });
        }
      }
    });
    if (optionButtons.length === 0) {
      input.removeAttribute('aria-activedescendant');
    }
  };

  const renderList = (): void => {
    listEl.innerHTML = '';
    if (filtered.length === 0) {
      input.removeAttribute('aria-activedescendant');
      listEl.appendChild(
        createUiElement(doc, 'div', 'empty-state', 'Nenhum comando encontrado para esta busca.'),
      );
      return;
    }
    selectedIndex = Math.min(Math.max(0, selectedIndex), filtered.length - 1);
    filtered.forEach((item, index) => {
      const btn = createUiElement(
        doc,
        'button',
        `command-palette-item ${index === selectedIndex ? 'selected' : ''}`,
      );
      btn.type = 'button';
      btn.tabIndex = -1;
      btn.id = `wcag-cmd-opt-${index}`;
      btn.setAttribute('role', 'option');
      btn.setAttribute('aria-selected', String(index === selectedIndex));
      btn.setAttribute('data-command-id', item.id);

      const left = createUiElement(doc, 'span', 'command-palette-item-main');
      left.appendChild(createUiElement(doc, 'span', 'command-palette-group', item.group));
      left.appendChild(
        createUiElement(
          doc,
          'span',
          'command-palette-label',
          item.isActive ? `✓ ${item.label}` : item.label,
        ),
      );
      btn.appendChild(left);

      if (item.shortcut) {
        btn.appendChild(createUiElement(doc, 'kbd', 'shortcut-kbd', item.shortcut));
      }

      btn.addEventListener('mouseenter', () => {
        selectedIndex = index;
        syncSelection();
      });
      btn.addEventListener('click', () => executeItem(item));
      listEl.appendChild(btn);
    });
    input.setAttribute('aria-activedescendant', `wcag-cmd-opt-${selectedIndex}`);
  };

  input.addEventListener('input', () => {
    filtered = filterCommandPaletteItems(items, input.value);
    selectedIndex = 0;
    renderList();
  });

  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'Tab') {
      // Mantém o foco preso entre o campo de busca e o botão Esc.
      event.preventDefault();
      const shadowActive = (doc.activeElement?.shadowRoot?.activeElement ??
        doc.activeElement) as HTMLElement | null;
      if (shadowActive === closeBtn) {
        input.focus();
      } else {
        closeBtn.focus();
      }
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key === 'ArrowDown' && filtered.length > 0) {
      event.preventDefault();
      selectedIndex = (selectedIndex + 1) % filtered.length;
      syncSelection();
      return;
    }
    if (event.key === 'ArrowUp' && filtered.length > 0) {
      event.preventDefault();
      selectedIndex = (selectedIndex - 1 + filtered.length) % filtered.length;
      syncSelection();
      return;
    }
    if (event.key === 'Enter' && filtered.length > 0) {
      event.preventDefault();
      executeItem(filtered[selectedIndex]);
    }
  });

  renderList();
  dialog.append(header, listEl);
  backdrop.appendChild(dialog);
  return backdrop;
}

const KEYBOARD_SHORTCUTS: ReadonlyArray<{ keys: string; description: string }> = [
  { keys: 'Ctrl+K', description: 'Abrir ou fechar paleta rápida de comandos' },
  { keys: '?', description: 'Exibir ou ocultar este guia de atalhos' },
  { keys: 'Esc', description: 'Fechar modal/tooltip aberto ou minimizar o painel' },
  { keys: 'Shift+Esc', description: 'Fechar o validador e limpar overlays' },
  {
    keys: 'Alt+1 a 5',
    description: 'Alternar camadas visuais (Tab, Erros, Leitor, Landmarks, Alvos)',
  },
  { keys: 'Alt+← / Alt+→', description: 'Navegar para o erro anterior ou próximo na lista' },
  {
    keys: 'J / K / H / F / X / C',
    description:
      'No Modo Foco: próximo/anterior (J/K), destacar (H), corrigir (F), suprimir (X), copiar IA (C)',
  },
  { keys: 'Ctrl+Enter', description: 'Aplicar imediatamente no editor HTML/CSS ao vivo' },
];

/**
 * Constrói o modal de ajuda com os atalhos de teclado disponíveis no painel (`?`).
 */
export function buildShortcutsHelpModal(doc: Document, onClose: () => void): HTMLElement {
  const backdrop = createUiElement(doc, 'div', 'modal-backdrop');
  backdrop.setAttribute('data-modal-kind', 'shortcuts-help');
  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) {
      onClose();
    }
  });

  const dialog = createUiElement(doc, 'div', 'command-palette shortcuts-modal');
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-label', 'Atalhos de teclado');

  const header = createUiElement(doc, 'div', 'command-palette-header');
  header.appendChild(createUiElement(doc, 'strong', 'shortcuts-title', 'Atalhos de teclado'));
  const closeBtn = createUiElement(doc, 'button', 'copy-btn', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Fechar atalhos de teclado');
  closeBtn.setAttribute('data-focus-key', 'shortcuts-help-close');
  closeBtn.addEventListener('click', onClose);
  header.appendChild(closeBtn);

  const list = createUiElement(doc, 'dl', 'shortcuts-list');
  for (const item of KEYBOARD_SHORTCUTS) {
    const row = createUiElement(doc, 'div', 'shortcuts-row');
    const dt = createUiElement(doc, 'dt', 'shortcuts-key');
    dt.appendChild(createUiElement(doc, 'kbd', 'shortcut-kbd', item.keys));
    const dd = createUiElement(doc, 'dd', 'shortcuts-desc', item.description);
    row.append(dt, dd);
    list.appendChild(row);
  }

  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onClose();
    }
  });

  dialog.append(header, list);
  backdrop.appendChild(dialog);
  return backdrop;
}
