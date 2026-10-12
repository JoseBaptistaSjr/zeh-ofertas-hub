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

const offers = [
  // ── TECH (5) ──
  {
    title: 'MacBook Air M2 13" 8GB 256GB Cinza-Espacial',
    description:
      'Notebook Apple com chip M2, tela Liquid Retina 13.6", 8GB RAM, SSD 256GB. Até 18h de bateria.',
    originalPrice: 8499.0,
    discountedPrice: 6899.0,
    link: 'https://shopee.com.br/product/123/456',
    imageUrl:
      'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=600&h=600&fit=crop',
    store: 'SHOPEE',
    category: 'TECH',
    status: 'ACTIVE',
    publishTarget: 'BOTH',
    isFeatured: true,
  },
  {
    title: 'Monitor Gamer LG UltraGear 27" 144Hz IPS 1ms',
    description:
      'Monitor 27 polegadas Full HD, painel IPS, 144Hz, tempo de resposta 1ms, HDR10, AMD FreeSync.',
    originalPrice: 1899.0,
    discountedPrice: 1299.0,
    link: 'https://shopee.com.br/product/123/789',
    imageUrl:
      'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=600&h=600&fit=crop',
    store: 'AMAZON',
    category: 'TECH',
    status: 'ACTIVE',
    publishTarget: 'BOTH',
    isFeatured: true,
  },
  {
    title: 'Teclado Mecânico Logitech G Pro X TKL RGB',
    description:
      'Teclado mecânico sem fio com switches GX, iluminação RGB, design compacto TKL, bateria de 50h.',
    originalPrice: 899.0,
    discountedPrice: 649.0,
    link: 'https://shopee.com.br/product/123/101',
    imageUrl:
      'https://images.unsplash.com/photo-1618384887929-16ec33fab9ef?w=600&h=600&fit=crop',
    store: 'MERCADO_LIVRE',
    category: 'TECH',
    status: 'ACTIVE',
    publishTarget: 'APP_ONLY',
    isFeatured: false,
  },
  {
    title: 'Mouse Gamer Razer DeathAdder V3 HyperSpeed',
    description:
      'Mouse sem fio ultraleve 55g, sensor Focus Pro 30K, autonomia de 235h, ergonômico.',
    originalPrice: 699.0,
    discountedPrice: 489.0,
    link: 'https://shopee.com.br/product/123/102',
    imageUrl:
      'https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?w=600&h=600&fit=crop',
    store: 'AMAZON',
    category: 'TECH',
    status: 'ACTIVE',
    publishTarget: 'BOTH',
    isFeatured: false,
  },
  {
    title: 'Webcam Logitech Brio 4K Ultra HD com HDR',
    description:
      'Webcam profissional 4K com HDR, autofoco, zoom 5x, microfone duplo com redução de ruído.',
    originalPrice: 599.0,
    discountedPrice: 399.0,
    link: 'https://shopee.com.br/product/123/103',
    imageUrl:
      'https://images.unsplash.com/photo-1587826080692-f439cd0b70da?w=600&h=600&fit=crop',
    store: 'SHOPEE',
    category: 'TECH',
    status: 'ACTIVE',
    publishTarget: 'APP_ONLY',
    isFeatured: false,
  },

  // ── SMARTPHONES (4) ──
  {
    title: 'iPhone 15 Pro 256GB Titânio Natural',
    description:
      'Apple iPhone 15 Pro com chip A17 Pro, câmera 48MP, Dynamic Island, USB-C, titânio.',
    originalPrice: 9499.0,
    discountedPrice: 7299.0,
    link: 'https://shopee.com.br/product/456/101',
    imageUrl:
      'https://images.unsplash.com/photo-1695048133142-1a20484d2569?w=600&h=600&fit=crop',
    store: 'SHOPEE',
    category: 'SMARTPHONES',
    status: 'ACTIVE',
    publishTarget: 'BOTH',
    isFeatured: true,
  },
  {
    title: 'Samsung Galaxy S24 Ultra 512GB Preto',
    description:
      'Galaxy AI, câmera 200MP, S Pen integrada, tela Dynamic AMOLED 6.8", Snapdragon 8 Gen 3.',
    originalPrice: 8799.0,
    discountedPrice: 6499.0,
    link: 'https://shopee.com.br/product/456/102',
    imageUrl:
      'https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?w=600&h=600&fit=crop',
    store: 'AMAZON',
    category: 'SMARTPHONES',
    status: 'ACTIVE',
    publishTarget: 'BOTH',
    isFeatured: false,
  },
  {
    title: 'Xiaomi Redmi Note 13 Pro 256GB Preto',
    description:
      'Câmera 200MP, tela AMOLED 120Hz, carregamento turbo 67W, 8GB RAM, Snapdragon 7s Gen 2.',
    originalPrice: 2199.0,
    discountedPrice: 1499.0,
    link: 'https://shopee.com.br/product/456/103',
    imageUrl:
      'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=600&h=600&fit=crop',
    store: 'SHOPEE',
    category: 'SMARTPHONES',
    status: 'ACTIVE',
    publishTarget: 'APP_ONLY',
    isFeatured: false,
  },
  {
    title: 'Motorola Edge 40 Neo 256GB Verde',
    description:
      'Tela pOLED 144Hz, câmera 50MP com OIS, 5G, carregamento 68W TurboPower, IP68.',
    originalPrice: 2499.0,
    discountedPrice: 1799.0,
    link: 'https://shopee.com.br/product/456/104',
    imageUrl:
      'https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=600&h=600&fit=crop',
    store: 'MERCADO_LIVRE',
    category: 'SMARTPHONES',
    status: 'ACTIVE',
    publishTarget: 'BOTH',
    isFeatured: false,
  },

  // ── AUDIO (4) ──
  {
    title: 'AirPods Pro 2ª Geração com USB-C',
    description:
      'Apple AirPods Pro com cancelamento ativo de ruído, áudio adaptativo, IP54, MagSafe.',
    originalPrice: 1899.0,
    discountedPrice: 1549.0,
    link: 'https://shopee.com.br/product/789/101',
    imageUrl:
      'https://images.unsplash.com/photo-1606220588913-b3aacb4d2f46?w=600&h=600&fit=crop',
    store: 'AMAZON',
    category: 'AUDIO',
    status: 'ACTIVE',
    publishTarget: 'BOTH',
    isFeatured: false,
  },
  {
    title: 'JBL Charge 5 Caixa de Som Bluetooth Preta',
    description:
      "Caixa portátil 40W, IP67 à prova d'água e poeira, 20h de bateria, powerbank integrado.",
    originalPrice: 999.0,
    discountedPrice: 699.0,
    link: 'https://shopee.com.br/product/789/102',
    imageUrl:
      'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=600&h=600&fit=crop',
    store: 'SHOPEE',
    category: 'AUDIO',
    status: 'ACTIVE',
    publishTarget: 'APP_ONLY',
    isFeatured: false,
  },
  {
    title: 'Headset Gamer HyperX Cloud III Wireless',
    description:
      'Headset sem fio DTS:X Spatial Audio, microfone removível, 120h de bateria, conforto premium.',
    originalPrice: 899.0,
    discountedPrice: 649.0,
    link: 'https://shopee.com.br/product/789/103',
    imageUrl:
      'https://images.unsplash.com/photo-1599669454699-248893623440?w=600&h=600&fit=crop',
    store: 'AMAZON',
    category: 'AUDIO',
    status: 'ACTIVE',
    publishTarget: 'BOTH',
    isFeatured: false,
  },
  {
    title: 'Sony WH-1000XM5 Over-Ear com ANC',
    description:
      'Headphone premium com cancelamento de ruído líder, LDAC, 30h bateria, dobrável.',
    originalPrice: 2299.0,
    discountedPrice: 1799.0,
    link: 'https://shopee.com.br/product/789/104',
    imageUrl:
      'https://images.unsplash.com/photo-1618366712010-f4ae9c647dcb?w=600&h=600&fit=crop',
    store: 'MERCADO_LIVRE',
    category: 'AUDIO',
    status: 'ACTIVE',
    publishTarget: 'BOTH',
    isFeatured: false,
  },

  // ── HOME (4) ──
  {
    title: 'Fritadeira Air Fryer Philips Walita 5.5L Digital',
    description:
      'Air Fryer digital 1400W, capacidade 5.5L, 7 funções pré-programadas, antiaderente.',
    originalPrice: 699.0,
    discountedPrice: 449.0,
    link: 'https://shopee.com.br/product/321/101',
    imageUrl:
      'https://images.unsplash.com/photo-1648463558186-61e9e8c8de60?w=600&h=600&fit=crop',
    store: 'SHOPEE',
    category: 'HOME',
    status: 'ACTIVE',
    publishTarget: 'BOTH',
    isFeatured: false,
  },
  {
    title: 'Aspirador Robô Xiaomi S10 Plus com Mop',
    description:
      'Aspirador e passa pano, sucção 4000Pa, mapeamento laser LDS, App Mi Home, 130min autonomia.',
    originalPrice: 2499.0,
    discountedPrice: 1699.0,
    link: 'https://shopee.com.br/product/321/102',
    imageUrl:
      'https://images.unsplash.com/photo-1558618666-fcd25c85f82e?w=600&h=600&fit=crop',
    store: 'AMAZON',
    category: 'HOME',
    status: 'ACTIVE',
    publishTarget: 'APP_ONLY',
    isFeatured: false,
  },
  {
    title: 'Cafeteira Nespresso Vertuo Next Preta',
    description:
      'Cafeteira cápsulas Vertuo, centrífuga, 5 tamanhos de xícara, aquecimento em 30s, design compacto.',
    originalPrice: 799.0,
    discountedPrice: 549.0,
    link: 'https://shopee.com.br/product/321/103',
    imageUrl:
      'https://images.unsplash.com/photo-1517701604599-bb29b565090c?w=600&h=600&fit=crop',
    store: 'MERCADO_LIVRE',
    category: 'HOME',
    status: 'ACTIVE',
    publishTarget: 'BOTH',
    isFeatured: false,
  },
  {
    title: 'Echo Dot 5ª Geração com Alexa Preta',
    description:
      'Smart speaker com Alexa, som melhorado, sensor de temperatura, hub de casa inteligente.',
    originalPrice: 399.0,
    discountedPrice: 249.0,
    link: 'https://shopee.com.br/product/321/104',
    imageUrl:
      'https://images.unsplash.com/photo-1543512214-318c7553f230?w=600&h=600&fit=crop',
    store: 'AMAZON',
    category: 'HOME',
    status: 'ACTIVE',
    publishTarget: 'BOTH',
    isFeatured: false,
  },

  // ── BEAUTY (3) ──
  {
    title: 'Dyson Airwrap Complete Modelador Multifuncional',
    description:
      'Modelador de cabelo 6 em 1, tecnologia Coanda, secagem e modelagem simultânea, maleta inclusa.',
    originalPrice: 3499.0,
    discountedPrice: 2799.0,
    link: 'https://shopee.com.br/product/654/101',
    imageUrl:
      'https://images.unsplash.com/photo-1522338242992-e1a54571a9f7?w=600&h=600&fit=crop',
    store: 'SHOPEE',
    category: 'BEAUTY',
    status: 'ACTIVE',
    publishTarget: 'BOTH',
    isFeatured: false,
  },
  {
    title: 'Kit Maquiagem Completo Ruby Rose 24 Peças',
    description:
      'Paleta de sombras 18 cores, base HD, pincéis profissionais, primer, setting spray.',
    originalPrice: 299.0,
    discountedPrice: 179.0,
    link: 'https://shopee.com.br/product/654/102',
    imageUrl:
      'https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=600&h=600&fit=crop',
    store: 'SHOPEE',
    category: 'BEAUTY',
    status: 'ACTIVE',
    publishTarget: 'APP_ONLY',
    isFeatured: false,
  },
  {
    title: 'Perfume Libre Yves Saint Laurent EDP 90ml',
    description:
      'Eau de Parfum feminino, notas de lavanda, flor de laranjeira e baunilha Madagascar.',
    originalPrice: 699.0,
    discountedPrice: 499.0,
    link: 'https://shopee.com.br/product/654/103',
    imageUrl:
      'https://images.unsplash.com/photo-1541643600914-78b084683601?w=600&h=600&fit=crop',
    store: 'MERCADO_LIVRE',
    category: 'BEAUTY',
    status: 'ACTIVE',
    publishTarget: 'BOTH',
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

  // Limpa tabelas em ordem de FK
  await dataSource.query('DELETE FROM wishlist');
  console.log('Tabela wishlist limpa');
  await dataSource.query('DELETE FROM publish_queue');
  console.log('Tabela publish_queue limpa');
  await dataSource.query('DELETE FROM offers');
  console.log('Tabela offers limpa');

  // Insere as 20 ofertas realistas
  for (const offer of offers) {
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
        offer.status, // $9  status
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
  }

  console.log('20 ofertas realistas criadas com sucesso! (3 em destaque)');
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
