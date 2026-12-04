<!-- BEGIN:turborepo-agent-rules -->

# This is NOT the Turborepo you know

Turborepo configuration, task behavior, and CLI commands can vary between installed versions and may differ from your training data. Resolve the `turbo` package from this file's directory or relevant workspace; in monorepos, it may not be visible from the repository root. For example, run `node -p "require.resolve('turbo/package.json')"` from a workspace that depends on `turbo`.

Read `docs/README.md` inside that installed package first, then read the relevant pages from its `docs/` directory before changing Turborepo configuration or commands. Heed deprecation notices. These bundled docs match the installed package version and are available without network access.

This block is written and re-added by `turbo` before repository-scoped commands when an AI agent is detected. In the Turborepo source repository, its template is defined in `crates/turborepo-cli/src/cli/agent_guidance.rs`. Removing the managed block while updates are enabled means a later qualifying invocation will add it again. Set `"agentGuidance": true` in the root `turbo.json` or `turbo.jsonc` to opt in; this does not remove an existing block. Keep the block committed with your work to avoid an uncommitted change on the next agent invocation.
<!-- END:turborepo-agent-rules -->

# exbb

Yarn 4.19.0 workspaces (`nodeLinker: node-modules`), Node >= 24. Use root scripts: `yarn dev|build|lint|check-types|test|format`, `yarn db:generate|migrate|deploy`, `yarn docker:up|down|stop|logs`. Add `--filter=<workspace>` to target one workspace.

## Verification

- `yarn test` runs Vitest in `http-server`, `ws-server` and `exbb-frontend`. The servers mock `@repo/database/client`, so no Postgres/Docker is needed; `vitest.config.mts` supplies test env. Single file: `yarn workspace http-server vitest run src/__tests__/index.test.ts`.
- `yarn lint` covers `exbb-frontend`, `web`, `@repo/ui` (`--max-warnings 0`; `eslint-plugin-only-warn` makes warnings fail). The servers have no lint script.
- `yarn check-types` covers all four apps plus `@repo/ui` and `@repo/database`; Next apps run `next typegen && tsc --noEmit`. `yarn build` builds the four apps.
- Turbo runs `@repo/database#db:generate` before `build`/`check-types`; the generated client at `packages/database/src/generated/prisma` is gitignored. `db:generate` needs no DB.
- `yarn format` writes Prettier defaults over `**/*.{ts,tsx,md}` only. There is no Prettier config, CI workflow, or git hook.
- Direct workspace commands can miss root-only binaries (`turbo`, `tsx`, `tsc`); prefer root scripts unless the tool is a dependency of that workspace (e.g. `vitest`).

## Layout / boundaries

- `apps/exbb-frontend` — the production Next.js 16 App Router app, port 3000. `apps/web` is a dummy/experimental Next app on 3003; don't add real features there.
- `apps/http-server` — Express 5 API, port 3001 (`src/index.ts`, app in `src/app.ts`). Routes: `/health`; `/api/auth/signup|signin` (POST), `/api/auth/me` (GET), `/api/auth/logout` (POST, clears the cookie); `/api/room` (GET list), `/api/room/create` (POST), `/api/room/:slug` (GET, 404 when missing), `/:slug/join`, `/:slug/leave`, `/:slug/shapes` (all auth-guarded); `/api/chat/:roomSlug` (auth + member, ascending with `?before=&limit=`). Passwords are bcrypt hashes, auth is a 7-day JWT `token` cookie, and sign-in/sign-up are rate-limited.
- `apps/ws-server` — `ws` server, port 3002 (`src/index.ts`, server in `src/server.ts`). Verifies the `token` cookie and `Origin` at handshake, then handles `{type:"join_room"|"leave_room", roomId: slug}`, `{type:"shape:add", roomId, shape:{id,data}}`, `{type:"shape:erase", roomId, ids}`, and `{type:"chat", roomId, message}`. Replies with `joined` snapshots, `shape:added`, `shape:erased`, `presence`, `chat`, and `error`. Has heartbeat, rate limiting, and membership checks; see `docs/ws-protocol.md`.
- Shapes live in the `Shape` table (`data` is JSON, erasing is a soft delete via `erasedAt`); text chat still uses `Chat`. `roomId` in WS messages is the room **slug**, not the numeric id.
- Internal packages ship raw source, not dist: `@repo/auth` (`./*` -> `src/*.ts`, e.g. `@repo/auth/jwt`), `@repo/validation`, `@repo/ui` (`./*` -> `src/*.tsx`), `@repo/database` (`./client` -> `src/index.ts`). `@repo/eslint-config`/`@repo/typescript-config` are config-only.
- Use `workspace:*` for internal deps; plain `*` has caused registry 404s during install.

## Frontend / auth wiring

- `exbb-frontend` uses Next 16 Cache Components (`cacheComponents`, `partialPrefetching` in `next.config.ts`). The dynamic canvas route uses `export const instant = false`; keep that for request-time routes. `apps/exbb-frontend/AGENTS.md` holds the auto-managed Next guidance.
- Backend URLs come from `apps/exbb-frontend/app/config.ts`, which reads `NEXT_PUBLIC_HTTP_URL` / `NEXT_PUBLIC_WS_URL` and falls back to `http://localhost:3001` / `ws://localhost:3002`. Changing host/port also requires updating the HTTP `FRONTEND_URL` CORS allow-list and the WS `FRONTEND_URL` Origin allow-list.
- Auth is cookie-based: HTTP calls go through `lib/api.ts` with `credentials: "include"`, and the WS handshake reads the same `token` cookie. `apps/http-server` configures `cors` from `FRONTEND_URL` (comma-separated, default `http://localhost:3000`) with `credentials: true`.
- Canvas flow: `/canvas/[roomSlug]` -> `RoomCanvas` (client, `useRoomSocket`) -> `Canvas` -> `draw/engine.ts` (stacked static/interactive canvases, shape store, pointer events, eraser hit-testing in `draw/geometry.ts`). The `joined` snapshot is the source of truth on connect and reconnect.

## Database / env

- `yarn docker:up` starts Postgres `pgvector/pgvector:pg18` as `exbb`, bound to `127.0.0.1:5432`, db/user/password `exbb`/`postgres`/`postgres`, volume `exbb_pgdata`.
- Env templates: `apps/http-server/.env.example` (`NODE_ENV`, `PORT`, `JWT_SECRET`, `DATABASE_URL`, `FRONTEND_URL`, optional `COOKIE_DOMAIN`/`BCRYPT_COST`), `apps/ws-server/.env.example` (`NODE_ENV`, `PORT`, `JWT_SECRET`, `DATABASE_URL`, `FRONTEND_URL`), `apps/exbb-frontend/.env.example` (`NEXT_PUBLIC_HTTP_URL`, `NEXT_PUBLIC_WS_URL`), `packages/database/.env.example` (`DATABASE_URL`). `.env*` are gitignored; apps/packages load `.env` via `dotenv/config`.
- Prisma 7: config `packages/database/prisma7.config.ts`, schema/migrations under `packages/database/prisma`. `schema.prisma` has no datasource URL; the CLI uses `DATABASE_URL` when set. Runtime `@repo/database/client` requires `DATABASE_URL`.
- Root `README.md` documents setup, ports, auth, rooms and the WS protocol; `docs/ws-protocol.md` is the protocol reference.
