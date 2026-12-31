import { getOwnerWindow } from '../dom/dom-traverser';
import {
  isElementVisible,
  isInactiveUiComponent,
  isInsideAuditorHost,
} from '../dom/element-inspector';
import { getCachedComputedStyle } from '../dom/layout-snapshot-cache';
import { AuditIssue } from '../types/audit';
import { createImplementationQualityIssue } from './implementation-quality-shared';

const CLOSE_BUTTON_LABEL_RE = /(?:fechar|cancelar|close|dismiss|sair|voltar|×|✕|✖)/i;
const COMPOSITE_WIDGET_SELECTOR =
  '[role="tablist"], [role="menu"], [role="menubar"], [role="listbox"], [role="grid"], [role="tree"], [role="radiogroup"], [role="toolbar"]';
const ISO_OR_DURATION_RE =
  /^\d{4}(?:-\d{2}(?:-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2})?(?:[.,]\d+)?(?:Z|[+-]\d{2}:?\d{2})?)?)?)?$|^P(?:T?\d+[YMDHMS])+$/i;
const SHORT_TIME_RE = /^\d{2}:\d{2}(?::\d{2})?$/;
const IDENTIFIER_HINT_RE =
  /\b(?:cpf|cnpj|cep|zip|postal|telefone|phone|celular|mobile|cartao|card|cvv|protocolo|codigo|code|conta|agencia|matricula|pis|nit|renavam|cns)\b/i;

function makeV17Issue(
  id: string,
  ruleId: string,
  wcagCriterion: string,
  wcagLevel: 'A' | 'AA',
  category: 'keyboard' | 'screen-reader' | 'usability',
  title: string,
  description: string,
  recommendation: string,
  element: Element,
  win: Window,
): AuditIssue {
  return createImplementationQualityIssue({
    id,
    ruleId,
    wcagCriterion,
    wcagLevel,
    category,
    severity: 'warning',
    title,
    description,
    recommendation,
    element,
    win: getOwnerWindow(element, win),
  });
}

function resolveAssociatedLabelText(doc: Document, el: Element): string {
  const parts: string[] = [
    el.getAttribute('name') || '',
    el.getAttribute('id') || '',
    el.getAttribute('aria-label') || '',
    el.getAttribute('placeholder') || '',
  ];
  const id = el.getAttribute('id');
  if (id) {
    try {
      const label = doc.querySelector(`label[for="${CSS.escape(id)}"]`);
      if (label?.textContent) {
        parts.push(label.textContent);
      }
    } catch {
      // Seletor inválido ignorado
    }
  }
  const wrappingLabel = el.closest('label');
  if (wrappingLabel?.textContent) {
    parts.push(wrappingLabel.textContent);
  }
  return parts.join(' ').trim();
}

/**
 * Executa as 8 regras DOM/CSS/ARIA da v17.0 (acessibilidade, usabilidade e qualidade de implementação).
 */
export function analyzeV17ImplementationQualityRules(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const vw = win.innerWidth || doc.documentElement?.clientWidth || 1280;
  const vh = win.innerHeight || doc.documentElement?.clientHeight || 800;

  // 1. Dialog aberto sem botão de fechar reconhecível
  for (const dialog of Array.from(
    doc.querySelectorAll('dialog[open], [role="dialog"][aria-modal="true"]'),
  )) {
    if (isInsideAuditorHost(dialog) || !isElementVisible(dialog, win)) {
      continue;
    }
    const hasDialogForm = Boolean(dialog.querySelector('form[method="dialog" i]'));
    const hasDismissAttr = Boolean(
      dialog.querySelector('[data-dismiss], [data-bs-dismiss], [data-close], [data-dialog-close]'),
    );
    const hasCloseBtn = Array.from(
      dialog.querySelectorAll('button, [role="button"], a[href]'),
    ).some((btn) => {
      const label = [
        btn.textContent || '',
        btn.getAttribute('aria-label') || '',
        btn.getAttribute('title') || '',
      ]
        .join(' ')
        .trim();
      return CLOSE_BUTTON_LABEL_RE.test(label);
    });
    if (!hasDialogForm && !hasDismissAttr && !hasCloseBtn) {
      issueCounter.value += 1;
      issues.push(
        makeV17Issue(
          `iq17-dialog-close-${issueCounter.value}`,
          'a11y-dialog-missing-close-control',
          '2.1.2 Sem Armadilha do Teclado',
          'A',
          'keyboard',
          'Modal/diálogo aberto sem controle explícito de fechamento',
          'Usuários de mouse, toque ou teclado podem ficar presos no modal sem botão claro de fechar.',
          'Adicione um <button type="button" aria-label="Fechar">× Fechar</button> visível ou <form method="dialog">.',
          dialog,
          win,
        ),
      );
    }
  }

  // 2. Múltiplos aria-current="page" ou "step" dentro do mesmo <nav>
  for (const nav of Array.from(doc.querySelectorAll('nav, [role="navigation"]'))) {
    if (isInsideAuditorHost(nav)) {
      continue;
    }
    const currentPages = Array.from(nav.querySelectorAll('[aria-current="page"]'));
    const currentSteps = Array.from(nav.querySelectorAll('[aria-current="step"]'));
    if (currentPages.length > 1 || currentSteps.length > 1) {
      const target = currentPages.length > 1 ? currentPages[1] : currentSteps[1];
      issueCounter.value += 1;
      issues.push(
        makeV17Issue(
          `iq17-aria-current-${issueCounter.value}`,
          'a11y-aria-current-multiple-in-nav',
          '2.4.8 Localização',
          'AA',
          'screen-reader',
          'Múltiplos itens marcados com aria-current na mesma navegação',
          'Mais de um item com aria-current="page" ou "step" no mesmo bloco <nav> confunde a orientação espacial.',
          'Mantenha aria-current="page" (ou "step") apenas no item ativo atual.',
          target,
          win,
        ),
      );
    }
  }

  // 3. aria-describedby apontando para descrição excessivamente longa (> 300 chars)
  for (const el of Array.from(doc.querySelectorAll('[aria-describedby]'))) {
    if (isInsideAuditorHost(el) || !isElementVisible(el, win)) {
      continue;
    }
    const ids = (el.getAttribute('aria-describedby') || '').trim().split(/\s+/).filter(Boolean);
    const combinedText = ids
      .map((id) => doc.getElementById(id)?.textContent || '')
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (combinedText.length > 300) {
      issueCounter.value += 1;
      issues.push(
        makeV17Issue(
          `iq17-desc-long-${issueCounter.value}`,
          'a11y-aria-describedby-excessive-length',
          '3.3.2 Rótulos ou Instruções',
          'A',
          'screen-reader',
          `aria-describedby excessivamente longo (${combinedText.length} caracteres)`,
          'Descrições extensas obrigam leitores de tela a ouvir parágrafos inteiros a cada foco no controle.',
          'Resuma a instrução em aria-describedby (<= 200 caracteres) e mova detalhes longos para ajuda expansível.',
          el,
          win,
        ),
      );
    }
  }

  // 4. Controle nativo visível e habilitado com tabindex="-1" fora de widget composto
  for (const el of Array.from(
    doc.querySelectorAll(
      'button[tabindex="-1"], a[href][tabindex="-1"], input[tabindex="-1"]:not([type="hidden"]), select[tabindex="-1"], textarea[tabindex="-1"]',
    ),
  )) {
    if (
      isInsideAuditorHost(el) ||
      !isElementVisible(el, win) ||
      isInactiveUiComponent(el) ||
      el.closest(COMPOSITE_WIDGET_SELECTOR)
    ) {
      continue;
    }
    issueCounter.value += 1;
    issues.push(
      makeV17Issue(
        `iq17-tabindex-neg-${issueCounter.value}`,
        'a11y-tabindex-negative-on-interactive-visible',
        '2.1.1 Teclado',
        'A',
        'keyboard',
        'Controle interativo visível removido do Tab com tabindex="-1"',
        'O elemento é clicável na tela, mas usuários que navegam apenas por teclado não conseguem alcançá-lo.',
        'Remova tabindex="-1" (ou use tabindex="0" apenas quando necessário) fora de widgets com roving tabindex.',
        el,
        win,
      ),
    );
  }

  // 5. <time> visível sem atributo datetime válido
  for (const timeEl of Array.from(doc.querySelectorAll('time'))) {
    if (isInsideAuditorHost(timeEl) || !isElementVisible(timeEl, win)) {
      continue;
    }
    const dt = (timeEl.getAttribute('datetime') || '').trim();
    if (!dt || (!ISO_OR_DURATION_RE.test(dt) && !SHORT_TIME_RE.test(dt))) {
      issueCounter.value += 1;
      issues.push(
        makeV17Issue(
          `iq17-time-dt-${issueCounter.value}`,
          'usability-time-element-missing-datetime',
          '1.3.1 Informações e Relações',
          'A',
          'usability',
          'Elemento <time> sem atributo datetime em formato ISO válido',
          'Datas legíveis sem datetime estruturado prejudicam tecnologias assistivas, indexadores e calendários.',
          'Adicione datetime no padrão ISO 8601 (ex.: <time datetime="2026-12-31">31/12/2026</time>).',
          timeEl,
          win,
        ),
      );
    }
  }

  // 6. <input type="number"> usado para identificadores (CPF, CNPJ, CEP, telefone, cartão...)
  for (const input of Array.from(doc.querySelectorAll('input[type="number"]'))) {
    if (isInsideAuditorHost(input) || !isElementVisible(input, win)) {
      continue;
    }
    const hint = resolveAssociatedLabelText(doc, input);
    if (IDENTIFIER_HINT_RE.test(hint)) {
      issueCounter.value += 1;
      issues.push(
        makeV17Issue(
          `iq17-num-id-${issueCounter.value}`,
          'usability-input-number-for-identifier',
          '3.3.2 Rótulos ou Instruções',
          'A',
          'usability',
          'Campo de identificador (CPF/CEP/telefone/código) usando type="number"',
          'type="number" remove zeros à esquerda, aceita notação científica ("e") e altera valores ao rolar o mouse.',
          'Use <input type="text" inputmode="numeric" pattern="[0-9]*"> com máscara adequada.',
          input,
          win,
        ),
      );
    }
  }

  // 7. Barra fixa/sticky excessivamente alta (>= 30% da altura da viewport)
  if (vh >= 400) {
    for (const el of elements) {
      if (isInsideAuditorHost(el) || !isElementVisible(el, win)) {
        continue;
      }
      if (el.closest('dialog, [role="dialog"], [role="alertdialog"]')) {
        continue;
      }
      const style = getCachedComputedStyle(el, getOwnerWindow(el, win));
      if (style.position !== 'fixed' && style.position !== 'sticky') {
        continue;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width >= vw * 0.5 && rect.height >= vh * 0.3 && rect.height < vh * 0.85) {
        issueCounter.value += 1;
        issues.push(
          makeV17Issue(
            `iq17-sticky-tall-${issueCounter.value}`,
            'usability-sticky-chrome-excessive-height',
            '1.4.10 Refluxo',
            'AA',
            'usability',
            `Elemento ${style.position} ocupa ${Math.round((rect.height / vh) * 100)}% da altura da tela`,
            'Cabeçalhos, rodapés ou banners fixos muito altos reduzem a área de leitura e podem encobrir o foco.',
            'Reduza a altura fixa, recolha ao rolar ou troque para position: static em viewports menores.',
            el,
            win,
          ),
        );
      }
    }
  }

  // 8. <fieldset> visível com controles sem <legend> filho direto não-vazio
  for (const fieldset of Array.from(doc.querySelectorAll('fieldset'))) {
    if (isInsideAuditorHost(fieldset) || !isElementVisible(fieldset, win)) {
      continue;
    }
    const hasControls = Boolean(fieldset.querySelector('input, select, textarea'));
    if (!hasControls) {
      continue;
    }
    const directLegend = Array.from(fieldset.children).find(
      (child) => child.tagName.toLowerCase() === 'legend',
    );
    const legendText = (directLegend?.textContent || '').replace(/\s+/g, ' ').trim();
    if (!legendText) {
      issueCounter.value += 1;
      issues.push(
        makeV17Issue(
          `iq17-fieldset-legend-${issueCounter.value}`,
          'usability-fieldset-missing-legend',
          '1.3.1 Informações e Relações',
          'A',
          'screen-reader',
          'Agrupamento <fieldset> sem <legend> descritiva',
          'Sem <legend> visível/preenchida como primeiro filho, leitores de tela não contextualizam o grupo de campos.',
          'Adicione <legend>Título do grupo</legend> imediatamente dentro do <fieldset>.',
          fieldset,
          win,
        ),
      );
    }
  }

  return issues;
}
