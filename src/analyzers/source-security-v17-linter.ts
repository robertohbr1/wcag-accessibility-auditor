import { redactSensitiveSnippet } from '../utils/secret-masking';
import type { SourceLintEmitFn } from './source-security-and-v11-linter';

/**
 * Executa as 5 novas verificações estáticas OWASP da v17.0 em código-fonte:
 * segredo JWT/sessão hardcoded, middleware Express/CORS aberto, cookie sem flags,
 * concatenação SQL e renderização HTML bruta sem sanitização.
 */
export function lintV17SecuritySourceRules(
  sourceCode: string,
  filePath: string,
  pushIssue: SourceLintEmitFn,
): void {
  if (filePath.toLowerCase().endsWith('.css')) {
    return;
  }

  // 1. Segredo JWT ou sessão hardcoded em literal
  for (const match of sourceCode.matchAll(
    /\bjwt\.(?:sign|verify)\s*\([^,]+,\s*(['"`])[^'"`]{4,}\1|\bsession\s*\(\s*\{[^}]{0,220}\bsecret\s*:\s*(['"`])[^'"`]{4,}\2/gi,
  )) {
    pushIssue(
      match.index ?? 0,
      'src-hardcoded-jwt-or-session-secret',
      '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
      'AA',
      'security',
      'error',
      'Segredo JWT ou de sessão aparentemente fixo (hardcoded) no código-fonte',
      'Carregue segredos via variável de ambiente/KMS (process.env.JWT_SECRET) e rotacione valores expostos.',
      redactSensitiveSnippet(match[0]).slice(0, 120),
    );
  }

  // 2. cors() irrestrito ou body parser JSON sem limit
  for (const match of sourceCode.matchAll(
    /\bcors\s*\(\s*\)|\b(?:express|bodyParser)\.json\s*\(\s*\)/g,
  )) {
    pushIssue(
      match.index ?? 0,
      'src-express-or-cors-unrestricted-middleware',
      '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
      'AA',
      'security',
      'warning',
      match[0].startsWith('cors')
        ? 'Middleware cors() sem allowlist de origens configurada'
        : 'Parser JSON sem limite explícito de payload (limit)',
      match[0].startsWith('cors')
        ? 'Configure cors({ origin: ["https://seu-dominio.gov.br"], credentials: false }).'
        : 'Defina express.json({ limit: "100kb" }) para mitigar negação de serviço por payload grande.',
      match[0],
    );
  }

  // 3. Flags inseguras de cookie (httpOnly: false ou secure: false)
  for (const match of sourceCode.matchAll(
    /(?:\bres\.cookie\s*\([^)]*|\bcookie\s*:\s*\{[^}]*)\b(?:httpOnly|secure)\s*:\s*false\b/gi,
  )) {
    pushIssue(
      match.index ?? 0,
      'src-cookie-insecure-flags-in-source',
      '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
      'AA',
      'security',
      'error',
      'Configuração de cookie de sessão desabilita httpOnly ou secure',
      'Mantenha httpOnly: true, secure: true e sameSite: "lax" (ou "strict") em produção.',
      match[0].slice(0, 120),
    );
  }

  // 4. Concatenação direta de strings SQL com variável/entrada dinâmica
  for (const match of sourceCode.matchAll(
    /(?:\.(?:query|execute)\s*\(\s*|['"])\s*(?:SELECT|INSERT|UPDATE|DELETE)\b[^'"`\n]{0,120}['"]\s*\+\s*(?:req\.|[a-zA-Z_$][\w$.]*)/gi,
  )) {
    pushIssue(
      match.index ?? 0,
      'src-sql-query-concat-or-format',
      '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
      'AA',
      'security',
      'error',
      'Possível SQL Injection por concatenação de string em consulta',
      'Substitua concatenação por consultas parametrizadas (placeholders ? ou $1) ou ORM seguro.',
      match[0].slice(0, 120),
    );
  }

  // 5. Renderização HTML bruta sem sanitização (dangerouslySetInnerHTML, v-html, {@html, [innerHTML])
  for (const match of sourceCode.matchAll(
    /(?:dangerouslySetInnerHTML\s*=\s*\{\s*\{\s*__html\s*:|v-html\s*=\s*['"]|\{@html\b|\[innerHTML\]\s*=\s*['"])[^}\n]{0,120}/gi,
  )) {
    const start = match.index ?? 0;
    const context = sourceCode.slice(start, start + 180);
    if (/(?:DOMPurify|sanitize|escapeHtml|xss\s*\()/i.test(context)) {
      continue;
    }
    pushIssue(
      start,
      'src-dangerously-set-html-or-vhtml-unsanitized',
      '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
      'AA',
      'security',
      'error',
      'Injeção de HTML bruto sem sanitização explícita (risco XSS)',
      'Sanitize o HTML com DOMPurify.sanitize(...) ou prefira renderização de texto escapado.',
      match[0].slice(0, 120),
    );
  }
}
