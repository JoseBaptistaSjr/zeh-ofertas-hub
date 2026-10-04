import { validateEnv } from './env.validation';

describe('validateEnv', () => {
  const strongSecret = 'a'.repeat(64);

  it('should accept a strong JWT_SECRET and keep other variables untouched', () => {
    const config = { JWT_SECRET: strongSecret, DB_HOST: 'localhost' };
    expect(validateEnv(config)).toBe(config);
  });

  it('should reject a missing JWT_SECRET', () => {
    expect(() => validateEnv({})).toThrow(/JWT_SECRET/);
  });

  it('should reject a short JWT_SECRET', () => {
    expect(() => validateEnv({ JWT_SECRET: 'curto' })).toThrow(/32 caracteres/);
  });

  it('should reject the .env.example placeholder', () => {
    expect(() =>
      validateEnv({ JWT_SECRET: 'change_me_in_production' }),
    ).toThrow(/valor de exemplo|32 caracteres/);
  });

  it('should reject an unknown NODE_ENV', () => {
    expect(() =>
      validateEnv({ JWT_SECRET: strongSecret, NODE_ENV: 'prod' }),
    ).toThrow(/NODE_ENV/);
  });
});
