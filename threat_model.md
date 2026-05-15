# Threat Model

## Project Overview

Lokale is a group-outing planner with an Expo Router client in `artifacts/lokale/` and a production-capable Express API in `artifacts/api-server/`. The client is untrusted and persists only device-local linkage state; shared outing state, participant records, preferences, votes, reactions, surveys, and generated plans are served from the API and PostgreSQL through `lib/db/`.

This scan treats the Expo app and the API as production-reachable. `artifacts/mockup-sandbox/`, Expo cache files, and build-only scripts are out of scope unless separately exposed in production.

## Assets

- **Outing state and membership** — outing IDs, join codes, participant records, host identity, generated plans, and reveal status. Compromise allows unauthorized access or control of group coordination.
- **Participant preference data** — dietary preferences, accessibility needs, travel constraints, vetoes, and must-do lists. This is sensitive personal preference data and should not be exposed outside the intended group.
- **Voting and reaction integrity** — votes, venue reactions, and survey responses. Tampering undermines trust in the selected plan and can misrepresent users' choices.
- **Operational secrets** — Geoapify API key and database credentials. Exposure would enable third-party API abuse or direct data compromise.

## Trust Boundaries

- **Client to API** — all `/api/*` requests cross from an untrusted device into the backend. The server must authenticate caller identity and authorize every read and write.
- **API to PostgreSQL** — the API has broad access to outing and participant data. Any authorization failure at the API layer exposes the full backing dataset for a targeted outing.
- **API to Geoapify** — `/api/places/*` causes server-side requests with a secret API key. Request parameters from users must not turn the service into a general-purpose proxy or leak operational details.
- **Public to participant to host** — the system has at least three privilege levels: anyone with no outing membership, a group participant, and the outing host. These boundaries must be enforced server-side rather than inferred from client state.
- **Dev/build to production runtime** — mockup sandbox, Expo caches, and local build scripts are normally non-production and should not drive vulnerability reports unless a deployment path makes them reachable.

## Scan Anchors

- Production entry points: `artifacts/lokale/app/**`, `artifacts/lokale/contexts/OutingsContext.tsx`, `artifacts/api-server/src/app.ts`, `artifacts/api-server/src/routes/**`.
- Highest-risk area: `artifacts/api-server/src/routes/outings.ts` plus `artifacts/api-server/src/lib/outing-store.ts`, because this is where authorization and full outing-state reads/writes happen.
- Public surfaces: `/api/healthz`, `/api/places/*`, `/api/outings`, `/api/outings/by-code/:code`, `/api/outings/:id`, `/api/outings/:id/join`.
- Privileged surfaces: host-only outing mutations that currently depend on caller identity, especially delete, participant removal, plan generation, and reveal.
- Usually dev-only and skipped unless proven reachable: `artifacts/mockup-sandbox/**`, `.expo/**`, build scripts under `artifacts/lokale/scripts/**`.

## Threat Categories

### Spoofing

The API must distinguish between unauthenticated callers, ordinary participants, and the host for a specific outing. Raw identifiers such as outing IDs, participant IDs, or host IDs must not be treated as proof of identity by themselves. Any endpoint that accepts a caller-controlled participant identifier or actor query parameter must bind that value to a real authenticated session or a cryptographically strong invitation token.

### Tampering

Participants must only be able to modify their own preferences, votes, reactions, and surveys, and host-only actions must be restricted to the actual host. Client-side knowledge of a participant ID or host ID is not a sufficient authorization control. The system must ensure every mutation is scoped to both the target outing and the authenticated caller's role in that outing.

### Information Disclosure

Full outing state includes participant identities, dietary and accessibility preferences, votes, reactions, survey answers, join codes, and host identity. The API must not return this data to arbitrary callers who merely know or can discover an outing identifier. Error responses should avoid leaking operational secrets or unnecessary backend details.

### Denial of Service

Public endpoints that hit external services or expensive generation logic can be abused for scraping or quota exhaustion if left unbounded. The service should prevent unauthenticated callers from triggering high-cost work or enumerating join codes at scale. Missing rate limiting matters here only where it materially enables enumeration, third-party quota burn, or service degradation.

### Elevation of Privilege

The host role is a stronger privilege boundary than ordinary participation. No user should be able to escalate from invitee to host by replaying or learning identifiers returned by the API. Server-side authorization must prevent IDOR-style reads/writes and ensure privileged operations cannot be invoked with attacker-supplied object references alone.
