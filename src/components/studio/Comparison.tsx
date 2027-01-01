"use client";

import Image from "next/image";
import { m, useReducedMotion } from "motion/react";
import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { FiCode } from "react-icons/fi";

type ViewMode = "before" | "split" | "after";

export function Comparison({
  source,
  result,
  title,
}: {
  source: string;
  result: string;
  title: string;
}) {
  const [selected, setSelected] = useState<ViewMode>("after");
  const [shown, setShown] = useState<ViewMode>("after");
  const [split, setSplit] = useState(50);
  const [ready, setReady] = useState<{ before: boolean; after: boolean }>({
    before: false,
    after: false,
  });
  const [failed, setFailed] = useState<{ before: boolean; after: boolean }>({
    before: false,
    after: false,
  });
  const readyRef = useRef({ before: false, after: false });
  const frameRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const reduced = useReducedMotion();

  function isModeReady(mode: ViewMode) {
    if (mode === "split") return ready.before && ready.after;
    return ready[mode];
  }

  function isModeFailed(mode: ViewMode) {
    if (mode === "split") return failed.before || failed.after;
    return failed[mode];
  }

  function select(mode: ViewMode) {
    setSelected(mode);
    if (isModeReady(mode) || isModeFailed(mode)) setShown(mode);
  }

  function markReady(side: "before" | "after") {
    readyRef.current[side] = true;
    setReady({ ...readyRef.current });
    if (
      selected === side ||
      (selected === "split" &&
        readyRef.current.before &&
        readyRef.current.after)
    ) {
      setShown(selected);
    }
  }

  function updateSplitFromClientX(clientX: number) {
    const rect = frameRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplit(Math.max(0, Math.min(100, pct)));
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (shown !== "split") return;
    dragging.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    updateSplitFromClientX(event.clientX);
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!dragging.current || shown !== "split") return;
    updateSplitFromClientX(event.clientX);
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    if (!dragging.current) return;
    dragging.current = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  function onHandleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const step = event.shiftKey ? 1 : 5;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      setSplit((prev) => Math.max(0, prev - step));
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      setSplit((prev) => Math.min(100, prev + step));
    } else if (event.key === "Home") {
      event.preventDefault();
      setSplit(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setSplit(100);
    }
  }

  const splitActive = shown === "split";
  const showBefore = splitActive || shown === "before";
  const showAfter = splitActive || shown === "after";

  return (
    <div className="comparison">
      <div className="comparison-toolbar">
        <div
          className="segmented"
          role="group"
          aria-label="Before and after comparison"
        >
          {(
            [
              ["before", "Before"],
              ["split", "Split"],
              ["after", "After"],
            ] as const
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              className="segment"
              aria-pressed={selected === mode}
              onClick={() => select(mode)}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="technical">A NEW PERSPECTIVE</span>
      </div>
      <div
        ref={frameRef}
        className={`photo-frame${splitActive ? " comparison-split-frame" : ""}`}
        aria-busy={!isModeReady(selected) && !isModeFailed(selected)}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <m.div
          className="comparison-layer"
          initial={false}
          animate={{ opacity: showBefore ? 1 : 0 }}
          transition={{ duration: reduced || splitActive ? 0 : 0.25 }}
          aria-hidden={!showBefore}
        >
          <Image
            src={source}
            alt="Your original photo"
            fill
            sizes="(max-width: 900px) 90vw, 620px"
            unoptimized
            onLoad={() => markReady("before")}
            onError={() =>
              setFailed((previous) => ({ ...previous, before: true }))
            }
          />
        </m.div>
        <m.div
          className="comparison-layer"
          initial={false}
          animate={{ opacity: showAfter ? 1 : 0 }}
          transition={{ duration: reduced || splitActive ? 0 : 0.25 }}
          style={
            splitActive ? { clipPath: `inset(0 0 0 ${split}%)` } : undefined
          }
          aria-hidden={!showAfter}
        >
          <Image
            src={result}
            alt={`Generated look: ${title}`}
            fill
            sizes="(max-width: 900px) 90vw, 620px"
            unoptimized
            onLoad={() => markReady("after")}
            onError={() =>
              setFailed((previous) => ({ ...previous, after: true }))
            }
          />
        </m.div>
        {splitActive && (
          <>
            <span className="split-badge split-badge-before technical">
              BEFORE
            </span>
            <span className="split-badge split-badge-after technical">
              AFTER
            </span>
            <div
              className="split-divider"
              style={{ left: `${split}%` }}
              role="slider"
              tabIndex={0}
              aria-label="Before and after split position"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(split)}
              aria-valuetext={`${Math.round(split)}% original, ${Math.round(100 - split)}% generated`}
              onKeyDown={onHandleKeyDown}
            >
              <span className="split-handle" aria-hidden="true">
                <FiCode />
              </span>
            </div>
          </>
        )}
      </div>
      {isModeFailed(selected) && (
        <p role="alert" className="notice notice-error mt-3">
          This image couldn’t load. Refresh the page to renew its preview link.
        </p>
      )}
      <p className="photo-caption" aria-live="polite">
        <span>
          {isModeFailed(selected)
            ? "Preview unavailable"
            : !isModeReady(selected)
              ? "Loading your preview…"
              : splitActive
                ? "Drag divider to compare before and after"
                : shown === "after"
                  ? "Your generated look"
                  : "Your original photo"}
        </span>
        <span className="technical">BEFORE / AFTER</span>
      </p>
    </div>
  );
}
