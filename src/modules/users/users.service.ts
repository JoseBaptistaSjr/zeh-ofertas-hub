import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { User } from './domain/user.entity';
import { UserSchema } from './infrastructure/persistence/user.schema';
import { UserRole } from './domain/user-role.enum';

@Injectable()
export class UsersService {
  constructor(private readonly dataSource: DataSource) {}

  async findByEmail(email: string): Promise<User | null> {
    return this.dataSource.getRepository(UserSchema).findOneBy({ email });
  }

  async findById(id: string): Promise<User | null> {
    return this.dataSource.getRepository(UserSchema).findOneBy({ id });
  }

  async updatePushToken(userId: string, pushToken: string): Promise<void> {
    const repo = this.dataSource.getRepository(UserSchema);
    await repo.update({ id: userId }, { pushToken });
  }

  async create(data: {
    email: string;
    password: string;
    name?: string | null;
    role?: UserRole;
  }): Promise<User> {
    const repo = this.dataSource.getRepository(UserSchema);
    const user = await repo.save({
      email: data.email,
      password: data.password,
      name: data.name,
      role: data.role ?? UserRole.USER,
    });
    return user;
  }
}
