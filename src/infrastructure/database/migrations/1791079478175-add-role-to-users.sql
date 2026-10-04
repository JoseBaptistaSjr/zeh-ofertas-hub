-- Papel do usuário para autorização (USER | ADMIN).
-- Contas existentes nascem USER; promova o admin manualmente ou via npm run seed:admin.
ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR(20) NOT NULL DEFAULT 'USER';
