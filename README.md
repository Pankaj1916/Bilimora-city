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

The client places a small configured set of vehicles beside a nearby mapped drivable road: a compact hatchback, family sedan, commuter motorcycle, and auto-rickshaw. Models are original procedural Three.js geometry with generic, unbranded materials; no third-party vehicle model or audio assets are included. Local driving uses a dynamic Rapier chassis with catalog-configured mass, bounded raycast spring/damper suspension, speed-sensitive steering, braking/reverse, motorcycle upright assistance, collision health, and ground/bounds/obstruction checks. It does not use separate colliding wheel spheres in addition to the ray suspension. Approach a vehicle and press **E** to enter; use **W/S**, **A/D**, **Space**, **C**, and **H** to drive, steer, handbrake, change follow/driver camera, and toggle headlights. **V** sounds the synthesized horn. The HUD shows km/h, drive mode, health, lights, handbrake, and controls. Engine, brake, and horn audio are synthesized with Web Audio after entering a vehicle and can be muted in the HUD.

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

Game saves are upserted per account/world and bounded to the configured Bilimora map extents and safe vertical/rotation ranges. Client checkpoints run at most every 45 seconds, on pause, manual Save journey, supported return-to-menu, and page exit; movement telemetry stays in memory and does not write each frame. A failed save leaves the live game responsive and displays retry status. Begin exploring asks before replacing an existing save on the next successful checkpoint. Continue your visit restores the last validated position and facing; corrupted/out-of-bounds saves recover at the map's configured road spawn.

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

After signing in, choose **Begin exploring** or **Continue your visit**. Walk with **W/A/S/D**, hurry with **Shift**, jump with **Space**, drag the scene to orbit the follow camera, and scroll to zoom. **Escape** or the on-screen Pause walk button pauses; Escape resumes and the pause panel can save or return to the menu. Camera distance and height are adjustable in Settings.

The player uses a dynamic Rapier capsule, mapped road/building colliders, gravity, grounded jump control, and collision-safe camera placement. An original procedural city explorer replaces the stock robot avatar; its walk/run motion is animated locally and requires no third-party character asset.

## Bilimora map data

The playable region is a real OpenStreetMap extract around Bilimora Junction and the surrounding town, not a complete municipal-boundary survey. Its configured OSM bounding box is west 72.944, south 20.744, east 72.994, north 20.790 (approximately 5.2 km by 5.1 km). The local tangent-plane coordinate system uses the mapped railway-junction origin at latitude 20.7671693, longitude 72.9693451; X is east, Z is south, Y is up, and game units are meters. The in-game coordinate readout is converted back to latitude/longitude.

The checked-in source extract is `apps/game/data/osm/raw/bilimora-central.osm`, with source URL, retrieval date, bounds, dataset version, and license in its adjacent `source-manifest.json`. The generated client asset and metadata are `apps/game/public/maps/bilimora-central.geojson` and `bilimora-central.metadata.json`. The current extract contains 724 road features, 92 railway features, 45 building footprints, 17 mapped water features, and 83 landmarks. OSM has no mapped green-area polygons or building height/floor tags in this extract; none are invented or presented as surveyed facts. Unnamed buildings do not get fake business signs.

No terrain elevation raster is included with this extract, so the ground currently uses a level base surface rather than surveyed relief; do not treat its height as measured Bilimora elevation.

Regenerate from the saved extract without network access:

```sh
npm run map:generate -- --offline
```

To retrieve a fresh extract from the configured OpenStreetMap API bbox before regenerating, run:

```sh
npm run map:generate
```

The generator sanitizes retained OSM tags, clips complete source ways/polygons to configured geographic bounds, validates GeoJSON, checks referenced OSM nodes and building footprints, then writes the runtime GeoJSON, metadata and generated configuration counts. Roads and railways use runtime-generated, batched geometry; buildings are generated from their clipped mapped footprints. Static map data loads from the client asset directory rather than being transferred through the API. Map loading status/errors, region name, OSM attribution, and an opt-in layer/coordinate debug display are available in the game UI.

### Playable map and vehicle collision baseline

The map uses the shared OSM-to-world coordinate conversion for the player, road/building geometry, and vehicle placement. Road ribbons, intersections, sidewalks, and curbs have fixed Rapier collision geometry; lane markings remain visual-only. Buildings are extruded from their mapped footprints and have collision geometry. The configured initial spawn is on a mapped drivable road near a denser cluster of the extract's actual buildings, rather than at the comparatively empty railway-junction origin. Vehicle placement is raised only to chassis ground-clearance height and rejects building-footprint or vehicle overlap. Saved vehicle positions are restored only within one suspension travel of their grounded height; stale airborne positions are replaced with a safe road spawn.

Water polygons and waterway ribbons share one batch only after their unused UV attributes are normalized; mismatched geometry attributes otherwise cause Three.js to abort scene rendering. The rendering error screen distinguishes a scene failure from unavailable WebGL, and development builds show the caught error message.

Vehicle suspension applies bounded spring/damper forces only for wheels with a ground hit, while the chassis uses the configured vehicle mass. The explicit `onFoot`, `enteringVehicle`, `driving`, and `exitingVehicle` states prevent both movement controllers from owning motion at once. Entry consumes the same E-key event used to enter; exit is refused above the low-speed threshold or when no clear nearby exit position is available. These are local prototype physics and are not a full tire simulation or server-authoritative driving model.

**Attribution and license:** © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The map credits are shown in-game. The OSM database extract and derived geographic database are subject to ODbL attribution and share-alike obligations; review the license before redistributing modified or combined map databases. Keep the source manifest and attribution with redistributed datasets.

Map coverage remains a bounded OSM extract rather than a complete municipal-boundary survey. The current data has no mapped green-area polygons or building height/floor values, so those facts are not invented. Pedestrian detail and building interiors are not represented. Map chunk streaming, NPCs, AI traffic, multiplayer, and inventory remain out of scope. Email link delivery requires the SMTP configuration above; avatars use local filesystem storage unless the deployment provides durable mounted storage.

## Phase 4 environment

The Phase 4 environment extends the real OSM footprint/road geometry without changing mapped coordinates. Buildings remain at their source footprints and receive deterministic architectural detail derived from OSM category/tag data where available. Residential, apartment, commercial, office, restaurant, warehouse, institutional and public building presentations use reusable facade palettes, windows, doors, parapets, balconies, shutters, awnings and shop labels. OSM height/floor tags are retained as source values; all missing dimensions remain explicitly estimated.

Business storefront signs are shown only when a building has a name in OSM; unnamed buildings never receive invented shop labels. Landmark labels use names and locations from the checked-in OSM extract; they are not new surveys or architectural source data.

Roads receive classification-driven asphalt, inferred footpaths/curbs on suitable classes, and center dashes only on configured major road classes. Street furniture and vegetation are generated with deterministic hashes from mapped road/building locations. They use instanced meshes for repeated lights, poles, transformers, trunks and canopies. Placement checks keep generated objects outside building footprints and the reserved player spawn. The system includes streetlight, utility-pole and electrical-wire geometry; it does not add AI traffic.

Ambient audio is opt-in and browser-generated as low-volume filtered noise plus a low-frequency utility hum. It has no external audio download, uses the Web Audio API, and respects autoplay restrictions only after an explicit user action. Settings include a mute toggle and volume control. There are no licensed external 3D, texture or audio assets in Phase 4; procedural Three.js geometry and materials are used.

### Phase 4 performance baseline

The current production build uses the 724-road-feature Bilimora extract and the original procedural explorer character. In the verified build, the PlayableWorld JavaScript chunk is approximately 2.28 MB (830 KB gzip); consider further code splitting before expanding the playable region. Use Low/Medium/High quality settings to adjust DPR and shadows. Environment geometry is generated once when map data loads, and repeated props use instanced meshes rather than per-object React state. The local preview used for this repair opens at the sign-in screen, so the complete walk/drive interaction still needs manual verification in an authenticated game session.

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

## Phase 8 mission and quest system

The mission catalog is structured, Zod-validated data shared by the client and server. Six sample missions use the configured OpenStreetMap Bilimora Junction, GSRTC bus depot, and JJ Maheta High School locations; the field-guide pickup and mission board are explicitly gameplay-demo props. The quest chain includes exploration, landmark inspection, car entry and a vehicle checkpoint, a demo parcel delivery, a multi-stop city tour, prerequisites, and a follow-up unlock. Mission definitions do not execute code from content.

While exploring, use the **Field guide** button or press **J** to open local stories and objectives. The nearby **Mission board (demo)** interaction opens the same guide. It lists available/locked, active, completed, and failed stories; it shows objective state and rewards, accepts eligible stories, tracks one active objective, and abandons eligible entries. The HUD tracker shows the current objective and destination distance, and a single objective marker is rendered in the world. Progress and the tracked story are fetched from the authenticated account after refresh. Location, interaction, vehicle-entry, and vehicle-checkpoint events are sent only when the corresponding configured objective is active; the client does not submit XP or a completed-mission claim.

Authenticated mission endpoints:

| Method | Endpoint                               | Purpose                                                  |
| ------ | -------------------------------------- | -------------------------------------------------------- |
| `GET`  | `/api/v1/missions`                     | List mission definitions and the player's unlock state   |
| `GET`  | `/api/v1/missions/:id`                 | Read one mission definition and status                   |
| `GET`  | `/api/v1/player/missions`              | Restore the player's mission history and active progress |
| `GET`  | `/api/v1/player/missions/:id`          | Read the player's latest attempt for a mission           |
| `GET`  | `/api/v1/player/progression`           | Read XP, level, next-level XP, and completed count       |
| `POST` | `/api/v1/player/missions/:id/accept`   | Accept after server prerequisite and level checks        |
| `POST` | `/api/v1/player/missions/:id/abandon`  | Abandon an active mission when its definition permits    |
| `POST` | `/api/v1/player/missions/:id/track`    | Persist the single currently tracked mission             |
| `POST` | `/api/v1/player/missions/:id/events`   | Submit a deduplicated gameplay event for validation      |
| `POST` | `/api/v1/player/missions/:id/complete` | Complete only after all server-persisted objectives pass |

The `20270101010000_mission_progression` Prisma migration adds mission definitions, per-attempt player progress, reward definitions/history, and unique gameplay-event receipts. Rewards are loaded from server-owned seeded rows and granted with the mission status change inside a serializable transaction; per-attempt unique constraints prevent duplicate XP, and the existing `PlayerGameState` XP/level fields are updated atomically. XP thresholds are shared configuration (100 XP for level 2, then 200 XP for level 3, increasing by 100 per level). Run `npm run db:migrate` and `npm run db:seed` after updating.

Objective progress is sequential and event receipts make retries idempotent. The API matches event type, objective ID, configured target and proximity against the authenticated player's saved Bilimora position; driving checkpoints additionally require a configured vehicle with a persisted position at the checkpoint. The client saves a meaningful position/vehicle checkpoint before reporting an event; it does not send rewards or arbitrary progress amounts. This browser prototype still has client-simulated movement and client-originated position saves, not server-authoritative physics or cryptographically attested movement. Proximity checks and authenticated identity prevent blind completion/reward claims, but do not provide a full anti-cheat guarantee against a modified client.

The objective registry currently handles location arrival, configured interactions/landmark inspection, building entry, mission-scoped collect/deliver events, entering an allowed vehicle, vehicle checkpoints, and prerequisite-mission completion. Collection is scoped to the mission and does not add general player inventory. Mission boards and the pickup parcel are labeled demo content; no real shop, organization, business, or NPC provider is fabricated. Timed expiration, a general inventory, NPC AI, multiplayer synchronization, currency, and complex mission-specific loops remain out of scope.
