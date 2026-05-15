import type { Venue } from "@workspace/api-zod";

// Geoapify Places + Geocoding API.
// Docs: https://apidocs.geoapify.com/docs/places/
// Auth: query string `apiKey=<KEY>`. Free tier: 3,000 requests/day.
const GEOAPIFY_BASE = "https://api.geoapify.com";

// Geoapify category taxonomy: https://apidocs.geoapify.com/docs/places/#categories
// Attractions: tourism (sights, attractions, museums, monuments), entertainment
// (zoo, aquarium, planetarium, theme park), leisure (park, garden), and
// national_park.
const ATTRACTION_CATEGORIES = [
  "tourism.sights",
  "tourism.attraction",
  "entertainment.museum",
  "entertainment.zoo",
  "entertainment.aquarium",
  "entertainment.planetarium",
  "leisure.park",
  "national_park",
];

// Food: catering top-level covers restaurant, cafe, bar, pub, fast_food, etc.
const FOOD_CATEGORIES = ["catering"];

interface GeoapifyFeature {
  properties?: {
    place_id?: string;
    name?: string;
    address_line1?: string;
    address_line2?: string;
    formatted?: string;
    street?: string;
    suburb?: string;
    district?: string;
    neighbourhood?: string;
    city?: string;
    state?: string;
    country?: string;
    country_code?: string;
    lat?: number;
    lon?: number;
    categories?: string[];
    datasource?: { raw?: Record<string, unknown> };
  };
}

interface GeoapifyFeatureCollection {
  features?: GeoapifyFeature[];
}

export const MISSING_KEY_MESSAGE =
  "GEOAPIFY_API_KEY is not set. Add it as a secret to enable venue search.";

export class GeoapifyConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GeoapifyConfigError";
  }
}

function apiKey(): string {
  const key = process.env["GEOAPIFY_API_KEY"];
  if (!key) {
    throw new GeoapifyConfigError(MISSING_KEY_MESSAGE);
  }
  return key;
}

async function geoapifyFetch<T>(
  path: string,
  params: Record<string, string>,
): Promise<T> {
  const url = new URL(`${GEOAPIFY_BASE}${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  url.searchParams.set("apiKey", apiKey());
  const res = await fetch(url.toString(), {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(
      `Geoapify ${path} failed: ${res.status} ${body.slice(0, 200)}`,
    );
  }
  return (await res.json()) as T;
}

// Vibe inference is keyword-driven against Geoapify's category strings (e.g.
// `catering.restaurant`, `entertainment.zoo`, `leisure.park`).
const VIBE_BY_CATEGORY: Array<[RegExp, string[]]> = [
  [/park|garden|trail|outdoor|national_park/i, ["outdoors", "scenic", "casual"]],
  [/museum|gallery|library|monument|sights|attraction/i, ["quiet", "trendy"]],
  [/zoo|aquarium|themepark|amusement/i, ["lively", "family-friendly"]],
  [/planetarium|viewpoint/i, ["scenic", "quiet"]],
  [/cafe|coffee|tea/i, ["cozy", "casual"]],
  [/bakery|ice_cream|dessert/i, ["cozy", "casual", "family-friendly"]],
  [/wine|cocktail|lounge/i, ["upscale", "trendy"]],
  [/pub|bar|biergarten|nightclub/i, ["lively", "casual"]],
  [/restaurant|food_court|fast_food/i, ["casual"]],
];

function vibesFor(categories: string[]): string[] {
  const set = new Set<string>();
  for (const c of categories) {
    for (const [re, vibes] of VIBE_BY_CATEGORY) {
      if (re.test(c)) vibes.forEach((v) => set.add(v));
    }
  }
  if (set.size === 0) set.add("casual");
  return Array.from(set);
}

// Geoapify doesn't surface a normalized price level on the free tier. The
// recommender expects 1–3, so we default to 2 ("unknown" middle bucket).
function priceLevelOf(): 1 | 2 | 3 {
  return 2;
}

// Geoapify's free places search doesn't return opening hours. Treat all three
// buckets as open by default so the requested time segment never starves plan
// generation of candidates.
function defaultOpeningHours() {
  return { morning: true, afternoon: true, evening: true };
}

function neighborhoodOf(p: GeoapifyFeature["properties"]): string {
  if (!p) return "";
  return (
    p.neighbourhood ?? p.suburb ?? p.district ?? p.city ?? p.state ?? ""
  );
}

function addressOf(p: GeoapifyFeature["properties"]): string {
  if (!p) return "";
  if (p.formatted) return p.formatted;
  const parts = [p.address_line1, p.address_line2].filter(Boolean);
  if (parts.length > 0) return parts.join(", ");
  return p.street ?? "";
}

// Pretty up Geoapify category strings ("catering.restaurant") into something
// human readable for the UI ("Restaurant").
function prettyCategory(c: string): string {
  const last = c.split(".").pop() ?? c;
  return last
    .split("_")
    .map((w) => (w.length === 0 ? w : w[0]!.toUpperCase() + w.slice(1)))
    .join(" ");
}

function mapFeature(
  f: GeoapifyFeature,
  kind: "attraction" | "food",
): Venue | null {
  const p = f.properties;
  if (!p?.place_id || !p.name) return null;
  const cats = p.categories ?? [];
  // Geoapify exposes accessibility as category tags like `wheelchair` /
  // `wheelchair.yes` / `wheelchair.limited` / `wheelchair.no`.
  let wheelchair = false;
  if (cats.some((c) => c === "wheelchair" || c === "wheelchair.yes")) {
    wheelchair = true;
  }
  // Strip the accessibility/utility tags out of the user-facing category list.
  const displayCats = cats.filter(
    (c) => !c.startsWith("wheelchair") && c !== "yes",
  );
  return {
    id: p.place_id,
    name: p.name,
    type: kind,
    categories: displayCats.map(prettyCategory),
    neighborhood: neighborhoodOf(p),
    address: addressOf(p),
    vibes: vibesFor(cats),
    priceLevel: priceLevelOf(),
    accessibility: {
      wheelchair,
      stepFree: wheelchair,
      quietSpace: null,
    },
    openingHours: defaultOpeningHours(),
    dietary: [],
    description: `${prettyCategory(displayCats[0] ?? kind)} in ${
      neighborhoodOf(p) || "the area"
    }`,
  };
}

export async function resolveLocation(
  query: string,
): Promise<{ label: string; lat: number; lng: number } | null> {
  const data = await geoapifyFetch<GeoapifyFeatureCollection>(
    "/v1/geocode/search",
    { text: query, limit: "1", format: "geojson" },
  );
  const first = data.features?.[0]?.properties;
  if (!first || first.lat == null || first.lon == null) return null;
  const label =
    first.formatted ??
    first.city ??
    first.state ??
    first.country ??
    query;
  return { label, lat: first.lat, lng: first.lon };
}

const SEARCH_RADIUS_M = 5000;

async function searchNearby(
  lat: number,
  lng: number,
  categories: string[],
  kind: "attraction" | "food",
): Promise<Venue[]> {
  const data = await geoapifyFetch<GeoapifyFeatureCollection>("/v2/places", {
    categories: categories.join(","),
    // Geoapify circle filter expects `circle:lon,lat,radiusMeters`.
    filter: `circle:${lng},${lat},${SEARCH_RADIUS_M}`,
    bias: `proximity:${lng},${lat}`,
    limit: "20",
  });
  return (data.features ?? [])
    .map((f) => mapFeature(f, kind))
    .filter((v): v is Venue => v !== null);
}

// In-memory TTL cache for the (slow, network-bound, quota-limited) Geoapify
// venue search. Keyed by location rounded to ~110m precision plus the
// (currently fixed) category set, so two regenerations of the same outing
// served back-to-back skip the network entirely. The cache is process-local;
// a server restart starts cold.
const VENUE_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const VENUE_CACHE_MAX_ENTRIES = 200;
const VENUE_CACHE_PRECISION = 3;

interface VenueCacheEntry {
  expiresAt: number;
  value: { attractions: Venue[]; foods: Venue[] };
}

const venueCache = new Map<string, VenueCacheEntry>();

interface CacheLogger {
  info: (obj: object, msg?: string) => void;
}

function venueCacheKey(lat: number, lng: number): string {
  const rLat = lat.toFixed(VENUE_CACHE_PRECISION);
  const rLng = lng.toFixed(VENUE_CACHE_PRECISION);
  const cats = `${ATTRACTION_CATEGORIES.join(",")}|${FOOD_CATEGORIES.join(",")}`;
  // Radius is part of the key so a future change to SEARCH_RADIUS_M
  // (or per-call radii, if we ever add them) doesn't silently serve
  // stale entries from a different search footprint.
  return `${rLat},${rLng}:r${SEARCH_RADIUS_M}:${cats}`;
}

export async function searchVenues(
  lat: number,
  lng: number,
  log?: CacheLogger,
): Promise<{ attractions: Venue[]; foods: Venue[] }> {
  const key = venueCacheKey(lat, lng);
  const now = Date.now();
  const hit = venueCache.get(key);
  if (hit && hit.expiresAt > now) {
    // Re-insert to keep insertion-order LRU semantics: the most recently
    // used key sits at the tail and the oldest gets evicted first.
    venueCache.delete(key);
    venueCache.set(key, hit);
    log?.info(
      { cache: "venues", event: "hit", key, size: venueCache.size },
      "geoapify cache hit",
    );
    return hit.value;
  }
  if (hit) venueCache.delete(key);
  log?.info(
    { cache: "venues", event: "miss", key, size: venueCache.size },
    "geoapify cache miss",
  );
  const [attractions, foods] = await Promise.all([
    searchNearby(lat, lng, ATTRACTION_CATEGORIES, "attraction"),
    searchNearby(lat, lng, FOOD_CATEGORIES, "food"),
  ]);
  const value = { attractions, foods };
  venueCache.set(key, { value, expiresAt: now + VENUE_CACHE_TTL_MS });
  while (venueCache.size > VENUE_CACHE_MAX_ENTRIES) {
    const oldest = venueCache.keys().next().value;
    if (oldest === undefined) break;
    venueCache.delete(oldest);
  }
  return value;
}
