import { NivasLoader } from "@/components/motion/NivasLoader";

export default function GlobalLoading() {
  return <NivasLoader visible label="Loading" delayMs={180} />;
}