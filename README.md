# Virtual Bilimora — Phase 1 foundation

An npm-workspaces monorepo for a browser-based third-person open-world prototype, grounded in Bilimora, Gujarat. Phase 1 establishes the client, API, shared contracts, and database foundation; it is not a map or a playable movement demo.

## Requirements

- Node.js 22.12 or newer and npm 10 or newer
- Docker Engine with the Docker Compose plugin (or a compatible local PostgreSQL 16 instance)

## Quick start

```sh
npm install
cp .env.example .env
docker compose -f infrastructure/docker/compose.yaml up -d
npm run db:migrate
npm run db:seed
npm run dev
```

On Windows PowerShell, use `Copy-Item .env.example .env` instead of `cp`. Set a private password in `.env` before using the local database outside a disposable development environment. Compose reads `DATABASE_URL` and `POSTGRES_PASSWORD` from that file.

The game client is at http://localhost:5173 and the API at http://localhost:3000. Interactive commands are available from the repository root:

```sh
npm run build
npm run lint
npm run typecheck
npm test
npm run format:check
npm run db:studio
```

`npm run format` rewrites files. `npm run db:migrate` applies checked-in Prisma migrations; `npm run db:seed` inserts the initial world and Bilimora spawn point idempotently. `npm run dev` starts the client and API after building their shared workspace dependencies.

## Workspaces

| Workspace               | Responsibility                                                     |
| ----------------------- | ------------------------------------------------------------------ |
| `apps/game`             | React, TypeScript, Vite, React Three Fiber, and Zustand client     |
| `apps/server`           | NestJS API and Prisma database access                              |
| `packages/shared-types` | Shared world, position, and API response contracts                 |
| `packages/validation`   | Zod schemas and inferred validation types                          |
| `packages/game-config`  | Default world, environment, camera, renderer, and physics settings |
| `infrastructure/docker` | PostgreSQL Compose service and persistent data volume              |

## API

- `GET /api/v1/health` — service status, application name, UTC timestamp, and version
- `GET /api/v1/world/config` — the initial world identity, coordinate system, spawn position, and environment settings
- `GET /api/docs` — Swagger UI

The API validates its runtime environment on startup. CORS is restricted to comma-separated origins in `GAME_CLIENT_ORIGIN`; set multiple origins as a comma-separated allowlist. JSON request bodies are capped at 1 MiB, Helmet supplies standard security headers, and API errors use a consistent response shape without exposing stack traces in production.

## Database and operations

PostgreSQL 16 runs on host port 5432, persists data in the named `bilimora-postgres-data` volume, and has an internal health check. For an existing PostgreSQL server, set `DATABASE_URL` in `.env` and skip Compose. Prisma owns the `World` and `WorldSpawnPoint` schema, migration history, and development seed.

Useful database commands:

```sh
docker compose -f infrastructure/docker/compose.yaml logs -f postgres
docker compose -f infrastructure/docker/compose.yaml down
npm run db:migrate
npm run db:seed
npm run db:studio
```

`down` preserves the named database volume. Remove persistent data only when intentionally resetting a development database.

## Phase 1 boundaries

The client provides a responsive title/settings/controls flow, initialization and WebGL failure states, a configurable Three.js renderer, and a lit ground prototype. The rendered scene is deliberately separate from React UI; camera orbit and zoom are available in the prototype. Player movement, a real city map, streaming, character animation, vehicles, NPCs, missions, multiplayer, authentication, inventory, and shops are out of scope. The database contains no player or authentication records.
