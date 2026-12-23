import {
  isElementVisible,
  isInactiveUiComponent,
  isInsideAuditorHost,
} from '../dom/element-inspector';
import { AuditIssue, BoundingBox } from '../types/audit';
import { enrichIssueWithRemediation } from './remediation-guide';

export interface DeadButtonCandidateInput {
  selector: string;
  snippet: string;
  text: string;
  tagName: string;
  box?: BoundingBox;
  elementRef?: Element;
}

const DECLARATIVE_ACTION_ATTRS = [
  'onclick',
  'onkeydown',
  'onkeyup',
  'onmousedown',
  'onpointerdown',
  'popovertarget',
  'commandfor',
  'data-bs-toggle',
  'data-toggle',
  'data-modal-target',
  'data-target',
  'data-dismiss',
  'data-bs-dismiss',
  'aria-controls',
  'aria-expanded',
  'aria-haspopup',
  'form',
];

function hasFrameworkDelegationProps(el: Element): boolean {
  const keys = Object.keys(el as unknown as Record<string, unknown>);
  return keys.some(
    (k) =>
      k.startsWith('__reactProps') ||
      k.startsWith('__reactFiber') ||
      k.startsWith('__vue') ||
      k === '_vei' ||
      k.startsWith('__ngContext'),
  );
}

/**
 * Avalia se um elemento é elegível para verificação de "botão morto" via CDP/DevTools
 * (`DOMDebugger.getEventListeners` ou `getEventListeners`), excluindo frameworks com
 * delegação global de eventos e controles declarativos nativos.
 */
export function isPotentiallyDeadButtonElement(el: Element, win: Window): boolean {
  if (isInsideAuditorHost(el) || !isElementVisible(el, win) || isInactiveUiComponent(el)) {
    return false;
  }

  const tag = el.tagName.toLowerCase();
  const role = (el.getAttribute('role') || '').trim().toLowerCase();
  if (tag === 'button') {
    const rawType = (el.getAttribute('type') || '').trim().toLowerCase();
    const insideForm = Boolean(el.closest('form'));
    // Um <button> dentro de <form> sem type="button" atua como submit nativo.
    if (insideForm && rawType !== 'button') {
      return false;
    }
    if (rawType === 'submit' || rawType === 'reset') {
      return false;
    }
  } else if (role !== 'button') {
    return false;
  }

  if (el.closest('a[href], label, summary')) {
    return false;
  }

  for (const attr of DECLARATIVE_ACTION_ATTRS) {
    if (el.hasAttribute(attr)) {
      return false;
    }
  }

  if (hasFrameworkDelegationProps(el)) {
    return false;
  }

  return true;
}

/**
 * Converte candidatos de botões sem listeners de clique/teclado detectados via CDP ou DevTools
 * em ocorrências `AuditIssue` enriquecidas com WCAG, eMAG, EN 301 549 e exemplo Antes/Depois.
 */
export function buildDeadButtonIssues(
  candidates: DeadButtonCandidateInput[],
  counterStart = 1,
): AuditIssue[] {
  return candidates.map((cand, index) => {
    const label = cand.text.trim() ? `"${cand.text.trim().slice(0, 48)}"` : `<${cand.tagName}>`;
    return enrichIssueWithRemediation({
      id: `v96-dead-btn-${counterStart + index}`,
      ruleId: 'usability-dead-button-no-listener',
      wcagCriterion: '4.1.2 Nome, Função, Valor',
      wcagLevel: 'A',
      category: 'usability',
      severity: 'warning',
      title: `Botão ${label} aparentemente sem listener de clique ou teclado`,
      description: `O controle interativo ${label} está visível e habilitado, mas nenhum listener direto de click/mousedown/pointerdown/keydown foi detectado nem há atributo declarativo (form, popovertarget, commandfor, aria-controls).`,
      recommendation:
        'Conecte um handler de ação (click/teclado), remova o controle morto ou use type="submit" se o objetivo for enviar formulário. Em SPAs com delegação no document, confirme manualmente.',
      selector: cand.selector,
      snippet: cand.snippet,
      ...(cand.box ? { box: cand.box } : {}),
      ...(cand.elementRef ? { elementRef: cand.elementRef } : {}),
    });
  });
}
