import type { SourceLintEmitFn } from './source-security-and-v11-linter';
import { lintV16SecuritySourceRules } from './source-security-v16-linter';

/**
 * Executa as 5 novas verificações estáticas de vulnerabilidades críticas (v15.0)
 * em código-fonte (SSRF, Path Traversal, Command Injection, JWT sem verificação e TLS desligado).
 */
export function lintV15SecuritySourceRules(
  sourceCode: string,
  filePath: string,
  pushIssue: SourceLintEmitFn,
): void {
  if (filePath.toLowerCase().endsWith('.css')) {
    return;
  }

  // 1. SSRF — fetch/axios/http.get com entrada externa sem allowlist
  for (const match of sourceCode.matchAll(
    /\b(?:fetch|axios\.(?:get|post|put|request)|https?\.get)\s*\(\s*(?:`[^`]*\$\{req\.(?:query|body|params)\b|req\.(?:query|body|params)\b)/g,
  )) {
    const start = match.index ?? 0;
    const slice = sourceCode.slice(Math.max(0, start - 100), start + 260);
    if (!/allowlist|allowedHosts|allowedOrigins|new URL\s*\(/i.test(slice)) {
      pushIssue(
        start,
        'src-ssrf-dynamic-fetch-url',
        '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
        'AA',
        'security',
        'error',
        'Possível SSRF: requisição HTTP com URL controlada pelo usuário sem allowlist',
        'Valide protocolo (https:) e hostname em uma allowlist explícita bloqueando IPs privados antes da chamada.',
        match[0].slice(0, 120),
      );
    }
  }

  // 2. Path Traversal — fs.* / path.join / path.resolve com entrada de usuário
  for (const match of sourceCode.matchAll(
    /\b(?:fs\.(?:readFile|readFileSync|createReadStream|writeFile|writeFileSync|unlink|unlinkSync)|path\.(?:join|resolve))\s*\([^;\n]*req\.(?:params|query|body)\b/g,
  )) {
    const start = match.index ?? 0;
    const slice = sourceCode.slice(start, start + 240);
    if (!/\.startsWith\s*\(|path\.basename\s*\(/.test(slice)) {
      pushIssue(
        start,
        'src-path-traversal-fs-join',
        '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
        'AA',
        'security',
        'error',
        'Possível Path Traversal em operação de arquivo com entrada externa',
        'Normalize com path.resolve() e verifique baseDir com .startsWith() ou use path.basename().',
        match[0].slice(0, 120),
      );
    }
  }

  // 3. Command Injection — exec/execSync com interpolação ou concatenação
  for (const match of sourceCode.matchAll(
    /(?:child_process\.|\b)exec(?:Sync)?\s*\(\s*(?:`[^`]*\$\{|['"][^'"]*['"]\s*\+)/g,
  )) {
    const start = match.index ?? 0;
    const prevChar = start > 0 ? sourceCode[start - 1] : '';
    if (
      prevChar === '.' &&
      !sourceCode.slice(Math.max(0, start - 15), start).endsWith('child_process.')
    ) {
      continue;
    }
    pushIssue(
      start,
      'src-command-injection-exec',
      '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
      'AA',
      'security',
      'error',
      'Possível Command Injection: exec/execSync com string interpolada ou concatenada',
      'Use execFile() ou spawn() passando argumentos em array sem invocar shell.',
      match[0].slice(0, 120),
    );
  }

  // 4. JWT decodificado sem verificação ou algorithms: ['none']
  for (const match of sourceCode.matchAll(/\bjwt\.decode\s*\(/g)) {
    const start = match.index ?? 0;
    const slice = sourceCode.slice(Math.max(0, start - 40), start + 240);
    if (
      /\b(?:role|admin|isAuth|userId|permissions|req\.user)\b/i.test(slice) &&
      !/\bjwt\.verify\s*\(/.test(slice)
    ) {
      pushIssue(
        start,
        'src-jwt-decode-without-verify',
        '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
        'AA',
        'security',
        'error',
        'Uso de jwt.decode() em contexto de autorização sem validar assinatura',
        'Substitua por jwt.verify(token, secret, { algorithms: ["RS256"] }) antes de confiar nas claims.',
        slice.slice(0, 120),
      );
    }
  }
  for (const match of sourceCode.matchAll(/algorithms\s*:\s*\[[^\]]*['"]none['"]/gi)) {
    pushIssue(
      match.index ?? 0,
      'src-jwt-decode-without-verify',
      '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
      'AA',
      'security',
      'error',
      'Configuração JWT permite algoritmo inseguro "none"',
      'Remova "none" da lista e aceite apenas algoritmos assimétricos/simétricos fortes explícitos.',
      match[0].slice(0, 120),
    );
  }

  // 5. Desativação de verificação TLS (MITM)
  for (const match of sourceCode.matchAll(
    /NODE_TLS_REJECT_UNAUTHORIZED\s*=\s*['"]0['"]|rejectUnauthorized\s*:\s*false/g,
  )) {
    pushIssue(
      match.index ?? 0,
      'src-insecure-tls-reject-unauthorized',
      '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
      'AA',
      'security',
      'error',
      'Verificação de certificado TLS desabilitada (risco de MITM)',
      'Mantenha a verificação TLS ativa e configure a cadeia de certificados CA confiável no ambiente.',
      match[0],
    );
  }

  lintV16SecuritySourceRules(sourceCode, filePath, pushIssue);
}
