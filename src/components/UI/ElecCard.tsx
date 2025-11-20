"use client";
import React from "react";

export default function ElectricCard({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="relative flex flex-col items-center justify-center relative bg-[oklch(0.145_0_0)] text-[oklch(0.985_0_0)] p-0 rounded-3xl">
      {/* SVG Filter */}
      <svg className="absolute">
        <defs>
          <filter
            id="turbulent-displace"
            colorInterpolationFilters="sRGB"
            x="-20%"
            y="-20%"
            width="140%"
            height="140%"
          >
            <feTurbulence
              type="turbulence"
              baseFrequency="0.02"
              numOctaves="10"
              result="noise1"
              seed={1}
            />
            <feOffset in="noise1" dx="0" dy="0" result="offsetNoise1">
              <animate
                attributeName="dy"
                values="700; 0"
                dur="6s"
                repeatCount="indefinite"
                calcMode="linear"
              />
            </feOffset>

            <feTurbulence
              type="turbulence"
              baseFrequency="0.02"
              numOctaves="10"
              result="noise2"
              seed={1}
            />
            <feOffset in="noise2" dx="0" dy="0" result="offsetNoise2">
              <animate
                attributeName="dy"
                values="0; -700"
                dur="6s"
                repeatCount="indefinite"
                calcMode="linear"
              />
            </feOffset>

            <feTurbulence
              type="turbulence"
              baseFrequency="0.02"
              numOctaves="10"
              result="noise1"
              seed={2}
            />
            <feOffset in="noise1" dx="0" dy="0" result="offsetNoise3">
              <animate
                attributeName="dx"
                values="490; 0"
                dur="6s"
                repeatCount="indefinite"
                calcMode="linear"
              />
            </feOffset>

            <feTurbulence
              type="turbulence"
              baseFrequency="0.02"
              numOctaves="10"
              result="noise2"
              seed={2}
            />
            <feOffset in="noise2" dx="0" dy="0" result="offsetNoise4">
              <animate
                attributeName="dx"
                values="0; -490"
                dur="6s"
                repeatCount="indefinite"
                calcMode="linear"
              />
            </feOffset>

            <feComposite in="offsetNoise1" in2="offsetNoise2" result="part1" />
            <feComposite in="offsetNoise3" in2="offsetNoise4" result="part2" />
            <feBlend
              in="part1"
              in2="part2"
              mode="color-dodge"
              result="combinedNoise"
            />

            <feDisplacementMap
              in="SourceGraphic"
              in2="combinedNoise"
              scale={30}
              xChannelSelector="R"
              yChannelSelector="B"
            />
          </filter>
        </defs>
      </svg>

      {/* Card */}
      <div className="relative p-[2px] rounded-3xl bg-gradient-to-tr from-[oklch(0.3_0.15_50/0.4)] via-transparent to-[oklch(0.3_0.15_50/0.4)]">
        <div className="relative">
          {/* Border Outer */}
          <div className="border-2 border-[#a855f7] rounded-3xl pr-1 pb-1">
            <div
              className="w-[350px] h-[500px] rounded-3xl border-2 border-[#a855f7]"
              style={{ filter: "url(#turbulent-displace)" }}
            />
          </div>

          {/* Glow layers */}
          <div className="absolute inset-0 rounded-3xl border-2 border-[#a855f7] blur-sm" />
          <div className="absolute inset-0 rounded-3xl border-2 border-[oklch(0.7_0.15_50)] blur-lg" />

          {/* Overlays */}
          <div className="absolute inset-0 rounded-3xl opacity-100 mix-blend-overlay scale-110 blur-xl bg-gradient-to-tr from-white via-transparent to-white" />
          <div className="absolute inset-0 rounded-3xl opacity-50 mix-blend-overlay scale-110 blur-xl bg-gradient-to-tr from-white via-transparent to-white" />

          {/* Background Glow */}
          <div className="absolute inset-0 rounded-3xl blur-[32px] scale-110 opacity-30 -z-10 bg-gradient-to-tr from-[oklch(0.7_0.15_50)] via-transparent to-[#a855f7]" />
        </div>

        {/* Content (comes from parent via props) */}
        <div className="absolute inset-0 flex flex-col">{children}</div>
      </div>
    </main>
  );
}
