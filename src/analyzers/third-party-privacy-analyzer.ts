import { isInsideAuditorHost } from '../dom/element-inspector';

export interface ThirdPartyDomainEntry {
  hostname: string;
  scriptCount: number;
  stylesheetCount: number;
  iframeCount: number;
  pixelCount: number;
  missingSriCount: number;
}

export interface ThirdPartyPrivacyReport {
  pageOrigin: string;
  domains: ThirdPartyDomainEntry[];
  totalExternalDomains: number;
  totalMissingSri: number;
  totalTrackingPixels: number;
  accessibleCookieNames: string[];
  hasConsentBanner: boolean;
}

function parseHostname(
  rawUrl: string,
  baseHref: string,
): { origin: string; hostname: string } | null {
  const trimmed = rawUrl.trim();
  if (!trimmed || /^(?:data|blob|javascript|about|mailto|tel):/i.test(trimmed)) {
    return null;
  }
  try {
    const parsed = new URL(trimmed, baseHref || 'https://localhost/');
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return { origin: parsed.origin, hostname: parsed.hostname.toLowerCase() };
  } catch {
    return null;
  }
}

/**
 * Coleta passivamente recursos de terceiros (scripts, CSS, iframes, possíveis pixels),
 * ausência de SRI e apenas os NOMES de cookies acessíveis via JS (nunca valores),
 * apoiando revisões de segurança e privacidade (LGPD).
 */
export function analyzeThirdPartyPrivacy(doc: Document, win: Window): ThirdPartyPrivacyReport {
  const href = win.location?.href || doc.location?.href || doc.URL || '';
  let pageOrigin = '';
  try {
    pageOrigin = new URL(href).origin;
  } catch {
    pageOrigin = '';
  }

  const byHost = new Map<string, ThirdPartyDomainEntry>();
  const ensureHost = (hostname: string): ThirdPartyDomainEntry => {
    let entry = byHost.get(hostname);
    if (!entry) {
      entry = {
        hostname,
        scriptCount: 0,
        stylesheetCount: 0,
        iframeCount: 0,
        pixelCount: 0,
        missingSriCount: 0,
      };
      byHost.set(hostname, entry);
    }
    return entry;
  };

  for (const script of Array.from(doc.querySelectorAll('script[src]'))) {
    if (isInsideAuditorHost(script)) {
      continue;
    }
    const parsed = parseHostname(script.getAttribute('src') || '', href);
    if (!parsed || (pageOrigin && parsed.origin === pageOrigin)) {
      continue;
    }
    const entry = ensureHost(parsed.hostname);
    entry.scriptCount += 1;
    if (!script.getAttribute('integrity')) {
      entry.missingSriCount += 1;
    }
  }

  for (const link of Array.from(doc.querySelectorAll('link[rel="stylesheet"][href]'))) {
    if (isInsideAuditorHost(link)) {
      continue;
    }
    const parsed = parseHostname(link.getAttribute('href') || '', href);
    if (!parsed || (pageOrigin && parsed.origin === pageOrigin)) {
      continue;
    }
    const entry = ensureHost(parsed.hostname);
    entry.stylesheetCount += 1;
    if (!link.getAttribute('integrity')) {
      entry.missingSriCount += 1;
    }
  }

  for (const iframe of Array.from(doc.querySelectorAll('iframe[src]'))) {
    if (isInsideAuditorHost(iframe)) {
      continue;
    }
    const parsed = parseHostname(iframe.getAttribute('src') || '', href);
    if (!parsed || (pageOrigin && parsed.origin === pageOrigin)) {
      continue;
    }
    const entry = ensureHost(parsed.hostname);
    entry.iframeCount += 1;
  }

  for (const img of Array.from(doc.querySelectorAll('img[src]'))) {
    if (isInsideAuditorHost(img)) {
      continue;
    }
    const parsed = parseHostname(img.getAttribute('src') || '', href);
    if (!parsed || (pageOrigin && parsed.origin === pageOrigin)) {
      continue;
    }
    const wAttr = Number(img.getAttribute('width'));
    const hAttr = Number(img.getAttribute('height'));
    const rect = img.getBoundingClientRect();
    const isTinyAttr =
      Number.isFinite(wAttr) &&
      Number.isFinite(hAttr) &&
      wAttr > 0 &&
      wAttr <= 2 &&
      hAttr > 0 &&
      hAttr <= 2;
    const isTinyRect = rect.width > 0 && rect.width <= 2 && rect.height > 0 && rect.height <= 2;
    if (isTinyAttr || isTinyRect) {
      const entry = ensureHost(parsed.hostname);
      entry.pixelCount += 1;
    }
  }

  // Coleta SOMENTE nomes de cookies (nunca valores sensíveis)
  const cookieNames: string[] = [];
  try {
    const rawCookies = doc.cookie || '';
    for (const part of rawCookies.split(';')) {
      const name = part.split('=')[0]?.trim();
      if (name && !cookieNames.includes(name)) {
        cookieNames.push(name);
      }
    }
  } catch {
    // origens opacas/sandboxed podem bloquear document.cookie
  }

  const hasConsentBanner = Boolean(
    doc.querySelector(
      '[id*="cookie" i], [class*="cookie-banner" i], [class*="cookie-consent" i], [id*="consent" i], [class*="lgpd" i], [aria-label*="cookie" i], [aria-label*="lgpd" i]',
    ),
  );

  const domains = Array.from(byHost.values()).sort(
    (a, b) =>
      b.scriptCount + b.iframeCount + b.pixelCount - (a.scriptCount + a.iframeCount + a.pixelCount),
  );

  return {
    pageOrigin,
    domains,
    totalExternalDomains: domains.length,
    totalMissingSri: domains.reduce((acc, d) => acc + d.missingSriCount, 0),
    totalTrackingPixels: domains.reduce((acc, d) => acc + d.pixelCount, 0),
    accessibleCookieNames: cookieNames.slice(0, 40),
    hasConsentBanner,
  };
}

/**
 * Formata o mapa de terceiros e privacidade em Markdown sem expor valores de cookies.
 */
export function formatThirdPartyPrivacyMarkdown(report: ThirdPartyPrivacyReport): string {
  const lines = [
    '### Mapa de Terceiros & Privacidade (LGPD)',
    '',
    `- **Domínios externos:** ${report.totalExternalDomains}`,
    `- **Scripts/CSS sem SRI:** ${report.totalMissingSri}`,
    `- **Possíveis pixels (≤2×2px):** ${report.totalTrackingPixels}`,
    `- **Banner de consentimento detectado:** ${report.hasConsentBanner ? 'Sim' : 'Não'}`,
    `- **Cookies acessíveis via JS (somente nomes):** ${report.accessibleCookieNames.length > 0 ? report.accessibleCookieNames.join(', ') : '(nenhum)'}`,
  ];
  if (report.domains.length > 0) {
    lines.push(
      '',
      '| Domínio | Scripts | CSS | Iframes | Pixels | Sem SRI |',
      '| --- | ---: | ---: | ---: | ---: | ---: |',
    );
    for (const d of report.domains) {
      lines.push(
        `| ${d.hostname} | ${d.scriptCount} | ${d.stylesheetCount} | ${d.iframeCount} | ${d.pixelCount} | ${d.missingSriCount} |`,
      );
    }
  }
  return lines.join('\n');
}
