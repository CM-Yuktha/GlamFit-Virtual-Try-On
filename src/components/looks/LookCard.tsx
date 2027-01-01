"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { FiDownload, FiSliders, FiTrash2 } from "react-icons/fi";
import type { Json, LookRow } from "@/lib/supabase/database";
import { deleteLook } from "@/lib/looks/client";
import {
  buildStudioHrefFromSaved,
  downloadFilename,
} from "@/lib/studio/catalog";
import { downloadImage } from "@/lib/studio/images";
import { Comparison } from "@/components/studio/Comparison";

type MetaChip = { label: string; hex?: string };

function extractMetaChips(kind: LookRow["kind"], settings: Json): MetaChip[] {
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) {
    return [];
  }
  const record = settings as Record<string, unknown>;
  if (kind === "makeup") {
    if (Array.isArray(record.layers) && record.layers.length > 0) {
      return record.layers
        .filter(
          (item): item is Record<string, unknown> =>
            !!item && typeof item === "object",
        )
        .map((layer) => {
          const name =
            typeof layer.colorName === "string"
              ? layer.colorName
              : typeof layer.makeupType === "string"
                ? layer.makeupType
                : "Shade";
          const pct =
            typeof layer.intensity === "number"
              ? ` ${Math.round(layer.intensity * 100)}%`
              : "";
          return {
            label: `${name}${pct}`,
            hex:
              typeof layer.colorHex === "string" ? layer.colorHex : undefined,
          };
        });
    }
    if (typeof record.colorName === "string") {
      const pct =
        typeof record.intensity === "number"
          ? ` ${Math.round(record.intensity * 100)}%`
          : "";
      return [
        {
          label: `${record.colorName}${pct}`,
          hex:
            typeof record.colorHex === "string" ? record.colorHex : undefined,
        },
      ];
    }
    return [];
  }

  const chips: MetaChip[] = [];
  if (typeof record.customGarmentName === "string") {
    chips.push({ label: "Custom garment" });
  }
  if (typeof record.seed === "number") {
    chips.push({ label: `Seed #${record.seed}` });
  }
  return chips;
}

export function LookCard({
  look,
  source,
  result,
}: {
  look: LookRow;
  source: string;
  result: string;
}) {
  const [busy, setBusy] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  const metaChips = extractMetaChips(look.kind, look.settings);
  const studioHref = buildStudioHrefFromSaved(look.kind, look.settings);

  async function remove() {
    setBusy(true);
    setError("");
    try {
      await deleteLook(look.id);
      setConfirmingDelete(false);
      router.refresh();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Couldn’t delete this look.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function download() {
    setBusy(true);
    setError("");
    try {
      await downloadImage(result, downloadFilename(look.title, look.kind));
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Couldn’t download this look.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="panel look-card">
      {source && result ? (
        <Comparison source={source} result={result} title={look.title} />
      ) : (
        <p className="notice">
          The images are unavailable. You can remove this look or refresh to try
          loading them again.
        </p>
      )}
      <h2 className="capitalize">{look.title}</h2>
      <p className="muted text-xs">
        {look.kind === "makeup" ? "Makeup" : "Wardrobe"} ·{" "}
        {new Intl.DateTimeFormat("en", {
          dateStyle: "medium",
          timeZone: "UTC",
        }).format(new Date(look.created_at))}
      </p>
      {metaChips.length > 0 && (
        <div className="look-meta-tags" aria-label="Saved look settings">
          {metaChips.map((chip, index) => (
            <span key={`${chip.label}-${index}`} className="look-meta-tag">
              {chip.hex && (
                <span
                  className="layer-chip-swatch"
                  style={{ background: chip.hex }}
                  aria-hidden="true"
                />
              )}
              {chip.label}
            </span>
          ))}
        </div>
      )}
      {confirmingDelete ? (
        <div className="delete-confirm-bar mt-4" role="alert">
          <span className="text-xs">Delete permanently?</span>
          <div className="delete-confirm-actions">
            <button
              type="button"
              className="button button-danger button-small"
              disabled={busy}
              onClick={remove}
            >
              Confirm delete
            </button>
            <button
              type="button"
              className="button button-ghost button-small"
              disabled={busy}
              onClick={() => setConfirmingDelete(false)}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="button-row mt-4!">
          <button
            type="button"
            className="button button-secondary button-small"
            disabled={busy || !result}
            onClick={download}
          >
            <FiDownload aria-hidden="true" /> Download
          </button>
          <Link
            href={studioHref}
            className="button button-secondary button-small"
          >
            <FiSliders aria-hidden="true" /> Try in studio
          </Link>
          <button
            type="button"
            className="button button-ghost button-small"
            disabled={busy}
            onClick={() => setConfirmingDelete(true)}
            aria-label={`Delete ${look.title}`}
          >
            <FiTrash2 aria-hidden="true" /> Delete
          </button>
        </div>
      )}
      {busy && (
        <p role="status" className="field-hint mt-3">
          Updating your lookbook…
        </p>
      )}
      {error && (
        <p role="alert" className="notice notice-error mt-3">
          {error}
        </p>
      )}
    </article>
  );
}
