import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtStrategy } from './jwt.strategy';
import { UsersService } from '../../../users/users.service';
import { UserRole } from '../../../users/domain/user-role.enum';

describe('JwtStrategy', () => {
  const mockUsersService = { findById: jest.fn() };
  const config = { getOrThrow: jest.fn().mockReturnValue('x'.repeat(32)) };

  let strategy: JwtStrategy;

  beforeEach(() => {
    jest.clearAllMocks();
    strategy = new JwtStrategy(
      config as unknown as ConfigService,
      mockUsersService as unknown as UsersService,
    );
  });

  it('should take the role from the database, not from the token', async () => {
    mockUsersService.findById.mockResolvedValue({
      id: 'u1',
      email: 'user@zeh.com',
      role: UserRole.USER,
    });

    // Token forjado/antigo dizendo ADMIN: o papel do banco prevalece
    const result = await strategy.validate({
      sub: 'u1',
      email: 'user@zeh.com',
      role: UserRole.ADMIN,
    });

    expect(result).toEqual({
      userId: 'u1',
      email: 'user@zeh.com',
      role: UserRole.USER,
    });
    expect(mockUsersService.findById).toHaveBeenCalledWith('u1');
  });

  it('should accept tokens issued before the role claim existed', async () => {
    mockUsersService.findById.mockResolvedValue({
      id: 'a1',
      email: 'admin@zeh.com',
      role: UserRole.ADMIN,
    });

    const result = await strategy.validate({
      sub: 'a1',
      email: 'admin@zeh.com',
    });

    expect(result.role).toBe(UserRole.ADMIN);
  });

  it('should reject a valid token whose user no longer exists', async () => {
    mockUsersService.findById.mockResolvedValue(null);

    await expect(
      strategy.validate({ sub: 'gone', email: 'gone@zeh.com' }),
    ).rejects.toThrow(UnauthorizedException);
  });
});
