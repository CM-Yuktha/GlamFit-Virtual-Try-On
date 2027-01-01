"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import { generateLook, SessionExpiredError } from "@/lib/studio/api";
import { initialSettings, lookTitle } from "@/lib/studio/catalog";
import { initialStudioState, studioReducer } from "@/lib/studio/reducer";
import type { StudioKind, StudioSettings } from "@/lib/studio/types";

export function useStudio(kind: StudioKind, prefill?: StudioSettings) {
  const [state, dispatch] = useReducer(studioReducer, initialStudioState);
  const [settings, setSettings] = useState<StudioSettings>(
    () => prefill ?? initialSettings(kind),
  );
  const [sessionExpired, setSessionExpired] = useState(false);
  const request = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      request.current?.abort();
      request.current = null;
    },
    [],
  );
  useEffect(() => {
    const url = state.photo?.url;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [state.photo]);
  useEffect(() => {
    const customUrl =
      settings.kind === "clothes" ? settings.customGarment?.url : undefined;
    return () => {
      if (customUrl) URL.revokeObjectURL(customUrl);
    };
  }, [settings]);

  function abortInFlight() {
    if (request.current) {
      request.current.abort();
      request.current = null;
    }
  }

  function cancel() {
    abortInFlight();
    dispatch({ type: "cancel" });
  }

  function selectPhoto(file: File) {
    abortInFlight();
    dispatch({
      type: "photo",
      photo: { file, url: URL.createObjectURL(file) },
    });
  }

  function changeSettings(value: StudioSettings) {
    abortInFlight();
    setSettings(value);
    dispatch({ type: "style" });
  }

  async function runGeneration(activeSettings: StudioSettings) {
    if (
      !state.photo ||
      request.current ||
      (activeSettings.kind === "clothes" &&
        !activeSettings.garmentId &&
        !activeSettings.customGarment)
    )
      return;
    const controller = new AbortController();
    request.current = controller;
    setSessionExpired(false);
    dispatch({ type: "start" });
    const timeout = window.setTimeout(
      () => controller.abort("timeout"),
      kind === "clothes" ? 125_000 : 45_000,
    );
    try {
      const image = await generateLook(
        state.photo.file,
        activeSettings,
        controller.signal,
      );
      if (request.current !== controller) return;
      dispatch({
        type: "success",
        result: {
          id: crypto.randomUUID(),
          image,
          settings: activeSettings,
          title: lookTitle(activeSettings),
        },
      });
    } catch (error) {
      if (request.current !== controller) return;
      setSessionExpired(error instanceof SessionExpiredError);
      dispatch({
        type: "failure",
        error: controller.signal.aborted
          ? "This is taking longer than expected. Your photo and choices are ready for another try."
          : error instanceof Error
            ? error.message
            : "Couldn’t generate this look. Please try again.",
      });
    } finally {
      window.clearTimeout(timeout);
      if (request.current === controller) request.current = null;
    }
  }

  async function generate() {
    await runGeneration(settings);
  }

  async function regenerateVariation() {
    if (settings.kind !== "clothes") {
      await runGeneration(settings);
      return;
    }
    const nextSeed = Math.floor(Math.random() * 1_000_000) + 1;
    const nextSettings: StudioSettings = { ...settings, seed: nextSeed };
    setSettings(nextSettings);
    await runGeneration(nextSettings);
  }

  function reset() {
    abortInFlight();
    setSettings(initialSettings(kind));
    dispatch({ type: "reset" });
  }

  return {
    state,
    settings,
    sessionExpired,
    dispatch,
    selectPhoto,
    changeSettings,
    generate,
    regenerateVariation,
    cancel,
    reset,
  };
}
