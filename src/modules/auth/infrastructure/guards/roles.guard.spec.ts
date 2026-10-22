import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard';
import { IS_PUBLIC_KEY } from '../../../../shared/decorators/public.decorator';
import { ROLES_KEY } from '../../../../shared/decorators/roles.decorator';
import { UserRole } from '../../../users/domain/user-role.enum';
import { IAuthenticatedUser } from '../../domain/jwt-payload.interface';

describe('RolesGuard', () => {
  let guard: RolesGuard;
  let reflector: Reflector;

  // Monta um ExecutionContext mínimo com metadata simulada via Reflector
  function contextFor(user?: IAuthenticatedUser): ExecutionContext {
    return {
      getHandler: () => function handler() {},
      getClass: () => class Controller {},
      switchToHttp: () => ({ getRequest: () => ({ user }) }),
    } as unknown as ExecutionContext;
  }

  function withMetadata(meta: {
    isPublic?: boolean;
    roles?: UserRole[];
  }): void {
    jest
      .spyOn(reflector, 'getAllAndOverride')
      .mockImplementation((key: unknown) => {
        if (key === IS_PUBLIC_KEY) return meta.isPublic;
        if (key === ROLES_KEY) return meta.roles;
        return undefined;
      });
  }

  const admin: IAuthenticatedUser = {
    userId: 'a1',
    email: 'admin@zeh.com',
    role: UserRole.ADMIN,
  };
  const user: IAuthenticatedUser = {
    userId: 'u1',
    email: 'user@zeh.com',
    role: UserRole.USER,
  };

  beforeEach(() => {
    reflector = new Reflector();
    guard = new RolesGuard(reflector);
  });

  it('should allow public routes even without a user', () => {
    withMetadata({ isPublic: true });
    expect(guard.canActivate(contextFor(undefined))).toBe(true);
  });

  describe('without @Roles (deny by default → ADMIN only)', () => {
    it('should allow ADMIN', () => {
      withMetadata({});
      expect(guard.canActivate(contextFor(admin))).toBe(true);
    });

    it('should reject USER with 403', () => {
      withMetadata({});
      expect(() => guard.canActivate(contextFor(user))).toThrow(
        ForbiddenException,
      );
    });
  });

  describe('with @Roles(USER, ADMIN)', () => {
    const roles = [UserRole.USER, UserRole.ADMIN];

    it('should allow USER', () => {
      withMetadata({ roles });
      expect(guard.canActivate(contextFor(user))).toBe(true);
    });

    it('should allow ADMIN', () => {
      withMetadata({ roles });
      expect(guard.canActivate(contextFor(admin))).toBe(true);
    });
  });

  it('should reject when request.user is missing on a protected route', () => {
    withMetadata({ roles: [UserRole.USER] });
    expect(() => guard.canActivate(contextFor(undefined))).toThrow(
      ForbiddenException,
    );
  });
});
