import { computeAccessibleName } from '../dom/accessible-name';
import { getOwnerWindow } from '../dom/dom-traverser';
import { getCachedComputedStyle } from '../dom/layout-snapshot-cache';
import {
  buildUniqueSelector,
  isElementVisible,
  isHiddenFromScreenReader,
  isInactiveUiComponent,
  isInsideAuditorHost,
  isVisuallyClippedSrOnly,
} from '../dom/element-inspector';
import { AuditIssue } from '../types/audit';
import {
  createImplementationQualityIssue,
  hasDirectNonEmptyText,
} from './implementation-quality-shared';
import { analyzeExtraImplementationQualityRules } from './implementation-quality-extra-rules';
import { analyzeV96ImplementationQualityRules } from './implementation-quality-v96-rules';
import { analyzeV97ImplementationQualityRules } from './implementation-quality-v97-rules';
import { analyzeV98ImplementationQualityRules } from './implementation-quality-v98-rules';
import { analyzeV99ImplementationQualityRules } from './implementation-quality-v99-rules';
import { analyzeV10ImplementationQualityRules } from './implementation-quality-v10-rules';
import { analyzeV11ImplementationQualityRules } from './implementation-quality-v11-rules';
import { analyzeV12ImplementationQualityRules } from './implementation-quality-v12-rules';
import { analyzeV13ImplementationQualityRules } from './implementation-quality-v13-rules';
import { analyzeV14ImplementationQualityRules } from './implementation-quality-v14-rules';
import { analyzeV15ImplementationQualityRules } from './implementation-quality-v15-rules';
import { analyzeV16ImplementationQualityRules } from './implementation-quality-v16-rules';
import { analyzeV17ImplementationQualityRules } from './implementation-quality-v17-rules';
import { findOverlappingSiblingElements } from './layout-overlap-detector';

const INTERACTIVE_HIT_TEST_SELECTOR =
  'a[href], button, input:not([type="hidden"]), select, textarea, [role="button"], [role="link"]';
const NON_SUBMIT_BUTTON_NAME_RE =
  /^(?:cancelar|fechar|limpar|voltar|ajuda|info(?:rma[çc][õo]es)?|editar|remover|excluir|apagar|copiar|adicionar|anterior|pr[oó]ximo|mostrar|ocultar|abrir|mais|menos|cancel|close|reset|back|help|info|edit|remove|delete|copy|add|prev(?:ious)?|next|show|hide|open|more|less|[+\-×x])$/i;
const JS_HASH_INTERACTIVE_ATTRS =
  '[role], [onclick], [aria-controls], [aria-expanded], [data-toggle], [data-bs-toggle], [data-target], [data-bs-target]';
const TRUNCATE_CANDIDATE_SELECTOR =
  'button, a, td, th, label, h1, h2, h3, h4, h5, h6, span, p, div';
const DISABLED_SUBMIT_SELECTOR =
  'button[type="submit"], input[type="submit"], .btn-primary, .br-button.primary';
const FORM_HELP_SELECTOR =
  '.form-text, .help-text, .br-feedback, .field-hint, .error, .invalid-feedback, [role="alert"], [role="status"], [data-disabled-reason]';

function makeQualityIssue(
  id: string,
  ruleId: string,
  wcagCriterion: string,
  wcagLevel: 'A' | 'AA',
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
    title,
    description,
    recommendation,
    element,
    win,
  });
}

function isAssociatedLabel(hit: Element, control: Element): boolean {
  if (hit.tagName.toLowerCase() !== 'label') {
    return false;
  }
  const id = control.getAttribute('id');
  return Boolean(id && hit.getAttribute('for') === id);
}

function checkObscuredInteractiveControls(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const vw = win.innerWidth || doc.documentElement?.clientWidth || 1280;
  const vh = win.innerHeight || doc.documentElement?.clientHeight || 800;

  for (const el of elements) {
    if (
      isInsideAuditorHost(el) ||
      !el.matches(INTERACTIVE_HIT_TEST_SELECTOR) ||
      !isElementVisible(el, win) ||
      isHiddenFromScreenReader(el, win) ||
      isInactiveUiComponent(el)
    ) {
      continue;
    }
    const ownerWin = getOwnerWindow(el, win);
    const ownerDoc = el.ownerDocument || doc;
    const style = getCachedComputedStyle(el, ownerWin);
    if (style.pointerEvents === 'none') {
      issueCounter.value += 1;
      issues.push(
        makeQualityIssue(
          `iq-pe-${issueCounter.value}`,
          'usability-interactive-control-obscured',
          '2.5.8 Tamanho do Alvo (Mínimo)',
          'AA',
          'Controle interativo está bloqueado com pointer-events: none',
          'O elemento aparece habilitado, mas CSS pointer-events: none impede cliques e toques.',
          'Remova pointer-events: none do elemento ou de seus ancestrais, ou marque o controle como disabled.',
          el,
          win,
        ),
      );
      continue;
    }

    if (typeof ownerDoc.elementFromPoint !== 'function') {
      continue;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width < 4 || rect.height < 4) {
      continue;
    }
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    if (cx < 0 || cx >= vw || cy < 0 || cy >= vh) {
      continue;
    }
    const hit = ownerDoc.elementFromPoint(cx, cy);
    if (
      !hit ||
      isInsideAuditorHost(hit) ||
      hit === el ||
      el.contains(hit) ||
      hit.contains(el) ||
      isAssociatedLabel(hit, el)
    ) {
      continue;
    }
    const blockerSel = buildUniqueSelector(hit);
    issueCounter.value += 1;
    issues.push(
      makeQualityIssue(
        `iq-obscured-${issueCounter.value}`,
        'usability-interactive-control-obscured',
        '2.5.8 Tamanho do Alvo (Mínimo)',
        'AA',
        `Controle interativo coberto por outro elemento (${blockerSel})`,
        `O ponto central do controle intercepta "${blockerSel}", indicando possível overlay invisível, z-index incorreto ou header fixo cobrindo o clique.`,
        'Ajuste z-index, pointer-events: none em camadas decorativas ou adicione scroll-margin/padding no container.',
        el,
        win,
      ),
    );
  }
  return issues;
}

function checkButtonsMissingTypeInForms(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const formButtonCounts = new Map<Element, number>();

  for (const el of elements) {
    if (el.tagName.toLowerCase() !== 'button' || !isElementVisible(el, win)) {
      continue;
    }
    const form = el.closest('form');
    if (form) {
      formButtonCounts.set(form, (formButtonCounts.get(form) ?? 0) + 1);
    }
  }

  for (const el of elements) {
    if (el.tagName.toLowerCase() !== 'button' || !isElementVisible(el, win)) {
      continue;
    }
    if (el.hasAttribute('type')) {
      continue;
    }
    const form = el.closest('form');
    if (!form || (formButtonCounts.get(form) ?? 0) < 2) {
      continue;
    }
    const name = computeAccessibleName(el, el.ownerDocument || doc)
      .replace(/\s+/g, ' ')
      .trim();
    if (!name || !NON_SUBMIT_BUTTON_NAME_RE.test(name)) {
      continue;
    }
    issueCounter.value += 1;
    issues.push(
      makeQualityIssue(
        `iq-btn-type-${issueCounter.value}`,
        'usability-button-missing-type-in-form',
        '3.2.2 Em Entrada',
        'A',
        `Botão "${name}" dentro de <form> sem type explícito (assume submit)`,
        'Em HTML, <button> sem atributo type dentro de <form> age como type="submit" e pode enviar o formulário acidentalmente ao clicar.',
        `Adicione type="button" (ou type="reset" se for limpar) ao botão "${name}".`,
        el,
        win,
      ),
    );
  }
  return issues;
}

function checkDeadHashLinks(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (el.tagName.toLowerCase() !== 'a' || !isElementVisible(el, win)) {
      continue;
    }
    const rawHref = (el.getAttribute('href') || '').trim().toLowerCase();
    const isDeadHref =
      rawHref === '#' ||
      rawHref === 'javascript:void(0)' ||
      rawHref === 'javascript:void(0);' ||
      rawHref === 'javascript:;' ||
      rawHref === 'javascript:';
    if (!isDeadHref || el.matches(JS_HASH_INTERACTIVE_ATTRS)) {
      continue;
    }
    issueCounter.value += 1;
    issues.push(
      makeQualityIssue(
        `iq-dead-link-${issueCounter.value}`,
        'usability-dead-hash-link',
        '2.4.4 Finalidade do Link (Em Contexto)',
        'A',
        `Link com destino vazio/placeholder ("${rawHref}") sem papel de ação`,
        'Links apontando apenas para "#" ou "javascript:void(0)" não navegam para lugar nenhum e confundem usuários de teclado e leitor de tela.',
        'Substitua por <button type="button"> se for uma ação JS, ou informe uma URL/âncora válida em href.',
        el,
        win,
      ),
    );
  }
  return issues;
}

function checkTruncatedTextWithoutTooltip(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (
      isInsideAuditorHost(el) ||
      !el.matches(TRUNCATE_CANDIDATE_SELECTOR) ||
      !isElementVisible(el, win) ||
      isHiddenFromScreenReader(el, win) ||
      isVisuallyClippedSrOnly(el, win) ||
      !hasDirectNonEmptyText(el)
    ) {
      continue;
    }
    const style = getCachedComputedStyle(el, getOwnerWindow(el, win));
    const hidesOverflowX =
      style.overflowX === 'hidden' ||
      style.overflowX === 'clip' ||
      style.overflow === 'hidden' ||
      style.overflow === 'clip' ||
      style.textOverflow === 'ellipsis';
    const hidesOverflowY =
      style.overflowY === 'hidden' ||
      style.overflowY === 'clip' ||
      style.overflow === 'hidden' ||
      style.overflow === 'clip';
    if (!hidesOverflowX && !hidesOverflowY) {
      continue;
    }
    const htmlEl = el as HTMLElement;
    const isClippedX =
      hidesOverflowX && htmlEl.clientWidth > 0 && htmlEl.scrollWidth > htmlEl.clientWidth + 2;
    const isClippedY =
      hidesOverflowY && htmlEl.clientHeight > 0 && htmlEl.scrollHeight > htmlEl.clientHeight + 2;
    if (!isClippedX && !isClippedY) {
      continue;
    }
    const textContent = (el.textContent || '').replace(/\s+/g, ' ').trim();
    const ariaLabel = (el.getAttribute('aria-label') || '').trim();
    const hasAccessToFullText =
      Boolean((el.getAttribute('title') || '').trim()) ||
      Boolean((el.getAttribute('aria-describedby') || '').trim()) ||
      el.hasAttribute('aria-expanded') ||
      (ariaLabel.length >= textContent.length && ariaLabel.length > 0);
    if (hasAccessToFullText) {
      continue;
    }
    issueCounter.value += 1;
    issues.push(
      makeQualityIssue(
        `iq-trunc-${issueCounter.value}`,
        'usability-truncated-text-no-tooltip',
        '1.4.12 Espaçamento de Texto',
        'AA',
        'Texto truncado/cortado sem tooltip ou forma de leitura completa',
        `O conteúdo "${textContent.slice(0, 48)}" excede a área visível do container com overflow oculto/ellipsis, sem atributo title ou opção de expansão.`,
        'Permita quebra de linha (white-space: normal), ofereça expansão inline ou inclua um tooltip acessível/title com o texto integral.',
        el,
        win,
      ),
    );
  }
  return issues;
}

function checkBrokenOrDistortedImages(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (el.tagName.toLowerCase() !== 'img' || !isElementVisible(el, win)) {
      continue;
    }
    const img = el as HTMLImageElement;
    const src = (img.getAttribute('src') || '').trim();
    if (!src) {
      continue;
    }
    const rect = img.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      continue;
    }

    if (
      img.complete &&
      img.naturalWidth === 0 &&
      img.naturalHeight === 0 &&
      !/^data:image\/svg\+xml/i.test(src)
    ) {
      issueCounter.value += 1;
      issues.push(
        makeQualityIssue(
          `iq-broken-img-${issueCounter.value}`,
          'usability-broken-or-distorted-image',
          '1.1.1 Conteúdo Não Textual',
          'A',
          'Imagem quebrada (naturalWidth = 0) exibida na página',
          `O arquivo de imagem "${src.slice(0, 80)}" não carregou corretamente, degradando a compreensão e credibilidade da interface.`,
          'Corrija a URL da imagem, verifique permissões/CORS ou forneça fallback visual adequado.',
          el,
          win,
        ),
      );
      continue;
    }

    if (img.naturalWidth > 16 && img.naturalHeight > 16 && rect.width > 16 && rect.height > 16) {
      const style = getCachedComputedStyle(img, getOwnerWindow(img, win));
      const objectFit = (style.objectFit || '').trim().toLowerCase();
      if (objectFit && objectFit !== 'fill') {
        continue;
      }
      const natRatio = img.naturalWidth / img.naturalHeight;
      const renRatio = rect.width / rect.height;
      const distortion = Math.max(natRatio / renRatio, renRatio / natRatio);
      if (distortion >= 1.8) {
        issueCounter.value += 1;
        issues.push(
          makeQualityIssue(
            `iq-distorted-img-${issueCounter.value}`,
            'usability-broken-or-distorted-image',
            '1.1.1 Conteúdo Não Textual',
            'A',
            `Imagem visivelmente distorcida (proporção ${distortion.toFixed(1)}×)`,
            `A proporção renderizada (${Math.round(rect.width)}×${Math.round(rect.height)}) diverge fortemente da natural (${img.naturalWidth}×${img.naturalHeight}) sem object-fit: cover/contain.`,
            'Use object-fit: contain ou object-fit: cover, ou ajuste width/height para preservar o aspect-ratio.',
            el,
            win,
          ),
        );
      }
    }
  }
  return issues;
}

function checkDisabledSubmitWithoutExplanation(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of elements) {
    if (!el.matches(DISABLED_SUBMIT_SELECTOR) || !isElementVisible(el, win)) {
      continue;
    }
    const form = el.closest('form');
    if (!form) {
      continue;
    }
    const isDisabled = el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true';
    if (!isDisabled) {
      continue;
    }
    const hasOwnExplanation =
      Boolean((el.getAttribute('aria-describedby') || '').trim()) ||
      Boolean((el.getAttribute('title') || '').trim());
    if (hasOwnExplanation) {
      continue;
    }
    const hasNearbyHelp = Array.from(form.querySelectorAll(FORM_HELP_SELECTOR)).some(
      (hint) => isElementVisible(hint, win) && Boolean((hint.textContent || '').trim()),
    );
    if (hasNearbyHelp) {
      continue;
    }
    issueCounter.value += 1;
    issues.push(
      makeQualityIssue(
        `iq-disabled-submit-${issueCounter.value}`,
        'usability-disabled-submit-without-explanation',
        '3.3.2 Rótulos ou Instruções',
        'A',
        'Botão principal desabilitado sem explicação do que falta preencher',
        'Um botão de envio desabilitado sem dica associada deixa o usuário sem saber quais campos impedem continuar.',
        'Mantenha o botão clicável com validação clara ao enviar ou associe via aria-describedby uma mensagem explicando como habilitá-lo.',
        el,
        win,
      ),
    );
  }
  return issues;
}

/**
 * Executa as 41 regras DOM/CSS de qualidade de implementação e usabilidade prática
 * (7 da v9.4 + 9 da v9.5 + 7 da v9.6 + 9 da v9.7 + 9 da v9.8).
 */
export function analyzeImplementationQualityRules(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [
    ...checkObscuredInteractiveControls(doc, win, elements, issueCounter),
    ...checkButtonsMissingTypeInForms(doc, win, elements, issueCounter),
    ...checkDeadHashLinks(win, elements, issueCounter),
    ...checkTruncatedTextWithoutTooltip(win, elements, issueCounter),
    ...checkBrokenOrDistortedImages(win, elements, issueCounter),
    ...checkDisabledSubmitWithoutExplanation(win, elements, issueCounter),
  ];

  for (const overlap of findOverlappingSiblingElements(elements, win)) {
    issueCounter.value += 1;
    issues.push(
      makeQualityIssue(
        `iq-overlap-${issueCounter.value}`,
        'usability-sibling-visual-overlap',
        '1.4.10 Refluxo',
        'AA',
        'Sobreposição visual detectada entre elementos irmãos',
        `O elemento "${overlap.textSample || overlap.selector}" está sobrepondo significativamente outro elemento irmão, prejudicando leitura e clique.`,
        'Revise height fixo, margens negativas, flex-wrap ou line-height para evitar colisão entre blocos.',
        overlap.elementRef,
        win,
      ),
    );
  }

  return [
    ...issues,
    ...analyzeExtraImplementationQualityRules(doc, win, elements, issueCounter),
    ...analyzeV96ImplementationQualityRules(doc, win, elements, issueCounter),
    ...analyzeV97ImplementationQualityRules(doc, win, elements, issueCounter),
    ...analyzeV98ImplementationQualityRules(doc, win, elements, issueCounter),
    ...analyzeV99ImplementationQualityRules(doc, win, elements, issueCounter),
    ...analyzeV10ImplementationQualityRules(doc, win, elements, issueCounter),
    ...analyzeV11ImplementationQualityRules(doc, win, elements, issueCounter),
    ...analyzeV12ImplementationQualityRules(doc, win, elements, issueCounter),
    ...analyzeV13ImplementationQualityRules(doc, win, elements, issueCounter),
    ...analyzeV14ImplementationQualityRules(doc, win, elements, issueCounter),
    ...analyzeV15ImplementationQualityRules(doc, win, elements, issueCounter),
    ...analyzeV16ImplementationQualityRules(doc, win, elements, issueCounter),
    ...analyzeV17ImplementationQualityRules(doc, win, elements, issueCounter),
  ];
}
