import type { Metadata } from "next";
import { DpdpRightsForm } from "@/components/compliance/DpdpRightsForm";
import { WordReveal } from "@/components/motion/WordReveal";

export const metadata: Metadata = {
  title: "DPDP User Rights Portal",
  description: "Request a data summary, correction, erasure, consent withdrawal, or nominee appointment under India's DPDP Act.",
};

export default function DpdpRightsPage() {
  return (
    <section className="container-narrow" style={{ paddingBlock: "clamp(40px, 7vh, 72px)" }}>
      <p className="eyebrow">Data Principal Rights · India DPDP Act</p>
      <h1 className="display-h2" style={{ fontSize: "clamp(38px, 5vw, 62px)" }}>
        <WordReveal text="Your data stays under your command." accentWord="command." />
      </h1>
      <p className="lede">
        Exercise your right to access a summary of your personal data, correct errors, erase your
        account, withdraw optional consent, or appoint a nominee.
      </p>

      <DpdpRightsForm />
    </section>
  );
}