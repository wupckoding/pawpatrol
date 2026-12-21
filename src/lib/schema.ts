/** Schema idempotente, aplicado no boot do servidor. */
export const SCHEMA = `
create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  username text not null,
  password_hash text not null,
  role text not null default 'member' check (role in ('admin','member')),
  active boolean not null default true,
  color text not null default '#0a84ff',
  must_change_password boolean not null default true,
  last_seen_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists users_username_key on users (lower(username));

create table if not exists sessions (
  token_hash text primary key,
  user_id uuid not null references users(id) on delete cascade,
  expires_at timestamptz not null,
  ip text,
  user_agent text,
  created_at timestamptz not null default now()
);
create index if not exists sessions_user_idx on sessions (user_id);

create table if not exists login_attempts (
  id bigserial primary key,
  username text not null,
  ip text not null,
  success boolean not null,
  created_at timestamptz not null default now()
);
create index if not exists login_attempts_idx on login_attempts (created_at);

create table if not exists groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner_id uuid not null references users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create unique index if not exists groups_owner_name_key on groups (owner_id, lower(name));

create table if not exists links (
  id uuid primary key default gen_random_uuid(),
  url text not null,
  url_key text not null,
  title text,
  group_id uuid not null references groups(id) on delete cascade,
  owner_id uuid not null references users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','ok','broken')),
  note text,
  checked_at timestamptz,
  created_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now(),
  seq bigserial
);
create unique index if not exists links_group_url_key on links (group_id, url_key);
create index if not exists links_owner_idx on links (owner_id);
create index if not exists links_url_key_idx on links (url_key);

create table if not exists checks (
  id bigserial primary key,
  link_id uuid references links(id) on delete set null,
  user_id uuid not null references users(id) on delete cascade,
  status text not null check (status in ('ok','broken')),
  created_at timestamptz not null default now()
);
create index if not exists checks_user_time_idx on checks (user_id, created_at);
create index if not exists checks_link_idx on checks (link_id);
create index if not exists checks_time_idx on checks (created_at);

create table if not exists activity_days (
  user_id uuid not null references users(id) on delete cascade,
  day date not null,
  active_minutes int not null default 0,
  primary key (user_id, day)
);

create table if not exists api_keys (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  key_hash text not null unique,
  created_by uuid references users(id) on delete set null,
  last_used_at timestamptz,
  created_at timestamptz not null default now()
);

-- Equipes: quem criou a conta de quem (o líder repassa links para a própria equipe).
alter table users add column if not exists leader_id uuid references users(id) on delete set null;
create index if not exists users_leader_idx on users (leader_id);

-- Estoque: link sem dono (owner_id nulo) espera o admin distribuir. "batch" é o lote do envio.
alter table links alter column owner_id drop not null;
alter table links alter column group_id drop not null;
alter table links add column if not exists batch text;
create unique index if not exists links_stock_key on links (url_key) where owner_id is null;
alter table links add column if not exists assigned_by uuid references users(id) on delete set null;
alter table links add column if not exists assigned_at timestamptz;

-- Prova de trabalho.
--   expected: resposta conhecida de um link-isca (só o admin vê)
--   opened_at: quando a pessoa copiou/abriu o link pelo painel
--   roll: sorteio de 0 a 99 que decide se o link pede print
alter table links add column if not exists expected text check (expected in ('ok','broken'));
alter table links add column if not exists opened_at timestamptz;
alter table links add column if not exists roll smallint not null default (floor(random() * 100));
alter table checks add column if not exists seconds int;
alter table checks add column if not exists expected text;

create table if not exists proofs (
  id uuid primary key default gen_random_uuid(),
  link_id uuid references links(id) on delete set null,
  user_id uuid not null references users(id) on delete cascade,
  status text not null check (status in ('ok','broken')),
  url text not null,
  mime text not null,
  data bytea not null,
  review text not null default 'pending' check (review in ('pending','approved','rejected')),
  reviewed_by uuid references users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
alter table proofs alter column data drop not null;
create index if not exists proofs_review_idx on proofs (review, created_at);
create index if not exists proofs_user_idx on proofs (user_id, created_at);

-- Perfil: foto (guardada em avatars; avatar_at muda a cada troca e versiona o endereço) e uma frase.
alter table users add column if not exists avatar_at timestamptz;
alter table users add column if not exists bio text;
create table if not exists avatars (
  user_id uuid primary key references users(id) on delete cascade,
  mime text not null,
  data bytea not null
);

-- Ao vivo: ping_at = o painel está aberto (mesmo sem mexer); last_seen_at = mexeu no painel.
alter table users add column if not exists ping_at timestamptz;

-- Atividades: quem passou links para quem, prints avaliados, contas criadas, quem zerou os links.
-- Também são os avisos: cada pessoa guarda até qual id já viu (users.notif_seen).
create table if not exists events (
  id bigserial primary key,
  kind text not null,
  actor_id uuid references users(id) on delete cascade,
  target_id uuid references users(id) on delete cascade,
  n int,
  detail text,
  created_at timestamptz not null default now()
);
create index if not exists events_target_idx on events (target_id, id desc);
alter table users add column if not exists notif_seen bigint not null default 0;

-- Banners de aviso que o admin deixa no painel para todo mundo.
create table if not exists notices (
  id bigserial primary key,
  body text not null,
  tone text not null default 'info' check (tone in ('info','warn','bad','ok')),
  created_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz
);

-- Chat entre duas pessoas do painel: texto, foto ou áudio.
-- Aba Avisos: cada aviso pode ter foto e áudio, ser editado e ficar (ou não) fixado como banner no topo.
alter table notices add column if not exists pinned boolean not null default true;
alter table notices add column if not exists edited_at timestamptz;
alter table notices add column if not exists image_mime text;
alter table notices add column if not exists image bytea;
alter table notices add column if not exists audio_mime text;
alter table notices add column if not exists audio bytea;
alter table users add column if not exists notices_seen bigint not null default 0;

-- Ranking: conquistas já avisadas. Medalhas têm código simples ("l100"); marcas do dia ou da semana levam a data
-- ("goal:2026-12-21"), para cada uma ser avisada uma vez só.
create table if not exists awards (
  user_id uuid not null references users(id) on delete cascade,
  code text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, code)
);
-- Aba PDFs: arquivos que o admin sobe para todo mundo abrir ou baixar.
create table if not exists pdfs (
  id bigserial primary key,
  title text not null,
  filename text not null,
  size int not null,
  data bytea not null,
  created_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists messages (
  id bigserial primary key,
  from_id uuid not null references users(id) on delete cascade,
  to_id uuid not null references users(id) on delete cascade,
  kind text not null default 'text' check (kind in ('text','image','audio')),
  body text,
  mime text,
  data bytea,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
-- Figurinhas e mensagens apagadas (o conteúdo some, fica só a marca).
alter table messages add column if not exists deleted_at timestamptz;
alter table messages drop constraint if exists messages_kind_check;
alter table messages add constraint messages_kind_check check (kind in ('text','image','audio','sticker','file'));
-- Grupos (room = 'all' ou 'team:<líder>'), respostas, reações, fixados e prévias de link.
alter table messages alter column to_id drop not null;
alter table messages add column if not exists room text;
alter table messages add column if not exists reply_to bigint references messages(id) on delete set null;
alter table messages drop constraint if exists messages_target_check;
alter table messages add constraint messages_target_check check ((to_id is null) <> (room is null));
create index if not exists messages_room_idx on messages (room, id desc) where room is not null;
create table if not exists room_reads (
  user_id uuid not null references users(id) on delete cascade,
  room text not null,
  last_id bigint not null default 0,
  primary key (user_id, room)
);
create table if not exists reactions (
  message_id bigint not null references messages(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  emoji text not null,
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);
create table if not exists chat_pins (
  thread text primary key,
  message_id bigint not null references messages(id) on delete cascade,
  pinned_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists link_previews (
  url text primary key,
  title text,
  description text,
  site text,
  fetched_at timestamptz not null default now()
);
create table if not exists stickers (
  id bigserial primary key,
  mime text not null,
  data bytea not null,
  created_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists messages_from_to_idx on messages (from_id, to_id, id desc);
create index if not exists messages_to_from_idx on messages (to_id, from_id, id desc);
create index if not exists messages_unread_idx on messages (to_id) where read_at is null;

create table if not exists settings (
  key text primary key,
  value text not null
);
`;
