# exbb — End-to-End Build Plan

Goal: turn exbb into a polished, authenticated, real-time collaborative drawing board
(Excalidraw-style) with rooms and a working eraser.

Branch: `feat/auth-rooms-eraser-polish` (create from an up-to-date `main`).
Read `AGENTS.md` at the repo root first. This plan was written against the code on `main`
(commit "configure CORS from FRONTEND_URL"), so file paths and findings below are real.

---

## 0. How to work (rules for the agent)

1. Work phase by phase (section 12). Finish a phase, run its checks, commit, then move on.
2. After every phase run: `yarn test`, `yarn lint`, `yarn check-types`. Run `yarn build` at the end
   of phases 3, 6 and 8. Fix failures before continuing. Lint uses `--max-warnings 0`.
3. Use root scripts only (`yarn dev|build|lint|check-types|test|format`). Internal deps use `workspace:*`.
4. Never commit to `main`. Small conventional commits (`feat(auth): ...`, `test(ws): ...`).
   Do not push or open a PR unless asked.
5. `apps/web` is a dummy app. Do not add features there.
6. Next.js 16 differs from older versions (Cache Components, `proxy.ts` replaces `middleware.ts`).
   Before touching routing or caching, read `apps/exbb-frontend/AGENTS.md` and the docs bundled in
   `node_modules/next/dist/docs/`. Keep `export const instant = false` on request-time routes.
7. Prisma 7 notes: config is `packages/database/prisma7.config.ts`; the generated client is gitignored
   (`yarn db:generate` before type-checking). Prisma skills live in `packages/database/.agents/skills/`.
   Create migrations from `packages/database`: `yarn prisma migrate dev --name <name>`
   (needs `yarn docker:up` first).
8. If something is ambiguous, take the default in section 2, note it in the commit message, keep going.
9. **Simple, clean, readable wins.** Follow section 14 (UI) and section 15 (code style). When a
   later section of this plan conflicts with them, simplicity wins, except for the non-negotiables
   listed in section 15.

---

## 1. Current state (verified in code) and what is wrong with it

| #   | Finding                                                                                                                                                                                                                                                                                     | Where                                             | Fix in    |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- | --------- |
| 1   | Passwords stored in plaintext; sign-in compares with `!==`                                                                                                                                                                                                                                  | `http-server/src/controllers/auth.controllers.ts` | Phase 1   |
| 2   | Logout does not clear the cookie (`clearCookie` commented out); it is a GET                                                                                                                                                                                                                 | same                                              | Phase 1   |
| 3   | JWT has no expiry (`generateToken` called without options), so tokens live forever                                                                                                                                                                                                          | `packages/auth/src/jwt.ts`, controllers           | Phase 1   |
| 4   | `signInSchema` reuses the strong-password rule, so sign-in leaks the policy and would reject legacy users                                                                                                                                                                                   | `packages/validation/src/auth.ts`                 | Phase 1   |
| 5   | No `/me` endpoint, no route guard, no redirect after login except `router.push("/")`; the landing page says "No sign-up / No account required"                                                                                                                                              | frontend                                          | Phase 2   |
| 6   | No way to list rooms; `GET /api/room/:slug` returns 200 with `null` when the room is missing                                                                                                                                                                                                | `room.controllers.ts`                             | Phase 1/3 |
| 7   | WS never removes users on close (memory leak), no join dedupe, no room-exists check on join, any user can chat in any room, no size/rate limits, no Origin check (cookie auth over WS means cross-site WebSocket hijacking is possible), sends the non-JSON string `"something"` on connect | `ws-server/src/index.ts`                          | Phase 4   |
| 8   | **History bug:** `getChats` returns the newest 50 rows in descending order, so any room with more than 50 shapes loses shapes on reload and replays in reverse order                                                                                                                        | `chat.controllers.ts`, `draw/index.ts`            | Phase 3   |
| 9   | Shapes are stored as JSON strings in `Chat.message`; `Chat` has no `createdAt`; there is no way to delete a shape, so an eraser cannot be persisted                                                                                                                                         | `schema.prisma`                                   | Phase 3   |
| 10  | Frontend canvas: `initDraw` adds mouse listeners that are never removed (duplicates under React strict mode), overwrites `socket.onmessage`, has an async init race, creates a zero-size rect on a plain click, uses fixed 1080x720 canvas with no DPR handling                             | `draw/index.ts`, `Canvas.tsx`                     | Phase 5/7 |
| 11  | `RoomCanvas` sets the socket on open only; no error/close/reconnect handling; strict mode opens two sockets                                                                                                                                                                                 | `RoomCanvas.tsx`                                  | Phase 5   |
| 12  | Backend URLs hardcoded in `app/config.ts`; page title is "Create Next App"                                                                                                                                                                                                                  | frontend                                          | Phase 8   |
| 13  | `ws-server/.env.example` omits `DATABASE_URL`; root README is stale                                                                                                                                                                                                                         | docs                                              | Phase 8   |

---

## 2. Product decisions (defaults the agent should follow)

- **Auth required:** every page except `/`, `/signin`, `/signup` needs a valid session. WS connections without a valid cookie are rejected.
- **Rooms are link-joinable:** any authenticated user who knows the slug can join (that is the "click a room to join" behaviour). Joining creates a `RoomMember` row. The slug acts as the shared secret. A private/invite-only mode is out of scope; leave a note in the docs.
- **Who can erase:** any member can erase any shape in the room (Excalidraw-like). Erasing is a soft delete so it can be undone and audited.
- **Chat table:** keep the `Chat` model and the `chat` WS message for text chat, but stop using it for shapes.
- **Tools, required:** rectangle + eraser. **Polish scope (Phase 7):** ellipse, line/arrow, freehand pencil, undo/redo, colour and stroke width, pan/zoom, presence list, PNG export.
- **Hashing:** `bcryptjs` (pure JS, no native build problems). bcrypt only reads the first 72 bytes, so change `passwordSchema` max from 1000 to 72.
- **Cookie:** keep the `token` httpOnly cookie. Note: cookies are not port-isolated, so the cookie set by `localhost:3001` is also sent to `localhost:3000` and `3002` in dev. In production use one parent domain or a reverse proxy, and add an optional `COOKIE_DOMAIN` env.

---

## 3. Target architecture

```
Browser (exbb-frontend :3000)
  |-- HTTP (cookie) --> http-server :3001 --> Postgres
  |      auth, rooms, membership, shape history fallback
  '-- WebSocket (cookie) --> ws-server :3002 --> Postgres
         join -> "joined" snapshot (all live shapes)
         shape:add / shape:erase -> persist -> broadcast to room
```

Join flow (race-free): client sends `join_room`; the server checks membership, adds the socket to
the room, and replies with `joined` containing every non-erased shape and the member list. The
client renders that snapshot, then applies live `shape:*` events. The HTTP history endpoint is only
a fallback.

---

## 4. Database changes (`packages/database/prisma/schema.prisma`)

Proposed schema (validate with `prisma validate`; adjust syntax if Prisma 7 complains):

```prisma
enum RoomRole {
  OWNER
  MEMBER
}

enum ShapeType {
  RECT
  ELLIPSE
  LINE
  ARROW
  FREEHAND
}

model User {
  id          String       @id @default(uuid())
  email       String       @unique
  username    String
  password    String       // bcrypt hash. Legacy plaintext rows are upgraded on next sign-in.
  createdAt   DateTime     @default(now())
  updatedAt   DateTime     @updatedAt
  rooms       Room[]       @relation("RoomAdmin")
  memberships RoomMember[]
  shapes      Shape[]      @relation("ShapeAuthor")
  chats       Chat[]
}

model Room {
  id        Int          @id @default(autoincrement())
  slug      String       @unique
  name      String?
  adminId   String
  admin     User         @relation("RoomAdmin", fields: [adminId], references: [id])
  createdAt DateTime     @default(now())
  updatedAt DateTime     @updatedAt
  members   RoomMember[]
  shapes    Shape[]
  chats     Chat[]
}

model RoomMember {
  id       Int      @id @default(autoincrement())
  roomId   Int
  room     Room     @relation(fields: [roomId], references: [id], onDelete: Cascade)
  userId   String
  user     User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  role     RoomRole @default(MEMBER)
  joinedAt DateTime @default(now())

  @@unique([roomId, userId])
  @@index([userId])
}

model Shape {
  id         String    @id            // client-generated UUID so optimistic updates reconcile
  seq        Int       @default(autoincrement())   // stable z-order; verify Prisma accepts this on a non-id field
  roomId     Int
  room       Room      @relation(fields: [roomId], references: [id], onDelete: Cascade)
  authorId   String
  author     User      @relation("ShapeAuthor", fields: [authorId], references: [id])
  type       ShapeType
  data       Json                     // geometry + style, validated by zod before write
  createdAt  DateTime  @default(now())
  erasedAt   DateTime?
  erasedById String?

  @@index([roomId, erasedAt, seq])
}

model Chat {
  id        Int      @id @default(autoincrement())
  message   String
  createdAt DateTime @default(now())
  userId    String
  user      User     @relation(fields: [userId], references: [id])
  roomId    Int
  room      Room     @relation(fields: [roomId], references: [id], onDelete: Cascade)

  @@index([roomId, id])
}
```

If `seq` as a non-id autoincrement is rejected, fall back to ordering by `(createdAt, id)`.

### Migrations (run in this order, one migration each)

1. `add_timestamps_and_membership`: `User.createdAt/updatedAt`, `Room.name/updatedAt`, `RoomMember`, `Chat.createdAt`, cascade on `Chat.roomId`.
   Backfill: insert an `OWNER` `RoomMember` row for every existing room (`adminId`).
2. `add_shapes`: `Shape` table and enums.
3. `migrate_chat_shapes`: hand-edited SQL migration (`prisma migrate dev --create-only`, then edit) that copies existing rect rows out of `Chat` into `Shape`:
   best-effort, guard against non-JSON with a regex such as `message ~ '^\s*\{'`, use `gen_random_uuid()::text` for ids, map `type = 'rect'` to `RECT`, keep the original JSON in `data`, and set `authorId = userId`. Do not delete the source rows. Because this project is early, resetting the dev DB (`prisma migrate reset`) is an acceptable shortcut: say so in the commit message if you do it.
4. No column rename for `password`. The hash goes in the same column. Add the lazy upgrade in Phase 1 (hashes start with `$2`; anything else is legacy plaintext).

Update `packages/database` exports only if new helpers are needed. Remember `yarn db:generate` after every schema change.

---

## 5. Shared packages

### `@repo/validation` (add files, keep existing exports)

- `auth.ts`: `signInSchema` becomes `{ email, password: z.string().min(1).max(72) }`; `signUpSchema` keeps the strong password rule; set `passwordSchema` max to 72; make `username` trimmed, 2 to 32 chars.
- `room.ts`: `createRoomSchema` slug rule becomes `^[a-z0-9-]{3,20}$` (lowercase, trimmed); add optional `name` (max 60); add `slugParamSchema`.
- `shape.ts` (new): zod schemas for the shapes below, with numeric bounds (finite numbers, coordinates within +/-1e6, stroke width 1-20, freehand max 5000 points, colour as `#rrggbb`).
- `ws.ts` (new): zod discriminated union for every client-to-server message, plus TypeScript types for server-to-client messages. Both servers and the frontend import these so the protocol has one source of truth.

Shape payload (`data` column and WS `shape.data`):

```ts
type ShapeData =
  | {
      type: "rect";
      x: number;
      y: number;
      w: number;
      h: number;
      stroke: string;
      strokeWidth: number;
    }
  | {
      type: "ellipse";
      cx: number;
      cy: number;
      rx: number;
      ry: number;
      stroke: string;
      strokeWidth: number;
    }
  | {
      type: "line" | "arrow";
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      stroke: string;
      strokeWidth: number;
    }
  | {
      type: "freehand";
      points: [number, number][];
      stroke: string;
      strokeWidth: number;
    };
```

Rect `w/h` are always stored positive (normalize on mouse-up).

### `@repo/auth`

- `generateToken` default `expiresIn: "7d"` (matching the cookie `maxAge`).
- Add `hashPassword(plain)` / `verifyPassword(plain, hash)` / `isHashed(value)` using `bcryptjs` (cost 12; make it configurable for fast tests via env).
- Keep `verifyToken` returning `null` on any failure (expired tokens included).

---

## 6. http-server (Express 5, `apps/http-server`)

Refactor lightly: put app construction in `src/app.ts` (`createApp()`); `src/index.ts` imports it and listens. **Keep the existing exports (`app`, `server`) working** until tests are migrated, because `src/__tests__/index.test.ts` imports them.

Add `helmet` and `express-rate-limit` (auth routes: 10 sign-in attempts per minute per IP; disable the limiter when `NODE_ENV=test`). Require `JWT_SECRET` of 32+ characters outside tests (`config/env.ts`).

### Endpoints

| Method + path                | Auth            | Behaviour                                                                                                                                                                                                                                                            |
| ---------------------------- | --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/auth/signup`      | no              | validate; reject duplicate email (409); hash; create; set cookie; 201 `{ user: {id,email,username} }`                                                                                                                                                                |
| `POST /api/auth/signin`      | no              | validate; lookup; compare hash (if user missing, still run a dummy hash compare to avoid timing leaks); legacy plaintext: if stored value is not a hash and matches, accept and rehash in place; generic 401 `Invalid email or password`; set cookie; 200 `{ user }` |
| `GET /api/auth/me`           | yes             | 200 `{ user }`; 401 if the user no longer exists                                                                                                                                                                                                                     |
| `POST /api/auth/logout`      | no guard needed | `res.clearCookie("token", sameOptionsAsSet)`; 200. Keep a deprecated `GET` alias only if an existing test needs it                                                                                                                                                   |
| `GET /api/room`              | yes             | rooms the caller is a member of: `{ rooms: [{ id, slug, name, role, memberCount, shapeCount, updatedAt }] }`, newest first                                                                                                                                           |
| `POST /api/room/create`      | yes             | create room + `OWNER` membership in one transaction; 201 with the room; 409 on duplicate slug                                                                                                                                                                        |
| `GET /api/room/:slug`        | yes             | 200 room details, or 404 (fix the current 200-with-null)                                                                                                                                                                                                             |
| `POST /api/room/:slug/join`  | yes             | idempotent upsert of membership; 404 if the room does not exist; 200 `{ room }`                                                                                                                                                                                      |
| `POST /api/room/:slug/leave` | yes             | remove membership (owner cannot leave while others remain: 409)                                                                                                                                                                                                      |
| `GET /api/room/:slug/shapes` | yes, member     | all non-erased shapes ascending by `seq` (fallback to the WS snapshot)                                                                                                                                                                                               |
| `GET /api/chat/:roomSlug`    | yes, member     | keep, but order ascending and add `?before=<id>&limit=` pagination; membership required                                                                                                                                                                              |

All errors use the existing `ApiError` / `errorMiddleware` shape (`{ message, errors? }`).

---

## 7. ws-server (`apps/ws-server/src/index.ts`)

Keep exporting `wss`, `users` and `User` for existing tests, or update the tests deliberately in the same commit. Suggested internal state: `clients: Map<WebSocket, { userId, rooms:Set<string>, alive:boolean, bucket }>` and `rooms: Map<slug, Set<WebSocket>>` (O(1) broadcast, no array scans).

### Handshake and lifecycle

- `new WebSocketServer({ port, maxPayload: 64 * 1024 })`.
- Check `Origin` against `FRONTEND_URL` (comma-separated allow-list, same as the HTTP CORS). Reject with HTTP 403 before upgrade (`verifyClient` or manual upgrade handling). Allow a missing Origin only when `NODE_ENV=test`.
- Missing/invalid/expired token: close with code `4401` and reason `unauthorized`. Remove the `ws.send("something")` greeting.
- `ws.on("close")`: remove from `clients` and all room sets, broadcast presence. `ws.on("error")`: log and terminate.
- Heartbeat: ping every 30 s, terminate sockets that missed the previous pong, clear the interval on `wss.close`.
- Graceful shutdown on `SIGTERM`/`SIGINT`.
- Token bucket per connection (e.g. 60 messages/second burst 120); exceed it, send an `error` with `code: "rate_limited"`, and close with `4429` after repeated abuse.

### Protocol (single source in `@repo/validation/ws`)

Client to server:

```
{ type: "join_room",  roomId: slug }
{ type: "leave_room", roomId: slug }
{ type: "shape:add",  roomId: slug, shape: { id: uuid, data: ShapeData } }
{ type: "shape:erase", roomId: slug, ids: uuid[] }        // max 500 ids
{ type: "chat",       roomId: slug, message: string }     // max 2000 chars
```

Server to client:

```
{ type: "joined",       roomId, shapes: Shape[], members: Member[] }
{ type: "shape:added",  roomId, shape: Shape }
{ type: "shape:erased", roomId, ids: string[], byUserId }
{ type: "presence",     roomId, members: Member[] }
{ type: "chat",         roomId, message, userId?, createdAt? }
{ type: "error",        code, message, roomId? }
```

Rules:

- `join_room`: validate payload, room must exist, user must be a member (auto-create the membership because rooms are link-joinable, equivalent to calling the HTTP join), dedupe if already joined (still re-send `joined`, which makes reconnect resync trivial), enforce max 10 rooms per socket.
- Every room event requires the socket to be in that room; otherwise `error code: "not_in_room"`.
- `shape:add`: zod-validate; if `id` already exists, treat as idempotent (reply with nothing or `shape:added` to the sender only); insert with `authorId`; broadcast `shape:added` to the whole room, including the sender (the sender's client reconciles by `id`).
- `shape:erase`: `updateMany` where `id in ids, roomId, erasedAt null` setting `erasedAt`/`erasedById`; broadcast only the ids that actually changed.
- Persist then broadcast (the optimistic client already shows the shape locally, so users do not wait on the DB). Remove the old "BUG" comment once this is documented.
- All DB failures become `{type:"error", code:"internal"}` and are logged; never crash the process on a bad message.

---

## 8. Frontend (`apps/exbb-frontend`)

### Config

`app/config.ts`: read `NEXT_PUBLIC_HTTP_URL` / `NEXT_PUBLIC_WS_URL`, falling back to the current localhost values. Add `apps/exbb-frontend/.env.example`.

### Routes

```
/                     public landing (fix copy: remove "No sign-up / No account required"; CTAs go to /signup, or /dashboard when signed in)
/signin, /signup      redirect to /dashboard when already signed in; support ?next=
/dashboard            protected: room list, create room, join by slug, user menu + logout
/canvas/[roomSlug]    protected: canvas with toolbar, status, presence
```

### Auth wiring

- `proxy.ts` (Next 16): optimistic redirect for `/dashboard` and `/canvas/*` when the `token` cookie is absent, and for `/signin`/`/signup` when present. Presence check only (the cookie is shared across ports in dev; if it is not visible in your deployment, skip the proxy and rely on the client guard).
- Authoritative check: a `useSession()` hook / `SessionProvider` in the protected layout that calls `GET /api/auth/me` with `credentials: "include"`. Any API call returning 401 redirects to `/signin?next=<path>`.
- Cache Components: anything reading cookies or fetching per-user data must be request-time (wrap in `<Suspense>`, or do it client-side). Do not add `"use cache"` to user-specific data.
- `AuthPage`: client-side validation using the shared zod schemas, disable the submit button while pending, show field errors and server errors, `autoComplete` attributes (already present), redirect to `next ?? /dashboard`.
- Logout button calls `POST /api/auth/logout` then `router.replace("/signin")`.
- `app/layout.tsx`: real title/description metadata.

### Dashboard

List rooms from `GET /api/room`; card shows name or slug, role, member count, last activity. Clicking a card calls `POST /api/room/:slug/join` (idempotent) and navigates to `/canvas/:slug`. "Create room" form (slug validation, 409 handled as "slug already taken"). "Join by slug" input. Empty, loading and error states.

### Canvas module (framework-free engine + thin React wrapper)

Directory layout:

```
draw/engine.ts        createCanvasEngine(opts) -> { destroy(), setTool(), applyRemote(), ... }
draw/shapes.ts        draw functions + normalize
draw/geometry.ts      pure hit-testing math (unit tested)
draw/store.ts         Map<string, Shape> + ordered ids + pending-erase set
hooks/useRoomSocket.ts  connection state machine + reconnect + subscribe
components/RoomCanvas.tsx, Canvas.tsx, Toolbar.tsx, StatusBadge.tsx, PresenceList.tsx
```

Engine rules:

- Two stacked canvases: a **static layer** (committed shapes, redrawn only when the store changes) and an **interactive layer** (in-progress shape, eraser cursor, pending-erase highlight, redrawn in `requestAnimationFrame`, coalescing multiple pointer events per frame).
- Pointer Events with `setPointerCapture` (mouse + touch + pen), `touch-action: none`, one `AbortController` that removes every listener in `destroy()`.
- `ResizeObserver` for sizing with `devicePixelRatio` scaling; canvas fills its container (drop the fixed 1080x720).
- Do not create a shape when pointer movement is under ~3 px (fixes the click-creates-empty-rect bug).
- Optimistic add: draw immediately with a client UUID (`crypto.randomUUID()`), send `shape:add`, reconcile when `shape:added` arrives with the same id (ignore duplicates).
- Local state lives in the store, not React state.

### Eraser behaviour

- Hotkey `E`; cursor is a circle of radius ~10 world px on the interactive layer.
- While the pointer is down, hit-test each shape (bounding-box prefilter, then precise test) and add hit ids to a `pendingErase` set; render those at ~30% opacity.
- Hit tests in `geometry.ts`: rect = point within `r` of any edge (an unfilled rect is not hit from the inside); ellipse = distance to the outline; line/arrow = point-segment distance; freehand = min segment distance.
- On pointer-up send **one** `shape:erase` with all ids, remove them optimistically, and restore them if the server replies with an `error`. A remote `shape:erased` removes ids from the store.
- Undo/redo (Phase 7): local stack of `add`/`erase` operations; undoing an erase re-sends `shape:add` with the original ids (server revives soft-deleted rows when an `add` arrives for an erased id, or re-adds with the same id).

### `useRoomSocket(roomSlug)`

States: `connecting | open | reconnecting | closed | unauthorized`.

- Opens the socket in an effect and closes it in cleanup; safe under strict mode double-mount (the second mount must not leave a stray open socket).
- On open: send `join_room`; on `joined`: hand the snapshot to the engine.
- On close code `4401`: state `unauthorized` and redirect to `/signin?next=...`. Other closes: reconnect with exponential backoff (500 ms, doubling, cap 10 s, jitter) and re-send `join_room` (the `joined` snapshot resyncs missed changes). Queue outgoing messages while not open (bounded, e.g. 200).
- Expose `send`, `subscribe(handler) -> unsubscribe`, `status`. Never assign `socket.onmessage` directly.
- Visible `StatusBadge` ("Connected", "Reconnecting...", "Offline").

### Polish scope (Phase 7)

Ellipse, line/arrow, freehand pencil, colour + stroke width, undo/redo (Ctrl+Z / Ctrl+Shift+Z), pan (space-drag or wheel) and zoom (ctrl+wheel), presence list, "copy invite link", export PNG, keyboard shortcuts (R, O, L, P, E), light/dark canvas theme (the canvas background is currently hard-coded black), accessible toolbar (aria-labels, focus rings), responsive layout.

---

## 9. Performance and cleanup checklist (verify each item)

- [ ] Every `useEffect` that adds a listener, timer, observer, animation frame or socket returns a cleanup that removes it.
- [ ] Strict mode double-mount does not duplicate sockets, listeners or rAF loops (test by temporarily logging in the effect).
- [ ] No `socket.onmessage =` assignment; use `addEventListener`/subscribe with unsubscribe.
- [ ] Async effects use `AbortController` or a cancelled flag, so unmounting before a fetch resolves never sets state.
- [ ] Pointer-move handlers only schedule a frame; no full static redraw while drawing or erasing.
- [ ] DPR-correct canvas; resize does not clear shapes (re-render from the store).
- [ ] Server: sockets removed on close, intervals cleared on shutdown, no unbounded arrays or queues.
- [ ] Large rooms: `GET shapes` and the `joined` snapshot only send non-erased shapes; freehand is capped at 5000 points.
- [ ] Prisma queries use the new indexes (`[roomId, erasedAt, seq]`, `[roomId, userId]`); `findMany` always has a bounded `take` or a justified full read.

---

## 10. Test plan (all must pass in `yarn test`)

Follow the style of the existing `src/__tests__/index.test.ts` files (Vitest, `@repo/database/client` mocked; no DB needed). Split into several files per area.

### http-server (add `supertest` if the existing tests do not already use an equivalent)

Auth:

- signup: success sets an httpOnly cookie and returns the user without the password; invalid email/short/weak password (400); duplicate email (409); stored password is a bcrypt hash and not the plaintext (assert the mock received a hash).
- signin: success; wrong password (401, generic message); unknown email (401, same message and similar timing path); legacy plaintext user is accepted once and rehashed; invalid payload (400); expired JWT cookie (401).
- me: valid cookie returns the user; no cookie, tampered, expired, or deleted user all return 401.
- logout: response carries a `Set-Cookie` that clears `token` with the same path/sameSite/httpOnly; subsequent `me` is 401 (simulate by not sending the cookie).
- rate limit: more than 10 failed sign-ins per minute returns 429 (enable the limiter only in this test).
- cookie flags: `httpOnly`, `sameSite=lax`, `secure` only when `NODE_ENV=production`.
  Rooms / chat / shapes:
- every route above returns 401 without a cookie (table-driven test).
- create room: 201 and owner membership; duplicate slug 409; bad slug 400.
- get room: 404 for a missing room. join: idempotent; unknown slug 404. list: only the caller's rooms.
- shapes and chat endpoints return 403 for non-members, ascending order, never the "newest 50 reversed" shape.
  CORS: allowed origin gets `access-control-allow-credentials: true`; disallowed origin gets no CORS headers.

### ws-server (real `ws` client against the server on an ephemeral port, DB mocked)

- handshake: no cookie, bad token, expired token are closed with `4401`; wrong `Origin` is rejected; valid cookie and origin connects and receives no stray non-JSON message.
- `join_room`: unknown room returns an error; success returns `joined` with the snapshot; joining twice does not duplicate delivery; more than the room cap returns an error.
- membership/auth: user not in a room cannot `shape:add`, `shape:erase` or `chat` (`not_in_room`).
- `shape:add`: invalid payload (NaN, oversized freehand, bad id) returns an error and persists nothing; valid payload persists once and broadcasts only to subscribers of that room (including the sender); a duplicate id is idempotent.
- `shape:erase`: only existing non-erased ids are broadcast; unknown ids ignored; the broadcast excludes other rooms.
- lifecycle: disconnecting removes the client from every room (assert the internal maps), presence updates are sent; heartbeat terminates a client that never pongs (use fake timers); payloads above `maxPayload` close the connection; rate limit triggers `rate_limited`.
- the previously existing chat tests keep passing (text chat still works and now also requires membership).

### frontend (add Vitest + `@testing-library/react` + `jsdom`; add a `test` script and make turbo run it)

- `geometry.test.ts`: hit-test cases for rect (edge hit, interior miss, corner), ellipse, line, freehand, bounding-box prefilter, normalization of negative width/height.
- `AuthPage`: shows validation errors, disables submit while pending, shows the server error message, redirects to `next` or `/dashboard` on success (mock `fetch` and `next/navigation`).
- `useRoomSocket` with a fake `WebSocket`: sends `join_room` on open; reconnects with backoff after an abnormal close; does not reconnect on `4401` and reports `unauthorized`; queues messages while offline and flushes after rejoin; closes the socket on unmount; strict-mode double mount leaves exactly one open socket.
- engine: `destroy()` removes all listeners (spy on `AbortController`), cancels the pending rAF, and disconnects the `ResizeObserver`.
- route guard: the `proxy.ts` redirect logic as a pure function (cookie present/absent x path).

### Optional (run locally, not required for `yarn test`)

- Real-DB integration suite behind `yarn test:integration` using the docker Postgres: signup, signin, me, logout, create/join room, WS add/erase persistence across reconnect, migration up/down smoke test.
- Playwright e2e: sign up, create a room, draw a rect, erase it, a second browser context sees both events, reload and the erased shape stays gone, logout blocks `/dashboard`.

---

## 11. Config, env and docs

- `apps/http-server/.env.example`: `NODE_ENV`, `PORT`, `JWT_SECRET` (32+ chars), `DATABASE_URL`, `FRONTEND_URL`, optional `COOKIE_DOMAIN`, `BCRYPT_COST`.
- `apps/ws-server/.env.example`: add the missing `DATABASE_URL` and add `FRONTEND_URL` (Origin check).
- `apps/exbb-frontend/.env.example`: `NEXT_PUBLIC_HTTP_URL`, `NEXT_PUBLIC_WS_URL`.
- Rewrite the root `README.md` (the current one puts `apps/web` on 3000 and omits `exbb-frontend`): correct ports, setup steps, auth flow, room model, WS protocol, test commands, known limitations. Update `AGENTS.md` where the facts change (logout verb, new endpoints, protocol, Shape table, new test commands).
- Add a short `docs/ws-protocol.md` generated by hand from `@repo/validation/ws`.

---

## 12. Phases, deliverables and acceptance criteria

**Phase 0: Baseline.** `yarn install`, `yarn docker:up`, `yarn db:generate`, `yarn db:migrate`, then run test/lint/check-types/build and write the results in the first commit message or a scratch note. No code changes.

**Phase 1: Auth backend + shared validation.** `@repo/validation` changes, `@repo/auth` hashing + token expiry, signup/signin/me/logout, cookie clearing, rate limiting + helmet, env hardening.
Accept: all auth tests in section 10 pass; passwords are hashed; logout clears the cookie; expired tokens are rejected.

**Phase 2: Auth frontend.** Config env vars, `proxy.ts`, `useSession`, upgraded `AuthPage`, logout, metadata, and the landing page rebuilt per section 14 (split into `components/landing/*`, honest copy, working CTAs).
Accept: signed-out users are redirected away from `/dashboard` and `/canvas/*`; signed-in users skip `/signin`; sign-in returns the user to `?next=`.

**Phase 3: Database + rooms API.** Schema, migrations 1 to 3, membership, room list/join/leave, shapes endpoint, fixed chat history.
Accept: migrations apply to a fresh DB and to a DB with old data; no history truncation; room endpoints tested.

**Phase 4: WebSocket hardening and new protocol.** Section 7 in full.
Accept: all ws-server tests pass; a killed client leaves no entries behind.

**Phase 5: Frontend realtime plumbing.** `useRoomSocket`, StatusBadge, `joined` snapshot flow, engine skeleton with correct cleanup, rect tool using the new protocol.
Accept: two browsers in one room see each other's rects; reload restores them; strict mode shows one socket.

**Phase 6: Dashboard + rooms UX.** Dashboard page, create/join flows, canvas page error states (404 room, unauthorized, offline).
Accept: clicking a room joins it and opens the canvas; unknown slug shows a clear message.

**Phase 7: Eraser + polish tools.** Eraser with soft delete and sync, then undo/redo, extra shapes, colours, pan/zoom, presence, export.
Accept: erasing in one browser removes the shapes in the other and stays erased after reload; geometry tests pass.

**Phase 8: Performance, a11y, docs, final QA.** Section 9 checklist, README/AGENTS/docs, env examples, full `yarn test && yarn lint && yarn check-types && yarn build`.
Accept: everything green; manual smoke test below passes.

### Manual smoke test (definition of done)

1. `yarn docker:up && yarn db:migrate && yarn dev`.
2. Visiting `/dashboard` signed out redirects to `/signin`.
3. Sign up, land on `/dashboard`; sign out; sign in again.
4. Create room `demo-room`; open it in a second browser profile (second account), join via the dashboard.
5. Draw rects in both; both see both. Erase one in profile B; it disappears in A; reload both; it stays erased.
6. Stop the ws-server, the badge shows "Reconnecting..."; restart it, the board resyncs.
7. Sign out in one tab; the other tab's next action returns to `/signin`.

---

## 13. Out of scope (note in README as future work)

Private/invite-only rooms, email verification and password reset, OAuth, live cursors, image/text shapes, horizontal scaling of the WS server (would need Redis pub/sub), CRDT conflict handling.

---

## 14. UI design spec (clean, simple, easy to navigate)

The reference look is the board preview already on the landing page (`app/page.tsx`,
`CanvasPreview`): a white rounded window, a dotted background, a small floating toolbar, avatar
chips and name-tagged cursors. Make that the visual language of the **whole app**, so the landing
page, dashboard and real canvas feel like one product.

### Visual language (Tailwind only, no extra CSS files)

- Page background: warm off-white `#faf9f7`; dark mode `#0b0b0d` (already used). Surfaces are white / `zinc-900`,
  `rounded-2xl` or `rounded-3xl`, 1px `black/10` (`white/10` in dark) border, soft shadow.
- Accent: indigo-500 `#6366f1` for the active tool and primary actions. Neutral buttons are `zinc-900`/white as today.
- Drawing palette (the colours in the preview): indigo `#6366f1`, amber `#f59e0b`, emerald `#10b981`,
  pink `#ec4899`, violet `#8b5cf6`, and a neutral `#3f3f46` (inverted in dark mode). Default stroke 3 px,
  round caps and joins.
- Board background: **dotted grid done in CSS**, not drawn on the canvas. Light: `#fbfaf8` with
  `radial-gradient(#d4d4d8 1px, transparent 1px)` at 22 px; dark: `#101013` with `#3f3f46` dots. The canvas
  itself is transparent. When pan/zoom exists, update the container's `background-position`/`background-size`.
- Font: Geist (already loaded). Keep copy short and friendly. Respect `prefers-reduced-motion`.

### Canvas page layout (matches the screenshot)

- The board fills the viewport. A slim top bar (about 48 px): logo/back-to-dashboard on the left,
  board name in the middle, on the right the connection badge, overlapping avatar chips (initials,
  `ring-2` in the surface colour), "Copy invite link" and the user menu.
- A floating toolbar centred at the bottom: white `rounded-xl` panel with border and shadow, `p-1.5`, 32 px
  square icon buttons. Active tool: `bg-indigo-500 text-white`; hover: `zinc-100`. Tools in order:
  Move (default, drag to pan), Rectangle, Ellipse, Arrow, Pencil, Eraser; then a small colour swatch row; then Undo / Redo.
  **Only show tools that actually work.** Do not show the "T" text tool from the mockup unless it is built.
  Buttons have `aria-label`, `aria-pressed`, tooltips with the shortcut (R, O, A, P, E), and visible focus rings.
- Eraser: circular cursor on the board; shapes about to be erased fade to ~30% until release.
- Optional, only after everything else is done: remote cursors with name pills like the preview. They would
  use a throttled (about 20/s), non-persisted `cursor` WS message.
- Mobile: top bar collapses to logo + avatars + menu; the toolbar scrolls horizontally; works at 360 px wide.

### Landing page (simple and honest)

Rebuild `app/page.tsx` as a short composition of small files in `components/landing/`:
`Header.tsx`, `Hero.tsx`, `BoardPreview.tsx`, `Features.tsx`, `Footer.tsx`. Each file is under about 80 lines,
with its static data (links, feature list) at the top.

- Header: logo, 2 anchors (Features, Preview), then "Sign in" and "Sign up". If signed in, show "Open dashboard" instead.
- Hero: one headline, one sentence, two buttons: **Start drawing** (to `/signup`, or `/dashboard` when signed in) and
  **See features** (anchor). No fake stats.
- `BoardPreview`: the window from the screenshot, static and `aria-hidden`. Build its toolbar with the **same
  `Toolbar` look as the real canvas** (shared icons/classes) so the landing page shows what the product really is.
- Features: three cards, not four, in one row. Remove or reword every claim that is not true. The current page says
  "No sign-up", "No account required", "Export anytime", "Open source friendly" and promises live cursors and an
  infinite canvas. Accounts are required, so say so. List only features that ship (real-time rooms, eraser and shape
  tools, saved boards).
- Footer: logo and one line. Fix `BrandPanel` copy too ("No sign-up. No setup. Just a canvas." is wrong now).

### Dashboard and auth pages

- Dashboard: a simple responsive grid of room cards in the same card style, one primary "New room" button
  (opens a small inline form), a "Join with a slug" field, a clear empty state ("No rooms yet. Create one to start drawing."),
  and a user menu with Sign out.
- Auth pages keep the existing two-column layout; field errors appear under each field in the same style.
- Every async view has loading, empty and error states; every button has a disabled-while-pending state.

### Small shared pieces

Add to `@repo/ui` **only** components used in three or more places (likely `Button` and `Avatar`; `Field` already exists).
Icons: use `lucide-react` (one import per icon, no custom SVG sprite file). Do not add other UI libraries.

---

## 15. Code style: less is more, human readable

### Rules

- **Small files, small functions.** Components under about 150 lines, functions under about 30. Early returns instead of deep nesting.
  One file, one job. If a file needs a section comment to be understood, split it.
- **Plain code.** Plain functions and plain objects. No classes (except where a browser/Node API needs one), no DI, no
  generic "manager/handler/factory" abstractions, no barrel files, no `utils` dumping ground.
- **Names say what things are.** `eraseShapes`, `joinRoom`, `isMember`. No abbreviations. Comments explain _why_, not _what_.
- **Types at the edges, trust inside.** Parse with zod once where data enters (HTTP body, WS message), then use the inferred types.
  No `any` (the current ws-server uses `parsedData: any`), no `as` casts to silence errors.
- **One way to do each thing.** The frontend currently mixes `axios` and `fetch`; use `fetch` through one small `lib/api.ts`
  wrapper (credentials included, JSON in/out, 401 redirect) and remove `axios`. Controllers stay thin: parse, query Prisma, respond.
  Add a service layer only when the same logic is used twice.
- **Delete dead code as you go.** Remove the empty `http-server/src/services/auth.services.ts`, commented-out lines, and the
  long `PLAN:` comment block at the top of `ws-server/src/index.ts`. Keep a short comment on the protocol instead.
- **Dependencies:** add only `bcryptjs`, `helmet`, `express-rate-limit`, `supertest` (dev), `lucide-react`, and Vitest +
  Testing Library + jsdom (dev) for the frontend. Nothing else without a clear reason.
- **Tests read like sentences** (`it("rejects a sign-in with the wrong password")`). A few meaningful tests beat many shallow ones.
- Run `yarn format` before every commit. Keep commits small and focused.

### Non-negotiables (never cut these for simplicity)

Password hashing; token expiry; cookie actually cleared on logout; sign-in/sign-up input validation; room membership checks on
HTTP and WS; WS `Origin` check; effect cleanup (listeners, timers, sockets, observers); the tests listed for them in section 10.

### Cut these first if scope gets heavy

Per-connection token bucket (keep one simple max-messages-per-second check), `/leave` endpoint, `COOKIE_DOMAIN`,
`docs/ws-protocol.md`, Playwright e2e, the real-DB integration suite, PNG export, remote cursors, the text of the optional
polish list in section 8. Ship the core first: auth, rooms, rectangle, eraser, clean UI.

---

## Appendix: kickoff prompt to give the agent

> Read `AGENTS.md` and `plan.md` in the repo root. Create the branch `feat/auth-rooms-eraser-polish` from up-to-date `main`. Execute the plan phase by phase (Phase 0 first). After each phase run `yarn test`, `yarn lint` and `yarn check-types`, fix anything red, then commit with a conventional message. Follow section 0 rules, the UI spec in section 14 (clean, simple, same look as the board preview on the landing page) and the code-style rules in section 15 (less is more, human-readable code, delete dead code). Do not push. If you must deviate from the plan, record why in the commit message. When all phases are done, run the full verification and the manual smoke test, then give me a summary of what changed, what tests were added, anything left undone, and how to run the app.
