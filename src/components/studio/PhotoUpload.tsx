"use client";

import { useEffect, useRef, useState } from "react";
import { FiCamera, FiInfo, FiUpload } from "react-icons/fi";
import { useCamera } from "@/hooks/useCamera";
import { preparePhoto } from "@/lib/studio/images";
import type { StudioKind } from "@/lib/studio/types";

export function PhotoUpload({
  kind,
  onPhoto,
}: {
  kind: StudioKind;
  onPhoto: (file: File) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const alive = useRef(true);
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const {
    videoRef,
    active: cameraActive,
    opening: cameraOpening,
    error: cameraError,
    start: startCamera,
    stop: stopCamera,
    capture,
  } = useCamera();
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  async function acceptFile(file: File | undefined) {
    if (!file || pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    stopCamera();
    try {
      const prepared = await preparePhoto(file);
      if (alive.current) onPhoto(prepared);
    } catch (cause) {
      if (alive.current)
        setError(
          cause instanceof Error ? cause.message : "Couldn’t open this photo.",
        );
    } finally {
      pending.current = false;
      if (alive.current) setBusy(false);
    }
  }

  async function takePhoto() {
    setError("");
    try {
      await acceptFile(await capture());
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Couldn’t capture your photo.",
      );
    }
  }

  return (
    <section className="panel upload-panel">
      <span className="technical upload-edition">
        01 / THE LOOK STARTS WITH YOU
      </span>
      <h2>First, let’s start with you.</h2>
      <p className="panel-copy">
        {kind === "makeup"
          ? "Add a clear, front-facing photo or take a selfie."
          : "Add a front-facing photo with your upper body clearly visible."}
      </p>
      <input
        ref={inputRef}
        type="file"
        className="sr-only"
        accept="image/jpeg,image/png,image/webp"
        aria-label="Upload your photo"
        disabled={busy}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          void acceptFile(file);
        }}
      />
      {cameraActive ? (
        <>
          <video
            ref={videoRef}
            className="camera-preview"
            autoPlay
            muted
            playsInline
            aria-label="Live camera preview"
            onClick={() => void videoRef.current?.play()}
          />
          <div className="button-row">
            <button
              type="button"
              className="button button-primary"
              onClick={takePhoto}
              disabled={busy}
            >
              <FiCamera aria-hidden="true" /> Take photo
            </button>
            <button
              type="button"
              className="button button-secondary"
              onClick={stopCamera}
            >
              Close camera
            </button>
          </div>
        </>
      ) : (
        <>
          <button
            type="button"
            className="dropzone"
            data-dragging={dragging}
            disabled={busy || cameraOpening}
            onClick={() => inputRef.current?.click()}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              void acceptFile(event.dataTransfer.files[0]);
            }}
          >
            <span className="upload-symbol">
              {busy ? (
                <span className="spinner" />
              ) : (
                <FiUpload aria-hidden="true" />
              )}
            </span>
            <strong>
              {busy
                ? "Preparing your photo…"
                : "Click to upload or drop your photo here"}
            </strong>
            <small>JPG, PNG, or WebP · Up to 5 MB</small>
          </button>
          {kind === "makeup" && (
            <div className="button-row justify-center">
              <button
                type="button"
                className="button button-secondary"
                disabled={busy || cameraOpening}
                onClick={startCamera}
              >
                <FiCamera aria-hidden="true" />
                {cameraOpening ? "Opening camera…" : "Use my camera"}
              </button>
              {cameraOpening && (
                <button
                  type="button"
                  className="button button-ghost"
                  onClick={stopCamera}
                >
                  Cancel
                </button>
              )}
            </div>
          )}
        </>
      )}
      {(error || cameraError) && (
        <p className="notice notice-error mt-5" role="alert">
          {error || cameraError}
        </p>
      )}
      <div className="upload-tips">
        <FiInfo aria-hidden="true" />
        <p>
          {kind === "makeup"
            ? "Even lighting and a visible face give the best results. Keep hands and hair away from your eyes and lips."
            : "Face the camera, keep your arms relaxed, and use a simple background. Avoid covering your clothing with bags or hands."}
          <br />
          Your photo is sent for processing when you generate a look. Save it to
          your account only when you choose.
        </p>
      </div>
    </section>
  );
}
