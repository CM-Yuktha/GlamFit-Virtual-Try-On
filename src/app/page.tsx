"use client";

import Particles, { initParticlesEngine } from "@tsparticles/react";
import { useEffect, useState } from "react";
import { loadSnowPreset } from "@tsparticles/preset-snow";
import { Navbar } from "../components/segments/Navbar";
import { IntroDemo } from "../components/segments/Intro";
import { ScrollDemo } from "@/components/segments/Scroll";

export default function SnowBackground() {
  const [init, setInit] = useState(false);

  useEffect(() => {
    initParticlesEngine(async (engine) => {
      await loadSnowPreset(engine);
    }).then(() => {
      setInit(true);
    });
  }, []);

  return (
    <main>
      {init && (
        <div className=" w-full relative flex flex-col items-center justify-start bg-slate-900 bg-[linear-gradient(to_right,rgba(255,255,255,0.05)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.05)_1px,transparent_1px)] bg-[size:40px_40px]">
        
          <div className="absolute pointer-events-none inset-0 flex items-center justify-center bg-black [mask-image:radial-gradient(ellipse_at_center,transparent_20%,black)]"></div>
        <Particles
          id="tsparticles"
          options={{
            preset: "snow",
            background: {
              color: {
                value : "#191a1eff",
              },
              opacity : 0,
            },
            fpsLimit: 120,
            fullScreen: {
              enable: true,
              zIndex: 0,
            } 
          }}
        />
        <div className="relative z-10 w-full">
          <Navbar />
          <section className="h-screen flex items-center justify-center">
            <IntroDemo />
          </section>
          <section className="min-h-screen flex items-center justify-center flex flex-col">
            <ScrollDemo />
          </section>
        </div>
        </div>
      )}
    </main>
  );
}
