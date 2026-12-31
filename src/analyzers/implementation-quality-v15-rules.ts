import { computeAccessibleName } from '../dom/accessible-name';
import { getCachedComputedStyle } from '../dom/layout-snapshot-cache';
import { isElementVisible, isInsideAuditorHost } from '../dom/element-inspector';
import { AuditCategory, AuditIssue } from '../types/audit';
import { createImplementationQualityIssue } from './implementation-quality-shared';

const NON_SUBMIT_BTN_V15_RE =
  /^(?:cancelar|fechar|limpar|voltar|ver\s+senha|mostrar|ocultar|adicionar|remover|excluir|ajuda|anterior|pr[oó]ximo|cancel|close|reset|back|show|hide|toggle|add|remove|delete|prev|next|[+\-×])$/i;
const RESPONSIVE_TABLE_DISPLAY_SET = new Set([
  'block',
  'flex',
  'inline-flex',
  'grid',
  'inline-grid',
  'contents',
]);
const VIEWPORT_FONT_LOCK_RE =
  /font-size\s*:\s*[^;]*(?:\d+(?:\.\d+)?|\.\d+)(?:vw|vh|vmin|vmax)\b[^;]*/gi;

function makeV15Issue(
  id: string,
  ruleId: string,
  wcagCriterion: string,
  wcagLevel: 'A' | 'AA',
  category: AuditCategory,
  severity: 'error' | 'warning',
  title: string,
  description: string,
  recommendation: string,
  element: Element,
  win: Window,
  snippetOverride?: string,
): AuditIssue {
  const base = createImplementationQualityIssue({
    id,
    ruleId,
    wcagCriterion,
    wcagLevel,
    title,
    description,
    recommendation,
    element,
    win,
  });
  return {
    ...base,
    category,
    severity,
    ...(snippetOverride ? { snippet: snippetOverride.slice(0, 180) } : {}),
  };
}

function parseSimpleRgbOrHex(raw: string): [number, number, number] | null {
  const val = raw.trim().toLowerCase();
  const hexMatch = val.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hexMatch) {
    const h = hexMatch[1];
    const full = h.length === 3 ? `${h[0]}${h[0]}${h[1]}${h[1]}${h[2]}${h[2]}` : h;
    return [
      parseInt(full.slice(0, 2), 16),
      parseInt(full.slice(2, 4), 16),
      parseInt(full.slice(4, 6), 16),
    ];
  }
  const rgbMatch = val.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  if (rgbMatch) {
    return [Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3])];
  }
  return null;
}

function hasCloseColor(a: string, b: string): boolean {
  const ca = parseSimpleRgbOrHex(a);
  const cb = parseSimpleRgbOrHex(b);
  if (!ca || !cb) {
    return a.trim().toLowerCase() === b.trim().toLowerCase();
  }
  return (
    Math.abs(ca[0] - cb[0]) <= 18 && Math.abs(ca[1] - cb[1]) <= 18 && Math.abs(ca[2] - cb[2]) <= 18
  );
}

/**
 * Executa as 7 novas regras DOM/CSS de acessibilidade, Top Layer e implementação (v15.0).
 */
export function analyzeV15ImplementationQualityRules(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  // 1. Top Layer: popovertarget inválido, <dialog open> estático e modal sem inert no fundo
  for (const trigger of Array.from(doc.querySelectorAll('[popovertarget]'))) {
    if (isInsideAuditorHost(trigger) || !isElementVisible(trigger, win)) {
      continue;
    }
    const targetId = (trigger.getAttribute('popovertarget') || '').trim();
    const targetEl = targetId ? doc.getElementById(targetId) : null;
    if (!targetEl || !targetEl.hasAttribute('popover')) {
      issueCounter.value += 1;
      issues.push(
        makeV15Issue(
          `iq15-popover-${issueCounter.value}`,
          'a11y-popover-or-dialog-top-layer-misuse',
          '4.1.2 Nome, Função, Valor',
          'A',
          'screen-reader',
          'error',
          `Botão com popovertarget="${targetId}" aponta para alvo inexistente ou sem atributo popover`,
          'Sem um elemento correspondente marcado com popover, o acionamento falha e leitores de tela não recebem o vínculo.',
          `Crie o elemento alvo com id="${targetId}" e atributo popover="auto" (ou corrija popovertarget).`,
          trigger,
          win,
        ),
      );
    }
  }

  for (const dlg of Array.from(doc.querySelectorAll('dialog[open]'))) {
    if (isInsideAuditorHost(dlg) || !isElementVisible(dlg, win)) {
      continue;
    }
    let isModalNative = false;
    try {
      isModalNative = dlg.matches(':modal');
    } catch {
      isModalNative = false;
    }
    if (
      !isModalNative &&
      dlg.getAttribute('aria-modal') !== 'false' &&
      !dlg.hasAttribute('data-non-modal')
    ) {
      issueCounter.value += 1;
      issues.push(
        makeV15Issue(
          `iq15-dialog-open-${issueCounter.value}`,
          'a11y-popover-or-dialog-top-layer-misuse',
          '4.1.2 Nome, Função, Valor',
          'A',
          'screen-reader',
          'error',
          'Elemento <dialog open> declarado estaticamente sem showModal()',
          'O atributo open no HTML não cria foco aprisionado (focus trap), não fecha com Escape nem torna o fundo inerte.',
          'Abra diálogos modais via JavaScript com dialog.showModal() ou marque aria-modal="false" se for painel não modal.',
          dlg,
          win,
        ),
      );
    }
  }

  const openModal = doc.querySelector(
    'dialog[open][aria-modal="true"], [role="dialog"][aria-modal="true"]',
  );
  if (openModal && !isInsideAuditorHost(openModal) && isElementVisible(openModal, win)) {
    for (const mainEl of Array.from(doc.querySelectorAll('main'))) {
      if (
        isInsideAuditorHost(mainEl) ||
        mainEl.contains(openModal) ||
        openModal.contains(mainEl) ||
        !isElementVisible(mainEl, win)
      ) {
        continue;
      }
      if (!mainEl.hasAttribute('inert') && mainEl.getAttribute('aria-hidden') !== 'true') {
        issueCounter.value += 1;
        issues.push(
          makeV15Issue(
            `iq15-modal-inert-${issueCounter.value}`,
            'a11y-popover-or-dialog-top-layer-misuse',
            '4.1.2 Nome, Função, Valor',
            'A',
            'screen-reader',
            'error',
            'Modal aberto sem atributo inert ou aria-hidden="true" no <main> de fundo',
            'Sem tornar o conteúdo de fundo inerte, usuários de teclado e leitores de tela podem vazar para trás do modal.',
            'Aplique inert (e aria-hidden="true") nos irmãos do modal enquanto ele estiver aberto.',
            mainEl,
            win,
          ),
        );
      }
    }
  }

  // 2. Tabelas responsivas perdendo papel semântico com display block/flex/grid/contents
  for (const table of Array.from(doc.querySelectorAll('table'))) {
    if (isInsideAuditorHost(table) || !isElementVisible(table, win)) {
      continue;
    }
    const role = (table.getAttribute('role') || '').trim().toLowerCase();
    if (role === 'presentation' || role === 'none' || role === 'table' || role === 'grid') {
      continue;
    }
    const hasBrokenDisplay = [
      table,
      ...Array.from(table.querySelectorAll('thead, tbody, tr, th, td')).slice(0, 12),
    ].some((node) => {
      const st = getCachedComputedStyle(node, win);
      const disp = (st.display || '').trim().toLowerCase();
      return RESPONSIVE_TABLE_DISPLAY_SET.has(disp);
    });
    if (hasBrokenDisplay) {
      issueCounter.value += 1;
      issues.push(
        makeV15Issue(
          `iq15-tbl-role-${issueCounter.value}`,
          'a11y-responsive-table-role-lost',
          '1.3.1 Informações e Relações',
          'A',
          'screen-reader',
          'warning',
          'Tabela de dados perdeu semântica nativa por causa de display CSS não tabular',
          'Aplicar display block/flex/grid/contents em table/tr/td faz leitores de tela (ex.: VoiceOver) perderem linhas e colunas.',
          'Adicione role="table", role="row" e role="cell"/"columnheader" ou mantenha o display tabular.',
          table,
          win,
        ),
      );
    }
  }

  // 3. <form> aninhado ou <button> não-envio sem type="button" (complementando forms com 1 botão ou type="")
  for (const form of Array.from(doc.querySelectorAll('form'))) {
    if (isInsideAuditorHost(form) || !isElementVisible(form, win)) {
      continue;
    }
    const nested = form.querySelector('form');
    if (nested) {
      issueCounter.value += 1;
      issues.push(
        makeV15Issue(
          `iq15-nested-form-${issueCounter.value}`,
          'usability-nested-form-or-button-missing-type',
          '4.1.2 Nome, Função, Valor',
          'A',
          'usability',
          'warning',
          'Formulário aninhado (<form> dentro de <form>) detectado',
          'HTML não permite formulários aninhados; navegadores descartam o <form> interno e causam envios incorretos.',
          'Separe os formulários como irmãos no DOM ou associe campos externos usando o atributo form="id".',
          nested,
          win,
        ),
      );
    }
    const buttons = Array.from(form.querySelectorAll('button')).filter((b) =>
      isElementVisible(b, win),
    );
    for (const btn of buttons) {
      const hasTypeAttr = btn.hasAttribute('type');
      const rawType = (btn.getAttribute('type') || '').trim();
      const missingOrEmpty = !hasTypeAttr || rawType === '';
      if (!missingOrEmpty) {
        continue;
      }
      // Evita duplicar casos com 2+ botões sem atributo type já tratados em checkButtonsMissingTypeInForms
      if (!hasTypeAttr && buttons.length >= 2) {
        continue;
      }
      const name = computeAccessibleName(btn, doc).trim();
      if (NON_SUBMIT_BTN_V15_RE.test(name)) {
        issueCounter.value += 1;
        issues.push(
          makeV15Issue(
            `iq15-btn-type-${issueCounter.value}`,
            'usability-nested-form-or-button-missing-type',
            '4.1.2 Nome, Função, Valor',
            'A',
            'usability',
            'warning',
            `Botão "${name}" dentro de <form> está sem type="button"`,
            'Por padrão, <button> sem type atua como submit e pode enviar o formulário acidentalmente.',
            'Adicione explicitamente type="button" para ações auxiliares ou type="submit" se for envio.',
            btn,
            win,
          ),
        );
      }
    }
  }

  // 4. Tipografia travada em unidades de viewport (vw/vh) sem clamp() ou rem
  const rootEl = doc.body || doc.documentElement;
  for (const el of elements) {
    if (isInsideAuditorHost(el) || !isElementVisible(el, win)) {
      continue;
    }
    const inlineStyle = el.getAttribute('style') || '';
    if (!inlineStyle || !/font-size/i.test(inlineStyle)) {
      continue;
    }
    const matches = inlineStyle.match(VIEWPORT_FONT_LOCK_RE) || [];
    for (const decl of matches) {
      if (!/clamp\s*\(/i.test(decl) && !/\b(?:rem|em|px)\b/i.test(decl)) {
        issueCounter.value += 1;
        issues.push(
          makeV15Issue(
            `iq15-vw-font-${issueCounter.value}`,
            'usability-viewport-unit-font-lock',
            '1.4.4 Redimensionar Texto',
            'AA',
            'usability',
            'warning',
            'Tamanho de fonte travado em unidade de viewport (vw/vh) sem clamp()',
            'Fontes definidas apenas em vw/vh não respondem corretamente ao zoom de 200% do navegador.',
            'Use clamp(1rem, 2.5vw, 2.5rem) para manter fluidez responsiva sem travar o zoom.',
            el,
            win,
            decl,
          ),
        );
      }
    }
  }
  if (rootEl) {
    for (const styleTag of Array.from(doc.querySelectorAll('style'))) {
      if (isInsideAuditorHost(styleTag)) {
        continue;
      }
      const cssText = styleTag.textContent || '';
      const matches = cssText.match(VIEWPORT_FONT_LOCK_RE) || [];
      for (const decl of matches) {
        if (!/clamp\s*\(/i.test(decl) && !/\b(?:rem|em|px)\b/i.test(decl)) {
          issueCounter.value += 1;
          issues.push(
            makeV15Issue(
              `iq15-vw-css-${issueCounter.value}`,
              'usability-viewport-unit-font-lock',
              '1.4.4 Redimensionar Texto',
              'AA',
              'usability',
              'warning',
              'Regra CSS define font-size apenas em unidade de viewport (vw/vh)',
              'Regras com vw/vh sem clamp() ou rem impedem que usuários com baixa visão ampliem o texto via zoom.',
              'Substitua por clamp(1rem, ..., ...rem) ou combine com unidade rem via calc().',
              rootEl,
              win,
              decl,
            ),
          );
          break;
        }
      }
    }
  }

  // 5. Placeholder indistinguível do texto real ou disabled estilizado como clicável
  let reportedPlaceholderStyle = false;
  for (const styleTag of Array.from(doc.querySelectorAll('style'))) {
    if (isInsideAuditorHost(styleTag) || reportedPlaceholderStyle) {
      continue;
    }
    const css = styleTag.textContent || '';
    const phMatch = css.match(/::placeholder\s*\{([^}]+)\}/i);
    if (!phMatch) {
      continue;
    }
    const phBody = phMatch[1];
    const hasOpacityOne = /opacity\s*:\s*1(?:\.0)?\b/i.test(phBody);
    const phColorMatch = phBody.match(/(?:^|;)\s*color\s*:\s*([^;!]+)/i);
    const inpMatch = css.match(/(?:^|\})\s*(?:input|textarea)\s*\{([^}]+)\}/i);
    const inpColorMatch = inpMatch?.[1]?.match(/(?:^|;)\s*color\s*:\s*([^;!]+)/i);
    if (hasOpacityOne && phColorMatch && inpColorMatch) {
      if (hasCloseColor(phColorMatch[1], inpColorMatch[1])) {
        reportedPlaceholderStyle = true;
        issueCounter.value += 1;
        issues.push(
          makeV15Issue(
            `iq15-ph-color-${issueCounter.value}`,
            'usability-placeholder-indistinguishable-from-value',
            '1.4.3 Contraste (Mínimo)',
            'AA',
            'usability',
            'warning',
            'Estilo ::placeholder quase idêntico à cor do texto preenchido',
            'Com opacity: 1 e cor muito próxima ao texto real, o usuário confunde placeholder com valor já preenchido.',
            'Use uma cor secundária com contraste mínimo de 4.5:1 claramente distinta do valor digitado.',
            rootEl || styleTag,
            win,
            phMatch[0].slice(0, 140),
          ),
        );
      }
    }
  }

  for (const disabledEl of Array.from(doc.querySelectorAll('[disabled]'))) {
    if (isInsideAuditorHost(disabledEl) || !isElementVisible(disabledEl, win)) {
      continue;
    }
    const inline = (disabledEl.getAttribute('style') || '').toLowerCase();
    if (/opacity\s*:\s*1\b/.test(inline) && /cursor\s*:\s*pointer\b/.test(inline)) {
      issueCounter.value += 1;
      issues.push(
        makeV15Issue(
          `iq15-disabled-look-${issueCounter.value}`,
          'usability-placeholder-indistinguishable-from-value',
          '1.4.3 Contraste (Mínimo)',
          'AA',
          'usability',
          'warning',
          'Controle desabilitado parece ativo e clicável (opacity: 1 + cursor: pointer)',
          'Indicar cursor de clique em um controle disabled confunde o usuário e gera cliques frustrados.',
          'Remova cursor: pointer (use cursor: not-allowed) e diferencie visualmente o estado desabilitado.',
          disabledEl,
          win,
        ),
      );
    }
  }

  // 6. Links internos #âncora quebrados (exceto skip links já tratados ou anchors vazios)
  for (const link of Array.from(doc.querySelectorAll('a[href^="#"]'))) {
    if (isInsideAuditorHost(link) || !isElementVisible(link, win)) {
      continue;
    }
    const href = (link.getAttribute('href') || '').trim();
    if (
      href === '#' ||
      href === '#top' ||
      href === '#!' ||
      href.startsWith('#/') ||
      link.hasAttribute('role') ||
      link.hasAttribute('onclick') ||
      link.hasAttribute('data-toggle') ||
      link.hasAttribute('data-bs-toggle')
    ) {
      continue;
    }
    const targetId = decodeURIComponent(href.slice(1));
    if (!targetId) {
      continue;
    }
    const text = (link.textContent || '').toLowerCase();
    if (/\b(pular|ir para o conte|skip to)\b/i.test(text)) {
      continue;
    }
    const existsById = Boolean(doc.getElementById(targetId));
    const existsByName = Boolean(doc.querySelector(`[name="${targetId.replace(/"/g, '\\"')}"]`));
    if (!existsById && !existsByName) {
      issueCounter.value += 1;
      issues.push(
        makeV15Issue(
          `iq15-anchor-${issueCounter.value}`,
          'usability-broken-internal-anchor-link',
          '2.4.4 Finalidade do Link (Em Contexto)',
          'A',
          'usability',
          'warning',
          `Link interno "${href}" aponta para âncora inexistente`,
          'Clicar no link não leva o usuário nem o foco a nenhuma seção da página.',
          `Crie o elemento com id="${targetId}" ou atualize o href para um destino válido.`,
          link,
          win,
        ),
      );
    }
  }

  // 7. aria-owns com ID inexistente, auto-referência ou ciclo
  const ownsMap = new Map<Element, string[]>();
  for (const el of Array.from(doc.querySelectorAll('[aria-owns]'))) {
    if (isInsideAuditorHost(el)) {
      continue;
    }
    const tokens = (el.getAttribute('aria-owns') || '')
      .split(/\s+/)
      .map((t) => t.trim())
      .filter(Boolean);
    ownsMap.set(el, tokens);
    for (const targetId of tokens) {
      const targetEl = doc.getElementById(targetId);
      if (!targetEl || targetEl === el) {
        issueCounter.value += 1;
        issues.push(
          makeV15Issue(
            `iq15-owns-${issueCounter.value}`,
            'a11y-aria-owns-invalid-or-circular',
            '1.3.1 Informações e Relações',
            'A',
            'screen-reader',
            'error',
            targetEl === el
              ? `Atributo aria-owns="${targetId}" cria auto-referência`
              : `Atributo aria-owns="${targetId}" aponta para ID inexistente`,
            'Referências inválidas ou auto-referenciadas corrompem a árvore de acessibilidade.',
            'Aponte aria-owns apenas para IDs existentes distintos do próprio elemento.',
            el,
            win,
          ),
        );
      }
    }
  }

  const reportedCycle = new Set<Element>();
  const detectCycle = (node: Element, stack: Set<Element>): boolean => {
    if (stack.has(node)) {
      return true;
    }
    const targets = ownsMap.get(node);
    if (!targets) {
      return false;
    }
    stack.add(node);
    for (const id of targets) {
      const next = doc.getElementById(id);
      if (next && next !== node && detectCycle(next, stack)) {
        stack.delete(node);
        return true;
      }
    }
    stack.delete(node);
    return false;
  };
  for (const el of ownsMap.keys()) {
    if (!reportedCycle.has(el) && detectCycle(el, new Set<Element>())) {
      reportedCycle.add(el);
      issueCounter.value += 1;
      issues.push(
        makeV15Issue(
          `iq15-owns-cycle-${issueCounter.value}`,
          'a11y-aria-owns-invalid-or-circular',
          '1.3.1 Informações e Relações',
          'A',
          'screen-reader',
          'error',
          'Ciclo detectado em referências aria-owns',
          'Relacionamentos circulares em aria-owns causam loops ou perda de nós em leitores de tela.',
          'Remova a referência circular para manter uma árvore ARIA acíclica.',
          el,
          win,
        ),
      );
    }
  }

  return issues;
}
