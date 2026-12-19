import { findElementByIdInRoot, getOwnerWindow } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isHiddenFromScreenReader,
  isInsideAuditorHost,
} from '../dom/element-inspector';
import { AuditIssue, AuditRunOptions } from '../types/audit';

const EMAG_ACCESSKEYS = ['1', '2', '3', '4'] as const;
const EMAG_KEY_LABELS: Record<(typeof EMAG_ACCESSKEYS)[number], string> = {
  '1': 'Ir para o conteúdo (Alt+1)',
  '2': 'Ir para o menu (Alt+2)',
  '3': 'Ir para a busca (Alt+3)',
  '4': 'Ir para o rodapé (Alt+4)',
};
const SKIP_TO_CONTENT_RE =
  /(?:ir\s+para\s+o?\s*conte[uú]do|conte[uú]do\s+principal|skip\s+to\s+(?:main\s+)?content)/i;
const ACCESSIBILITY_LINK_RE = /(?:acessibilidade|accessibility|emag)/i;
const HIGH_CONTRAST_RE = /(?:alto\s+contraste|high\s+contrast|contraste)/i;

function isHiddenStyle(el: Element, win: Window): boolean {
  const style = getOwnerWindow(el, win).getComputedStyle(el);
  return style.display === 'none' || style.visibility === 'hidden';
}

function checkEmagAccessKeyTargets(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
  isEmagProfile: boolean,
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const keyedLinks = elements.filter((el) => {
    if (el.tagName.toLowerCase() !== 'a' || isInsideAuditorHost(el)) {
      return false;
    }
    const key = (el.getAttribute('accesskey') || '').trim();
    const href = (el.getAttribute('href') || '').trim();
    return (
      EMAG_ACCESSKEYS.includes(key as (typeof EMAG_ACCESSKEYS)[number]) &&
      href.startsWith('#') &&
      href.length > 1
    );
  });

  // Fora do perfil eMAG, valida somente quando há ao menos 2 atalhos numéricos de barra de acessibilidade
  if (!isEmagProfile && keyedLinks.length < 2) {
    return issues;
  }

  for (const link of keyedLinks) {
    if (isHiddenFromScreenReader(link, win)) {
      continue;
    }
    const key = (link.getAttribute('accesskey') || '').trim() as (typeof EMAG_ACCESSKEYS)[number];
    const rawHref = (link.getAttribute('href') || '').trim();
    let targetId = rawHref.slice(1);
    try {
      targetId = decodeURIComponent(targetId);
    } catch {
      // Mantém literal
    }
    const ownerDoc = link.ownerDocument || doc;
    const target = findElementByIdInRoot(link, targetId, ownerDoc);
    if (target && !isHiddenStyle(target, win)) {
      continue;
    }

    issueCounter.value += 1;
    issues.push({
      id: `emag-key-target-${issueCounter.value}`,
      ruleId: 'emag-accesskey-target-missing',
      wcagCriterion: '2.4.1 Ignorar Blocos',
      wcagLevel: 'A',
      category: 'keyboard',
      severity: 'error',
      title: `Atalho eMAG accesskey="${key}" aponta para âncora inexistente ou oculta ("#${targetId}")`,
      description: `O link da barra de acessibilidade (${EMAG_KEY_LABELS[key]}) referencia #${targetId}, que ${target ? 'está oculto por CSS' : 'não existe no DOM'}.`,
      recommendation: `Adicione id="${targetId}" visível na seção correspondente da página (ex.: <main id="${targetId}" tabindex="-1">).`,
      selector: buildUniqueSelector(link),
      snippet: buildElementSnippet(link),
      box: getElementBoundingBox(link, win),
      elementRef: link,
    });
  }

  return issues;
}

function checkEmagAccessBarPresence(
  doc: Document,
  win: Window,
  options: AuditRunOptions | undefined,
  issueCounter: { value: number },
): AuditIssue[] {
  if (options?.profile !== 'emag-3.1' || options?.scopeRoot) {
    return [];
  }
  const hasShell = Boolean(doc.querySelector('header, nav, footer, [role="navigation"]'));
  const anchors = Array.from(doc.querySelectorAll('a[href]')).filter(
    (a) => !isInsideAuditorHost(a),
  );
  if (!hasShell || anchors.length < 6) {
    return [];
  }

  const missing: string[] = [];
  const presentKeys = new Set(
    anchors
      .map((a) => (a.getAttribute('accesskey') || '').trim())
      .filter((k) => EMAG_ACCESSKEYS.includes(k as (typeof EMAG_ACCESSKEYS)[number])),
  );

  for (const key of EMAG_ACCESSKEYS) {
    if (!presentKeys.has(key)) {
      missing.push(EMAG_KEY_LABELS[key]);
    }
  }

  const firstLink = anchors.find((a) => !isHiddenStyle(a, win));
  const firstLinkLabel = firstLink
    ? `${firstLink.textContent || ''} ${firstLink.getAttribute('aria-label') || ''}`.trim()
    : '';
  if (!firstLinkLabel || !SKIP_TO_CONTENT_RE.test(firstLinkLabel)) {
    missing.push('Primeiro foco "Ir para o conteúdo"');
  }

  const hasA11yLink = anchors.some((a) =>
    ACCESSIBILITY_LINK_RE.test(`${a.textContent || ''} ${a.getAttribute('href') || ''}`),
  );
  if (!hasA11yLink) {
    missing.push('Link para página de Acessibilidade');
  }

  const interactiveNodes = Array.from(doc.querySelectorAll('a, button, [role="button"]')).filter(
    (el) => !isInsideAuditorHost(el),
  );
  const hasContrastToggle = interactiveNodes.some((el) =>
    HIGH_CONTRAST_RE.test(`${el.textContent || ''} ${el.getAttribute('aria-label') || ''}`),
  );
  if (!hasContrastToggle) {
    missing.push('Alternância de Alto Contraste');
  }

  if (missing.length === 0) {
    return [];
  }

  const targetEl = doc.querySelector('header') || doc.body || doc.documentElement;
  issueCounter.value += 1;
  return [
    {
      id: `emag-bar-${issueCounter.value}`,
      ruleId: 'emag-access-bar-missing',
      wcagCriterion: '2.4.1 Ignorar Blocos',
      wcagLevel: 'A',
      category: 'keyboard',
      severity: 'warning',
      title: `Barra de acessibilidade eMAG / gov.br incompleta (${missing.length} item(ns) ausente(s))`,
      description: `No perfil eMAG 3.1, recomenda-se barra superior padronizada. Itens não encontrados: ${missing.join(', ')}.`,
      recommendation:
        'Implemente a barra de acessibilidade padrão eMAG/gov.br com atalhos accesskey 1 (conteúdo), 2 (menu), 3 (busca), 4 (rodapé), link de Acessibilidade e botão de Alto Contraste.',
      selector: targetEl ? buildUniqueSelector(targetEl) : 'body',
      snippet: targetEl ? buildElementSnippet(targetEl) : '<body>',
      box: targetEl ? getElementBoundingBox(targetEl, win) : undefined,
      ...(targetEl ? { elementRef: targetEl } : {}),
    },
  ];
}

/**
 * Valida a Barra de Acessibilidade eMAG 3.1 / gov.br (ativa no perfil `emag-3.1`)
 * e integridade das âncoras de `accesskey` 1–4.
 */
export function analyzeEmagPortalRules(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
  options?: AuditRunOptions,
): AuditIssue[] {
  const isEmagProfile = options?.profile === 'emag-3.1';
  return [
    ...checkEmagAccessBarPresence(doc, win, options, issueCounter),
    ...checkEmagAccessKeyTargets(doc, win, elements, issueCounter, isEmagProfile),
  ];
}
