import { computeAccessibleName } from '../dom/accessible-name';
import { getCachedComputedStyle } from '../dom/layout-snapshot-cache';
import { isElementVisible, isInsideAuditorHost } from '../dom/element-inspector';
import { AuditCategory, AuditIssue } from '../types/audit';
import { createImplementationQualityIssue } from './implementation-quality-shared';

const NON_INTERACTIVE_TABINDEX_TAGS = new Set([
  'div',
  'span',
  'p',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'section',
  'article',
  'li',
]);
const INTERACTIVE_ROLES = new Set([
  'button',
  'link',
  'checkbox',
  'radio',
  'switch',
  'tab',
  'menuitem',
  'menuitemcheckbox',
  'menuitemradio',
  'option',
  'slider',
  'spinbutton',
  'textbox',
  'combobox',
  'searchbox',
  'treeitem',
  'gridcell',
  'listbox',
]);
const MOBILE_NO_CAP_HINT_RE =
  /\b(email|e-mail|url|site|website|codigo|código|protocolo|matricula|matrícula)\b/i;
const MOBILE_NUMERIC_HINT_RE = /\b(telefone|celular|whatsapp|cep|cpf|cnpj|otp|token)\b/i;
const TRANSACTIONAL_SUBMIT_RE =
  /\b(pagar|confirmar|protocolar|finalizar|emitir|transferir|enviar\s+pedido|concluir)\b/i;

function makeV14Issue(
  id: string,
  ruleId: string,
  wcagCriterion: string,
  wcagLevel: 'A' | 'AA',
  category: AuditCategory,
  severity: 'error' | 'warning',
  title: string,
  description: string,
  recommendation: string,
  element: Element,
  win: Window,
  snippetOverride?: string,
): AuditIssue {
  const base = createImplementationQualityIssue({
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
  return {
    ...base,
    category,
    severity,
    ...(snippetOverride ? { snippet: snippetOverride.slice(0, 180) } : {}),
  };
}

/**
 * Executa as 8 novas regras DOM/CSS de usabilidade, acabamento e ARIA (v14.0).
 */
export function analyzeV14ImplementationQualityRules(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const pageUrl = win.location?.href || doc.location?.href || doc.URL || '';
  const isHttps = /^https:\/\//i.test(pageUrl);

  // 1. tabindex="0" em elemento não interativo
  for (const el of elements) {
    if (isInsideAuditorHost(el) || !isElementVisible(el, win)) {
      continue;
    }
    const tag = el.tagName.toLowerCase();
    if (!NON_INTERACTIVE_TABINDEX_TAGS.has(tag)) {
      continue;
    }
    if ((el.getAttribute('tabindex') || '').trim() !== '0') {
      continue;
    }
    const role = (el.getAttribute('role') || '').trim().toLowerCase();
    if (role && INTERACTIVE_ROLES.has(role)) {
      continue;
    }
    if (
      el.hasAttribute('contenteditable') ||
      el.hasAttribute('onclick') ||
      el.hasAttribute('onkeydown') ||
      el.hasAttribute('onkeyup')
    ) {
      continue;
    }
    const htmlEl = el as HTMLElement;
    const isScrollable =
      htmlEl.scrollHeight > htmlEl.clientHeight + 8 || htmlEl.scrollWidth > htmlEl.clientWidth + 8;
    if (isScrollable) {
      continue;
    }
    issueCounter.value += 1;
    issues.push(
      makeV14Issue(
        `iq14-tab0-${issueCounter.value}`,
        'usability-tabindex-zero-on-non-interactive',
        '2.4.3 Ordem do Foco',
        'A',
        'usability',
        'warning',
        `Elemento não interativo <${tag}> possui tabindex="0"`,
        'Paradas de Tab em elementos que não executam ação confundem usuários de teclado e leitores de tela.',
        'Remova tabindex="0" ou substitua por <button>/<a href> se o elemento for clicável.',
        el,
        win,
      ),
    );
  }

  // 2. <textarea> com resize: none em campo pequeno
  for (const ta of Array.from(doc.querySelectorAll('textarea'))) {
    if (isInsideAuditorHost(ta) || !isElementVisible(ta, win)) {
      continue;
    }
    const st = getCachedComputedStyle(ta, win);
    const inline = (ta.getAttribute('style') || '').toLowerCase();
    const blocksResize = st.resize === 'none' || /\bresize\s*:\s*none\b/.test(inline);
    if (!blocksResize) {
      continue;
    }
    const rowsAttr = ta.getAttribute('rows');
    const rows = rowsAttr ? Number(rowsAttr) : 0;
    const rect = ta.getBoundingClientRect();
    if (rows <= 4 || (rect.height > 0 && rect.height < 120)) {
      issueCounter.value += 1;
      issues.push(
        makeV14Issue(
          `iq14-ta-resize-${issueCounter.value}`,
          'usability-textarea-resize-disabled',
          '1.4.4 Redimensionar Texto',
          'AA',
          'usability',
          'warning',
          'Campo <textarea> pequeno bloqueia redimensionamento (resize: none)',
          'Impedir redimensionamento dificulta a revisão de textos longos e prejudica usuários com zoom ou baixa visão.',
          'Use resize: vertical; (em vez de resize: none) para preservar o layout sem travar a altura.',
          ta,
          win,
        ),
      );
    }
  }

  // 3. Imagem Base64 gigante embutida (> 30 KB)
  for (const img of Array.from(doc.querySelectorAll('img[src^="data:image/"]'))) {
    if (isInsideAuditorHost(img)) {
      continue;
    }
    const srcLen = (img.getAttribute('src') || '').length;
    if (srcLen > 30000) {
      issueCounter.value += 1;
      issues.push(
        makeV14Issue(
          `iq14-b64-${issueCounter.value}`,
          'usability-bloated-base64-inline-image',
          '1.1.1 Conteúdo Não Textual',
          'A',
          'usability',
          'warning',
          `Imagem embutida em Base64 excessiva (~${Math.round(srcLen / 1024)} KB)`,
          'Imagens grandes em data URI inflam o HTML, impedem cache individual e atrasam o carregamento em redes móveis.',
          'Hospede a imagem como arquivo externo otimizado (WebP/AVIF/PNG) com URL normal e dimensões width/height.',
          img,
          win,
          `<img src="data:image/... (${srcLen} chars)">`,
        ),
      );
    }
  }

  // 4. Link http:// em página https://
  if (isHttps) {
    for (const link of Array.from(doc.querySelectorAll('a[href]'))) {
      if (isInsideAuditorHost(link)) {
        continue;
      }
      const href = (link.getAttribute('href') || '').trim();
      if (/^http:\/\/(?!localhost(?::|\/|$)|127\.0\.0\.1(?::|\/|$))/i.test(href)) {
        issueCounter.value += 1;
        issues.push(
          makeV14Issue(
            `iq14-http-link-${issueCounter.value}`,
            'usability-insecure-http-link-on-https-page',
            '2.4.4 Finalidade do Link (Em Contexto)',
            'A',
            'usability',
            'warning',
            'Link HTTP inseguro em página HTTPS',
            'Navegar de um site HTTPS para um link HTTP expõe o usuário a interceptação e pode falhar em navegadores com modo HTTPS-Only.',
            'Atualize o link para https:// ou confirme que o destino possui TLS válido.',
            link,
            win,
          ),
        );
      }
    }
  }

  // 5. Referência <svg><use href="#id"> quebrada
  for (const useEl of Array.from(doc.querySelectorAll('svg use'))) {
    if (isInsideAuditorHost(useEl)) {
      continue;
    }
    const rawRef = (useEl.getAttribute('href') || useEl.getAttribute('xlink:href') || '').trim();
    if (!rawRef.startsWith('#') || rawRef.length <= 1) {
      continue;
    }
    const targetId = rawRef.slice(1);
    if (!doc.getElementById(targetId)) {
      issueCounter.value += 1;
      issues.push(
        makeV14Issue(
          `iq14-svg-use-${issueCounter.value}`,
          'usability-broken-svg-use-reference',
          '1.1.1 Conteúdo Não Textual',
          'A',
          'usability',
          'warning',
          `Ícone SVG <use href="${rawRef}"> aponta para símbolo inexistente`,
          'A referência quebrada deixa o ícone completamente em branco na interface, prejudicando ações e botões.',
          `Inclua <symbol id="${targetId}"> no sprite SVG da página ou corrija o atributo href.`,
          useEl.closest('svg') || useEl,
          win,
          `<use href="${rawRef}">`,
        ),
      );
    }
  }

  // 6. Higiene de teclado mobile (inputmode / autocapitalize / spellcheck)
  for (const inp of Array.from(doc.querySelectorAll('input'))) {
    if (isInsideAuditorHost(inp) || !isElementVisible(inp, win)) {
      continue;
    }
    const type = (inp.getAttribute('type') || 'text').toLowerCase();
    if (
      type === 'hidden' ||
      type === 'submit' ||
      type === 'button' ||
      type === 'checkbox' ||
      type === 'radio' ||
      type === 'password'
    ) {
      continue;
    }
    const sig = `${inp.getAttribute('name') || ''} ${inp.getAttribute('id') || ''} ${inp.getAttribute('placeholder') || ''}`;
    const autocap = (inp.getAttribute('autocapitalize') || '').toLowerCase();
    const spell = (inp.getAttribute('spellcheck') || '').toLowerCase();
    const inputmode = (inp.getAttribute('inputmode') || '').toLowerCase();

    const needsNoCap =
      (type === 'email' || type === 'url' || MOBILE_NO_CAP_HINT_RE.test(sig)) &&
      autocap !== 'none' &&
      autocap !== 'off' &&
      spell !== 'false';
    const needsNumericMode = type === 'text' && MOBILE_NUMERIC_HINT_RE.test(sig) && !inputmode;

    if (needsNoCap || needsNumericMode) {
      issueCounter.value += 1;
      issues.push(
        makeV14Issue(
          `iq14-mobile-kbd-${issueCounter.value}`,
          'usability-missing-mobile-inputmode-or-autocapitalize',
          '1.3.5 Identificar Propósito da Entrada',
          'AA',
          'usability',
          'warning',
          needsNumericMode
            ? 'Campo numérico em celular sem inputmode="numeric"/"tel"'
            : 'Campo de e-mail/URL/código sem autocapitalize="none" nem spellcheck="false"',
          'Sem essas dicas de teclado móvel, celulares aplicam maiúscula inicial ou autocorreção indesejada, aumentando erros de digitação.',
          needsNumericMode
            ? 'Adicione inputmode="numeric" (ou "tel" para telefone) no campo.'
            : 'Adicione autocapitalize="none" spellcheck="false" no campo.',
          inp,
          win,
        ),
      );
    }
  }

  // 7. Risco de duplo envio (Double Submit) em formulários POST transacionais
  for (const form of Array.from(doc.querySelectorAll('form'))) {
    if (isInsideAuditorHost(form) || !isElementVisible(form, win)) {
      continue;
    }
    const method = (form.getAttribute('method') || 'get').toLowerCase();
    if (method !== 'post') {
      continue;
    }
    const hasGuard =
      form.hasAttribute('data-submit-lock') ||
      form.hasAttribute('data-prevent-double-submit') ||
      form.hasAttribute('onsubmit') ||
      form.getAttribute('aria-busy') !== null;
    if (hasGuard) {
      continue;
    }
    const submitBtn = form.querySelector('button[type="submit"], input[type="submit"]');
    if (!submitBtn) {
      continue;
    }
    const label =
      submitBtn.tagName.toLowerCase() === 'input'
        ? (submitBtn.getAttribute('value') || '').trim()
        : (submitBtn.textContent || '').trim();
    if (TRANSACTIONAL_SUBMIT_RE.test(label)) {
      issueCounter.value += 1;
      issues.push(
        makeV14Issue(
          `iq14-double-submit-${issueCounter.value}`,
          'usability-form-double-submit-risk',
          '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
          'AA',
          'usability',
          'warning',
          `Formulário transacional "${label}" sem proteção aparente contra duplo envio`,
          'Cliques duplos acidentais em ações de confirmação/pagamento podem gerar protocolos ou cobranças duplicadas.',
          'Marque o botão com estado ocupado (aria-busy="true" / desabilitação controlada) durante o envio e documente via data-submit-lock.',
          form,
          win,
        ),
      );
    }
  }

  // 8. <progress> ou <meter> sem nome acessível
  for (const el of Array.from(doc.querySelectorAll('progress, meter'))) {
    if (isInsideAuditorHost(el) || !isElementVisible(el, win)) {
      continue;
    }
    const name = computeAccessibleName(el, doc).trim();
    if (!name) {
      issueCounter.value += 1;
      issues.push(
        makeV14Issue(
          `iq14-progress-${issueCounter.value}`,
          'a11y-progress-or-meter-missing-label',
          '4.1.2 Nome, Função, Valor',
          'A',
          'screen-reader',
          'error',
          `Elemento <${el.tagName.toLowerCase()}> sem nome acessível`,
          'Sem rótulo associado, leitores de tela anunciam apenas o percentual numérico sem explicar o que está sendo medido.',
          'Associe um <label for="..."> ou defina aria-label descritivo no elemento.',
          el,
          win,
        ),
      );
    }
  }

  return issues;
}
