"use client";
import Link from "next/link";
import { Montserrat } from "next/font/google";
import SnowBackground from "@/components/backgrounds/snowbackground";

const alata = Montserrat({ weight: "800", subsets: ["latin"], display: "swap" });

export default function SelectPage() {
  return (
    <SnowBackground>
      <div className="relative z-10 min-h-screen flex flex-col items-center justify-center px-4">

        {/* Title */}
        <h1 className={`${alata.className} text-center mb-4`}>
          <span style={{ color: "#d8b4fe", fontSize: "clamp(32px,5vw,52px)" }}>Glam</span>
          <span style={{ color: "#a855f7", fontSize: "clamp(32px,5vw,52px)" }}>Fit</span>
        </h1>
        <p style={{
          color: "rgba(255,255,255,0.4)", fontSize: "16px",
          marginBottom: "60px", letterSpacing: "3px",
          textTransform: "uppercase", fontFamily: "sans-serif",
        }}>
          What would you like to try?
        </p>

        {/* Cards */}
        <div style={{
          display: "flex", gap: "28px",
          flexWrap: "wrap", justifyContent: "center",
        }}>

          {/* Makeup Card */}
          <Link href="/tryon" style={{ textDecoration: "none" }}>
            <div
              style={{
                width: "280px", height: "360px",
                borderRadius: "24px", cursor: "pointer",
                border: "1px solid rgba(168,85,247,0.4)",
                background: "rgba(0,0,0,0.35)",
                backdropFilter: "blur(12px)",
                display: "flex", flexDirection: "column",
                alignItems: "center", justifyContent: "center",
                gap: "20px", padding: "32px",
                transition: "all 0.25s ease",
                position: "relative", overflow: "hidden",
              }}
              onMouseEnter={e => {
                const el = e.currentTarget;
                el.style.transform = "translateY(-8px)";
                el.style.border = "1px solid rgba(168,85,247,0.9)";
                el.style.boxShadow = "0 0 40px rgba(168,85,247,0.3)";
              }}
              onMouseLeave={e => {
                const el = e.currentTarget;
                el.style.transform = "translateY(0)";
                el.style.border = "1px solid rgba(168,85,247,0.4)";
                el.style.boxShadow = "none";
              }}
            >
              {/* Glow blob */}
              <div style={{
                position: "absolute", width: "150px", height: "150px",
                borderRadius: "50%", top: "-40px", right: "-40px",
                background: "radial-gradient(circle, rgba(168,85,247,0.3), transparent 70%)",
                pointerEvents: "none",
              }} />

              {/* Icon */}
              <div style={{ fontSize: "72px", lineHeight: 1 }}>💄</div>

              {/* Text */}
              <div style={{ textAlign: "center" }}>
                <p className={alata.className} style={{
                  color: "white", fontSize: "22px", margin: "0 0 8px",
                }}>Makeup</p>
                <p style={{
                  color: "rgba(255,255,255,0.4)", fontSize: "13px",
                  lineHeight: 1.5, margin: 0,
                }}>
                  Lipstick, blush, eyeshadow & foundation virtually on your photo
                </p>
              </div>

              {/* Arrow */}
              <div style={{
                marginTop: "8px", padding: "10px 24px",
                borderRadius: "999px", fontSize: "13px",
                fontWeight: 700, color: "white",
                background: "linear-gradient(to right, #7c3aed, #db2777)",
                boxShadow: "0 0 16px rgba(219,39,119,0.4)",
              }}>
                Try Makeup →
              </div>
            </div>
          </Link>

          {/* Clothes Card */}
          <Link href="/clothes" style={{ textDecoration: "none" }}>
            <div
              style={{
                width: "280px", height: "360px",
                borderRadius: "24px", cursor: "pointer",
                border: "1px solid rgba(236,72,153,0.4)",
                background: "rgba(0,0,0,0.35)",
                backdropFilter: "blur(12px)",
                display: "flex", flexDirection: "column",
                alignItems: "center", justifyContent: "center",
                gap: "20px", padding: "32px",
                transition: "all 0.25s ease",
                position: "relative", overflow: "hidden",
              }}
              onMouseEnter={e => {
                const el = e.currentTarget;
                el.style.transform = "translateY(-8px)";
                el.style.border = "1px solid rgba(236,72,153,0.9)";
                el.style.boxShadow = "0 0 40px rgba(236,72,153,0.3)";
              }}
              onMouseLeave={e => {
                const el = e.currentTarget;
                el.style.transform = "translateY(0)";
                el.style.border = "1px solid rgba(236,72,153,0.4)";
                el.style.boxShadow = "none";
              }}
            >
              {/* Glow blob */}
              <div style={{
                position: "absolute", width: "150px", height: "150px",
                borderRadius: "50%", bottom: "-40px", left: "-40px",
                background: "radial-gradient(circle, rgba(236,72,153,0.3), transparent 70%)",
                pointerEvents: "none",
              }} />

              {/* Icon */}
              <div style={{ fontSize: "72px", lineHeight: 1 }}>👗</div>

              {/* Text */}
              <div style={{ textAlign: "center" }}>
                <p className={alata.className} style={{
                  color: "white", fontSize: "22px", margin: "0 0 8px",
                }}>Clothes</p>
                <p style={{
                  color: "rgba(255,255,255,0.4)", fontSize: "13px",
                  lineHeight: 1.5, margin: 0,
                }}>
                  Try on outfits and dresses from our collection
                </p>
              </div>

              {/* Arrow */}
              <div style={{
                marginTop: "8px", padding: "10px 24px",
                borderRadius: "999px", fontSize: "13px",
                fontWeight: 700, color: "white",
                background: "linear-gradient(to right, #db2777, #7c3aed)",
                boxShadow: "0 0 16px rgba(168,85,247,0.4)",
              }}>
                Try Clothes →
              </div>
            </div>
          </Link>

        </div>

        {/* Back link */}
        <Link href="/" style={{
          marginTop: "48px", color: "rgba(255,255,255,0.3)",
          fontSize: "13px", textDecoration: "none",
          letterSpacing: "1px",
        }}>
          ← Back to home
        </Link>

      </div>
    </SnowBackground>
  );
}