<div align="center">

<img src="src/app/icon.svg" width="88" alt="PawPatrol" />

# PawPatrol

**O painel do time: cada pessoa com seus links, e você sabendo quem está trabalhando.**

![Next.js](https://img.shields.io/badge/Next.js-16-000?logo=nextdotjs)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=fff)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-06b6d4?logo=tailwindcss&logoColor=fff)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169e1?logo=postgresql&logoColor=fff)
![Docker](https://img.shields.io/badge/Docker-pronto-2496ed?logo=docker&logoColor=fff)

<img src="docs/screenshots/admin-inicio.jpg" alt="Início do administrador" width="100%" />

</div>

## O que é

Um painel interno, claro e direto (com tema escuro), para organizar um time que verifica links todos os dias.

- O **admin** cria as contas, carrega os links no estoque, distribui para cada pessoa e acompanha o andamento ao vivo.
- O **funcionário** vê só os próprios links, separados por grupo, e marca cada um como *Funciona* ou *Quebrado*.
- Um **líder** pode montar a própria equipe e repassar links para quem ele trouxe.
- Ranking, elos, insígnias e chat mantêm o time motivado e em contato.
- Qualquer link pode ser rastreado até o funcionário e o grupo de onde veio.

## Telas

> As imagens abaixo são de uma versão anterior; o painel atual tem mais abas (Ranking, Chat, Avisos, PDFs).

| Funcionário: meus links | Admin: quem está trabalhando |
| :---: | :---: |
| <img src="docs/screenshots/funcionario-links.jpg" alt="Lista de links do funcionário" /> | <img src="docs/screenshots/admin-atividade.jpg" alt="Atividade do time" /> |
| **Admin: envio e lista de links** | **De quem é este link?** (`⌘K`) |
| <img src="docs/screenshots/admin-links.jpg" alt="Envio de links" /> | <img src="docs/screenshots/de-quem-e-o-link.jpg" alt="Busca do dono do link" /> |
| **Admin: equipe** | **Admin: detalhes de um funcionário** |
| <img src="docs/screenshots/admin-equipe.jpg" alt="Equipe" /> | <img src="docs/screenshots/admin-funcionario.jpg" alt="Detalhes de um funcionário" /> |
| **Funcionário: início** | **Tema escuro** |
| <img src="docs/screenshots/funcionario-inicio.jpg" alt="Início do funcionário" /> | <img src="docs/screenshots/admin-inicio-escuro.jpg" alt="Início no tema escuro" /> |

<div align="center">
<img src="docs/screenshots/login.jpg" alt="Tela de login" width="58%" />
&nbsp;
<img src="docs/screenshots/celular-inicio.jpg" alt="Início no celular" width="17%" />
&nbsp;
<img src="docs/screenshots/celular-links.jpg" alt="Links no celular" width="17%" />
</div>

## Recursos

**Trabalho**

| | |
| --- | --- |
| **Estoque e distribuição** | O admin carrega os links (colar a lista ou `.txt` / `.csv`) e envia por quantidade: o painel sorteia do estoque. Duplicados e linhas inválidas são ignorados. |
| **Verificação** | *Funciona* / *Quebrado*, motivo com um toque ("Erro 404", "Não carrega"…), observação e desfazer. |
| **Prova de trabalho** | Tempo mínimo por link, print obrigatório por sorteio ou para links quebrados, links de controle e nota de confiabilidade. O admin aprova ou recusa os prints em Auditoria. |
| **Equipes** | Cada funcionário pode ter a própria equipe e repassar links pendentes para ela. |
| **PDF ON / OFF** | Uma luz ao lado do nome, visível para todos, diz se o trabalho está liberado. |
| **Meta do dia** | Meta de links por dia, com progresso no início de cada pessoa. |
| **Nova rodada** | Volta os links para "pendente" (de uma pessoa ou do time) sem apagar o histórico. |
| **Exportar** | A lista de links (com os filtros da tela) sai em CSV, pronta para o Excel. |
| **De quem é o link?** | `⌘K` / `Ctrl+K` no painel, ou pela API para integrar com outro sistema. |

**Acompanhamento**

| | |
| --- | --- |
| **Ao vivo** | Quem está online, o que cada um fez hoje e quem está parado, atualizado sozinho. |
| **Por pessoa** | Página de cada funcionário: dia a dia dos últimos 14 dias, grupos e últimas verificações. |
| **Atividades** | Links enviados, prints avaliados, contas criadas, metas batidas e recordes. |
| **Aparelhos conectados** | Cada pessoa vê onde está logada e pode sair dos outros aparelhos. |

**Motivação**

| | |
| --- | --- |
| **Ranking** | Pontos por link, print aprovado e meta batida; quem não bate a meta em dia de trabalho perde pontos. Visão de hoje, semana, mês e geral. |
| **Elos** | De Ferro a Challenger, pelos pontos acumulados, com emblemas próprios. |
| **Insígnias e sequência** | Conquistas por marcos (links, metas, sequência de dias, semanas em 1º) e a sequência 🔥 de dias batendo a meta. |
| **Destaques da semana** | Melhor da semana, quem mais subiu e maior sequência, com foto, no início de todos. |
| **Avisos automáticos** | Meta batida, recorde, novo elo e nova insígnia avisam o time, com som e confete. |

**Comunicação**

| | |
| --- | --- |
| **Chat** | Conversas diretas e grupos (Geral e por equipe), com áudio, foto, arquivos, figurinhas, responder, reações, "digitando", busca e mensagem fixada. |
| **Mini perfil** | Clicar no nome ou na foto mostra frase, elo, pontos, posição e insígnias da pessoa. |
| **Avisos** | O admin publica avisos com texto, foto e áudio; chegam como notificação e podem ficar fixados no painel. |
| **PDFs** | Área para o admin subir os PDFs do time. |
| **Perfil** | Foto, cor, frase de destaque e senha. |

**Geral**

| | |
| --- | --- |
| **Contas** | Só o admin (ou o líder, para a própria equipe) cria. Senha provisória, com troca obrigatória no primeiro acesso. |
| **Tema** | Claro ou escuro, e funciona no celular. |
| **Animações** | Em todo o painel; desligadas para quem usa "reduzir movimento" no sistema. |

## Ver funcionando em 1 minuto (demonstração)

Com o [Docker](https://docs.docker.com/get-docker/) instalado:

```bash
git clone https://github.com/wupckoding/pawpatrol.git
```

```bash
cd pawpatrol
```

```bash
docker compose -f docker-compose.demo.yml up --build
```

Abra <http://localhost:3000> e entre com uma das contas de exemplo:

| Papel | Usuário | Senha |
| --- | --- | --- |
| Administrador | `admin` | `PawPatrol-Admin-1` |
| Funcionária | `maria` | `PawPatrol-Func-1` |

Também existem `joao`, `ana`, `carlos` e `bia`, com a mesma senha de funcionário.

> [!WARNING]
> As contas de exemplo só existem quando `SEED_DEMO=true`. Nunca ligue essa opção em produção: as senhas são públicas.

## Colocar no ar (VPS)

**Jeito rápido:** entre na VPS como root e rode uma linha. Ela instala o Docker, baixa o projeto, cria senhas
aleatórias e liga tudo; no fim mostra o endereço e a senha provisória do admin.

```bash
curl -fsSL https://raw.githubusercontent.com/wupckoding/pawpatrol/main/deploy.sh | bash
```

Assim o painel abre em `http://IP-DA-VPS`. Com um domínio já apontado para a VPS, passe o domínio e o HTTPS sai sozinho:

```bash
curl -fsSL https://raw.githubusercontent.com/wupckoding/pawpatrol/main/deploy.sh | bash -s -- painel.seudominio.com
```

Rodar de novo atualiza o painel e mantém o banco e as senhas.

**Jeito manual:**

Você precisa de uma VPS com [Docker](https://docs.docker.com/engine/install/), das portas 80 e 443 abertas e de um
domínio apontando para o IP dela.

```bash
git clone https://github.com/wupckoding/pawpatrol.git
```

```bash
cd pawpatrol
```

```bash
cp .env.example .env
```

Preencha no `.env` as senhas e o `DOMAIN`, depois:

```bash
docker compose up -d --build
```

O Caddy emite o certificado HTTPS sozinho. As tabelas e o admin inicial (`ADMIN_USERNAME` / `ADMIN_PASSWORD`)
são criados no primeiro boot, e a troca de senha é exigida no primeiro login.

Para atualizar depois: `git pull` e de novo `docker compose up -d --build`. Para ver se está tudo de pé:
`docker compose ps` (o serviço `app` deve aparecer como `healthy`).

Backup do banco:

```bash
docker compose exec db pg_dump -U pawpatrol pawpatrol | gzip > backup-$(date +%F).sql.gz
```

## Integração: de qual funcionário veio este link?

Crie uma chave em **Perfil → Integração com outro painel** e chame:

```bash
curl -G "https://SEU-DOMINIO/api/v1/lookup" \
  --data-urlencode "url=https://exemplo.com/pagina" \
  -H "Authorization: Bearer pp_SUA_CHAVE"
```

```json
{
  "url": "https://exemplo.com/pagina",
  "found": true,
  "matches": [
    {
      "match": "exact",
      "url": "https://exemplo.com/pagina",
      "title": "Página de exemplo",
      "status": "ok",
      "checked_at": "2026-12-20T18:58:57.672Z",
      "group": "Grupo 01",
      "employee": { "name": "Maria Souza", "username": "maria", "active": true }
    }
  ]
}
```

A comparação ignora `http/https`, `www.` e a barra final. O campo `match` diz o quanto o resultado é confiável:
`exact` (mesmo endereço), `similar` (mesmo endereço com outros parâmetros depois do `?`) ou `partial` (só um trecho bate).

## Segurança

- Senhas com **Argon2id**; no banco fica só o hash.
- Sessão em cookie `httpOnly`; o banco guarda apenas o hash do token.
- Bloqueio após **8 senhas erradas em 15 minutos** para o mesmo usuário e endereço IP.
- SQL sempre parametrizado e entradas validadas com Zod.
- Permissão conferida **no servidor** em toda página e em toda ação.
- Cabeçalhos de segurança: CSP, HSTS, bloqueio de iframe e `noindex`.
- O banco não fica exposto na internet, só dentro da rede do Docker.

> [!NOTE]
> O **tempo ativo** conta os minutos em que a pessoa mexeu no painel. É um bom indicador, mas não é relógio de ponto:
> dá para deixar a aba aberta mexendo o mouse. Por isso o painel sempre mostra o tempo ao lado dos links verificados.

## Como o projeto está organizado

Regra simples: **tela** em `app/`, **peça visual** em `components/`, **regra ou dado** em `lib/`.

```
src/
├─ app/                      Telas (cada pasta é um endereço do painel)
│  ├─ login/                 Tela de entrada
│  ├─ trocar-senha/          Primeiro acesso: criar a própria senha
│  ├─ (desk)/                Tudo que aparece depois do login (a "mesa")
│  │  ├─ page.tsx            Início: indicadores do funcionário ou do admin
│  │  ├─ links/              Meus links (funcionário)
│  │  ├─ ranking/            Ranking, elos, insígnias e recordes
│  │  ├─ team/ e people/     Minha equipe (líder) e o time inteiro
│  │  ├─ chat/               Conversas e grupos
│  │  ├─ avisos/ e pdfs/     Avisos do admin e PDFs do time
│  │  ├─ settings/           Perfil: foto, frase, senha, aparelhos e chaves de API
│  │  └─ admin/              Só admin: links, equipe (e cada pessoa), ao vivo e auditoria
│  ├─ api/                   Rotas: presença, chat, mídia, perfil, exportação, saúde e lookup
│  └─ globals.css            Cores (claro e escuro), botões, campos e todas as animações
├─ components/               Peças visuais
│  ├─ shell.tsx              Barra lateral, barra superior, busca ⌘K, tema, sons e presença
│  ├─ ui.tsx                 Painel, cartão, indicador, anel, barras, avatar, etiquetas
│  ├─ links-board.tsx        Lista de links do funcionário
│  ├─ chat-board.tsx         Chat inteiro
│  ├─ live-board.tsx         Quem está trabalhando agora
│  ├─ elo.tsx                Emblemas dos elos
│  ├─ mini-profile.tsx       Popup de perfil
│  ├─ week-stars.tsx         Destaques da semana
│  └─ forms.tsx              Formulários e botões de ação
├─ lib/                      Regras e dados (nada visual)
│  ├─ actions.ts             Tudo que altera dados: login, marcar link, enviar links…
│  ├─ data.ts                Consultas de leitura
│  ├─ board.ts / medals.ts   Pontos, sequência, elos, insígnias e avisos de conquista
│  ├─ chat.ts                Conversas, grupos e não lidas
│  ├─ auth.ts                Sessão e permissões
│  ├─ schema.ts              Tabelas do banco (aplicadas ao ligar)
│  ├─ bootstrap.ts           Cria tabelas e o admin inicial ao ligar
│  ├─ demo.ts                Dados de demonstração (só com SEED_DEMO=true)
│  ├─ url.ts                 Normaliza links e lê a lista colada pelo admin
│  └─ db.ts / password.ts    Conexão com o banco e regras de senha
└─ proxy.ts                  Sem sessão, manda para o login
```

## Desenvolvimento

```bash
npm install
```

```bash
cp .env.example .env
```

Acrescente ao `.env` a conexão com um Postgres local, por exemplo
`DATABASE_URL=postgres://postgres@127.0.0.1:5432/pawpatrol`, e rode:

```bash
npm run dev
```

| Variável | Para que serve |
| --- | --- |
| `DATABASE_URL` | Conexão com o PostgreSQL (ou, no lugar dela, `PGHOST`, `PGUSER`, `PGPASSWORD` e `PGDATABASE`) |
| `ADMIN_USERNAME` / `ADMIN_PASSWORD` | Admin criado no primeiro boot (senha com 10+ caracteres) |
| `APP_TZ` | Fuso usado para "hoje" (padrão `America/Sao_Paulo`) |
| `DOMAIN` | Domínio servido pelo Caddy em produção |
| `SEED_DEMO` | `true` cria contas e dados de exemplo num banco vazio |
| `COOKIE_SECURE` | `false` só para testar em `http://` local |
