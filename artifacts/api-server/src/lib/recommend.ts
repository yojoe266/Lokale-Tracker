import type { Outing, Plan, Preferences, Venue } from "@workspace/api-zod";

// Server-side mirror of the original client recommender. Inputs come from
// stored preferences and a server-side venue search, so every device that
// asks for the same (outing, round) pair sees the same plans.
export function generatePlans(
  outing: Pick<Outing, "id" | "timeSegment">,
  allPrefs: Preferences[],
  round: number,
  venues: Venue[],
): Plan[] {
  const vetoes = new Set(allPrefs.flatMap((p) => p.vetoIds));

  const dietaryRequirements = Array.from(
    new Set(allPrefs.flatMap((p) => p.dietary)),
  );

  let eligibleVenues = venues.filter((v) => !vetoes.has(v.id));

  const isMorning = outing.timeSegment.startsWith("Morning");
  const isAfternoon = outing.timeSegment.startsWith("Afternoon");
  const isEvening = outing.timeSegment.startsWith("Evening");

  eligibleVenues = eligibleVenues.filter((v) => {
    if (isMorning && !v.openingHours.morning) return false;
    if (isAfternoon && !v.openingHours.afternoon) return false;
    if (isEvening && !v.openingHours.evening) return false;
    return true;
  });

  // Dietary — only require matches when the venue advertises any dietary
  // tags. Missing data is permissive so we don't drop unlabeled options.
  if (dietaryRequirements.length > 0) {
    eligibleVenues = eligibleVenues.filter((v) => {
      if (v.type !== "food") return true;
      if (!v.dietary || v.dietary.length === 0) return true;
      return dietaryRequirements.every((req) => v.dietary.includes(req));
    });
  }

  // Price target = mode of submitted budgets.
  const budgets = allPrefs.map((p) => p.budget);
  let targetPrice: 1 | 2 | 3 = 2;
  if (budgets.length > 0) {
    const counts = [0, 0, 0, 0];
    budgets.forEach((b) => counts[b]!++);
    targetPrice = counts.indexOf(Math.max(...counts)) as 1 | 2 | 3;
  }

  eligibleVenues = eligibleVenues.filter(
    (v) => Math.abs(v.priceLevel - targetPrice) <= 1,
  );

  const vibeCounts: Record<string, number> = {};
  allPrefs
    .flatMap((p) => p.vibes)
    .forEach((v) => (vibeCounts[v] = (vibeCounts[v] ?? 0) + 1));

  const scoreVenue = (v: Venue) => {
    let score = 0;
    v.vibes.forEach((vibe) => {
      if (vibeCounts[vibe]) score += vibeCounts[vibe]!;
    });
    return score;
  };

  // Stable sort: highest score first, ties broken by venue id so the order
  // is deterministic across repeated server-side runs.
  const scoredVenues = eligibleVenues
    .map((v) => ({ v, score: scoreVenue(v) }))
    .sort((a, b) => (b.score - a.score) || a.v.id.localeCompare(b.v.id));

  const attractions = scoredVenues
    .filter((x) => x.v.type === "attraction")
    .map((x) => x.v);
  const foods = scoredVenues
    .filter((x) => x.v.type === "food")
    .map((x) => x.v);

  const desired = Math.min(3, attractions.length, foods.length);
  const plans: Plan[] = [];
  for (let i = 0; i < desired; i++) {
    plans.push({
      id: `plan_${outing.id}_r${round}_${i}`,
      outingId: outing.id,
      generationRound: round,
      attractionId: attractions[i]!.id,
      foodId: foods[i]!.id,
      accessibilityFlag: "confirmed",
    });
  }
  return plans;
}
