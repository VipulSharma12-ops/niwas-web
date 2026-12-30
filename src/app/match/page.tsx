import type { Metadata } from "next";
import { CompatibilityStudio } from "@/components/match/CompatibilityStudio";
import { WordReveal } from "@/components/motion/WordReveal";

export const metadata: Metadata = {
  title: "Flatmate Compatibility Studio",
  description: "Score your living rhythm, cleanliness, dietary preference, and budget against verified Indian flatshares.",
};

export default function MatchPage() {
  return (
    <section className="container" style={{ paddingBlock: "clamp(36px, 6vh, 64px)" }}>
      <p className="eyebrow">Interactive 3D Lifestyle Matching</p>
      <h1 className="display-h2" style={{ fontSize: "clamp(38px, 5vw, 62px)" }}>
        <WordReveal text="Find flatmates who share your rhythm." accentWord="rhythm." />
      </h1>
      <p className="lede">
        Tap your daily preferences below and watch your harmonic signature and top zero-brokerage
        matches respond instantaneously.
      </p>

      <CompatibilityStudio />
    </section>
  );
}