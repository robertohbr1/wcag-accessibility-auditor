import { WcagEmPageType, WcagEmSamplePage, WcagEmSamplingPlan } from '../types/audit';

/**
 * Extrai URLs de um XML de sitemap (`<urlset>` ou `<sitemapindex>`) sem dependências externas.
 */
export function parseSitemapXml(xml: string, baseOrigin?: string): string[] {
  const urls: string[] = [];
  const locRegex = /<loc>\s*(?:<!\[CDATA\[)?\s*([^<\]]+?)\s*(?:\]\]>)?\s*<\/loc>/gi;
  let match: RegExpExecArray | null;
  while ((match = locRegex.exec(xml)) !== null) {
    const raw = (match[1] || '').trim().replace(/&amp;/g, '&');
    if (!raw) {
      continue;
    }
    try {
      const parsed = new URL(raw);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        continue;
      }
      if (baseOrigin && parsed.origin !== baseOrigin) {
        continue;
      }
      parsed.hash = '';
      urls.push(parsed.href);
    } catch {
      // Ignora URL inválida
    }
  }
  return Array.from(new Set(urls));
}

/**
 * Classifica o tipo funcional de uma página de portal ou intranet para amostragem estruturada WCAG-EM 1.0.
 */
export function classifyPortalPageType(url: string): WcagEmPageType {
  let pathname = '/';
  try {
    pathname = new URL(url).pathname.toLowerCase();
  } catch {
    pathname = url.toLowerCase();
  }
  if (
    pathname === '/' ||
    pathname === '/index.html' ||
    pathname === '/inicio' ||
    pathname === '/home'
  ) {
    return 'home';
  }
  if (/(?:acessibilidade|accessibility|emag)/.test(pathname)) {
    return 'accessibility';
  }
  if (/(?:login|entrar|signin|sign-in|auth|autenticacao)/.test(pathname)) {
    return 'login';
  }
  if (/(?:busca|pesquisa|search|consulta)/.test(pathname)) {
    return 'search';
  }
  if (
    /(?:formulario|form|contato|fale-conosco|cadastro|requerimento|ouvidoria|protocolo)/.test(
      pathname,
    )
  ) {
    return 'form';
  }
  if (/(?:noticia|noticias|news|blog|artigo|comunicado|edital|post)/.test(pathname)) {
    return 'news';
  }
  if (/(?:tabela|lista|listagem|relatorio|transparencia|dados|servicos|processos)/.test(pathname)) {
    return 'table';
  }
  return 'other';
}

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

export interface WcagEmSamplingOptions {
  sitemapUrl?: string;
  maxStructuredPerType?: number;
  randomSampleSize?: number;
  seed?: number;
}

const STRUCTURED_PRIORITY: ReadonlyArray<WcagEmPageType> = [
  'home',
  'accessibility',
  'login',
  'search',
  'form',
  'news',
  'table',
];

/**
 * Monta um plano de amostragem formal segundo a metodologia W3C WCAG-EM 1.0:
 * combina uma amostra estruturada cobrindo tipos essenciais de página com uma amostra aleatória determinística.
 */
export function buildWcagEmSamplingPlan(
  siteUrl: string,
  discoveredUrls: string[],
  options: WcagEmSamplingOptions = {},
): WcagEmSamplingPlan {
  const uniqueUrls = Array.from(new Set([siteUrl, ...discoveredUrls].filter(Boolean)));
  const maxPerType = Math.max(1, options.maxStructuredPerType ?? 1);
  const randomSize = Math.max(
    0,
    options.randomSampleSize ?? Math.max(2, Math.ceil(uniqueUrls.length * 0.1)),
  );
  const nextRand = createSeededRandom(options.seed ?? 42);

  const selected = new Set<string>();
  const structuredSample: WcagEmSamplePage[] = [];
  const buckets = new Map<WcagEmPageType, string[]>();

  for (const url of uniqueUrls) {
    const type = classifyPortalPageType(url);
    const list = buckets.get(type) ?? [];
    list.push(url);
    buckets.set(type, list);
  }

  for (const type of STRUCTURED_PRIORITY) {
    const candidates = buckets.get(type) ?? [];
    for (const url of candidates.slice(0, maxPerType)) {
      if (!selected.has(url)) {
        selected.add(url);
        structuredSample.push({ url, sampleKind: 'structured', pageType: type });
      }
    }
  }

  const remaining = uniqueUrls.filter((u) => !selected.has(u));
  const shuffled = [...remaining];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRand() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const randomSample: WcagEmSamplePage[] = shuffled.slice(0, randomSize).map((url) => ({
    url,
    sampleKind: 'random',
    pageType: classifyPortalPageType(url),
  }));
  for (const item of randomSample) {
    selected.add(item.url);
  }

  return {
    siteUrl,
    generatedAtIso: new Date().toISOString(),
    ...(options.sitemapUrl ? { sitemapUrl: options.sitemapUrl } : {}),
    totalDiscoveredUrls: uniqueUrls.length,
    structuredSample,
    randomSample,
    allSelectedUrls: Array.from(selected),
  };
}
