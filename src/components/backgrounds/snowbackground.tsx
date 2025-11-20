"use client";

import { useEffect, useState, ReactNode } from "react";
import Particles, { initParticlesEngine } from "@tsparticles/react";
import { loadSnowPreset } from "@tsparticles/preset-snow";

interface SnowBackgroundProps {
  children: ReactNode;
}

export default function SnowBackground({ children }: SnowBackgroundProps) {
  const [init, setInit] = useState(false);

  useEffect(() => {
    initParticlesEngine(async (engine) => {
      await loadSnowPreset(engine);
    }).then(() => {
      setInit(true);
    });
  }, []);

  if (!init) return null;

  return (
    <div className="relative w-full min-h-screen flex flex-col items-center justify-start bg-slate-900 
        bg-[linear-gradient(to_right,rgba(255,255,255,0.05)_1px,transparent_1px),
            linear-gradient(to_bottom,rgba(255,255,255,0.05)_1px,transparent_1px)] 
        bg-[size:40px_40px]">

      {/* dark overlay with radial fade */}
      <div className="absolute pointer-events-none inset-0 flex items-center justify-center bg-black 
          [mask-image:radial-gradient(ellipse_at_center,transparent_20%,black)]"></div>

      {/* particles */}
      <Particles
        id="tsparticles"
        options={{
          preset: "snow",
          background: {
            color: { value: "#191a1eff" },
            opacity: 0,
          },
          fpsLimit: 120,
          fullScreen: {
            enable: true,
            zIndex: 0,
          },
        }}
      />

      {/* actual page content */}
      <div className="relative z-10 w-full">{children}</div>
    </div>
  );
}
