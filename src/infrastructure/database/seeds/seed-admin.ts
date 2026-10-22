import 'reflect-metadata';
import { DataSource } from 'typeorm';
import * as bcrypt from 'bcrypt';
import * as dotenv from 'dotenv';
import { UserSchema } from '../../../modules/users/infrastructure/persistence/user.schema';
import { UserRole } from '../../../modules/users/domain/user-role.enum';

dotenv.config();

// Credenciais vêm do .env — nunca do código, que é público.
const MIN_PASSWORD_LENGTH = 12;

function readAdminCredentials(): { email: string; password: string } {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password) {
    console.error(
      'Defina ADMIN_EMAIL e ADMIN_PASSWORD no .env antes de rodar o seed.',
    );
    process.exit(1);
  }

  if (password.length < MIN_PASSWORD_LENGTH) {
    console.error(
      `ADMIN_PASSWORD precisa ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`,
    );
    process.exit(1);
  }

  return { email, password };
}

const { email: ADMIN_EMAIL, password: ADMIN_PASSWORD } = readAdminCredentials();

const dataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5432),
  username: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  entities: [UserSchema],
  synchronize: false,
  ssl:
    process.env.NODE_ENV === 'production'
      ? { rejectUnauthorized: false }
      : false,
});

async function seed() {
  await dataSource.initialize();

  const repo = dataSource.getRepository(UserSchema);

  // Idempotente: se a conta já existe, só garante o papel ADMIN (a senha não muda).
  const existing = await repo.findOneBy({ email: ADMIN_EMAIL });
  if (existing) {
    if (existing.role !== UserRole.ADMIN) {
      await repo.update({ id: existing.id }, { role: UserRole.ADMIN });
      console.log(
        `Usuário promovido a ADMIN: ${ADMIN_EMAIL} (id: ${existing.id})`,
      );
    } else {
      console.log(`Admin já existe: ${ADMIN_EMAIL} (id: ${existing.id})`);
    }
    await dataSource.destroy();
    return;
  }

  const hashed = await bcrypt.hash(ADMIN_PASSWORD, 10);
  const user = repo.create({
    email: ADMIN_EMAIL,
    password: hashed,
    role: UserRole.ADMIN,
  });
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
