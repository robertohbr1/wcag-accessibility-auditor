import { computeAccessibleName } from '../dom/accessible-name';
import {
  buildUniqueSelector,
  isElementVisible,
  isInsideAuditorHost,
} from '../dom/element-inspector';

export interface ActiveModalCheckItem {
  id: 'accessible-name' | 'initial-focus' | 'focus-trap' | 'background-inert' | 'close-and-escape';
  label: string;
  passed: boolean;
  detail: string;
}

export interface ActiveModalAuditReport {
  found: boolean;
  selector?: string;
  role?: string;
  accessibleName?: string;
  focusableCount: number;
  passedAll: boolean;
  checks: ActiveModalCheckItem[];
  summary: string;
}

const MODAL_CANDIDATE_SELECTOR =
  'dialog[open], [role="dialog"], [role="alertdialog"], [aria-modal="true"], [role="menu"]';
const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function findActiveModalOrMenu(doc: Document, win: Window): Element | null {
  const candidates = Array.from(doc.querySelectorAll(MODAL_CANDIDATE_SELECTOR)).filter(
    (el) => !isInsideAuditorHost(el) && isElementVisible(el, win),
  );
  if (candidates.length === 0) {
    return null;
  }
  const preferred = candidates.find(
    (el) =>
      el.tagName.toLowerCase() === 'dialog' ||
      el.getAttribute('aria-modal') === 'true' ||
      el.getAttribute('role') === 'dialog' ||
      el.getAttribute('role') === 'alertdialog',
  );
  return preferred ?? candidates[candidates.length - 1];
}

function isBackgroundBlocked(doc: Document, modal: Element): boolean {
  if (modal.tagName.toLowerCase() === 'dialog' && modal.matches(':modal')) {
    return true;
  }
  if (!doc.body) {
    return false;
  }
  const topAncestors = new Set<Element>();
  let cursor: Element | null = modal;
  while (cursor && cursor !== doc.body) {
    topAncestors.add(cursor);
    cursor = cursor.parentElement;
  }
  const siblings = Array.from(doc.body.children).filter(
    (child) => !isInsideAuditorHost(child) && !topAncestors.has(child),
  );
  if (siblings.length === 0) {
    return true;
  }
  return siblings.every(
    (el) =>
      el.hasAttribute('inert') ||
      el.getAttribute('aria-hidden') === 'true' ||
      ['SCRIPT', 'STYLE', 'LINK'].includes(el.tagName),
  );
}

/**
 * Audita em 1 clique um modal, diálogo ou menu que o avaliador acabou de abrir manualmente
 * (ideal para SPAs autenticadas onde fluxos automáticos não alcançam o componente).
 */
export function auditActiveModalOrMenu(doc: Document, win: Window): ActiveModalAuditReport {
  const modal = findActiveModalOrMenu(doc, win);
  if (!modal) {
    return {
      found: false,
      focusableCount: 0,
      passedAll: false,
      checks: [],
      summary:
        'Nenhum modal, diálogo ou menu aberto visível foi encontrado. Abra o componente e execute novamente.',
    };
  }

  const selector = buildUniqueSelector(modal);
  const role =
    modal.getAttribute('role') || (modal.tagName.toLowerCase() === 'dialog' ? 'dialog' : 'menu');
  const accessibleName = computeAccessibleName(modal, doc).trim();
  const focusables = Array.from(modal.querySelectorAll(FOCUSABLE_SELECTOR)).filter((el) =>
    isElementVisible(el, win),
  );
  const activeEl = doc.activeElement;
  const focusInside = Boolean(activeEl && (activeEl === modal || modal.contains(activeEl)));
  const isDialog = role === 'dialog' || role === 'alertdialog';
  const bgBlocked = !isDialog || isBackgroundBlocked(doc, modal);

  const hasCloseControl = focusables.some((el) => {
    const label = computeAccessibleName(el, doc).toLowerCase();
    return (
      /fechar|close|cancelar|cancel|voltar|×|✕/.test(label) ||
      el.hasAttribute('data-dismiss') ||
      el.hasAttribute('data-bs-dismiss')
    );
  });

  const checks: ActiveModalCheckItem[] = [
    {
      id: 'accessible-name',
      label: 'Nome acessível',
      passed: accessibleName.length > 0,
      detail:
        accessibleName.length > 0
          ? `Anunciado como "${accessibleName}".`
          : 'Adicione aria-labelledby ou aria-label no diálogo/menu.',
    },
    {
      id: 'initial-focus',
      label: 'Foco inicial dentro do componente',
      passed: focusInside,
      detail: focusInside
        ? `Foco atual em ${activeEl ? buildUniqueSelector(activeEl) : selector}.`
        : 'Mova o foco automaticamente para o diálogo ou 1º controle ao abrir.',
    },
    {
      id: 'focus-trap',
      label: 'Controles focáveis / Focus Trap',
      passed: focusables.length > 0,
      detail:
        focusables.length > 0
          ? `${focusables.length} controle(s) focável(is) encontrado(s). Teste Tab/Shift+Tab para confirmar que não vaza.`
          : 'Nenhum botão/campo focável visível dentro do componente.',
    },
    {
      id: 'background-inert',
      label: 'Bloqueio do conteúdo de fundo',
      passed: bgBlocked,
      detail: bgBlocked
        ? isDialog
          ? 'Fundo bloqueado via dialog modal, inert ou aria-hidden.'
          : 'Não obrigatório para menu popup simples.'
        : 'Use <dialog>.showModal() ou aplique inert/aria-hidden="true" nos irmãos do <body>.',
    },
    {
      id: 'close-and-escape',
      label: 'Botão Fechar / tecla Escape',
      passed: hasCloseControl || !isDialog,
      detail: hasCloseControl
        ? 'Controle explícito de fechamento encontrado. Confirme também o fechamento por Escape e retorno de foco ao gatilho.'
        : 'Inclua botão visível "Fechar" com rótulo acessível e suporte a Escape.',
    },
  ];

  const passedCount = checks.filter((c) => c.passed).length;
  const passedAll = passedCount === checks.length;
  return {
    found: true,
    selector,
    role,
    accessibleName,
    focusableCount: focusables.length,
    passedAll,
    checks,
    summary: `Modal/Menu ${selector}: ${passedCount}/${checks.length} verificações aprovadas.`,
  };
}
