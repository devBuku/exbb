# WebSocket protocol

The ws-server listens on `PORT` (default `3002`); the browser connects to
`NEXT_PUBLIC_WS_URL` (default `ws://localhost:3002`). The schema lives in
`@repo/validation/ws`; this document mirrors it.

## Handshake

- The browser sends the `token` cookie from sign-in.
- The server verifies the JWT. Missing, invalid, or expired tokens close with
  code `4401` and reason `unauthorized`.
- `Origin` must match one of the `FRONTEND_URL` origins (comma-separated).
  A missing `Origin` is allowed only when `NODE_ENV=test`; otherwise the
  upgrade is rejected with HTTP 403.
- Payloads are capped at 64 KiB. Clients are pinged every 30 seconds and
  terminated if they miss a pong.

## Client to server

`roomId` is always the room **slug**.

```ts
{ type: "join_room", roomId: string }
{ type: "leave_room", roomId: string }
{ type: "shape:add", roomId: string, shape: { id: string, data: ShapeData } }
{ type: "shape:erase", roomId: string, ids: string[] }   // 1..500 UUIDs
{ type: "chat", roomId: string, message: string }        // 1..2000 chars
```

`ShapeData` is one of:

```ts
{ type: "rect", x, y, w, h, stroke, strokeWidth }
{ type: "ellipse", cx, cy, rx, ry, stroke, strokeWidth }
{ type: "line" | "arrow", x1, y1, x2, y2, stroke, strokeWidth }
{ type: "freehand", points: [number, number][], stroke, strokeWidth }
```

Coordinates are finite and within ±1e6, stroke width is 1–20, colours are
`#rrggbb`, and freehand is capped at 5000 points. Rect width/height are always
positive.

## Server to client

```ts
{ type: "joined", roomId, shapes: ShapeRecord[], members: Member[] }
{ type: "shape:added", roomId, shape: ShapeRecord }
{ type: "shape:erased", roomId, ids: string[], byUserId: string }
{ type: "presence", roomId, members: Member[] }
{ type: "chat", roomId, message, userId?, createdAt? }
{ type: "error", code, message, roomId? }
```

`Member` is `{ userId, username }`. `ShapeRecord` adds `seq`, `type`, `authorId`,
and `createdAt` to the shape data.

## Rules

- `join_room` requires an existing room, creates membership if needed
  (rooms are link-joinable), deduplicates sockets, and re-sends `joined` so a
  reconnect resyncs missed changes. A socket may join at most 10 rooms.
- `shape:add`, `shape:erase`, and `chat` require the socket to have joined the
  room; otherwise the server sends `not_in_room`.
- `shape:add` is idempotent by client UUID. Adding an erased id revives the
  soft-deleted row.
- `shape:erase` updates only existing, non-erased ids and broadcasts only the
  ids that changed.
- Persistence happens before the broadcast. Database failures become
  `{ type: "error", code: "internal" }` and never crash the process.
- A per-connection token bucket allows 60 messages/second with a burst of 120.
  Repeated violations close the socket with code `4429`.

## Error codes

`invalid_json`, `invalid_message`, `room_not_found`, `not_in_room`,
`room_limit`, `rate_limited`, `internal`.
