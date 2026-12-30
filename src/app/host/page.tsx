import type { Metadata } from "next";
import { OwnerListingConsole } from "@/components/host/OwnerListingConsole";
import { WordReveal } from "@/components/motion/WordReveal";

export const metadata: Metadata = {
  title: "List a Verified Home",
  description: "Publish a zero-brokerage rental or flatshare directly to verified seekers across India.",
};

export default function HostPage() {
  return (
    <section className="container" style={{ paddingBlock: "clamp(36px, 6vh, 64px)" }}>
      <p className="eyebrow">Host Console · Direct Owner Only</p>
      <h1 className="display-h2" style={{ fontSize: "clamp(36px, 5vw, 60px)" }}>
        <WordReveal text="List your home." accentWord="home" />
      </h1>
      <p className="lede">
        Connect directly with lifestyle-matched tenants without spam calls, recycled broker listings,
        or hidden commissions.
      </p>

      <OwnerListingConsole />
    </section>
  );
}