import { computeAccessibleName } from '../dom/accessible-name';
import { getOwnerWindow } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isHiddenFromScreenReader,
} from '../dom/element-inspector';
import { getCachedComputedStyle } from '../dom/layout-snapshot-cache';
import { AuditIssue } from '../types/audit';

const IDREF_ATTRS = [
  'for',
  'aria-labelledby',
  'aria-describedby',
  'aria-controls',
  'aria-owns',
] as const;

function collectIdsByRoot(doc: Document, elements: Element[]): Map<Node, Set<string>> {
  const rootMap = new Map<Node, Set<string>>();
  const registerNode = (el: Element): void => {
    const id = el.getAttribute('id');
    if (!id) {
      return;
    }
    const root = typeof el.getRootNode === 'function' ? el.getRootNode() : doc;
    let set = rootMap.get(root);
    if (!set) {
      set = new Set<string>();
      rootMap.set(root, set);
    }
    set.add(id);
  };

  for (const el of elements) {
    registerNode(el);
    if (el.shadowRoot) {
      for (const sEl of Array.from(el.shadowRoot.querySelectorAll('[id]'))) {
        registerNode(sEl);
      }
    }
  }
  return rootMap;
}

function checkShadowDomCrossRootAria(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const idsByRoot = collectIdsByRoot(doc, elements);
  if (idsByRoot.size === 0) {
    return [];
  }

  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }
    const ownRoot = typeof el.getRootNode === 'function' ? el.getRootNode() : doc;
    const ownIds = idsByRoot.get(ownRoot) ?? new Set<string>();

    for (const attr of IDREF_ATTRS) {
      const rawVal = (el.getAttribute(attr) || '').trim();
      if (!rawVal) {
        continue;
      }
      const tokens = attr === 'for' ? [rawVal] : rawVal.split(/\s+/);
      const crossRootHit = tokens.find((id) => {
        if (!id || ownIds.has(id)) {
          return false;
        }
        for (const [otherRoot, otherIds] of idsByRoot.entries()) {
          if (otherRoot !== ownRoot && otherIds.has(id)) {
            return true;
          }
        }
        return false;
      });
      if (!crossRootHit) {
        continue;
      }

      issueCounter.value += 1;
      issues.push({
        id: `wc-shadow-${issueCounter.value}`,
        ruleId: 'shadow-dom-cross-root-aria-broken',
        wcagCriterion: '1.3.1 / 4.1.2 Referência Shadow DOM',
        wcagLevel: 'A',
        category: 'screen-reader',
        severity: 'error',
        title: `Referência ${attr}="${crossRootHit}" cruza fronteira de Shadow DOM e não resolve no navegador`,
        description: `O ID "${crossRootHit}" existe em outro ShadowRoot ou no Light DOM, mas atributos baseados em ID não atravessam encapsulamento de Shadow DOM.`,
        recommendation:
          'Mova o elemento referenciado para o mesmo ShadowRoot ou utilize aria-label/ElementInternals para expor o nome acessível corretamente.',
        selector: buildUniqueSelector(el),
        snippet: buildElementSnippet(el),
        box: getElementBoundingBox(el, win),
        elementRef: el,
      });
      break;
    }
  }

  return issues;
}

function checkPopoverTriggers(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const el of elements) {
    const targetId = (el.getAttribute('popovertarget') || '').trim();
    if (!targetId || !isElementVisible(el, win)) {
      continue;
    }
    const target = doc.getElementById(targetId);
    const hasPopoverAttr = Boolean(target && target.hasAttribute('popover'));
    const role = (target?.getAttribute('role') || '').toLowerCase();
    const needsName = Boolean(
      target && (role === 'dialog' || role === 'menu' || role === 'listbox'),
    );
    const hasNameOrHeading =
      !needsName ||
      Boolean(
        target &&
        (computeAccessibleName(target, doc) || target.querySelector('h1, h2, h3, h4, h5, h6')),
      );

    if (hasPopoverAttr && hasNameOrHeading) {
      continue;
    }

    issueCounter.value += 1;
    issues.push({
      id: `wc-popover-${issueCounter.value}`,
      ruleId: 'popover-trigger-missing-accessible-state',
      wcagCriterion: '4.1.2 Nome, Função e Valor',
      wcagLevel: 'A',
      category: 'keyboard',
      severity: 'warning',
      title: !hasPopoverAttr
        ? `Gatilho popovertarget="${targetId}" não aponta para elemento com atributo popover`
        : `Popover #${targetId} com role="${role}" sem rótulo acessível`,
      description: !hasPopoverAttr
        ? 'Sem um elemento destino válido com atributo popover, a camada top-layer nativa e o fechamento com Esc não funcionam.'
        : 'Popovers com função de diálogo ou menu precisam de aria-label/aria-labelledby para anúncio claro em leitores de tela.',
      recommendation: !hasPopoverAttr
        ? `Garanta um elemento <div id="${targetId}" popover>...</div> correspondente ao popovertarget.`
        : `Adicione aria-label ou aria-labelledby ao elemento #${targetId}.`,
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box: getElementBoundingBox(el, win),
      elementRef: el,
    });
  }

  return issues;
}

function checkCustomElementsSemantics(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const el of elements) {
    const tag = el.tagName.toLowerCase();
    if (!tag.includes('-') || !isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }
    const style = getCachedComputedStyle(el, getOwnerWindow(el, win));
    const tabIdx = el.getAttribute('tabindex');
    const looksInteractive =
      el.hasAttribute('onclick') ||
      (tabIdx !== null && tabIdx !== '-1') ||
      style.cursor === 'pointer';
    if (!looksInteractive) {
      continue;
    }

    const hasRole = Boolean((el.getAttribute('role') || '').trim());
    const hasNativeChild = Boolean(
      el.querySelector('button, a[href], input, select, textarea') ||
      el.shadowRoot?.querySelector('button, a[href], input, select, textarea, [role]'),
    );
    const hasName = Boolean(computeAccessibleName(el, doc));
    if (hasRole || hasNativeChild || hasName) {
      continue;
    }

    issueCounter.value += 1;
    issues.push({
      id: `wc-custom-${issueCounter.value}`,
      ruleId: 'custom-element-interactive-no-semantics',
      wcagCriterion: '4.1.2 Nome, Função e Valor',
      wcagLevel: 'A',
      category: 'keyboard',
      severity: 'warning',
      title: `Web Component <${tag}> aparenta ser interativo sem role, controle nativo nem nome acessível`,
      description:
        'Custom Elements sem role/ElementInternals ou controle HTML nativo interno são anunciados como contêineres genéricos sem função para leitores de tela.',
      recommendation:
        'Renderize um <button>/<a> nativo no Shadow DOM ou configure role, tabindex="0" e aria-label via ElementInternals.',
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box: getElementBoundingBox(el, win),
      elementRef: el,
    });
  }

  return issues;
}

/**
 * Analisa barreiras específicas de Web Components / Design Systems modernos:
 * referências ARIA entre fronteiras de Shadow DOM, atributos `popovertarget` e Custom Elements interativos.
 */
export function analyzeWebComponentsRules(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  return [
    ...checkShadowDomCrossRootAria(doc, win, elements, issueCounter),
    ...checkPopoverTriggers(doc, win, elements, issueCounter),
    ...checkCustomElementsSemantics(doc, win, elements, issueCounter),
  ];
}
