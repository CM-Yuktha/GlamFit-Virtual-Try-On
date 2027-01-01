"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { tsParticles, type Container } from "@tsparticles/engine";
import { loadSnowPreset } from "@tsparticles/preset-snow";

interface SnowBackgroundProps {
  children: ReactNode;
}

const PARTICLES_ID = "tsparticles";

const snowOptions = {
  preset: "snow",
  background: {
    color: { value: "#191a1eff" },
    opacity: 0,
  },
  fpsLimit: 45,
  fullScreen: {
    enable: true,
    zIndex: 0,
  },
} as const;

// Load the snow background at most once when motion is allowed.
let snowReady: Promise<Container | undefined> | null = null;
let activeContainer: Container | undefined;

function ensureSnowLoaded(): Promise<Container | undefined> {
  if (!snowReady) {
    snowReady = (async () => {
      await loadSnowPreset(tsParticles);
      activeContainer = await tsParticles.load({
        id: PARTICLES_ID,
        options: snowOptions,
      });
      return activeContainer;
    })().catch((error) => {
      snowReady = null;
      throw error;
    });
  }
  return snowReady;
}

function stopSnow() {
  if (activeContainer) {
    activeContainer.destroy();
    activeContainer = undefined;
  }
  snowReady = null;
}

export default function SnowBackground({ children }: SnowBackgroundProps) {
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      const reduced = media.matches;
      setReducedMotion(reduced);
      if (reduced) {
        stopSnow();
      } else {
        ensureSnowLoaded().catch((error) => {
          console.error("Failed to load snow background:", error);
        });
      }
    };
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  return (
    <div className="relative w-full min-h-screen flex flex-col items-center justify-start bg-slate-900 bg-[image:linear-gradient(to_right,rgba(255,255,255,0.05)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.05)_1px,transparent_1px)] bg-[size:40px_40px]">
      {/* dark overlay with radial fade */}
      <div
        className="absolute pointer-events-none inset-0 flex items-center justify-center bg-black 
          [mask-image:radial-gradient(ellipse_at_center,transparent_20%,black)]"
      ></div>

      {/* particles mount point (disabled under prefers-reduced-motion) */}
      {!reducedMotion && <div id={PARTICLES_ID} aria-hidden="true" />}

      {/* actual page content */}
      <div className="relative z-10 w-full">{children}</div>
    </div>
  );
}
