import 'reflect-metadata';
import { DataSource } from 'typeorm';
import * as dotenv from 'dotenv';
import { faker } from '@faker-js/faker';
import { OfferSchema } from '../../../modules/offers/infrastructure/persistence/offer.schema';
import { UserSchema } from '../../../modules/users/infrastructure/persistence/user.schema';

dotenv.config();

if (process.env.NODE_ENV === 'production') {
  console.error('ABORTADO: seed de ofertas não pode rodar em produção');
  process.exit(1);
}

const STORES = [
  'AMAZON',
  'SHOPEE',
  'MERCADO_LIVRE',
  'MAGALU',
  'OUTROS',
] as const;
const CATEGORIES = [
  'TECH',
  'HOME',
  'SMARTPHONES',
  'AUDIO',
  'BEAUTY',
  'OTHER',
] as const;
const PUBLISH_TARGETS = ['APP_ONLY', 'INSTAGRAM', 'BOTH'] as const;
const COUPON_CODES = ['PROMO10', 'DESC20', 'OFERTA15', 'SUPER25', 'ZEH30'];
const SEED_COUNT = 50;

const dataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5432),
  username: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  entities: [OfferSchema, UserSchema],
  synchronize: false,
  ssl:
    process.env.NODE_ENV === 'production'
      ? { rejectUnauthorized: false }
      : false,
});

function randomFrom<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

async function seed() {
  await dataSource.initialize();
  console.log('Conectado ao banco');

  // Busca o primeiro usuário para FK user_id
  const userResult = await dataSource.query<{ id: string }[]>(
    'SELECT id FROM users LIMIT 1',
  );
  const userId: string | null = userResult.length > 0 ? userResult[0].id : null;

  if (userId) {
    console.log(`Usuário admin encontrado: ${userId}`);
  } else {
    console.warn('Nenhum usuário encontrado — user_id será null nas ofertas');
  }

  // Limpa tabelas em ordem de FK (publish_queue → offers)
  await dataSource.query('DELETE FROM publish_queue');
  console.log('Tabela publish_queue limpa');
  await dataSource.query('DELETE FROM offers');
  console.log('Tabela offers limpa');
  await dataSource.query(`DELETE FROM app_config WHERE key LIKE 'meta_%'`);
  console.log('Entradas meta_* limpas do app_config');

  // Insere 50 ofertas
  for (let i = 1; i <= SEED_COUNT; i++) {
    const originalPrice = faker.number.float({
      min: 50,
      max: 5000,
      fractionDigits: 2,
    });
    const discountedPrice = parseFloat(
      (
        originalPrice *
        faker.number.float({ min: 0.3, max: 0.9, fractionDigits: 4 })
      ).toFixed(2),
    );
    const videoUrl = Math.random() < 0.3 ? 'https://www.w3schools.com/html/mov_bbb.mp4' : null;
    const isFeatured = Math.random() < 0.1;
    const couponCode = Math.random() < 0.3 ? randomFrom(COUPON_CODES) : null;
    const expiresAt =
      Math.random() < 0.5
        ? faker.date.future({ years: 1 }).toISOString()
        : null;
    const description =
      Math.random() < 0.5 ? faker.commerce.productDescription() : null;

    await dataSource.query(
      `INSERT INTO offers (
        title, original_price, discounted_price, link, image_url,
        store, status, category, publish_target, clicks,
        user_id, coupon_code, expires_at, import_batch, published_at,
        description, video_url, is_featured, created_at, updated_at
      ) VALUES (
        $1,  $2,  $3,  $4,  $5,
        $6,  $7,  $8,  $9,  $10,
        $11, $12, $13, $14, $15,
        $16, $17, $18, NOW(), NOW()
      )`,
      [
        faker.commerce.productName(), // $1  title
        originalPrice,                // $2  original_price
        discountedPrice,              // $3  discounted_price
        faker.internet.url(),         // $4  link
        `https://picsum.photos/seed/${i}/400/400`, // $5  image_url
        randomFrom(STORES),           // $6  store
        'ACTIVE',                     // $7  status
        randomFrom(CATEGORIES),       // $8  category
        randomFrom(PUBLISH_TARGETS),  // $9  publish_target
        0,                            // $10 clicks
        userId,                       // $11 user_id
        couponCode,                   // $12 coupon_code
        expiresAt,                    // $13 expires_at
        null,                         // $14 import_batch
        null,                         // $15 published_at
        description,                  // $16 description
        videoUrl,                     // $17 video_url
        isFeatured,                   // $18 is_featured
      ],
    );
  }

  console.log(`${SEED_COUNT} ofertas inseridas`);
  console.log('Seed concluído');
}

seed()
  .catch((err) => {
    console.error('Erro ao executar seed:', err);
    process.exit(1);
  })
  .finally(() => {
    dataSource.destroy();
  });
