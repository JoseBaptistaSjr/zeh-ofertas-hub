import { plainToInstance } from 'class-transformer';
import {
  IsIn,
  IsNotEmpty,
  IsNotIn,
  IsOptional,
  IsString,
  MinLength,
  ValidateIf,
  validateSync,
} from 'class-validator';

/** Valores de exemplo que nunca podem chegar a um ambiente real. */
const PLACEHOLDER_SECRETS = ['change_me_in_production', 'change_me'];

class EnvironmentVariables {
  @IsOptional()
  @IsIn(['development', 'production', 'test'])
  NODE_ENV?: string;

  @IsString()
  @MinLength(32, {
    message:
      'JWT_SECRET precisa ter pelo menos 32 caracteres (gere com: openssl rand -hex 32)',
  })
  @IsNotIn(PLACEHOLDER_SECRETS, {
    message: 'JWT_SECRET ainda está com o valor de exemplo do .env.example',
  })
  JWT_SECRET: string;

  // App Secret do app da Meta: assina os webhooks do Instagram.
  // Obrigatório em produção; fora dela, sem ele o webhook só recusa tudo.
  @ValidateIf((env: EnvironmentVariables) => env.NODE_ENV === 'production')
  @IsString()
  @IsNotEmpty({
    message:
      'META_APP_SECRET é obrigatório em produção (assinatura dos webhooks)',
  })
  META_APP_SECRET?: string;
}

/**
 * Validação do ambiente no boot (ConfigModule.forRoot({ validate })).
 * Falha cedo, com mensagem clara, em vez de subir com segredo inseguro.
 * Só as variáveis declaradas acima são checadas; as demais passam intactas.
 */
export function validateEnv(
  config: Record<string, unknown>,
): Record<string, unknown> {
  const env = plainToInstance(EnvironmentVariables, config);
  const errors = validateSync(env, { skipMissingProperties: false });

  if (errors.length > 0) {
    const messages = errors.flatMap((error) =>
      Object.values(error.constraints ?? {}),
    );
    throw new Error(
      `Configuração de ambiente inválida:\n- ${messages.join('\n- ')}`,
    );
  }

  return config;
}
