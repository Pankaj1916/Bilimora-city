# Virtual Bilimora

An npm-workspaces monorepo for a browser-based third-person prototype grounded in OpenStreetMap data for central Bilimora, Gujarat. It includes the project foundation, 3D controller, real map integration, detailed procedural environment, and persistent player accounts.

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
npm run map:generate -- --offline
```

`npm run format` rewrites files. `npm run db:migrate` applies checked-in Prisma migrations; `npm run db:seed` inserts the initial world and Bilimora spawn point idempotently. `npm run dev` starts the client and API after building their shared workspace dependencies.

## Workspaces

| Workspace               | Responsibility                                                         |
| ----------------------- | ---------------------------------------------------------------------- |
| `apps/game`             | React, TypeScript, Vite, React Three Fiber, Rapier, and Zustand client |
| `apps/server`           | NestJS API and Prisma database access                                  |
| `packages/shared-types` | Shared world, position, and API response contracts                     |
| `packages/validation`   | Zod schemas and inferred validation types                              |
| `packages/game-config`  | Default world, environment, camera, renderer, and physics settings     |
| `infrastructure/docker` | PostgreSQL Compose service and persistent data volume                  |

## API

- `GET /api/v1/health` — service status, application name, UTC timestamp, and version
- `GET /api/v1/world/config` — the initial world identity, coordinate system, spawn position, and environment settings
- `GET /api/v1/world/map/config` — geographic origin, map bounds, dataset version, and supported layers
- `GET /api/v1/world/map/metadata` — OSM provenance, feature counts, and actual-versus-estimated building attributes
- `GET /api/v1/world/map/bounds` — configured geographic and local game-world bounds
- `GET /api/docs` — Swagger UI

The API validates its runtime environment on startup. CORS is restricted to comma-separated origins in `GAME_CLIENT_ORIGIN`; set multiple origins as a comma-separated allowlist. JSON request bodies are capped at 1 MiB, Helmet supplies standard security headers, and API errors use a consistent response shape without exposing stack traces in production.

## Phase 7 vehicle prototype

The client places a small configured set of vehicles beside a nearby mapped drivable road: a compact hatchback, family sedan, commuter motorcycle, and auto-rickshaw. Models are original procedural Three.js geometry with generic, unbranded materials; no third-party vehicle model or audio assets are included. A dynamic Rapier chassis, simplified wheel colliders, raycast suspension forces, speed-sensitive steering, braking/reverse, motorcycle upright assistance, collision health, and safe ground/bounds/obstruction checks implement local driving. Approach a vehicle and press **E** to enter; use **W/S**, **A/D**, **Space**, **C**, and **H** to drive, steer, handbrake, change follow/driver camera, and toggle headlights. **V** sounds the synthesized horn. The HUD shows km/h, drive mode, health, lights, handbrake, and controls. Engine, brake, and horn audio are synthesized with Web Audio after entering a vehicle and can be muted in the HUD.

Vehicle metadata is a validated read-only catalog. Authenticated player vehicle state is saved on safe exit only, never per physics frame, and server-validated against the vehicle allowlist and Bilimora world bounds:

| Method | Endpoint                            | Purpose                                          |
| ------ | ----------------------------------- | ------------------------------------------------ |
| `GET`  | `/api/v1/vehicles`                  | List configured vehicle metadata                 |
| `GET`  | `/api/v1/vehicles/:id`              | Read one configured vehicle                      |
| `GET`  | `/api/v1/player/vehicles`           | List the signed-in player's saved vehicle states |
| `GET`  | `/api/v1/player/vehicles/:id/state` | Read one saved vehicle state                     |
| `PUT`  | `/api/v1/player/vehicles/:id/state` | Save a vehicle state on a meaningful checkpoint  |

This is a local single-player prototype, not a vehicle-content release: wheel forces use simplified raycast suspension rather than a full tire model; procedural vehicle shapes are placeholders, and engine/brake/horn sounds are synthesized rather than recorded licensed audio. There is no AI traffic, multiplayer synchronization, fuel gameplay, deformation, ownership, or repair system. The prototype does not yet provide a vehicle-specific integration/manual test runner; verify entry, driving, impact and safe exit in a running browser before treating handling as release-ready.

## Player accounts and persistence

The client provides registration, login, password recovery, email verification, profile editing, avatar upload, player settings, logout, save, and continue flows. Authenticated routes expose:

| Method         | Endpoint                           | Purpose                                                            |
| -------------- | ---------------------------------- | ------------------------------------------------------------------ |
| `POST`         | `/api/v1/auth/register`            | Register with username, email, and a 12+ character password        |
| `POST`         | `/api/v1/auth/login`               | Authenticate and issue browser session cookies                     |
| `POST`         | `/api/v1/auth/logout`              | Revoke the current refresh session                                 |
| `POST`         | `/api/v1/auth/refresh`             | Rotate the refresh session and issue a short-lived access cookie   |
| `GET`          | `/api/v1/auth/me`                  | Read the current account                                           |
| `POST`         | `/api/v1/auth/verify-email`        | Consume a single-use email verification token                      |
| `POST`         | `/api/v1/auth/verification/resend` | Resend verification to the signed-in account                       |
| `POST`         | `/api/v1/auth/forgot-password`     | Request a password-reset link without confirming account existence |
| `POST`         | `/api/v1/auth/reset-password`      | Set a new password and revoke existing sessions                    |
| `GET`          | `/api/v1/player/me`                | Read profile and saved game summaries                              |
| `GET`, `PATCH` | `/api/v1/player/profile`           | Read or update the authenticated player profile                    |
| `POST`         | `/api/v1/player/avatar`            | Upload a PNG, JPEG, or WebP avatar (maximum 5 MiB)                 |
| `GET`, `PUT`   | `/api/v1/player/game-state`        | Load or save the current Bilimora world position                   |
| `GET`, `PATCH` | `/api/v1/player/settings`          | Load or update persisted game preferences                          |

Passwords are Argon2id hashes. Ten-minute HMAC-signed access credentials and opaque 30-day refresh credentials are HttpOnly, SameSite=Lax cookies; only SHA-256 hashes of refresh tokens are stored in PostgreSQL. Refresh rotation invalidates the prior session token, and logout/password reset revoke server-side sessions. Cookie-authenticated writes are protected by the configured CORS origin allowlist and a matching `Origin` check. API rate limits apply to all requests and are stricter for account endpoints. Raw tokens/passwords are not stored in browser storage or returned by API responses.

`ACCESS_TOKEN_SECRET` must be a unique random secret in production. Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_FROM` to deliver verification/reset links; the development default does not send email and logs that delivery is not configured. Production startup refuses to run without the secret override and SMTP credentials. Avatar bytes are validated by content signature and stored under `AVATAR_STORAGE_DIR` with server-generated names. The default is local disk storage; production deployments must mount durable private storage or replace this adapter before using multiple ephemeral API instances.

Game saves are upserted per account/world and bounded to the configured Bilimora map extents and safe vertical/rotation ranges. Client checkpoints run at most every 45 seconds, on pause, manual Save Game, supported return-to-menu, and page exit; movement telemetry stays in memory and does not write each frame. A failed save leaves the live game responsive and displays retry status. New Game asks before replacing an existing save on the next successful checkpoint. Continue Game restores the last validated position and facing; corrupted/out-of-bounds saves recover at the map's configured road spawn.

The settings UI persists music and sound-effect volume values for the account, but this prototype currently has no music or sound-effect mixer/source; the master volume immediately controls the existing optional ambient synth.

Use the same-origin `/api/v1` client API base when deploying behind a reverse proxy; Vite proxies API paths to localhost:3000 in development. Set `VITE_API_BASE_URL` to the API's HTTPS base URL when the API has a separate origin, and include the frontend origin in `GAME_CLIENT_ORIGIN`. Configure the frontend host's Content Security Policy `img-src` to allow that API origin so uploaded avatars can load. Cookie authentication uses `SameSite=Lax`, so production frontend and API must be HTTPS and same-site (for example, sibling subdomains); unrelated sites are not supported.

## Database and operations

PostgreSQL 16 runs on host port 5432, persists data in the named `bilimora-postgres-data` volume, and has an internal health check. For an existing PostgreSQL server, set `DATABASE_URL` in `.env` and skip Compose. Prisma owns the world, user, profile, settings, game-state, refresh-session, and email-token schemas, migration history, and development world seed.

Useful database commands:

```sh
docker compose -f infrastructure/docker/compose.yaml logs -f postgres
docker compose -f infrastructure/docker/compose.yaml down
npm run db:migrate
npm run db:seed
npm run db:studio
```

`down` preserves the named database volume. Remove persistent data only when intentionally resetting a development database. Configure SMTP and a durable avatar volume for production as described below.

## Playable prototype and controls

After signing in, choose **New Game** or **Continue Game**. Move with **W/A/S/D**, run with **Shift**, jump with **Space**, drag the scene to orbit the follow camera, and scroll to zoom. **Escape** or the on-screen Pause button pauses; Escape resumes and the pause panel can save or return to the menu. Camera distance and height are adjustable in Settings.

The player uses a dynamic Rapier capsule, generated ground/road/building colliders, gravity, grounded jump control, and collision-safe camera placement. Character motion blends between the bundled GLB's idle, walking, running, jump, walk-jump (fall), and standing (landing) clips. A procedural character is shown if the model cannot load.

**Character asset:** `apps/game/public/models/robot-expressive.glb`, RobotExpressive by Tomás Laulhé (Quaternius), CC0 1.0. The model was sourced from the [Three.js GLTF examples](https://github.com/mrdoob/three.js/tree/dev/examples/models/gltf/RobotExpressive); upstream modifications by Don McCurdy are noted in `apps/game/public/models/README.md`. The asset is bundled locally and does not require an external model server.

## Bilimora map data

The playable map is a bounded central Bilimora / Bilimora Junction area, not a recreation of the entire city. Its configured OSM bounding box is west 72.963, south 20.763, east 72.975, north 20.771 (approximately 1.25 km by 0.9 km). The local tangent-plane coordinate system uses the configured OSM town origin at latitude 20.7671693, longitude 72.9693451; X is east, Z is south, Y is up, and game units are meters. Geographic and world bounds, spawn anchor, asset URL, and dataset version are maintained in `packages/game-config/src/index.ts`.

The checked-in source extract is `apps/game/data/osm/raw/bilimora-central.osm`, with source URL, retrieval date, bounds, dataset version, and license in its adjacent `source-manifest.json`. The generated client asset and metadata are `apps/game/public/maps/bilimora-central.geojson` and `bilimora-central.metadata.json`. The current extract contains 180 roads, 27 railway features, 30 building footprints, and 44 mapped landmarks. It contains no mapped green-area or water-body features, so none are fabricated. This extract has no named road features. OSM building height and floor-count tags are absent for all 30 footprints; their visual heights and floors are explicitly estimated from building category/configuration, not presented as surveyed measurements.

Regenerate from the saved extract without network access:

```sh
npm run map:generate -- --offline
```

To retrieve a fresh extract from the configured OpenStreetMap API bbox before regenerating, run:

```sh
npm run map:generate
```

The generator sanitizes retained OSM tags, clips complete source ways/polygons to configured geographic bounds, validates GeoJSON, checks referenced OSM nodes and building footprints, then writes the runtime GeoJSON, metadata and generated configuration counts. Roads and railways use runtime-generated, batched geometry; buildings are generated from their clipped mapped footprints. Static map data loads from the client asset directory rather than being transferred through the API. Map loading status/errors, region name, OSM attribution, and an opt-in layer/coordinate debug display are available in the game UI.

**Attribution and license:** © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The map credits are shown in-game. The OSM database extract and derived geographic database are subject to ODbL attribution and share-alike obligations; review the license before redistributing modified or combined map databases. Keep the source manifest and attribution with redistributed datasets.

Map coverage and styling remain intentionally limited: the extract is a small central slice; available building attributes are estimated; mapped green/water polygons are currently absent; pedestrian detail and building interiors are not represented. Map chunk streaming, NPCs, AI traffic, missions, multiplayer, inventory, and shops remain out of scope. Email link delivery requires the SMTP configuration above; avatars use local filesystem storage unless the deployment provides durable mounted storage.

## Phase 4 environment

The Phase 4 environment extends the real OSM footprint/road geometry without changing mapped coordinates. Buildings remain at their source footprints and receive deterministic architectural detail derived from OSM category/tag data where available. Residential, apartment, commercial, office, restaurant, warehouse, institutional and public building presentations use reusable facade palettes, windows, doors, parapets, balconies, shutters, awnings and shop labels. OSM height/floor tags are retained as source values; all missing dimensions remain explicitly estimated.

No real shop or building appearance is claimed as verified by source tags alone. The only business/organization names shown by the storefront system are names supplied by OSM (for example mapped facilities); generic signs such as “LOCAL RETAIL” are visibly marked and described as estimated visual content. Landmark labels use the current OSM name plus category. Their names and locations come from the checked-in OSM extract; they are not new surveys or architectural source data.

Roads receive classification-driven asphalt, inferred footpaths/curbs on suitable classes, and center dashes only on configured major road classes. Street furniture and vegetation are generated with deterministic hashes from mapped road/building locations. They use instanced meshes for repeated lights, poles, transformers, trunks and canopies. Placement checks keep generated objects outside building footprints and the reserved player spawn. The system includes streetlight, utility-pole and electrical-wire geometry; it does not add AI traffic.

Ambient audio is opt-in and browser-generated as low-volume filtered noise plus a low-frequency utility hum. It has no external audio download, uses the Web Audio API, and respects autoplay restrictions only after an explicit user action. Settings include a mute toggle and volume control. There are no licensed external 3D, texture or audio assets in Phase 4; procedural Three.js geometry and materials are used.

### Phase 4 performance baseline

The representative browser baseline is a desktop Chromium session at `127.0.0.1:4173` with the 281-feature Bilimora central extract, High quality, the Phase 2 Robotic GLB player, procedural building details, instanced roadside props and vegetation. Production builds complete successfully; the PlayableWorld chunk is approximately 816 KB gzip in the current build, and a further manual bundle split should be considered before expanding the full city. Use Low/Medium/High quality settings to adjust DPR and shadows. Environment geometry is generated once when map data loads, and repeated props use instanced meshes rather than per-object React state.

## Phase 6 interaction prototype

While playing, approach a contextual target and press **E**; prompts show the action name and Escape closes an open interaction before it pauses the game. The interaction registry uses spatial buckets, per-target range checks, enabled-state filtering and nearest-target selection, and checks at a low fixed interval rather than writing player position into React state every frame. Its detector supports optional line-of-sight callbacks; wall occlusion is not currently enabled in the world scene.

The prototype includes an information board, a dialogue demo character with structured choices, a bench interaction that explicitly reports that no sitting animation is available, a locked-door demo, one generic sample room with an animated/colliding door, and OSM-backed landmark inspection. Only the explicitly configured sample entrance is enterable; it is a gameplay prototype and not a real Bilimora building. The mapped Bilimora Junction name, category and coordinates come from the checked-in OSM extract; visitor and historical details are not asserted. Shops do not expose invented opening hours or business descriptions.

The metadata API is read-only and serves a startup-validated allowlist (it does not execute client-provided handlers or persist interaction data):

```text
GET /api/v1/world/interactions
GET /api/v1/world/interactions/:id
GET /api/v1/world/landmarks/:id
```

Malformed identifiers return a validation error; unknown or non-landmark IDs return not found. The API is covered by the server's global request rate limit. The current room is a small reusable sample, not a detailed interior; NPC AI, real shop interiors, seated animation, rewards, and wall-occlusion detection remain future work.
