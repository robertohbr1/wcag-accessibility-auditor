import { getOwnerWindow } from '../dom/dom-traverser';
import { getCachedComputedStyle } from '../dom/layout-snapshot-cache';
import { isElementVisible, isInsideAuditorHost } from '../dom/element-inspector';
import { AuditIssue } from '../types/audit';
import { createImplementationQualityIssue } from './implementation-quality-shared';

const PASTE_SENSITIVE_FIELD_RE =
  /\b(email|e-mail|confirm|cpf|cnpj|cep|phone|tel|telefone|celular|otp|code|codigo|código|pix|card|cartao|cartão)\b/i;
const OVERFLOW_BREAK_STICKY_RE = /^(?:hidden|auto|scroll|clip)$/i;
const FILE_CONSTRAINT_HINT_RE =
  /\b(pdf|png|jpg|jpeg|webp|doc|docx|xls|xlsx|csv|zip|mb|kb|gb|m[aá]x|tamanho|formato|extens[aã]o|aceita|permitid)\b/i;
const DEV_ASSET_URL_RE =
  /^(?:file:\/\/|https?:\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0)(?::\d+)?(?:\/|$)|[a-zA-Z]:\\|\/src\/)/i;

function isLocalHostname(doc: Document, win: Window): boolean {
  const host = (win.location?.hostname || doc.location?.hostname || '').toLowerCase();
  return !host || host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0';
}

function checkPasteBlockedOnInput(
  win: Window,
  elements: Element[],
  counter: { value: number },
  issues: AuditIssue[],
): void {
  for (const el of elements) {
    if (isInsideAuditorHost(el)) {
      continue;
    }
    const tag = el.tagName.toLowerCase();
    if (tag !== 'input' && tag !== 'textarea') {
      continue;
    }
    const type = (el.getAttribute('type') || 'text').toLowerCase();
    if (type === 'password' || type === 'hidden' || type === 'checkbox' || type === 'radio') {
      continue;
    }
    const onpaste = (el.getAttribute('onpaste') || '').toLowerCase();
    const blocksPaste = onpaste.includes('return false') || onpaste.includes('preventdefault');
    if (!blocksPaste) {
      continue;
    }
    const sig = `${el.getAttribute('name') || ''} ${el.getAttribute('id') || ''} ${el.getAttribute('placeholder') || ''}`;
    counter.value += 1;
    issues.push(
      createImplementationQualityIssue({
        id: `iq-v11-paste-${counter.value}`,
        ruleId: 'usability-paste-blocked-on-input',
        wcagCriterion: '3.3.8 Autenticação Acessível (Mínimo)',
        wcagLevel: 'AA',
        title: PASTE_SENSITIVE_FIELD_RE.test(sig)
          ? 'Campo de confirmação/identificador bloqueia colagem (onpaste)'
          : 'Campo de formulário bloqueia colagem (onpaste)',
        description:
          'Impedir colar prejudica pessoas que usam gerenciadores de senha, leitores de tela, tradutores ou ferramentas de cópia.',
        recommendation:
          'Remova o bloqueio onpaste e permita que o usuário cole o valor normalmente.',
        element: el,
        win,
      }),
    );
  }
}

function checkBrokenStickyByOverflow(
  doc: Document,
  win: Window,
  elements: Element[],
  counter: { value: number },
  issues: AuditIssue[],
): void {
  const body = doc.body;
  for (const el of elements) {
    if (isInsideAuditorHost(el) || !isElementVisible(el, win)) {
      continue;
    }
    const ownerWin = getOwnerWindow(el, win);
    const style = getCachedComputedStyle(el, ownerWin);
    if (style.position !== 'sticky') {
      continue;
    }
    let parent = el.parentElement;
    while (parent && parent !== body && parent !== doc.documentElement) {
      const pStyle = getCachedComputedStyle(parent, ownerWin);
      const breaks =
        OVERFLOW_BREAK_STICKY_RE.test(pStyle.overflow || '') ||
        OVERFLOW_BREAK_STICKY_RE.test(pStyle.overflowX || '') ||
        OVERFLOW_BREAK_STICKY_RE.test(pStyle.overflowY || '');
      if (breaks) {
        counter.value += 1;
        issues.push(
          createImplementationQualityIssue({
            id: `iq-v11-sticky-${counter.value}`,
            ruleId: 'usability-broken-sticky-by-ancestor-overflow',
            wcagCriterion: '1.4.10 Refluxo',
            wcagLevel: 'AA',
            title: 'position: sticky neutralizado por ancestral com overflow restritivo',
            description: `Um ancestral (<${parent.tagName.toLowerCase()}>) possui overflow que impede o comportamento sticky esperado.`,
            recommendation:
              'Remova overflow hidden/auto/scroll do ancestral ou use overflow: clip somente onde compatível.',
            element: el,
            win,
          }),
        );
        break;
      }
      parent = parent.parentElement;
    }
  }
}

function checkCheckboxRadioLabelNotClickable(
  doc: Document,
  win: Window,
  elements: Element[],
  counter: { value: number },
  issues: AuditIssue[],
): void {
  for (const el of elements) {
    if (isInsideAuditorHost(el) || el.tagName.toLowerCase() !== 'input') {
      continue;
    }
    const type = (el.getAttribute('type') || '').toLowerCase();
    if (type !== 'checkbox' && type !== 'radio') {
      continue;
    }
    if (el.closest('label')) {
      continue;
    }
    const id = el.getAttribute('id');
    if (id && doc.querySelector(`label[for="${id.replace(/"/g, '\\"')}"]`)) {
      continue;
    }
    const nextEl = el.nextElementSibling;
    const nextSiblingText = (el.nextSibling?.nodeValue || '').trim();
    const hasAdjacentNonLabelText =
      Boolean(nextSiblingText) ||
      Boolean(
        nextEl &&
        nextEl.tagName.toLowerCase() !== 'label' &&
        (nextEl.textContent || '').trim().length > 0 &&
        ['span', 'p', 'div', 'small', 'strong', 'b', 'em'].includes(nextEl.tagName.toLowerCase()),
      );
    if (!hasAdjacentNonLabelText) {
      continue;
    }
    counter.value += 1;
    issues.push(
      createImplementationQualityIssue({
        id: `iq-v11-chk-${counter.value}`,
        ruleId: 'usability-checkbox-radio-label-not-clickable',
        wcagCriterion: '1.3.1 Informações e Relações',
        wcagLevel: 'A',
        title: `Texto de <input type="${type}"> não está vinculado a um <label> clicável`,
        description:
          'Clicar no texto da opção não marca o controle e dificulta o uso para pessoas com baixa destreza motora.',
        recommendation:
          'Envolva o input e o texto em um <label> ou vincule explicitamente usando for="id".',
        element: el,
        win,
      }),
    );
  }
}

function checkDuplicateAccesskey(
  win: Window,
  elements: Element[],
  counter: { value: number },
  issues: AuditIssue[],
): void {
  const seen = new Map<string, Element[]>();
  for (const el of elements) {
    if (isInsideAuditorHost(el) || !isElementVisible(el, win)) {
      continue;
    }
    const rawKey = (el.getAttribute('accesskey') || '').trim().toLowerCase();
    if (!rawKey) {
      continue;
    }
    const bucket = seen.get(rawKey) ?? [];
    bucket.push(el);
    seen.set(rawKey, bucket);
  }
  for (const [key, list] of seen.entries()) {
    if (list.length < 2) {
      continue;
    }
    counter.value += 1;
    issues.push(
      createImplementationQualityIssue({
        id: `iq-v11-ak-${counter.value}`,
        ruleId: 'usability-duplicate-accesskey',
        wcagCriterion: '2.4.1 Ignorar Blocos',
        wcagLevel: 'A',
        title: `Atalho accesskey="${key}" duplicado em ${list.length} elementos visíveis`,
        description:
          'Atalhos repetidos entram em conflito entre si (comum nos padrões eMAG 1–4) e impedem navegação confiável.',
        recommendation: 'Garanta que cada accesskey seja único no documento visível.',
        element: list[1],
        win,
      }),
    );
  }
}

function checkImageMissingDimensionsCls(
  win: Window,
  elements: Element[],
  counter: { value: number },
  issues: AuditIssue[],
): void {
  for (const el of elements) {
    if (
      isInsideAuditorHost(el) ||
      el.tagName.toLowerCase() !== 'img' ||
      !isElementVisible(el, win)
    ) {
      continue;
    }
    const hasWidthAttr = el.hasAttribute('width');
    const hasHeightAttr = el.hasAttribute('height');
    if (hasWidthAttr && hasHeightAttr) {
      continue;
    }
    const ownerWin = getOwnerWindow(el, win);
    const style = getCachedComputedStyle(el, ownerWin);
    if (style.aspectRatio && style.aspectRatio !== 'auto') {
      continue;
    }
    const src = (el.getAttribute('src') || '').trim();
    if (/^data:image\/svg\+xml/i.test(src)) {
      continue;
    }
    counter.value += 1;
    issues.push(
      createImplementationQualityIssue({
        id: `iq-v11-cls-${counter.value}`,
        ruleId: 'usability-image-missing-dimensions-cls',
        wcagCriterion: '1.4.10 Refluxo',
        wcagLevel: 'AA',
        title: 'Imagem sem width/height ou aspect-ratio explícitos (risco de CLS)',
        description:
          'Imagens sem dimensões reservadas deslocam o conteúdo ao carregar, causando cliques acidentais.',
        recommendation:
          'Defina width e height HTML compatíveis com a proporção real ou aplique aspect-ratio no CSS.',
        element: el,
        win,
      }),
    );
  }
}

function check100vhMobileClipping(
  doc: Document,
  win: Window,
  elements: Element[],
  counter: { value: number },
  issues: AuditIssue[],
): void {
  let cssHas100vhClip = false;
  for (const styleEl of Array.from(doc.querySelectorAll('style'))) {
    if (isInsideAuditorHost(styleEl)) {
      continue;
    }
    const cssText = styleEl.textContent || '';
    if (
      /height\s*:\s*100vh\b/i.test(cssText) &&
      !/100(?:dvh|svh)/i.test(cssText) &&
      /overflow\s*:\s*hidden/i.test(cssText)
    ) {
      cssHas100vhClip = true;
      break;
    }
  }
  for (const el of elements) {
    if (isInsideAuditorHost(el)) {
      continue;
    }
    const inlineStyle = (el.getAttribute('style') || '').toLowerCase();
    const matchesInline =
      /\bheight\s*:\s*100vh\b/.test(inlineStyle) &&
      !/100(?:dvh|svh)/.test(inlineStyle) &&
      /\boverflow(?:-[xy])?\s*:\s*hidden/.test(inlineStyle);
    if (!matchesInline) {
      continue;
    }
    counter.value += 1;
    issues.push(
      createImplementationQualityIssue({
        id: `iq-v11-vh-${counter.value}`,
        ruleId: 'usability-100vh-mobile-clipping',
        wcagCriterion: '1.4.10 Refluxo',
        wcagLevel: 'AA',
        title: 'Container usa height: 100vh com overflow: hidden sem 100dvh/svh',
        description:
          'Em navegadores móveis, a barra de endereço/teclado reduz a viewport e corta botões inferiores.',
        recommendation: 'Use min-height: 100dvh (ou 100svh) e evite overflow: hidden fixo.',
        element: el,
        win,
      }),
    );
  }
  if (cssHas100vhClip && issues.every((i) => i.ruleId !== 'usability-100vh-mobile-clipping')) {
    const anchor = doc.body || doc.documentElement;
    if (anchor) {
      counter.value += 1;
      issues.push(
        createImplementationQualityIssue({
          id: `iq-v11-vh-css-${counter.value}`,
          ruleId: 'usability-100vh-mobile-clipping',
          wcagCriterion: '1.4.10 Refluxo',
          wcagLevel: 'AA',
          title: 'Folha <style> combina height: 100vh e overflow: hidden sem fallback 100dvh',
          description:
            'Regras CSS com 100vh e overflow: hidden costumam cortar conteúdo em celulares e telas baixas.',
          recommendation: 'Troque por min-height: 100dvh ou permita rolagem vertical.',
          element: anchor,
          win,
        }),
      );
    }
  }
}

function checkFileInputConstraints(
  win: Window,
  elements: Element[],
  counter: { value: number },
  issues: AuditIssue[],
): void {
  for (const el of elements) {
    if (isInsideAuditorHost(el) || el.tagName.toLowerCase() !== 'input') {
      continue;
    }
    if ((el.getAttribute('type') || '').toLowerCase() !== 'file') {
      continue;
    }
    const accept = (el.getAttribute('accept') || '').trim();
    const containerText =
      (el.closest('label, .field, .form-group, .br-upload, form > div') || el.parentElement)
        ?.textContent || '';
    if (accept || FILE_CONSTRAINT_HINT_RE.test(containerText)) {
      continue;
    }
    counter.value += 1;
    issues.push(
      createImplementationQualityIssue({
        id: `iq-v11-file-${counter.value}`,
        ruleId: 'usability-file-input-missing-constraints',
        wcagCriterion: '3.3.2 Rótulos ou Instruções',
        wcagLevel: 'A',
        title: 'Campo de upload sem atributo accept nem dica de formatos/tamanho',
        description:
          'Sem orientação prévia, usuários só descobrem restrições de tipo ou tamanho após erro no envio.',
        recommendation:
          'Adicione accept=".pdf,.png" e exiba texto de ajuda (ex.: "PDF ou PNG até 10 MB") via aria-describedby.',
        element: el,
        win,
      }),
    );
  }
}

function checkDevUrlLeakedInAssets(
  doc: Document,
  win: Window,
  counter: { value: number },
  issues: AuditIssue[],
): void {
  if (isLocalHostname(doc, win)) {
    return;
  }
  for (const el of Array.from(
    doc.querySelectorAll('img[src], iframe[src], form[action], script[src]'),
  )) {
    if (isInsideAuditorHost(el)) {
      continue;
    }
    const attr = el.tagName.toLowerCase() === 'form' ? 'action' : 'src';
    const val = (el.getAttribute(attr) || '').trim();
    if (!DEV_ASSET_URL_RE.test(val)) {
      continue;
    }
    counter.value += 1;
    issues.push(
      createImplementationQualityIssue({
        id: `iq-v11-devurl-${counter.value}`,
        ruleId: 'usability-dev-url-leaked-in-assets',
        wcagCriterion: '1.1.1 Conteúdo Não Textual',
        wcagLevel: 'A',
        severity: 'error',
        title: `Recurso <${el.tagName.toLowerCase()}> aponta para URL local de desenvolvimento`,
        description: `O atributo ${attr}="${val.slice(0, 80)}" referencia localhost/file:// ou caminho local inacessível aos usuários.`,
        recommendation: 'Substitua por caminho relativo ou URL de produção válida.',
        element: el,
        win,
      }),
    );
  }
}

function checkSpaNavBlocksNewTab(
  win: Window,
  elements: Element[],
  counter: { value: number },
  issues: AuditIssue[],
): void {
  for (const el of elements) {
    if (isInsideAuditorHost(el) || !isElementVisible(el, win)) {
      continue;
    }
    const tag = el.tagName.toLowerCase();
    if (tag === 'a' || tag === 'input' || tag === 'select' || tag === 'textarea') {
      continue;
    }
    const hasLinkRole = (el.getAttribute('role') || '').toLowerCase() === 'link';
    const hasNavDataAttr =
      el.hasAttribute('data-href') ||
      el.hasAttribute('data-url') ||
      el.hasAttribute('data-route') ||
      el.hasAttribute('data-navigate');
    if (!hasLinkRole && !hasNavDataAttr) {
      continue;
    }
    if (el.querySelector('a[href]')) {
      continue;
    }
    counter.value += 1;
    issues.push(
      createImplementationQualityIssue({
        id: `iq-v11-spanav-${counter.value}`,
        ruleId: 'usability-spa-nav-blocks-new-tab',
        wcagCriterion: '2.4.4 Finalidade do Link (Em Contexto)',
        wcagLevel: 'A',
        title: `Navegação simulada em <${tag}> impede Ctrl+Click e "Abrir em nova aba"`,
        description:
          'Itens com role="link" ou data-href/data-route sem <a href> nativo quebram atalhos de navegador e compartilhamento de URL.',
        recommendation: 'Substitua por <a href="/rota"> real (mantendo o roteamento client-side).',
        element: el,
        win,
      }),
    );
  }
}

/**
 * Executa as 9 novas regras DOM/CSS de usabilidade e erros reais de implementação da v11.0.
 */
export function analyzeV11ImplementationQualityRules(
  doc: Document,
  win: Window,
  auditableElements: Element[],
  sharedCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  checkPasteBlockedOnInput(win, auditableElements, sharedCounter, issues);
  checkBrokenStickyByOverflow(doc, win, auditableElements, sharedCounter, issues);
  checkCheckboxRadioLabelNotClickable(doc, win, auditableElements, sharedCounter, issues);
  checkDuplicateAccesskey(win, auditableElements, sharedCounter, issues);
  checkImageMissingDimensionsCls(win, auditableElements, sharedCounter, issues);
  check100vhMobileClipping(doc, win, auditableElements, sharedCounter, issues);
  checkFileInputConstraints(win, auditableElements, sharedCounter, issues);
  checkDevUrlLeakedInAssets(doc, win, sharedCounter, issues);
  checkSpaNavBlocksNewTab(win, auditableElements, sharedCounter, issues);
  return issues;
}
