# Nivas — Zero-Brokerage Verified Homes & Flatmate Ledger

**Live App:** [https://niwas-web.vercel.app](https://niwas-web.vercel.app)

Nivas is a privacy-first housing and flatmate discovery platform built for India. It connects seekers directly with property owners at **0% brokerage**, ranks shared homes using transparent lifestyle compatibility scoring, and secures direct conversations with client-side End-to-End Encryption (E2EE).

---

## Core Features

- **Verified Zero-Brokerage Directory (`/sanctuaries`)** — Filter direct-owner rooms, studios, and entire flats by city, space format, search keyword, and monthly rent ceiling. Brokerage is locked to `₹0`.
- **Direct-Owner Host Console (`/host`)** — Publish, edit, pause, or delete listings with live preview, cloud photo uploads (JPG/PNG/WebP up to 4 MB via Vercel Blob), and automatic cleanup of unsaved orphan photos.
- **Deterministic Flatmate Compatibility (`/match`)** — Transparent 0–100 scoring across sleep rhythm, cleanliness, smoking, dietary preference, guest policy, work mode, pets, and budget — synced to the user's profile.
- **Client-Side E2EE Direct Chat (`/chat`)** — Messages are encrypted in the browser using the Web Crypto API (**ECDH P-256 + HKDF-SHA-256 + AES-256-GCM**) so the server only stores ciphertext, paired with safety fingerprints and multi-device key mismatch protection.
- **India DPDP Act 2023 Native Compliance (`/dashboard`, `/dpdp-rights`, `/privacy`, `/terms`)** — Explicit opt-in consent and 18+ confirmation on sign-up, downloadable JSON data summary export, Section 14 nominee appointment, Grievance Officer portal, and permanent account erasure (wiping credentials, archiving listings, clearing caches, and deleting uploaded Blob photos).
- **Classic & Opt-in 3D Modes** — Lightweight Classic UI by default for fast mobile loads, with an optional 3D interactive mode toggle in the navigation bar.

---

## Tech Stack

- **Framework:** Next.js (App Router, TypeScript)
- **Database & ORM:** PostgreSQL (Neon) + Prisma
- **Caching & Rate Limiting:** Upstash Redis
- **Media Storage:** Vercel Blob
- **Authentication:** `scrypt` password hashing, `HttpOnly` session cookies, Google OAuth, and Resend transactional emails (verification & password reset)
- **Cryptography:** Native Web Crypto API (`ECDH P-256`, `HKDF-SHA-256`, `AES-256-GCM`)
- **Security & Observability:** Strict CSP / HSTS / `X-Frame-Options` headers, CSRF same-origin enforcement, Zod validation, audit logging, and Sentry error monitoring

---

## Local Development

### Prerequisites
- Node.js 20+
- PostgreSQL database (e.g. Neon)
- Optional for full features: Upstash Redis, Vercel Blob, Resend, Google OAuth credentials

### Setup

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
# Create a .env.local file with DATABASE_URL, SESSION_SECRET, NEXT_PUBLIC_APP_URL,
# and optional keys for Redis, Vercel Blob, Resend, Google OAuth, and Sentry.

# 3. Push Prisma schema
npx prisma db push

# 4. Run development server
npm run dev