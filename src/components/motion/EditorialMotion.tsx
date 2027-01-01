"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * A single, scoped scroll controller for the editorial homepage.
 * The server-rendered content stays visible if animation cannot load.
 */
export function EditorialMotion({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let disposed = false;
    let cleanup: (() => void) | undefined;

    async function setup() {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([
        import("gsap"),
        import("gsap/ScrollTrigger"),
      ]);
      if (disposed || !root.current) return;
      gsap.registerPlugin(ScrollTrigger);
      const media = gsap.matchMedia();

      media.add("(prefers-reduced-motion: no-preference)", () => {
        const context = gsap.context(() => {
          gsap.fromTo(
            "[data-hero-reveal]",
            { y: 20, opacity: 0.6 },
            {
              y: 0,
              opacity: 1,
              duration: 0.9,
              stagger: 0.08,
              ease: "power3.out",
              clearProps: "transform,opacity",
            },
          );
          gsap.utils
            .toArray<HTMLElement>("[data-reveal]")
            .forEach((element) => {
              // Do not hide content already in view while the module loads.
              if (element.getBoundingClientRect().top < window.innerHeight)
                return;
              gsap.fromTo(
                element,
                { y: 30, opacity: 0.35 },
                {
                  y: 0,
                  opacity: 1,
                  duration: 0.8,
                  ease: "power2.out",
                  clearProps: "transform,opacity",
                  scrollTrigger: {
                    trigger: element,
                    start: "top 94%",
                    once: true,
                  },
                },
              );
            });
          gsap.utils
            .toArray<HTMLElement>("[data-image-reveal]")
            .forEach((element) => {
              gsap.fromTo(
                element,
                { clipPath: "inset(0 0 8% 0)" },
                {
                  clipPath: "inset(0 0 0% 0)",
                  duration: 1.1,
                  ease: "power3.out",
                  clearProps: "clipPath",
                  scrollTrigger: {
                    trigger: element,
                    start: "top 92%",
                    once: true,
                  },
                },
              );
            });
        }, root);
        return () => context.revert();
      });

      media.add(
        "(min-width: 1024px) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
        () => {
          const context = gsap.context(() => {
            gsap.to("[data-parallax]", {
              y: -24,
              ease: "none",
              scrollTrigger: {
                trigger: ".hero",
                start: "top top",
                end: "bottom top",
                scrub: 0.7,
              },
            });
          }, root);
          return () => context.revert();
        },
      );
      cleanup = () => media.revert();
    }

    void setup().catch(() => {
      // Animation is progressive enhancement; the page is usable without it.
    });
    return () => {
      disposed = true;
      cleanup?.();
    };
  }, []);

  return <div ref={root}>{children}</div>;
}
