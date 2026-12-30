import type { SourceLintEmitFn } from './source-security-and-v11-linter';
import { lintV14SecuritySourceRules } from './source-security-v14-linter';

/**
 * Executa as 4 novas verificações estáticas de segurança (v13.0) em código-fonte
 * (`.js`, `.ts`, `.jsx`, `.tsx`, `.vue`, `.svelte`, `.html`).
 */
export function lintV13SecuritySourceRules(
  sourceCode: string,
  filePath: string,
  pushIssue: SourceLintEmitFn,
): void {
  if (filePath.toLowerCase().endsWith('.css')) {
    return;
  }

  // 1. addEventListener('message') sem validação de event.origin
  for (const match of sourceCode.matchAll(/addEventListener\s*\(\s*['"]message['"]/g)) {
    const start = match.index ?? 0;
    const bodySlice = sourceCode.slice(start, start + 350);
    if (/\.data\b/.test(bodySlice) && !/\.origin\b/.test(bodySlice)) {
      pushIssue(
        start,
        'src-postmessage-missing-origin-check',
        '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
        'AA',
        'security',
        'error',
        'Listener postMessage lê event.data sem validar event.origin',
        'Verifique explicitamente event.origin contra uma allowlist antes de processar event.data.',
        bodySlice.slice(0, 120),
      );
    }
  }

  // 2. Injeção dinâmica de <script> ou <iframe> com origem externa/parâmetro
  for (const match of sourceCode.matchAll(/createElement\s*\(\s*['"](?:script|iframe)['"]\s*\)/g)) {
    const start = match.index ?? 0;
    const slice = sourceCode.slice(start, start + 260);
    const injectsDynamic =
      /\.(?:src|textContent)\s*=\s*[^;\n]*(?:params|searchParams|location\.search|location\.hash|\bquery\b|\$\{)/.test(
        slice,
      );
    if (injectsDynamic && !/allowlist|allowedOrigins|allowedHosts/i.test(slice)) {
      pushIssue(
        start,
        'src-dynamic-script-or-iframe-injection',
        '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
        'AA',
        'security',
        'error',
        'Criação dinâmica de <script>/<iframe> com URL ou conteúdo vindo de parâmetro',
        'Valide a URL contra uma allowlist estrita de origens HTTPS confiáveis antes de atribuir src/textContent.',
        slice.slice(0, 120),
      );
    }
  }

  // 3. Math.random() usado para gerar token/nonce/csrf/senha/OTP
  for (const match of sourceCode.matchAll(/[^\n;]*Math\.random\s*\([^\n;]*/g)) {
    if (/\b(?:token|nonce|csrf|session|secret|password|senha|otp|apiKey)\b/i.test(match[0])) {
      pushIssue(
        match.index ?? 0,
        'src-insecure-random-for-security-token',
        '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
        'AA',
        'security',
        'warning',
        'Uso de Math.random() em geração de token, nonce, CSRF ou senha',
        'Substitua Math.random() por crypto.getRandomValues() ou crypto.randomUUID().',
        match[0],
      );
    }
  }

  // 4. Escrita de credenciais/PII em Web Storage ou cookie sem flags seguras
  for (const match of sourceCode.matchAll(
    /(?:localStorage|sessionStorage)\.setItem\s*\(\s*['"][^'"]*(?:token|jwt|auth|password|senha|secret|cpf|card)[^'"]*['"]/gi,
  )) {
    pushIssue(
      match.index ?? 0,
      'src-storage-or-cookie-sensitive-write',
      '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
      'AA',
      'security',
      'error',
      'Escrita direta de dado sensível/token em localStorage ou sessionStorage',
      'Armazene tokens de sessão em cookies HttpOnly; Secure; SameSite=Lax em vez de Web Storage.',
      match[0],
    );
  }

  for (const match of sourceCode.matchAll(/document\.cookie\s*=\s*([^;\n]+)/g)) {
    const line = match[0];
    if (
      /\b(?:session|token|auth|jwt)\b/i.test(line) &&
      (!/\bSecure\b/i.test(line) || !/\bSameSite\b/i.test(line))
    ) {
      pushIssue(
        match.index ?? 0,
        'src-storage-or-cookie-sensitive-write',
        '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
        'AA',
        'security',
        'error',
        'Cookie sensível definido via document.cookie sem Secure ou SameSite',
        'Defina cookies de sessão preferencialmente no servidor com HttpOnly; Secure; SameSite=Lax.',
        line,
      );
    }
  }

  lintV14SecuritySourceRules(sourceCode, filePath, pushIssue);
}
