import { findKnownSecretMatch, redactSensitiveSnippet } from '../utils/secret-masking';
import { lintV12SecuritySourceRules } from './source-security-v12-linter';

export interface SourceLintEmitFn {
  (
    offset: number,
    ruleId: string,
    wcagCriterion: string,
    wcagLevel: 'A' | 'AA',
    category: 'keyboard' | 'screen-reader' | 'usability' | 'security',
    severity: 'error' | 'warning',
    title: string,
    recommendation: string,
    snippetRaw: string,
  ): void;
}

/**
 * Executa as 7 verificações estáticas de segurança e 4 de usabilidade (v11.0)
 * em arquivos JSX/TSX/Vue/Svelte/HTML/JS/TS/CSS.
 */
export function lintSecurityAndV11SourceRules(
  sourceCode: string,
  filePath: string,
  pushIssue: SourceLintEmitFn,
): void {
  const lowerPath = filePath.toLowerCase();

  if (lowerPath.endsWith('.css')) {
    for (const match of sourceCode.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const selector = (match[1] || '').trim();
      const body = match[2] || '';
      if (
        selector.includes(':hover') &&
        !/:focus\b|:focus-within\b|:focus-visible\b/i.test(selector) &&
        /\b(?:display\s*:\s*(?!none)|visibility\s*:\s*visible|opacity\s*:\s*1)/i.test(body)
      ) {
        pushIssue(
          match.index ?? 0,
          'src-hover-only-css',
          '2.1.1 Teclado',
          'A',
          'usability',
          'warning',
          `Regra CSS :hover revela conteúdo sem equivalente em :focus/:focus-within (${selector.slice(0, 60)})`,
          'Adicione :focus-within ou :focus junto ao seletor :hover.',
          match[0],
        );
      }
      if (/\buser-select\s*:\s*none\b/i.test(body)) {
        pushIssue(
          match.index ?? 0,
          'src-user-select-none',
          '2.1.1 Teclado',
          'A',
          'usability',
          'warning',
          'CSS bloqueia seleção de texto (user-select: none)',
          'Evite user-select: none em blocos de texto informativo.',
          match[0],
        );
      }
    }
    return;
  }

  for (const styleMatch of sourceCode.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) {
    const body = styleMatch[1] || '';
    const baseOffset = (styleMatch.index ?? 0) + styleMatch[0].indexOf(body);
    for (const ruleMatch of body.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const selector = (ruleMatch[1] || '').trim();
      const ruleBody = ruleMatch[2] || '';
      const absOffset = baseOffset + (ruleMatch.index ?? 0);
      if (
        selector.includes(':hover') &&
        !/:focus\b|:focus-within\b|:focus-visible\b/i.test(selector) &&
        /\b(?:display\s*:\s*(?!none)|visibility\s*:\s*visible|opacity\s*:\s*1)/i.test(ruleBody)
      ) {
        pushIssue(
          absOffset,
          'src-hover-only-css',
          '2.1.1 Teclado',
          'A',
          'usability',
          'warning',
          `Regra CSS :hover revela conteúdo sem :focus/:focus-within`,
          'Inclua :focus-within ou :focus no seletor.',
          ruleMatch[0],
        );
      }
      if (/\buser-select\s*:\s*none\b/i.test(ruleBody)) {
        pushIssue(
          absOffset,
          'src-user-select-none',
          '2.1.1 Teclado',
          'A',
          'usability',
          'warning',
          'CSS bloqueia seleção de texto (user-select: none)',
          'Remova user-select: none de textos informativos.',
          ruleMatch[0],
        );
      }
    }
  }

  for (const match of sourceCode.matchAll(
    /\b(?:dangerouslySetInnerHTML|v-html|\{@html\b|\.innerHTML\s*=|document\.write\s*\()/g,
  )) {
    const start = match.index ?? 0;
    const windowSlice = sourceCode.slice(start, start + 140);
    if (/DOMPurify|sanitize/i.test(windowSlice)) {
      continue;
    }
    pushIssue(
      start,
      'src-dangerous-html-injection',
      '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
      'AA',
      'security',
      'error',
      `Inserção direta de HTML detectada (${match[0].trim()}) sem sanitização visível`,
      'Sanitize com DOMPurify ou prefira renderização segura via textContent/JSX.',
      windowSlice,
    );
  }

  for (const match of sourceCode.matchAll(
    /\b(?:eval\s*\(|new\s+Function\s*\(|set(?:Timeout|Interval)\s*\(\s*['"`])/g,
  )) {
    const start = match.index ?? 0;
    pushIssue(
      start,
      'src-eval-or-dynamic-code',
      '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
      'AA',
      'security',
      'error',
      `Execução dinâmica de código detectada (${match[0].trim()})`,
      'Evite eval/new Function/timers com string; use funções tipadas e JSON.parse.',
      sourceCode.slice(start, start + 100),
    );
  }

  for (const match of sourceCode.matchAll(/\.postMessage\s*\([^)]*,\s*['"]\*['"]\s*\)/g)) {
    const start = match.index ?? 0;
    pushIssue(
      start,
      'src-postmessage-wildcard-origin',
      '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
      'AA',
      'security',
      'warning',
      'Chamada postMessage usa targetOrigin wildcard ("*")',
      'Informe explicitamente a origem confiável esperada (ex.: "https://portal.gov.br").',
      match[0],
    );
  }

  const secretHit = findKnownSecretMatch(sourceCode);
  if (secretHit) {
    const offset = Math.max(0, sourceCode.indexOf(secretHit));
    pushIssue(
      offset,
      'src-hardcoded-secret-or-token',
      '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
      'AA',
      'security',
      'error',
      'Possível segredo, chave de API ou JWT hardcoded no código-fonte',
      'Remova o segredo do repositório, mova para variáveis de ambiente seguras e rotacione a credencial.',
      redactSensitiveSnippet(
        sourceCode.slice(Math.max(0, offset - 20), offset + secretHit.length + 20),
      ),
    );
  }

  for (const match of sourceCode.matchAll(
    /<iframe\b((?:[^>"']|"[^"]*"|'[^']*'|\{[^}]*\})*)\/?>/gi,
  )) {
    const attrs = match[1] || '';
    const srcMatch = attrs.match(/\bsrc\s*=\s*(?:"(https?:\/\/[^"]+)"|'(https?:\/\/[^']+)')/i);
    if (!srcMatch) {
      continue;
    }
    const sandboxMatch = attrs.match(/\bsandbox\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    const tokens = new Set(
      (sandboxMatch?.[1] ?? sandboxMatch?.[2] ?? '').toLowerCase().split(/\s+/),
    );
    if (!sandboxMatch || (tokens.has('allow-scripts') && tokens.has('allow-same-origin'))) {
      pushIssue(
        match.index ?? 0,
        'src-iframe-unsafe-sandbox',
        '4.1.2 Nome, Função, Valor',
        'A',
        'security',
        'warning',
        !sandboxMatch
          ? 'Iframe externo sem atributo sandbox no código-fonte'
          : 'Iframe externo combina allow-scripts e allow-same-origin',
        'Adicione sandbox restritivo sem combinar allow-scripts com allow-same-origin.',
        match[0],
      );
    }
  }

  for (const match of sourceCode.matchAll(/<script\b((?:[^>"']|"[^"]*"|'[^']*'|\{[^}]*\})*)>/gi)) {
    const attrs = match[1] || '';
    if (
      /\bsrc\s*=\s*(?:"https?:\/\/|'https?:\/\/)/i.test(attrs) &&
      !/\bintegrity\s*=/i.test(attrs)
    ) {
      pushIssue(
        match.index ?? 0,
        'src-third-party-script-no-sri',
        '4.1.2 Nome, Função, Valor',
        'A',
        'security',
        'warning',
        'Script externo sem atributo integrity (SRI) no código-fonte',
        'Adicione integrity="sha384-..." e crossorigin="anonymous".',
        match[0],
      );
    }
  }

  for (const match of sourceCode.matchAll(
    /<form\b((?:[^>"']|"[^"]*"|'[^']*'|\{[^}]*\})*)>([\s\S]*?)<\/form>/gi,
  )) {
    const attrs = match[1] || '';
    const body = match[2] || '';
    if (
      /<input\b[^>]*\btype\s*=\s*["']password["']/i.test(body) &&
      !/\bmethod\s*=\s*(?:"post"|'post')/i.test(attrs)
    ) {
      pushIssue(
        match.index ?? 0,
        'src-password-get-form',
        '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
        'AA',
        'security',
        'error',
        'Formulário com campo de senha sem method="post" no código-fonte',
        'Adicione method="post" para evitar exposição da senha na URL.',
        match[0].slice(0, 120),
      );
    }
  }

  for (const match of sourceCode.matchAll(
    /\b(?:onPaste|onpaste)\s*=\s*(?:\{[^}]*preventDefault[^}]*\}|"[^"]*(?:return\s+false|preventDefault)[^"]*"|'[^']*(?:return\s+false|preventDefault)[^']*')/g,
  )) {
    pushIssue(
      match.index ?? 0,
      'src-paste-blocked',
      '3.3.8 Autenticação Acessível (Mínimo)',
      'AA',
      'usability',
      'warning',
      'Bloqueio de colagem (onPaste/onpaste) detectado no código-fonte',
      'Permita colar valores em formulários para compatibilidade com gerenciadores de senha.',
      match[0],
    );
  }

  const seenAccesskeys = new Map<string, number>();
  for (const match of sourceCode.matchAll(/\baccess[Kk]ey\s*=\s*(?:"([^"]+)"|'([^']+)')/g)) {
    const key = (match[1] ?? match[2] ?? '').trim().toLowerCase();
    if (!key) {
      continue;
    }
    const count = (seenAccesskeys.get(key) ?? 0) + 1;
    seenAccesskeys.set(key, count);
    if (count === 2) {
      pushIssue(
        match.index ?? 0,
        'src-duplicate-accesskey',
        '2.4.1 Ignorar Blocos',
        'A',
        'usability',
        'warning',
        `Atalho accesskey="${key}" duplicado no mesmo arquivo`,
        'Use valores únicos para cada accesskey no documento.',
        match[0],
      );
    }
  }

  lintV12SecuritySourceRules(sourceCode, filePath, pushIssue);
}
