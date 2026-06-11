import { ConfigService } from '@nestjs/config';

/**
 * Fonte única do segredo JWT. Em produção a aplicação se recusa a subir sem
 * JWT_SECRET — o fallback de desenvolvimento é público (está no .env.example)
 * e permitiria forjar tokens.
 */
export function getJwtSecret(configService: ConfigService): string {
  const secret = configService.get<string>('JWT_SECRET');
  if (secret) {
    return secret;
  }
  if (configService.get<string>('NODE_ENV') === 'production') {
    throw new Error('JWT_SECRET é obrigatório em produção. Defina a variável de ambiente.');
  }
  return 'taskflow-dev-secret-change-me';
}
