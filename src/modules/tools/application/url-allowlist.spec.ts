import {
  assertAllowedScrapeUrl,
  DisallowedUrlError,
  isAllowedScrapeUrl,
} from './url-allowlist';

describe('url-allowlist', () => {
  it.each([
    'https://shopee.com.br/produto-i.123.456',
    'https://www.shopee.com.br/produto-i.123.456',
    'https://s.shopee.com.br/AbC123',
    'https://SHOPEE.com.br/maiusculas',
    'https://shopee.com.br:443/porta-padrao',
  ])('should allow %s', (url) => {
    expect(isAllowedScrapeUrl(url)).toBe(true);
  });

  it.each([
    [
      'metadata da cloud (IP literal)',
      'http://169.254.169.254/latest/meta-data/',
    ],
    ['localhost', 'https://localhost/admin'],
    ['IP interno via https', 'https://10.0.0.5/'],
    ['http sem TLS', 'http://shopee.com.br/produto'],
    ['host parecido (sufixo)', 'https://shopee.com.br.evil.com/'],
    ['host parecido (prefixo)', 'https://evilshopee.com.br/'],
    ['subdomínio não listado', 'https://api.shopee.com.br/'],
    ['credenciais na URL', 'https://user:pass@shopee.com.br/'],
    ['porta não padrão', 'https://shopee.com.br:8443/'],
    ['outro protocolo', 'file:///etc/passwd'],
    ['texto que não é URL', 'não é uma url'],
  ])('should reject %s', (_label, url) => {
    expect(isAllowedScrapeUrl(url)).toBe(false);
    expect(() => assertAllowedScrapeUrl(url)).toThrow(DisallowedUrlError);
  });

  it('should reject non-string values', () => {
    expect(isAllowedScrapeUrl(undefined)).toBe(false);
    expect(isAllowedScrapeUrl(123)).toBe(false);
  });
});
