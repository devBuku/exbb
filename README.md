# exbb

A collaborative whiteboard: authenticated, link-joinable rooms with real-time
rectangles, ellipses, arrows and freehand strokes, a live eraser, undo/redo,
pan/zoom and PNG export. Turborepo monorepo with a Next.js frontend, an
Express API, a WebSocket server, and Postgres (Prisma + pgvector).

## Prerequisites

Node >= 24, Yarn 4.19.0, and Docker for Postgres.

## Getting started

```sh
yarn install

cp apps/http-server/.env.example apps/http-server/.env
cp apps/ws-server/.env.example apps/ws-server/.env
cp packages/database/.env.example packages/database/.env
cp apps/exbb-frontend/.env.example apps/exbb-frontend/.env

yarn docker:up
yarn db:generate
yarn db:migrate
yarn dev
```

Open http://localhost:3000, sign up, create a room, and share its slug.

| App                  | Port | Description                                  |
| -------------------- | ---- | -------------------------------------------- |
| `apps/exbb-frontend` | 3000 | Production Next.js 16 App Router app         |
| `apps/http-server`   | 3001 | Express 5 API (auth, rooms, shapes, chat)    |
| `apps/ws-server`     | 3002 | `ws` server for real-time room events        |
| `apps/web`           | 3003 | Dummy/experimental Next app; not the product |

Postgres runs as `exbb` on `127.0.0.1:5432` with user `postgres`, password
`postgres`, database `exbb`.

## Authentication

- `POST /api/auth/signup` creates a user and sets a `token` httpOnly cookie.
- `POST /api/auth/signin` verifies the password and sets the same cookie.
  Legacy plaintext passwords are accepted once and rehashed.
- `GET /api/auth/me` returns the signed-in user.
- `POST /api/auth/logout` clears the cookie.
- Passwords are bcrypt hashes. JWTs expire after 7 days.
- `proxy.ts` performs an optimistic cookie check for `/dashboard` and
  `/canvas/*`; `SessionProvider` calls `/api/auth/me` for the authoritative
  check and redirects to `/signin?next=...` on 401.

Cookies are not port-isolated, so the cookie set by `localhost:3001` is also
sent to `localhost:3000` and `localhost:3002` in development. In production,
use one parent domain or a reverse proxy and set `COOKIE_DOMAIN`.

## Rooms and boards

- Rooms are link-joinable: any authenticated user with the slug can join.
  The slug is the shared secret; private/invite-only rooms are out of scope.
- Joining creates a `RoomMember` row. The creator is the `OWNER`.
- `GET /api/room` lists the caller's rooms. `POST /api/room/create` creates one.
- `POST /api/room/:slug/join` is idempotent; `GET /api/room/:slug` returns 404
  for unknown slugs.
- `GET /api/room/:slug/shapes` is a fallback history endpoint; the live
  snapshot arrives over WebSocket.
- Shapes live in the `Shape` table. Erasing is a soft delete (`erasedAt`), so
  undo can revive the same id. Text chat still uses the `Chat` table.
- Canvas tools: Move, Rectangle, Ellipse, Arrow, Pencil, Eraser, plus colour,
  stroke width, undo/redo and PNG export. Shortcuts: `V R O A P E`,
  `Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z`; hold `Space` to pan, `Ctrl/Cmd+wheel` to
  zoom.

## WebSocket protocol

The handshake verifies the `token` cookie and the `Origin` header. Clients send
`join_room`, then `shape:add`, `shape:erase`, or `chat`. The server replies with
a `joined` snapshot followed by `shape:added`, `shape:erased`, `presence`, and
`chat` events. See [docs/ws-protocol.md](docs/ws-protocol.md) for the full
message shapes and error codes.

## Scripts

| Command                                     | Description                                               |
| ------------------------------------------- | --------------------------------------------------------- |
| `yarn dev`                                  | Run all apps in watch mode                                |
| `yarn build`                                | Build all apps                                            |
| `yarn lint`                                 | Lint `exbb-frontend`, `web`, and `@repo/ui`               |
| `yarn check-types`                          | Type-check every workspace                                |
| `yarn test`                                 | Run Vitest in `http-server`, `ws-server`, `exbb-frontend` |
| `yarn format`                               | Format `ts`/`tsx`/`md` with Prettier                      |
| `yarn db:generate`                          | Generate the Prisma client                                |
| `yarn db:migrate`                           | Create and apply a migration                              |
| `yarn db:deploy`                            | Apply existing migrations                                 |
| `yarn docker:up` / `down` / `stop` / `logs` | Manage Postgres                                           |

Add `--filter=<workspace>` to target one workspace. Tests mock the Prisma
client, so they do not need Postgres or Docker.

## Environment

- `apps/http-server/.env`: `NODE_ENV`, `PORT`, `JWT_SECRET` (32+ chars),
  `DATABASE_URL`, `FRONTEND_URL` (comma-separated CORS allow-list), optional
  `COOKIE_DOMAIN`, optional `BCRYPT_COST`.
- `apps/ws-server/.env`: `NODE_ENV`, `PORT`, `JWT_SECRET`, `DATABASE_URL`,
  `FRONTEND_URL` (Origin allow-list).
- `packages/database/.env`: `DATABASE_URL`.
- `apps/exbb-frontend/.env`: `NEXT_PUBLIC_HTTP_URL`, `NEXT_PUBLIC_WS_URL`.

## Known limitations and future work

- Private/invite-only rooms, email verification, password reset, OAuth, live
  cursors, image/text shapes, CRDT conflict handling, and horizontal scaling of
  the WebSocket server (Redis pub/sub) are out of scope.
- The WebSocket server keeps room state in memory; a restart resyncs clients
  from the database snapshot.
