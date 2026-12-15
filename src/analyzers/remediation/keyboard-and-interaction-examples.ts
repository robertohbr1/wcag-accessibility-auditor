import { fallbackSnippet, FixExampleBuilder } from './wcag-urls';

/**
 * Exemplos práticos Antes/Depois para regras de teclado, foco, interação WCAG 2.2,
 * widgets APG, gerenciamento de rota em SPAs e modais.
 */
export const KEYBOARD_INTERACTION_EXAMPLES: Readonly<Record<string, FixExampleBuilder>> = {
  'anchor-without-href': (issue) => ({
    before: fallbackSnippet(issue, '<a onclick="abrir()">Abrir</a>'),
    after:
      '<button type="button" onclick="abrir()">Abrir</button> <!-- ou adicione href="/destino" -->',
  }),
  'interactive-role-not-focusable': (issue) => ({
    before: fallbackSnippet(issue, '<div role="button">Confirmar</div>'),
    after:
      '<button type="button">Confirmar</button> <!-- ou adicione tabindex="0" + Enter/Space -->',
  }),
  'bypass-blocks-missing': () => ({
    before: '<header>...</header>\n<div class="conteudo">...</div>',
    after:
      '<a class="sr-only-focusable" href="#conteudo">Ir para o conteúdo principal</a>\n<header>...</header>\n<main id="conteudo">...</main>',
  }),
  'focus-order-visual-jump': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<div class="reverse-row"><button>B</button><button>A</button></div>',
    ),
    after:
      '<!-- Reordene o HTML na sequência visual (A antes de B) e evite row-reverse / order -->',
  }),
  'positive-tabindex': (issue) => {
    const before = fallbackSnippet(issue, '<button tabindex="2">Avançar</button>');
    return {
      before,
      after: before.replace(/tabindex="\d+"/i, 'tabindex="0"'),
    };
  },
  'focus-outline-suppressed': (issue) => ({
    before: `${issue.selector}:focus { outline: none; }`,
    after: `${issue.selector}:focus-visible { outline: 2px solid #1d4ed8; outline-offset: 2px; }`,
  }),
  'clickable-element-not-focusable': (issue) => ({
    before: fallbackSnippet(issue, '<div onclick="abrir()">Abrir</div>'),
    after: '<button type="button" onclick="abrir()">Abrir</button>',
  }),
  'dialog-missing-label': (issue) => ({
    before: fallbackSnippet(issue, '<div role="dialog" aria-modal="true">...</div>'),
    after:
      '<div role="dialog" aria-modal="true" aria-labelledby="modal-titulo"><h2 id="modal-titulo">Confirmação</h2>...</div>',
  }),
  'dialog-missing-modal-trap': (issue) => ({
    before: fallbackSnippet(issue, '<div role="dialog" aria-label="Aviso">Texto</div>'),
    after:
      '<div role="dialog" aria-modal="true" aria-label="Aviso"><p>Texto</p><button type="button">Fechar</button></div>',
  }),
  'target-size-minimum': (issue) => ({
    before: fallbackSnippet(issue, '<button class="icon-sm">×</button> /* < 24×24px */'),
    after: `${issue.selector} { min-width: 24px; min-height: 24px; padding: 4px; }`,
  }),
  'focus-indicator-low-contrast': (issue) => ({
    before: `${issue.selector}:focus-visible { outline: 2px solid #cbd5e1; }`,
    after: `${issue.selector}:focus-visible { outline: 2px solid ${issue.suggestedColorHex || '#1d4ed8'}; outline-offset: 2px; }`,
  }),
  'focus-obscured-by-fixed': (issue) => ({
    before: `${issue.selector} { /* coberto pelo header fixo */ }`,
    after: 'html { scroll-padding-top: 72px; } /* altura da barra fixa */',
  }),
  'focus-partially-obscured-aaa': (issue) => ({
    before: fallbackSnippet(issue, 'html { scroll-behavior: smooth; }'),
    after: 'html { scroll-padding-top: 84px; scroll-padding-bottom: 64px; }',
  }),
  'animation-ignores-reduced-motion': (issue) => ({
    before: `${issue.selector} { animation: pulse 2s infinite; }`,
    after:
      '@media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }',
  }),
  'dragging-without-alternative': (issue) => ({
    before: fallbackSnippet(issue, '<div draggable="true">Card arrastável</div>'),
    after:
      '<div draggable="true">Card <button type="button" aria-label="Mover acima">↑</button><button type="button" aria-label="Mover abaixo">↓</button></div>',
  }),
  'hover-focus-content-not-dismissible': (issue) => ({
    before: fallbackSnippet(issue, '<button data-tooltip="Ajuda">?</button>'),
    after:
      '<button type="button" aria-describedby="tip-ajuda">?</button><span id="tip-ajuda" role="tooltip">Ajuda (feche com Esc)</span>',
  }),
  'pointer-gesture-without-alternative': (issue) => ({
    before: fallbackSnippet(issue, '<div class="swipe-carousel" ontouchmove="next()">...</div>'),
    after:
      '<div class="carousel"><button type="button">Anterior</button><button type="button">Próximo</button></div>',
  }),
  'pointer-down-event-cancellation': (issue) => ({
    before: fallbackSnippet(issue, '<button onmousedown="enviar()">Enviar</button>'),
    after: '<button type="button" onclick="enviar()">Enviar</button>',
  }),
  'unexpected-context-change-on-focus-or-input': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<select onchange="this.form.submit()"><option>A</option></select>',
    ),
    after:
      '<select id="filtro"><option>A</option></select> <button type="submit">Aplicar filtro</button>',
  }),
  'skip-link-broken-target': (issue) => ({
    before: fallbackSnippet(issue, '<a href="#conteudo">Ir para o conteúdo</a>'),
    after:
      '<a href="#conteudo">Ir para o conteúdo</a>\n...\n<main id="conteudo" tabindex="-1">...</main>',
  }),
  'duplicate-accesskey': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<button accesskey="s">Salvar</button> <a href="/sair" accesskey="s">Sair</a>',
    ),
    after: '<button accesskey="s">Salvar</button> <a href="/sair" accesskey="q">Sair</a>',
  }),
  'target-size-enhanced-aaa': (issue) => ({
    before: fallbackSnippet(issue, '<button class="btn-compact">OK</button> /* < 44×44px */'),
    after: `${issue.selector} { min-width: 44px; min-height: 44px; padding: 10px 14px; }`,
  }),
  'flashing-animation-seizure-risk': (issue) => ({
    before: fallbackSnippet(issue, '<div style="animation: blink 0.2s infinite">Alerta</div>'),
    after:
      '.alerta { animation: blink 1.2s ease-in-out 2; } @media (prefers-reduced-motion: reduce) { .alerta { animation: none; } }',
  }),
  'single-char-shortcut-risk': (issue) => ({
    before: fallbackSnippet(issue, '<button aria-keyshortcuts="s">Salvar</button>'),
    after: '<button aria-keyshortcuts="Alt+S">Salvar</button>',
  }),
  'motion-actuation-no-ui-fallback': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<div data-shake-action="undo">Agite o aparelho para desfazer</div>',
    ),
    after: '<div data-shake-action="undo"><button type="button">Desfazer ação</button></div>',
  }),
  'forced-colors-outline-none': (issue) => ({
    before: fallbackSnippet(
      issue,
      'button:focus { outline: none; box-shadow: 0 0 0 3px #2563eb; }',
    ),
    after:
      'button:focus-visible { outline: 2px solid transparent; outline-offset: 2px; box-shadow: 0 0 0 3px #2563eb; }',
  }),
  'focus-appearance-aaa': (issue) => ({
    before: fallbackSnippet(issue, 'button:focus-visible { outline: 1px solid #1d4ed8; }'),
    after: 'button:focus-visible { outline: 2px solid #1d4ed8; outline-offset: 2px; }',
  }),
  'disclosure-aria-expanded-not-toggled': (issue) => ({
    before: fallbackSnippet(issue, '<button aria-expanded="false">Detalhes</button>'),
    after: '<button aria-expanded="true" aria-controls="painel">Detalhes</button>',
  }),
  'tab-selection-not-updated': (issue) => ({
    before: fallbackSnippet(issue, '<button role="tab" aria-selected="false">Aba 2</button>'),
    after: '<button role="tab" aria-selected="true">Aba 2</button>',
  }),
  'modal-focus-not-moved-on-open': (issue) => ({
    before: fallbackSnippet(issue, '<div role="dialog" aria-modal="true">...</div>'),
    after: '// Ao abrir o modal: dialogEl.focus(); ou closeBtn.focus();',
  }),
  'modal-escape-not-closing': (issue) => ({
    before: fallbackSnippet(issue, '<div role="dialog" aria-modal="true">...</div>'),
    after:
      'dialogEl.addEventListener("keydown", (e) => { if (e.key === "Escape") closeModal(); });',
  }),
  'modal-focus-not-restored-on-close': (issue) => ({
    before: fallbackSnippet(issue, '<button aria-haspopup="dialog">Abrir</button>'),
    after: 'function closeModal() { modal.hidden = true; triggerBtn.focus(); }',
  }),
  'form-submit-error-not-announced': (issue) => ({
    before: fallbackSnippet(issue, '<form><input required><button>Enviar</button></form>'),
    after:
      '<form><input required aria-invalid="true"><div role="alert">Preencha os campos obrigatórios.</div></form>',
  }),
  'apg-composite-arrow-nav-broken': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<div role="tablist"><button role="tab">A</button><button role="tab">B</button></div>',
    ),
    after:
      'tablist.addEventListener("keydown", (e) => { /* ArrowRight/ArrowLeft/Home/End movem tabindex="0" e focus() */ });',
  }),
  'apg-combobox-keyboard-broken': (issue) => ({
    before: fallbackSnippet(issue, '<input role="combobox" aria-expanded="false">'),
    after:
      'combobox.addEventListener("keydown", (e) => { if (e.key === "ArrowDown") openListbox(); if (e.key === "Escape") closeListbox(); });',
  }),
  'apg-slider-keyboard-broken': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<div role="slider" tabindex="0" aria-valuenow="50" aria-valuemin="0" aria-valuemax="100"></div>',
    ),
    after:
      'slider.addEventListener("keydown", (e) => { /* ArrowRight/ArrowUp incrementam aria-valuenow; ArrowLeft/ArrowDown decrementam */ });',
  }),
  'spa-route-title-not-updated': (issue) => ({
    before: fallbackSnippet(issue, 'history.pushState({}, "", "/servicos");'),
    after: 'history.pushState({}, "", "/servicos");\ndocument.title = "Serviços — Portal Público";',
  }),
  'spa-route-focus-not-managed': (issue) => ({
    before: fallbackSnippet(issue, '<main><h1>Nova Tela</h1></main>'),
    after:
      '<main id="conteudo" tabindex="-1"><h1>Nova Tela</h1></main>\n<script>document.getElementById("conteudo").focus();</script>',
  }),
  'unsolicited-interruptive-popup': (issue) => ({
    before: fallbackSnippet(issue, '<dialog open>Assine nossa newsletter com descontos!</dialog>'),
    after:
      '<section aria-label="Newsletter"><button type="button">Assinar newsletter</button></section>',
  }),
  'concurrent-input-locked-aaa': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<button type="button" style="pointer-events: none;">Enviar</button>',
    ),
    after: '<button type="button">Enviar</button>',
  }),
};
