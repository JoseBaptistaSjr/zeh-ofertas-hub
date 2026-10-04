/**
 * Hosts que o scraper pode acessar. Comparação EXATA de hostname (nunca
 * `endsWith`): `shopee.com.br.evil.com` e IPs internos ficam de fora.
 * Links recusados são logados com o hostname, para ampliar a lista com base
 * em casos reais (ex.: encurtadores como shope.ee, se aparecerem).
 */
export const ALLOWED_SCRAPE_HOSTS: ReadonlySet<string> = new Set([
  'shopee.com.br',
  'www.shopee.com.br',
  's.shopee.com.br',
]);

export class DisallowedUrlError extends Error {
  constructor(
    readonly url: string,
    reason: string,
  ) {
    super(`URL não permitida para extração (${reason}): ${url}`);
    this.name = 'DisallowedUrlError';
  }
}

/** Valida e normaliza a URL; lança DisallowedUrlError se não puder ser acessada. */
export function assertAllowedScrapeUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new DisallowedUrlError(raw, 'URL inválida');
  }

  if (url.protocol !== 'https:') {
    throw new DisallowedUrlError(raw, 'apenas https');
  }
  if (url.username || url.password) {
    throw new DisallowedUrlError(raw, 'credenciais na URL');
  }
  if (url.port && url.port !== '443') {
    throw new DisallowedUrlError(raw, `porta ${url.port}`);
  }
  if (!ALLOWED_SCRAPE_HOSTS.has(url.hostname.toLowerCase())) {
    throw new DisallowedUrlError(raw, `host ${url.hostname} fora da allowlist`);
  }

  return url;
}

export function isAllowedScrapeUrl(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  try {
    assertAllowedScrapeUrl(raw);
    return true;
  } catch {
    return false;
  }
}
