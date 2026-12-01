# exbb

A Turborepo monorepo with a Next.js web app, an Express HTTP API, and a WebSocket server backed by Postgres (Prisma + pgvector).

## Prerequisites

Node >= 24 and Yarn 4.19.0. Optionally Docker for Postgres.

## Getting started

```sh
yarn install
cp apps/http-server/.env.example apps/http-server/.env
cp apps/ws-server/.env.example apps/ws-server/.env
cp packages/database/.env.example packages/database/.env
yarn docker:up
yarn db:migrate
yarn dev
```

## Apps and packages

- `apps/web` — [Next.js](https://nextjs.org/) App Router app, port 3000
- `apps/http-server` — [Express](https://expressjs.com/) API, port 3001
- `apps/ws-server` — WebSocket server (`ws`), port 3002
- `@repo/database` — [Prisma](https://www.prisma.io/) client and schema
- `@repo/auth` — auth helpers (JWT)
- `@repo/validation` — shared validation
- `@repo/ui` — shared React components
- `@repo/eslint-config`, `@repo/typescript-config` — shared configs

## Scripts

| Command                                     | Description                          |
| ------------------------------------------- | ------------------------------------ |
| `yarn dev`                                  | Run all apps in watch mode           |
| `yarn build`                                | Build all apps                       |
| `yarn lint`                                 | Lint `web` and `@repo/ui`            |
| `yarn check-types`                          | Type-check all workspaces            |
| `yarn format`                               | Format `ts`/`tsx`/`md` with Prettier |
| `yarn db:generate`                          | Generate the Prisma client           |
| `yarn db:migrate`                           | Create and apply a migration         |
| `yarn db:deploy`                            | Apply migrations                     |
| `yarn docker:up` / `down` / `stop` / `logs` | Manage the Postgres container        |

Run `yarn <script> --filter=<workspace>` (or use `turbo` directly) to target a single package.
