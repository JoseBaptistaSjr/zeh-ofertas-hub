# CLAUDE.md — Zeh Ofertas Hub

> Guia de colaboração para desenvolvimento assistido por IA.
> Este arquivo é lido automaticamente pelo **Claude Code** a cada sessão.

---

## Contexto do Projeto

**Zeh Ofertas Hub** é uma plataforma de agregação e curadoria de ofertas/promoções.
O objetivo é centralizar produtos com desconto de múltiplas fontes, permitindo que usuários encontrem as melhores oportunidades de compra em um único lugar.

- **Stack principal:** NestJS 11 · TypeScript 5.7 · Node.js (ES2023)
- **Padrão arquitetural:** Clean Architecture com módulos NestJS
- **Fase atual:** revisão para portfólio concluída no código — segurança, modo demo, setup local reproduzível, testes do pipeline de Reels e CI completo; a vitrine roda localmente (sem deploy ativo)

---

## Módulos do Projeto

> Mantenha esta seção atualizada sempre que um novo módulo for criado em `src/modules/`.

- **`offers`** — gestão, curadoria e persistência de ofertas de e-commerce. Guards globais (`APP_GUARD`, ver `auth`). **Rotas públicas** (`@Public()`): `GET /offers`, `GET /offers/:id`, `GET /offers/:id/track`, `POST /offers/:id/report`. **Demais rotas:** exigem `ADMIN`. Endpoints ativos: `POST /offers`, `GET /offers?page=1&limit=20&store=AMAZON&status=ACTIVE&category=TECH&search=nike&orderByClicks=desc&publishTarget=BOTH&origin=app`, `GET /offers/:id` (retorna oferta com todos os campos), `GET /offers/analytics`, `POST /offers/import/csv` (multipart, campo `file`, retorna `{ imported, failed, errors[], batchId }`), `POST /offers/import/shopee-csv` (multipart, campo `file`, CSV nativo Shopee Afiliados — store=SHOPEE fixo, status=ACTIVE fixo, category classificada pelo Gemini, retorna `{ imported, failed, errors[], batchId }`), `POST /offers/import/rollback` (desfaz a última importação em lote, retorna `{ deleted: number, batchId: string | null }`), `POST /offers/:id/categorize` (categorização automática via Gemini, retorna `{ category }`), `POST /offers/bulk-delete` (body `{ ids: string[] }`, retorna `{ deleted: number }`), `POST /offers/cleanup` (query `?hours=72`, remove ofertas com 0 cliques mais antigas que N horas, retorna `{ deleted: number }`), `PATCH /offers/:id`, `DELETE /offers/:id`, `POST /offers/:id/publish`, `PATCH /offers/:id/mark-published` (registra `publishedAt = now()`, retorna oferta completa; erro 400 se `publishTarget = APP_ONLY`), `GET /offers/:id/track`. Campo `category` suporta: `TECH`, `HOME`, `SMARTPHONES`, `AUDIO`, `BEAUTY`, `OTHER` (default `OTHER`). Se `category` não for enviada no `POST /offers`, o Gemini é chamado automaticamente. Campo `publishTarget` suporta: `APP_ONLY` (default), `INSTAGRAM`, `BOTH`. Query `origin=app` filtra automaticamente `publishTarget IN (APP_ONLY, BOTH)`. Campo `importBatch` (UUID nullable) agrupa ofertas da mesma importação para permitir rollback.
- **`integrations/shopee`** — integração com a Shopee Affiliate API via GraphQL. Endpoints privados: `POST /shopee/sync` (usa `shopeeOfferV2`, gera short links, preços = 0), `POST /shopee/sync-products` (usa `productOfferV2`, retorna preços reais em centavos, `offerLink` direto sem shortlink). Body: `{ keyword?, limit? }`. Retorna `{ imported, failed, errors[] }`. Requer `SHOPEE_APP_ID` e `SHOPEE_SECRET` no `.env`.
- **`users`** — repositório de usuários, consumido internamente pelo módulo auth. Sem endpoints HTTP públicos. Campo `role` (`UserRole`: `USER` | `ADMIN`, default `USER`).
- **`auth`** — autenticação JWT + autorização por papel. Endpoints públicos (`@Public()`): `POST /auth/login` e `POST /auth/register` → `{ accessToken }` (register sempre cria `USER`). `GET /auth/me` → `{ id, email, name, role }` e `PATCH /auth/push-token` aceitam `USER` e `ADMIN`. Token válido por `JWT_EXPIRES_IN` (padrão 7d). **Guards globais, nesta ordem:** `JwtAuthGuard` (autentica; `JwtStrategy` relê o usuário e o papel do banco a cada request) → `RolesGuard` (autoriza). **Negar por padrão:** toda rota sem `@Public()` exige `ADMIN`, a menos que declare `@Roles(UserRole.USER, UserRole.ADMIN)` (hoje: wishlist, `/auth/me`, `/auth/push-token`). O `role` no payload do JWT é só informativo.
- **`instagram`** — Motor de Reels automatizado para publicação no Instagram via Graph API. Composto por: `PublishQueueSchema` (fila de publicação com status: PENDING_UPLOAD → UPLOADING → PROCESSING_AT_META → PUBLISHED/FAILED), `CloudflareR2VideoStorageService` (storage temporário de vídeos via Strategy Pattern), `InstagramApiService` (Graph API: criar container, poll status, publicar Reel, responder comentários, DM), `GeminiCaptionService` (geração de legendas virais via Gemini 2.5 Flash), `ReelsQueueService` (enfileiramento de vídeos), `PublishSchedulerService` (@Interval 30s: processa upload → poll → publish; desiste após 60 consultas de status, contando também as que falham; `recoverStuckJobs` devolve à fila uploads parados há 15+ min; o vídeo temporário é apagado pela URL pública devolvida pelo storage — `IVideoStorage.cleanup(publicUrl)`), `AutoPublishService` (Maestro: @Cron 4h busca ofertas inéditas com vídeo e enfileira automaticamente), `WebhooksController` (recebe eventos de comentários da Meta, @Public; o POST só é aceito com `X-Hub-Signature-256` válido, verificado pelo `MetaSignatureGuard` com HMAC-SHA256 do corpo bruto e `META_APP_SECRET`), `CommentReplyService` (processa todos os comentários de uma entrega da Meta, isolando falhas; filtra "quero", busca oferta via meta_post_id, responde com link por DM + fallback público). Endpoints: `POST /offers/:id/publish-reel`, `GET /offers/reel-status/:queueId`, `POST /instagram/publish/force`, `GET/POST /webhooks/instagram`.
- **Dashboard** (`dashboard/`, Vanilla JS) — servido pela própria API em `/dashboard` via `ServeStaticModule`. O login exige papel `ADMIN` (consulta `/auth/me`). `config.js` usa a mesma origem quando servido pela API.
- **`tools`** — utilitários de extração de metadados. Endpoints `POST /tools/extract-image` e `POST /tools/extract-image-batch` (1 a 20 links) extraem og:image e preço via schema.org (Googlebot fallback) de links da Shopee. Exigem `ADMIN`. **Proteção contra SSRF:** só aceitam `https` em hosts da allowlist (`src/modules/tools/application/url-allowlist.ts`: `shopee.com.br`, `www.shopee.com.br`, `s.shopee.com.br`), validado no DTO (400) e de novo no service; redirects são seguidos manualmente com cada salto revalidado; resposta limitada a 5 MB. Resultados ficam no `CACHE_MANAGER` (Redis) com TTL de 6 h para sucesso e 10 min para falha.

---

## Instruções de Estilo e Arquitetura

### Clean Architecture

Organizar o código em camadas bem definidas e com dependências unidirecionais:

```
src/
├── modules/               # Módulos de domínio (ex: offers, users, sources)
│   └── <module>/
│       ├── domain/        # Entidades, interfaces de repositório, value objects
│       ├── application/   # Use cases, DTOs, ports (interfaces de serviço)
│       ├── infrastructure/# Repositórios concretos, adaptadores externos, ORM
│       └── presentation/  # Controllers, Guards, Pipes, Serializers
├── shared/                # Utilitários transversais (filtros, interceptors, helpers)
└── main.ts
```

**Regra de ouro:** camadas internas (`domain`, `application`) nunca importam de camadas externas (`infrastructure`, `presentation`).

### Padrões NestJS

- Usar `@Module`, `@Injectable`, `@Controller` de forma coesa e sem acoplamentos circulares.
- Preferir **injeção de dependência por interface** (tokens `InjectionToken`) em vez de classes concretas nas camadas de domínio.
- DTOs devem usar **class-validator** + **class-transformer** para validação automática via `ValidationPipe`.
- Respostas padronizadas via **Interceptors** (`TransformInterceptor`).
- Erros de domínio mapeados para exceções HTTP via **ExceptionFilter** global.

### TypeScript

- **`strict: true`** como meta progressiva — habilitar flags gradualmente conforme o projeto amadurece.
- Flags já ativas: `strictNullChecks`, `forceConsistentCasingInFileNames`, `isolatedModules`.
- Evitar `any` sempre que possível; preferir `unknown` com type guards explícitos.
- Usar `readonly` em propriedades de entidades e value objects.
- Interfaces para contratos de domínio; `type` para unions e aliases simples.
- Nomear generics de forma descritiva: `TEntity`, `TResult`, `TPayload`.

### Convenções de Código

| Categoria          | Convenção                                      |
|--------------------|------------------------------------------------|
| Arquivos           | `kebab-case.ts` (ex: `create-offer.use-case.ts`) |
| Classes            | `PascalCase`                                   |
| Interfaces         | `IPascalCase` (prefixo `I`)                    |
| Variáveis/funções  | `camelCase`                                    |
| Constantes         | `SCREAMING_SNAKE_CASE`                         |
| Enums              | `PascalCase` com valores `SCREAMING_SNAKE_CASE`|

---

## Comandos Úteis

### Desenvolvimento

```bash
# Instalar dependências
npm install

# Iniciar em modo watch (desenvolvimento)
npm run start:dev

# Iniciar em modo debug
npm run start:debug

# Build de produção
npm run build

# Executar build compilado
npm run start:prod
```

### Qualidade de Código

```bash
# Lint com autofix
npm run lint

# Lint sem autofix, falhando em qualquer erro ou aviso (é o que o CI roda)
npm run lint:check

# Checagem de tipos
npm run typecheck

# Formatar com Prettier
npm run format

# Testes unitários
npm run test

# Testes em modo watch
npm run test:watch

# Cobertura de testes
npm run test:cov

# Testes E2E
npm run test:e2e
```

### Docker

```bash
# Subir banco e cache (desenvolvimento local com npm run start:dev)
# --wait: só retorna quando o Postgres passa no healthcheck (antes disso o psql falha)
docker compose up -d --wait db redis

# Subir também a API em container (Dockerfile multi-stage, node:22-slim)
docker compose up -d --build app

# Rebuild forçado após mudanças no Dockerfile
docker compose up -d --build

# Ver logs em tempo real
docker compose logs -f app

# Derrubar os containers (mantém os dados)
docker compose down

# Derrubar containers E volumes (APAGA o banco local — operação destrutiva)
docker compose down -v
```

### Banco de Dados

> **AVISO — Padrão obrigatório de migrations:**
>
> - Migrations **nunca** são geradas ou executadas automaticamente.
> - O padrão adotado é **scripts SQL manuais** com `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` (e equivalentes idempotentes).
> - O assistente **deve recusar** qualquer sugestão de auto-migration (ex: `synchronize: true`, `migration:generate` automático ou `schema:sync`).
> - Toda alteração de schema deve ser revisada e aplicada manualmente pelo desenvolvedor.

```bash
# Aplicar todas as migrations em ordem (todas são idempotentes; rodar de novo é seguro)
for f in $(ls src/infrastructure/database/migrations/*.sql | grep -v rollback | sort); do
  docker compose exec -T db psql -v ON_ERROR_STOP=1 -U zeh -d zeh_ofertas < "$f"
done

# Seeds
npm run seed:admin       # cria ou promove o admin do .env (ADMIN_EMAIL / ADMIN_PASSWORD)
npm run seed:app-offers  # 25 ofertas de exemplo (idempotente)
```

---

## Gerenciamento de Banco de Dados

### Aplicando uma migration

O arquivo é enviado pela entrada padrão (`<`): o `-f` do psql procuraria o caminho dentro do container, onde ele não existe.

```bash
docker compose exec -T db psql -v ON_ERROR_STOP=1 -U zeh -d zeh_ofertas \
  < src/infrastructure/database/migrations/<arquivo>.sql
```

### Fazendo rollback

```bash
docker compose exec -T db psql -v ON_ERROR_STOP=1 -U zeh -d zeh_ofertas \
  < src/infrastructure/database/migrations/<arquivo>.rollback.sql
```

`zeh` / `zeh_ofertas` são o `DB_USER` / `DB_NAME` padrão do `.env.example`.

### Convenção de nomenclatura

```
<timestamp>-<descricao-em-kebab-case>.sql
<timestamp>-<descricao-em-kebab-case>.rollback.sql
```

Exemplo:
```
1710250000000-create-offers-table.sql
1710250000000-create-offers-table.rollback.sql
```

O timestamp garante ordenação cronológica inequívoca. Use o Unix timestamp em milissegundos do momento da criação.

### Regras obrigatórias

- **Nunca editar** uma migration já aplicada em qualquer ambiente — crie sempre uma nova.
- Toda migration deve ter seu `.rollback.sql` correspondente criado no mesmo commit.
- Scripts devem ser idempotentes sempre que possível (`IF NOT EXISTS`, `IF EXISTS`, `ADD COLUMN IF NOT EXISTS`).

---

## AI Workflow — Desenvolvimento Assistido por Claude Code

Este projeto utiliza o **[Claude Code](https://claude.ai/code)** como copiloto primário de engenharia de software, integrando IA ao ciclo de vida de desenvolvimento (SDLC) em todas as suas fases.

### Princípios de Colaboração

1. **Este arquivo é a fonte da verdade** para convenções e decisões arquiteturais. O Claude Code o lê automaticamente e o respeita em todas as sessões.
2. **Iteração incremental:** tarefas grandes são decompostas em etapas verificáveis antes de qualquer geração de código.
3. **Revisão humana obrigatória** em mudanças que afetem: autenticação, permissões, configurações de infraestrutura e variáveis de ambiente.

### Onde a IA Agrega Mais Valor

| Fase do SDLC          | Aplicação                                                          |
|-----------------------|--------------------------------------------------------------------|
| **Design**            | Modelagem de domínio, sugestão de estruturas de módulos            |
| **Boilerplate**       | Geração de módulos, controllers, use-cases e DTOs seguindo padrões |
| **Implementação**     | Completar lógica de negócio a partir de interfaces pré-definidas   |
| **Code Review**       | Revisão de conformidade com Clean Architecture e padrões do projeto|
| **Testes**            | Geração de testes unitários e E2E com base nos contratos de domínio|
| **Refatoração**       | Identificar violações de camada e sugerir correções pontuais       |
| **Documentação**      | Geração de JSDoc, OpenAPI annotations e changelogs                 |

### Fluxo de Trabalho Recomendado

```
1. Descreva o requisito em linguagem natural
       ↓
2. Claude propõe a estrutura de arquivos e interfaces
       ↓
3. Revisão e aprovação humana do contrato/design
       ↓
4. Claude implementa o código seguindo este CLAUDE.md
       ↓
5. Claude gera testes unitários para a implementação
       ↓
6. Revisão final, ajustes e commit
```

### Restrições para o Assistente

- **Nunca** commitar automaticamente sem instrução explícita do desenvolvedor.
- **Nunca** expor segredos, tokens ou credenciais em código ou logs.
- **Sempre** perguntar antes de executar operações destrutivas (drop de tabelas, reset de banco, remoção de branches).
- Ao gerar código, seguir **rigorosamente** as convenções definidas neste arquivo.
- Preferir editar arquivos existentes a criar novos desnecessariamente.
- Ao criar ou modificar significativamente um módulo, atualizar a seção **"Módulos do Projeto"** deve ser a **última tarefa da sessão**, documentando apenas o que foi efetivamente criado.
- Sempre que um novo endpoint for criado ou removido, atualizar o arquivo **`api-requests.http`** com um exemplo funcional da nova rota, seguindo o padrão já estabelecido no arquivo.

---

## Variáveis de Ambiente

Nunca commitar `.env`. O `.env.example` é a referência pública e a fonte da verdade: dividido em **mínimo para rodar** (banco, `JWT_SECRET`, `ADMIN_EMAIL`/`ADMIN_PASSWORD`) e **integrações opcionais** (Meta, Shopee, Gemini, Make, R2), com um comentário por variável.

- A validação no boot fica em `src/shared/config/env.validation.ts`: `JWT_SECRET` com 32+ caracteres e diferente do placeholder; `META_APP_SECRET` obrigatório em produção.
- Variável nova de integração opcional: listar no `.env.example` e checar com `findMissingEnv` no serviço (ver ADR do modo demo), nunca com valor padrão no código.

---

## Deploy e Infraestrutura

A infraestrutura de produção é gerenciada via **Blueprint do Render.com** (`render.yaml` na raiz do projeto).

> **Regra obrigatória — Migrations em produção:**
>
> - Scripts de `buildCommand` e `startCommand` **nunca** devem incluir execução automática de migrations (ex: `typeorm migration:run`, `prisma migrate deploy`).
> - Migrations são aplicadas **manualmente** pelo desenvolvedor diretamente no banco de produção após cada deploy.
> - **Exceção — migrations aditivas** (ex.: `ADD COLUMN ... DEFAULT`) que o código novo passa a mapear devem ser aplicadas **antes** do deploy: o código antigo ignora a coluna nova, mas o código novo quebra se ela não existir.
> - Motivo: evitar corrupção de dados ou rollback indesejado caso o processo de migração falhe durante o deploy automatizado.
> - O assistente **deve recusar** qualquer sugestão de adicionar migration commands ao pipeline de CI/CD ou aos scripts do `render.yaml`.

---

## Decisões Arquiteturais (ADRs)

> Registre aqui as decisões técnicas relevantes no formato `[YYYY-MM] Decisão — motivo`.
> Mantenha a lista em ordem cronológica crescente.

- `[2026-03]` Adoção do **NestJS** como framework principal — ecossistema maduro com suporte nativo a módulos, DI e decorators, alinhado à Clean Architecture.
- `[2026-03]` Adoção do **TypeORM** como ORM — integração oficial com NestJS, suporte a PostgreSQL e controle granular de migrations manuais via SQL.
- `[2026-03]` Autenticação via **JWT stateless** — simplicidade de implementação em APIs REST, sem necessidade de session store no MVP.
- `[2026-03]` Importador CSV genérico implementado com parser manual que suporta aspas e detecção automática de separador (`;` ou `,`).
- `[2026-03]` Importador CSV nativo Shopee Afiliados implementado em `ImportShopeeOffersCsvUseCase` (`POST /offers/import/shopee-csv`). Header esperado: `Item Id,Item Name,Price,Sales,Shop Name,Commission Rate,Commission,Product Link,Offer Link`. Parsing de preço via `parseShopeePrice` suporta formatos BR (`1.206,01`, `19,99`) e abreviações (`9,3mil`). `store=SHOPEE` e `status=ACTIVE` fixos; `category` omitida para classificação automática pelo Gemini.
- `[2026-03]` Categorização automática via Gemini (`gemini-2.5-flash`) implementada em `GeminiCategorizationService`. Chamada apenas quando `category` não é informada no cadastro. Fallback para `OTHER` em caso de falha na API. Disponível também via `POST /offers/:id/categorize` para re-categorizar ofertas existentes.
- `[2026-03]` Integração com **Shopee Affiliate API** implementada via GraphQL em `ShopeeAffiliateService`. Autenticação: `SHA256(AppId+Timestamp+Payload+Secret)`. Preços não disponíveis na API — definidos como `0` e devem ser atualizados manualmente via `PATCH /offers/:id`. Short links gerados via mutation `generateShortLink` com `subId="zeh-ofertas-hub"`. Delay de 200ms entre chamadas para evitar rate limit.
- `[2026-03]` Auto-limpeza agendada implementada via **@nestjs/schedule** em `OffersCleanupScheduler`. Critério: `clicks = 0` AND `created_at < NOW() - INTERVAL '72 hours'`. Job diário às 3h (`@Cron('0 3 * * *')`) + endpoint manual `POST /offers/cleanup?hours=72`.
- `[2026-03]` `importBatch` (UUID nullable) implementado para rastreamento de importações em lote. Gerado via `crypto.randomUUID()` no início de cada use case de importação (CSV genérico, Shopee CSV, Sync Offers, Sync Products). Permite rollback da última importação via `POST /offers/import/rollback`, que busca o `import_batch` mais recente e deleta todas as ofertas com aquele batch.
- `[2026-03]` Campo `publishTarget` adicionado às ofertas com enum `PublishTarget` (`APP_ONLY`, `INSTAGRAM`, `BOTH`). Controla visibilidade na listagem do app (`origin=app` filtra `APP_ONLY | BOTH`) e habilita o botão "Publicar no Instagram" no dashboard (visível apenas para `INSTAGRAM | BOTH`). Campo `publishedAt` registra a data da última publicação via `PATCH /offers/:id/mark-published`.
- `[2026-03]` **Motor de Reels** implementado com arquitetura de fila assíncrona (PublishQueue). Fluxo: enqueue → download vídeo → upload R2 → create container Meta → poll status → publish. Video storage via Strategy Pattern (IVideoStorage) com implementação Cloudflare R2. Legenda gerada automaticamente via Gemini 2.5 Flash com fallback hardcoded. Scheduler a cada 30s para processamento e recovery de jobs travados.
- `[2026-03]` **Cloudflare R2** adotado para storage temporário de vídeos. Migração de disco local (efêmero no Render) para bucket R2 via SDK S3-compatible. Upload via stream (sem buffer em memória). Cleanup automático após publicação.
- `[2026-03]` **Instagram Webhooks** implementados para automação de engajamento. Recebe eventos de comentários via Meta Webhook, filtra por intenção ("quero"), busca oferta via meta_post_id na publish_queue, responde com link de afiliado via DM (private_replies) com fallback por comentário público.
- `[2026-03]` **AutoPublish Maestro** implementado via @Cron (4h). Busca ofertas com publishTarget INSTAGRAM/BOTH, videoUrl preenchido, status ACTIVE e que não existem na publish_queue. Gera legenda via Gemini e enfileira automaticamente. Endpoint manual: POST /instagram/publish/force.
- `[2026-10]` **Autorização por papel (`USER` | `ADMIN`)** com `RolesGuard` global e **negar por padrão** — antes, qualquer conta criada via `POST /auth/register` tinha acesso administrativo. O papel é relido do banco a cada request (tokens antigos seguem válidos e mudanças de papel valem na hora); `register` sempre cria `USER`.
- `[2026-10]` **Validação de ambiente no boot** (`src/shared/config/env.validation.ts`): a API não sobe sem `JWT_SECRET` de 32+ caracteres; o fallback fixo foi removido.
- `[2026-10]` **`seed:admin` sem credenciais no código**: lê `ADMIN_EMAIL`/`ADMIN_PASSWORD` do `.env` e é idempotente (cria ou promove a `ADMIN`).
- `[2026-10]` **Testes e2e de segurança sem banco** (`test/security.e2e-spec.ts`): controllers e guards reais, demais providers mockados — evita Postgres e migrations no CI.
- `[2026-10]` **Assinatura dos webhooks da Meta** (`MetaSignatureGuard`): HMAC-SHA256 do corpo bruto (`rawBody: true` no bootstrap) com `META_APP_SECRET`, comparado com `timingSafeEqual`; sem assinatura válida → 401. Antes, qualquer POST forjado podia fazer o bot comentar e mandar DM em nome da conta. O payload é tipado por interface (não classe) para o `ValidationPipe` não rejeitar campos extras da Meta. `META_APP_SECRET` é obrigatório em produção.
- `[2026-10]` **Proteção contra SSRF no scraper** (`/tools/*`): antes, o servidor fazia `GET` em qualquer URL recebida, seguindo até 5 redirects, o que permitia alcançar serviços internos (metadata da cloud, Redis, Postgres). Agora há allowlist exata de hosts da Shopee, redirects seguidos manualmente com revalidação a cada salto e limite de tamanho da resposta. O cache em `Map` sem limite foi trocado pelo `CACHE_MANAGER` com TTL.
- `[2026-10]` **Backup em bucket R2 separado e privado** (`R2_BACKUP_BUCKET_NAME`): o dump diário (com hashes de senha e push tokens) ia para o bucket dos vídeos, servido publicamente via `R2_PUBLIC_DOMAIN`. Sem a variável o backup é pulado; se ela apontar para o bucket público, o backup é recusado. A tabela `wishlist` passou a entrar no dump.
- `[2026-10]` **Modo demo: integrações externas opcionais.** A API sobe sem nenhuma key real (antes, R2, Instagram e Gemini lançavam erro no construtor e impediam o boot). Cada integração sem configuração fica desligada, avisa no boot quais variáveis faltam e, ao ser usada, lança `IntegrationDisabledError` (`src/shared/integrations/`), que o `IntegrationDisabledFilter` global transforma em **503** com a lista de variáveis. Crons e schedulers que dependem dela simplesmente não rodam. Gemini sem key cai no fallback (categoria `OTHER`, legenda padrão). Padrão para integrações novas: `findMissingEnv` no construtor, `isEnabled` e `assertEnabled()` no início de cada método que chama a API externa.
- `[2026-10]` **Setup local reproduzível**: `Dockerfile` multi-stage (o `docker-compose.yml` já o referenciava, mas ele não existia), dashboard servido em `/dashboard`, rota "Hello World" e e2e boilerplate removidos. O `LocalVideoStorageService` (strategy alternativa ao R2) deixou de ser instanciado no boot, onde criava a pasta `temp-reels` mesmo sem uso — o que quebrava o container sem permissão de escrita.
- `[2026-10]` **Correção da migration `1710250500000-create-publish-queue-table`** (e do rollback): os arquivos continham o comando PowerShell que os gerou (`@" ... "@ | Set-Content ...`) e nunca rodavam como SQL. Foram removidas só essas linhas; o SQL é o mesmo. Exceção consciente à regra de não editar migrations: o arquivo nunca pôde ser aplicado como estava.
- `[2026-10]` **Testes do pipeline de Reels revelaram 3 bugs, corrigidos:** (1) consultas de status que falhavam não contavam tentativa, então o timeout nunca disparava e o job ficava preso em `PROCESSING_AT_META`; (2) a limpeza do R2 apagava a chave `reel-<id>`, mas o arquivo é gravado como `<timestamp>-reel-<id>.mp4` — os vídeos se acumulavam no bucket público (agora `cleanup` recebe a URL pública e cada storage deriva sua chave); (3) o webhook só lia o primeiro comentário de cada entrega da Meta. O `recoverStuckJobs` passou de QueryBuilder para `repo.update` + `LessThan`, testável.
- `[2026-10]` **CI de verdade**: o job `lint` passa a rodar ESLint (`lint:check`, `--max-warnings 0`), os testes rodam sem `--passWithNoTests`/`--forceExit` e o e2e entra no pipeline (Node 20 e 22). Para chegar a zero: commit único de formatação Prettier (360 erros, comprovadamente sem mudança de comportamento; listado em `.git-blame-ignore-revs`) e tipagem das respostas de APIs externas e consultas SQL cruas (96 erros `no-unsafe-*`), sem desligar regras. Tipos das APIs: `shopee-api.types.ts`, `IGeminiGenerateContentResponse` (`src/shared/integrations/`) e interfaces locais da Graph API.
- `[YYYY-MM]` _(placeholder)_ — adicione aqui outras decisões conforme forem tomadas.

---

*Mantido em sincronia com as decisões de arquitetura do projeto. Atualize este arquivo sempre que uma nova convenção for estabelecida.*
