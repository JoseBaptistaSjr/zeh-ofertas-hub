import { UserRole } from '../../users/domain/user-role.enum';

export interface IJwtPayload {
  sub: string;
  email: string;
  /** Informativo para clientes (ex.: dashboard). A autorização usa o papel lido do banco. */
  role?: UserRole;
}

/** Usuário anexado em `request.user` após a validação do JWT. */
export interface IAuthenticatedUser {
  userId: string;
  email: string;
  role: UserRole;
}
