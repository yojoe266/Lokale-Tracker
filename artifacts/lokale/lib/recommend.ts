import { VENUES } from "../data/venues";
import { Outing, Preferences, Plan, Venue } from "../types";

export function generatePlans(outing: Outing, allPrefs: Preferences[], round: number): Plan[] {
  // 1. Hard filters
  const vetoes = new Set(allPrefs.flatMap(p => p.vetoIds));
  const mustDos = Array.from(new Set(allPrefs.flatMap(p => p.mustDoIds)));
  
  const dietaryRequirements = Array.from(new Set(allPrefs.flatMap(p => p.dietary)));
  const requiredAccessibility = Array.from(new Set(allPrefs.flatMap(p => p.accessibility)));
  
  // Filter venues
  let eligibleVenues = VENUES.filter(v => !vetoes.has(v.id));
  
  // Time segment
  const isMorning = outing.timeSegment.startsWith("Morning");
  const isAfternoon = outing.timeSegment.startsWith("Afternoon");
  const isEvening = outing.timeSegment.startsWith("Evening");
  
  eligibleVenues = eligibleVenues.filter(v => {
    if (isMorning && !v.openingHours.morning) return false;
    if (isAfternoon && !v.openingHours.afternoon) return false;
    if (isEvening && !v.openingHours.evening) return false;
    return true;
  });

  // Dietary
  if (dietaryRequirements.length > 0) {
    eligibleVenues = eligibleVenues.filter(v => {
      if (v.type !== 'food') return true;
      if (!v.dietary) return false;
      return dietaryRequirements.every(req => v.dietary!.includes(req));
    });
  }

  // Price target (mode)
  const budgets = allPrefs.map(p => p.budget);
  let targetPrice = 2;
  if (budgets.length > 0) {
    const counts = [0, 0, 0, 0];
    budgets.forEach(b => counts[b]++);
    targetPrice = counts.indexOf(Math.max(...counts)) as 1|2|3;
  }
  
  eligibleVenues = eligibleVenues.filter(v => Math.abs(v.priceLevel - targetPrice) <= 1);

  // Score by vibes
  const vibeCounts: Record<string, number> = {};
  allPrefs.flatMap(p => p.vibes).forEach(v => vibeCounts[v] = (vibeCounts[v] || 0) + 1);
  
  const scoreVenue = (v: Venue) => {
    let score = 0;
    v.vibes.forEach(vibe => {
      if (vibeCounts[vibe]) score += vibeCounts[vibe];
    });
    return score;
  };

  const scoredVenues = eligibleVenues.map(v => ({ v, score: scoreVenue(v) }));
  scoredVenues.sort((a, b) => b.score - a.score);

  const attractions = scoredVenues.filter(x => x.v.type === 'attraction').map(x => x.v);
  const foods = scoredVenues.filter(x => x.v.type === 'food').map(x => x.v);

  const plans: Plan[] = [];
  
  for (let i = 0; i < 3; i++) {
    const attraction = attractions[i % attractions.length];
    const food = foods[i % foods.length];
    
    if (attraction && food) {
      plans.push({
        id: `plan_${Date.now()}_${i}`,
        outingId: outing.id,
        generationRound: round,
        attractionId: attraction.id,
        foodId: food.id,
        accessibilityFlag: 'confirmed'
      });
    }
  }

  return plans;
}