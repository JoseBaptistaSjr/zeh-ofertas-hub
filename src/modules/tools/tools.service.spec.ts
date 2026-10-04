import axios from 'axios';
import { ToolsService } from './tools.service';
import { DisallowedUrlError } from './application/url-allowlist';

jest.mock('axios');
const mockedGet = jest.spyOn(axios, 'get');

const PRODUCT = 'https://shopee.com.br/produto-i.1.2';
const IMAGE_HASH = 'a'.repeat(32);
const PRODUCT_HTML = `<html><script>{"images":["${IMAGE_HASH}"],"price_before_discount":19990000000}</script></html>`;

function response(status: number, data = '', location?: string) {
  return { status, data, headers: location ? { location } : {} };
}

describe('ToolsService', () => {
  let store: Map<string, { value: unknown; ttl?: number }>;
  let cacheManager: { get: jest.Mock; set: jest.Mock };
  let service: ToolsService;

  beforeEach(() => {
    jest.clearAllMocks();
    store = new Map();
    cacheManager = {
      get: jest.fn((key: string) => Promise.resolve(store.get(key)?.value)),
      set: jest.fn((key: string, value: unknown, ttl?: number) => {
        store.set(key, { value, ttl });
        return Promise.resolve();
      }),
    };
    service = new ToolsService(cacheManager as never);
  });

  it('should extract image and price from an allowed product page', async () => {
    mockedGet.mockResolvedValueOnce(response(200, PRODUCT_HTML));

    const result = await service.extractImage(PRODUCT);

    expect(result).toEqual({
      imageUrl: `https://cf.shopee.com.br/file/${IMAGE_HASH}`,
      originalPrice: 199900,
      status: 'SUCCESS',
    });
    // Nunca deixa o axios seguir redirects sozinho
    expect(mockedGet).toHaveBeenCalledWith(
      PRODUCT,
      expect.objectContaining({ maxRedirects: 0 }),
    );
  });

  it('should refuse a disallowed URL without making any request', async () => {
    await expect(
      service.extractImage('http://169.254.169.254/latest/meta-data/'),
    ).rejects.toThrow(DisallowedUrlError);
    expect(mockedGet).not.toHaveBeenCalled();
  });

  it('should follow a redirect that stays inside the allowlist', async () => {
    mockedGet
      .mockResolvedValueOnce(
        response(302, '', 'https://shopee.com.br/produto-i.1.2'),
      )
      .mockResolvedValueOnce(response(200, PRODUCT_HTML));

    const result = await service.extractImage('https://s.shopee.com.br/AbC123');

    expect(result.status).toBe('SUCCESS');
    expect(mockedGet).toHaveBeenNthCalledWith(2, PRODUCT, expect.anything());
  });

  it('should stop at a redirect to an internal host and never request it', async () => {
    mockedGet.mockResolvedValueOnce(
      response(302, '', 'http://127.0.0.1:6379/'),
    );

    const result = await service.extractImage('https://s.shopee.com.br/AbC123');

    expect(result.status).toBe('BLOCKED');
    expect(mockedGet).toHaveBeenCalledTimes(1);
    expect(mockedGet).not.toHaveBeenCalledWith(
      expect.stringContaining('127.0.0.1'),
      expect.anything(),
    );
  });

  it('should resolve relative redirects against the current URL', async () => {
    mockedGet
      .mockResolvedValueOnce(response(301, '', '/produto-i.1.2'))
      .mockResolvedValueOnce(response(200, PRODUCT_HTML));

    await service.extractImage('https://shopee.com.br/antigo');

    expect(mockedGet).toHaveBeenNthCalledWith(2, PRODUCT, expect.anything());
  });

  it('should give up after too many redirects', async () => {
    mockedGet.mockResolvedValue(response(302, '', PRODUCT));

    const result = await service.extractImage(PRODUCT);

    expect(result.status).toBe('BLOCKED');
    expect(mockedGet).toHaveBeenCalledTimes(6); // 1 + 5 redirects
  });

  it('should serve repeated links from the cache', async () => {
    mockedGet.mockResolvedValueOnce(response(200, PRODUCT_HTML));

    await service.extractImage(PRODUCT);
    await service.extractImage(PRODUCT);

    expect(mockedGet).toHaveBeenCalledTimes(1);
  });

  it('should cache successes for longer than failures (entries expire)', async () => {
    mockedGet.mockResolvedValueOnce(response(200, PRODUCT_HTML));
    await service.extractImage(PRODUCT);

    mockedGet.mockResolvedValueOnce(response(403));
    await service.extractImage('https://shopee.com.br/bloqueado');

    const [successTtl, failureTtl] = (
      cacheManager.set.mock.calls as Array<[string, unknown, number]>
    ).map(([, , ttl]) => ttl);
    expect(successTtl).toBeGreaterThan(failureTtl);
    expect(failureTtl).toBeGreaterThan(0);
  });
});
