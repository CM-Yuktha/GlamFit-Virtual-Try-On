"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { FiCheck, FiSliders, FiUpload, FiX } from "react-icons/fi";
import {
  defaultLayer,
  GARMENTS,
  MAKEUP_COLORS,
  MAKEUP_PRESETS,
  MAKEUP_TYPES,
  normalizeMakeupLayers,
} from "@/lib/studio/catalog";
import { preparePhoto } from "@/lib/studio/images";
import type {
  MakeupLayer,
  MakeupSettings,
  MakeupType,
  StudioSettings,
} from "@/lib/studio/types";

function updateMakeupState(
  settings: MakeupSettings,
  nextLayers: MakeupLayer[],
  focusType: MakeupType,
): MakeupSettings {
  const safeLayers =
    nextLayers.length > 0 ? nextLayers : [defaultLayer(focusType)];
  const active =
    safeLayers.find((layer) => layer.makeupType === focusType) ?? safeLayers[0];
  return {
    kind: "makeup",
    makeupType: active.makeupType,
    colorHex: active.colorHex,
    colorName: active.colorName,
    intensity: active.intensity,
    layers: safeLayers,
  };
}

export function StyleControls({
  settings,
  onChange,
}: {
  settings: StudioSettings;
  onChange: (settings: StudioSettings) => void;
}) {
  const garmentInputRef = useRef<HTMLInputElement>(null);
  const [garmentBusy, setGarmentBusy] = useState(false);
  const [garmentError, setGarmentError] = useState("");

  if (settings.kind === "clothes") {
    const clothesSettings = settings;
    const custom = clothesSettings.customGarment ?? null;

    async function handleCustomGarment(file: File | undefined) {
      if (!file) return;
      setGarmentBusy(true);
      setGarmentError("");
      try {
        const prepared = await preparePhoto(file);
        const baseName =
          file.name
            .replace(/\.[^.]+$/, "")
            .replace(/[-_]+/g, " ")
            .trim() || "Custom garment";
        onChange({
          ...clothesSettings,
          garmentId: null,
          customGarment: {
            file: prepared,
            url: URL.createObjectURL(prepared),
            name: baseName.slice(0, 60),
            description:
              custom?.description || `A ${baseName.toLowerCase().slice(0, 80)}`,
          },
        });
      } catch (cause) {
        setGarmentError(
          cause instanceof Error
            ? cause.message
            : "Couldn’t prepare this garment photo.",
        );
      } finally {
        setGarmentBusy(false);
      }
    }

    return (
      <>
        <p className="technical control-edition">02 / CURATE YOUR LOOK</p>
        <h2>Meet your next outfit.</h2>
        <p className="panel-copy">
          Pick a piece from the collection or upload your own garment photo.
        </p>
        <div
          className="garment-grid"
          role="group"
          aria-label="Choose a garment"
        >
          {GARMENTS.map((garment) => (
            <button
              type="button"
              key={garment.id}
              className="garment-button"
              aria-pressed={!custom && settings.garmentId === garment.id}
              onClick={() =>
                onChange({
                  ...settings,
                  garmentId: garment.id,
                  customGarment: null,
                })
              }
            >
              {!custom && settings.garmentId === garment.id && (
                <FiCheck className="garment-check" aria-hidden="true" />
              )}
              <div className="garment-image">
                <Image
                  src={garment.src}
                  alt=""
                  fill
                  sizes="(max-width: 680px) 25vw, 150px"
                />
              </div>
              <span className="garment-name">{garment.name}</span>
            </button>
          ))}
        </div>

        <div className="custom-garment-box">
          <div className="custom-garment-header">
            <span className="control-label mb-0!">Or use your own garment</span>
            <input
              ref={garmentInputRef}
              type="file"
              className="sr-only"
              accept="image/jpeg,image/png,image/webp"
              aria-label="Upload a custom garment image"
              disabled={garmentBusy}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                void handleCustomGarment(file);
              }}
            />
            <button
              type="button"
              className="button button-secondary button-small"
              disabled={garmentBusy}
              onClick={() => garmentInputRef.current?.click()}
            >
              <FiUpload aria-hidden="true" />
              {garmentBusy
                ? "Preparing…"
                : custom
                  ? "Replace garment"
                  : "Upload garment"}
            </button>
          </div>
          {custom && (
            <div className="custom-garment-preview">
              <div className="custom-garment-thumb">
                <Image
                  src={custom.url}
                  alt="Your uploaded garment"
                  fill
                  sizes="72px"
                  unoptimized
                />
              </div>
              <div className="custom-garment-fields">
                <label className="field">
                  <span>Garment description (helps IDM-VTON fit)</span>
                  <input
                    type="text"
                    className="input"
                    value={custom.description}
                    maxLength={200}
                    placeholder="e.g. A tailored cream linen blazer"
                    onChange={(event) =>
                      onChange({
                        ...settings,
                        customGarment: {
                          ...custom,
                          description: event.target.value,
                        },
                      })
                    }
                  />
                </label>
                <button
                  type="button"
                  className="text-link text-xs justify-self-start"
                  onClick={() =>
                    onChange({
                      ...settings,
                      customGarment: null,
                    })
                  }
                >
                  Remove custom garment
                </button>
              </div>
            </div>
          )}
          {garmentError && (
            <p className="notice notice-error mt-3" role="alert">
              {garmentError}
            </p>
          )}
        </div>

        <p className="field-hint mt-5">
          Garment generation uses IDM-VTON and may take up to two minutes when
          the model is busy.
        </p>
      </>
    );
  }

  const makeupSettings = settings;
  const layers = normalizeMakeupLayers(makeupSettings);
  const activeLayer =
    layers.find((item) => item.makeupType === makeupSettings.makeupType) ??
    layers[0];
  const curatedColors = MAKEUP_COLORS[activeLayer.makeupType];
  const isCustomHex = !curatedColors.some(
    (c) => c.hex.toLowerCase() === activeLayer.colorHex.toLowerCase(),
  );

  function selectType(type: MakeupType) {
    const exists = layers.some((layer) => layer.makeupType === type);
    const nextLayers = exists ? layers : [...layers, defaultLayer(type)];
    onChange(updateMakeupState(makeupSettings, nextLayers, type));
  }

  function removeLayer(type: MakeupType) {
    if (layers.length <= 1) return;
    const nextLayers = layers.filter((layer) => layer.makeupType !== type);
    const nextFocus =
      makeupSettings.makeupType === type
        ? nextLayers[nextLayers.length - 1].makeupType
        : makeupSettings.makeupType;
    onChange(updateMakeupState(makeupSettings, nextLayers, nextFocus));
  }

  function updateCurrentLayer(patch: Partial<MakeupLayer>) {
    const nextLayers = layers.map((layer) =>
      layer.makeupType === activeLayer.makeupType
        ? { ...layer, ...patch }
        : layer,
    );
    onChange(
      updateMakeupState(makeupSettings, nextLayers, activeLayer.makeupType),
    );
  }

  function applyPreset(presetLayers: MakeupLayer[]) {
    const focus = presetLayers[presetLayers.length - 1].makeupType;
    onChange(updateMakeupState(makeupSettings, [...presetLayers], focus));
  }

  return (
    <>
      <p className="technical control-edition">02 / FIND YOUR SIGNATURE</p>
      <h2>A shade of your personality.</h2>
      <p className="panel-copy">
        Layer lipstick, blush, eyeshadow, and foundation together—or start from
        a curated preset.
      </p>

      <div className="control-section">
        <p className="control-label">
          <span>Quick presets</span>
          <span>1-click looks</span>
        </p>
        <div className="preset-row" role="group" aria-label="Makeup presets">
          {MAKEUP_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="preset-pill"
              title={preset.summary}
              onClick={() => applyPreset(preset.layers)}
            >
              <span className="preset-dots" aria-hidden="true">
                {preset.layers.map((layer) => (
                  <span
                    key={layer.makeupType}
                    style={{ background: layer.colorHex }}
                  />
                ))}
              </span>
              {preset.name}
            </button>
          ))}
        </div>
      </div>

      <div className="control-section">
        <p className="control-label">
          <span>Makeup layers</span>
          <span>
            {layers.length} {layers.length === 1 ? "active" : "active"}
          </span>
        </p>
        <div className="segmented" role="group" aria-label="Makeup type">
          {MAKEUP_TYPES.map((type) => {
            const layer = layers.find((item) => item.makeupType === type.id);
            return (
              <button
                type="button"
                className="segment"
                key={type.id}
                aria-pressed={activeLayer.makeupType === type.id}
                onClick={() => selectType(type.id)}
              >
                {layer && (
                  <span
                    className="segment-dot"
                    style={{ background: layer.colorHex }}
                    aria-hidden="true"
                  />
                )}
                {type.label}
              </button>
            );
          })}
        </div>
        {layers.length > 1 && (
          <div className="active-layers" aria-label="Active makeup layers">
            {layers.map((layer) => (
              <span
                key={layer.makeupType}
                className="layer-chip"
                data-active={layer.makeupType === activeLayer.makeupType}
              >
                <button
                  type="button"
                  className="layer-chip-focus"
                  onClick={() => selectType(layer.makeupType)}
                >
                  <span
                    className="layer-chip-swatch"
                    style={{ background: layer.colorHex }}
                    aria-hidden="true"
                  />
                  <span className="capitalize">{layer.makeupType}</span>
                  <span className="technical">
                    {Math.round(layer.intensity * 100)}%
                  </span>
                </button>
                <button
                  type="button"
                  className="layer-chip-remove"
                  aria-label={`Remove ${layer.makeupType} layer`}
                  onClick={() => removeLayer(layer.makeupType)}
                >
                  <FiX aria-hidden="true" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="control-section">
        <p className="control-label">
          <span>Your palette</span>
          <span>{activeLayer.colorName}</span>
        </p>
        <div className="swatches" role="group" aria-label="Makeup colors">
          {curatedColors.map((color) => (
            <button
              type="button"
              key={color.name}
              className="swatch-button"
              aria-pressed={
                activeLayer.colorHex.toLowerCase() === color.hex.toLowerCase()
              }
              onClick={() =>
                updateCurrentLayer({
                  colorHex: color.hex,
                  colorName: color.name,
                })
              }
            >
              <span className="swatch-color" style={{ background: color.hex }}>
                {activeLayer.colorHex.toLowerCase() ===
                  color.hex.toLowerCase() && <FiCheck aria-hidden="true" />}
              </span>
              <span>{color.name}</span>
            </button>
          ))}
        </div>
        <label className="custom-color-row" htmlFor="custom-shade-picker">
          <span>
            <FiSliders aria-hidden="true" /> Custom shade
          </span>
          <span className="custom-color-control">
            <span className="technical">
              {isCustomHex ? activeLayer.colorHex.toUpperCase() : "Pick hex"}
            </span>
            <input
              id="custom-shade-picker"
              type="color"
              className="custom-color-input"
              aria-label="Pick a custom makeup color"
              value={activeLayer.colorHex}
              onChange={(event) => {
                const hex = event.target.value.toLowerCase();
                updateCurrentLayer({
                  colorHex: hex,
                  colorName: hex.toUpperCase(),
                });
              }}
            />
          </span>
        </label>
      </div>

      <div className="control-section">
        <label className="control-label" htmlFor="intensity">
          <span>Intensity ({activeLayer.makeupType})</span>
          <output htmlFor="intensity">
            {Math.round(activeLayer.intensity * 100)}%
          </output>
        </label>
        <input
          className="intensity-slider"
          id="intensity"
          type="range"
          min="0"
          max="100"
          step="5"
          value={Math.round(activeLayer.intensity * 100)}
          onChange={(event) =>
            updateCurrentLayer({
              intensity: Number(event.target.value) / 100,
            })
          }
        />
        <div className="flex justify-between field-hint">
          <span>Subtle</span>
          <span>Statement</span>
        </div>
      </div>
    </>
  );
}
