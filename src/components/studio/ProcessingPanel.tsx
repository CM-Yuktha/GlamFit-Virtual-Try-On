"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { GARMENTS, normalizeMakeupLayers } from "@/lib/studio/catalog";
import type { StudioSettings } from "@/lib/studio/types";
import { StudioPhoto } from "./StudioPhoto";

function wardrobeStage(seconds: number) {
  if (seconds < 8) return "Connecting to the virtual wardrobe model…";
  if (seconds < 30)
    return "Waiting for GPU queue and preparing garment alignment…";
  if (seconds < 75)
    return "Draping fabric and blending lighting onto your photo…";
  return "Still working—public GPU queues can take up to two minutes.";
}

export function ProcessingPanel({
  source,
  settings,
  onCancel,
}: {
  source: string;
  settings: StudioSettings;
  onCancel: () => void;
}) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const started = Date.now();
    const timer = window.setInterval(() => {
      setElapsed(Math.floor((Date.now() - started) / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const garment =
    settings.kind === "clothes" && !settings.customGarment
      ? GARMENTS.find((item) => item.id === settings.garmentId)
      : null;
  const makeupLayers =
    settings.kind === "makeup" ? normalizeMakeupLayers(settings) : [];

  return (
    <div className="studio-grid processing-editor">
      <StudioPhoto source={source} />
      <section className="panel processing" aria-busy="true">
        <p className="eyebrow">Your look, in the making</p>
        <span className="processing-orbit" aria-hidden="true">
          <span className="spinner spinner-large" />
        </span>
        <h2>Bringing your look to life.</h2>
        <p className="panel-copy" role="status">
          {settings.kind === "makeup"
            ? makeupLayers.length > 1
              ? `Finding your features and blending ${makeupLayers.length} makeup layers. This usually takes a few seconds.`
              : "Finding your features and blending your chosen shade. This usually takes a few seconds."
            : wardrobeStage(elapsed)}
        </p>
        <div className="processing-choice">
          {settings.kind === "makeup" ? (
            <div className="processing-layers">
              {makeupLayers.map((layer) => (
                <span key={layer.makeupType} className="processing-layer-item">
                  <span
                    className="swatch-color"
                    style={{ background: layer.colorHex }}
                    aria-hidden="true"
                  />
                  <span className="technical">
                    {layer.colorName} {layer.makeupType} /{" "}
                    {Math.round(layer.intensity * 100)}%
                  </span>
                </span>
              ))}
            </div>
          ) : settings.customGarment ? (
            <>
              <Image
                src={settings.customGarment.url}
                alt=""
                width={36}
                height={44}
                unoptimized
              />
              <span className="technical">
                {settings.customGarment.name} / CUSTOM GARMENT
              </span>
            </>
          ) : garment ? (
            <>
              <Image src={garment.src} alt="" width={36} height={44} />
              <span className="technical">
                {garment.name} / THE WARDROBE EDIT
              </span>
            </>
          ) : null}
        </div>
        <p className="field-hint">
          Elapsed: {elapsed}s · Keep this page open while your preview is
          generated.
        </p>
        <button
          type="button"
          className="button button-secondary"
          onClick={onCancel}
        >
          Cancel and edit
        </button>
      </section>
    </div>
  );
}
