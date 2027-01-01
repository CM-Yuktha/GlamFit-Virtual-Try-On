"use client";

import Link from "next/link";
import { m, useMotionValue, useReducedMotion, useSpring } from "motion/react";
import type { PointerEvent, ReactNode } from "react";

export function MagneticLink({
  href,
  children,
  className = "button button-primary",
}: {
  href: string;
  children: ReactNode;
  className?: string;
}) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 260, damping: 24 });
  const springY = useSpring(y, { stiffness: 260, damping: 24 });
  const reduced = useReducedMotion();

  function move(event: PointerEvent<HTMLSpanElement>) {
    if (reduced || event.pointerType !== "mouse") return;
    const rect = event.currentTarget.getBoundingClientRect();
    x.set((event.clientX - rect.left - rect.width / 2) * 0.055);
    y.set((event.clientY - rect.top - rect.height / 2) * 0.12);
  }

  function reset() {
    x.set(0);
    y.set(0);
  }

  return (
    <span className="magnetic-wrap" onPointerMove={move} onPointerLeave={reset}>
      <m.span className="magnetic-inner" style={{ x: springX, y: springY }}>
        <Link href={href} className={className} onFocus={reset}>
          {children}
        </Link>
      </m.span>
    </span>
  );
}
