import { computeAccessibleName } from '../dom/accessible-name';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isHiddenFromScreenReader,
} from '../dom/element-inspector';
import { AuditIssue } from '../types/audit';

const TIMEOUT_ATTR_PATTERN =
  /^(?:data-timeout|data-session-timeout|data-countdown|data-idle-logout|data-auto-logout)$/i;
const TIMEOUT_IDENTITY_PATTERN =
  /\b(session-timeout|inactivity-warning|session-timer|idle-warning|countdown-timer|expira[cç][aã]o)\b/i;
const TIMEOUT_TEXT_PATTERN =
  /\b(sess[aã]o\s+(?:vai\s+)?expir(?:a|ar)|tempo\s+restante|por\s+inatividade|desconectad[oa]\s+em|session\s+(?:will\s+)?expire|time\s+remaining|auto[- ]?logout|inactivity)\b/i;
const SESSION_TERM_PATTERN =
  /\b(sess[aã]o|inatividade|expira|desconect|session|expire|timeout|idle)\b/i;
const EXTENSION_CONTROL_PATTERN =
  /\b(estender|continuar|renovar|manter\s+sess[aã]o|mais\s+tempo|pausar|desativar|extend|continue|stay\s+signed\s+in|keep\s+session|renew|pause|disable)\b/i;

function isSessionTimeoutIndicator(el: Element): boolean {
  const role = (el.getAttribute('role') || '').trim().toLowerCase();
  const hasTimeoutAttr = Array.from(el.attributes).some((attr) =>
    TIMEOUT_ATTR_PATTERN.test(attr.name),
  );
  const identity = `${el.id || ''} ${el.getAttribute('class') || ''}`;
  const text = (el.textContent || '').replace(/\s+/g, ' ').trim();

  if (text.length > 360) {
    return false;
  }
  if (hasTimeoutAttr) {
    return true;
  }
  if (role === 'timer') {
    return SESSION_TERM_PATTERN.test(text) || TIMEOUT_IDENTITY_PATTERN.test(identity);
  }
  if (TIMEOUT_IDENTITY_PATTERN.test(identity) && /\d/.test(text)) {
    return true;
  }
  return TIMEOUT_TEXT_PATTERN.test(text);
}

function resolveTimeoutScopeContainer(indicator: Element): Element {
  const landmarkOrModal = indicator.closest(
    '[role="dialog"], dialog, [role="alertdialog"], .modal, section, form',
  );
  if (landmarkOrModal) {
    return landmarkOrModal;
  }
  const parent = indicator.parentElement;
  if (parent && !['BODY', 'MAIN', 'HTML'].includes(parent.tagName)) {
    return parent;
  }
  return indicator;
}

function hasTimeoutExtensionControl(doc: Document, win: Window, indicator: Element): boolean {
  const container = resolveTimeoutScopeContainer(indicator);

  const controls = Array.from(
    container.querySelectorAll(
      'button, a[href], input[type="button"], input[type="submit"], [role="button"]',
    ),
  );
  return controls.some((ctrl) => {
    if (!isElementVisible(ctrl, win) || isHiddenFromScreenReader(ctrl, win)) {
      return false;
    }
    const label = computeAccessibleName(ctrl, doc);
    return EXTENSION_CONTROL_PATTERN.test(label);
  });
}

/**
 * Avalia regras de tempo limite ajustável na página (WCAG 2.2.1 — Nível A),
 * detectando contadores ou avisos de expiração de sessão sem opção de estender ou pausar.
 */
export function analyzeTimingAndSessionRules(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const flaggedContainers = new Set<Element>();

  for (const el of elements) {
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }
    const tag = el.tagName.toLowerCase();
    if (tag === 'html' || tag === 'body' || tag === 'main') {
      continue;
    }
    if (!isSessionTimeoutIndicator(el)) {
      continue;
    }
    const ancestorFlagged = Array.from(flaggedContainers).some(
      (f) => f.contains(el) || el.contains(f),
    );
    if (ancestorFlagged) {
      continue;
    }
    if (hasTimeoutExtensionControl(doc, win, el)) {
      continue;
    }

    flaggedContainers.add(el);
    issueCounter.value += 1;
    issues.push({
      id: `timing-session-${issueCounter.value}`,
      ruleId: 'session-timeout-without-extension',
      wcagCriterion: '2.2.1 Tempo Ajustável',
      wcagLevel: 'A',
      category: 'keyboard',
      severity: 'warning',
      title: 'Aviso ou contador de expiração de sessão sem controle para estender ou pausar',
      description:
        'Foi detectado um indicador de tempo limite/inatividade de sessão sem botão visível para o usuário estender, renovar ou desativar o prazo.',
      recommendation:
        'Ofereça aviso prévio com pelo menos 20 segundos de antecedência e um botão acessível (ex.: "Continuar conectado" / "Estender sessão").',
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box: getElementBoundingBox(el, win),
      elementRef: el,
    });
  }

  return issues;
}
