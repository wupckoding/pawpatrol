# PawPatrol

Painel interno do time: cada funcionário tem sua conta, seus grupos e seus links para verificar.
O admin envia os links, acompanha quem está trabalhando e descobre de quem é cada link.

## O que tem

- **Mesa estilo macOS**: barra de menu, dock, janelas e widgets (progresso, ranking, online agora, relógio).
- **Funcionário**: vê só os próprios links, por grupo; marca *Funciona* / *Quebrado*, com observação.
- **Admin**: cria contas, envia links em lote (colar ou .txt/.csv), filtra, inicia "nova rodada".
- **Atividade**: links verificados por dia, tempo ativo, quem está online, quem está parado.
- **De quem é o link?** `⌘K` / `Ctrl+K` no painel, ou `GET /api/v1/lookup?url=...` com chave de API (Ajustes).

## Stack

Next.js 16 (App Router, Server Actions) · TypeScript · Tailwind CSS 4 · PostgreSQL 16 · Docker + Caddy (HTTPS automático).

Segurança: senhas com Argon2id, sessões em cookie `httpOnly` com apenas o hash no banco, bloqueio após 8 logins
errados em 15 min, SQL sempre parametrizado, validação com Zod, cabeçalhos de segurança (CSP, HSTS, anti-iframe),
permissão conferida no servidor em toda página e ação.

## Como o projeto está organizado

```
src/
├─ app/                      Telas (cada pasta é um endereço do painel)
│  ├─ login/                 Tela de entrada
│  ├─ trocar-senha/          Primeiro acesso: criar a própria senha
│  ├─ (desk)/                Tudo que aparece depois do login (a "mesa")
│  │  ├─ page.tsx            Início: widgets do funcionário ou do admin
│  │  ├─ links/              Meus links (funcionário)
│  │  ├─ settings/           Ajustes: senha e chaves de API
│  │  └─ admin/              Só admin: links, equipe, atividade
│  ├─ api/heartbeat/         Registra o tempo ativo (1 chamada por minuto)
│  ├─ api/v1/lookup/         "De quem é este link?" para outros painéis
│  └─ globals.css            Cores, vidro, dock e todas as animações
├─ components/               Peças visuais
│  ├─ shell.tsx              Barra de menu, dock, busca ⌘K e presença
│  ├─ ui.tsx                 Janela, widget, anel, barras, avatar, etiquetas
│  ├─ links-board.tsx        Lista de links do funcionário
│  ├─ forms.tsx              Todos os formulários e botões de ação
│  ├─ clock-widget.tsx       Relógio analógico
│  └─ count-up.tsx           Números que contam de 0 até o valor
├─ lib/                      Regras e dados (nada visual)
│  ├─ actions.ts             Tudo que altera dados: login, marcar link, enviar links...
│  ├─ data.ts                Todas as consultas de leitura
│  ├─ auth.ts                Sessão e permissões
│  ├─ schema.ts              Tabelas do banco
│  ├─ bootstrap.ts           Cria tabelas e o admin inicial ao ligar
│  ├─ url.ts                 Normaliza links e lê a lista colada pelo admin
│  ├─ format.ts              "há 3 min", "1h 20min", porcentagens
│  └─ db.ts / password.ts    Conexão com o banco e regras de senha
└─ proxy.ts                  Sem sessão, manda para o login
```

Regra simples: **tela** em `app/`, **peça visual** em `components/`, **regra ou dado** em `lib/`.

## Rodar local

```bash
cp .env.example .env   # ajuste DATABASE_URL para o seu Postgres local, ex.:
# DATABASE_URL=postgres://postgres@127.0.0.1:5432/pawpatrol
npm install
npm run dev
```

As tabelas e o admin inicial são criados sozinhos no primeiro boot.

## Deploy na VPS

Pré-requisitos: Docker instalado e um domínio apontando para o IP da VPS.

```bash
cp .env.example .env    # preencha senhas e DOMAIN
docker compose up -d --build
```

Backup do banco:

```bash
docker compose exec db pg_dump -U pawpatrol pawpatrol | gzip > backup-$(date +%F).sql.gz
```
