import type { ConfigService } from '@nestjs/config';

/**
 * Lançado ao usar uma integração externa (Instagram, R2, Shopee, Make...)
 * que não está configurada neste ambiente. Permite rodar a API em modo demo,
 * sem nenhuma key real: a integração fica desligada e quem tenta usá-la
 * recebe 503 com a lista de variáveis que faltam (IntegrationDisabledFilter).
 */
export class IntegrationDisabledError extends Error {
  constructor(
    readonly integration: string,
    readonly missingEnv: readonly string[],
  ) {
    super(
      `Integração ${integration} desligada neste ambiente. Defina no .env: ${missingEnv.join(', ')}`,
    );
    this.name = 'IntegrationDisabledError';
  }
}

/** Variáveis da lista que estão ausentes ou vazias. */
export function findMissingEnv(
  config: ConfigService,
  keys: readonly string[],
): string[] {
  return keys.filter((key) => !config.get<string>(key)?.trim());
}
