export const SUPPORTED_CITIES = ["Chandigarh", "Bengaluru", "Pune"] as const;
export type SupportedCity = (typeof SUPPORTED_CITIES)[number];

export const SITE_CONFIG = {
  name: "Nivas",
  tagline: "Verified Homes & Compatible Roommates — Zero Brokerage",
  description:
    "Geo-verified direct owner listings and habit-based roommate matching for students and young professionals moving to Chandigarh, Bengaluru, and Pune.",
  url: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  locale: "en_IN",
  listingExpiryDays: 7,
  minimumAdultAge: 18,
  grievanceOfficer: {
    name: "Grievance Redressal Officer (Nivas Compliance Desk)",
    email: "grievance@nivas-ledger.in",
    address: "Sector 17, Chandigarh 160017, India",
    responseWindowHours: 48,
    resolutionWindowDays: 15,
  },
  breachResponse: {
    certInHours: 6,
    dpbHours: 72,
  },
} as const;