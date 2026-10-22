import { SetMetadata } from '@nestjs/common';
import { UserRole } from '../../modules/users/domain/user-role.enum';

export const ROLES_KEY = 'roles';

/**
 * Papéis aceitos na rota. Sem este decorator, toda rota não pública exige ADMIN
 * (negar por padrão): uma rota nova esquecida nasce fechada.
 */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
