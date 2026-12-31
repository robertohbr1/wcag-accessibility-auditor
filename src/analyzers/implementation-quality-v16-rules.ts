import { getCachedComputedStyle } from '../dom/layout-snapshot-cache';
import { isElementVisible, isInsideAuditorHost } from '../dom/element-inspector';
import { AuditCategory, AuditIssue } from '../types/audit';
import { createImplementationQualityIssue } from './implementation-quality-shared';

const CAPTCHA_ALT_HINT_RE = /\b(áudio|audio|alternativa|atendimento|suporte|acess[ií]vel)\b/i;
const LIVE_CONTAINER_TAGS = new Set(['main', 'body', 'section', 'article', 'table', 'ul', 'ol']);
const LIVE_NOISY_HINT_RE =
  /\b(carousel|carrossel|slider|clock|relogio|relógio|timer|ticker|marquee)\b/i;
const SKELETON_HINT_RE = /\b(skeleton|shimmer|spinner|loader|loading-indicator)\b/i;
const DEBUG_LOG_SENSITIVE_RE =
  /\bconsole\.log\s*\([^)]*\b(?:token|password|senha|secret|user|cpf)\b/i;
const HTML_TODO_COMMENT_RE = /\b(TODO|FIXME|HACK|XXX|BUG)\b/;
const FOCUSABLE_CLIP_SELECTOR = 'button, a[href], input, select, textarea';

function makeV16Issue(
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
 * Executa as 8 novas regras DOM/CSS de acessibilidade, usabilidade e implementação (v16.0).
 */
export function analyzeV16ImplementationQualityRules(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const rootEl = doc.body || doc.documentElement;

  // 1. CAPTCHA sem alternativa acessível (áudio / cognitiva / atendimento)
  const captchaCandidates = Array.from(
    doc.querySelectorAll(
      'input[name*="captcha" i], img[alt*="captcha" i], iframe[src*="recaptcha" i], iframe[src*="hcaptcha" i], .g-recaptcha, .h-captcha',
    ),
  );
  const reportedCaptchaForms = new Set<Element>();
  for (const el of captchaCandidates) {
    if (isInsideAuditorHost(el) || !isElementVisible(el, win)) {
      continue;
    }
    const scope = el.closest('form, section, main') || el.parentElement || doc.body;
    if (!scope || reportedCaptchaForms.has(scope)) {
      continue;
    }
    const hasAlt =
      scope.hasAttribute('data-captcha-alternative') ||
      Boolean(
        scope.querySelector(
          '[data-captcha-alternative], audio, [aria-label*="áudio" i], [aria-label*="audio" i]',
        ),
      ) ||
      CAPTCHA_ALT_HINT_RE.test(scope.textContent || '');
    if (!hasAlt) {
      reportedCaptchaForms.add(scope);
      issueCounter.value += 1;
      issues.push(
        makeV16Issue(
          `iq16-captcha-${issueCounter.value}`,
          'a11y-captcha-missing-accessible-alternative',
          '3.3.8 Autenticação Acessível (Mínimo)',
          'AA',
          'screen-reader',
          'error',
          'CAPTCHA detectado sem alternativa acessível (áudio ou canal alternativo)',
          'Desafios exclusivamente visuais ou cognitivos bloqueiam pessoas cegas, com baixa visão ou dificuldades cognitivas.',
          'Ofereça alternativa em áudio, verificação sem desafio (ex.: Turnstile/passkey) ou canal de atendimento humano.',
          el,
          win,
        ),
      );
    }
  }

  // 2. Abuso de aria-live="assertive" / role="alert" em containers grandes ou ruidosos
  for (const el of Array.from(doc.querySelectorAll('[aria-live="assertive"], [role="alert"]'))) {
    if (isInsideAuditorHost(el) || !isElementVisible(el, win)) {
      continue;
    }
    const tag = el.tagName.toLowerCase();
    const idCls = `${el.getAttribute('id') || ''} ${el.getAttribute('class') || ''}`;
    const isLargeContainer =
      LIVE_CONTAINER_TAGS.has(tag) ||
      el.querySelectorAll('*').length >= 25 ||
      (el.textContent || '').trim().length >= 400;
    const isNoisy = LIVE_NOISY_HINT_RE.test(idCls);
    if (isLargeContainer || isNoisy) {
      issueCounter.value += 1;
      issues.push(
        makeV16Issue(
          `iq16-live-assertive-${issueCounter.value}`,
          'a11y-aria-live-assertive-abuse',
          '4.1.3 Mensagens de Status',
          'AA',
          'screen-reader',
          'warning',
          'Uso agressivo de aria-live="assertive" ou role="alert" em bloco extenso/dinâmico',
          'Regiões assertivas interrompem continuamente a leitura do usuário de leitor de tela a cada atualização.',
          'Restrinja assertive/alert a erros críticos curtos; use aria-live="polite" ou role="status" para atualizações comuns.',
          el,
          win,
        ),
      );
    }
  }

  // 3. Nome acessível poluído por badges/contadores numéricos colados ao texto
  for (const ctrl of Array.from(doc.querySelectorAll('button, a[href]'))) {
    if (isInsideAuditorHost(ctrl) || !isElementVisible(ctrl, win)) {
      continue;
    }
    if (ctrl.hasAttribute('aria-label') || ctrl.hasAttribute('aria-labelledby')) {
      continue;
    }
    const badge = ctrl.querySelector('.badge, .counter, .pill, [data-count], sup, span');
    if (!badge || badge.getAttribute('aria-hidden') === 'true') {
      continue;
    }
    const badgeText = (badge.textContent || '').trim();
    if (!/^\d+\+?$/.test(badgeText)) {
      continue;
    }
    const fullRaw = (ctrl.textContent || '').replace(/\s+/g, ' ').trim();
    if (
      fullRaw !== badgeText &&
      new RegExp(`[A-Za-zÀ-ÿ]${badgeText.replace('+', '\\+')}$`).test(fullRaw)
    ) {
      issueCounter.value += 1;
      issues.push(
        makeV16Issue(
          `iq16-badge-name-${issueCounter.value}`,
          'a11y-accessible-name-polluted-by-badge',
          '4.1.2 Nome, Função, Valor',
          'A',
          'screen-reader',
          'warning',
          `Controle "${fullRaw}" mistura rótulo com contador sem separação acessível`,
          'Leitores de tela podem pronunciar o nome e o número colados sem explicar o significado do badge.',
          'Defina aria-label descritivo (ex.: "Notificações, 99 não lidas") ou adicione contexto via texto sr-only.',
          ctrl,
          win,
        ),
      );
    }
  }

  // 4. <math> sem alttext/aria-label e <abbr> sem title (1ª ocorrência por sigla)
  for (const mathEl of Array.from(doc.querySelectorAll('math'))) {
    if (isInsideAuditorHost(mathEl) || !isElementVisible(mathEl, win)) {
      continue;
    }
    if (
      !mathEl.getAttribute('alttext')?.trim() &&
      !mathEl.getAttribute('aria-label')?.trim() &&
      !mathEl.getAttribute('aria-labelledby')?.trim()
    ) {
      issueCounter.value += 1;
      issues.push(
        makeV16Issue(
          `iq16-math-${issueCounter.value}`,
          'a11y-math-or-abbr-missing-description',
          '3.1.4 Abreviações',
          'AA',
          'screen-reader',
          'warning',
          'Fórmula MathML (<math>) sem descrição textual alternativa',
          'Sem alttext ou aria-label, tecnologias assistivas podem ler expressões matemáticas de forma incompleta.',
          'Adicione alttext ou aria-label descrevendo a fórmula em linguagem natural.',
          mathEl,
          win,
        ),
      );
    }
  }
  const seenAbbr = new Set<string>();
  for (const abbrEl of Array.from(doc.querySelectorAll('abbr'))) {
    if (isInsideAuditorHost(abbrEl) || !isElementVisible(abbrEl, win)) {
      continue;
    }
    const textKey = (abbrEl.textContent || '').trim().toUpperCase();
    if (!textKey || seenAbbr.has(textKey)) {
      continue;
    }
    seenAbbr.add(textKey);
    if (!abbrEl.getAttribute('title')?.trim()) {
      issueCounter.value += 1;
      issues.push(
        makeV16Issue(
          `iq16-abbr-${issueCounter.value}`,
          'a11y-math-or-abbr-missing-description',
          '3.1.4 Abreviações',
          'AA',
          'screen-reader',
          'warning',
          `Sigla <abbr>${textKey}</abbr> sem atributo title explicando o significado`,
          'Expandir siglas na primeira ocorrência ajuda pessoas com deficiência cognitiva e leitores de tela.',
          `Defina title="Significado completo de ${textKey}" na primeira ocorrência da sigla.`,
          abbrEl,
          win,
        ),
      );
    }
  }

  // 5. Anel de foco cortado por ancestral imediato com overflow: hidden/clip sem padding
  for (const el of elements) {
    if (
      isInsideAuditorHost(el) ||
      !el.matches(FOCUSABLE_CLIP_SELECTOR) ||
      !isElementVisible(el, win)
    ) {
      continue;
    }
    const parent = el.parentElement;
    if (!parent || isInsideAuditorHost(parent)) {
      continue;
    }
    const pStyle = getCachedComputedStyle(parent, win);
    const pInline = (parent.getAttribute('style') || '').toLowerCase();
    const clipsOverflow =
      pStyle.overflow === 'hidden' ||
      pStyle.overflow === 'clip' ||
      pStyle.overflowX === 'hidden' ||
      pStyle.overflowY === 'hidden' ||
      /\boverflow(?:-[xy])?\s*:\s*(?:hidden|clip)\b/.test(pInline);
    if (!clipsOverflow) {
      continue;
    }
    const padValues = [
      parseFloat(pStyle.paddingTop || '0') || 0,
      parseFloat(pStyle.paddingRight || '0') || 0,
      parseFloat(pStyle.paddingBottom || '0') || 0,
      parseFloat(pStyle.paddingLeft || '0') || 0,
    ];
    const hasTightPad = padValues.some((p) => p < 2);
    const inlinePadZero = /\bpadding\s*:\s*0(?:px)?\b/.test(pInline);
    if (hasTightPad || inlinePadZero) {
      issueCounter.value += 1;
      issues.push(
        makeV16Issue(
          `iq16-focus-clip-${issueCounter.value}`,
          'usability-focus-ring-clipped-by-overflow',
          '2.4.7 Foco Visível',
          'AA',
          'usability',
          'warning',
          'Indicador de foco pode ser cortado por ancestral com overflow: hidden/clip',
          'Quando o pai recorta overflow sem padding mínimo, o outline/box-shadow de foco fica invisível nas bordas.',
          'Adicione padding >= 4px no container pai ou aplique outline-offset negativo no elemento focado.',
          el,
          win,
        ),
      );
    }
  }

  // 6. Skeleton ou spinner visível sem anúncio acessível (aria-busy/role="status")
  for (const el of elements) {
    if (isInsideAuditorHost(el) || !isElementVisible(el, win)) {
      continue;
    }
    const idCls = `${el.getAttribute('id') || ''} ${el.getAttribute('class') || ''}`;
    if (!SKELETON_HINT_RE.test(idCls)) {
      continue;
    }
    if (el.getAttribute('aria-hidden') === 'true') {
      continue;
    }
    const hasStatus = Boolean(
      el.closest('[role="status"], [role="progressbar"], [aria-busy="true"], [aria-live]'),
    );
    if (!hasStatus) {
      issueCounter.value += 1;
      issues.push(
        makeV16Issue(
          `iq16-skeleton-${issueCounter.value}`,
          'usability-skeleton-or-spinner-not-announced',
          '4.1.3 Mensagens de Status',
          'AA',
          'usability',
          'warning',
          'Indicador de carregamento (skeleton/spinner) sem anúncio acessível',
          'Usuários de leitores de tela não recebem aviso de que o conteúdo ainda está carregando.',
          'Use role="status" / aria-busy="true" com texto "Carregando..." em sr-only.',
          el,
          win,
        ),
      );
    }
  }

  // 7. <datalist> quebrado/vazio ou <select> com opções duplicadas
  for (const inp of Array.from(doc.querySelectorAll('input[list]'))) {
    if (isInsideAuditorHost(inp) || !isElementVisible(inp, win)) {
      continue;
    }
    const listId = (inp.getAttribute('list') || '').trim();
    const datalist = listId ? doc.getElementById(listId) : null;
    if (
      !datalist ||
      datalist.tagName.toLowerCase() !== 'datalist' ||
      datalist.querySelectorAll('option').length === 0
    ) {
      issueCounter.value += 1;
      issues.push(
        makeV16Issue(
          `iq16-datalist-${issueCounter.value}`,
          'usability-duplicate-select-options-or-broken-datalist',
          '4.1.2 Nome, Função, Valor',
          'A',
          'usability',
          'warning',
          `Campo com list="${listId}" aponta para <datalist> inexistente ou vazio`,
          'As sugestões de preenchimento não funcionam quando o datalist está ausente ou sem opções.',
          `Crie <datalist id="${listId}"> com elementos <option> válidos.`,
          inp,
          win,
        ),
      );
    }
  }
  for (const sel of Array.from(doc.querySelectorAll('select'))) {
    if (isInsideAuditorHost(sel) || !isElementVisible(sel, win)) {
      continue;
    }
    const seenLabels = new Set<string>();
    const seenValues = new Set<string>();
    let hasDup = false;
    for (const opt of Array.from(sel.querySelectorAll('option'))) {
      const label = (opt.textContent || '').trim().toLowerCase();
      const val = (opt.getAttribute('value') || '').trim();
      if ((label && seenLabels.has(label)) || (val && seenValues.has(val))) {
        hasDup = true;
        break;
      }
      if (label) seenLabels.add(label);
      if (val) seenValues.add(val);
    }
    if (hasDup) {
      issueCounter.value += 1;
      issues.push(
        makeV16Issue(
          `iq16-dup-opt-${issueCounter.value}`,
          'usability-duplicate-select-options-or-broken-datalist',
          '4.1.2 Nome, Função, Valor',
          'A',
          'usability',
          'warning',
          'Lista suspensa (<select>) contém opções ou valores duplicados',
          'Opções repetidas dificultam a escolha correta e podem enviar valores ambíguos no formulário.',
          'Remova duplicatas e garanta rótulos e valores únicos em cada <option>.',
          sel,
          win,
        ),
      );
    }
  }

  // 8. Artefatos de debug em produção (debugger;, console.log sensível, comentários TODO/FIXME)
  for (const script of Array.from(doc.querySelectorAll('script:not([src])'))) {
    if (isInsideAuditorHost(script)) {
      continue;
    }
    const code = script.textContent || '';
    if (/\bdebugger\s*;/.test(code) || DEBUG_LOG_SENSITIVE_RE.test(code)) {
      issueCounter.value += 1;
      issues.push(
        makeV16Issue(
          `iq16-debug-js-${issueCounter.value}`,
          'usability-debug-artifacts-in-production',
          '4.1.2 Nome, Função, Valor',
          'A',
          'usability',
          'warning',
          'Artefato de depuração detectado em script inline (debugger; ou console.log sensível)',
          'Instruções debugger; travam quem abre DevTools e logs sensíveis podem expor dados no console.',
          'Remova instruções debugger; e console.log com dados pessoais ou tokens antes de publicar.',
          script,
          win,
          code.trim().slice(0, 120),
        ),
      );
      break;
    }
  }

  if (rootEl && typeof doc.createTreeWalker === 'function') {
    const walker = doc.createTreeWalker(rootEl, 128 /* NodeFilter.SHOW_COMMENT */);
    let node = walker.nextNode();
    while (node) {
      const parentEl = node.parentElement;
      if (parentEl && !isInsideAuditorHost(parentEl)) {
        const text = (node.nodeValue || '').trim();
        if (HTML_TODO_COMMENT_RE.test(text)) {
          issueCounter.value += 1;
          issues.push(
            makeV16Issue(
              `iq16-todo-comment-${issueCounter.value}`,
              'usability-debug-artifacts-in-production',
              '4.1.2 Nome, Função, Valor',
              'A',
              'usability',
              'warning',
              'Comentário de desenvolvimento (TODO/FIXME/HACK) exposto no HTML final',
              'Notas internas deixadas no HTML aumentam o tamanho do documento e podem revelar pendências técnicas.',
              'Configure o build/minificador para remover comentários HTML em produção.',
              parentEl,
              win,
              `<!-- ${text.slice(0, 100)} -->`,
            ),
          );
          break;
        }
      }
      node = walker.nextNode();
    }
  }

  return issues;
}
