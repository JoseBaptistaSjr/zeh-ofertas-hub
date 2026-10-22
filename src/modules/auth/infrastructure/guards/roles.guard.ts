import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../../../../shared/decorators/public.decorator';
import { ROLES_KEY } from '../../../../shared/decorators/roles.decorator';
import { UserRole } from '../../../users/domain/user-role.enum';
import { IAuthenticatedUser } from '../../domain/jwt-payload.interface';

const DEFAULT_ROLES: readonly UserRole[] = [UserRole.ADMIN];

/**
 * Autorização por papel. Roda DEPOIS do JwtAuthGuard (ordem dos APP_GUARD),
 * usando o `request.user` cujo papel foi lido do banco pelo JwtStrategy.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const targets = [context.getHandler(), context.getClass()];

    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets)) {
      return true;
    }

    const required =
      this.reflector.getAllAndOverride<UserRole[] | undefined>(
        ROLES_KEY,
        targets,
      ) ?? DEFAULT_ROLES;

    const user = context
      .switchToHttp()
      .getRequest<{ user?: IAuthenticatedUser }>().user;

    if (!user || !required.includes(user.role)) {
      throw new ForbiddenException('Acesso negado para o seu perfil');
    }

    return true;
  }
}
