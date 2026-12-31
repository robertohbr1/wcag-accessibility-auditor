import type { SourceLintEmitFn } from './source-security-and-v11-linter';
import { lintV17SecuritySourceRules } from './source-security-v17-linter';

/**
 * Executa as 5 novas verificações estáticas OWASP Top 10 (v16.0) em código-fonte:
 * NoSQL Injection, XXE, SSTI, Desserialização/VM e Criptografia fraca.
 */
export function lintV16SecuritySourceRules(
  sourceCode: string,
  filePath: string,
  pushIssue: SourceLintEmitFn,
): void {
  if (filePath.toLowerCase().endsWith('.css')) {
    return;
  }

  // 1. NoSQL Injection (.find(req.body), $where dinâmico)
  for (const match of sourceCode.matchAll(
    /\.(?:find|findOne|updateOne|deleteOne)\s*\(\s*req\.(?:body|query|params)\b|\$where\s*:\s*(?:`[^`]*\$\{|['"][^'"]*['"]\s*\+|[a-zA-Z_$][\w$.]*)/g,
  )) {
    pushIssue(
      match.index ?? 0,
      'src-nosql-operator-injection',
      '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
      'AA',
      'security',
      'error',
      'Possível NoSQL Injection: consulta recebe entrada externa direta ou $where dinâmico',
      'Valide campos explicitamente (allowlist/schema) e bloqueie operadores iniciados com "$".',
      match[0].slice(0, 120),
    );
  }

  // 2. XXE em parsers XML
  for (const match of sourceCode.matchAll(
    /\b(?:noent\s*:\s*true|resolveExternals\s*:\s*true|dtdload\s*:\s*true|FEATURE_EXTERNAL_GENERAL_ENTITIES)\b/g,
  )) {
    pushIssue(
      match.index ?? 0,
      'src-xxe-xml-parser-unsafe',
      '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
      'AA',
      'security',
      'error',
      'Configuração de parser XML vulnerável a XXE (entidades externas/DTD)',
      'Desative entidades externas e DTD (noent: false, resolveExternals: false).',
      match[0],
    );
  }

  // 3. SSTI (Server-Side Template Injection)
  for (const match of sourceCode.matchAll(
    /\b(?:ejs\.render|pug\.compile|pug\.render|handlebars\.compile|nunjucks\.renderString)\s*\(\s*(?:`[^`]*\$\{|[^,)]*req\.(?:body|query|params)\b)/g,
  )) {
    pushIssue(
      match.index ?? 0,
      'src-ssti-template-injection',
      '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
      'AA',
      'security',
      'error',
      'Possível SSTI: renderização de template com entrada controlada pelo usuário',
      'Nunca compile templates a partir de entrada externa; passe apenas dados sanitizados ao template fixo.',
      match[0].slice(0, 120),
    );
  }

  // 4. Desserialização insegura ou vm.runIn*Context
  for (const match of sourceCode.matchAll(
    /\bunserialize\s*\(|\byaml\.load\s*\(|\bvm\.runIn(?:New|This)Context\s*\(/g,
  )) {
    const start = match.index ?? 0;
    const isSafeYaml =
      match[0].startsWith('yaml.load') &&
      /(?:SAFE_SCHEMA|JSON_SCHEMA)/.test(sourceCode.slice(start, start + 100));
    if (isSafeYaml) {
      continue;
    }
    pushIssue(
      start,
      'src-insecure-deserialization-or-vm-run',
      '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
      'AA',
      'security',
      'error',
      'Desserialização potencialmente insegura ou execução via módulo vm',
      'Use JSON.parse() ou yaml.load com JSON_SCHEMA e evite executar código não confiável via vm.',
      match[0],
    );
  }

  // 5. Criptografia fraca (MD5/SHA1/createCipher/DES/RC4/ECB)
  for (const match of sourceCode.matchAll(
    /crypto\.createHash\s*\(\s*['"](?:md5|sha1)['"]\s*\)|crypto\.createCipher\s*\(|['"](?:des-[^'"]+|rc4|[^'"]*-ecb)['"]/gi,
  )) {
    pushIssue(
      match.index ?? 0,
      'src-weak-crypto-hash-or-cipher',
      '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
      'AA',
      'security',
      'error',
      'Uso de hash ou cifra criptográfica fraca/obsoleta (OWASP A02)',
      'Use Argon2/bcrypt/scrypt para senhas, SHA-256+ para integridade e AES-256-GCM com IV aleatório.',
      match[0],
    );
  }

  lintV17SecuritySourceRules(sourceCode, filePath, pushIssue);
}
