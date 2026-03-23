import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { User } from './domain/user.entity';
import { UserSchema } from './infrastructure/persistence/user.schema';

@Injectable()
export class UsersService {
  constructor(private readonly dataSource: DataSource) {}

  async findByEmail(email: string): Promise<User | null> {
    return this.dataSource.getRepository(UserSchema).findOneBy({ email });
  }
}
