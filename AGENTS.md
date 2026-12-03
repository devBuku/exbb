<!-- BEGIN:turborepo-agent-rules -->

# This is NOT the Turborepo you know

Turborepo configuration, task behavior, and CLI commands can vary between installed versions and may differ from your training data. Resolve the `turbo` package from this file's directory or relevant workspace; in monorepos, it may not be visible from the repository root. For example, run `node -p "require.resolve('turbo/package.json')"` from a workspace that depends on `turbo`.

Read `docs/README.md` inside that installed package first, then read the relevant pages from its `docs/` directory before changing Turborepo configuration or commands. Heed deprecation notices. These bundled docs match the installed package version and are available without network access.

This block is written and re-added by `turbo` before repository-scoped commands when an AI agent is detected. In the Turborepo source repository, its template is defined in `crates/turborepo-cli/src/cli/agent_guidance.rs`. Removing the managed block while updates are enabled means a later qualifying invocation will add it again. Set `"agentGuidance": true` in the root `turbo.json` or `turbo.jsonc` to opt in; this does not remove an existing block. Keep the block committed with your work to avoid an uncommitted change on the next agent invocation.
<!-- END:turborepo-agent-rules -->

# exbb

Yarn 4.19.0 workspaces (`nodeLinker: node-modules`), Node >= 24. Use root scripts, not ad-hoc workspace commands: `yarn dev`, `yarn build`, `yarn lint`, `yarn check-types`, `yarn format`, `yarn db:generate|migrate|deploy`, `yarn docker:up|down|stop|logs`.

## Verification

- `yarn test` runs Vitest in `http-server` and `ws-server`; there is no CI workflow or git hook, and don't invent other test commands.
- `yarn lint` runs `exbb-frontend`, `web`, and `@repo/ui` (`eslint --max-warnings 0`; `eslint-plugin-only-warn` makes warnings fail). `http-server`/`ws-server` have no lint script.
- `yarn check-types` covers `exbb-frontend`, `web`, `http-server`, `ws-server`, and `@repo/database`. The Next apps run `next typegen && tsc --noEmit`; servers/database run `tsc --noEmit`.
- `yarn build` builds the four apps; Turbo also runs `@repo/database#db:generate` before build/check-types. Generated Prisma client at `packages/database/src/generated/prisma` is gitignored.
- `yarn format` writes Prettier defaults over `**/*.{ts,tsx,md}` only (no Prettier config).
- Direct workspace commands can miss binaries declared only at root (`tsx`, `turbo`, `tsc` in some packages). Prefer root scripts or add the binary to that workspace.

## Layout / boundaries

- `apps/exbb-frontend` — main Next.js 16 App Router app, `next dev --port 3000`; imports shared UI as `@repo/ui/*`.
- `apps/web` — dummy/experimental Next.js app for testing, `next dev --port 3003`; not the production frontend.
- `apps/http-server` — Express 5 API, entry `src/index.ts`, default `PORT=3001`. Routes: `/health`; `/api/auth/signup|signin|logout`; `/api/room/create` (auth-guarded dummy response). Auth uses Prisma + JWT cookie `token`; passwords are currently stored/compared as plaintext; logout returns success but does not clear the cookie.
- `apps/ws-server` — `ws` server, entry `src/index.ts`, default `PORT=3002`. Requires `JWT_SECRET`; verifies `token` cookie before accepting messages, then echoes; no room/chat persistence yet.
- Internal packages export raw source, not built dist: `@repo/auth` (`./*` -> `src/*.ts`, e.g. `@repo/auth/jwt`), `@repo/validation` (`./*`), `@repo/ui` (`./*` -> `src/*.tsx`), `@repo/database` (`./client` -> `src/index.ts`). `@repo/eslint-config` and `@repo/typescript-config` are config-only.
- For versionless internal deps, prefer `workspace:*`; plain `*` has caused registry resolution/404 during install.

## Database / env

- `yarn docker:up` starts Postgres `pgvector/pgvector:pg18` as `exbb`, bound to `127.0.0.1:5432`, db/user/password `exbb`/`postgres`/`postgres`, volume `exbb_pgdata`.
- Env templates: `apps/http-server/.env.example` (`NODE_ENV`, `PORT`, `JWT_SECRET`, `DATABASE_URL`), `apps/ws-server/.env.example` (`NODE_ENV`, `PORT`, `JWT_SECRET`), `packages/database/.env.example` (`DATABASE_URL`). `.env*` are gitignored; apps/packages load `.env` via `dotenv/config`.
- Prisma 7: config `packages/database/prisma7.config.ts`, schema/migrations under `packages/database/prisma`. `schema.prisma` has no datasource URL; CLI uses `DATABASE_URL` from config when set. Runtime `@repo/database/client` requires `DATABASE_URL`. `db:generate` works without DB URL; `db:migrate`/`db:deploy` need it.
- Root `README.md` is a stale create-turbo template (mentions nonexistent `docs` app). Trust manifests and source.
