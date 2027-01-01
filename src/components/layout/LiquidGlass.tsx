"use client";

import { useEffect, useId, useRef, type CSSProperties } from "react";

// Red/green encode the rounded lens's horizontal/vertical refraction.
// Generated at reduced resolution because feImage scales smoothly across the surface.
function createRefractionMap(
  targetWidth: number,
  targetHeight: number,
  targetRadius: number,
) {
  const scale = Math.min(0.5, 360 / Math.max(targetWidth, 1));
  const width = Math.max(16, Math.round(targetWidth * scale));
  const height = Math.max(16, Math.round(targetHeight * scale));
  const radius = Math.min(targetRadius * scale, width / 2, height / 2);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return null;

  const image = context.createImageData(width, height);
  const halfWidth = width / 2;
  const halfHeight = height / 2;
  const rim = Math.min(24 * scale, halfHeight);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const px = x + 0.5 - halfWidth;
      const py = y + 0.5 - halfHeight;
      const dx = Math.abs(px) - (halfWidth - radius);
      const dy = Math.abs(py) - (halfHeight - radius);
      const cornerX = Math.max(dx, 0);
      const cornerY = Math.max(dy, 0);
      const cornerLength = Math.hypot(cornerX, cornerY);
      const distance = Math.min(Math.max(dx, dy), 0) + cornerLength - radius;
      const depth = Math.max(0, Math.min(1, -distance / Math.max(rim, 1)));
      const bend = (1 - depth) ** 2;
      const normalX =
        cornerLength > 0 ? cornerX / cornerLength : dx > dy ? 1 : 0;
      const normalY =
        cornerLength > 0 ? cornerY / cornerLength : dx > dy ? 0 : 1;
      const offset = (y * width + x) * 4;

      image.data[offset] = 128 - Math.sign(px) * normalX * bend * 127;
      image.data[offset + 1] = 128 - Math.sign(py) * normalY * bend * 127;
      image.data[offset + 2] = 128;
      image.data[offset + 3] = 255;
    }
  }

  context.putImageData(image, 0, 0);
  return canvas.toDataURL();
}

export function LiquidGlass({ className = "" }: { className?: string }) {
  const filterId = `liquid-glass-${useId().replace(/:/g, "")}`;
  const glassRef = useRef<HTMLSpanElement>(null);
  const mapRef = useRef<SVGFEImageElement>(null);

  useEffect(() => {
    const glass = glassRef.current;
    const map = mapRef.current;
    if (!glass || !map) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const reducedTransparency = window.matchMedia(
      "(prefers-reduced-transparency: reduce)",
    ).matches;
    if (reducedMotion || reducedTransparency) return;

    // CSS.supports only checks URL syntax. Blink also renders SVG backdrop
    // filters; other engines keep the frosted-glass CSS fallback.
    if (
      !/Chrom(e|ium)\//.test(navigator.userAgent) ||
      !CSS.supports("backdrop-filter", `url("#${filterId}")`)
    ) {
      return;
    }

    let frame = 0;
    let lastW = 0;
    let lastH = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const { width, height } = glass.getBoundingClientRect();
        const w = Math.ceil(width);
        const h = Math.ceil(height);
        if (!w || !h || (w === lastW && h === lastH)) return;
        lastW = w;
        lastH = h;

        const radius = Math.min(
          parseFloat(getComputedStyle(glass).borderTopLeftRadius) || 0,
          w / 2,
          h / 2,
        );
        const source = createRefractionMap(w, h, radius);
        if (!source) return;

        // feImage percentages resolve against the SVG viewport, not the menu.
        map.setAttribute("width", String(width));
        map.setAttribute("height", String(height));
        map.setAttribute("href", source);
        glass.dataset.refractive = "true";
      });
    });

    // Rebuild only when the menu changes size; the compositor handles scroll.
    observer.observe(glass);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [filterId]);

  return (
    <span
      ref={glassRef}
      className={`liquid-glass ${className}`}
      style={{ "--glass-filter": `url("#${filterId}")` } as CSSProperties}
      aria-hidden="true"
    >
      <svg className="glass-filter" width="0" height="0" focusable="false">
        <defs>
          <filter
            id={filterId}
            x="0%"
            y="0%"
            width="100%"
            height="100%"
            colorInterpolationFilters="sRGB"
          >
            <feGaussianBlur
              in="SourceGraphic"
              stdDeviation="2.5"
              result="soft"
            />
            <feImage
              ref={mapRef}
              x="0"
              y="0"
              width="0"
              height="0"
              preserveAspectRatio="none"
              result="refraction"
            />
            <feDisplacementMap
              in="soft"
              in2="refraction"
              scale="40"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>
    </span>
  );
}
