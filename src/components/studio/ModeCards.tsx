import Image from "next/image";
import Link from "next/link";
import { FiArrowUpRight } from "react-icons/fi";

export function ModeCards() {
  return (
    <div className="mode-grid">
      <Link href="/tryon" className="mode-card mode-makeup" data-reveal>
        <div className="mode-art" data-image-reveal>
          <Image
            src="/editorial/beauty-detail.webp"
            alt=""
            fill
            sizes="(max-width: 680px) 95vw, 600px"
            className="mode-photo"
          />
        </div>
        <div className="mode-topline technical">
          <span>01 / BEAUTY</span>
          <span>THE DIGITAL BEAUTY LAB</span>
        </div>
        <div className="mode-content">
          <p className="mode-kicker technical">
            A SOFT GLOW. A BOLD STATEMENT.
          </p>
          <h3>The makeup studio</h3>
          <p>
            Explore lipstick, blush, eyeshadow, and foundation on your photo.
            Find your signature shade.
          </p>
          <div className="mode-meta">
            <span>Enter the makeup studio</span>
            <span className="mode-arrow">
              <FiArrowUpRight aria-hidden="true" />
            </span>
          </div>
          <span className="mode-detail technical">
            4 MAKEUP TYPES / CUSTOM INTENSITY
          </span>
        </div>
      </Link>
      <Link href="/clothes" className="mode-card mode-wardrobe" data-reveal>
        <div
          className="mode-art wardrobe-scene"
          data-image-reveal
          aria-hidden="true"
        >
          <div className="wardrobe-arch" />
          <span className="wardrobe-word">The edit.</span>
          <div className="wardrobe-garment garment-back">
            <Image src="/dresses/dress3.png" alt="" fill sizes="220px" />
          </div>
          <div className="wardrobe-garment garment-front">
            <Image src="/dresses/dress1.png" alt="" fill sizes="260px" />
          </div>
          <div className="wardrobe-plinth" />
        </div>
        <div className="mode-topline technical">
          <span>02 / WARDROBE</span>
          <span>YOUR VIRTUAL SHOWROOM</span>
        </div>
        <div className="mode-content">
          <p className="mode-kicker technical">
            A DIFFERENT OUTFIT. STILL YOU.
          </p>
          <h3>The wardrobe studio</h3>
          <p>
            Pick a piece from the curated collection. See a different side of
            your style, on your own photo.
          </p>
          <div className="mode-meta">
            <span>Enter the wardrobe studio</span>
            <span className="mode-arrow">
              <FiArrowUpRight aria-hidden="true" />
            </span>
          </div>
          <span className="mode-detail technical">
            CURATED GARMENTS / AI-POWERED FITTING
          </span>
        </div>
      </Link>
    </div>
  );
}
