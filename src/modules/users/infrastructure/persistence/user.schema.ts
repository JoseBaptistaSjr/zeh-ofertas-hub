import { EntitySchema } from 'typeorm';
import { User } from '../../domain/user.entity';
import { UserRole } from '../../domain/user-role.enum';

export const UserSchema = new EntitySchema<User>({
  name: 'User',
  tableName: 'users',
  target: User,
  columns: {
    id: {
      type: 'uuid',
      primary: true,
      generated: 'uuid',
    },
    email: {
      type: 'varchar',
      length: 255,
      nullable: false,
      unique: true,
    },
    password: {
      type: 'varchar',
      length: 255,
      nullable: false,
    },
    name: {
      type: 'varchar',
      length: 255,
      name: 'name',
      nullable: true,
    },
    role: {
      type: 'varchar',
      length: 20,
      enum: UserRole,
      nullable: false,
      default: UserRole.USER,
    },
    pushToken: {
      type: 'varchar',
      length: 255,
      name: 'push_token',
      nullable: true,
    },
    createdAt: {
      type: 'timestamp with time zone',
      name: 'created_at',
      createDate: true,
    },
    updatedAt: {
      type: 'timestamp with time zone',
      name: 'updated_at',
      updateDate: true,
    },
  },
});
