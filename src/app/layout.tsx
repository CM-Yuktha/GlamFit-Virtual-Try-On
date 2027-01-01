import type { Metadata } from "next";
import { Bodoni_Moda, IBM_Plex_Mono, Manrope } from "next/font/google";
import "./globals.css";
import { Navbar } from "@/components/segments/Navbar";
import { Footer } from "@/components/layout/Footer";
import { MotionProvider } from "@/components/motion/MotionProvider";
import { PageEntrance } from "@/components/motion/PageEntrance";
import { getCurrentUser } from "@/lib/auth/server";
import SnowBackground from "@/components/backgrounds/snowbackground";

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  display: "swap",
});

const bodoni = Bodoni_Moda({
  variable: "--font-bodoni",
  subsets: ["latin"],
  style: ["normal", "italic"],
  display: "swap",
});

const plex = IBM_Plex_Mono({
  variable: "--font-plex",
  weight: ["400", "500"],
  subsets: ["latin"],
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: {
    default: "GlamFit — Your personal virtual styling studio",
    template: "%s | GlamFit",
  },
  description:
    "Explore makeup shades and outfits on your own photo. Create a look, compare the before and after, and keep your favorites in a private lookbook.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await getCurrentUser();
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body
        className={`${manrope.variable} ${bodoni.variable} ${plex.variable} antialiased`}
      >
        <SnowBackground>
          <div className="site-atmosphere" aria-hidden="true" />
          <MotionProvider>
            <a href="#main-content" className="skip-link">
              Skip to content
            </a>
            <Navbar signedIn={!!user} />
            <main id="main-content" className="site-main" tabIndex={-1}>
              <PageEntrance>{children}</PageEntrance>
            </main>
            <Footer />
          </MotionProvider>
        </SnowBackground>
      </body>
    </html>
  );
}
