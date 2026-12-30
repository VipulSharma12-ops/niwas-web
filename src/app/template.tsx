"use client";

import { usePathname } from "next/navigation";

export default function RouteTransitionTemplate({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div key={pathname} className="route-stage">
      <div className="route-progress-sweep" aria-hidden="true" />
      <div className="route-veil-wipe" aria-hidden="true" />
      <div className="route-content-enter">{children}</div>
    </div>
  );
}