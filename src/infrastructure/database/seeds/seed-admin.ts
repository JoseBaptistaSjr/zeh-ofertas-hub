import 'reflect-metadata';
import { DataSource } from 'typeorm';
import * as bcrypt from 'bcrypt';
import * as dotenv from 'dotenv';
import { UserSchema } from '../../../modules/users/infrastructure/persistence/user.schema';

dotenv.config();

const ADMIN_EMAIL = 'admin@zeh.com';
const ADMIN_PASSWORD = 'admin123';

const dataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5432),
  username: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  entities: [UserSchema],
  synchronize: false,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
});

async function seed() {
  await dataSource.initialize();

  const repo = dataSource.getRepository(UserSchema);

  const existing = await repo.findOneBy({ email: ADMIN_EMAIL });
  if (existing) {
    console.log(`Usuário já existe: ${ADMIN_EMAIL} (id: ${existing.id})`);
    await dataSource.destroy();
    return;
  }

  const hashed = await bcrypt.hash(ADMIN_PASSWORD, 10);
  const user = repo.create({ email: ADMIN_EMAIL, password: hashed });
  const saved = await repo.save(user);

  console.log(`Usuário admin criado com sucesso!`);
  console.log(`  id:    ${saved.id}`);
  console.log(`  email: ${saved.email}`);

  await dataSource.destroy();
}

seed().catch((err) => {
  console.error('Erro ao executar seed:', err);
  process.exit(1);
});
