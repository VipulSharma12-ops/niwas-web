import type { SanctuaryItem } from "@/lib/data/sanctuaries";

export interface CompatibilityInput {
  sleepRhythm: "early" | "balanced" | "night_owl";
  cleanliness: number; // 1 to 5
  smokingPolicy: "non_smoking" | "balcony_only" | "flexible";
  dietaryPref: "vegetarian" | "eggetarian" | "flexible";
  guestPolicy: "quiet" | "occasional" | "social";
  workMode: "wfh" | "hybrid" | "office_or_campus";
  petFriendly: boolean;
  budgetMinInr: number;
  budgetMaxInr: number;
  preferredCities: string[];
}

export interface ScoredSanctuaryMatch {
  sanctuary: SanctuaryItem;
  score: number;
  tier: "Exceptional Fit" | "Strong Fit" | "Good Fit" | "Partial Fit";
  reasons: string[];
}

export function scoreSanctuaryMatches(
  input: CompatibilityInput,
  catalog: readonly SanctuaryItem[] = []
): ScoredSanctuaryMatch[] {
  const normalizedCities = new Set(input.preferredCities.map((c) => c.trim().toLowerCase()));

  const scored = catalog.map((sanctuary) => {
    let score = 0;
    const reasons: string[] = [];
    const host = sanctuary.hostProfile;

    // 1. Budget alignment (22 pts)
    if (sanctuary.rentInr >= input.budgetMinInr && sanctuary.rentInr <= input.budgetMaxInr) {
      score += 22;
      reasons.push("Inside your target monthly rent range");
    } else if (sanctuary.rentInr <= input.budgetMaxInr * 1.15) {
      score += 11;
      reasons.push("Within 15% of your ceiling budget");
    }

    // 2. City preference (16 pts)
    if (
      normalizedCities.size === 0 ||
      normalizedCities.has("any") ||
      normalizedCities.has(sanctuary.city.toLowerCase())
    ) {
      score += 16;
      reasons.push(`Matches preferred city (${sanctuary.city})`);
    }

    // 3. Sleep rhythm (14 pts)
    if (host.sleepRhythm === input.sleepRhythm) {
      score += 14;
      reasons.push("Identical sleep & quiet-hours rhythm");
    } else if (host.sleepRhythm === "balanced" || input.sleepRhythm === "balanced") {
      score += 8;
    }

    // 4. Cleanliness delta (14 pts)
    const cleanDelta = Math.abs(host.cleanliness - input.cleanliness);
    if (cleanDelta === 0) {
      score += 14;
      reasons.push("Exact cleanliness standard match");
    } else if (cleanDelta === 1) {
      score += 10;
    } else if (cleanDelta === 2) {
      score += 4;
    }

    // 5. Smoking boundaries (12 pts)
    if (host.smokingPolicy === input.smokingPolicy) {
      score += 12;
      reasons.push("Aligned smoking policy");
    } else if (input.smokingPolicy === "flexible" || host.smokingPolicy === "flexible") {
      score += 7;
    }

    // 6. Dietary harmony (8 pts)
    if (host.dietaryPref === input.dietaryPref || host.dietaryPref === "flexible" || input.dietaryPref === "flexible") {
      score += 8;
      reasons.push("Compatible kitchen & dietary preference");
    }

    // 7. Guest policy (6 pts)
    if (host.guestPolicy === input.guestPolicy) {
      score += 6;
    } else if (host.guestPolicy === "occasional" || input.guestPolicy === "occasional") {
      score += 3;
    }

    // 8. Work mode & Pet compatibility (8 pts)
    if (host.workMode === input.workMode) {
      score += 4;
    } else {
      score += 2;
    }

    if (!input.petFriendly || host.petFriendly) {
      score += 4;
      if (input.petFriendly && host.petFriendly) {
        reasons.push("Pet-friendly household confirmed");
      }
    }

    const boundedScore = Math.max(0, Math.min(100, Math.round(score)));
    const tier: ScoredSanctuaryMatch["tier"] =
      boundedScore >= 85
        ? "Exceptional Fit"
        : boundedScore >= 70
          ? "Strong Fit"
          : boundedScore >= 55
            ? "Good Fit"
            : "Partial Fit";

    return {
      sanctuary,
      score: boundedScore,
      tier,
      reasons: reasons.slice(0, 4),
    };
  });

  return scored.sort((a, b) => b.score - a.score);
}