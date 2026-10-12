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
- **Backup automático** diário (3AM) exporta as tabelas como JSON para um bucket R2 **privado e separado** do bucket público dos vídeos
- **Renovação automática** do token Meta a cada 30 dias via OAuth
- **Modo demo**: sem as keys de terceiros, cada integração fica desligada e responde `503` dizendo quais variáveis faltam; o resto da API funciona

### Documentação
- **Swagger/OpenAPI** — documentação interativa em `/api/docs` com autenticação JWT integrada, filtro por tag e persistência de token entre recarregamentos

### Segurança
- **Autenticação e autorização separadas**: `JwtAuthGuard` → `RolesGuard` globais, com **negar por padrão** — toda rota sem `@Public()` exige `ADMIN`, salvo as que declaram `@Roles(USER, ADMIN)`. O papel é relido do banco a cada request (mudar o papel vale na hora; o do token é só informativo)
- **Webhooks da Meta assinados**: o POST só é aceito com `X-Hub-Signature-256` válido (HMAC-SHA256 do corpo bruto, comparado em tempo constante)
- **Scraper protegido contra SSRF**: allowlist exata de hosts, redirects seguidos manualmente e revalidados a cada salto, resposta limitada a 5 MB
- **Configuração validada no boot**: a API não sobe sem `JWT_SECRET` forte; sem segredos ou credenciais fixos no código (o admin vem do `.env`)
- Rate limiting, bcrypt (salt 10) e `ParseUUIDPipe` em todos os params de ID
- Cada um desses pontos tem teste e2e — ver [Como desenvolvi](#-como-desenvolvi)

---

## 🧭 Como desenvolvi

Este foi o primeiro projeto completo que construí sozinho: backend, dashboard e [app mobile](https://github.com/JoseBaptistaSjr/zeh-ofertas-app), do primeiro commit (março de 2026) até a revisão para portfólio (outubro de 2026).

### Processo

- **[`CLAUDE.md`](./CLAUDE.md) como fonte da verdade**: convenções de código, mapa de módulos e rotas, regras que não se negociam (migrations só em SQL manual, nunca `synchronize`) e as decisões de arquitetura.
- **Decisões registradas como ADRs** no próprio `CLAUDE.md`, no formato `[AAAA-MM] Decisão — motivo`, incluindo as que corrigem decisões anteriores.
- **Uma branch por mudança** (`feature/<nome>`) → PR para `develop` → release para `main`, com conventional commits. O CI roda ESLint, typecheck, build, testes unitários e e2e em Node 20 e 22, e um PR só entra verde.
- **Migrations SQL manuais e idempotentes**, cada uma com seu `.rollback.sql`.

### Uso de IA

Desenvolvi com o [Claude Code](https://claude.ai/code) como copiloto. O fluxo: descrevo o requisito, ele propõe a estrutura e as interfaces, eu aprovo o design, ele implementa e testa seguindo o `CLAUDE.md`, e eu reviso e mesclo o PR. Mudanças em autenticação, permissões, infraestrutura e variáveis de ambiente têm revisão humana obrigatória.

### Revisão de segurança

Antes de abrir o repositório, revisei o projeto inteiro procurando falhas. Cada achado virou um PR com a correção **e o teste que prova que ela funciona**:

| Achado | Correção | Prova |
|---|---|---|
| Qualquer conta criada em `POST /auth/register` tinha acesso administrativo: o JWT autenticava, mas nada autorizava | Papéis `USER`/`ADMIN`, `RolesGuard` global negando por padrão, papel relido do banco | `test/security.e2e-spec.ts`: `USER` recebe 403 em cada rota de admin |
| O webhook aceitava POST de qualquer origem, então um payload forjado fazia o bot comentar e mandar DM em nome da conta | Assinatura HMAC-SHA256 da Meta verificada sobre o corpo bruto | `test/webhook-signature.e2e-spec.ts`: sem assinatura, assinatura errada ou corpo alterado → 401 |
| O scraper fazia `GET` em qualquer URL recebida, alcançando serviços internos (SSRF) | Allowlist de hosts, redirects revalidados, limite de resposta | `tools.service.spec.ts`: metadata da cloud e redirect para `127.0.0.1` barrados sem request ao destino; `test/tools-ssrf.e2e-spec.ts`: link interno → 400 |
| XSS refletido na página pública de deep link | `ParseUUIDPipe` no id e escape na saída | e2e: `/app/offer/<script>` → 400 |
| Senha do admin fixa no seed e `JWT_SECRET` com valor padrão no código | Admin lido do `.env`; validação de ambiente no boot | `env.validation.spec.ts`: segredo ausente, curto ou igual ao do exemplo impede o boot |
| Backup com hashes de senha no bucket público dos vídeos | Bucket privado separado; o backup se recusa a usar o público | `backup.service.spec.ts`: nunca envia ao bucket dos vídeos |

### Bugs que os testes encontraram

Escrever os testes que faltavam revelou bugs reais, todos corrigidos com o teste que falhava antes da correção:

- **Pipeline de Reels**: consultas de status que falhavam não contavam como tentativa, então um job podia ficar preso para sempre; a limpeza do R2 apagava a chave errada e os vídeos se acumulavam no bucket; o webhook só lia o primeiro comentário de cada entrega da Meta.
- **Shopee**: produtos cujo nome vinha em `productName` eram importados sem título. Este apareceu ao tipar as respostas da API.
- **Setup**: uma migration que nunca rodava (continha o comando PowerShell que a gerou), um `Dockerfile` referenciado mas inexistente e uma pasta temporária que quebrava o container.

### O que eu faria diferente

- **Autorização desde o primeiro endpoint.** Autenticar não é autorizar; o furo mais grave do projeto nasceu dessa confusão.
- **Testes junto com cada feature**, não depois. O pipeline de Reels passou meses sem teste escondendo três bugs.
- **Tipar respostas de APIs externas desde o início.** O `any` escondeu o bug da Shopee.
- **Tratar toda entrada externa como hostil já no design**: webhook, URL a baixar, parâmetro que vai para HTML.
- **Integrações opcionais desde o começo.** A API não subia sem todas as keys, o que tornou retomar o projeto bem mais difícil do que precisava.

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
- Docker Compose (PostgreSQL 15 + Redis + API) · Dockerfile multi-stage
- Render.com (Blueprint em `render.yaml`)
- GitHub Actions (lint, typecheck, build, testes e e2e)
- Cloudflare R2 (video + backup storage)
- ngrok (webhook testing local)

---

## 📡 Endpoints Principais

| Método | Rota | Descrição | Acesso |
|--------|------|-----------|------|
| `GET` | `/offers` | Listagem com filtros e paginação (cached) | Público |
| `GET` | `/offers/:id` | Detalhe da oferta | Público |
| `GET` | `/offers/:id/track` | Registra clique e redireciona | Público |
| `POST` | `/offers` | Criar oferta | ADMIN |
| `PATCH` | `/offers/:id` | Editar oferta | ADMIN |
| `POST` | `/offers/import/csv` | Importar CSV genérico | ADMIN |
| `POST` | `/offers/import/shopee-csv` | Importar CSV nativo Shopee | ADMIN |
| `POST` | `/offers/import/rollback` | Desfazer última importação | ADMIN |
| `POST` | `/offers/:id/publish-reel` | Enfileirar Reel | ADMIN |
| `GET` | `/offers/reel-status/:queueId` | Status do Reel | ADMIN |
| `POST` | `/instagram/publish/force` | Forçar Maestro | ADMIN |
| `GET/POST` | `/webhooks/instagram` | Meta Webhooks (POST exige assinatura da Meta) | Público |
| `POST` | `/auth/login` | Login | Público |
| `POST` | `/auth/register` | Registro (sempre cria `USER`) | Público |
| `PATCH` | `/auth/push-token` | Registrar push token Expo | USER |
| `GET` | `/auth/me` | Dados do usuário, com o papel | USER |
| `POST` | `/wishlist/:offerId/toggle` | Favoritar/desfavoritar | USER |
| `GET` | `/wishlist` | Listar favoritos (hidratados) | USER |
| `GET` | `/wishlist/ids` | IDs favoritados | USER |
| `GET` | `/wishlist/:offerId/check` | Verificar favorito | USER |
| `GET` | `/app/offer/:id` | Deep Link redirect | Público |
| `GET` | `/health` | Healthcheck | Público |

`USER` = qualquer conta logada (o `ADMIN` também acessa). Toda rota não listada, e qualquer rota nova, exige `ADMIN` por padrão.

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
npm test          # 103 unitários
npm run test:e2e  # 46 e2e de segurança e modo demo (sem banco: controllers e guards reais, resto mockado)
```

Os e2e não precisam de Postgres nem de migrations: sobem a aplicação Nest com os controllers e guards reais e mockam use cases e repositórios. É o que o CI roda a cada PR.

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
