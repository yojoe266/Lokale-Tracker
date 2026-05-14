# Lokale

A frontend-only Expo group-outing planner: a host creates an outing, invitees submit preferences, the app generates plan options from a mock venue dataset, the group votes, and the host reveals the winner.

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

- `artifacts/lokale/` — the only product artifact (Expo Router app)
- `artifacts/lokale/constants/tokens.json` — Garden Party brand kit design tokens (source of truth)
- `artifacts/lokale/constants/colors.ts` — derives the legacy `colors.*` shape from `tokens.json`; consumed via `useColors()`
- `artifacts/lokale/lib/theme.ts` — `C` (colors), `S` (spacing), `R` (radii), `Fonts`, and `typeStyle()` helpers, all sourced from `tokens.json`
- `artifacts/lokale/contexts/OutingsContext.tsx` — single source of state, persisted via AsyncStorage
- `artifacts/lokale/data/venues.ts` — mock venue dataset
- `artifacts/lokale/lib/recommend.ts` — plan generation against mock venues
- `artifacts/api-server/` — placeholder API artifact (not used by the mobile app yet)

## Architecture decisions

- Frontend-only by design. AsyncStorage holds outings, participants, preferences, plans, votes, reactions, and surveys; there is no backend call path.
- `Text.defaultProps.style` is set globally in `app/_layout.tsx` to DM Sans 400 so unstyled `<Text>` matches the brand.
- Brand visuals follow the Garden Party kit: cards use hairline borders (no drop shadows), buttons use radius 10 (not pill), copy is sentence case, and DM Serif Display is reserved for hero moments (the Lokale wordmark, results headline, invite headline).

## Product

A small group of friends plans an outing together: the host creates it and invites people via shareable links; everyone submits budget, vibes, dietary, accessibility, and travel preferences; the host generates plan options from the mock venue list; the group votes and reacts; the host reveals the winning plan; the group reports back whether they actually went.

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Brand kit

- Tokens live in `artifacts/lokale/constants/tokens.json` (Garden Party). Always read colors/spacing/radii from `lib/theme.ts` (`C`, `S`, `R`) or via `useColors()`. Do not hard-code hex values.
- Fonts loaded in `app/_layout.tsx`: `DMSans_400Regular`, `DMSans_500Medium`, `DMSans_600SemiBold`, `DMSerifDisplay_400Regular`. Reference these family names directly in `fontFamily`.
- Rules: cards = hairline border on Cream over Paper, no shadows; buttons = radius 10; chips/pills = radius 999; sentence case copy (no exclamation marks, no Title Case); ALL CAPS only for the overline style with `letterSpacing: 0.88`; DM Serif Display only on hero text.

## Gotchas

- **Expo Router on RN-Web 0.21 + React DOM 19**: `<Link asChild>` wrapping a `Pressable` that uses a `StyleSheet.create` style triggers `TypeError: Failed to set an indexed property [0] on 'CSSStyleDeclaration'` from the Pressable's slot prop merging. Workaround: use `useRouter().push(...)` from a Pressable's `onPress` handler instead of `Link asChild`. Native (iOS/Android) is unaffected, but the web preview will white-screen.
- After code changes, the ErrorBoundary in the web preview can stay in its errored state across Fast Refresh. Restart the `artifacts/lokale: expo` workflow + load with a unique nonce query string (`/?n=xyz`) to verify a fix.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
