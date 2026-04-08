"use client";
/* eslint-disable @next/next/no-img-element */

import React, { useRef, useState, useEffect } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Montserrat } from "next/font/google";
import Link from "next/link";
import { FaArrowCircleLeft } from "react-icons/fa";

gsap.registerPlugin(ScrollTrigger);

const alata = Montserrat({ weight: "800", subsets: ["latin"], display: "swap" });

const DRESSES = [
  { id: 1, src: "/dresses/dress1.png", name: "Floral Sundress"    },
  { id: 2, src: "/dresses/dress2.png", name: "Evening Gown"       },
  { id: 3, src: "/dresses/dress3.png", name: "Casual Chic"        },
  { id: 4, src: "/dresses/dress4.png", name: "Boho Maxi"          },
  { id: 5, src: "/dresses/dress5.png", name: "Party Dress"        },
  { id: 6, src: "/dresses/dress6.png", name: "Summer Wrap"        },
];

type Phase = "browse" | "tryon" | "processing" | "done" | "error";

export default function ClothesStudio() {
  const [phase, setPhase]                 = useState<Phase>("browse");
  const [selectedDress, setSelectedDress] = useState<typeof DRESSES[0] | null>(null);
  const [personImage, setPersonImage]     = useState<string | null>(null);
  const [personFile, setPersonFile]       = useState<File | null>(null);
  const [resultImage, setResultImage]     = useState<string | null>(null);
  const [showResult, setShowResult]       = useState(false);
  const [errorMsg, setErrorMsg]           = useState("");
  const [hoveredId, setHoveredId]         = useState<number | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const galleryRef   = useRef<HTMLDivElement>(null);

  // ── GSAP entrance animation ──────────────────────────────────────────
  useEffect(() => {
    if (phase !== "browse" || !galleryRef.current) return;
    const cards = galleryRef.current.querySelectorAll(".dress-card");
    gsap.fromTo(cards,
      { opacity: 0, y: 60, scale: 0.9 },
      {
        opacity: 1, y: 0, scale: 1,
        duration: 0.6, stagger: 0.1, ease: "power3.out",
        delay: 0.2,
      }
    );
  }, [phase]);

  // ── File upload ───────────────────────────────────────────────────────
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPersonFile(file);
    const reader = new FileReader();
    reader.onload = (ev) => setPersonImage(ev.target?.result as string);
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  // ── Select dress → enter try-on view ─────────────────────────────────
  const selectDress = (dress: typeof DRESSES[0]) => {
    setSelectedDress(dress);
    setPhase("tryon");
    setResultImage(null);
    setShowResult(false);
    setErrorMsg("");
  };

  // ── Apply try-on ──────────────────────────────────────────────────────
  const applyTryOn = async () => {
    if (!personFile || !selectedDress) return;
    setPhase("processing");
    setErrorMsg("");

    try {
      // FIX: Check that garment image actually loads before sending
      const garmentRes  = await fetch(selectedDress.src);
      if (!garmentRes.ok) {
        setErrorMsg(`Could not load dress image (${garmentRes.status}). Make sure /public/dresses/ images exist.`);
        setPhase("error");
        return;
      }
      const garmentBlob = await garmentRes.blob();
      const garmentFile = new File([garmentBlob], "garment.png",
        { type: garmentBlob.type || "image/png" });

      const form = new FormData();
      form.append("person_image", personFile);
      form.append("cloth_image",  garmentFile);
      form.append("garment_description", selectedDress.name); // FIX: was missing entirely

      const res  = await fetch("/api/clothes", { method: "POST", body: form });
      const data = await res.json();

      if (!res.ok || !data.result_url) {
        setErrorMsg(data.error || "Something went wrong.");
        setPhase("error");
        return;
      }

      setResultImage(data.result_url);
      setShowResult(true);
      setPhase("done");

    } catch (err) {
      setErrorMsg(`Could not connect: ${String(err)}`);
      setPhase("error");
    }
  };

  const reset = () => {
    setPersonImage(null);
    setPersonFile(null);
    setResultImage(null);
    setShowResult(false);
    setPhase("tryon");
    setErrorMsg("");
  };

  // ════════════════════════════════════════════════════════════════════════
  // BROWSE VIEW
  // ════════════════════════════════════════════════════════════════════════
  if (phase === "browse") {
    return (
      <div className="relative z-10 min-h-screen px-4 py-8 flex flex-col items-center">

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
        <h1 className={`${alata.className} text-center mb-2 mt-4`}>
          <div>
            <span style={{ color: "#d8b4fe", fontSize: "clamp(28px,5vw,48px)" }}>Glam</span>
            <span style={{ color: "#a855f7", fontSize: "clamp(28px,5vw,48px)" }}>Fit</span>
          </div>
          <div>
            <span style={{ color: "#f472b6", fontSize: "clamp(16px,2.5vw,22px)", fontWeight: 400 }}>
              Virtual Wardrobe
            </span>
          </div>
        </h1>

        <p style={{
          color: "rgba(255,255,255,0.35)", fontSize: "14px",
          marginBottom: "48px", letterSpacing: "2px",
          textTransform: "uppercase",
        }}>
          Pick a dress to try on
        </p>

        {/* Dress Grid */}
        <div
          ref={galleryRef}
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))",
            gap: "24px", width: "100%", maxWidth: "1100px",
          }}
        >
          {DRESSES.map((dress) => (
            <div
              key={dress.id}
              className="dress-card"
              onClick={() => selectDress(dress)}
              onMouseEnter={() => setHoveredId(dress.id)}
              onMouseLeave={() => setHoveredId(null)}
              style={{
                borderRadius: "20px", overflow: "hidden",
                border: hoveredId === dress.id
                  ? "1px solid rgba(168,85,247,0.9)"
                  : "1px solid rgba(168,85,247,0.25)",
                background: "rgba(0,0,0,0.4)",
                cursor: "pointer",
                transform: hoveredId === dress.id ? "translateY(-8px) scale(1.02)" : "translateY(0) scale(1)",
                transition: "all 0.25s ease",
                boxShadow: hoveredId === dress.id
                  ? "0 0 32px rgba(168,85,247,0.3)" : "none",
              }}
            >
              <div style={{
                width: "100%", aspectRatio: "2/3",
                overflow: "hidden", position: "relative",
                background: "rgba(255,255,255,0.03)",
              }}>
                <img
                  src={dress.src}
                  alt={dress.name}
                  style={{
                    width: "100%", height: "100%",
                    objectFit: "cover",
                    transition: "transform 0.3s ease",
                    transform: hoveredId === dress.id ? "scale(1.05)" : "scale(1)",
                  }}
                />
                {hoveredId === dress.id && (
                  <div style={{
                    position: "absolute", inset: 0,
                    background: "linear-gradient(to top, rgba(126,34,206,0.6), transparent)",
                    display: "flex", alignItems: "flex-end",
                    justifyContent: "center", paddingBottom: "16px",
                  }}>
                    <span style={{
                      color: "white", fontWeight: 700, fontSize: "14px",
                      background: "linear-gradient(to right, #7c3aed, #db2777)",
                      padding: "8px 20px", borderRadius: "999px",
                    }}>
                      Try This On →
                    </span>
                  </div>
                )}
              </div>

              <div style={{ padding: "12px 16px" }}>
                <p style={{
                  color: "white", fontSize: "14px", fontWeight: 600,
                  margin: 0,
                }}>{dress.name}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ════════════════════════════════════════════════════════════════════════
  // TRY-ON VIEW (tryon / processing / done / error)
  // ════════════════════════════════════════════════════════════════════════
  return (
    <div className="relative z-10 min-h-screen px-4 py-8 flex flex-col items-center">

      <button
        onClick={() => setPhase("browse")}
        style={{
          position: "fixed", top: "24px", left: "24px", zIndex: 50,
          display: "flex", alignItems: "center", gap: "8px",
          background: "linear-gradient(to right, #1f1f1f, #000)",
          border: "1px solid #6b21a8", borderRadius: "999px",
          padding: "8px 16px", color: "white", cursor: "pointer",
          fontSize: "14px",
        }}>
        <FaArrowCircleLeft style={{ fontSize: "18px" }} />
        Browse
      </button>

      <h1 className={`${alata.className} text-center mb-10 mt-4`}>
        <div>
          <span style={{ color: "#d8b4fe", fontSize: "clamp(24px,4vw,40px)" }}>Glam</span>
          <span style={{ color: "#a855f7", fontSize: "clamp(24px,4vw,40px)" }}>Fit</span>
        </div>
        <div>
          <span style={{ color: "#f472b6", fontSize: "clamp(14px,2vw,20px)", fontWeight: 400 }}>
            Try-On Studio
          </span>
        </div>
      </h1>

      <div style={{
        width: "100%", maxWidth: "1024px",
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
        gap: "28px",
      }}>

        {/* ── Selected Dress ──────────────────────────────────────────── */}
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <span style={{
            color: "rgba(255,255,255,0.5)", fontSize: "11px",
            textTransform: "uppercase", letterSpacing: "3px",
          }}>Selected Dress</span>

          <div style={{
            borderRadius: "20px", overflow: "hidden",
            border: "1px solid rgba(168,85,247,0.4)",
            background: "rgba(0,0,0,0.3)",
          }}>
            <img
              src={selectedDress!.src}
              alt={selectedDress!.name}
              style={{ width: "100%", aspectRatio: "2/3", objectFit: "cover" }}
            />
            <div style={{ padding: "12px 16px" }}>
              <p style={{ color: "white", fontWeight: 600, margin: 0 }}>
                {selectedDress!.name}
              </p>
            </div>
          </div>

          <button
            onClick={() => setPhase("browse")}
            style={{
              padding: "12px", borderRadius: "14px",
              background: "rgba(168,85,247,0.1)",
              border: "1px solid rgba(168,85,247,0.3)",
              color: "rgba(255,255,255,0.7)", fontSize: "14px",
              cursor: "pointer",
            }}>
            ← Choose Different Dress
          </button>
        </div>

        {/* ── Your Photo + Controls ───────────────────────────────────── */}
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <span style={{
            color: "rgba(255,255,255,0.5)", fontSize: "11px",
            textTransform: "uppercase", letterSpacing: "3px",
          }}>Your Photo</span>

          {/* Photo preview */}
          <div style={{
            position: "relative", width: "100%", aspectRatio: "2/3",
            borderRadius: "20px", overflow: "hidden",
            border: "1px solid rgba(168,85,247,0.3)",
            background: "rgba(0,0,0,0.4)",
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            {personImage ? (
              <>
                <img
                  src={showResult && resultImage ? resultImage : personImage}
                  alt="preview"
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
                {/* Before/After toggle */}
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
                          fontSize: "12px", fontWeight: 700,
                          cursor: "pointer", border: "none",
                          background: (i === 0 ? !showResult : showResult)
                            ? "linear-gradient(to right,#7c3aed,#db2777)"
                            : "rgba(255,255,255,0.1)",
                          color: (i === 0 ? !showResult : showResult)
                            ? "white" : "rgba(255,255,255,0.5)",
                        }}>
                        {label}
                      </button>
                    ))}
                  </div>
                )}
                <button
                  onClick={reset}
                  style={{
                    position: "absolute", bottom: "12px", right: "12px",
                    background: "rgba(0,0,0,0.6)",
                    border: "1px solid rgba(255,255,255,0.1)",
                    color: "rgba(255,255,255,0.5)", borderRadius: "8px",
                    padding: "4px 10px", fontSize: "12px", cursor: "pointer",
                  }}>
                  Clear
                </button>
              </>
            ) : (
              <div style={{ textAlign: "center", color: "rgba(255,255,255,0.2)" }}>
                <div style={{ fontSize: "48px", marginBottom: "8px" }}>👤</div>
                <p style={{ fontSize: "14px" }}>Upload a full-body photo</p>
                <p style={{ fontSize: "12px", marginTop: "4px",
                  color: "rgba(255,255,255,0.15)" }}>
                  Works best with front-facing, full body shots
                </p>
              </div>
            )}
          </div>

          {/* Upload button */}
          {!personImage && (
            <button
              onClick={() => fileInputRef.current?.click()}
              style={{
                padding: "14px", borderRadius: "14px",
                background: "rgba(168,85,247,0.1)",
                border: "1px solid rgba(168,85,247,0.4)",
                color: "rgba(255,255,255,0.8)", fontSize: "14px",
                cursor: "pointer",
              }}>
              Upload Your Photo
            </button>
          )}

          <input
            ref={fileInputRef} type="file"
            accept="image/jpeg,image/png,image/webp"
            style={{ display: "none" }}
            onChange={handleFileChange}
          />

          {/* Try On button */}
          <button
            onClick={applyTryOn}
            disabled={!personFile || phase === "processing"}
            style={{
              padding: "16px", borderRadius: "16px",
              fontSize: "16px", fontWeight: 700,
              cursor: !personFile || phase === "processing"
                ? "not-allowed" : "pointer",
              border: "none",
              background: !personFile || phase === "processing"
                ? "rgba(255,255,255,0.05)"
                : "linear-gradient(to right, #7c3aed, #db2777)",
              color: !personFile || phase === "processing"
                ? "rgba(255,255,255,0.2)" : "white",
              boxShadow: !personFile || phase === "processing"
                ? "none" : "0 0 24px #db277755",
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
                AI is styling you… (30–60s)
              </span>
            ) : phase === "done"
              ? "Try Again"
              : "Try This On"}
          </button>

          {/* Error */}
          {phase === "error" && (
            <div style={{
              padding: "14px", borderRadius: "14px",
              background: "rgba(220,38,38,0.1)",
              border: "1px solid rgba(220,38,38,0.3)",
              color: "#fca5a5", fontSize: "13px",
            }}>
              {errorMsg}
            </div>
          )}

          {/* Processing note */}
          {phase === "processing" && (
            <div style={{
              padding: "14px", borderRadius: "14px",
              background: "rgba(126,34,206,0.1)",
              border: "1px solid rgba(168,85,247,0.3)",
              color: "#d8b4fe", fontSize: "13px", textAlign: "center",
            }}>
              IDM-VTON AI is generating your look on HuggingFace servers.
              This takes 30–60 seconds.
            </div>
          )}

          {/* Success */}
          {phase === "done" && (
            <div style={{
              padding: "14px", borderRadius: "14px",
              background: "rgba(126,34,206,0.15)",
              border: "1px solid rgba(168,85,247,0.3)",
              color: "#d8b4fe", fontSize: "13px", textAlign: "center",
            }}>
              Use <strong style={{ color: "white" }}>Before / After</strong> to compare
            </div>
          )}
        </div>
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
