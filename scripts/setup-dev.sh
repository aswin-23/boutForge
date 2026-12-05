#!/usr/bin/env bash
# BoutForge — one-command developer setup (safe to re-run).
#
#   npm run setup                # deps, git hooks, env files, typecheck + tests
#   npm run setup -- --local-db  # also start Docker/Colima + local Supabase and seed it
#   npm run setup -- --skip-verify
#
# See DEVELOPMENT_HANDOFF.md for accounts, secrets and deployment.
set -euo pipefail

REPO_ROOT="$(git rev-parse --show-toplevel)"
cd "$REPO_ROOT"

LOCAL_DB=0
VERIFY=1
for arg in "$@"; do
  case "$arg" in
    --local-db) LOCAL_DB=1 ;;
    --skip-verify) VERIFY=0 ;;
    -h|--help) sed -n '2,8p' "$0"; exit 0 ;;
    *) echo "Unknown option: $arg"; exit 1 ;;
  esac
done

ok()   { printf '  \033[32m✓\033[0m %s\n' "$*"; }
warn() { printf '  \033[33m!\033[0m %s\n' "$*"; }
fail() { printf '  \033[31m✗\033[0m %s\n' "$*"; exit 1; }
step() { printf '\n\033[1m%s\033[0m\n' "$*"; }

# ---------------------------------------------------------------------------
step "1. Prerequisites"
command -v git  >/dev/null || fail "git not found"
command -v node >/dev/null || fail "Node.js not found — install Node 20+ (https://nodejs.org or nvm)"
command -v npm  >/dev/null || fail "npm not found"
NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
[[ "$NODE_MAJOR" -ge 20 ]] || fail "Node $(node -v) is too old — need 20+"
ok "node $(node -v), npm $(npm -v), git $(git --version | awk '{print $3}')"

# ---------------------------------------------------------------------------
step "2. Git identity and remote"
if [[ -z "$(git config user.email || true)" || -z "$(git config user.name || true)" ]]; then
  warn "git user.name / user.email not set — run: git config user.name \"<github-username>\" && git config user.email \"<you@example.com>\""
else
  ok "git user: $(git config user.name) <$(git config user.email)>"
fi
ORIGIN="$(git remote get-url origin 2>/dev/null || echo none)"
ok "origin: $ORIGIN"
if [[ "$ORIGIN" == https://* ]]; then
  warn "origin uses HTTPS. To use SSH: git remote set-url origin git@github.com:aswin-23/boutForge.git"
fi
if [[ "$ORIGIN" == git@github.com:* ]]; then
  if SSH_OUT="$(ssh -T -o BatchMode=yes -o ConnectTimeout=10 git@github.com 2>&1)"; [[ "$SSH_OUT" == *"successfully authenticated"* ]]; then
    ok "GitHub SSH: $(echo "$SSH_OUT" | sed -E 's/^Hi ([^!]+)!.*/\1/')"
  else
    warn "GitHub SSH auth failed — add your public key at https://github.com/settings/keys"
  fi
fi

# ---------------------------------------------------------------------------
step "3. Install dependencies"
npm install --no-audit --no-fund
ok "npm install done"

# ---------------------------------------------------------------------------
step "4. Git hooks (pre-push allowlist)"
bash scripts/install-git-hooks.sh >/dev/null
ok "core.hooksPath=.githooks"
if ! grep -qiE "^\s*($(git config user.email || echo x)|$(git config user.name || echo x))\s*$" scripts/git/allowed-pushers.txt; then
  warn "Your git identity is not in scripts/git/allowed-pushers.txt — pushes will be blocked until the owner adds you."
fi

# ---------------------------------------------------------------------------
step "5. Environment files"
WEB_ENV="apps/web/.env.local"
MOBILE_ENV="apps/mobile/.env"

# Next.js only reads `.env.local` — fix a common mis-named copy.
if [[ ! -f "$WEB_ENV" && -f apps/web/env.local ]]; then
  mv apps/web/env.local "$WEB_ENV"
  ok "renamed apps/web/env.local → $WEB_ENV (Next.js ignores the file without the dot)"
fi
if [[ ! -f "$WEB_ENV" ]]; then
  cp .env.example "$WEB_ENV"
  warn "created $WEB_ENV from .env.example — fill in Supabase URL + anon key (Dashboard → Settings → API)"
else
  ok "$WEB_ENV exists"
fi
grep -q '^NEXT_PUBLIC_APP_URL=' "$WEB_ENV" || { echo 'NEXT_PUBLIC_APP_URL=http://localhost:3000' >> "$WEB_ENV"; ok "added NEXT_PUBLIC_APP_URL=http://localhost:3000"; }

env_get() { grep -E "^$1=" "$2" 2>/dev/null | tail -1 | cut -d= -f2-; }

if [[ ! -f "$MOBILE_ENV" ]]; then
  {
    echo "EXPO_PUBLIC_SUPABASE_URL=$(env_get NEXT_PUBLIC_SUPABASE_URL "$WEB_ENV")"
    echo "EXPO_PUBLIC_SUPABASE_ANON_KEY=$(env_get NEXT_PUBLIC_SUPABASE_ANON_KEY "$WEB_ENV")"
  } > "$MOBILE_ENV"
  ok "created $MOBILE_ENV from web env"
else
  ok "$MOBILE_ENV exists"
fi

if [[ "$(env_get NEXT_PUBLIC_SUPABASE_URL "$WEB_ENV")" == *YOUR_PROJECT* ]]; then
  warn "Supabase URL is still the placeholder — the app will not connect until you set it (or use --local-db)."
fi

# ---------------------------------------------------------------------------
if [[ "$LOCAL_DB" -eq 1 ]]; then
  step "6. Local Supabase"
  if ! docker info >/dev/null 2>&1; then
    if command -v colima >/dev/null; then
      echo "  starting Colima…"
      # A crash/unclean shutdown leaves a stale disk lock ("in use by instance colima");
      # a forced stop clears it.
      colima start || { warn "colima start failed — clearing stale state and retrying"; colima stop --force; colima start; }
    else
      fail "Docker is not running — start Docker Desktop (or install Colima) and re-run"
    fi
  fi
  ok "docker is running"
  npm run db:start
  npm run db:reset
  ok "local DB seeded (demo login: coach@mumbaiwarriors.in / demo123456)"
  echo "  Point the apps at local Supabase by setting in $WEB_ENV:"
  echo "    NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321"
  echo "    NEXT_PUBLIC_SUPABASE_ANON_KEY=<ANON_KEY from: npx supabase status>"
else
  step "6. Local Supabase (skipped — pass --local-db to start it)"
fi

# ---------------------------------------------------------------------------
if [[ "$VERIFY" -eq 1 ]]; then
  step "7. Verify (typecheck + tests)"
  # Report failures without aborting: setup itself is complete at this point.
  if npm run typecheck; then ok "typecheck passed"; else warn "typecheck failed — see output above (setup is otherwise complete)"; fi
  if npm run test; then ok "tests passed"; else warn "tests failed — see output above (setup is otherwise complete)"; fi
else
  step "7. Verify (skipped)"
fi

step "Done. Next:"
echo "  npm run dev:web      # http://localhost:3000"
echo "  npm run dev:mobile   # Expo"
