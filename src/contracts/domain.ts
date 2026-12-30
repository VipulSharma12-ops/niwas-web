import { z } from "zod";
import { SUPPORTED_CITIES } from "@/config/site";

/* ============================================================
   1. AUTH, RBAC & INDIA DPDP CONSENT
   ============================================================ */
export const UserRoleSchema = z.enum(["TENANT", "VERIFIED_OWNER", "ADMIN"]);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const ConsentPreferencesSchema = z.object({
  essential: z.literal(true),
  analytics: z.boolean(),
  updatedAt: z.string().datetime(),
  policyVersion: z.string().min(1),
});
export type ConsentPreferences = z.infer<typeof ConsentPreferencesSchema>;

export const RegisterInputSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(120).toLowerCase(),
  password: z
    .string()
    .min(10, "Password must be at least 10 characters")
    .max(128)
    .regex(/[A-Z]/, "Must include an uppercase letter")
    .regex(/[a-z]/, "Must include a lowercase letter")
    .regex(/[0-9]/, "Must include a number"),
  role: z.enum(["TENANT", "VERIFIED_OWNER"]),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format"),
  parentalConsentToken: z.string().optional(),
  acceptedPrivacyNotice: z.literal(true, {
    error: "Explicit Privacy Notice consent is required",
  }),
  acceptedTerms: z.literal(true, {
    error: "Explicit Terms acceptance is required",
  }),
  captchaToken: z.string().min(1, "Verification check is required"),
});
export type RegisterInput = z.infer<typeof RegisterInputSchema>;

/* ============================================================
   2. HABIT-BASED ROOMMATE MATCHING ENGINE
   ============================================================ */
export const SleepScheduleSchema = z.enum([
  "EARLY_BIRD", // Before 10:30 PM
  "BALANCED", // 10:30 PM – 12:30 AM
  "NIGHT_OWL", // After 12:30 AM
]);

export const CleanlinessLevelSchema = z.enum([
  "SPOTLESS",
  "TIDY_WEEKLY",
  "RELAXED",
]);

export const GuestPolicySchema = z.enum([
  "NO_GUESTS",
  "OCCASIONAL_WITH_NOTICE",
  "OPEN_SOCIAL",
]);

export const FoodHabitSchema = z.enum([
  "VEGETARIAN_ONLY",
  "EGGETARIAN",
  "NON_VEG_FLEXIBLE",
]);

export const HabitProfileSchema = z.object({
  city: z.enum(SUPPORTED_CITIES),
  preferredLocality: z.string().trim().min(2).max(60),
  monthlyBudgetInr: z.number().int().min(3000).max(150000),
  sleepSchedule: SleepScheduleSchema,
  cleanliness: CleanlinessLevelSchema,
  guestPolicy: GuestPolicySchema,
  foodHabit: FoodHabitSchema,
  smokingAllowed: z.boolean(),
  workMode: z.enum(["STUDENT", "HYBRID", "OFFICE", "REMOTE"]),
  moveInMonth: z.string().regex(/^\d{4}-\d{2}$/, "Use YYYY-MM format"),
});
export type HabitProfile = z.infer<typeof HabitProfileSchema>;

export const CompatibilityBreakdownSchema = z.object({
  overallScore: z.number().int().min(0).max(100),
  sleepScore: z.number().int().min(0).max(100),
  cleanlinessScore: z.number().int().min(0).max(100),
  budgetScore: z.number().int().min(0).max(100),
  lifestyleScore: z.number().int().min(0).max(100),
  highlights: z.array(z.string()).max(4),
  frictionPoints: z.array(z.string()).max(3),
});
export type CompatibilityBreakdown = z.infer<
  typeof CompatibilityBreakdownSchema
>;

/* ============================================================
   3. VERIFIED ZERO-BROKERAGE LISTINGS
   ============================================================ */
export const TrueCostBreakdownSchema = z.object({
  monthlyRentInr: z.number().int().min(2000).max(200000),
  securityDepositInr: z.number().int().min(0).max(1000000),
  estimatedUtilitiesInr: z.number().int().min(0).max(25000),
  maintenanceInr: z.number().int().min(0).max(25000),
  brokerageInr: z.literal(0), // Hard-enforced zero brokerage
});
export type TrueCostBreakdown = z.infer<typeof TrueCostBreakdownSchema>;

export const GeoProofSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  capturedAtIso: z.string().datetime(),
  videoSha256: z.string().regex(/^[a-f0-9]{64}$/),
  captureSource: z.literal("LIVE_CAMERA_STREAM"), // Blocks gallery uploads
});
export type GeoProof = z.infer<typeof GeoProofSchema>;

export const ListingStatusSchema = z.enum([
  "PENDING_VERIFICATION",
  "VERIFIED_ACTIVE",
  "EXPIRED_AUTO_ARCHIVED",
  "SUSPENDED",
]);

export const ListingSchema = z.object({
  id: z.string().uuid(),
  ownerId: z.string().uuid(),
  title: z.string().trim().min(8).max(100),
  city: z.enum(SUPPORTED_CITIES),
  locality: z.string().trim().min(2).max(60),
  roomType: z.enum(["PRIVATE_ROOM", "SHARED_ROOM", "ENTIRE_FLAT"]),
  trueCost: TrueCostBreakdownSchema,
  geoProof: GeoProofSchema,
  status: ListingStatusSchema,
  verifiedAtIso: z.string().datetime().nullable(),
  expiresAtIso: z.string().datetime(), // Auto-archive every 7 days
});
export type Listing = z.infer<typeof ListingSchema>;

/* ============================================================
   4. END-TO-END ENCRYPTED (E2EE) CHAT CONTRACTS
   ============================================================ */
export const PublicKeyBundleSchema = z.object({
  userId: z.string().uuid(),
  algorithm: z.literal("ECDH-P256"),
  publicKeyJwk: z.object({
    kty: z.literal("EC"),
    crv: z.literal("P-256"),
    x: z.string().min(10),
    y: z.string().min(10),
  }),
  updatedAtIso: z.string().datetime(),
});
export type PublicKeyBundle = z.infer<typeof PublicKeyBundleSchema>;

export const EncryptedMessageEnvelopeSchema = z.object({
  id: z.string().uuid(),
  conversationId: z.string().uuid(),
  senderId: z.string().uuid(),
  recipientId: z.string().uuid(),
  algorithm: z.literal("AES-GCM-256"),
  ivBase64: z.string().min(12).max(64),
  ciphertextBase64: z.string().min(4).max(16384),
  sentAtIso: z.string().datetime(),
});
export type EncryptedMessageEnvelope = z.infer<
  typeof EncryptedMessageEnvelopeSchema
>;