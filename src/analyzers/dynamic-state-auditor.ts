import { buildSimpleIssueKey } from '../utils/shared-helpers';
import { computeAccessibleName } from '../dom/accessible-name';
import { findElementByIdInRoot } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isInsideAuditorHost,
} from '../dom/element-inspector';
import {
  AuditIssue,
  DynamicStateAuditOptions,
  DynamicStateAuditReport,
  DynamicStateTransitionResult,
  DynamicStateTriggerKind,
  WcagLevel,
} from '../types/audit';
import { runAriaApgKeyboardAudit } from './aria-apg-keyboard-auditor';
import { runCoreAccessibilityAudit } from './core-audit-runner';
import { enrichIssueWithRemediation } from './remediation-guide';
import { checkFormErrorSummary } from './usability-heuristics-rules';

interface InteractiveTriggerCandidate {
  element: Element;
  kind: DynamicStateTriggerKind;
  selector: string;
  label: string;
  targetDialog?: Element | null;
}

function issueFingerprint(issue: AuditIssue): string {
  return buildSimpleIssueKey(issue);
}

function resolveModalTarget(trigger: Element, doc: Document): Element | null {
  const modalAttr =
    trigger.getAttribute('data-modal-target') || trigger.getAttribute('aria-controls') || '';
  const cleanId = modalAttr.replace(/^#/, '').trim();
  if (cleanId) {
    const target = findElementByIdInRoot(trigger, cleanId, doc);
    if (
      target &&
      (target.tagName.toLowerCase() === 'dialog' || target.getAttribute('role') === 'dialog')
    ) {
      return target;
    }
  }
  return null;
}

function isDialogOpen(dialogEl: Element, win: Window): boolean {
  if (dialogEl.tagName.toLowerCase() === 'dialog') {
    return dialogEl.hasAttribute('open') && isElementVisible(dialogEl, win);
  }
  const hidden = dialogEl.getAttribute('aria-hidden') === 'true' || dialogEl.hasAttribute('hidden');
  return !hidden && isElementVisible(dialogEl, win);
}

/**
 * Descobre gatilhos interativos na página (`<details>`, `aria-expanded`, abas, modais e formulários com validação)
 * para auditar estados dinâmicos após interação.
 */
export function discoverInteractiveTriggers(
  doc: Document,
  win: Window,
  maxStates = 12,
): InteractiveTriggerCandidate[] {
  const candidates: InteractiveTriggerCandidate[] = [];
  const seenElements = new Set<Element>();

  const pushCandidate = (
    el: Element,
    kind: DynamicStateTriggerKind,
    targetDialog?: Element | null,
  ): void => {
    if (candidates.length >= maxStates || seenElements.has(el) || isInsideAuditorHost(el)) {
      return;
    }
    if (kind !== 'form-validation' && !isElementVisible(el, win)) {
      return;
    }
    seenElements.add(el);
    const label =
      computeAccessibleName(el, doc) ||
      (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40) ||
      el.tagName.toLowerCase();
    candidates.push({
      element: el,
      kind,
      selector: buildUniqueSelector(el),
      label,
      ...(targetDialog !== undefined ? { targetDialog } : {}),
    });
  };

  for (const el of Array.from(
    doc.querySelectorAll('[aria-haspopup="dialog"], [data-modal-target]'),
  )) {
    pushCandidate(el, 'modal', resolveModalTarget(el, doc));
  }

  for (const el of Array.from(doc.querySelectorAll('[aria-controls]'))) {
    const targetDialog = resolveModalTarget(el, doc);
    if (targetDialog) {
      pushCandidate(el, 'modal', targetDialog);
    }
  }

  for (const summary of Array.from(doc.querySelectorAll('details:not([open]) > summary'))) {
    pushCandidate(summary, 'details');
  }

  for (const tab of Array.from(doc.querySelectorAll('[role="tab"][aria-selected="false"]'))) {
    pushCandidate(tab, 'tab');
  }

  for (const exp of Array.from(doc.querySelectorAll('[aria-expanded="false"]'))) {
    if (exp.getAttribute('role') === 'tab') {
      continue;
    }
    pushCandidate(exp, 'disclosure');
  }

  for (const form of Array.from(doc.querySelectorAll('form'))) {
    if (form.querySelector('[required], [aria-required="true"]')) {
      pushCandidate(form, 'form-validation');
    }
  }

  return candidates;
}

function checkAncestorClipsElement(el: Element, win: Window): Element | null {
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) {
    return null;
  }
  let parent = el.parentElement;
  while (
    parent &&
    parent.tagName.toLowerCase() !== 'body' &&
    parent.tagName.toLowerCase() !== 'html'
  ) {
    const style = win.getComputedStyle(parent);
    const clipsX =
      style.overflowX === 'hidden' ||
      style.overflowX === 'clip' ||
      style.overflow === 'hidden' ||
      style.overflow === 'clip';
    const clipsY =
      style.overflowY === 'hidden' ||
      style.overflowY === 'clip' ||
      style.overflow === 'hidden' ||
      style.overflow === 'clip';
    if (clipsX || clipsY) {
      const pRect = parent.getBoundingClientRect();
      if (pRect.width > 0 && pRect.height > 0) {
        const clippedHoriz = clipsX && (rect.left < pRect.left - 4 || rect.right > pRect.right + 4);
        const clippedVert = clipsY && (rect.top < pRect.top - 4 || rect.bottom > pRect.bottom + 4);
        if (clippedHoriz || clippedVert) {
          return parent;
        }
      }
    }
    parent = parent.parentElement;
  }
  return null;
}

function resolveControlledPopup(trigger: Element, doc: Document): Element | null {
  const ctrlId = (trigger.getAttribute('aria-controls') || '').trim();
  if (ctrlId) {
    const target = findElementByIdInRoot(trigger, ctrlId.split(/\s+/)[0], doc);
    if (target) {
      return target;
    }
  }
  const sibling = trigger.nextElementSibling;
  if (
    sibling &&
    (sibling.getAttribute('role') === 'menu' || sibling.getAttribute('role') === 'listbox')
  ) {
    return sibling;
  }
  return null;
}

function createBehavioralIssue(
  win: Window,
  counter: { value: number },
  ruleId: string,
  wcagCriterion: string,
  wcagLevel: WcagLevel,
  severity: 'error' | 'warning',
  title: string,
  description: string,
  recommendation: string,
  element: Element,
  category: 'keyboard' | 'usability' = 'keyboard',
): AuditIssue {
  counter.value += 1;
  return enrichIssueWithRemediation({
    id: `dyn-state-${counter.value}`,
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
  });
}

function findActiveDialogAfterTrigger(
  doc: Document,
  win: Window,
  knownTarget?: Element | null,
): Element | null {
  if (knownTarget && isDialogOpen(knownTarget, win)) {
    return knownTarget;
  }
  for (const dlg of Array.from(doc.querySelectorAll('dialog[open], [role="dialog"]'))) {
    if (!isInsideAuditorHost(dlg) && isDialogOpen(dlg, win)) {
      return dlg;
    }
  }
  return null;
}

function collectDeltaIssues(
  doc: Document,
  win: Window,
  baselineFingerprints: Set<string>,
  seenNewFingerprints: Set<string>,
  options?: DynamicStateAuditOptions,
): AuditIssue[] {
  const report = runCoreAccessibilityAudit(doc, win, undefined, {
    includeAAA: options?.includeAAA,
    profile: options?.profile,
    includePlainLanguage: false,
  });
  const delta: AuditIssue[] = [];
  for (const issue of report.issues) {
    const fp = issueFingerprint(issue);
    if (!baselineFingerprints.has(fp) && !seenNewFingerprints.has(fp)) {
      seenNewFingerprints.add(fp);
      delta.push(enrichIssueWithRemediation(issue));
    }
  }
  return delta;
}

function dispatchEscapeKey(doc: Document, win: Window, target: Element): void {
  const KeyEvt =
    (win as unknown as { KeyboardEvent?: typeof KeyboardEvent }).KeyboardEvent ?? KeyboardEvent;
  const evt = new KeyEvt('keydown', {
    key: 'Escape',
    code: 'Escape',
    bubbles: true,
    cancelable: true,
  });
  target.dispatchEvent(evt);
  doc.dispatchEvent(
    new KeyEvt('keydown', {
      key: 'Escape',
      code: 'Escape',
      bubbles: true,
      cancelable: true,
    }),
  );
}

/**
 * Executa auditoria interativa de estados dinâmicos: expande `<details>` e `aria-expanded`,
 * alterna abas, abre/fecha modais verificando foco/Esc e testa submissão de formulários inválidos.
 */
export function runDynamicStateAudit(
  doc: Document,
  win: Window,
  options: DynamicStateAuditOptions = {},
): DynamicStateAuditReport {
  const maxStates = Math.max(1, options.maxStates ?? 12);
  const previousActive = doc.activeElement as HTMLElement | null;
  const baselineReport = runCoreAccessibilityAudit(doc, win, undefined, {
    includeAAA: options.includeAAA,
    profile: options.profile,
    includePlainLanguage: false,
  });
  const baselineFingerprints = new Set(baselineReport.issues.map(issueFingerprint));
  const seenNewFingerprints = new Set<string>();

  const triggers = discoverInteractiveTriggers(doc, win, maxStates);
  const transitions: DynamicStateTransitionResult[] = [];
  const discoveredIssues: AuditIssue[] = [];
  const behavioralIssues: AuditIssue[] = [];
  const behavioralCounter = { value: 0 };
  const runtimeErrors: string[] = [];
  let apgKeyboard!: ReturnType<typeof runAriaApgKeyboardAudit>;
  const onRuntimeError = (event: ErrorEvent): void => {
    const msg = event.message || (event.error instanceof Error ? event.error.message : 'Erro JS');
    if (msg && runtimeErrors.length < 20) {
      runtimeErrors.push(msg);
    }
  };
  win.addEventListener('error', onRuntimeError);
  try {
    for (const candidate of triggers) {
      const el = candidate.element as HTMLElement;
      const notes: string[] = [];
      let stateChanged = false;
      let newIssuesForState: AuditIssue[] = [];
      let behavioralCountForState = 0;

      if (candidate.kind === 'details') {
        const detailsEl = el.parentElement as HTMLDetailsElement | null;
        if (detailsEl && !detailsEl.open) {
          detailsEl.open = true;
          stateChanged = true;
          newIssuesForState = collectDeltaIssues(
            doc,
            win,
            baselineFingerprints,
            seenNewFingerprints,
            options,
          );
          detailsEl.open = false;
          notes.push('Bloco <details> expandido e restaurado.');
        }
      } else if (candidate.kind === 'disclosure') {
        el.click();
        const expanded = el.getAttribute('aria-expanded') === 'true';
        stateChanged = expanded;
        if (!expanded) {
          behavioralCountForState += 1;
          behavioralIssues.push(
            createBehavioralIssue(
              win,
              behavioralCounter,
              'disclosure-aria-expanded-not-toggled',
              '4.1.2 Nome, Função e Valor',
              'A',
              'error',
              'Controle expansível não atualizou aria-expanded="true" ao ser ativado',
              `O elemento "${candidate.label}" permaneceu com aria-expanded="${el.getAttribute('aria-expanded') || ''}" após clique.`,
              'Atualize aria-expanded="true" ao abrir o conteúdo e aria-expanded="false" ao recolher.',
              el,
            ),
          );
          notes.push('Falha: aria-expanded não mudou para "true".');
        } else {
          const controlledEl = resolveControlledPopup(el, doc);
          if (controlledEl && isElementVisible(controlledEl, win)) {
            const clipper = checkAncestorClipsElement(controlledEl, win);
            if (clipper) {
              behavioralCountForState += 1;
              behavioralIssues.push(
                createBehavioralIssue(
                  win,
                  behavioralCounter,
                  'usability-dropdown-or-modal-clipped',
                  '1.4.10 Refluxo',
                  'AA',
                  'warning',
                  'Menu/dropdown aberto está recortado por ancestral com overflow oculto',
                  `O conteúdo controlado por "${candidate.label}" excede o container "${buildUniqueSelector(clipper)}" (overflow: hidden/clip).`,
                  'Use position: fixed/popover/portal ou altere o container ancestral para overflow: visible.',
                  controlledEl,
                  'usability',
                ),
              );
              notes.push('Aviso: conteúdo expansível recortado por ancestral.');
            }
          }
          newIssuesForState = collectDeltaIssues(
            doc,
            win,
            baselineFingerprints,
            seenNewFingerprints,
            options,
          );
          el.click();
          notes.push('Painel expandido, auditado e restaurado.');
        }
      } else if (candidate.kind === 'tab') {
        const tabList = el.closest('[role="tablist"]');
        const prevSelectedTab = tabList?.querySelector(
          '[role="tab"][aria-selected="true"]',
        ) as HTMLElement | null;
        el.click();
        const selected = el.getAttribute('aria-selected') === 'true';
        stateChanged = selected;
        if (!selected) {
          behavioralCountForState += 1;
          behavioralIssues.push(
            createBehavioralIssue(
              win,
              behavioralCounter,
              'tab-selection-not-updated',
              '4.1.2 Nome, Função e Valor',
              'A',
              'error',
              'Aba [role="tab"] não atualizou aria-selected="true" ao ser selecionada',
              `A aba "${candidate.label}" manteve aria-selected="${el.getAttribute('aria-selected') || ''}" após ativação.`,
              'Defina aria-selected="true" na aba ativa e aria-selected="false" nas demais abas do tablist.',
              el,
            ),
          );
          notes.push('Falha: aria-selected não mudou para "true".');
        } else {
          newIssuesForState = collectDeltaIssues(
            doc,
            win,
            baselineFingerprints,
            seenNewFingerprints,
            options,
          );
          if (prevSelectedTab && prevSelectedTab !== el) {
            prevSelectedTab.click();
          }
          notes.push('Aba ativada, painel auditado e seleção anterior restaurada.');
        }
      } else if (candidate.kind === 'modal') {
        if (typeof el.focus === 'function') {
          el.focus({ preventScroll: true });
        }
        el.click();
        const openedDialog = findActiveDialogAfterTrigger(doc, win, candidate.targetDialog);
        if (openedDialog) {
          stateChanged = true;
          const activeAfterOpen = doc.activeElement;
          if (!activeAfterOpen || !openedDialog.contains(activeAfterOpen)) {
            behavioralCountForState += 1;
            behavioralIssues.push(
              createBehavioralIssue(
                win,
                behavioralCounter,
                'modal-focus-not-moved-on-open',
                '2.4.3 Ordem do Foco',
                'A',
                'error',
                'Diálogo modal aberto sem mover o foco de teclado para dentro do modal',
                `Ao acionar "${candidate.label}", o diálogo abriu mas o foco permaneceu fora do container modal.`,
                'Mova o foco programaticamente para o primeiro controle focável ou para o próprio diálogo (tabindex="-1") ao abrir.',
                openedDialog,
              ),
            );
            notes.push('Falha: foco não entrou no modal.');
          }

          const modalClipper = checkAncestorClipsElement(openedDialog, win);
          if (modalClipper) {
            behavioralCountForState += 1;
            behavioralIssues.push(
              createBehavioralIssue(
                win,
                behavioralCounter,
                'usability-dropdown-or-modal-clipped',
                '1.4.10 Refluxo',
                'AA',
                'warning',
                'Diálogo modal aberto está recortado por ancestral com overflow oculto',
                `O diálogo acionado por "${candidate.label}" foi recortado por "${buildUniqueSelector(modalClipper)}" (overflow: hidden/clip).`,
                'Renderize o modal em um portal direto no <body> ou com top-layer nativo (<dialog>.showModal()).',
                openedDialog,
                'usability',
              ),
            );
            notes.push('Aviso: modal recortado por container ancestral.');
          }

          let isNativeTopLayerModal = false;
          if (openedDialog.tagName.toLowerCase() === 'dialog') {
            try {
              isNativeTopLayerModal = openedDialog.matches(':modal');
            } catch {
              isNativeTopLayerModal = false;
            }
          }
          if (!isNativeTopLayerModal && doc.body) {
            const unblockedSibling = Array.from(doc.body.children).find((sib) => {
              if (
                sib === openedDialog ||
                sib.contains(openedDialog) ||
                isInsideAuditorHost(sib) ||
                !isElementVisible(sib, win)
              ) {
                return false;
              }
              if (sib.hasAttribute('inert') || sib.getAttribute('aria-hidden') === 'true') {
                return false;
              }
              return Boolean(
                sib.querySelector('a[href], button, input, select, textarea, [tabindex]'),
              );
            });
            if (unblockedSibling) {
              behavioralCountForState += 1;
              behavioralIssues.push(
                createBehavioralIssue(
                  win,
                  behavioralCounter,
                  'usability-modal-missing-background-inert',
                  '2.4.3 Ordem do Foco',
                  'A',
                  'warning',
                  'Modal aberto sem bloquear o conteúdo de fundo (inert ou aria-hidden)',
                  `Ao abrir o modal acionado por "${candidate.label}", o bloco "${buildUniqueSelector(unblockedSibling)}" permaneceu interativo e exposto a leitores de tela atrás do diálogo.`,
                  'Use <dialog>.showModal() nativo ou aplique inert e aria-hidden="true" nos irmãos diretos do <body> enquanto o modal estiver aberto.',
                  openedDialog,
                  'usability',
                ),
              );
              notes.push('Aviso: fundo do modal não está bloqueado com inert/aria-hidden.');
            }
          }

          newIssuesForState = collectDeltaIssues(
            doc,
            win,
            baselineFingerprints,
            seenNewFingerprints,
            options,
          );

          dispatchEscapeKey(doc, win, openedDialog);
          const stillOpenAfterEsc = isDialogOpen(openedDialog, win);
          if (stillOpenAfterEsc) {
            behavioralCountForState += 1;
            behavioralIssues.push(
              createBehavioralIssue(
                win,
                behavioralCounter,
                'modal-escape-not-closing',
                '2.1.2 Sem Armadilha de Teclado',
                'A',
                'warning',
                'Diálogo modal não fechou ao pressionar a tecla Escape',
                'Usuários de teclado esperam fechar diálogos modais pressionando Esc.',
                'Adicione listener de keydown para fechar o diálogo ao pressionar Escape e restaurar o foco ao gatilho.',
                openedDialog,
              ),
            );
            notes.push('Aviso: Escape não fechou o modal.');
            if (openedDialog.tagName.toLowerCase() === 'dialog') {
              openedDialog.removeAttribute('open');
            } else {
              openedDialog.setAttribute('aria-hidden', 'true');
              openedDialog.setAttribute('hidden', '');
            }
          } else {
            const activeAfterClose = doc.activeElement;
            if (activeAfterClose !== el && !el.contains(activeAfterClose)) {
              behavioralCountForState += 1;
              behavioralIssues.push(
                createBehavioralIssue(
                  win,
                  behavioralCounter,
                  'modal-focus-not-restored-on-close',
                  '2.4.3 Ordem do Foco',
                  'A',
                  'warning',
                  'Foco não retornou ao botão gatilho após fechar o diálogo modal',
                  `Depois de fechar o modal acionado por "${candidate.label}", o foco foi perdido em vez de retornar ao gatilho.`,
                  'Armazene a referência do elemento acionador antes de abrir o modal e chame trigger.focus() ao fechar.',
                  el,
                ),
              );
              notes.push('Aviso: foco não retornou ao gatilho.');
            } else {
              notes.push('Modal aberto, auditado, fechado com Esc e foco restaurado.');
            }
          }
        } else {
          notes.push('Nenhum diálogo visível detectado após clique no gatilho.');
        }
      } else if (candidate.kind === 'form-validation') {
        const formEl = el as HTMLFormElement;
        const requiredFields = Array.from(
          formEl.querySelectorAll('[required], [aria-required="true"]'),
        ) as Array<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>;
        const prevValues = requiredFields.map((f) => f.value);
        const prevAriaInvalid = requiredFields.map((f) => f.getAttribute('aria-invalid'));
        const liveRegions = Array.from(
          formEl.querySelectorAll('[role="alert"], [role="status"], [aria-live]'),
        );
        const prevLiveTexts = liveRegions.map((el) => el.textContent || '');
        for (const field of requiredFields) {
          if ('value' in field) {
            field.value = '';
          }
        }

        const guardSubmit = (evt: Event): void => {
          evt.preventDefault();
        };
        formEl.addEventListener('submit', guardSubmit);
        const EvtCtor = (win as unknown as { Event?: typeof Event }).Event ?? Event;
        formEl.dispatchEvent(new EvtCtor('submit', { bubbles: true, cancelable: true }));
        formEl.removeEventListener('submit', guardSubmit);
        stateChanged = true;

        const hasInvalidAria = requiredFields.some(
          (f) => f.getAttribute('aria-invalid') === 'true',
        );
        const hasLiveError = Array.from(
          formEl.querySelectorAll('[role="alert"], [role="status"], [aria-live]'),
        ).some((live) => Boolean((live.textContent || '').trim()));
        const focusMovedToInvalid = requiredFields.some((f) => doc.activeElement === f);

        if (!hasInvalidAria && !hasLiveError && !focusMovedToInvalid) {
          behavioralCountForState += 1;
          behavioralIssues.push(
            createBehavioralIssue(
              win,
              behavioralCounter,
              'form-submit-error-not-announced',
              '3.3.1 / 4.1.3 Identificação de Erros e Status',
              'A',
              'warning',
              'Submissão inválida de formulário sem feedback acessível (aria-invalid, live region ou foco)',
              `Ao submeter "${candidate.label}" com campos obrigatórios vazios, nenhum campo recebeu aria-invalid="true", foco ou alerta em região viva.`,
              'Ao validar o envio, marque campos inválidos com aria-invalid="true", mova o foco ao primeiro erro ou anuncie o resumo em role="alert".',
              formEl,
            ),
          );
          notes.push('Aviso: erro de submissão não anunciado programaticamente.');
        } else {
          notes.push('Validação de envio apresentou sinalização acessível.');
        }

        const summaryIssue = checkFormErrorSummary(formEl, win, behavioralCounter);
        if (summaryIssue) {
          behavioralCountForState += 1;
          behavioralIssues.push(summaryIssue);
          notes.push('Aviso de usabilidade: formulário com múltiplos erros sem resumo no topo.');
        }

        newIssuesForState = collectDeltaIssues(
          doc,
          win,
          baselineFingerprints,
          seenNewFingerprints,
          options,
        );
        requiredFields.forEach((field, idx) => {
          if ('value' in field) {
            field.value = prevValues[idx];
          }
          const prevInvalid = prevAriaInvalid[idx];
          if (prevInvalid === null) {
            field.removeAttribute('aria-invalid');
          } else {
            field.setAttribute('aria-invalid', prevInvalid);
          }
        });
        liveRegions.forEach((liveEl, idx) => {
          liveEl.textContent = prevLiveTexts[idx];
        });
      }

      discoveredIssues.push(...newIssuesForState);
      transitions.push({
        triggerSelector: candidate.selector,
        triggerLabel: candidate.label,
        kind: candidate.kind,
        stateChanged,
        newIssuesCount: newIssuesForState.length,
        behavioralWarningsCount: behavioralCountForState,
        notes,
      });
    }

    apgKeyboard = runAriaApgKeyboardAudit(doc, win, maxStates);
    behavioralIssues.push(...apgKeyboard.issues);
  } finally {
    win.removeEventListener('error', onRuntimeError);
  }

  if (previousActive && typeof previousActive.focus === 'function') {
    try {
      previousActive.focus({ preventScroll: true });
    } catch {
      // Ignora caso o elemento original não esteja mais conectado
    }
  }

  const totalFindings = discoveredIssues.length + behavioralIssues.length;
  const passed = totalFindings === 0;
  const apgNote =
    apgKeyboard.testedWidgetsCount > 0
      ? ` (+ ${apgKeyboard.testedWidgetsCount} widget(s) APG)`
      : '';
  const summaryMessage =
    transitions.length === 0 && apgKeyboard.testedWidgetsCount === 0
      ? 'Nenhum gatilho interativo (modal, aba, acordeão, widget APG ou formulário) encontrado para teste dinâmico.'
      : passed
        ? `Estados dinâmicos aprovados em ${transitions.length} interação(ões)${apgNote}: nenhum problema oculto ou falha comportamental detectada.`
        : `Auditoria dinâmica em ${transitions.length} estado(s)${apgNote} revelou ${discoveredIssues.length} problema(s) em conteúdo oculto e ${behavioralIssues.length} falha(s) de interação.`;

  return {
    testedStatesCount: transitions.length,
    transitions,
    discoveredIssues,
    behavioralIssues,
    apgKeyboard,
    ...(runtimeErrors.length > 0 ? { runtimeErrors } : {}),
    passed,
    summaryMessage,
  };
}
