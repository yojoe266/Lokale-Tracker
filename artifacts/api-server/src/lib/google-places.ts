import type { Venue } from "@workspace/api-zod";

const PLACES_BASE = "https://places.googleapis.com/v1";

const ATTRACTION_TYPES = [
  "tourist_attraction",
  "museum",
  "art_gallery",
  "park",
  "amusement_park",
  "zoo",
  "aquarium",
  "botanical_garden",
  "garden",
  "monument",
  "observation_deck",
  "planetarium",
  "hiking_area",
  "national_park",
];

const FOOD_TYPES = [
  "restaurant",
  "cafe",
  "bakery",
  "bar",
  "ice_cream_shop",
  "coffee_shop",
  "wine_bar",
  "brewery",
];

const VENUE_FIELD_MASK = [
  "places.id",
  "places.displayName",
  "places.formattedAddress",
  "places.shortFormattedAddress",
  "places.types",
  "places.primaryType",
  "places.priceLevel",
  "places.editorialSummary",
  "places.regularOpeningHours.periods",
  "places.accessibilityOptions",
  "places.servesVegetarianFood",
  "places.servesBrunch",
  "places.servesDinner",
  "places.servesLunch",
  "places.servesBreakfast",
  "places.location",
].join(",");

interface RawPlace {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  shortFormattedAddress?: string;
  types?: string[];
  primaryType?: string;
  priceLevel?: string;
  editorialSummary?: { text?: string };
  regularOpeningHours?: {
    periods?: Array<{
      open?: { day?: number; hour?: number; minute?: number };
      close?: { day?: number; hour?: number; minute?: number };
    }>;
  };
  accessibilityOptions?: {
    wheelchairAccessibleEntrance?: boolean;
    wheelchairAccessibleParking?: boolean;
    wheelchairAccessibleRestroom?: boolean;
    wheelchairAccessibleSeating?: boolean;
  };
  servesVegetarianFood?: boolean;
  location?: { latitude?: number; longitude?: number };
}

const VIBE_MAP: Record<string, string[]> = {
  park: ["outdoors", "scenic", "casual"],
  hiking_area: ["outdoors", "scenic"],
  national_park: ["outdoors", "scenic"],
  garden: ["outdoors", "scenic", "quiet"],
  botanical_garden: ["outdoors", "scenic", "quiet"],
  museum: ["quiet", "trendy"],
  art_gallery: ["quiet", "trendy"],
  monument: ["scenic", "quiet"],
  observation_deck: ["scenic", "trendy"],
  planetarium: ["quiet", "family-friendly"],
  amusement_park: ["lively", "family-friendly"],
  zoo: ["lively", "family-friendly", "outdoors"],
  aquarium: ["lively", "family-friendly"],
  tourist_attraction: ["trendy", "lively"],
  restaurant: ["casual"],
  cafe: ["cozy", "casual"],
  coffee_shop: ["cozy", "casual"],
  bakery: ["cozy", "casual"],
  bar: ["lively", "trendy"],
  wine_bar: ["upscale", "trendy"],
  brewery: ["lively", "casual"],
  ice_cream_shop: ["casual", "family-friendly"],
};

function vibesFor(types: string[], primary?: string): string[] {
  const set = new Set<string>();
  if (primary) (VIBE_MAP[primary] ?? []).forEach((v) => set.add(v));
  for (const t of types) (VIBE_MAP[t] ?? []).forEach((v) => set.add(v));
  if (set.size === 0) set.add("casual");
  return Array.from(set);
}

function priceLevelOf(p?: string): 1 | 2 | 3 {
  switch (p) {
    case "PRICE_LEVEL_FREE":
    case "PRICE_LEVEL_INEXPENSIVE":
      return 1;
    case "PRICE_LEVEL_EXPENSIVE":
    case "PRICE_LEVEL_VERY_EXPENSIVE":
      return 3;
    default:
      return 2;
  }
}

// Collapse Google opening period list into morning/afternoon/evening booleans.
// Missing data is treated as permissive (true) so we don't filter out venues
// that simply lack hours metadata.
function openingHoursOf(
  periods?: RawPlace["regularOpeningHours"] extends infer T
    ? T extends { periods?: infer P }
      ? P
      : never
    : never,
): { morning: boolean; afternoon: boolean; evening: boolean } {
  if (!periods || periods.length === 0) {
    return { morning: true, afternoon: true, evening: true };
  }
  let morning = false;
  let afternoon = false;
  let evening = false;
  for (const period of periods) {
    const openHour = period.open?.hour ?? 0;
    // Some 24/7 venues omit the close field — treat as 24h.
    const closeHour = period.close?.hour ?? 24;
    const span = closeHour > openHour ? [openHour, closeHour] : [openHour, 24];
    if (span[0] < 12 && span[1] > 8) morning = true;
    if (span[0] < 17 && span[1] > 12) afternoon = true;
    if (span[0] < 24 && span[1] > 17) evening = true;
  }
  return { morning, afternoon, evening };
}

function dietaryOf(p: RawPlace, kind: "attraction" | "food"): string[] {
  if (kind !== "food") return [];
  const out: string[] = [];
  if (p.servesVegetarianFood) out.push("vegetarian");
  return out;
}

function neighborhoodOf(formatted?: string, short?: string): string {
  if (short) return short;
  if (!formatted) return "";
  // First comma-delimited chunk is usually the street; second is the area.
  const parts = formatted.split(",").map((s) => s.trim());
  return parts[1] ?? parts[0] ?? "";
}

function mapPlace(p: RawPlace, kind: "attraction" | "food"): Venue | null {
  if (!p.id || !p.displayName?.text) return null;
  const types = p.types ?? [];
  const acc = p.accessibilityOptions ?? {};
  const wheelchair =
    acc.wheelchairAccessibleEntrance ??
    acc.wheelchairAccessibleParking ??
    acc.wheelchairAccessibleRestroom ??
    acc.wheelchairAccessibleSeating ??
    null;
  return {
    id: p.id,
    name: p.displayName.text,
    type: kind,
    categories: types,
    neighborhood: neighborhoodOf(p.formattedAddress, p.shortFormattedAddress),
    address: p.formattedAddress ?? "",
    vibes: vibesFor(types, p.primaryType),
    priceLevel: priceLevelOf(p.priceLevel),
    accessibility: {
      wheelchair,
      stepFree: wheelchair,
      quietSpace: null,
    },
    openingHours: openingHoursOf(p.regularOpeningHours?.periods),
    dietary: dietaryOf(p, kind),
    description:
      p.editorialSummary?.text ??
      `${(p.primaryType ?? types[0] ?? kind).replace(/_/g, " ")} in ${neighborhoodOf(p.formattedAddress, p.shortFormattedAddress) || "the area"}`,
  };
}

function apiKey(): string {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) throw new Error("GOOGLE_PLACES_API_KEY is not set");
  return key;
}

export async function resolveLocation(
  query: string,
): Promise<{ label: string; lat: number; lng: number } | null> {
  const res = await fetch(`${PLACES_BASE}/places:searchText`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey(),
      "X-Goog-FieldMask":
        "places.id,places.formattedAddress,places.location,places.displayName",
    },
    body: JSON.stringify({ textQuery: query, pageSize: 1 }),
  });
  if (!res.ok) {
    throw new Error(`Places searchText failed: ${res.status}`);
  }
  const data = (await res.json()) as { places?: RawPlace[] };
  const first = data.places?.[0];
  const lat = first?.location?.latitude;
  const lng = first?.location?.longitude;
  // Use explicit null checks so a valid coordinate of 0 (equator/prime
  // meridian) is not treated as missing.
  if (!first || lat == null || lng == null) return null;
  return {
    label: first.formattedAddress ?? first.displayName?.text ?? query,
    lat,
    lng,
  };
}

async function searchNearby(
  lat: number,
  lng: number,
  includedTypes: string[],
  kind: "attraction" | "food",
): Promise<Venue[]> {
  const res = await fetch(`${PLACES_BASE}/places:searchNearby`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey(),
      "X-Goog-FieldMask": VENUE_FIELD_MASK,
    },
    body: JSON.stringify({
      includedTypes,
      maxResultCount: 15,
      locationRestriction: {
        circle: {
          center: { latitude: lat, longitude: lng },
          radius: 5000,
        },
      },
    }),
  });
  if (!res.ok) {
    throw new Error(`Places searchNearby failed: ${res.status}`);
  }
  const data = (await res.json()) as { places?: RawPlace[] };
  const places = data.places ?? [];
  return places
    .map((p) => mapPlace(p, kind))
    .filter((v): v is Venue => v !== null);
}

export async function searchVenues(
  lat: number,
  lng: number,
): Promise<{ attractions: Venue[]; foods: Venue[] }> {
  const [attractions, foods] = await Promise.all([
    searchNearby(lat, lng, ATTRACTION_TYPES, "attraction"),
    searchNearby(lat, lng, FOOD_TYPES, "food"),
  ]);
  return { attractions, foods };
}
