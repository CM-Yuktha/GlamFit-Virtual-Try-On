"use client";

import React, { useRef, useState, useCallback, useEffect } from "react";
import { Montserrat } from "next/font/google";
import Link from "next/link";
import Image from "next/image";
import { FaArrowCircleLeft } from "react-icons/fa";

const alata = Montserrat({ weight: "800", subsets: ["latin"], display: "swap" });

const MAKEUP_COLORS: Record<string, { name: string; hex: string }[]> = {
  lipstick: [
    { name: "Crimson", hex: "#c0392b" },
    { name: "Rose",    hex: "#e91e8c" },
    { name: "Berry",   hex: "#8e24aa" },
    { name: "Coral",   hex: "#ff6b6b" },
    { name: "Nude",    hex: "#c68642" },
    { name: "Plum",    hex: "#4a0e2e" },
    { name: "Orange",  hex: "#e64a19" },
    { name: "Cherry",  hex: "#880e4f" },
  ],
  blush: [
    { name: "Peach",   hex: "#ffb347" },
    { name: "Pink",    hex: "#ff69b4" },
    { name: "Rose",    hex: "#ff007f" },
    { name: "Coral",   hex: "#ff6b6b" },
    { name: "Mauve",   hex: "#e0b0ff" },
    { name: "Berry",   hex: "#8e24aa" },
    { name: "Bronze",  hex: "#cd7f32" },
    { name: "Nude",    hex: "#c68642" },
  ],


  eyeshadow: [
    { name: "Smoky",   hex: "#1a1a2e" },
    { name: "Bronze",  hex: "#cd7f32" },
    { name: "Plum",    hex: "#4a0e2e" },
    { name: "Rose",    hex: "#e91e8c" },
    { name: "Gold",    hex: "#ffd700" },
    { name: "Teal",    hex: "#008080" },
    { name: "Copper",  hex: "#b87333" },
    { name: "Navy",    hex: "#000080" },
  ],
  foundation: [
    { name: "Porcelain", hex: "#f5e6d3" },
    { name: "Ivory",     hex: "#f0d9b5" },
    { name: "Sand",      hex: "#e8c99a" },
    { name: "Beige",     hex: "#d4a574" },
    { name: "Caramel",   hex: "#b8860b" },
    { name: "Mocha",     hex: "#8b5e3c" },
    { name: "Espresso",  hex: "#6b3a2a" },
    { name: "Ebony",     hex: "#3d1c0e" },
  ],
};

const MAKEUP_TYPES = [
  { id: "lipstick",   label: "💄 Lipstick"   },
  { id: "blush",      label: "😊 Blush"      },
  { id: "eyeshadow",  label: "👁 Eye Shadow" },
  { id: "foundation", label: "✨ Foundation" },
];

type MakeupType = "lipstick" | "blush" | "eyeshadow" | "foundation";

type Phase = "idle" | "processing" | "done" | "error";

type SavedLook = {
  id: string;
  createdAt: number;
  type: MakeupType;
  colorName: string;
  colorHex: string;
  intensity: number;
  sourceImage: string;
  resultImage: string;
};

const SAVED_LOOKS_KEY = "glamfit_saved_makeup_looks";

export default function TryOnStudio() {
  const [phase, setPhase]               = useState<Phase>("idle");
  const [sourceImage, setSourceImage]   = useState<string | null>(null);
  const [resultImage, setResultImage]   = useState<string | null>(null);
  const [showResult, setShowResult]     = useState(false);
  const [selectedColor, setSelectedColor] = useState(MAKEUP_COLORS.lipstick[0]);
  const [intensity, setIntensity]       = useState(0.75);
  const [errorMsg, setErrorMsg]         = useState("");
  const [cameraActive, setCameraActive] = useState(false);
  const [sourceFile, setSourceFile]     = useState<File | null>(null);
  const [selectedType, setSelectedType] = useState<MakeupType>("lipstick");
  const [savedLooks, setSavedLooks]     = useState<SavedLook[]>([]);
  const [saveNotice, setSaveNotice]     = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef     = useRef<HTMLVideoElement>(null);
  const streamRef    = useRef<MediaStream | null>(null);

  useEffect(() => () => stopCamera(), []);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(SAVED_LOOKS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as SavedLook[];
      if (Array.isArray(parsed)) {
        setSavedLooks(parsed);
      }
    } catch {
      // ignore malformed storage and continue with empty history
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(SAVED_LOOKS_KEY, JSON.stringify(savedLooks));
    } catch {
      // storage can fail in private mode or when quota is exceeded
    }
  }, [savedLooks]);

  useEffect(() => {
    if (!saveNotice) return;
    const timer = window.setTimeout(() => setSaveNotice(""), 2000);
    return () => window.clearTimeout(timer);
  }, [saveNotice]);

  // ── File upload ───────────────────────────────────────────────────────
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSourceFile(file);
    const reader = new FileReader();
    reader.onload = (ev) => {
      setSourceImage(ev.target?.result as string);
      setResultImage(null);
      setShowResult(false);
      setPhase("idle");
    };
    reader.readAsDataURL(file);
    // reset input so same file can be re-selected
    e.target.value = "";
  };

  // ── Camera ────────────────────────────────────────────────────────────
  const startCamera = async () => {
    setErrorMsg("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
      });
      streamRef.current = stream;
      setCameraActive(true);
      // wait for video element to be in DOM
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 100);
    } catch {
      setErrorMsg("Camera access denied. Please allow camera permissions in your browser.");
    }
  };

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraActive(false);
  };

  const capturePhoto = useCallback(() => {
    if (!videoRef.current) return;
    const v = videoRef.current;
    const canvas = document.createElement("canvas");
    canvas.width  = v.videoWidth  || 640;
    canvas.height = v.videoHeight || 480;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.save();
    ctx.scale(-1, 1);
    ctx.drawImage(v, -canvas.width, 0);
    ctx.restore();
    canvas.toBlob((blob) => {
      if (!blob) return;
      const file = new File([blob], "capture.jpg", { type: "image/jpeg" });
      setSourceFile(file);
      setSourceImage(canvas.toDataURL("image/jpeg", 0.92));
      setResultImage(null);
      setShowResult(false);
      setPhase("idle");
      stopCamera();
    }, "image/jpeg", 0.92);
  }, []);

  // ── Apply makeup ──────────────────────────────────────────────────────
  const applyMakeup = async () => {
    if (!sourceFile) return;
    setPhase("processing");
    setErrorMsg("");
    setShowResult(false);

    const form = new FormData();
    form.append("image", sourceFile);
    form.append("makeup_type", selectedType);
    form.append("color", selectedColor.hex);
    form.append("intensity", intensity.toString());
    form.append("makeup_type", selectedType);

    try {
      const res  = await fetch("/api/makeup", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || "Something went wrong.");
        setPhase("error");
        return;
      }
      setResultImage(data.result_image);
      setShowResult(true);
      setPhase("done");
    } catch {
      setErrorMsg("Could not reach the server. Make sure the ML service is running.");
      setPhase("error");
    }
  };

  const reset = () => {
    setSourceImage(null); setResultImage(null); setSourceFile(null);
    setShowResult(false); setPhase("idle"); setErrorMsg("");
  };

  const saveCurrentLook = () => {
    if (!sourceImage || !resultImage) return;

    const newLook: SavedLook = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      createdAt: Date.now(),
      type: selectedType,
      colorName: selectedColor.name,
      colorHex: selectedColor.hex,
      intensity,
      sourceImage,
      resultImage,
    };

    setSavedLooks((prev) => [newLook, ...prev].slice(0, 24));
    setSaveNotice("Saved to your looks");
  };

  const openSavedLook = (look: SavedLook) => {
    setSourceImage(look.sourceImage);
    setResultImage(look.resultImage);
    setSourceFile(null);
    setSelectedType(look.type);
    setSelectedColor({ name: look.colorName, hex: look.colorHex });
    setIntensity(look.intensity);
    setShowResult(true);
    setPhase("done");
    setErrorMsg("");
    stopCamera();
  };

  const deleteSavedLook = (id: string) => {
    setSavedLooks((prev) => prev.filter((look) => look.id !== id));
  };

  // ── Shared card style ─────────────────────────────────────────────────
  const card = "rounded-2xl border border-[#a855f7]/30 bg-black/30 backdrop-blur-sm p-4";
  const label = "text-white/50 text-[11px] uppercase tracking-widest mb-3 block";

  return (
    <div className="relative z-10 min-h-screen px-4 py-8 flex flex-col items-center">

      {/* Back */}
      <Link href="/select" className="fixed top-6 left-6 z-50">
        <button style={{
          display: "flex", alignItems: "center", gap: "8px",
          background: "linear-gradient(to right, #1f1f1f, #000)",
          border: "1px solid #6b21a8", borderRadius: "999px",
          padding: "8px 16px", color: "white", cursor: "pointer",
        }}>
          <FaArrowCircleLeft style={{ fontSize: "18px" }} />
        </button>
      </Link>

      {/* Title */}
      <h1 className={`${alata.className} text-center mb-10 mt-4`}>
        <div>
        <span style={{ color: "#d8b4fe", fontSize: "clamp(28px,5vw,48px)" }}>Glam</span>
        <span style={{ color: "#a855f7", fontSize: "clamp(28px,5vw,48px)" }}>Fit</span>
        </div>
        <div>
          <span style={{ color: "#f472b6", fontSize: "clamp(18px,3vw,28px)", fontWeight: 400 }}>
            Try-On Studio
          </span>
        </div>
      </h1>

      <div style={{
        width: "100%", maxWidth: "1024px",
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
        gap: "28px",
      }}>

        {/* ── LEFT: Photo ───────────────────────────────────────────────── */}
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <span className={label}>1. Your Photo</span>

          {/* Photo / Camera box */}
          <div style={{
            position: "relative", width: "100%", aspectRatio: "3/4",
            borderRadius: "20px", overflow: "hidden",
            border: "1px solid rgba(168,85,247,0.3)",
            background: "rgba(0,0,0,0.4)",
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            {/* Camera live view */}
            {cameraActive && (
              <>
                <video
                  ref={videoRef}
                  autoPlay playsInline muted
                  style={{
                    width: "100%", height: "100%",
                    objectFit: "cover", transform: "scaleX(-1)",
                  }}
                />
                {/* Shutter button */}
                <button
                  onClick={capturePhoto}
                  style={{
                    position: "absolute", bottom: "20px",
                    left: "50%", transform: "translateX(-50%)",
                    width: "60px", height: "60px", borderRadius: "50%",
                    background: "white", border: "4px solid #ec4899",
                    cursor: "pointer", boxShadow: "0 0 20px #ec489966",
                  }}
                />
                <button
                  onClick={stopCamera}
                  style={{
                    position: "absolute", top: "12px", right: "12px",
                    background: "rgba(0,0,0,0.6)", border: "1px solid #f4727255",
                    color: "#f47272", borderRadius: "8px",
                    padding: "4px 10px", fontSize: "12px", cursor: "pointer",
                  }}>
                  Cancel
                </button>
              </>
            )}

            {/* Photo preview */}
            {!cameraActive && sourceImage && (
              <>
                <Image
                  src={showResult && resultImage ? resultImage : sourceImage}
                  alt="preview"
                  fill
                  unoptimized
                  style={{ objectFit: "cover" }}
                />
                {/* Before / After toggle */}
                {resultImage && (
                  <div style={{
                    position: "absolute", top: "12px", right: "12px",
                    display: "flex", gap: "6px",
                  }}>
                    {["Before", "After"].map((label, i) => (
                      <button
                        key={label}
                        onClick={() => setShowResult(i === 1)}
                        style={{
                          padding: "4px 12px", borderRadius: "999px",
                          fontSize: "12px", fontWeight: 700, cursor: "pointer",
                          border: "none",
                          background: (i === 0 ? !showResult : showResult)
                            ? "linear-gradient(to right,#7c3aed,#db2777)"
                            : "rgba(255,255,255,0.1)",
                          color: (i === 0 ? !showResult : showResult)
                            ? "white" : "rgba(255,255,255,0.5)",
                          boxShadow: (i === 0 ? !showResult : showResult)
                            ? "0 0 12px #db277755" : "none",
                        }}>
                        {label}
                      </button>
                    ))}
                  </div>
                )}
                {/* Clear */}
                <button
                  onClick={reset}
                  style={{
                    position: "absolute", bottom: "12px", right: "12px",
                    background: "rgba(0,0,0,0.6)", border: "1px solid rgba(255,255,255,0.1)",
                    color: "rgba(255,255,255,0.5)", borderRadius: "8px",
                    padding: "4px 10px", fontSize: "12px", cursor: "pointer",
                  }}>
                  ✕ Clear
                </button>
              </>
            )}

            {/* Empty state */}
            {!cameraActive && !sourceImage && (
              <div style={{ textAlign: "center", color: "rgba(255,255,255,0.2)" }}>
                <div style={{ fontSize: "48px", marginBottom: "8px" }}>👤</div>
                <p style={{ fontSize: "14px" }}>Upload or take a photo</p>
              </div>
            )}
          </div>

          {/* Buttons */}
          {!cameraActive && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              <button
                onClick={() => fileInputRef.current?.click()}
                style={{
                  padding: "12px", borderRadius: "14px",
                  background: "rgba(168,85,247,0.1)",
                  border: "1px solid rgba(168,85,247,0.4)",
                  color: "rgba(255,255,255,0.8)", fontSize: "14px", cursor: "pointer",
                }}>
                📁 {sourceImage ? "Change" : "Upload Photo"}
              </button>
              <button
                onClick={startCamera}
                style={{
                  padding: "12px", borderRadius: "14px",
                  background: "rgba(236,72,153,0.1)",
                  border: "1px solid rgba(236,72,153,0.4)",
                  color: "rgba(255,255,255,0.8)", fontSize: "14px", cursor: "pointer",
                }}>
                📷 {sourceImage ? "Retake" : "Use Camera"}
              </button>
              <input
                ref={fileInputRef} type="file"
                accept="image/jpeg,image/png,image/webp"
                style={{ display: "none" }}
                onChange={handleFileChange}
              />
            </div>
          )}
        </div>

        {/* ── RIGHT: Controls ───────────────────────────────────────────── */}
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <span className={label}>2. Choose Your Look</span>

          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
  {MAKEUP_TYPES.map((t) => (
    <button
      key={t.id}
      onClick={() => {
        setSelectedType(t.id as MakeupType);
        setSelectedColor(MAKEUP_COLORS[t.id][0]);
        setResultImage(null);
        setShowResult(false);
        setPhase("idle");
      }}
      style={{
        padding: "8px 16px", borderRadius: "999px",
        fontSize: "13px", fontWeight: 700, cursor: "pointer",
        border: "none",
        background: selectedType === t.id
          ? "linear-gradient(to right, #7c3aed, #db2777)"
          : "rgba(255,255,255,0.05)",
        color: selectedType === t.id ? "white" : "rgba(255,255,255,0.35)",
        boxShadow: selectedType === t.id ? "0 0 14px #db277740" : "none",
        transition: "all 0.15s ease",
      }}>
      {t.label}
    </button>
  ))}
</div>

          {/* Color swatches */}
          <div className={card}>
            <span className={label}>Lip Color</span>
            <div style={{
              display: "grid", gridTemplateColumns: "repeat(4, 1fr)",
              gap: "12px",
            }}>
              {MAKEUP_COLORS[selectedType].map((c) => {
                const active = selectedColor.hex === c.hex;
                return (
                  <button
                    key={c.hex}
                    onClick={() => setSelectedColor(c)}
                    style={{
                      display: "flex", flexDirection: "column",
                      alignItems: "center", gap: "6px",
                      background: "none", border: "none", cursor: "pointer",
                      padding: "4px",
                    }}>
                    <div style={{
                      width: "40px", height: "40px", borderRadius: "50%",
                      backgroundColor: c.hex,
                      border: active ? "3px solid white" : "2px solid rgba(255,255,255,0.2)",
                      transform: active ? "scale(1.15)" : "scale(1)",
                      transition: "all 0.15s ease",
                      boxShadow: active ? `0 0 14px ${c.hex}` : "none",
                      flexShrink: 0,
                    }} />
                    <span style={{
                      fontSize: "11px",
                      color: active ? "white" : "rgba(255,255,255,0.4)",
                    }}>{c.name}</span>
                  </button>
                );
              })}
            </div>

            {/* Selected preview */}
            <div style={{
              marginTop: "14px", display: "flex", alignItems: "center", gap: "12px",
              padding: "10px 14px", borderRadius: "12px",
              background: "rgba(0,0,0,0.3)",
              border: "1px solid rgba(255,255,255,0.06)",
            }}>
              <div style={{
                width: "32px", height: "32px", borderRadius: "50%",
                backgroundColor: selectedColor.hex, flexShrink: 0,
                border: "1px solid rgba(255,255,255,0.2)",
              }} />
              <div>
                <p style={{ color: "white", fontSize: "14px", fontWeight: 600, margin: 0 }}>
                  {selectedColor.name}
                </p>
                <p style={{ color: "rgba(255,255,255,0.35)", fontSize: "12px",
                  fontFamily: "monospace", margin: 0 }}>
                  {selectedColor.hex}
                </p>
              </div>
            </div>
          </div>

          {/* Intensity */}
          <div className={card}>
            <div style={{ display: "flex", justifyContent: "space-between",
              alignItems: "center", marginBottom: "10px" }}>
              <span className={label} style={{ margin: 0 }}>Intensity</span>
              <span style={{ color: "rgba(255,255,255,0.7)", fontSize: "13px",
                fontFamily: "monospace" }}>
                {Math.round(intensity * 100)}%
              </span>
            </div>
            <input
              type="range" min={0.2} max={1.0} step={0.05}
              value={intensity}
              onChange={(e) => setIntensity(parseFloat(e.target.value))}
              style={{ width: "100%", cursor: "pointer", accentColor: "#a855f7" }}
            />
            <div style={{ display: "flex", justifyContent: "space-between",
              color: "rgba(255,255,255,0.2)", fontSize: "11px", marginTop: "4px" }}>
              <span>Sheer</span><span>Full</span>
            </div>
          </div>

          {/* Apply button */}
          <button
            onClick={applyMakeup}
            disabled={!sourceFile || phase === "processing"}
            style={{
              padding: "16px", borderRadius: "16px",
              fontSize: "16px", fontWeight: 700, cursor: !sourceFile ? "not-allowed" : "pointer",
              border: "none",
              background: !sourceFile || phase === "processing"
                ? "rgba(255,255,255,0.05)"
                : "linear-gradient(to right, #7c3aed, #db2777)",
              color: !sourceFile || phase === "processing"
                ? "rgba(255,255,255,0.2)" : "white",
              boxShadow: !sourceFile || phase === "processing"
                ? "none" : "0 0 24px #db277755",
              transition: "all 0.2s ease",
            }}>
            {phase === "processing" ? (
              <span style={{ display: "flex", alignItems: "center",
                justifyContent: "center", gap: "10px" }}>
                <span style={{
                  width: "18px", height: "18px", borderRadius: "50%",
                  border: "2px solid rgba(255,255,255,0.3)",
                  borderTopColor: "white", display: "inline-block",
                  animation: "spin 0.7s linear infinite",
                }} />
                Applying…
              </span>
            ) : phase === "done"
              ? "✨ Try Another Color"
              : `✨ Apply ${selectedType.charAt(0).toUpperCase() + selectedType.slice(1)}`}
          </button>

          {/* Save current result */}
          <button
            onClick={saveCurrentLook}
            disabled={!resultImage}
            style={{
              padding: "12px", borderRadius: "14px",
              fontSize: "14px", fontWeight: 700,
              cursor: resultImage ? "pointer" : "not-allowed",
              border: "1px solid rgba(34,197,94,0.4)",
              background: resultImage
                ? "rgba(34,197,94,0.14)"
                : "rgba(255,255,255,0.04)",
              color: resultImage ? "#bbf7d0" : "rgba(255,255,255,0.25)",
              transition: "all 0.2s ease",
            }}>
            💾 Save This Look
          </button>

          {saveNotice && (
            <div style={{
              padding: "10px 12px", borderRadius: "12px",
              background: "rgba(34,197,94,0.12)",
              border: "1px solid rgba(34,197,94,0.35)",
              color: "#86efac", fontSize: "13px",
            }}>
              {saveNotice}
            </div>
          )}

          {/* Error */}
          {phase === "error" && (
            <div style={{
              padding: "14px", borderRadius: "14px",
              background: "rgba(220,38,38,0.1)", border: "1px solid rgba(220,38,38,0.3)",
              color: "#fca5a5", fontSize: "13px",
            }}>
              ⚠ {errorMsg}
            </div>
          )}

          {/* Success hint */}
          {phase === "done" && (
            <div style={{
              padding: "14px", borderRadius: "14px", textAlign: "center",
              background: "rgba(126,34,206,0.15)",
              border: "1px solid rgba(168,85,247,0.3)",
              color: "#d8b4fe", fontSize: "13px",
            }}>
              Use <strong style={{ color: "white" }}>Before / After</strong> on the photo to compare
            </div>
          )}

          {/* Saved looks */}
          <div className={card}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span className={label} style={{ marginBottom: 0 }}>Saved Looks ({savedLooks.length})</span>
              {savedLooks.length > 0 && (
                <button
                  onClick={() => setSavedLooks([])}
                  style={{
                    background: "transparent",
                    border: "1px solid rgba(255,255,255,0.12)",
                    color: "rgba(255,255,255,0.6)",
                    borderRadius: "8px",
                    padding: "4px 8px",
                    fontSize: "11px",
                    cursor: "pointer",
                  }}>
                  Clear All
                </button>
              )}
            </div>

            {savedLooks.length === 0 ? (
              <p style={{ marginTop: "10px", color: "rgba(255,255,255,0.35)", fontSize: "13px" }}>
                Save a finished makeup try-on and it will appear here.
              </p>
            ) : (
              <div style={{
                marginTop: "12px",
                display: "grid",
                gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                gap: "10px",
              }}>
                {savedLooks.map((look) => (
                  <div
                    key={look.id}
                    style={{
                      border: "1px solid rgba(255,255,255,0.1)",
                      borderRadius: "12px",
                      overflow: "hidden",
                      background: "rgba(255,255,255,0.03)",
                    }}>
                    <div style={{ position: "relative", width: "100%", aspectRatio: "4/5" }}>
                      <Image
                        src={look.resultImage}
                        alt={`${look.type} look`}
                        fill
                        unoptimized
                        style={{ objectFit: "cover" }}
                      />
                    </div>
                    <div style={{ padding: "8px" }}>
                      <p style={{ margin: 0, color: "white", fontSize: "12px", fontWeight: 600 }}>
                        {look.type.charAt(0).toUpperCase() + look.type.slice(1)} · {look.colorName}
                      </p>
                      <p style={{ margin: "2px 0 8px", color: "rgba(255,255,255,0.45)", fontSize: "11px" }}>
                        {new Date(look.createdAt).toLocaleString()}
                      </p>
                      <div style={{ display: "flex", gap: "6px" }}>
                        <button
                          onClick={() => openSavedLook(look)}
                          style={{
                            flex: 1,
                            border: "none",
                            borderRadius: "8px",
                            padding: "6px",
                            fontSize: "11px",
                            cursor: "pointer",
                            background: "linear-gradient(to right, #7c3aed, #db2777)",
                            color: "white",
                          }}>
                          View
                        </button>
                        <button
                          onClick={() => deleteSavedLook(look.id)}
                          style={{
                            flex: 1,
                            border: "1px solid rgba(239,68,68,0.35)",
                            borderRadius: "8px",
                            padding: "6px",
                            fontSize: "11px",
                            cursor: "pointer",
                            background: "rgba(239,68,68,0.1)",
                            color: "#fca5a5",
                          }}>
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Spinner keyframe */}
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}