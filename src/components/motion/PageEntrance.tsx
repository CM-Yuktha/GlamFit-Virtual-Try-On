"use client";

import { useAnimate, useReducedMotion } from "motion/react";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";

export function PageEntrance({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [scope, animate] = useAnimate();
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced) return;
    const animation = animate(
      scope.current,
      { opacity: [0.85, 1], y: [6, 0] },
      { duration: 0.35, ease: "easeOut" },
    );
    return () => animation.stop();
  }, [pathname, reduced, scope, animate]);

  return <div ref={scope}>{children}</div>;
}
