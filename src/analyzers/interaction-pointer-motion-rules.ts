import { computeAccessibleName } from '../dom/accessible-name';
import { findElementByIdInRoot, isInertElement } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isHiddenFromScreenReader,
} from '../dom/element-inspector';
import { AuditIssue, AuditRunOptions } from '../types/audit';

const HOVER_REVEAL_TARGET_PATTERN =
  /(tooltip|popover|dropdown|submenu|sub-menu|hover-card|menu-list|dropdown-menu)/i;
const SWIPE_CLASS_PATTERN = /\b(swipeable|pinch-zoom|touch-slider|gesture-area|drag-canvas)\b/i;
const CONTEXT_CHANGE_FOCUS_PATTERN =
  /(location\.|window\.location|document\.location|\.submit\s*\(|window\.open\s*\()/i;
const CONTEXT_CHANGE_INPUT_PATTERN =
  /(this\.form\.submit\s*\(|form\.submit\s*\(|location\.|window\.location|window\.open\s*\()/i;

const GENERIC_ERROR_TEXT_PATTERN =
  /^(?:erro|error|inv[aá]lid[oa]|campo inv[aá]lido|dado inv[aá]lido|valor inv[aá]lido|obrigat[oó]ri[oa]|campo obrigat[oó]rio|preenchimento inv[aá]lido|falha)[.!]?$/i;
const ERROR_SUGGESTION_HINT_PATTERN =
  /(informe|digite|use|formato|exemplo|ex\.|m[ií]nimo|m[aá]ximo|entre|deve|precisa|conter|caracteres|d[ií]gitos|@|\d)/i;

const DESTRUCTIVE_ACTION_PATTERN =
  /\b(excluir\s+conta|apagar\s+conta|deletar\s+conta|encerrar\s+conta|remover\s+cadastro|finalizar\s+compra|confirmar\s+pagamento|efetuar\s+pagamento|pagar(?:\s+agora|\s+guia|\s+boleto|\s+fatura|\s+taxa)?|protocolar(?:\s+requerimento|\s+recurso|\s+pedido|\s+processo)?|enviar\s+requerimento|enviar\s+recurso|transmitir\s+declara[cç][aã]o|finalizar\s+inscri[cç][aã]o|emitir\s+guia|cancelar\s+processo|excluir\s+processo|concluir\s+transfer[êe]ncia|enviar\s+declara[çc][ãa]o|assinar\s+contrato|delete\s+account|close\s+account|complete\s+purchase|confirm\s+payment|submit\s+payment|submit\s+application|place\s+order|wire\s+transfer)\b/i;
const CONFIRMATION_STEP_HINT_PATTERN =
  /\b(confirmo|confirma[çc][ãa]o|revisar|revis[ãa]o|irrevog[aá]vel|irrevers[ií]vel|confirm|review)\b/i;

/**
 * Helper compartilhado para construir achados de interação WCAG 2.1/2.2.
 */
export function makeInteractionIssueBase(
  id: string,
  ruleId: string,
  wcagCriterion: string,
  wcagLevel: 'A' | 'AA',
  category: 'keyboard' | 'contrast' | 'screen-reader',
  severity: 'error' | 'warning',
  title: string,
  description: string,
  recommendation: string,
  element: Element,
  win: Window,
): AuditIssue {
  return {
    id,
    ruleId,
    wcagCriterion,
    wcagLevel,
    category,
    severity,
    title,
    description,
    recommendation,
    selector: buildUniqueSelector(element),
    snippet: buildElementSnippet(element),
    box: getElementBoundingBox(element, win),
    elementRef: element,
  };
}

function collectHoverOnlySelectors(doc: Document): string[] {
  const allStyleRules: CSSStyleRule[] = [];
  for (const sheet of Array.from(doc.styleSheets)) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }
    for (const rule of Array.from(rules)) {
      if ('selectorText' in rule && 'style' in rule) {
        allStyleRules.push(rule as CSSStyleRule);
      }
    }
  }

  const focusCoveredBases = new Set<string>();
  const hoverRevealCandidates: Array<{ baseSelector: string; fullSelector: string }> = [];

  for (const rule of allStyleRules) {
    const selText = rule.selectorText || '';
    for (const part of selText.split(',')) {
      const trimmed = part.trim();
      if (!trimmed) {
        continue;
      }
      if (/:focus(?:-within|-visible)?\b|\[aria-expanded="true"\]/i.test(trimmed)) {
        const base = trimmed
          .replace(/:focus(?:-within|-visible)?/gi, '')
          .replace(/\[aria-expanded="true"\]/gi, '')
          .trim();
        if (base) {
          focusCoveredBases.add(base);
        }
      }
      if (/:hover\b/i.test(trimmed) && HOVER_REVEAL_TARGET_PATTERN.test(trimmed)) {
        const display = (rule.style.display || '').trim().toLowerCase();
        const visibility = (rule.style.visibility || '').trim().toLowerCase();
        const opacity = (rule.style.opacity || '').trim();
        const revealsContent =
          (display && display !== 'none') || visibility === 'visible' || opacity === '1';
        if (revealsContent) {
          const base = trimmed.replace(/:hover/gi, '').trim();
          hoverRevealCandidates.push({ baseSelector: base, fullSelector: trimmed });
        }
      }
    }
  }

  return hoverRevealCandidates
    .filter((item) => !focusCoveredBases.has(item.baseSelector))
    .map((item) => item.fullSelector);
}

function checkHoverAndFocusContent(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const flaggedElements = new Set<Element>();
  const hoverOnlySelectors = collectHoverOnlySelectors(doc);

  for (const el of elements) {
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }

    if (el.hasAttribute('data-tooltip') || el.hasAttribute('data-tip')) {
      const hasAriaTip =
        el.hasAttribute('aria-describedby') ||
        Boolean(el.querySelector('[role="tooltip"]')) ||
        Boolean(el.nextElementSibling?.getAttribute('role') === 'tooltip');
      if (!hasAriaTip) {
        flaggedElements.add(el);
        issueCounter.value += 1;
        issues.push(
          makeInteractionIssueBase(
            `wcag21-hover-tip-${issueCounter.value}`,
            'hover-focus-content-not-dismissible',
            '1.4.13 Conteúdo em Hover ou Foco',
            'AA',
            'keyboard',
            'warning',
            'Tooltip em atributo data-tooltip sem associação role="tooltip" / aria-describedby',
            'Tooltips apenas por CSS/data-tooltip frequentemente não aparecem no foco do teclado nem podem ser fechados com Esc.',
            'Associe um elemento <span role="tooltip"> via aria-describedby e permita fechá-lo com a tecla Esc.',
            el,
            win,
          ),
        );
      }
    }

    if (flaggedElements.has(el) || hoverOnlySelectors.length === 0) {
      continue;
    }
    const matchingHoverSelector = hoverOnlySelectors.find((rawSel) => {
      const hostSel = rawSel
        .split(/\s+/)[0]
        ?.replace(/:hover.*$/i, '')
        .trim();
      if (!hostSel) {
        return false;
      }
      try {
        return el.matches(hostSel);
      } catch {
        return false;
      }
    });

    if (matchingHoverSelector) {
      flaggedElements.add(el);
      issueCounter.value += 1;
      issues.push(
        makeInteractionIssueBase(
          `wcag21-hover-css-${issueCounter.value}`,
          'hover-focus-content-not-dismissible',
          '1.4.13 Conteúdo em Hover ou Foco',
          'AA',
          'keyboard',
          'warning',
          'Conteúdo revelado apenas via :hover sem regra equivalente para foco',
          `A regra CSS "${matchingHoverSelector}" exibe conteúdo adicional no mouse (:hover) sem suporte equivalente em :focus/:focus-within.`,
          'Adicione :focus-within/:focus junto ao :hover, mantenha o conteúdo apontável e permita dispensar com Esc.',
          el,
          win,
        ),
      );
    }
  }

  return issues;
}

function checkPointerGesturesAndCancellation(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const el of elements) {
    if (!isElementVisible(el, win) || isInertElement(el)) {
      continue;
    }

    const usesDownEvent =
      el.hasAttribute('onmousedown') ||
      el.hasAttribute('onpointerdown') ||
      el.hasAttribute('ontouchstart');
    const usesUpOrClick =
      el.hasAttribute('onclick') ||
      el.hasAttribute('onmouseup') ||
      el.hasAttribute('onpointerup') ||
      el.hasAttribute('ontouchend');

    if (usesDownEvent && !usesUpOrClick) {
      issueCounter.value += 1;
      issues.push(
        makeInteractionIssueBase(
          `wcag21-pointer-down-${issueCounter.value}`,
          'pointer-down-event-cancellation',
          '2.5.2 Cancelamento de Ponteiro',
          'A',
          'keyboard',
          'warning',
          'Ação disparada no evento down (mousedown/touchstart) sem click/up',
          'Disparar ações ao pressionar o botão impede que o usuário cancele o clique arrastando o ponteiro para fora antes de soltar.',
          'Substitua onmousedown/ontouchstart por onclick (ou execute no evento up).',
          el,
          win,
        ),
      );
    }

    const hasGestureAttr =
      el.hasAttribute('ontouchmove') ||
      el.hasAttribute('ongesturestart') ||
      el.hasAttribute('data-swipe') ||
      SWIPE_CLASS_PATTERN.test(el.getAttribute('class') || '');

    if (hasGestureAttr) {
      const wrapper = el.closest('.carousel, .slider, .gallery, [data-gesture-wrapper]') || el;
      const hasButtonAlt = Boolean(wrapper.querySelector('button, [role="button"]'));
      if (!hasButtonAlt) {
        issueCounter.value += 1;
        issues.push(
          makeInteractionIssueBase(
            `wcag21-gesture-${issueCounter.value}`,
            'pointer-gesture-without-alternative',
            '2.5.1 Gestos de Ponteiro',
            'A',
            'keyboard',
            'warning',
            'Área com gesto de deslize/pinça sem botões de ponteiro único',
            'Funcionalidades baseadas em gestos multiponto ou baseados em caminho precisam de alternativa por clique simples.',
            'Adicione botões visíveis (ex.: Anterior/Próximo ou Zoom + / -) operáveis com um único toque ou clique.',
            el,
            win,
          ),
        );
      }
    }
  }

  return issues;
}

function checkUnexpectedContextChanges(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const el of elements) {
    if (!isElementVisible(el, win) || isInertElement(el)) {
      continue;
    }
    const onfocus = el.getAttribute('onfocus') || '';
    if (onfocus && CONTEXT_CHANGE_FOCUS_PATTERN.test(onfocus)) {
      issueCounter.value += 1;
      issues.push(
        makeInteractionIssueBase(
          `wcag21-onfocus-${issueCounter.value}`,
          'unexpected-context-change-on-focus-or-input',
          '3.2.1 Em Foco',
          'A',
          'keyboard',
          'error',
          'Evento onfocus provoca mudança automática de contexto',
          'Navegar, abrir janelas ou enviar formulário automaticamente ao receber foco desorienta usuários de teclado e leitores de tela.',
          'Mova a navegação ou submissão para um clique explícito do usuário.',
          el,
          win,
        ),
      );
      continue;
    }

    const tag = el.tagName.toLowerCase();
    if (tag === 'select' || tag === 'input' || tag === 'textarea') {
      const onchange = `${el.getAttribute('onchange') || ''} ${el.getAttribute('oninput') || ''}`;
      if (onchange.trim() && CONTEXT_CHANGE_INPUT_PATTERN.test(onchange)) {
        issueCounter.value += 1;
        issues.push(
          makeInteractionIssueBase(
            `wcag21-oninput-${issueCounter.value}`,
            'unexpected-context-change-on-focus-or-input',
            '3.2.2 Em Entrada',
            'A',
            'keyboard',
            'error',
            `Campo <${tag}> dispara submissão ou redirecionamento automático ao alterar valor`,
            'Alterar uma opção com as setas do teclado em um <select> com onchange="this.form.submit()" dispara a ação antes que o usuário termine a escolha.',
            'Remova o submit/redirecionamento automático e forneça um botão explícito (ex.: "Aplicar" ou "Ir").',
            el,
            win,
          ),
        );
      }
    }
  }

  return issues;
}

function checkOrientationLock(
  doc: Document,
  win: Window,
  issueCounter: { value: number },
  options?: AuditRunOptions,
): AuditIssue[] {
  if (options?.scopeRoot) {
    return [];
  }

  const rootTargetPattern = /^(?:html|body|main|#app|#root|\.app|\.container|\.wrapper|\*)$/i;
  for (const sheet of Array.from(doc.styleSheets)) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }
    for (const rule of Array.from(rules)) {
      if (!('media' in rule) || !('cssRules' in rule)) {
        continue;
      }
      const mediaRule = rule as CSSMediaRule;
      if (!/orientation\s*:\s*(portrait|landscape)/i.test(mediaRule.media.mediaText || '')) {
        continue;
      }
      for (const inner of Array.from(mediaRule.cssRules)) {
        if (!('selectorText' in inner) || !('style' in inner)) {
          continue;
        }
        const styleRule = inner as CSSStyleRule;
        const sel = (styleRule.selectorText || '').trim();
        const display = (styleRule.style.display || '').trim().toLowerCase();
        const visibility = (styleRule.style.visibility || '').trim().toLowerCase();
        const transform = (styleRule.style.transform || '').trim().toLowerCase();

        const hidesPage =
          rootTargetPattern.test(sel) && (display === 'none' || visibility === 'hidden');
        const rotatesPage =
          rootTargetPattern.test(sel) && /rotate\(\s*(?:90|-90|270)deg\s*\)/i.test(transform);

        if (hidesPage || rotatesPage) {
          const anchor = doc.body || doc.documentElement;
          issueCounter.value += 1;
          return [
            makeInteractionIssueBase(
              `wcag21-orient-${issueCounter.value}`,
              'orientation-lock-detected',
              '1.3.4 Orientação',
              'AA',
              'contrast',
              'error',
              'CSS bloqueia ou força a orientação da tela (portrait/landscape)',
              `A media query "${mediaRule.media.mediaText}" oculta ou rotaciona o conteúdo principal (${sel}) em uma das orientações.`,
              'Remova o bloqueio de orientação e adapte o layout para funcionar tanto em retrato quanto em paisagem.',
              anchor,
              win,
            ),
          ];
        }
      }
    }
  }

  return [];
}

function checkErrorSuggestionsAndPrevention(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const el of elements) {
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }

    if ((el.getAttribute('aria-invalid') || '').trim().toLowerCase() === 'true') {
      const rawIds = `${el.getAttribute('aria-errormessage') || ''} ${el.getAttribute('aria-describedby') || ''}`;
      const errorTexts = rawIds
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .map((id) =>
          (findElementByIdInRoot(el, id, doc)?.textContent || '').replace(/\s+/g, ' ').trim(),
        )
        .filter(Boolean);

      if (errorTexts.length > 0) {
        const combinedError = errorTexts.join(' ');
        const lacksSuggestion =
          GENERIC_ERROR_TEXT_PATTERN.test(combinedError) ||
          (combinedError.length <= 24 && !ERROR_SUGGESTION_HINT_PATTERN.test(combinedError));

        if (lacksSuggestion) {
          issueCounter.value += 1;
          issues.push(
            makeInteractionIssueBase(
              `wcag21-err-suggest-${issueCounter.value}`,
              'form-error-suggestion-missing',
              '3.3.3 Sugestão de Erro',
              'AA',
              'screen-reader',
              'warning',
              'Mensagem de erro genérica sem orientar como corrigir o campo',
              `A mensagem vinculada ("${combinedError}") informa que há erro, mas não sugere o formato esperado ou correção.`,
              'Explique claramente o motivo e dê um exemplo do formato aceito (ex.: "Informe 11 dígitos numéricos para o CPF").',
              el,
              win,
            ),
          );
        }
      }
    }

    const tag = el.tagName.toLowerCase();
    if (
      tag === 'button' ||
      (tag === 'input' &&
        ['submit', 'button'].includes(((el as HTMLInputElement).type || '').toLowerCase()))
    ) {
      const actionLabel = computeAccessibleName(el, el.ownerDocument || doc);
      if (DESTRUCTIVE_ACTION_PATTERN.test(actionLabel)) {
        const form = el.closest('form');
        const hasDialogTrigger =
          el.getAttribute('aria-haspopup') === 'dialog' || el.hasAttribute('data-confirm');
        const hasConfirmJs = /\bconfirm\s*\(/i.test(el.getAttribute('onclick') || '');
        const hasFormConfirmation = Boolean(
          form &&
          (form.querySelector('input[type="checkbox"]') ||
            CONFIRMATION_STEP_HINT_PATTERN.test(form.textContent || '')),
        );

        if (!hasDialogTrigger && !hasConfirmJs && !hasFormConfirmation) {
          issueCounter.value += 1;
          issues.push(
            makeInteractionIssueBase(
              `wcag21-prevent-${issueCounter.value}`,
              'destructive-action-missing-confirmation',
              '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
              'AA',
              'screen-reader',
              'warning',
              `Ação crítica ("${actionLabel}") sem etapa aparente de confirmação ou revisão`,
              'Ações financeiras, legais ou de exclusão definitiva devem ser reversíveis, verificadas ou confirmadas antes da efetivação.',
              'Inclua checkbox explícito de confirmação, tela de revisão ou diálogo acessível antes de concluir.',
              el,
              win,
            ),
          );
        }
      }
    }
  }

  return issues;
}

/**
 * Avalia conteúdo em hover/foco (1.4.13), gestos e cancelamento de ponteiro (2.5.1 / 2.5.2),
 * mudanças de contexto inesperadas (3.2.1 / 3.2.2), bloqueio de orientação (1.3.4) e prevenção de erros (3.3.3 / 3.3.4).
 */
export function analyzePointerAndContextInteractionRules(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
  options?: AuditRunOptions,
): AuditIssue[] {
  return [
    ...checkHoverAndFocusContent(doc, win, elements, issueCounter),
    ...checkPointerGesturesAndCancellation(win, elements, issueCounter),
    ...checkUnexpectedContextChanges(win, elements, issueCounter),
    ...checkOrientationLock(doc, win, issueCounter, options),
    ...checkErrorSuggestionsAndPrevention(doc, win, elements, issueCounter),
  ];
}
