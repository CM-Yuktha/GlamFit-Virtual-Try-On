"use client";

import Link from "next/link";
import { useState } from "react";
import {
  FiBookmark,
  FiCheck,
  FiDownload,
  FiRefreshCw,
  FiShuffle,
} from "react-icons/fi";
import { Comparison } from "./Comparison";
import { saveLook } from "@/lib/looks/client";
import { downloadFilename, normalizeMakeupLayers } from "@/lib/studio/catalog";
import { downloadImage } from "@/lib/studio/images";
import type { GeneratedLook, Photo } from "@/lib/studio/types";

export function ResultPanel({
  photo,
  result,
  onEdit,
  onVariation,
  onReset,
}: {
  photo: Photo;
  result: GeneratedLook;
  onEdit: () => void;
  onVariation?: () => void;
  onReset: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    setSaving(true);
    setError("");
    try {
      await saveLook(photo, result);
      setSaved(true);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Couldn’t save this look.",
      );
    } finally {
      setSaving(false);
    }
  }
  async function download() {
    setDownloading(true);
    setError("");
    try {
      await downloadImage(
        result.image,
        downloadFilename(result.title, result.settings.kind),
      );
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Couldn’t download this look.",
      );
    } finally {
      setDownloading(false);
    }
  }

  const makeupLayers =
    result.settings.kind === "makeup"
      ? normalizeMakeupLayers(result.settings)
      : [];

  return (
    <div className="studio-grid">
      <Comparison
        source={photo.url}
        result={result.image}
        title={result.title}
      />
      <div className="result-sidebar">
        <section className="panel">
          <p className="eyebrow mb-4">Meet your new look</p>
          <h2 className="capitalize">{result.title}</h2>
          <p className="panel-copy">
            Compare before and after or drag the split slider. Love it? Keep a
            copy in your personal lookbook.
          </p>
          <dl className="result-meta mt-7">
            <div>
              <dt>Studio</dt>
              <dd>
                {result.settings.kind === "makeup" ? "Makeup" : "Wardrobe"}
              </dd>
            </div>
            {result.settings.kind === "makeup" ? (
              makeupLayers.length === 1 ? (
                <>
                  <div>
                    <dt>Shade</dt>
                    <dd>{makeupLayers[0].colorName}</dd>
                  </div>
                  <div>
                    <dt>Intensity</dt>
                    <dd>{Math.round(makeupLayers[0].intensity * 100)}%</dd>
                  </div>
                </>
              ) : (
                makeupLayers.map((layer) => (
                  <div key={layer.makeupType}>
                    <dt className="capitalize">{layer.makeupType}</dt>
                    <dd className="result-layer-dd">
                      <span
                        className="layer-chip-swatch"
                        style={{ background: layer.colorHex }}
                        aria-hidden="true"
                      />
                      {layer.colorName} · {Math.round(layer.intensity * 100)}%
                    </dd>
                  </div>
                ))
              )
            ) : (
              <div>
                <dt>Seed</dt>
                <dd>#{result.settings.seed}</dd>
              </div>
            )}
          </dl>
          <div className="grid gap-3 mt-7">
            <button
              type="button"
              className="button button-primary full-width"
              onClick={save}
              disabled={saving || saved}
            >
              {saving ? (
                <span className="spinner" aria-hidden="true" />
              ) : saved ? (
                <FiCheck aria-hidden="true" />
              ) : (
                <FiBookmark aria-hidden="true" />
              )}
              {saving
                ? "Saving your look…"
                : saved
                  ? "Saved to my looks"
                  : "Save to my looks"}
            </button>
            <button
              type="button"
              className="button button-secondary full-width"
              onClick={download}
              disabled={downloading}
            >
              <FiDownload aria-hidden="true" />
              {downloading ? "Downloading…" : "Download image"}
            </button>
          </div>
          {saved && (
            <p className="notice notice-success mt-4" role="status">
              Your look is saved.{" "}
              <Link className="text-link" href="/looks">
                Open my lookbook →
              </Link>
            </p>
          )}
          {error && (
            <p className="notice notice-error mt-4" role="alert">
              {error}
            </p>
          )}
        </section>
        <div className="panel">
          <h2>Keep exploring.</h2>
          <p className="panel-copy">
            Your original photo is ready for another idea.
          </p>
          <div className="button-row">
            <button
              type="button"
              className="button button-secondary"
              onClick={onEdit}
              disabled={saving}
            >
              <FiRefreshCw aria-hidden="true" /> Try another style
            </button>
            {result.settings.kind === "clothes" && onVariation && (
              <button
                type="button"
                className="button button-secondary"
                onClick={onVariation}
                disabled={saving}
              >
                <FiShuffle aria-hidden="true" /> New variation
              </button>
            )}
            <button
              type="button"
              className="button button-ghost"
              onClick={onReset}
              disabled={saving}
            >
              Start fresh
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
