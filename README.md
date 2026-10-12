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

O projeto roda **sem nenhuma key de terceiros** (modo demo): API, dashboard, Swagger e ofertas de exemplo funcionam com só o banco. Instagram, Shopee, Gemini, Make e Cloudflare R2 ficam desligados até você preencher as variáveis deles. A API avisa no boot o que falta e responde `503` a quem tentar usar uma integração desligada.

### Pré-requisitos
- Node.js 20.18+
- Docker e Docker Compose

### Setup

```bash
# 1. Clone e instale
git clone https://github.com/JoseBaptistaSjr/zeh-ofertas-hub.git
cd zeh-ofertas-hub
npm install

# 2. Configure o ambiente
cp .env.example .env
# Preencha no .env: JWT_SECRET (openssl rand -hex 32) e ADMIN_PASSWORD (12+ caracteres).
# Se a porta 5432 já estiver em uso, troque DB_PORT (ex.: 5434).

# 3. Suba Postgres e Redis (--wait só retorna quando o banco aceita conexões)
docker compose up -d --wait db redis

# 4. Aplique as migrations (SQL manual, em ordem; todas são idempotentes)
for f in $(ls src/infrastructure/database/migrations/*.sql | grep -v rollback | sort); do
  docker compose exec -T db psql -v ON_ERROR_STOP=1 -U zeh -d zeh_ofertas < "$f"
done

# 5. Crie o admin (ADMIN_EMAIL / ADMIN_PASSWORD do .env) e as ofertas de exemplo
npm run seed:admin
npm run seed:app-offers

# 6. Inicie a API
npm run start:dev
```

| O quê | Onde |
|---|---|
| Dashboard administrativo | http://localhost:3000/dashboard/ (login com o admin do `.env`) |
| Documentação da API (Swagger) | http://localhost:3000/api/docs |
| Healthcheck | http://localhost:3000/health |

> Os comandos `psql` usam o usuário e o banco padrão do `.env.example` (`zeh` / `zeh_ofertas`). Se mudou `DB_USER` ou `DB_NAME`, ajuste-os.

### Subir a API também no Docker

Depois dos passos 1 a 5:

```bash
docker compose up -d --build app
docker compose logs -f app
```

Dentro do compose a API acessa o banco e o Redis pelo nome do serviço (`db`, `redis`); isso já está configurado no `docker-compose.yml`.

### Testes

```bash
npm test          # unitários
npm run test:e2e  # e2e de segurança e modo demo (sem banco: controllers e guards reais, resto mockado)
```

---

## 📁 Estrutura do Projeto

```
src/
├── app.module.ts                # Guards globais (JWT → papel), filtro 503, dashboard em /dashboard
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
    ├── config/                  # Validação do .env no boot
    ├── decorators/              # @Public(), @Roles()
    ├── filters/                 # Integração desligada → 503
    └── integrations/            # IntegrationDisabledError (modo demo)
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

O `.env.example` é dividido em **mínimo para rodar** e **integrações opcionais**, e cada variável tem um comentário.

| Variável | Obrigatória | Descrição |
|----------|:-:|-----------|
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | ✅ | PostgreSQL |
| `JWT_SECRET` | ✅ | 32+ caracteres; a API não sobe sem ele |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | ✅ (seed) | Admin criado/promovido por `npm run seed:admin` |
| `REDIS_URL` | — | Cache; sem ele, cache em memória |
| `GEMINI_API_KEY` | — | Categorização e legendas (sem ela: `OTHER` e legenda padrão) |
| `SHOPEE_APP_ID`, `SHOPEE_SECRET` | — | Shopee Afiliados (garimpo e sincronização) |
| `MAKE_WEBHOOK_URL`, `MAKE_WEBHOOK_API_KEY` | — | Publicação manual via Make |
| `INSTAGRAM_ACCOUNT_ID`, `META_ACCESS_TOKEN` | — | Instagram Graph API (Reels e respostas a comentários) |
| `FACEBOOK_CLIENT_ID`, `FACEBOOK_CLIENT_SECRET` | — | Renovação automática do token da Meta |
| `WEBHOOK_VERIFY_TOKEN`, `META_APP_SECRET` | — (prod: ✅ `META_APP_SECRET`) | Handshake e assinatura HMAC dos webhooks |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_DOMAIN` | — | Cloudflare R2 para os vídeos dos Reels (bucket público) |
| `R2_BACKUP_BUCKET_NAME` | — | Bucket **privado e separado** para o backup diário |

---

## 🛠️ Scripts Disponíveis

```bash
npm run start:dev        # Servidor em modo watch
npm run build            # Build de produção
npm run lint             # ESLint com autofix
npm run lint:check       # ESLint sem autofix (o que o CI roda)
npm run typecheck        # Checagem de tipos
npm run format           # Prettier
npm test                 # Testes unitários
npm run test:e2e         # Testes e2e (sem banco)
npm run seed:admin       # Cria ou promove o admin do .env
npm run seed:offers      # 20 ofertas curadas (apaga existentes)
npm run seed:app-offers  # 25 ofertas para app mobile (idempotente)
```

---

## 📝 Licença

Projeto privado — uso pessoal e portfólio.

---

Desenvolvido por **José Baptista Jr** — [GitHub](https://github.com/JoseBaptistaSjr)
