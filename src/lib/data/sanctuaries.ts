export type SanctuaryRoomType = "PRIVATE_ROOM" | "SHARED_ROOM" | "ENTIRE_FLAT" | "STUDIO";

export interface SanctuaryItem {
  id: string;
  slug: string;
  title: string;
  description: string;
  city: string;
  neighbourhood: string;
  roomType: SanctuaryRoomType;
  rentInr: number;
  depositInr: number;
  brokerageInr: 0;
  availableFrom: string;
  lifestyleTags: readonly string[];
  photoUrls?: readonly string[];
  trustBadges: readonly string[];
  hostProfile: {
    sleepRhythm: "early" | "balanced" | "night_owl";
    cleanliness: number; // 1-5
    smokingPolicy: "non_smoking" | "balcony_only" | "flexible";
    dietaryPref: "vegetarian" | "eggetarian" | "flexible";
    guestPolicy: "quiet" | "occasional" | "social";
    workMode: "wfh" | "hybrid" | "office_or_campus";
    petFriendly: boolean;
  };
}

export const ROOM_TYPE_LABELS: Record<SanctuaryRoomType, string> = {
  PRIVATE_ROOM: "Private Room",
  SHARED_ROOM: "Shared Room",
  ENTIRE_FLAT: "Entire Flat",
  STUDIO: "Independent Studio",
};