import Link from "next/link";

export default function NotFoundPage() {
  return (
    <section
      className="container-narrow"
      style={{
        paddingBlock: "clamp(72px, 14vh, 140px)",
        textAlign: "center",
      }}
    >
      <p className="eyebrow" style={{ justifyContent: "center" }}>
        Error 404 · Missing Folio
      </p>
      <h1 className="display-h2" style={{ fontSize: "clamp(42px, 6vw, 76px)" }}>
        This page isn't available.
      </h1>
      <p className="lede" style={{ marginInline: "auto" }}>
        The sanctuary or link you followed may have been archived or moved. Return to the main
        directory or inspect your privacy controls below.
      </p>
      <div style={{ display: "flex", justifyContent: "center", gap: "14px", flexWrap: "wrap", marginTop: "32px" }}>
        <Link href="/" className="btn-seal">
          Return Home
        </Link>
        <Link href="/dpdp-rights" className="btn-ghost">
          Privacy & Data
        </Link>
      </div>
    </section>
  );
}