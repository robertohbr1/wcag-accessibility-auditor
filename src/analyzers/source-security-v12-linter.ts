import type { SourceLintEmitFn } from './source-security-and-v11-linter';
import { lintV13SecuritySourceRules } from './source-security-v13-linter';

/**
 * Executa as 5 novas verificações estáticas de segurança (v12.0) em código-fonte
 * (`.js`, `.ts`, `.jsx`, `.tsx`, `.vue`, `.svelte`, `.html`):
 * prototype pollution, open redirect, protocolo inseguro, regex ReDoS e WebSocket ws://.
 */
export function lintV12SecuritySourceRules(
  sourceCode: string,
  filePath: string,
  pushIssue: SourceLintEmitFn,
): void {
  if (filePath.toLowerCase().endsWith('.css')) {
    return;
  }

  // 1. Prototype pollution sink
  for (const match of sourceCode.matchAll(
    /(?:\b__proto__\b|constructor\s*(?:\.\s*prototype|\[\s*['"]prototype['"]\s*\])|Object\.assign\s*\(\s*[^,]+,\s*JSON\.parse\s*\()/g,
  )) {
    pushIssue(
      match.index ?? 0,
      'src-prototype-pollution-sink',
      '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
      'AA',
      'security',
      'error',
      'Padrão potencial de Prototype Pollution detectado',
      'Bloqueie chaves "__proto__", "constructor" e "prototype" ou utilize Object.create(null) / Map antes de mesclar objetos externos.',
      match[0],
    );
  }

  // 2. Open redirect via location
  for (const match of sourceCode.matchAll(
    /(?:window\.)?location(?:\.href\s*=|\.(?:assign|replace)\s*\()\s*[^;\n]*(?:searchParams\.get|URLSearchParams|location\.search|location\.hash|\bparams\.)/g,
  )) {
    const start = match.index ?? 0;
    const around = sourceCode.slice(Math.max(0, start - 100), start + match[0].length + 80);
    if (/allowlist|allowedHosts|startsWith\s*\(\s*['"]\/['"]\s*\)/i.test(around)) {
      continue;
    }
    pushIssue(
      start,
      'src-open-redirect-location',
      '2.4.4 Finalidade do Link (Em Contexto)',
      'A',
      'security',
      'error',
      'Redirecionamento direto via location com parâmetro de URL sem validação de origem',
      'Valide se o destino começa com "/" (caminho relativo) ou pertence a uma allowlist explícita de domínios.',
      match[0],
    );
  }

  // 3. Unsafe URL protocol in href / src
  for (const match of sourceCode.matchAll(
    /(?:setAttribute\(\s*['"](?:href|src)['"]\s*,\s*[^)]*(?:javascript:|data:text\/html|params\.|searchParams|location\.search)|(?:href|src)\s*=\s*(?:['"](?:javascript:|data:text\/html)|\{[^}]*(?:javascript:|data:text\/html)[^}]*\}))/gi,
  )) {
    pushIssue(
      match.index ?? 0,
      'src-unsafe-url-protocol',
      '2.4.4 Finalidade do Link (Em Contexto)',
      'A',
      'security',
      'error',
      'Atribuição insegura de URL (protocolo javascript:/data:text/html ou parâmetro não sanitizado)',
      'Permita apenas protocolos https:, http: ou caminhos relativos antes de atribuir href/src.',
      match[0],
    );
  }

  // 4. Catastrophic backtracking regex (ReDoS)
  for (const match of sourceCode.matchAll(
    /(?:new\s+RegExp\s*\(\s*['"`][^'"`]*\([^)]*[+*][^)]*\)[+*]|\/[^/\n]*\([^)/]*[+*][^)/]*\)[+*][^/\n]*\/)/g,
  )) {
    pushIssue(
      match.index ?? 0,
      'src-unsafe-regex-redos',
      '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
      'AA',
      'security',
      'warning',
      'Expressão regular com quantificadores aninhados (risco de ReDoS)',
      'Simplifique a regex removendo quantificadores aninhados (ex.: (a+)+) ou utilize validação linear de string.',
      match[0],
    );
  }

  // 5. Insecure WebSocket ws://
  for (const match of sourceCode.matchAll(
    /\bnew\s+WebSocket\s*\(\s*['"`]ws:\/\/(?!localhost(?::|\/|['"`])|127\.0\.0\.1(?::|\/|['"`]))[^'"`]+['"`]/gi,
  )) {
    pushIssue(
      match.index ?? 0,
      'src-insecure-websocket',
      '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
      'AA',
      'security',
      'error',
      'WebSocket criado com protocolo inseguro ws://',
      'Utilize wss:// para criptografar mensagens WebSocket em trânsito.',
      match[0],
    );
  }

  lintV13SecuritySourceRules(sourceCode, filePath, pushIssue);
}
