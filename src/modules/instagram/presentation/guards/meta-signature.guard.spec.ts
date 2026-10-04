import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac } from 'crypto';
import { MetaSignatureGuard } from './meta-signature.guard';

describe('MetaSignatureGuard', () => {
  const secret = 'meta-app-secret-for-tests';
  const body = Buffer.from(JSON.stringify({ object: 'instagram', entry: [] }));

  const sign = (raw: Buffer, key = secret) =>
    'sha256=' + createHmac('sha256', key).update(raw).digest('hex');

  function guardWith(appSecret: string | undefined): MetaSignatureGuard {
    const config = { get: jest.fn().mockReturnValue(appSecret ?? '') };
    return new MetaSignatureGuard(config as unknown as ConfigService);
  }

  function contextFor(
    rawBody: Buffer | undefined,
    signature?: string,
  ): ExecutionContext {
    const headers: Record<string, string> = {};
    if (signature !== undefined) headers['x-hub-signature-256'] = signature;
    return {
      switchToHttp: () => ({ getRequest: () => ({ headers, rawBody }) }),
    } as unknown as ExecutionContext;
  }

  it('should accept a body signed with the app secret', () => {
    expect(guardWith(secret).canActivate(contextFor(body, sign(body)))).toBe(
      true,
    );
  });

  it('should reject a request without the signature header', () => {
    expect(() => guardWith(secret).canActivate(contextFor(body))).toThrow(
      UnauthorizedException,
    );
  });

  it('should reject a signature made with another secret', () => {
    expect(() =>
      guardWith(secret).canActivate(
        contextFor(body, sign(body, 'outro-segredo')),
      ),
    ).toThrow(UnauthorizedException);
  });

  it('should reject a body changed after signing', () => {
    const tampered = Buffer.from(
      body.toString().replace('instagram', 'instagran'),
    );
    expect(() =>
      guardWith(secret).canActivate(contextFor(tampered, sign(body))),
    ).toThrow(UnauthorizedException);
  });

  it('should reject a signature with the wrong length without throwing a RangeError', () => {
    expect(() =>
      guardWith(secret).canActivate(contextFor(body, 'sha256=abcd')),
    ).toThrow(UnauthorizedException);
  });

  it('should reject a header without the sha256= prefix', () => {
    const bare = sign(body).replace('sha256=', '');
    expect(() => guardWith(secret).canActivate(contextFor(body, bare))).toThrow(
      UnauthorizedException,
    );
  });

  it('should reject everything when META_APP_SECRET is not configured', () => {
    // Mesmo uma "assinatura" com segredo vazio não pode passar
    expect(() =>
      guardWith(undefined).canActivate(contextFor(body, sign(body, ''))),
    ).toThrow(UnauthorizedException);
  });

  it('should reject when rawBody is unavailable', () => {
    expect(() =>
      guardWith(secret).canActivate(contextFor(undefined, sign(body))),
    ).toThrow(UnauthorizedException);
  });
});
