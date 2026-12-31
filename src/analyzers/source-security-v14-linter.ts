import type { SourceLintEmitFn } from './source-security-and-v11-linter';
import { lintV15SecuritySourceRules } from './source-security-v15-linter';

/**
 * Executa as 4 novas verificações estáticas de segurança (v14.0) em código-fonte.
 */
export function lintV14SecuritySourceRules(
  sourceCode: string,
  filePath: string,
  pushIssue: SourceLintEmitFn,
): void {
  if (filePath.toLowerCase().endsWith('.css')) {
    return;
  }

  // 1. document.domain ou window.name em sink inseguro
  for (const match of sourceCode.matchAll(
    /\bdocument\.domain\s*=|(?:innerHTML|JSON\.parse|eval)\s*[=(][^;\n]*\bwindow\.name\b/g,
  )) {
    pushIssue(
      match.index ?? 0,
      'src-document-domain-or-window-name-sink',
      '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
      'AA',
      'security',
      'warning',
      'Uso inseguro/depreciado de document.domain ou window.name',
      'Substitua por postMessage com verificação explícita de event.origin.',
      match[0],
    );
  }

  // 2. fetch(urlDinamica, { credentials: 'include' })
  for (const match of sourceCode.matchAll(
    /\bfetch\s*\(\s*(?!['"`]\/)(?:`[^`]*\$\{|[a-zA-Z_$][\w$.]*|params\.|searchParams)/g,
  )) {
    const start = match.index ?? 0;
    const windowSlice = sourceCode.slice(start, start + 260);
    if (
      /credentials\s*:\s*['"]include['"]/.test(windowSlice) &&
      !/allowlist|allowedOrigins|same-origin/i.test(windowSlice)
    ) {
      pushIssue(
        start,
        'src-fetch-credentials-include-dynamic-url',
        '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
        'AA',
        'security',
        'error',
        'fetch() com URL dinâmica e credentials: "include" sem validação de origem',
        'Valide se a URL pertence à mesma origem ou a uma allowlist antes de enviar cookies de sessão.',
        windowSlice.slice(0, 120),
      );
    }
  }

  // 3. Template SQL ou XPath com interpolação dinâmica
  for (const match of sourceCode.matchAll(
    /`[^`]*\b(?:SELECT\s+.+\s+FROM|INSERT\s+INTO|DELETE\s+FROM|UPDATE\s+\w+\s+SET)\b[^`]*\$\{[^`]*`|document\.evaluate\s*\(\s*(?:`[^`]*\$\{|[^,)]*\+)/gi,
  )) {
    pushIssue(
      match.index ?? 0,
      'src-template-sql-or-xpath-injection',
      '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
      'AA',
      'security',
      'error',
      'Possível injeção SQL ou XPath via interpolação/concatenação direta',
      'Utilize queries parametrizadas (placeholders) ou escape estrito em expressões XPath.',
      match[0].slice(0, 120),
    );
  }

  // 4. Leitura ou escrita sensível no clipboard
  for (const match of sourceCode.matchAll(
    /navigator\.clipboard\.readText\s*\(|navigator\.clipboard\.writeText\s*\([^)]*(?:password|senha|token|secret)/gi,
  )) {
    pushIssue(
      match.index ?? 0,
      'src-clipboard-read-without-user-gesture',
      '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
      'AA',
      'security',
      'warning',
      'Acesso sensível à área de transferência (navigator.clipboard)',
      'Garanta que readText ocorra apenas após gesto explícito do usuário e evite copiar senhas/tokens automaticamente.',
      match[0],
    );
  }

  lintV15SecuritySourceRules(sourceCode, filePath, pushIssue);
}
