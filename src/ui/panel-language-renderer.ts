import { BoundingBox, PlainLanguageFinding, PlainLanguageFindingKind } from '../types/audit';
import { copyTextWithFeedback, createUiElement } from './panel-filter-bar';
import { applyControlHint, PanelHintKey } from './panel-hints';

export type PlainLanguageFilter = 'all' | PlainLanguageFindingKind;

type FocusTargetHandler = (element: Element | undefined, box?: BoundingBox) => void;

const KIND_LABELS: Record<PlainLanguageFindingKind, string> = {
  'plain-language': 'Linguagem Simples',
  'gender-neutral': 'Sem Gênero',
  'ambiguous-text': 'Texto Dúbio',
};

/**
 * Constrói a barra de filtros da aba Linguagem (Linguagem Simples, Sem Gênero e Texto Dúbio).
 */
export function buildPlainLanguageFilterBar(
  doc: Document,
  findings: PlainLanguageFinding[],
  activeFilter: PlainLanguageFilter,
  onFilterChange: (next: PlainLanguageFilter) => void,
): HTMLElement {
  const bar = createUiElement(doc, 'div', 'filter-bar');
  const countByKind = (kind: PlainLanguageFindingKind): number =>
    findings.filter((item) => item.kind === kind).length;

  const options: Array<{ id: PlainLanguageFilter; label: string; hintKey: PanelHintKey }> = [
    { id: 'all', label: `Todos (${findings.length})`, hintKey: 'lang-filter-all' },
    {
      id: 'plain-language',
      label: `Linguagem Simples (${countByKind('plain-language')})`,
      hintKey: 'lang-filter-plain-language',
    },
    {
      id: 'gender-neutral',
      label: `Sem Gênero (${countByKind('gender-neutral')})`,
      hintKey: 'lang-filter-gender-neutral',
    },
    {
      id: 'ambiguous-text',
      label: `Texto Dúbio (${countByKind('ambiguous-text')})`,
      hintKey: 'lang-filter-ambiguous-text',
    },
  ];

  for (const opt of options) {
    const isActive = activeFilter === opt.id;
    const pill = createUiElement(
      doc,
      'button',
      `filter-pill ${isActive ? 'active' : ''}`,
      opt.label,
    );
    pill.type = 'button';
    pill.setAttribute('aria-pressed', String(isActive));
    pill.setAttribute('data-focus-key', `lang-filter-${opt.id}`);
    applyControlHint(pill, opt.hintKey);
    pill.addEventListener('click', () => onFilterChange(opt.id));
    bar.appendChild(pill);
  }

  return bar;
}

/**
 * Renderiza os cartões comparativos de Versão Atual × Versão Sugerida na aba Linguagem.
 */
export function renderPlainLanguageTabContent(
  doc: Document,
  container: HTMLElement,
  findings: PlainLanguageFinding[],
  filter: PlainLanguageFilter,
  onFocusTarget: FocusTargetHandler,
  onAnnounce: (message: string) => void,
): void {
  const filtered = filter === 'all' ? findings : findings.filter((item) => item.kind === filter);

  if (filtered.length === 0) {
    container.appendChild(
      createUiElement(
        doc,
        'div',
        'empty-state',
        'Todos os textos visíveis estão claros e acessíveis neste filtro.',
      ),
    );
    return;
  }

  for (const item of filtered) {
    const card = createUiElement(doc, 'article', 'item-card severity-warning');

    const focusBtn = createUiElement(doc, 'button', 'card-focus-btn');
    focusBtn.type = 'button';
    focusBtn.addEventListener('click', () => onFocusTarget(item.elementRef, item.box));

    const meta = createUiElement(doc, 'div', 'card-meta');
    const leftBadges = createUiElement(doc, 'div', 'card-meta-badges');
    leftBadges.appendChild(createUiElement(doc, 'span', 'pill pill-lang', KIND_LABELS[item.kind]));
    if (item.readabilityScore !== undefined) {
      leftBadges.appendChild(
        createUiElement(doc, 'span', 'pill pill-count', `Flesch ${item.readabilityScore}/100`),
      );
    }
    meta.appendChild(leftBadges);
    meta.appendChild(createUiElement(doc, 'span', '', item.title));

    focusBtn.appendChild(meta);
    focusBtn.appendChild(createUiElement(doc, 'div', 'card-desc', item.reasons.join(' ')));
    card.appendChild(focusBtn);

    const diffBox = createUiElement(doc, 'div', 'lang-diff-box');
    const currentRow = createUiElement(doc, 'div', 'lang-row lang-row-current');
    currentRow.appendChild(createUiElement(doc, 'strong', '', 'Versão Atual: '));
    currentRow.appendChild(doc.createTextNode(item.currentText));

    const suggestedRow = createUiElement(doc, 'div', 'lang-row lang-row-suggested');
    suggestedRow.appendChild(createUiElement(doc, 'strong', '', 'Versão Sugerida: '));
    suggestedRow.appendChild(doc.createTextNode(item.suggestedText));

    diffBox.append(currentRow, suggestedRow);
    card.appendChild(diffBox);

    const footer = createUiElement(doc, 'div', 'card-footer');
    footer.appendChild(createUiElement(doc, 'code', 'card-code', item.selector));

    const actions = createUiElement(doc, 'div', 'card-footer-actions');
    const copyBtn = createUiElement(doc, 'button', 'copy-btn', 'Copiar sugestão');
    copyBtn.type = 'button';
    applyControlHint(copyBtn, 'lang-copy-suggestion');
    copyBtn.addEventListener('click', () =>
      copyTextWithFeedback(
        doc,
        copyBtn,
        item.suggestedText,
        'Copiar sugestão',
        'Versão sugerida copiada para a área de transferência.',
        onAnnounce,
      ),
    );
    actions.appendChild(copyBtn);
    footer.appendChild(actions);
    card.appendChild(footer);

    container.appendChild(card);
  }
}
