import type { AuditIssue } from '../types/audit';

export type ServerRecipeTarget = 'nginx' | 'apache' | 'express' | 'nextjs';

interface HeaderPair {
  name: string;
  value: string;
}

const BASE_SECURITY_HEADERS: ReadonlyArray<HeaderPair> = [
  {
    name: 'Content-Security-Policy',
    value:
      "default-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests",
  },
  {
    name: 'Strict-Transport-Security',
    value: 'max-age=31536000; includeSubDomains; preload',
  },
  { name: 'X-Frame-Options', value: 'DENY' },
  { name: 'X-Content-Type-Options', value: 'nosniff' },
  { name: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    name: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), payment=()',
  },
  { name: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  { name: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
  { name: 'X-Permitted-Cross-Domain-Policies', value: 'none' },
  { name: 'X-XSS-Protection', value: '0' },
];

function selectHeadersForIssues(issues: ReadonlyArray<AuditIssue>): HeaderPair[] {
  const ruleIds = new Set(issues.map((i) => i.ruleId));
  const pairs: HeaderPair[] = [...BASE_SECURITY_HEADERS];

  if (
    ruleIds.has('security-header-sensitive-cache-control') ||
    ruleIds.has('security-header-clear-site-data-or-vary-origin')
  ) {
    pairs.push({ name: 'Cache-Control', value: 'no-store, private' });
    pairs.push({ name: 'Vary', value: 'Origin' });
  }
  return pairs;
}

/**
 * Gera uma receita pronta de cabeçalhos HTTP seguros para Nginx, Apache, Express ou Next.js,
 * adaptada às falhas de cabeçalhos encontradas na auditoria atual.
 */
export function generateSecurityHeadersRecipe(
  issues: ReadonlyArray<AuditIssue>,
  target: ServerRecipeTarget,
): string {
  const headers = selectHeadersForIssues(issues);

  if (target === 'nginx') {
    const lines = ['# Nginx — Cabeçalhos de Segurança recomendados (server/location)'];
    for (const h of headers) {
      lines.push(`add_header ${h.name} "${h.value}" always;`);
    }
    lines.push('server_tokens off;');
    return lines.join('\n');
  }

  if (target === 'apache') {
    const lines = ['# Apache (.htaccess ou VirtualHost) — requer mod_headers'];
    for (const h of headers) {
      lines.push(`Header always set ${h.name} "${h.value}"`);
    }
    lines.push('Header always unset X-Powered-By');
    lines.push('ServerTokens Prod');
    return lines.join('\n');
  }

  if (target === 'nextjs') {
    const entries = headers.map((h) => `          { key: '${h.name}', value: "${h.value}" },`);
    return [
      '// next.config.mjs',
      'export default {',
      '  poweredByHeader: false,',
      '  async headers() {',
      '    return [',
      '      {',
      "        source: '/(.*)',",
      '        headers: [',
      ...entries,
      '        ],',
      '      },',
      '    ];',
      '  },',
      '};',
    ].join('\n');
  }

  const lines = [
    '// Express middleware (Node.js)',
    "app.disable('x-powered-by');",
    'app.use((req, res, next) => {',
  ];
  for (const h of headers) {
    lines.push(`  res.setHeader('${h.name}', "${h.value}");`);
  }
  lines.push('  next();', '});');
  return lines.join('\n');
}
