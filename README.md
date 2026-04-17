# 🔥 Ofertas do Zeh — Backend Hub

> Ecossistema completo de automação para afiliados: backend NestJS, dashboard administrativo, motor de Reels para Instagram e API para app mobile.

![CI](https://github.com/JoseBaptistaSjr/zeh-ofertas-hub/actions/workflows/ci.yml/badge.svg)
![NestJS](https://img.shields.io/badge/NestJS-11-E0234E?logo=nestjs)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15-4169E1?logo=postgresql)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker)
![Cloudflare R2](https://img.shields.io/badge/Cloudflare-R2-F38020?logo=cloudflare)

---

## 🎯 Visão do Produto

Este não é um simples catálogo de produtos. É um **ecossistema de automação para marketing de afiliados** que resolve o ciclo completo:

1. **Aquisição** — Garimpo de ofertas via API Shopee + importação CSV em massa
2. **Publicação** — Motor de Reels que baixa vídeos, gera legendas com IA (Gemini 2.5 Flash) e publica automaticamente no Instagram via Graph API
3. **Engajamento** — Webhooks que detectam comentários "EU QUERO" e respondem com link de afiliado via DM + comentário público
4. **Conversão** — Deep Linking que leva do Instagram Story direto para a oferta no app mobile
5. **Retenção** — App com Wishlist, push notifications e categorias filtráveis

---

## ⚙️ Destaques de Engenharia

### Arquitetura
- **Clean Architecture** com separação rigorosa: Controllers anêmicos → Use Cases → Services → Repositories
- **EntitySchema** do TypeORM (sem decorators `@Entity`) para desacoplamento total do ORM
- **Migrations SQL manuais** idempotentes (`IF NOT EXISTS`) — nunca `synchronize: true`
- **Strategy Pattern** no video storage (`IVideoStorage` → `LocalStorage` | `CloudflareR2`)

### Motor de Reels (Instagram Automation)
- Pipeline de 6 fases: Enqueue → Download → Upload R2 → Create Container Meta → Poll Status → Publish
- **Scheduler `@Interval(30s)`** com recovery automático de jobs travados
- Legendas geradas por **Gemini 2.5 Flash** com fallback hardcoded
- **AutoPublish Maestro** via `@Cron(4h)` — busca ofertas inéditas e publica automaticamente

### Engajamento via Webhooks
- Recepção de eventos Meta em tempo real (`@Public`, fire-and-forget)
- Filtro de intenção ("quero") → busca oferta via `meta_post_id` → resposta dupla (DM + comentário público com fallback)

### Infraestrutura
- **Cloudflare R2** para storage de vídeos (upload via stream, sem buffer em memória)
- **Redis Cache** na listagem de ofertas com auto-invalidação em mutations
- **Rate Limiting** (`@nestjs/throttler`): 60/min global, 5/min login, 3/min register
- **Backup automático** diário (3AM) exporta todas as tabelas como JSON para R2
- **Renovação automática** do token Meta a cada 30 dias via OAuth

### Documentação
- **Swagger/OpenAPI** — documentação interativa em `/api/docs` com autenticação JWT integrada, filtro por tag e persistência de token entre recarregamentos

### Segurança
- JWT com guards globais + `@Public()` para rotas abertas
- `@SkipThrottle()` nos webhooks e health check
- Passwords com bcrypt (salt 10)
- `ParseUUIDPipe` em todos os params de ID

---

## 🏗️ Tech Stack

### Backend
- NestJS 11 · TypeScript 5 · TypeORM · PostgreSQL 15
- `@nestjs/schedule` (Cron + Interval)
- `@nestjs/throttler` (Rate Limiting)
- `@nestjs/cache-manager` + Redis
- `@aws-sdk/client-s3` (Cloudflare R2)
- Axios · Cheerio (Web Scraping)
- Google Gemini 2.5 Flash (AI Captions)
- Meta Graph API v25 (Instagram Reels + Comments)

### Dashboard (Vanilla JS)
- HTML5 · CSS3 (variáveis CSS + Dark Mode) · JavaScript ES6+
- Fetch API com Bearer token
- Carrossel de destaques · Garimpo Shopee · Reel status polling
- Modais de criação (App + Social com preview Instagram)
- Bulk delete · Filtros compostos · Maestro force-publish

### Infra
- Docker Compose (PostgreSQL 15 + Redis)
- Render.com (deploy)
- Cloudflare R2 (video + backup storage)
- ngrok (webhook testing local)

---

## 📡 Endpoints Principais

| Método | Rota | Descrição | Auth |
|--------|------|-----------|------|
| `GET` | `/offers` | Listagem com filtros e paginação (cached) | Público |
| `GET` | `/offers/:id` | Detalhe da oferta | Público |
| `GET` | `/offers/:id/track` | Registra clique e redireciona | Público |
| `POST` | `/offers` | Criar oferta | JWT |
| `PATCH` | `/offers/:id` | Editar oferta | JWT |
| `POST` | `/offers/import/csv` | Importar CSV genérico | JWT |
| `POST` | `/offers/import/shopee-csv` | Importar CSV nativo Shopee | JWT |
| `POST` | `/offers/import/rollback` | Desfazer última importação | JWT |
| `POST` | `/offers/:id/publish-reel` | Enfileirar Reel | JWT |
| `GET` | `/offers/reel-status/:queueId` | Status do Reel | JWT |
| `POST` | `/instagram/publish/force` | Forçar Maestro | JWT |
| `GET/POST` | `/webhooks/instagram` | Meta Webhooks | Público |
| `POST` | `/auth/login` | Login | Público |
| `POST` | `/auth/register` | Registro | Público |
| `PATCH` | `/auth/push-token` | Registrar push token Expo | JWT |
| `GET` | `/auth/me` | Dados do usuário | JWT |
| `POST` | `/wishlist/:offerId/toggle` | Favoritar/desfavoritar | JWT |
| `GET` | `/wishlist` | Listar favoritos (hidratados) | JWT |
| `GET` | `/wishlist/ids` | IDs favoritados | JWT |
| `GET` | `/wishlist/:offerId/check` | Verificar favorito | JWT |
| `GET` | `/app/offer/:id` | Deep Link redirect | Público |
| `GET` | `/health` | Healthcheck | Público |

---

## 🚀 Como Rodar Localmente

### Pré-requisitos
- Node.js 18+
- Docker e Docker Compose

### Setup

```bash
# 1. Clone o repositório
git clone https://github.com/JoseBaptistaSjr/zeh-ofertas-hub.git
cd zeh-ofertas-hub

# 2. Instale dependências
npm install

# 3. Configure variáveis de ambiente
cp .env.example .env
# Edite o .env com suas credenciais

# 4. Suba o banco e Redis
docker compose up -d db redis

# 5. Rode as migrations
docker compose exec -T db psql -U zeh -d zeh_ofertas \
  -f src/infrastructure/database/migrations/0000000000000-init-database.sql

# 6. Crie o admin
npm run seed:admin

# 7. Popule com ofertas de demonstração
npm run seed:app-offers

# 8. Inicie o servidor
npm run start:dev
```

O dashboard estará em `http://localhost:3000/dashboard/`  
A API em `http://localhost:3000/`  
Documentação da API (Swagger) em `http://localhost:3000/api/docs`

### Subir tudo com Docker (app + banco + redis)

```bash
docker compose up -d --build
docker compose logs -f app
```

---

## 📁 Estrutura do Projeto

```
src/
├── app.module.ts
├── main.ts
├── infrastructure/
│   ├── database/
│   │   ├── migrations/          # SQL manuais idempotentes
│   │   └── seeds/               # seed-admin, seed-offers, seed-app-offers
│   ├── deep-link/               # GET /app/offer/:id → redirect para app mobile
│   └── health/                  # GET /health
├── modules/
│   ├── auth/                    # Login, Register, JWT Guard, Push Token
│   ├── users/                   # User entity e service
│   ├── offers/                  # CRUD, Analytics, Cleanup, Import CSV, Shopee
│   ├── instagram/               # Motor de Reels, Webhooks, AutoPublish Maestro
│   ├── integrations/shopee/     # Busca API Shopee Affiliate (GraphQL)
│   ├── tools/                   # Scraper (og:image, preço, schema.org)
│   └── wishlist/                # Favoritos com toggle e hidratação TypeORM
└── shared/
    └── decorators/              # @Public(), @SkipThrottle()
dashboard/
├── index.html                   # Dashboard principal
├── login.html
├── garimpo.html                 # Busca e importação Shopee
├── app.js
├── garimpo.js
├── auth.js
├── config.js
└── style.css
```

---

## 📊 Variáveis de Ambiente

Veja `.env.example` para a lista completa. As principais:

| Variável | Descrição |
|----------|-----------|
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | PostgreSQL |
| `JWT_SECRET` | Chave para tokens JWT |
| `GEMINI_API_KEY` | Google Gemini (categorização + legendas) |
| `META_ACCESS_TOKEN` | Instagram Graph API (long-lived page token) |
| `INSTAGRAM_ACCOUNT_ID` | ID da conta Business do Instagram |
| `WEBHOOK_VERIFY_TOKEN` | Verificação de webhooks Meta |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | Cloudflare R2 |
| `R2_BUCKET_NAME`, `R2_PUBLIC_DOMAIN` | Bucket e domínio público R2 |
| `SHOPEE_APP_ID`, `SHOPEE_SECRET` | Shopee Affiliate API |
| `FACEBOOK_CLIENT_ID`, `FACEBOOK_CLIENT_SECRET` | OAuth renovação token Meta |
| `REDIS_URL` | Cache Redis |

---

## 🛠️ Scripts Disponíveis

```bash
npm run start:dev        # Servidor em modo watch
npm run build            # Build de produção
npm run lint             # ESLint com autofix
npm run format           # Prettier
npm run seed:admin       # Cria usuário admin
npm run seed:offers      # 20 ofertas curadas (apaga existentes)
npm run seed:app-offers  # 25 ofertas para app mobile (idempotente)
```

---

## 📝 Licença

Projeto privado — uso pessoal e portfólio.

---

Desenvolvido por **José Baptista Jr** — [GitHub](https://github.com/JoseBaptistaSjr)
