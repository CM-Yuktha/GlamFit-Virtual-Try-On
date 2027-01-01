"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { m, useReducedMotion } from "motion/react";
import { FiArrowLeft, FiArrowRight, FiCheck, FiStar } from "react-icons/fi";
import { useStudio } from "@/hooks/useStudio";
import { PhotoUpload } from "./PhotoUpload";
import { StyleControls } from "./StyleControls";
import { ResultPanel } from "./ResultPanel";
import { StudioPhoto } from "./StudioPhoto";
import { ProcessingPanel } from "./ProcessingPanel";
import type {
  StudioKind,
  StudioSettings,
  StudioStep,
} from "@/lib/studio/types";

const steps = ["Your photo", "Your style", "Your look"];

export function Studio({
  kind,
  initialSettings,
}: {
  kind: StudioKind;
  initialSettings?: StudioSettings;
}) {
  const studio = useStudio(kind, initialSettings);
  const { state, settings } = studio;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const previousStep = useRef(state.step);
  const processing = state.status === "processing";
  const ready =
    settings.kind === "makeup" ||
    !!settings.garmentId ||
    !!settings.customGarment;
  const reduced = useReducedMotion();

  useEffect(() => {
    if (previousStep.current !== state.step) {
      headingRef.current?.focus({ preventScroll: true });
      headingRef.current?.scrollIntoView({
        block: "start",
        behavior: "instant",
      });
      previousStep.current = state.step;
    }
  }, [state.step]);

  return (
    <div className="container page-section">
      <Link className="back-link" href="/select">
        <FiArrowLeft aria-hidden="true" /> All studios
      </Link>
      <div className="studio-heading">
        <div className="page-heading">
          <p className="eyebrow">A little room to experiment</p>
          <h1>
            {kind === "makeup" ? "The makeup studio" : "The wardrobe studio"}
          </h1>
          <p>
            {kind === "makeup"
              ? "A fresh shade. A layered look. Find the combination that feels like you."
              : "Your photo, a curated or custom garment, and a little style inspiration."}
          </p>
        </div>
        <span className="studio-badge technical">
          {kind === "makeup"
            ? "THE DIGITAL BEAUTY LAB"
            : "YOUR VIRTUAL SHOWROOM"}
        </span>
      </div>
      <ol className="stepper" aria-label="Try-on progress">
        {steps.map((label, index) => {
          const step = (index + 1) as StudioStep;
          const enabled =
            !processing &&
            (step === 1 ||
              (step === 2 && !!state.photo) ||
              (step === 3 && !!state.result));
          return (
            <li key={label}>
              <button
                type="button"
                className="step-button"
                disabled={!enabled}
                aria-current={state.step === step ? "step" : undefined}
                onClick={() => studio.dispatch({ type: "navigate", step })}
              >
                <span className="step-number">
                  {step < state.step ? <FiCheck aria-label="Complete" /> : step}
                </span>
                {label}
              </button>
            </li>
          );
        })}
      </ol>
      <h2 ref={headingRef} tabIndex={-1} className="sr-only">
        Step {state.step}: {steps[state.step - 1]}
      </h2>
      <m.div
        key={state.step}
        initial={reduced ? false : { opacity: 0.55, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: "easeOut" }}
      >
        {state.step === 1 && (
          <>
            <PhotoUpload kind={kind} onPhoto={studio.selectPhoto} />
            {state.photo && (
              <div className="button-row justify-center">
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={() => studio.dispatch({ type: "navigate", step: 2 })}
                >
                  Keep current photo <FiArrowRight aria-hidden="true" />
                </button>
              </div>
            )}
          </>
        )}
        {state.step === 2 && state.photo && (
          <div className="studio-grid">
            <StudioPhoto
              source={state.photo.url}
              onChange={() => studio.dispatch({ type: "navigate", step: 1 })}
            />
            <section className="panel controls-panel">
              <StyleControls
                settings={settings}
                onChange={studio.changeSettings}
              />
              <div className="studio-actions">
                <button
                  type="button"
                  className="button button-ghost"
                  onClick={() => studio.dispatch({ type: "navigate", step: 1 })}
                >
                  <FiArrowLeft aria-hidden="true" /> Photo
                </button>
                <button
                  type="button"
                  className="button button-primary"
                  disabled={!ready}
                  onClick={studio.generate}
                >
                  <FiStar aria-hidden="true" /> Generate my look
                </button>
              </div>
              {!ready && (
                <p className="field-hint mt-3">
                  Choose a garment or upload your own to continue.
                </p>
              )}
            </section>
          </div>
        )}
        {state.step === 3 && processing && state.photo && (
          <ProcessingPanel
            source={state.photo.url}
            settings={settings}
            onCancel={studio.cancel}
          />
        )}
        {state.step === 3 && state.status === "error" && (
          <section className="panel processing">
            <h2>Let’s give that another try.</h2>
            <p className="notice notice-error" role="alert">
              {state.error}
            </p>
            <div className="button-row">
              {studio.sessionExpired ? (
                <Link
                  className="button button-primary"
                  href={`/loginsignup?next=${kind === "makeup" ? "/tryon" : "/clothes"}`}
                >
                  Sign in again
                </Link>
              ) : (
                <button
                  type="button"
                  className="button button-primary"
                  onClick={studio.generate}
                >
                  Retry generation
                </button>
              )}
              <button
                type="button"
                className="button button-secondary"
                onClick={studio.cancel}
              >
                Back to my choices
              </button>
            </div>
          </section>
        )}
        {state.step === 3 && state.result && state.photo && (
          <ResultPanel
            key={state.result.id}
            photo={state.photo}
            result={state.result}
            onEdit={() => studio.dispatch({ type: "navigate", step: 2 })}
            onVariation={
              kind === "clothes" ? studio.regenerateVariation : undefined
            }
            onReset={studio.reset}
          />
        )}
      </m.div>
    </div>
  );
}
