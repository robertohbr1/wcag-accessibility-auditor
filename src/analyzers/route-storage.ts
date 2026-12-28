/**
 * Resolve o objeto `Storage` padrão (`localStorage`) sem lançar exceções em ambientes restritos.
 */
export function resolveDefaultStorage(storage?: Storage): Storage | undefined {
  if (storage) {
    return storage;
  }
  try {
    return typeof globalThis !== 'undefined' && 'localStorage' in globalThis
      ? globalThis.localStorage
      : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Gera uma chave estável por rota (`origin + pathname`) para persistência local com o prefixo informado.
 */
export function buildRouteStorageKey(prefix: string, url: string): string {
  const trimmed = (url || '').trim();
  if (!trimmed) {
    return `${prefix}default`;
  }
  try {
    const parsed = new URL(trimmed);
    const origin = parsed.origin && parsed.origin !== 'null' ? parsed.origin : parsed.protocol;
    return `${prefix}${origin}${parsed.pathname}`;
  } catch {
    const withoutHashOrQuery = trimmed.split('#')[0]?.split('?')[0] || 'default';
    return `${prefix}${withoutHashOrQuery}`;
  }
}
