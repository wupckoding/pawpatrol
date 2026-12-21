#!/usr/bin/env bash
# Coloca o PawPatrol no ar numa VPS Linux (Ubuntu/Debian), como root.
#
#   Sem domínio (acesso por http://IP-DA-VPS):
#     curl -fsSL https://raw.githubusercontent.com/wupckoding/pawpatrol/main/deploy.sh | bash
#   Com domínio já apontado para a VPS (HTTPS automático):
#     curl -fsSL https://raw.githubusercontent.com/wupckoding/pawpatrol/main/deploy.sh | bash -s -- painel.seudominio.com
#
# Pode rodar de novo quando quiser: atualiza o código e mantém o banco e as senhas.
set -euo pipefail

REPO=https://github.com/wupckoding/pawpatrol.git
DIR=${PAWPATROL_DIR:-/opt/pawpatrol}
DOMAIN_ARG=${1:-}

say() { printf '\n\033[1;35m▸ %s\033[0m\n' "$*"; }
secret() { od -An -N"$1" -tx1 /dev/urandom | tr -d ' \n'; }

# 1. Docker e git
if ! command -v docker >/dev/null; then
  say "Instalando o Docker"
  curl -fsSL https://get.docker.com | sh
fi
if ! command -v git >/dev/null; then
  say "Instalando o git"
  apt-get update -qq && apt-get install -y -qq git
fi

# 2. Código
if [ -d "$DIR/.git" ]; then
  say "Atualizando o código em $DIR"
  git -C "$DIR" pull --ff-only
else
  say "Baixando o código para $DIR"
  git clone --depth 1 "$REPO" "$DIR"
fi
cd "$DIR"

# 3. Configuração (.env): criada só na primeira vez, com senhas aleatórias
NEW_ADMIN_PASSWORD=
if [ ! -f .env ]; then
  say "Criando o arquivo .env com senhas novas"
  NEW_ADMIN_PASSWORD="Pp-$(secret 8)"
  umask 077
  cat > .env <<ENV
POSTGRES_PASSWORD=$(secret 24)
ADMIN_USERNAME=admin
ADMIN_PASSWORD=$NEW_ADMIN_PASSWORD
APP_TZ=America/Sao_Paulo
DOMAIN=:80
COOKIE_SECURE=false
ENV
fi
if [ -n "$DOMAIN_ARG" ]; then
  say "Usando o domínio $DOMAIN_ARG (HTTPS automático)"
  sed -i "s|^DOMAIN=.*|DOMAIN=$DOMAIN_ARG|; s|^COOKIE_SECURE=.*|COOKIE_SECURE=true|" .env
  grep -q '^COOKIE_SECURE=' .env || echo "COOKIE_SECURE=true" >> .env
fi

# 4. Sobe tudo
say "Construindo e ligando o painel (leva alguns minutos na primeira vez)"
docker compose up -d --build

say "Esperando o painel responder"
ok=
for _ in $(seq 1 60); do
  if [ "$(docker inspect -f '{{.State.Health.Status}}' "$(docker compose ps -q app)" 2>/dev/null)" = healthy ]; then ok=1; break; fi
  sleep 3
done
if [ -z "$ok" ]; then
  echo "O painel não respondeu a tempo. Veja o que aconteceu com:  cd $DIR && docker compose logs app"
  exit 1
fi

DOMAIN=$(grep '^DOMAIN=' .env | cut -d= -f2)
if [ "$DOMAIN" = ":80" ]; then
  IP=$(curl -fsS --max-time 5 https://api.ipify.org 2>/dev/null || hostname -I | awk '{print $1}')
  URL="http://$IP"
else
  URL="https://${DOMAIN%%,*}"
fi

say "PawPatrol no ar: $URL"
if [ -n "$NEW_ADMIN_PASSWORD" ]; then
  echo "  Usuário: admin"
  echo "  Senha provisória: $NEW_ADMIN_PASSWORD   (o painel pede uma nova no primeiro acesso)"
else
  echo "  As contas e senhas continuam as mesmas."
fi
[ "$DOMAIN" = ":80" ] && echo "  Sem domínio o acesso é por http (sem cadeado). Para HTTPS, rode de novo passando o domínio."
exit 0
