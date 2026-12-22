import type { PanelDockPosition } from '../types/audit';

export const HUD_STACK_CLASS = 'auditor-hud-stack';

/**
 * Retorna (ou cria) o container único empilhado para todos os HUDs flutuantes do auditor,
 * evitando que Narrador, Monitor Live, Rastreador de Foco, Voz, Cortina e Tremor se sobreponham.
 */
export function getOrCreateHudStack(doc: Document, shadowRoot: ShadowRoot): HTMLElement {
  const existing = shadowRoot.querySelector(`.${HUD_STACK_CLASS}`) as HTMLElement | null;
  if (existing) {
    return existing;
  }
  const stack = doc.createElement('div');
  stack.className = HUD_STACK_CLASS;
  stack.setAttribute('data-hud-stack', 'true');
  shadowRoot.appendChild(stack);
  return stack;
}

/**
 * Posiciona o stack de HUDs no lado oposto ao dock atual do painel lateral/inferior.
 */
export function syncHudStackDockPosition(shadowRoot: ShadowRoot, dock: PanelDockPosition): void {
  const stack = shadowRoot.querySelector(`.${HUD_STACK_CLASS}`) as HTMLElement | null;
  if (!stack) {
    return;
  }
  stack.classList.toggle('dock-left', dock === 'left');
  stack.classList.toggle('dock-bottom', dock === 'bottom');
}
