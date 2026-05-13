# [Project name]

_Replace the heading above with the project's name, and this line with one sentence describing what this app does for users._

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

_Populate as you build — short repo map plus pointers to the source-of-truth file for DB schema, API contracts, theme files, etc._

## Architecture decisions

_Populate as you build — non-obvious choices a reader couldn't infer from the code (3-5 bullets)._

## Product

_Describe the high-level user-facing capabilities of this app once they exist._

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- **Expo Router on RN-Web 0.21 + React DOM 19**: `<Link asChild>` wrapping a `Pressable` that uses a `StyleSheet.create` style triggers `TypeError: Failed to set an indexed property [0] on 'CSSStyleDeclaration'` from the Pressable's slot prop merging. Workaround: use `useRouter().push(...)` from a Pressable's `onPress` handler instead of `Link asChild`. Native (iOS/Android) is unaffected, but the web preview will white-screen.
- After code changes, the ErrorBoundary in the web preview can stay in its errored state across Fast Refresh. Restart the `artifacts/lokale: expo` workflow + load with a unique nonce query string (`/?n=xyz`) to verify a fix.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
