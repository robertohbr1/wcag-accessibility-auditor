import { computeAccessibleName } from '../dom/accessible-name';
import {
  buildUniqueSelector,
  isElementVisible,
  isHiddenFromScreenReader,
} from '../dom/element-inspector';
import {
  AuditIssue,
  CrossPageConsistencyReport,
  InteractiveComponentSnapshot,
  NavItemSnapshot,
  PageConsistencySnapshot,
} from '../types/audit';
import { enrichIssueWithRemediation } from './remediation-guide';

function normalizePathname(rawHref: string, baseUrl: string): string | null {
  try {
    const parsed = new URL(rawHref, baseUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    const cleanPath = parsed.pathname.replace(/\/+$/, '') || '/';
    return `${parsed.origin}${cleanPath}`;
  } catch {
    return null;
  }
}

function normalizeTextLabel(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().toLowerCase();
}

function resolveFunctionalComponentKey(el: Element, baseUrl: string): string | null {
  const tag = el.tagName.toLowerCase();
  if (tag === 'a' && el.hasAttribute('href')) {
    const href = (el.getAttribute('href') || '').trim();
    if (!href || href.startsWith('#') || /^(mailto:|tel:|javascript:)/i.test(href)) {
      return null;
    }
    const normalized = normalizePathname(href, baseUrl);
    if (!normalized) {
      return null;
    }
    return `link:${normalized}`;
  }

  if (tag === 'button' || el.getAttribute('role') === 'button' || tag === 'input') {
    const explicitKey = (
      el.getAttribute('data-action') ||
      el.getAttribute('data-testid') ||
      el.getAttribute('name') ||
      ''
    )
      .trim()
      .toLowerCase();
    if (explicitKey) {
      return `control:${explicitKey}`;
    }

    const typeAttr = (el.getAttribute('type') || '').toLowerCase();
    const form = el.closest('form');
    if (typeAttr === 'submit' && form) {
      const actionAttr = (form.getAttribute('action') || '').trim();
      const normalizedAction = actionAttr ? normalizePathname(actionAttr, baseUrl) : null;
      if (normalizedAction) {
        return `submit:${normalizedAction}`;
      }
      const formRole = (form.getAttribute('role') || form.id || form.getAttribute('name') || '')
        .trim()
        .toLowerCase();
      if (formRole) {
        return `submit:${formRole}`;
      }
    }
  }

  return null;
}

/**
 * Extrai a ordem da navegação principal e a identificação de componentes funcionais de uma página
 * para posterior comparação multipágina (WCAG 3.2.3 e 3.2.4).
 */
export function extractPageConsistencySnapshot(
  doc: Document,
  win: Window,
  url: string,
): PageConsistencySnapshot {
  const primaryNav = doc.querySelector('header nav, nav, [role="navigation"]') || null;
  const navItems: NavItemSnapshot[] = [];

  if (primaryNav && isElementVisible(primaryNav, win)) {
    const anchors = Array.from(primaryNav.querySelectorAll('a[href]'));
    for (const a of anchors) {
      if (!isElementVisible(a, win) || isHiddenFromScreenReader(a, win)) {
        continue;
      }
      const normalizedHref = normalizePathname(a.getAttribute('href') || '', url);
      const label = computeAccessibleName(a, doc).replace(/\s+/g, ' ').trim();
      if (normalizedHref && label) {
        navItems.push({ label, normalizedHref });
      }
    }
  }

  const components: InteractiveComponentSnapshot[] = [];
  const seenKeys = new Set<string>();
  const candidates = Array.from(
    doc.querySelectorAll(
      'a[href], button, [role="button"], input[type="submit"], input[type="button"]',
    ),
  );

  for (const el of candidates) {
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }
    const functionalKey = resolveFunctionalComponentKey(el, url);
    if (!functionalKey || seenKeys.has(functionalKey)) {
      continue;
    }
    const accessibleName = computeAccessibleName(el, doc).replace(/\s+/g, ' ').trim();
    const normalizedName = normalizeTextLabel(accessibleName);
    if (!normalizedName) {
      continue;
    }
    seenKeys.add(functionalKey);
    components.push({
      functionalKey,
      accessibleName,
      normalizedName,
      selector: buildUniqueSelector(el),
    });
  }

  return {
    url,
    pageTitle: doc.title || url,
    navItems,
    components,
  };
}

function hasRelativeOrderInversion(baseOrder: string[], currentOrder: string[]): boolean {
  const indexByHref = new Map<string, number>();
  baseOrder.forEach((href, idx) => {
    if (!indexByHref.has(href)) {
      indexByHref.set(href, idx);
    }
  });

  let prevIdx = -1;
  let sharedCount = 0;
  for (const href of currentOrder) {
    const idx = indexByHref.get(href);
    if (idx === undefined) {
      continue;
    }
    sharedCount += 1;
    if (idx < prevIdx) {
      return sharedCount >= 2;
    }
    prevIdx = idx;
  }
  return false;
}

const ACTION_SYNONYM_FAMILIES: ReadonlyArray<{
  family: string;
  terms: ReadonlySet<string>;
}> = [
  { family: 'envio', terms: new Set(['enviar', 'submeter', 'protocolar', 'transmitir']) },
  { family: 'busca', terms: new Set(['buscar', 'pesquisar', 'procurar', 'consultar']) },
  { family: 'cancelamento', terms: new Set(['cancelar', 'desistir', 'abortar']) },
  { family: 'exclusao', terms: new Set(['excluir', 'apagar', 'remover', 'deletar']) },
  { family: 'download', terms: new Set(['baixar', 'download', 'fazer download']) },
];

function resolveActionSynonymFamily(normalizedLabel: string): string | null {
  const cleaned = normalizedLabel
    .replace(/[^\p{L}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) {
    return null;
  }
  const firstWord = cleaned.split(' ')[0] || '';
  for (const group of ACTION_SYNONYM_FAMILIES) {
    if (group.terms.has(cleaned) || group.terms.has(firstWord)) {
      return group.family;
    }
  }
  return null;
}

function getCanonicalActionVerb(normalizedLabel: string): string {
  const cleaned = normalizedLabel
    .replace(/[^\p{L}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.startsWith('fazer download') ? 'fazer download' : cleaned.split(' ')[0] || cleaned;
}

/**
 * Compara snapshots de múltiplas páginas do mesmo site para detectar falhas de
 * Navegação Consistente (WCAG 3.2.3), Identificação Consistente (WCAG 3.2.4) e
 * terminologia inconsistente de ações entre páginas (usabilidade).
 */
export function analyzeCrossPageConsistency(
  snapshots: PageConsistencySnapshot[],
): CrossPageConsistencyReport {
  if (snapshots.length < 2) {
    return {
      analyzedPages: snapshots.length,
      navigationDivergences: 0,
      identificationDivergences: 0,
      issues: [],
    };
  }

  const issues: AuditIssue[] = [];
  let counter = 0;
  let navigationDivergences = 0;
  let identificationDivergences = 0;

  // 1. WCAG 3.2.3 — Navegação Consistente
  const baseNavPage = snapshots.find((s) => s.navItems.length >= 2);
  if (baseNavPage) {
    const baseOrder = baseNavPage.navItems.map((i) => i.normalizedHref);
    for (const page of snapshots) {
      if (page === baseNavPage || page.navItems.length < 2) {
        continue;
      }
      const currentOrder = page.navItems.map((i) => i.normalizedHref);
      const shared = currentOrder.filter((h) => baseOrder.includes(h));
      if (shared.length < 2) {
        continue;
      }
      if (hasRelativeOrderInversion(baseOrder, currentOrder)) {
        navigationDivergences += 1;
        counter += 1;
        const baseSeq = baseNavPage.navItems.map((i) => i.label).join(' → ');
        const currSeq = page.navItems.map((i) => i.label).join(' → ');
        issues.push(
          enrichIssueWithRemediation({
            id: `consistency-nav-${counter}`,
            ruleId: 'inconsistent-navigation-order',
            wcagCriterion: '3.2.3 Navegação Consistente',
            wcagLevel: 'AA',
            category: 'keyboard',
            severity: 'warning',
            title: `Ordem do menu de navegação diverge em ${page.url}`,
            description: `A sequência relativa de navegação mudou entre "${baseNavPage.url}" (${baseSeq}) e "${page.url}" (${currSeq}).`,
            recommendation:
              'Mantenha os links repetidos do menu principal na mesma ordem relativa em todas as páginas do site.',
            selector: 'nav',
            snippet: `${page.url}: ${currSeq}`,
          }),
        );
      }
    }
  }

  // 2. WCAG 3.2.4 — Identificação Consistente
  const componentsByKey = new Map<
    string,
    Array<{ url: string; accessibleName: string; normalizedName: string; selector: string }>
  >();

  for (const page of snapshots) {
    for (const comp of page.components) {
      const list = componentsByKey.get(comp.functionalKey) || [];
      list.push({
        url: page.url,
        accessibleName: comp.accessibleName,
        normalizedName: comp.normalizedName,
        selector: comp.selector,
      });
      componentsByKey.set(comp.functionalKey, list);
    }
  }

  for (const [functionalKey, occurrences] of componentsByKey.entries()) {
    if (occurrences.length < 2) {
      continue;
    }
    const distinctNormalized = new Set(occurrences.map((o) => o.normalizedName));
    if (distinctNormalized.size <= 1) {
      continue;
    }

    identificationDivergences += 1;
    counter += 1;
    const sampleVariants = Array.from(
      new Set(occurrences.map((o) => `"${o.accessibleName}" (${o.url})`)),
    )
      .slice(0, 4)
      .join(', ');

    issues.push(
      enrichIssueWithRemediation({
        id: `consistency-id-${counter}`,
        ruleId: 'inconsistent-component-identification',
        wcagCriterion: '3.2.4 Identificação Consistente',
        wcagLevel: 'AA',
        category: 'screen-reader',
        severity: 'warning',
        title: `Componente com mesma função (${functionalKey}) usa rótulos diferentes entre páginas`,
        description: `Foram detectados rótulos distintos para a mesma funcionalidade em páginas diferentes: ${sampleVariants}.`,
        recommendation:
          'Padronize o texto visível e o nome acessível de componentes que executam a mesma função em todo o sistema.',
        selector: occurrences[0].selector,
        snippet: sampleVariants,
      }),
    );
  }

  // 3. Usabilidade — Terminologia inconsistente entre verbos de ação (ex.: Enviar / Submeter / Protocolar)
  const verbsByFamily = new Map<
    string,
    Map<string, { label: string; url: string; selector: string }>
  >();
  for (const page of snapshots) {
    for (const comp of page.components) {
      if (comp.functionalKey.startsWith('link:')) {
        continue;
      }
      const family = resolveActionSynonymFamily(comp.normalizedName);
      if (!family) {
        continue;
      }
      const verb = getCanonicalActionVerb(comp.normalizedName);
      const map = verbsByFamily.get(family) ?? new Map();
      if (!map.has(verb)) {
        map.set(verb, { label: comp.accessibleName, url: page.url, selector: comp.selector });
      }
      verbsByFamily.set(family, map);
    }
  }

  for (const [family, verbMap] of verbsByFamily.entries()) {
    if (verbMap.size < 2) {
      continue;
    }
    counter += 1;
    const entries = Array.from(verbMap.values());
    const variantsText = entries.map((e) => `"${e.label}" (${e.url})`).join(', ');
    issues.push(
      enrichIssueWithRemediation({
        id: `consistency-ux-term-${counter}`,
        ruleId: 'usability-inconsistent-action-terminology',
        wcagCriterion: '3.2.4 Identificação Consistente',
        wcagLevel: 'AA',
        category: 'usability',
        severity: 'warning',
        title: `Terminologia inconsistente para ação de ${family} entre páginas`,
        description: `A mesma intenção (${family}) usa rótulos sinônimos distintos entre páginas: ${variantsText}.`,
        recommendation:
          'Defina um glossário único de ações no sistema (ex.: usar sempre "Enviar" em vez de alternar com "Submeter" ou "Protocolar").',
        selector: entries[0].selector,
        snippet: variantsText,
      }),
    );
  }

  return {
    analyzedPages: snapshots.length,
    navigationDivergences,
    identificationDivergences,
    issues,
  };
}
