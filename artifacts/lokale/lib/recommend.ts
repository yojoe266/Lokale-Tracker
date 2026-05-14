import { Outing, Preferences, Plan, Venue } from "../types";

export function generatePlans(
  outing: Outing,
  allPrefs: Preferences[],
  round: number,
  venues: Venue[],
): Plan[] {
  // 1. Hard filters
  const vetoes = new Set(allPrefs.flatMap((p) => p.vetoIds));

  const dietaryRequirements = Array.from(
    new Set(allPrefs.flatMap((p) => p.dietary)),
  );

  // Filter venues
  let eligibleVenues = venues.filter((v) => !vetoes.has(v.id));

  // Time segment
  const isMorning = outing.timeSegment.startsWith("Morning");
  const isAfternoon = outing.timeSegment.startsWith("Afternoon");
  const isEvening = outing.timeSegment.startsWith("Evening");

  eligibleVenues = eligibleVenues.filter((v) => {
    if (isMorning && !v.openingHours.morning) return false;
    if (isAfternoon && !v.openingHours.afternoon) return false;
    if (isEvening && !v.openingHours.evening) return false;
    return true;
  });

  // Dietary — only require matches when the venue advertises any dietary tags
  // at all. Missing data is permissive so we don't drop unlabeled options.
  if (dietaryRequirements.length > 0) {
    eligibleVenues = eligibleVenues.filter((v) => {
      if (v.type !== "food") return true;
      if (!v.dietary || v.dietary.length === 0) return true;
      return dietaryRequirements.every((req) => v.dietary!.includes(req));
    });
  }

  // Price target (mode)
  const budgets = allPrefs.map((p) => p.budget);
  let targetPrice: 1 | 2 | 3 = 2;
  if (budgets.length > 0) {
    const counts = [0, 0, 0, 0];
    budgets.forEach((b) => counts[b]++);
    targetPrice = counts.indexOf(Math.max(...counts)) as 1 | 2 | 3;
  }

  eligibleVenues = eligibleVenues.filter(
    (v) => Math.abs(v.priceLevel - targetPrice) <= 1,
  );

  // Score by vibes
  const vibeCounts: Record<string, number> = {};
  allPrefs
    .flatMap((p) => p.vibes)
    .forEach((v) => (vibeCounts[v] = (vibeCounts[v] || 0) + 1));

  const scoreVenue = (v: Venue) => {
    let score = 0;
    v.vibes.forEach((vibe) => {
      if (vibeCounts[vibe]) score += vibeCounts[vibe];
    });
    return score;
  };

  const scoredVenues = eligibleVenues.map((v) => ({ v, score: scoreVenue(v) }));
  scoredVenues.sort((a, b) => b.score - a.score);

  const attractions = scoredVenues.filter((x) => x.v.type === "attraction").map((x) => x.v);
  const foods = scoredVenues.filter((x) => x.v.type === "food").map((x) => x.v);

  const plans: Plan[] = [];
  const desired = Math.min(3, attractions.length, foods.length);

  for (let i = 0; i < desired; i++) {
    const attraction = attractions[i];
    const food = foods[i];
    plans.push({
      id: `plan_${Date.now()}_${i}`,
      outingId: outing.id,
      generationRound: round,
      attractionId: attraction.id,
      foodId: food.id,
      accessibilityFlag: "confirmed",
    });
  }

  return plans;
}
