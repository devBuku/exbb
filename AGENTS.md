<!-- BEGIN:turborepo-agent-rules -->

# This is NOT the Turborepo you know

Turborepo configuration, task behavior, and CLI commands can vary between installed versions and may differ from your training data. Resolve the `turbo` package from this file's directory or relevant workspace; in monorepos, it may not be visible from the repository root. For example, run `node -p "require.resolve('turbo/package.json')"` from a workspace that depends on `turbo`.

Read `docs/README.md` inside that installed package first, then read the relevant pages from its `docs/` directory before changing Turborepo configuration or commands. Heed deprecation notices. These bundled docs match the installed package version and are available without network access.

This block is written and re-added by `turbo` before repository-scoped commands when an AI agent is detected. In the Turborepo source repository, its template is defined in `crates/turborepo-cli/src/cli/agent_guidance.rs`. Removing the managed block while updates are enabled means a later qualifying invocation will add it again. Set `"agentGuidance": true` in the root `turbo.json` or `turbo.jsonc` to opt in; this does not remove an existing block. Keep the block committed with your work to avoid an uncommitted change on the next agent invocation.
<!-- END:turborepo-agent-rules -->

# exbb

Turborepo monorepo: Yarn 4.19.0 workspaces (`nodeLinker: node-modules`), Node >= 24. Root scripts are the intended entrypoints: `yarn dev`, `yarn build`, `yarn lint`, `yarn check-types`, `yarn format`, `yarn docker:up|down|stop|logs`.

## Verification

- `yarn lint` only runs in `web` and `@repo/ui`; the two server workspaces have no `lint` script. `yarn check-types` and `yarn build` cover all three apps.
- No test framework/scripts, CI workflows, or git hooks exist yet — don't invent test commands.
- Root-only dev binaries (`typescript`, `tsx`, `turbo`) are not declared in the server/UI workspaces. Root `yarn build`/`yarn dev` works because turbo adds root `node_modules/.bin` to PATH; `yarn workspace http-server build` and `yarn workspace @repo/ui generate:component` fail with `command not found`. Use root scripts, or declare the binary in that workspace.
- `web` typecheck is `next typegen && tsc --noEmit`; typegen must run first (generates `.next/types/**`, included in tsconfig).
- Shared ESLint config loads `eslint-plugin-only-warn`, but `web`/`@repo/ui` scripts use `--max-warnings 0` — warnings still fail the task.
- `yarn format` writes only `**/*.{ts,tsx,md}` with Prettier defaults (no config file).

## Layout / entrypoints

- `apps/web` — Next.js 16 App Router, port 3000 from `next dev --port 3000`; starter UI at `app/page.tsx`, imports `@repo/ui/button`.
- `apps/http-server` — Express 5 API, entry `src/index.ts`, port **3001** hardcoded in source; routes in `src/routes/`. The `/api/auth` routes are handlerless stubs that throw `TypeError: argument handler is required` at startup under Express 5, so `yarn dev` currently crashes here. `/health` is the only working route.
- `apps/ws-server` — `ws` echo server, entry `src/index.ts`, port **3003** hardcoded; no rooms/auth yet.
- `packages/ui` — components exported as raw `.tsx` (`exports: "./*": "./src/*.tsx"`); no build step. `@repo/eslint-config` and `@repo/typescript-config` are config-only packages.

## Environment / infra

- Postgres via `yarn docker:up`: `pgvector/pgvector:pg18`, bound to `127.0.0.1:5432`; db/user/password `exbb`/`postgres`/`postgres`; named volume `exbb_pgdata`.
- Only env template is `apps/http-server/.env.example` (`DATABASE_URL=...`); `.env*` files are gitignored. No current source reads `process.env`, and no dotenv/Prisma/DB client is wired up — don't assume env loading exists.
- Root `README.md` is the stale create-turbo template (mentions a `docs` app that does not exist). Trust manifests and source over it.

