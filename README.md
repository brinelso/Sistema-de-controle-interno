#  SciTec jr. - Sistema Operacional Integrado

Sistema interno de gestão operacional, funis de processos (estilo Pipefy), execução de projetos, painéis e ferramentas de Negócios da **SciTec jr.**

Estado atual e histórico de cada etapa: `docs/HANDOFF.md`. Regras para quem mexe no código (humano ou agente): `AGENTS.md`.

---

## 🏢 Visão Geral & Módulos

O que existe hoje no código (`app/` e `app/tools/`):

- **Início (`/`)**: resumo pessoal (Cards ativos, propostas, reuniões, tarefas, projetos que pedem atenção e leads pendentes, conforme o que a pessoa pode ver).
- **Funis (`/pipe` e `/setores/[dept]`)**: Kanban com etapas configuráveis por funil e classificação comercial das etapas (`REUNIAO_MARCADA`, `RD`, `RP`, `GANHO`, `PERDIDO`). No funil de Negócios: reuniões de diagnóstico e proposta, PDF da proposta versionado (com leitura por IA opcional), valor original e final, fechamento, reabertura, cancelamento e plano do projeto. Em Negócios, a aba "Leads Designados" mostra os leads por responsável.
- **Projetos (`/projetos` e `/projetos/[id]`)**: execução dos projetos ganhos (etapas por unidade, equipe, prazos, pendências do cliente, conclusão e cancelamento, notificações internas).
  - **Cards aguardando plano** (D1): seção em `/projetos` para a Diretoria de Projetos montar e confirmar o plano dos Cards de Negócios na etapa de proposta, sem abrir o Card inteiro. A Presidência vê em modo leitura. API: `GET /api/cards/awaiting-plan?situacao=pendente|confirmado`.
- **Painéis (`/paineis`)**: visões Geral, Negócios e Projetos com gráficos próprios (sem biblioteca), filtros na URL e detalhamento; também `/paineis/unidades/[code]`, `/paineis/membros/[userId]` e `/paineis/diretorio`.
- **Tarefas (`/tasks`)** e **Solicitações entre unidades (`/requests`)**. Em Gente, o funil também pode ser visto como quadro livre de tarefas.
- **Equipe (`/team`)**: aprovação de novos membros, cargos, vínculos e auditoria.
- **Ferramentas de Negócios (`/tools`)**, para Negócios e Presidência:
  - **Minerador de Leads** (`/tools/lead-miner`): busca empresas, analisa o site, calcula score, mapa, ficha, atribuição, triagem e exportação CSV.
  - **Triagem de Leads** (`/tools/lead-filter`): aprovação ou descarte rápido.
  - **Planilha de Leads** (`/tools/lead-sheet`): importação e anotação (Excel/CSV) e conversão do lead em Card do funil.
  - **Precificação** (`/tools/pricing`): simulação de preço do projeto e propostas salvas.
- **Financeiro mínimo (AdmJurFin)**: lançamentos de entrada e saída na aba de ferramentas de `/setores/admjurfin` (`/api/finance`, restrito a AdmJurFin e Presidência).

> **Ainda não implementado.** O hub `/tools` e a aba "Ferramentas" de `/setores/[dept]` exibem cartões de AdmJurFin, Gente e Mídias (gerador de minutas, emissor de faturas e recibos, simulador tributário, PDI, banco de horas, avaliação 360°, certificados, calendário editorial, brand kit, gerador de briefings/copy com IA, central de links). Esses cartões têm conteúdo fixo no código, sem página, API nem dados próprios: são ideias planejadas, não ferramentas.

---

## 🔐 Acesso, Hierarquia & Permissões

- **Login somente com Google Workspace do domínio em `ALLOWED_EMAIL_DOMAIN`** (padrão `scitecjr.com`; Auth.js). O domínio é verificado no servidor (`email_verified` + claim `hd` + sufixo do e-mail); o parâmetro `hd` do Google é só uma dica visual.
- **Primeiro acesso = PENDENTE**: a pessoa só vê "Aguardando aprovação" até um Gerente de Departamento (ou a Presidência) aprová-la no seu departamento. E-mails em `ADMIN_EMAILS` entram direto como Presidente.
- **Estrutura**: cada pessoa pertence a **um departamento** (Negócios, AdmJurFin, Gente, Mídias) e pode participar de **vários setores** (Tecnologia e Software, Engenharia e Inovação, Design e Concepção, Ciência e Consultoria, Dados e Inteligência).
- **Tipos**: Presidente, Vice-presidente, Gerente de Departamento, Gerente de Setor e Assessor. Um gerente por departamento e um por setor (garantido no banco). Papéis de direção (ex.: Diretoria de Projetos) ficam na tabela `OrgRole`.
- **Permissões verificadas no servidor em todas as APIs**. A matriz vive em um único arquivo, `lib/permissions.ts`, usado pelo servidor e pela interface.
- Mudanças de cargo/vínculo/status ficam no **AuditLog** (Equipe → Auditoria). Contas saem por desativação, não exclusão.

---

## 🛠️ Tecnologias Utilizadas

- **Runtime:** Node.js 24 (é a versão do `Dockerfile` e do CI; não há `.nvmrc` nem `engines` no `package.json`) e npm
- **Framework:** [Next.js 14](https://nextjs.org/) (App Router, Server Components & Route Handlers, saída `standalone`)
- **Linguagem:** [TypeScript](https://www.typescriptlang.org/)
- **Estilização:** [Tailwind CSS](https://tailwindcss.com/) com tokens e tema claro/escuro (`docs/DESIGN.md`)
- **Banco de Dados & ORM:** [Prisma 5](https://www.prisma.io/) com PostgreSQL 16 (o mesmo do CI; Neon em produção)
- **Autenticação:** [Auth.js](https://authjs.dev/) (NextAuth v5) com Google
- **Testes:** Vitest, Testing Library, fast-check
- **Drag & Drop:** [@dnd-kit](https://dndkit.com/)
- **Ícones & UI:** [Lucide React](https://lucide.dev/), [Sonner](https://sonner.emilkowal.ski/)
- **Planilhas:** [XLSX (SheetJS)](https://sheetjs.com/) · **Mapa:** Leaflet

---

## 📦 Como Instalar e Rodar Localmente

### 1. Clonar o repositório
```bash
git clone https://github.com/brinelso/Sistema-de-controle-interno.git
cd Sistema-de-controle-interno
```
Este é o fork de trabalho; o repositório original é `https://github.com/Lauand49/Sistema-de-controle-interno`.

### 2. Instalar dependências
Use Node 24 (o mesmo do `Dockerfile` e do CI).
```bash
npm install
```

### 3. Subir um Postgres local
Use o PostgreSQL 16, o mesmo do CI (as migrações exigem no mínimo o 13, por `gen_random_uuid`). Exemplo com Homebrew (macOS):
```bash
brew install postgresql@16
brew services start postgresql@16
/opt/homebrew/opt/postgresql@16/bin/createdb scitec_dev
/opt/homebrew/opt/postgresql@16/bin/createdb scitec_test   # só para testes de integração e demonstração
```

### 4. Configurar variáveis de ambiente
```bash
cp .env.example .env
cp .env.test.example .env.test
```
**`.env`** (app). Cada variável está comentada no `.env.example`:
- Obrigatórias: `DATABASE_URL` (ex.: `.../scitec_dev`) e `AUTH_SECRET` (`npx auth secret` ou `openssl rand -base64 32`).
- Login com Google: `AUTH_GOOGLE_ID` e `AUTH_GOOGLE_SECRET` (redirect autorizado `<URL do site>/api/auth/callback/google`). Em produção são obrigatórias (`lib/env.ts`).
- Organização: `ALLOWED_EMAIL_DOMAIN` (padrão `scitecjr.com`) e `ADMIN_EMAILS` (entram direto como Presidente).
- `DEV_LOGIN="true"`: para testar sem Google. Só funciona com `npm run dev` (`NODE_ENV=development`, ver `auth.config.ts`): aparece um login que aceita qualquer e-mail do domínio permitido, sem senha. Não existe no build de produção, e `lib/env.ts` recusa a variável em produção.
- Opcionais (Minerador e leitura do PDF da proposta): `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_MONTHLY_LIMIT`, `GOOGLE_PLACES_API_KEY`, `PLACES_MONTHLY_LIMIT`, `PAGESPEED_API_KEY`, `PAGESPEED_MONTHLY_LIMIT`. Vazias, as funções rodam sem IA ou sem o enriquecimento.
- Produção: lista completa e riscos em `docs/DEPLOY-VARIAVEIS.md`.

**`.env.test`** (testes de integração e demonstração): só `TEST_DATABASE_URL`, apontando para um banco **cujo nome termina em `_test`** (ex.: `scitec_test`). Os testes e os scripts de demonstração apagam dados e recusam qualquer outro nome (`tests/support/assert-test-db.ts`). Nunca aponte para `scitec_dev` nem para produção.

### 5. Criar as tabelas e popular dados de exemplo
```bash
npm run db:migrate                               # prisma migrate deploy
SEED_CONFIRM_DB=scitec_dev npm run db:seed       # APAGA os dados atuais e recria os de exemplo
# ou, em um passo só:
SEED_CONFIRM_DB=scitec_dev npm run db:setup      # migrate deploy + seed
```
**O seed apaga usuários, funis, tarefas, leads etc.** A trava em `prisma/seed-guard.ts` deixa rodar direto só em banco `*_test`; em qualquer outro banco exige `SEED_CONFIRM_DB=<nome exato do banco>`, e nunca roda com `NODE_ENV=production`. O seed cria o Presidente de referência (`joao.vaz@scitecjr.com`), uma Vice, gerentes, assessores e um usuário pendente.

> Mudou o `schema.prisma`? Gere a migração com `npm run db:migrate:dev -- --name descricao` e confira se o SQL não remove os índices parciais `User_one_manager_per_department` e `SectorMember_one_manager_per_sector` (ver comentário no topo do schema e `AGENTS.md`).

### 6. Iniciar o servidor de desenvolvimento
```bash
npm run dev
```

Acesse no navegador: **[http://localhost:3000](http://localhost:3000)**

---

## ✅ Testes e Verificações

| Comando | O que faz | Precisa de banco? |
|---|---|---|
| `npm test` | Vitest, offline (rede bloqueada em `tests/setup/no-network.ts`); os testes de integração ficam pulados | não |
| `npx tsc --noEmit` | confere os tipos do app (`npm run typecheck:tests` confere `tests/`) | não |
| `npm run build` | `prisma generate` + `next build` | não |
| `npm run test:int` | `RUN_DB_TESTS=1 vitest run integration/`; **só** com `TEST_DATABASE_URL` de banco `*_test`; nunca usa `DATABASE_URL` | sim (`scitec_test`) |

- **`npm run lint` não funciona hoje:** o script chama `next lint`, mas o projeto não tem ESLint instalado nem configurado. Não use como verificação até configurar.
- **Integração e demonstração disputam o mesmo `scitec_test`.** A demonstração cria gerentes oficiais `[DEMO]`, que conflitam com as suítes que criam gerentes (índice de um gerente por departamento), e os testes apagam linhas `[DEMO]`. Ordem segura:
  ```bash
  npm run demo:fixtures:clean   # tira a demonstração
  npm run test:int              # integração em banco limpo
  npm run demo:fixtures         # recarrega a demonstração
  npm run demo:verify           # confere os números
  ```
  Desligue qualquer `next dev` ligado ao `scitec_test` enquanto o `test:int` roda.

---

## 🎬 Demonstração (dados fictícios `[DEMO]`)

Os scripts em `scripts/demo/` usam **apenas** `TEST_DATABASE_URL` (de `.env.test`), conferem que o banco conectado termina em `_test` e ignoram `DATABASE_URL`.

- `npm run demo:fixtures`: carrega (ou recarrega) a demonstração. Tudo tem o prefixo `[DEMO]` e as pessoas usam e-mail `demo.<nome>@scitecjr.com`. É idempotente: repetir dá as mesmas contagens, com datas relativas ao dia da execução.
- `npm run demo:verify`: **só leitura**. Compara os números dos serviços reais com consultas SQL independentes, para a Etapa 11 (Home, painel de Negócios e execução; tabela em `/tmp/demo-verify.txt`) e para a Etapa 12 (`/paineis`; tabela em `/tmp/demo-verify-etapa12.txt`), e sai com código 1 se algum divergir. A quantidade de indicadores não é fixa no código: na execução de 21/12/2026 foram 102 (Etapa 11) e 830 (Etapa 12), todos batendo. As contagens dependem do banco inteiro de teste: rode-o depois de `demo:fixtures`, com o banco sem resíduos de outros testes.
- `npm run demo:fixtures:clean`: apaga só os registros `[DEMO]` e confirma que as contagens ficaram em zero.

**Personas** (em `scripts/demo/fixtures.ts`): `demo.presidente@`, `demo.vice@`, `demo.diretoria.projetos@` (Diretoria de Projetos), `demo.gerente.negocios@`, `demo.assessor.negocios1@` a `demo.assessor.negocios3@`, `demo.assessor.midias@`, além de gerentes e membros dos setores (Tecnologia, Dados, Design).

**Ver a demonstração no navegador:** rode o app apontado para o banco de teste e entre pelo login de desenvolvimento com o e-mail de uma persona (sem senha):
```bash
DATABASE_URL="<a mesma URL do TEST_DATABASE_URL>" DEV_LOGIN=true npm run dev
```

---

## 📜 Scripts Disponíveis

- `npm run dev`: Inicia o servidor Next.js em modo desenvolvimento.
- `npm run build`: Gera o Prisma Client e o build otimizado de produção.
- `npm run start`: Executa o servidor compilado em produção.
- `npm run prisma:generate`: Regenera os tipos do Prisma Client.
- `npm run db:migrate`: Aplica as migrações pendentes (`prisma migrate deploy`).
- `npm run db:migrate:dev`: Cria uma nova migração a partir do schema.
- `npm run db:seed`: Recria os dados de exemplo (**apaga os dados atuais**). Só roda em banco `*_test` ou com `SEED_CONFIRM_DB=<nome do banco>`.
- `npm run db:setup`: Migrações + seed (mesma trava).
- `npm test`: Roda os testes (Vitest), sem acesso à rede.
- `npm run test:watch`: Testes em modo observação.
- `npm run typecheck:tests`: Confere os tipos dos testes (`tsconfig.test.json`).
- `npm run test:int`: Testes de integração com Postgres (só banco `*_test`).
- `npm run demo:fixtures` / `demo:verify` / `demo:fixtures:clean`: Demonstração (ver acima).
- `npm run lint`: **não funciona** (sem ESLint configurado).

---

## ⛏️ Minerador de Leads

Em **Ferramentas → Minerador de Leads** (Negócios e Presidência): busca empresas por bairro/cidade/UF e nicho no OpenStreetMap (e no Google Places, se houver chave), analisa o site de cada uma, calcula um score e acumula tudo numa base única com ranking, mapa, ficha, atribuição de responsável, envio para a triagem e exportação CSV.

- `GEMINI_API_KEY` (opcional): ativa a análise por IA. Sem ela, as minerações rodam sem IA. `GEMINI_MODEL` e `GEMINI_MONTHLY_LIMIT` também são opcionais (ver `.env.example`).
- Detalhes e limitações: `docs/PLANO-INTEGRACAO.md` (seção 8.2) e `.kiro/specs/lead-miner/`.

---

## 🔁 Adaptar para outra Empresa Júnior

Princípio (decisão ainda em proposta): **uma instância por EJ** (deploy e banco próprios), com o que varia em poucos módulos de configuração e em dados. Não há multi-tenant nem tabela de organização.

**Já configurável:**
- Domínio de login e administradores iniciais: `ALLOWED_EMAIL_DOMAIN` e `ADMIN_EMAILS` (`auth.config.ts`, `lib/env.ts`).
- Navegação (rótulos, ícones por unidade, rotas, lista de ferramentas): `DEFAULT_NAV_CONFIG` em `lib/navigation/config.ts`; unidades com seção de execução no painel: `EXECUTION_DASHBOARD_UNIT_CODES` no mesmo arquivo.
- Fluxo comercial: `COMMERCIAL_CONFIG` em `lib/commercial/config.ts` (unidade de vendas `salesUnitCode`, rótulos e etapas padrão do funil, nomes dos campos do Card, limites de anexos). Os nomes das etapas de cada funil são dados (tabela `Phase`, editáveis na interface); os campos padrão estão em `lib/funnel-template.ts`.

**Ainda exige mudar código:**
- Marca "SciTec" em telas e textos (ex.: `app/layout.tsx`, `components/navigation/Sidebar.tsx`, `components/navigation/SciTecNavbar.tsx`, `app/tools/page.tsx`; cerca de 34 arquivos em `app/`, `components/` e `lib/`).
- Departamentos e setores: `DEPARTMENTS` e `SECTORS` em `lib/permissions.ts` precisam bater com a tabela `Unit`, criada pelas migrações (`prisma/migrations/20260929000000_init`).
- Mapeamento unidade → diretoria (`Unit.reportsToRoleId` → `OrgRole`), fixo no SQL da migração `prisma/migrations/20261205160857_execucao_projetos`.
- Literais `'NEGOCIOS'` que ainda não leem `COMMERCIAL_CONFIG.salesUnitCode` (ex.: `app/page.tsx`, `app/pipe/page.tsx`, `app/requests/page.tsx`, `app/tools/page.tsx`, `app/setores/[dept]/page.tsx`, `lib/dashboards/service.ts`, `components/kanban/KanbanBoard.tsx`, modais em `components/modals/`).
- Contato do Minerador no User-Agent do OpenStreetMap: `OSM_USER_AGENT` em `lib/leads/config.ts` (`contato@scitecjr.com`; o OSM exige um contato real do operador).

---

## ⚙️ CI

`.github/workflows/ci.yml` roda em todo pull request e em push na `main`, sem segredos da EJ e com permissão só de leitura. Os dois jobs rodam em paralelo.

- **Job `verificar`** (Node 24, sem banco): `npm ci` → `npx prisma generate` → `npx tsc --noEmit` → `npm test` (offline) → `npm run build`.
- **Job `integracao`** (Node 24, PostgreSQL 16 descartável): cada execução sobe um container `postgres:16` novo, com o banco exclusivo `scitec_ci_test` e usuário e senha que só existem nesse container. O job aplica as migrações num banco vazio (`npx prisma migrate deploy`, sem seed e sem demo) e roda `npm run test:int`. Ele **falha** se o banco não subir, se a migração falhar, se algum teste falhar, se o log trouxer `[integração] PULADOS`, se o resumo do Vitest tiver arquivos `skipped` ou se nenhum arquivo de teste passar. Não depende do `scitec_test` local, da demo nem de credenciais da EJ.

O CI não roda `demo:verify` (precisa da demo carregada) nem `lint` (sem ESLint configurado).

---

## 🚀 Deploy

Imagem Docker (`Dockerfile`, Node 24 / Debian 12; alvo `migrator` para `prisma migrate deploy`) para Cloud Run (`cloudbuild.yaml`, `cloudrun.service.yaml`). Guias: `docs/DEPLOY-CLOUD-RUN.md`, `docs/DEPLOY-BANCO.md`, `docs/DEPLOY-VARIAVEIS.md` e `docs/DEPLOY-GUIA-PRESIDENTE.md`. Nada foi implantado até agora (ver `docs/HANDOFF.md`).

---

Desenvolvido para a **SciTec jr.** 🚀
