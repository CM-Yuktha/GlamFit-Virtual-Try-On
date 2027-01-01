"use client";

import { useEffect, useRef, useState } from "react";

export function useCamera() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const attempt = useRef(0);
  const [active, setActive] = useState(false);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState("");

  useEffect(
    () => () => {
      attempt.current++;
      streamRef.current?.getTracks().forEach((track) => track.stop());
    },
    [],
  );
  useEffect(() => {
    if (active && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      void videoRef.current
        .play()
        .catch(() => setError("Tap the video to start your camera preview."));
    }
  }, [active]);

  function stop() {
    attempt.current++;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setActive(false);
    setOpening(false);
    setError("");
  }

  async function start() {
    const current = ++attempt.current;
    setError("");
    setOpening(true);
    try {
      if (!navigator.mediaDevices?.getUserMedia)
        throw new Error(
          "Camera access requires HTTPS or localhost. You can upload a photo instead.",
        );
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 1280 },
          height: { ideal: 960 },
        },
        audio: false,
      });
      if (attempt.current !== current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      setActive(true);
    } catch (cause) {
      if (attempt.current !== current) return;
      setError(
        cause instanceof DOMException
          ? "Couldn’t open the camera. Check camera permissions, or upload a photo instead."
          : cause instanceof Error
            ? cause.message
            : "Camera is unavailable. Please upload a photo.",
      );
    } finally {
      if (attempt.current === current) setOpening(false);
    }
  }

  async function capture(): Promise<File> {
    const video = videoRef.current;
    if (!video || video.readyState < 2 || !video.videoWidth)
      throw new Error(
        "The camera is still getting ready. Try again in a moment.",
      );
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Couldn’t capture your photo.");
    context.translate(canvas.width, 0);
    context.scale(-1, 1);
    context.drawImage(video, 0, 0);
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (value) =>
          value
            ? resolve(value)
            : reject(new Error("Couldn’t capture your photo.")),
        "image/jpeg",
        0.9,
      ),
    );
    stop();
    return new File([blob], "selfie.jpg", { type: "image/jpeg" });
  }

  return { videoRef, active, opening, error, start, stop, capture };
}
