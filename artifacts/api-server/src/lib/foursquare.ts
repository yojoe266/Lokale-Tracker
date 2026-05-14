import type { Venue } from "@workspace/api-zod";

// Foursquare Places API (May 2025 release).
// Docs: https://docs.foursquare.com/developer/reference/places-api-overview
// Auth: `Authorization: Bearer <SERVICE_KEY>` and an `X-Places-Api-Version`
// header pinning the response shape.
const FSQ_BASE = "https://places-api.foursquare.com";
const FSQ_API_VERSION = "2025-06-17";

// Top-level Foursquare category IDs are unchanged from v3.
// Attractions: Arts & Entertainment (10000), Landmarks & Outdoors (16000),
// Sports & Recreation (18000) — covers museums, parks, monuments, zoos, etc.
const ATTRACTION_CATEGORIES = ["10000", "16000", "18000"];

// Food: Dining & Drinking (13000) — covers restaurants, cafés, bars.
const FOOD_CATEGORIES = ["13000"];

interface FsqGeocode {
  latitude?: number;
  longitude?: number;
}

interface FsqPlace {
  fsq_place_id?: string;
  name?: string;
  categories?: Array<{ id?: number | string; name?: string }>;
  location?: {
    address?: string;
    locality?: string;
    region?: string;
    formatted_address?: string;
    neighborhood?: string[];
  };
  latitude?: number;
  longitude?: number;
  geocodes?: { main?: FsqGeocode };
  price?: number; // 1–4
  description?: string;
  hours?: {
    display?: string;
    open_now?: boolean;
    regular?: Array<{ day?: number; open?: string; close?: string }>;
  };
  features?: {
    services?: { delivery?: boolean; takeout?: boolean };
    food_and_drink?: {
      restaurant?: { vegetarian?: boolean; vegan?: boolean };
    };
    accessibility?: {
      wheelchair_accessible?: boolean;
    };
  };
}

interface FsqSearchResponse {
  results?: FsqPlace[];
}

// /autocomplete returns mixed-type results (geo, place, address, …). We only
// look at the `geo` shape for location resolution.
interface FsqAutocompleteGeo {
  name?: string;
  center?: { latitude?: number; longitude?: number };
  cc?: string;
  country?: string;
}

interface FsqAutocompleteResult {
  type?: string;
  text?: { primary?: string; secondary?: string };
  geo?: FsqAutocompleteGeo;
  place?: FsqPlace;
}

interface FsqAutocompleteResponse {
  results?: FsqAutocompleteResult[];
}

function apiKey(): string {
  const key = process.env["FOURSQUARE_API_KEY"];
  if (!key) {
    throw new Error("FOURSQUARE_API_KEY is not set");
  }
  return key;
}

async function fsqFetch<T>(path: string, params: Record<string, string>): Promise<T> {
  const url = new URL(`${FSQ_BASE}${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url.toString(), {
    headers: {
      Authorization: `Bearer ${apiKey()}`,
      "X-Places-Api-Version": FSQ_API_VERSION,
      Accept: "application/json",
    },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Foursquare ${path} failed: ${res.status} ${body.slice(0, 200)}`);
  }
  return (await res.json()) as T;
}

const VIBE_BY_CATEGORY: Array<[RegExp, string[]]> = [
  [/park|garden|trail|outdoor/i, ["outdoors", "scenic", "casual"]],
  [/museum|gallery|library|monument|historic/i, ["quiet", "trendy"]],
  [/zoo|aquarium|amusement|theme park/i, ["lively", "family-friendly"]],
  [/observatory|planetarium|landmark|viewpoint/i, ["scenic", "quiet"]],
  [/coffee|café|cafe|tea/i, ["cozy", "casual"]],
  [/bakery|dessert|ice cream/i, ["cozy", "casual", "family-friendly"]],
  [/wine bar|cocktail|lounge/i, ["upscale", "trendy"]],
  [/pub|brewery|bar|nightlife/i, ["lively", "casual"]],
  [/restaurant|diner|bistro/i, ["casual"]],
  [/sport|gym|recreation|bowling/i, ["lively", "casual"]],
];

function vibesFor(categories: Array<{ name?: string }>): string[] {
  const set = new Set<string>();
  for (const c of categories) {
    if (!c.name) continue;
    for (const [re, vibes] of VIBE_BY_CATEGORY) {
      if (re.test(c.name)) vibes.forEach((v) => set.add(v));
    }
  }
  if (set.size === 0) set.add("casual");
  return Array.from(set);
}

// Foursquare price is 1–4. The app's recommender expects 1–3, so collapse 3
// and 4 together at the top end.
function priceLevelOf(p?: number): 1 | 2 | 3 {
  if (p == null) return 2;
  if (p <= 1) return 1;
  if (p === 2) return 2;
  return 3;
}

// Hours `regular` is a list of weekday entries with HHMM strings. We collapse
// across all weekdays into morning/afternoon/evening booleans the same way
// the recommender expects. Missing data is permissive (true) so we don't drop
// venues that simply lack hours metadata.
function openingHoursOf(hours?: FsqPlace["hours"]): {
  morning: boolean;
  afternoon: boolean;
  evening: boolean;
} {
  const regular = hours?.regular ?? [];
  if (regular.length === 0) {
    return { morning: true, afternoon: true, evening: true };
  }
  let morning = false;
  let afternoon = false;
  let evening = false;
  for (const r of regular) {
    const open = parseInt(r.open ?? "0000", 10);
    const close = parseInt(r.close ?? "2400", 10);
    const openH = Math.floor(open / 100);
    const closeH = close === 0 || close < open ? 24 : Math.floor(close / 100);
    if (openH < 12 && closeH > 8) morning = true;
    if (openH < 17 && closeH > 12) afternoon = true;
    if (openH < 24 && closeH > 17) evening = true;
  }
  return { morning, afternoon, evening };
}

function neighborhoodOf(loc?: FsqPlace["location"]): string {
  if (!loc) return "";
  if (loc.neighborhood && loc.neighborhood.length > 0) return loc.neighborhood[0]!;
  return loc.locality ?? loc.region ?? "";
}

function addressOf(loc?: FsqPlace["location"]): string {
  if (!loc) return "";
  return loc.formatted_address ?? loc.address ?? "";
}

function dietaryOf(p: FsqPlace, kind: "attraction" | "food"): string[] {
  if (kind !== "food") return [];
  const r = p.features?.food_and_drink?.restaurant;
  const out: string[] = [];
  if (r?.vegetarian) out.push("vegetarian");
  if (r?.vegan) out.push("vegan");
  return out;
}

function mapPlace(p: FsqPlace, kind: "attraction" | "food"): Venue | null {
  if (!p.fsq_place_id || !p.name) return null;
  const cats = p.categories ?? [];
  const wheelchair = p.features?.accessibility?.wheelchair_accessible ?? null;
  return {
    id: p.fsq_place_id,
    name: p.name,
    type: kind,
    categories: cats.map((c) => c.name ?? "").filter(Boolean),
    neighborhood: neighborhoodOf(p.location),
    address: addressOf(p.location),
    vibes: vibesFor(cats),
    priceLevel: priceLevelOf(p.price),
    accessibility: {
      wheelchair,
      stepFree: wheelchair,
      quietSpace: null,
    },
    openingHours: openingHoursOf(p.hours),
    dietary: dietaryOf(p, kind),
    description:
      p.description ??
      `${cats[0]?.name ?? kind} in ${neighborhoodOf(p.location) || "the area"}`,
  };
}

export async function resolveLocation(
  query: string,
): Promise<{ label: string; lat: number; lng: number } | null> {
  // /autocomplete with types=geo returns city/region/country candidates with a
  // canonical name and a center point — perfect for resolving free-text
  // "where are we meeting" inputs into coordinates we can search around.
  const data = await fsqFetch<FsqAutocompleteResponse>("/autocomplete", {
    query,
    types: "geo",
    limit: "1",
  });
  const first = data.results?.[0];
  const geo = first?.geo;
  const lat = geo?.center?.latitude;
  const lng = geo?.center?.longitude;
  if (!geo || lat == null || lng == null) return null;
  const label =
    geo.name ?? first?.text?.primary ?? first?.text?.secondary ?? query;
  return { label, lat, lng };
}

async function searchNearby(
  lat: number,
  lng: number,
  categories: string[],
  kind: "attraction" | "food",
): Promise<Venue[]> {
  const data = await fsqFetch<FsqSearchResponse>("/places/search", {
    ll: `${lat},${lng}`,
    fsq_category_ids: categories.join(","),
    radius: "5000",
    limit: "20",
    sort: "POPULARITY",
    fields:
      "fsq_place_id,name,categories,location,price,description,hours,features,latitude,longitude",
  });
  return (data.results ?? [])
    .map((p) => mapPlace(p, kind))
    .filter((v): v is Venue => v !== null);
}

export async function searchVenues(
  lat: number,
  lng: number,
): Promise<{ attractions: Venue[]; foods: Venue[] }> {
  const [attractions, foods] = await Promise.all([
    searchNearby(lat, lng, ATTRACTION_CATEGORIES, "attraction"),
    searchNearby(lat, lng, FOOD_CATEGORIES, "food"),
  ]);
  return { attractions, foods };
}
