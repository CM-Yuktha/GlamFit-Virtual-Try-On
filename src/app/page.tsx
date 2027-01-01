import Image from "next/image";
import {
  FiArrowDown,
  FiArrowRight,
  FiCheck,
  FiLayers,
  FiLock,
  FiStar,
  FiArrowUpRight,
} from "react-icons/fi";
import { ModeCards } from "@/components/studio/ModeCards";
import { EditorialMotion } from "@/components/motion/EditorialMotion";
import { MagneticLink } from "@/components/motion/MagneticLink";
import { StepArtwork } from "@/components/editorial/StepArtwork";
import { MAKEUP_COLORS } from "@/lib/studio/catalog";

export default function HomePage() {
  return (
    <EditorialMotion>
      <div className="container home-page">
        <section className="hero">
          <div className="hero-content">
            <p className="eyebrow" data-hero-reveal>
              Your personal styling playground
            </p>
            <h1>
              <span className="headline-line" data-hero-reveal>
                Your style.
              </span>
              <span className="headline-line" data-hero-reveal>
                Without the
              </span>
              <em className="headline-line hero-emphasis" data-hero-reveal>
                what-ifs.
              </em>
            </h1>
            <p className="hero-copy" data-hero-reveal>
              That bold lip. A different outfit. Try a new side of you with
              AI-powered makeup and virtual clothing try-on.
            </p>
            <div className="button-row" data-hero-reveal>
              <MagneticLink href="/select">
                Find your next look <FiArrowUpRight aria-hidden="true" />
              </MagneticLink>
              <a href="#how-it-works" className="button button-ghost">
                How it works <FiArrowRight aria-hidden="true" />
              </a>
            </div>
            <p className="hero-note" data-hero-reveal>
              <FiLock aria-hidden="true" /> Your account. Your own private
              lookbook.
            </p>
          </div>
          <div className="hero-art">
            <div className="hero-art-label technical">
              <span>GLAMFIT / THE STYLE EDIT</span>
              <span>VOL. 01</span>
            </div>
            <div className="showcase" data-image-reveal>
              <span className="showcase-word" aria-hidden="true">
                Couture
              </span>
              <div className="metal-orbit" aria-hidden="true" />
              <div className="showcase-image" data-parallax>
                <Image
                  src="/dresses/dress1.png"
                  alt="Red polka-dot garment from the GlamFit collection"
                  fill
                  sizes="(max-width: 680px) 65vw, 320px"
                  className="object-contain"
                  preload
                />
              </div>
              <span
                className="showcase-coordinate technical"
                aria-hidden="true"
              >
                EXPLORE / EXPERIMENT / EXPRESS
              </span>
              <div className="showcase-bottom">
                <span className="technical">FROM THE VIRTUAL WARDROBE</span>
                <p>
                  A little more <em>bold.</em>
                </p>
              </div>
            </div>
            <figure className="beauty-inset" data-parallax>
              <div className="beauty-inset-image">
                <Image
                  src="/editorial/beauty-detail.webp"
                  alt="Editorial close-up of rose lipstick and soft eyeshadow"
                  fill
                  sizes="160px"
                />
              </div>
              <figcaption className="technical">
                THE BEAUTY EDIT / 02
              </figcaption>
            </figure>
            <div className="palette-float">
              <div className="palette-heading">
                <span className="technical">SIGNATURE SHADES</span>
                <FiStar aria-hidden="true" />
              </div>
              <div
                className="palette-dots"
                role="list"
                aria-label="Lipstick shades from the makeup studio"
              >
                {MAKEUP_COLORS.lipstick.slice(0, 4).map((color) => (
                  <span
                    key={color.name}
                    role="listitem"
                    aria-label={color.name}
                    title={color.name}
                    style={{ background: color.hex }}
                  />
                ))}
              </div>
              <p>A mood for every you.</p>
            </div>
          </div>
        </section>
        <div className="feature-strip">
          <span>
            <FiStar aria-hidden="true" /> Two creative studios
          </span>
          <span>
            <FiLayers aria-hidden="true" /> Before &amp; after comparison
          </span>
          <span>
            <FiLock aria-hidden="true" /> Account-only saved looks
          </span>
          <span>
            <FiCheck aria-hidden="true" /> Made for your own photos
          </span>
        </div>
        <section className="section" id="studios">
          <div className="section-heading" data-reveal>
            <div>
              <p className="eyebrow">One you. So many possibilities.</p>
              <h2>
                Where do you want <em>to start?</em>
              </h2>
            </div>
            <p>
              Two ways to experiment, one simple flow. Pick a studio and make it
              yours.
            </p>
          </div>
          <ModeCards />
        </section>
        <section className="section story-section" id="how-it-works">
          <div className="section-heading" data-reveal>
            <div>
              <p className="eyebrow">Less guessing. More creating.</p>
              <h2>
                A new look in <em>three steps.</em>
              </h2>
            </div>
            <span className="story-marker technical">
              <FiArrowDown aria-hidden="true" /> YOUR NEXT CHAPTER
            </span>
          </div>
          <div className="steps-overview">
            {[
              [
                "01",
                "Start with you",
                "Sign in, choose a studio, and add a clear photo. You can also take a selfie in the makeup studio.",
              ],
              [
                "02",
                "Make it your own",
                "Explore makeup colors and intensity, or pick a garment from the curated collection. Then generate your preview.",
              ],
              [
                "03",
                "Keep the favorites",
                "Switch between before and after, download your result, and save the looks you love to your account.",
              ],
            ].map(([number, title, description], index) => (
              <article key={number} className="overview-step" data-reveal>
                <div className="step-artwork">
                  <span className="overview-number" aria-hidden="true">
                    {number}
                  </span>
                  <StepArtwork step={index + 1} />
                </div>
                <div className="step-story">
                  <span className="technical">STEP / {number}</span>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </EditorialMotion>
  );
}
