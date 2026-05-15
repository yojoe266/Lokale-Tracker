# Lokale

Lokale is a group-outing planner. A host creates an outing, invitees submit their preferences, the app generates plan options from a venue dataset, the group votes, and the host reveals the winning plan.

The product lives as an Expo Router app (mobile and web). It is frontend-only by design today: outings, participants, preferences, plans, votes, reactions, and surveys are persisted to device storage, and plans are generated from a mock venue dataset. An Express API server and PostgreSQL setup are scaffolded in the repo as a placeholder for future backend work, but the mobile app does not call into them yet.

The repo is a pnpm monorepo with shared TypeScript libraries and an OpenAPI-driven client/server contract ready for when the API is wired up.

## Features

- Host an outing and invite friends via shareable links
- Collect budget, vibes, dietary, accessibility, and travel preferences from each participant
- Generate plan options from a venue dataset
- Vote and react on proposed plans
- Host-revealed winning plan with a follow-up "did you go?" survey

## Tech stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Mobile/web client: Expo (Expo Router), React Native + React Native Web, React 19
- API: Express 5, Pino logging
- Database: PostgreSQL with Drizzle ORM
- Validation: Zod (`zod/v4`) and `drizzle-zod`
- API contract: OpenAPI spec with Orval-generated React Query hooks and Zod schemas
- Build: esbuild (CJS bundle for the API)

## Repository structure

```
artifacts/        Deployable applications
  lokale/         Expo Router app (mobile + web), the main product
  api-server/     Placeholder Express API server (not used by the mobile app yet)
  mockup-sandbox/ Internal design/mockup canvas
lib/              Shared libraries (API spec, generated clients, db schema, etc.)
scripts/          Repo-level utility scripts
pnpm-workspace.yaml
tsconfig.base.json
tsconfig.json
package.json
```

See `replit.md` for more detail on where things live inside the Lokale app.

## Prerequisites

- Node.js 24
- pnpm (this repo enforces pnpm; npm/yarn are blocked by `preinstall`)
- A PostgreSQL database reachable via `DATABASE_URL`

## Setup

```sh
pnpm install
```

## Environment variables

- `DATABASE_URL` — Postgres connection string used by the API and Drizzle tooling

## Running the apps

- Run the API server (port 5000):

  ```sh
  pnpm --filter @workspace/api-server run dev
  ```

- Run the Expo app (mobile + web):

  ```sh
  pnpm --filter @workspace/lokale run dev
  ```

## Common scripts

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)

## License

This project is licensed under the MIT License. See [LICENSE](./LICENSE) for the full license text.
