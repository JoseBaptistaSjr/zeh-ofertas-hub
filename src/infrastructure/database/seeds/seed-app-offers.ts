import 'reflect-metadata';
import { DataSource } from 'typeorm';
import * as dotenv from 'dotenv';
import { OfferSchema } from '../../../modules/offers/infrastructure/persistence/offer.schema';
import { UserSchema } from '../../../modules/users/infrastructure/persistence/user.schema';

dotenv.config();

if (process.env.NODE_ENV === 'production') {
  console.error('ABORTADO: seed de ofertas não pode rodar em produção');
  process.exit(1);
}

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

const appOffers = [
  // ── TECH (6) ──
  {
    title: 'MacBook Air M3 15" 16GB 512GB Meia-Noite',
    description:
      'Notebook Apple com chip M3, tela Liquid Retina 15.3", 16GB RAM unificada, SSD 512GB. Até 18h de bateria. Fanless.',
    originalPrice: 14999.0,
    discountedPrice: 11499.0,
    link: 'https://shopee.com.br/product/app/001',
    imageUrl:
      'https://images.unsplash.com/photo-1611186871348-b1ce696e52c9?w=600&h=600&fit=crop',
    store: 'AMAZON',
    category: 'TECH',
    publishTarget: 'BOTH',
    isFeatured: true,
  },
  {
    title: 'iPad Air M2 11" 128GB Wi-Fi Azul',
    description:
      'Tablet Apple com chip M2, tela Liquid Retina 11", Touch ID, câmera 12MP, suporte Apple Pencil Pro.',
    originalPrice: 5999.0,
    discountedPrice: 4799.0,
    link: 'https://shopee.com.br/product/app/002',
    imageUrl:
      'https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?w=600&h=600&fit=crop',
    store: 'SHOPEE',
    category: 'TECH',
    publishTarget: 'APP_ONLY',
    isFeatured: true,
  },
  {
    title: 'Monitor Samsung Odyssey G5 34" Ultrawide 165Hz',
    description:
      'Monitor curvo 34" WQHD 3440x1440, VA 165Hz, 1ms, FreeSync Premium, HDR10, eye saver.',
    originalPrice: 3299.0,
    discountedPrice: 2399.0,
    link: 'https://shopee.com.br/product/app/003',
    imageUrl:
      'https://images.unsplash.com/photo-1593640408182-31c70c8268f5?w=600&h=600&fit=crop',
    store: 'AMAZON',
    category: 'TECH',
    publishTarget: 'APP_ONLY',
    isFeatured: false,
  },
  {
    title: 'SSD Samsung 990 Pro 2TB NVMe PCIe 4.0',
    description:
      'SSD interno M.2, leitura 7450MB/s, escrita 6900MB/s, ideal para PS5 e PC gamer.',
    originalPrice: 1299.0,
    discountedPrice: 899.0,
    link: 'https://shopee.com.br/product/app/004',
    imageUrl:
      'https://images.unsplash.com/photo-1597872200969-2b65d56bd16b?w=600&h=600&fit=crop',
    store: 'MERCADO_LIVRE',
    category: 'TECH',
    publishTarget: 'APP_ONLY',
    isFeatured: false,
  },
  {
    title: 'Placa de Vídeo RTX 4060 Ti 8GB Gigabyte Eagle',
    description:
      'GPU NVIDIA GeForce RTX 4060 Ti, 8GB GDDR6, ray tracing, DLSS 3, ideal para 1080p/1440p.',
    originalPrice: 2999.0,
    discountedPrice: 2299.0,
    link: 'https://shopee.com.br/product/app/005',
    imageUrl:
      'https://images.unsplash.com/photo-1591488320449-011701bb6704?w=600&h=600&fit=crop',
    store: 'SHOPEE',
    category: 'TECH',
    publishTarget: 'APP_ONLY',
    isFeatured: false,
  },
  {
    title: 'Kindle Paperwhite 16GB 6.8" Signature Edition',
    description:
      'E-reader com tela 6.8" antirreflexo 300ppi, iluminação ajustável, USB-C, à prova d\'água IPX8.',
    originalPrice: 849.0,
    discountedPrice: 599.0,
    link: 'https://shopee.com.br/product/app/006',
    imageUrl:
      'https://images.unsplash.com/photo-1611532736597-de2d4265fba3?w=600&h=600&fit=crop',
    store: 'AMAZON',
    category: 'TECH',
    publishTarget: 'BOTH',
    isFeatured: false,
  },

  // ── SMARTPHONES (5) ──
  {
    title: 'iPhone 16 Pro Max 256GB Titânio Desert',
    description:
      'Apple A18 Pro, câmera 48MP com zoom óptico 5x, tela Super Retina XDR 6.9", USB-C.',
    originalPrice: 12499.0,
    discountedPrice: 9999.0,
    link: 'https://shopee.com.br/product/app/007',
    imageUrl:
      'https://images.unsplash.com/photo-1695048133142-1a20484d2569?w=600&h=600&fit=crop',
    store: 'SHOPEE',
    category: 'SMARTPHONES',
    publishTarget: 'BOTH',
    isFeatured: true,
  },
  {
    title: 'Samsung Galaxy Z Flip5 256GB Lavanda',
    description:
      'Smartphone dobrável, tela FlexWindow 3.4", câmera 12MP, Snapdragon 8 Gen 2, IPX8.',
    originalPrice: 6999.0,
    discountedPrice: 4499.0,
    link: 'https://shopee.com.br/product/app/008',
    imageUrl:
      'https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?w=600&h=600&fit=crop',
    store: 'AMAZON',
    category: 'SMARTPHONES',
    publishTarget: 'APP_ONLY',
    isFeatured: false,
  },
  {
    title: 'Google Pixel 8 Pro 128GB Obsidian',
    description:
      'Tensor G3, câmera 50MP com Magic Eraser, 7 anos de atualizações, Android puro.',
    originalPrice: 5499.0,
    discountedPrice: 3999.0,
    link: 'https://shopee.com.br/product/app/009',
    imageUrl:
      'https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=600&h=600&fit=crop',
    store: 'MERCADO_LIVRE',
    category: 'SMARTPHONES',
    publishTarget: 'APP_ONLY',
    isFeatured: false,
  },
  {
    title: 'Xiaomi 14 Ultra 512GB Preto',
    description:
      'Câmera Leica 50MP, Snapdragon 8 Gen 3, tela LTPO AMOLED 120Hz, carregamento 90W.',
    originalPrice: 7999.0,
    discountedPrice: 5999.0,
    link: 'https://shopee.com.br/product/app/010',
    imageUrl:
      'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=600&h=600&fit=crop',
    store: 'SHOPEE',
    category: 'SMARTPHONES',
    publishTarget: 'APP_ONLY',
    isFeatured: false,
  },
  {
    title: 'Samsung Galaxy A55 5G 128GB Azul Gelo',
    description:
      'Exynos 1480, tela Super AMOLED 120Hz, câmera 50MP OIS, IP67, bateria 5000mAh.',
    originalPrice: 2299.0,
    discountedPrice: 1599.0,
    link: 'https://shopee.com.br/product/app/011',
    imageUrl:
      'https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?w=600&h=600&fit=crop',
    store: 'SHOPEE',
    category: 'SMARTPHONES',
    publishTarget: 'BOTH',
    isFeatured: false,
  },

  // ── AUDIO (4) ──
  {
    title: 'AirPods Max USB-C Estelar',
    description:
      'Headphone over-ear Apple com ANC, áudio espacial personalizado, H2, 20h bateria, USB-C.',
    originalPrice: 4999.0,
    discountedPrice: 3999.0,
    link: 'https://shopee.com.br/product/app/012',
    imageUrl:
      'https://images.unsplash.com/photo-1618366712010-f4ae9c647dcb?w=600&h=600&fit=crop',
    store: 'AMAZON',
    category: 'AUDIO',
    publishTarget: 'APP_ONLY',
    isFeatured: false,
  },
  {
    title: 'JBL Flip 6 Bluetooth Vermelha',
    description:
      'Caixa portátil 30W, IP67, PartyBoost, 12h de bateria, driver oval para graves potentes.',
    originalPrice: 799.0,
    discountedPrice: 549.0,
    link: 'https://shopee.com.br/product/app/013',
    imageUrl:
      'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=600&h=600&fit=crop',
    store: 'SHOPEE',
    category: 'AUDIO',
    publishTarget: 'BOTH',
    isFeatured: false,
  },
  {
    title: 'Galaxy Buds3 Pro com ANC Adaptativo',
    description:
      'Fones TWS, ANC inteligente, áudio 360, codec SSC HiFi, IP57, 7h + 23h no estojo.',
    originalPrice: 1499.0,
    discountedPrice: 999.0,
    link: 'https://shopee.com.br/product/app/014',
    imageUrl:
      'https://images.unsplash.com/photo-1606220588913-b3aacb4d2f46?w=600&h=600&fit=crop',
    store: 'MERCADO_LIVRE',
    category: 'AUDIO',
    publishTarget: 'APP_ONLY',
    isFeatured: false,
  },
  {
    title: 'Marshall Stanmore III Bluetooth Marrom',
    description:
      'Caixa de som premium 80W, design icônico, Dynamic Loudness, Bluetooth 5.2, entrada P2.',
    originalPrice: 3299.0,
    discountedPrice: 2499.0,
    link: 'https://shopee.com.br/product/app/015',
    imageUrl:
      'https://images.unsplash.com/photo-1545454675-3531b543be5d?w=600&h=600&fit=crop',
    store: 'AMAZON',
    category: 'AUDIO',
    publishTarget: 'BOTH',
    isFeatured: false,
  },

  // ── HOME (5) ──
  {
    title: 'Robô Aspirador Roomba j7+ com Autoesvaziamento',
    description:
      'Navegação PrecisionVision, desvia de obstáculos, autoesvaziamento, mapeamento inteligente, Wi-Fi.',
    originalPrice: 4999.0,
    discountedPrice: 3499.0,
    link: 'https://shopee.com.br/product/app/016',
    imageUrl:
      'https://images.unsplash.com/photo-1558618666-fcd25c85f82e?w=600&h=600&fit=crop',
    store: 'AMAZON',
    category: 'HOME',
    publishTarget: 'APP_ONLY',
    isFeatured: false,
  },
  {
    title: 'Panela Elétrica de Pressão Ninja Foodi 6L',
    description:
      '14 funções: pressão, air fryer, grelha, vapor. Tampa articulada, cesto crocante incluso.',
    originalPrice: 1299.0,
    discountedPrice: 899.0,
    link: 'https://shopee.com.br/product/app/017',
    imageUrl:
      'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=600&h=600&fit=crop',
    store: 'SHOPEE',
    category: 'HOME',
    publishTarget: 'BOTH',
    isFeatured: false,
  },
  {
    title: 'Purificador de Água Electrolux PE12B Branco',
    description:
      'Água gelada e natural, 3 estágios de filtragem, painel touch, compressor, bivolt.',
    originalPrice: 1199.0,
    discountedPrice: 849.0,
    link: 'https://shopee.com.br/product/app/018',
    imageUrl:
      'https://images.unsplash.com/photo-1585687433013-1554afc6f4e5?w=600&h=600&fit=crop',
    store: 'MERCADO_LIVRE',
    category: 'HOME',
    publishTarget: 'APP_ONLY',
    isFeatured: false,
  },
  {
    title: 'Kit Smart Home Alexa: Echo Show 5 + 2 Lâmpadas',
    description:
      'Echo Show 5 3ª geração com tela 5.5" + 2 lâmpadas inteligentes Wi-Fi RGB controláveis por voz.',
    originalPrice: 799.0,
    discountedPrice: 499.0,
    link: 'https://shopee.com.br/product/app/019',
    imageUrl:
      'https://images.unsplash.com/photo-1558089687-f282ffcbc126?w=600&h=600&fit=crop',
    store: 'AMAZON',
    category: 'HOME',
    publishTarget: 'BOTH',
    isFeatured: false,
  },
  {
    title: 'Ventilador Torre Arno Ultra Silence Force',
    description:
      'Ventilador coluna 40cm, 3 velocidades, modo silencioso 40dB, timer 7.5h, oscilação 90°.',
    originalPrice: 499.0,
    discountedPrice: 329.0,
    link: 'https://shopee.com.br/product/app/020',
    imageUrl:
      'https://images.unsplash.com/photo-1581783898382-80f11908fb8f?w=600&h=600&fit=crop',
    store: 'SHOPEE',
    category: 'HOME',
    publishTarget: 'APP_ONLY',
    isFeatured: false,
  },

  // ── BEAUTY (5) ──
  {
    title: 'Secador Dyson Supersonic HD15 Fúcsia/Níquel',
    description:
      'Motor digital V9, controle inteligente de calor, 5 acessórios magnéticos, antiestático.',
    originalPrice: 2999.0,
    discountedPrice: 2399.0,
    link: 'https://shopee.com.br/product/app/021',
    imageUrl:
      'https://images.unsplash.com/photo-1522338242992-e1a54571a9f7?w=600&h=600&fit=crop',
    store: 'SHOPEE',
    category: 'BEAUTY',
    publishTarget: 'BOTH',
    isFeatured: false,
  },
  {
    title: 'Kit Skincare The Ordinary Rotina Completa',
    description:
      'Niacinamide 10%, Ácido Hialurônico, Retinol 0.5%, esfoliante AHA/BHA, hidratante — 5 produtos.',
    originalPrice: 399.0,
    discountedPrice: 259.0,
    link: 'https://shopee.com.br/product/app/022',
    imageUrl:
      'https://images.unsplash.com/photo-1556228578-0d85b1a4d571?w=600&h=600&fit=crop',
    store: 'SHOPEE',
    category: 'BEAUTY',
    publishTarget: 'APP_ONLY',
    isFeatured: false,
  },
  {
    title: 'Perfume Sauvage Dior EDT 100ml',
    description:
      'Eau de Toilette masculino, notas de bergamota calabresa e ambroxan. Frasco 100ml.',
    originalPrice: 699.0,
    discountedPrice: 529.0,
    link: 'https://shopee.com.br/product/app/023',
    imageUrl:
      'https://images.unsplash.com/photo-1541643600914-78b084683601?w=600&h=600&fit=crop',
    store: 'MERCADO_LIVRE',
    category: 'BEAUTY',
    publishTarget: 'BOTH',
    isFeatured: false,
  },
  {
    title: 'Chapinha Babyliss Pro Nano Titanium 450°F',
    description:
      'Prancha profissional placas titanium 1.25", temperatura até 230°C, bivolt, cabo giratório.',
    originalPrice: 599.0,
    discountedPrice: 379.0,
    link: 'https://shopee.com.br/product/app/024',
    imageUrl:
      'https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=600&h=600&fit=crop',
    store: 'AMAZON',
    category: 'BEAUTY',
    publishTarget: 'APP_ONLY',
    isFeatured: false,
  },
  {
    title: 'Massageador Facial Gua Sha Quartzo Rosa + Roller',
    description:
      'Kit pedra Gua Sha + rolo de quartzo rosa natural, anti-inchaço, estimula circulação.',
    originalPrice: 129.0,
    discountedPrice: 69.0,
    link: 'https://shopee.com.br/product/app/025',
    imageUrl:
      'https://images.unsplash.com/photo-1616394584738-fc6e612e71b9?w=600&h=600&fit=crop',
    store: 'SHOPEE',
    category: 'BEAUTY',
    publishTarget: 'APP_ONLY',
    isFeatured: false,
  },
];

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

  let inserted = 0;
  let skipped = 0;

  for (const offer of appOffers) {
    // Idempotência: verifica se já existe pelo título
    const existing = await dataSource.query<{ id: string }[]>(
      'SELECT id FROM offers WHERE title = $1 LIMIT 1',
      [offer.title],
    );

    if (existing.length > 0) {
      console.log(`  [skip] ${offer.title}`);
      skipped++;
      continue;
    }

    await dataSource.query(
      `INSERT INTO offers (
        title, description, original_price, discounted_price, link, image_url,
        store, category, status, publish_target, is_featured,
        video_url, clicks, user_id, coupon_code, expires_at, import_batch,
        published_at, created_at, updated_at
      ) VALUES (
        $1,  $2,  $3,  $4,  $5,  $6,
        $7,  $8,  $9,  $10, $11,
        $12, $13, $14, $15, $16, $17,
        $18, NOW(), NOW()
      )`,
      [
        offer.title, // $1  title
        offer.description, // $2  description
        offer.originalPrice, // $3  original_price
        offer.discountedPrice, // $4  discounted_price
        offer.link, // $5  link
        offer.imageUrl, // $6  image_url
        offer.store, // $7  store
        offer.category, // $8  category
        'ACTIVE', // $9  status
        offer.publishTarget, // $10 publish_target
        offer.isFeatured, // $11 is_featured
        null, // $12 video_url
        0, // $13 clicks
        userId, // $14 user_id
        null, // $15 coupon_code
        null, // $16 expires_at
        null, // $17 import_batch
        null, // $18 published_at
      ],
    );

    console.log(`  [ok]   ${offer.title}`);
    inserted++;
  }

  console.log(`\n${inserted} ofertas inseridas, ${skipped} já existiam.`);
  console.log('Seed concluído');
}

seed()
  .catch((err) => {
    console.error('Erro ao executar seed:', err);
    process.exit(1);
  })
  .finally(() => {
    void dataSource.destroy();
  });
