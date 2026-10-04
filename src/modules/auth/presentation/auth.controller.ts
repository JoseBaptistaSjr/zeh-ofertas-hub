import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Patch,
  Post,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../../../shared/decorators/public.decorator';
import { Roles } from '../../../shared/decorators/roles.decorator';
import { UserRole } from '../../users/domain/user-role.enum';
import { AuthService } from '../application/auth.service';
import { LoginDto } from '../application/dto/login.dto';
import { RegisterDto } from '../application/dto/register.dto';
import { UpdatePushTokenDto } from '../application/dto/update-push-token.dto';
import { UsersService } from '../../users/users.service';
import { IAuthenticatedUser } from '../domain/jwt-payload.interface';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly usersService: UsersService,
  ) {}

  @ApiOperation({ summary: 'Login com email e senha' })
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() dto: LoginDto): Promise<{ accessToken: string }> {
    return this.authService.login(dto.email, dto.password);
  }

  @ApiOperation({ summary: 'Registrar novo usuário' })
  @Throttle({ default: { limit: 3, ttl: 60000 } })
  @Public()
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  async register(@Body() dto: RegisterDto): Promise<{ accessToken: string }> {
    return this.authService.register(dto);
  }

  @ApiOperation({ summary: 'Atualizar push token para notificações Expo' })
  @ApiBearerAuth('JWT')
  @Roles(UserRole.USER, UserRole.ADMIN)
  @Patch('push-token')
  @HttpCode(HttpStatus.OK)
  async updatePushToken(
    @Body() dto: UpdatePushTokenDto,
    @Req() req: { user: IAuthenticatedUser },
  ): Promise<{ message: string }> {
    const userId = req.user.userId;
    await this.usersService.updatePushToken(userId, dto.token);
    return { message: 'Push token atualizado' };
  }

  @ApiOperation({ summary: 'Dados do usuário autenticado' })
  @ApiBearerAuth('JWT')
  @Roles(UserRole.USER, UserRole.ADMIN)
  @Get('me')
  @HttpCode(HttpStatus.OK)
  async me(@Req() req: { user: IAuthenticatedUser }): Promise<{
    id: string;
    email: string;
    name: string | null;
    role: UserRole;
  }> {
    const userId = req.user?.userId;
    if (!userId) throw new UnauthorizedException();

    const user = await this.usersService.findById(userId);
    if (!user) throw new NotFoundException('User not found');

    return {
      id: user.id,
      email: user.email,
      name: user.name ?? null,
      role: user.role,
    };
  }
}
