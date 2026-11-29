<!-- BEGIN:turborepo-agent-rules -->

# This is NOT the Turborepo you know

Turborepo configuration, task behavior, and CLI commands can vary between installed versions and may differ from your training data. Resolve the `turbo` package from this file's directory or relevant workspace; in monorepos, it may not be visible from the repository root. For example, run `node -p "require.resolve('turbo/package.json')"` from a workspace that depends on `turbo`.

Read `docs/README.md` inside that installed package first, then read the relevant pages from its `docs/` directory before changing Turborepo configuration or commands. Heed deprecation notices. These bundled docs match the installed package version and are available without network access.

This block is written and re-added by `turbo` before repository-scoped commands when an AI agent is detected. In the Turborepo source repository, its template is defined in `crates/turborepo-cli/src/cli/agent_guidance.rs`. Removing the managed block while updates are enabled means a later qualifying invocation will add it again. Set `"agentGuidance": true` in the root `turbo.json` or `turbo.jsonc` to opt in; this does not remove an existing block. Keep the block committed with your work to avoid an uncommitted change on the next agent invocation.
<!-- END:turborepo-agent-rules -->

# exbb

Yarn 4.19.0 workspaces (`nodeLinker: node-modules`), Node >= 24. Use root scripts: `yarn dev`, `yarn build`, `yarn lint`, `yarn check-types`, `yarn format`, `yarn db:generate|migrate|deploy`, `yarn docker:up|down|stop|logs`.

## Verification

- No test framework, CI workflow, or git hooks exist; don't invent test commands.
- `yarn lint` only runs in `web` and `@repo/ui`. Both use `--max-warnings 0`; `eslint-plugin-only-warn` still makes warnings fail.
- `yarn check-types` covers `web`, both servers, and `@repo/database`; `web` runs `next typegen && tsc --noEmit`, so `.next/types/**` must be generated first.
- `yarn build` builds the three apps and runs `@repo/database#db:generate` first. The generated Prisma client is a prerequisite, not committed.
- `yarn format` writes only `**/*.{ts,tsx,md}` with Prettier defaults (no config file).
- Servers do not declare `tsx`/`typescript`; direct workspace commands can fail (`yarn workspace http-server build` → `command not found: tsc`, `yarn workspace @repo/ui generate:component` → `command not found: turbo`). Use root scripts or declare the binary in that workspace.

## Layout / entrypoints

- `apps/web` — Next.js 16 App Router, `next dev --port 3000`; starter page imports `@repo/ui/button`.
- `apps/http-server` — Express 5 API, `src/index.ts`, `PORT` default 3001. `/api/auth/signup|signin|logout` validate input and use a `token` cookie, but return a fake user (`userId: "1"`) with no DB persistence. `/api/room/create` is dummy; `/health` is real.
- `apps/ws-server` — `ws` server, `src/index.ts`, `PORT` default 3002. It validates the `token` cookie/JWT before echoing messages; no room logic yet.
- `@repo/auth` — shared JWT helpers; `JWTPayload.userId` must be a string. `verifyToken` returns `null` on invalid, expired, or mismatched payloads.
- `@repo/validation`, `@repo/auth`, `@repo/ui`, and `@repo/database` export raw source (`.ts`/`.tsx`), not built packages. `@repo/eslint-config` and `@repo/typescript-config` are config-only.

## Database / env

- Postgres via `yarn docker:up`: `pgvector/pgvector:pg18`, bound to `127.0.0.1:5432`; db/user/password `exbb`/`postgres`/`postgres`; named volume `exbb_pgdata`.
- Env templates: `apps/http-server/.env.example` (`NODE_ENV`, `PORT`, `JWT_SECRET`) and `packages/database/.env.example` (`DATABASE_URL=.../exbb`). `.env*` files are gitignored; each process loads `.env` from its workspace via `dotenv/config`.
- Prisma 7 config is `packages/database/prisma7.config.ts` (auto-discovered by installed 7.10.1); schema/migrations are under `packages/database/prisma`. The generated client goes to `packages/database/src/generated/prisma` and is gitignored.
- `schema.prisma` has no datasource URL: CLI commands get it from `prisma7.config.ts` when `DATABASE_URL` is set; runtime `@repo/database/client` requires `DATABASE_URL`. `db:generate` works without the variable; `db:migrate` and `db:deploy` need it.
- When adding internal dependencies, prefer `workspace:*` for versionless packages (`@repo/auth`, `@repo/validation`, `@repo/database`); plain `*` has caused registry resolution/404 during install.
- Root `README.md` is a stale create-turbo template (mentions a nonexistent `docs` app). Trust manifests and source over it.
