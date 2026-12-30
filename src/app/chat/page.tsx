import type { Metadata } from "next";
import { EncryptedChatStudio } from "@/components/chat/EncryptedChatStudio";
import { WordReveal } from "@/components/motion/WordReveal";

export const metadata: Metadata = {
  title: "Messages",
  description: "Direct, private conversations with verified homeowners and prospective flatmates on Nivas.",
};

export default function ChatPage() {
  return (
    <section className="container" style={{ paddingBlock: "clamp(32px, 5vh, 56px)" }}>
      <p className="eyebrow">Direct Conversations · Zero Brokers</p>
      <h1 className="display-h2" style={{ fontSize: "clamp(34px, 4.5vw, 54px)" }}>
        <WordReveal text="Private Messages" accentWord="Private" />
      </h1>
      <p className="lede" style={{ marginTop: "12px" }}>
        Coordinate flat visits, review house expectations, and confirm lease terms directly with
        verified hosts—protected end-to-end automatically.
      </p>

      <EncryptedChatStudio />
    </section>
  );
}