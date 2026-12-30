import type { Metadata } from "next";
import { PrivacyVaultDashboard } from "@/components/dashboard/PrivacyVaultDashboard";
import { WordReveal } from "@/components/motion/WordReveal";

export const metadata: Metadata = {
  title: "Account & Privacy Vault",
  description: "Manage your Nivas account, export your DPDP data summary, appoint a nominee, or erase your data anytime.",
};

export default function DashboardPage() {
  return (
    <section className="container" style={{ paddingBlock: "clamp(36px, 6vh, 64px)" }}>
      <p className="eyebrow">Account & Privacy</p>
      <h1 className="display-h2" style={{ fontSize: "clamp(36px, 5vw, 60px)" }}>
        <WordReveal text="Your account and privacy vault." accentWord="privacy" />
      </h1>
      <p className="lede">
        Export your complete data summary, manage optional consent, nominate a representative, or
        erase your account in seconds.
      </p>

      <PrivacyVaultDashboard />
    </section>
  );
}