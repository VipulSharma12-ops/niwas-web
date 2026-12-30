import type { Metadata } from "next";
import { WordReveal } from "@/components/motion/WordReveal";
import { SanctuaryExplorer } from "@/components/sanctuaries/SanctuaryExplorer";

export const metadata: Metadata = {
  title: "Verified Sanctuaries — Zero-Brokerage Ledger",
  description: "Explore zero-brokerage verified rooms, studios, and flatshares across India.",
};

export default function SanctuariesPage() {
  return (
    <section className="container" style={{ paddingBlock: "clamp(36px, 6vh, 64px)" }}>
      <p className="eyebrow">Verified Homes</p>
      <h1 className="display-h2" style={{ fontSize: "clamp(38px, 5vw, 62px)" }}>
        <WordReveal text="Sanctuaries with transparent leases." accentWord="transparent" />
      </h1>
      <p className="lede">
        Filter by city, room format, and budget ceiling. Every listing carries verifiable owner or
        society documentation before going live.
      </p>

      <SanctuaryExplorer />
    </section>
  );
}