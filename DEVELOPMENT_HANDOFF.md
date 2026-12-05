# BoutForge — development handoff (new machine)

Use this document to replicate the full BoutForge dev environment on a new computer and continue work where the last machine left off.

**Security:** Do not commit real API keys or passwords. Copy secrets from your password manager or the old machine’s local env files. This file lists *where* to get each value, not production secret values.

---

## 1. What you are building

**BoutForge** is a boxing bout and fixture management platform (Indian clubs): fighters, events, progressive knockout brackets, results, cross-club events, and role-based access.

| Layer | Stack |
|--------|--------|
| Web | Next.js 15, React 19, Tailwind, App Router (`apps/web`) |
| Mobile | Expo 52, Expo Router (`apps/mobile`) |
| Backend | Supabase (Postgres + Auth + RLS + Edge Functions) |
| Shared logic | `packages/shared` (types, bracket engine, categories) |
| Data access | `packages/api` (Supabase service functions) |
| Monorepo | npm workspaces + Turborepo |

---

## 2. Accounts, portals, and what to log in with

Set up or sign in to these **before** day-to-day coding.

| Service | URL | Purpose | Credentials / access |
|---------|-----|---------|----------------------|
| **GitHub** | https://github.com/aswin-23/boutForge | Source repo, PRs, CI | Your GitHub account with push access to `aswin-23/boutForge` |
| **Supabase (cloud)** | https://supabase.com/dashboard/project/vmbtluxoefkmkcxfbcez | Production/staging DB, Auth, API keys | Supabase org login; **Project ref:** `vmbtluxoefkmkcxfbcez` |
| **Supabase API settings** | https://supabase.com/dashboard/project/vmbtluxoefkmkcxfbcez/settings/api | Copy `URL`, `anon`, `service_role` keys | Dashboard → Project Settings → API |
| **Supabase Auth URLs** | https://supabase.com/dashboard/project/vmbtluxoefkmkcxfbcez/auth/url-configuration | Email login, callbacks, reset password | Must match app URLs (see §5) |
| **Vercel (web prod)** | https://vercel.com | Hosted Next.js app | Vercel account linked to GitHub repo |
| **Production web app** | https://bout-forge-web-owh5.vercel.app | Live UI | Public; log in with a real Supabase user |
| **Expo / EAS** (optional) | https://expo.dev | Mobile builds | `eas login`; configure `projectId` in `apps/mobile/app.json` if building |
| **Snyk** (optional) | https://snyk.io | Security scans | Org `aswin.shakthic` — **Snyk Code must be enabled** or `snyk code test` returns `SNYK-CODE-0005` |
| **Docker** | https://docs.docker.com/get-docker/ | Local Supabase | Docker Desktop or Colima (macOS) |

### Supabase project quick links (cloud)

- Dashboard: `https://supabase.com/dashboard/project/vmbtluxoefkmkcxfbcez`
- SQL editor: `https://supabase.com/dashboard/project/vmbtluxoefkmkcxfbcez/sql/new`
- Table editor: `https://supabase.com/dashboard/project/vmbtluxoefkmkcxfbcez/editor`
- API URL pattern: `https://vmbtluxoefkmkcxfbcez.supabase.co`

### Local Supabase (after `npm run db:start`)

- Studio: http://127.0.0.1:54323  
- API: http://127.0.0.1:54321  
- DB: `postgresql://postgres:postgres@127.0.0.1:54322/postgres`  
- Keys: run `npx supabase status` and copy `ANON_KEY` / `SERVICE_ROLE_KEY`

---

## 3. New machine setup (step by step)

### Prerequisites

- **Node.js 20+** and **npm 10+** (repo pins `packageManager`: `npm@10.9.0`). **Node 22 recommended**: the locked `@supabase/*` 2.110.x packages declare `node >=22` and print `EBADENGINE` warnings on Node 20 (they still work).
- **Git**
- **Docker** (for local Supabase)
- **Supabase CLI** (installed via `npx supabase` from repo scripts, or global install)

### Clone and run the setup script (recommended)

```bash
git clone git@github.com:aswin-23/boutForge.git   # SSH; add your key at https://github.com/settings/keys
cd boutForge
npm run setup -- --local-db
```

`scripts/setup-dev.sh` (`npm run setup`) is idempotent and does, in order:

1. Checks Node 20+, npm, git; shows your git identity, `origin`, and whether GitHub SSH auth works
2. `npm install`
3. Installs the pre-push hook (`npm run git:hooks`) and warns if you're not in `scripts/git/allowed-pushers.txt`
4. Creates `apps/web/.env.local` (from `.env.example`, or renames a mis-named `apps/web/env.local`), adds `NEXT_PUBLIC_APP_URL`, and derives `apps/mobile/.env`
5. With `--local-db`: starts Docker (Colima, clearing a stale disk lock if needed), `npm run db:start`, `npm run db:reset`
6. Runs `npm run typecheck` and `npm run test` (skip with `--skip-verify`); failures are reported, not fatal

Then fill in any secrets it warns about (see §10) and run `npm run dev:web`.

The sections below are the manual equivalent.

### Clone and install (manual)

```bash
git clone git@github.com:aswin-23/boutForge.git
cd boutForge
npm install
```

### Link Supabase CLI to cloud project (optional but recommended)

```bash
npx supabase login
npx supabase link --project-ref vmbtluxoefkmkcxfbcez
```

### Environment files

| File | Copy from |
|------|-----------|
| `apps/web/.env.local` | `.env.example` + keys from **old machine** or **Supabase Dashboard → API** |
| Root `.env.local` (if you use it) | Same as above for shared scripts |
| `apps/mobile/.env` | `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` (cloud or local) |

Template (see repo `.env.example`):

```bash
cp .env.example apps/web/.env.local
```

Required variables:

| Variable | Used by | Notes |
|----------|---------|--------|
| `NEXT_PUBLIC_SUPABASE_URL` | Web (and mobile if mirrored) | Cloud or `http://127.0.0.1:54321` local |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Web / mobile | **Public** anon key only in client |
| `NEXT_PUBLIC_APP_URL` | Web auth/invites | Local: `http://localhost:3000`; production: Vercel URL |
| `EXPO_PUBLIC_SUPABASE_URL` | Mobile | Same URL as above for Expo |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Mobile | Anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server scripts / bracket regen integration test | **Never** expose to browser; Dashboard → API |
| `SUPABASE_URL` | `db:regenerate-brackets` script | Optional alias for service-role scripts |

### Local database

```bash
npm run db:start      # start stack (-x vector for Colima compatibility)
npm run db:reset      # migrations + seed.sql
npm run db:stop       # stop when done
```

Apply only pending migrations (local):

```bash
npx supabase migration up
```

Push migrations to **cloud** (after link):

```bash
npx supabase db push
```

### Run apps

```bash
npm run dev:web       # http://localhost:3000
npm run dev:mobile    # Expo dev server
npm run typecheck     # all workspaces
npm run test          # unit tests (shared, etc.)
```

### Git hooks (optional)

```bash
npm run git:hooks
```

---

## 4. Logins for development and testing

### Local seed demo user (after `npm run db:reset`)

| Field | Value |
|-------|--------|
| Email | `coach@mumbaiwarriors.in` |
| Password | `demo123456` |
| Club | Mumbai Warriors Boxing Club |

Seed includes sample fighters, brackets, and events. **Change or disable for any public deployment.**

### Cloud / production users

- Use real accounts created via **Sign up** on the Vercel app or Supabase Auth.
- **Platform admin:** set in SQL (Supabase SQL editor):

```sql
UPDATE profiles SET is_platform_admin = true WHERE email = 'your@email.com';
```

### Service accounts (no “login UI”)

- **Supabase service role key:** server-side / CLI only (`SUPABASE_SERVICE_ROLE_KEY`).
- **Vercel:** deploy tokens via Vercel dashboard or GitHub integration.
- **GitHub:** SSH key or HTTPS + PAT for `git push`.

---

## 5. Auth URL configuration (critical)

Misconfigured URLs cause reset/confirm emails to open `localhost` in production.

**Supabase → Authentication → URL configuration**

| Setting | Production | Local dev |
|---------|------------|-----------|
| **Site URL** | `https://bout-forge-web-owh5.vercel.app` | Can use localhost for a dev-only project |
| **Redirect URLs** | `https://bout-forge-web-owh5.vercel.app/auth/callback` | `http://localhost:3000/auth/callback` |
| | `https://bout-forge-web-owh5.vercel.app/reset-password` | `http://localhost:3000/reset-password` |

**Vercel env:** Do **not** set `NEXT_PUBLIC_APP_URL=http://localhost:3000` in production.

---

## 6. Deployment reference

### Web (Vercel)

- Repo root for git; Vercel **root directory:** `apps/web` (see `apps/web/vercel.json`).
- Env vars in Vercel project settings: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, optional `NEXT_PUBLIC_APP_URL`.

```bash
cd apps/web && vercel --prod
```

### Supabase cloud

```bash
npx supabase functions deploy import-fighters
```

### Mobile (EAS)

```bash
npm install -g eas-cli
cd apps/mobile
eas login
eas build --platform all
```

Update `apps/mobile/app.json` → `extra.eas.projectId` with your real Expo project id.

---

## 7. Repo layout and where to change things

```
proj/
├── apps/web/src/app/(app)/     # Authenticated routes (events, fixtures, fighters…)
├── apps/web/src/components/    # BracketView, EventPrintAllMatches, delete buttons…
├── apps/web/src/lib/           # Supabase server client, app context
├── apps/mobile/                # Expo app
├── packages/shared/src/        # bracket-engine, bracket-layout, event-categories, bout-display
├── packages/api/src/services.ts # CRUD, brackets, getEventMatchPrintData, regenerate helpers
├── supabase/migrations/        # Schema + RLS (apply in order)
├── supabase/seed.sql           # Local demo data
└── supabase/functions/         # import-fighters edge function
```

### Recent product / engineering context (continue from here)

1. **Bracket naming:** Names include birth years, e.g. `Cub 1 male 16-18 kg (2020/2021)` via `formatFixtureBracketName` / `getBracketDisplayName` in `packages/shared`.
2. **Migration `20240101000015_fix_fixture_bracket_names.sql`:** Backfilled `brackets.name` in DB; applied locally and on cloud.
3. **Print all matches:** Event page → **Print all matches** → `/events/[id]/print`; grouped R1/SF/F tables (`EventPrintAllMatches.tsx`, `getEventMatchPrintData`).
4. **Single bracket print:** `/fixtures/[id]?print=1`; print CSS shows fighter text when editable slots use `<select>` (`BracketView.tsx`).
5. **Delete fixtures/events:** UI + RLS delete policies in migrations `20240101000010`, `20240101000013`, `20240101000014`.
6. **Progressive knockout:** `packages/shared/src/bracket-engine.ts`; optional regen: `npm run db:regenerate-brackets` (needs service role + URL env vars; skips brackets with completed bouts unless forced in code).
7. **Performance:** `getAppContext` cached, lazy-loaded heavy components, route `loading.tsx` skeletons.

---

## 8. Database migrations (order)

All under `supabase/migrations/`:

| Migration | Topic |
|-----------|--------|
| `20240101000000` | Initial schema |
| `20240101000001` | Seed categories |
| `20240101000002` | `create_club` RPC |
| `20240101000003` | Join club RPC |
| `20240101000004` | Club fighter participations |
| `20240101000005` | Fighter affiliation |
| `20240101000006` | Birth years on age categories |
| `20240101000007` | Age categories update policy |
| `20240101000008` | Brackets require event |
| `20240101000009` | Event category config |
| `20240101000010` | Entity delete policies |
| `20240101000011` | Cub categories / weights |
| `20240101000012` | Event clubs SELECT RLS fix |
| `20240101000013` | Bouts delete policy |
| `20240101000014` | Full delete policies fix (production) |
| `20240101000015` | Fixture bracket name backfill |

---

## 9. Command cheat sheet

| Task | Command |
|------|---------|
| Full setup (new machine) | `npm run setup -- --local-db` |
| Install deps | `npm install` |
| Web dev | `npm run dev:web` |
| Mobile dev | `npm run dev:mobile` |
| Typecheck | `npm run typecheck` |
| Tests | `npm run test` |
| Start local DB | `npm run db:start` |
| Reset local DB | `npm run db:reset` |
| Migration up (local) | `npx supabase migration up` |
| Push migrations (cloud) | `npx supabase db push` |
| Supabase status / keys | `npx supabase status` |
| Regenerate brackets | `npm run db:regenerate-brackets` |
| Snyk Code (if enabled) | `snyk code test .` |
| Shared package tests | `npm run test --workspace=@boutforge/shared` |

---

## 10. What to copy from the old machine

Checklist — transfer securely (USB, 1Password, etc.), **never commit**:

- [ ] `apps/web/.env.local` (all `NEXT_PUBLIC_*` and any server keys you use)
- [ ] `apps/mobile/.env` if present
- [ ] Root `.env.local` if used for scripts
- [ ] Supabase **service role** key (if you run regen or admin scripts)
- [ ] GitHub credentials / SSH keys
- [ ] Vercel team access
- [ ] Expo/EAS credentials if building mobile
- [ ] Any personal notes on platform admin email(s)

After copy, run `npm install`, configure env, `npm run db:start` + `npm run db:reset` OR point web at **cloud** Supabase URL/anon key to work against production data (careful with destructive actions).

---

## 11. Troubleshooting

| Issue | What to check |
|-------|----------------|
| Auth emails go to localhost in prod | Supabase **Site URL** and Vercel `NEXT_PUBLIC_APP_URL` |
| Cannot delete events/fixtures | RLS delete policies; migrations through `000014` on target DB |
| Empty names in print preview | `BracketView` print spans + `globals.css` `@media print` |
| `snyk code test` fails with 0005 | Enable Snyk Code on org or rely on manual review |
| Local Supabase won’t start | Docker running; try `npm run db:start` (`-x vector`) |
| Colima: `failed to run attach disk "colima", in use by instance "colima"` | Stale lock after unclean shutdown: `colima stop --force && colima start` (setup script does this) |
| Web env not picked up | File must be named `apps/web/.env.local` (with leading dot) |
| Bracket names missing years | Run migration `000015` or rely on `getBracketDisplayName` in UI |

---

## 12. Useful documentation links

- Supabase CLI local dev: https://supabase.com/docs/guides/local-development  
- Supabase Auth redirect URLs: https://supabase.com/docs/guides/auth/redirect-urls  
- Next.js 15: https://nextjs.org/docs  
- Expo: https://docs.expo.dev/  
- Turborepo: https://turbo.build/repo/docs  
- Vercel monorepo: https://vercel.com/docs/monorepos  

---

## 13. Repository

- **Remote (SSH):** `git@github.com:aswin-23/boutForge.git` — HTTPS: `https://github.com/aswin-23/boutForge.git`
- **Default branch:** `main` (verify with `git branch -a` after clone)
- **License:** Private — all rights reserved

---

*Last updated for handoff: December 2025. Refresh Vercel URL, Supabase ref, and migration list if they change.*