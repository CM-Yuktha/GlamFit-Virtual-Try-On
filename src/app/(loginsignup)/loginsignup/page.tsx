import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { FiCheck, FiLock, FiLayers } from "react-icons/fi";
import { AuthForm, type AuthMode } from "@/components/auth/AuthForm";
import { getCurrentUser } from "@/lib/auth/server";
import { safeDestination } from "@/lib/auth/redirect";
import { getSupabaseConfig } from "@/lib/supabase/config";

export const metadata: Metadata = { title: "Your account" };

export default async function LoginSignupPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const mode: AuthMode =
    params.mode === "signup" ||
    params.mode === "forgot" ||
    params.mode === "update"
      ? params.mode
      : "login";
  const next = safeDestination(params.next);
  const user = await getCurrentUser();
  if (user && (mode === "login" || mode === "signup")) redirect(next);
  if (!user && mode === "update")
    redirect("/loginsignup?mode=forgot&error=recovery");

  return (
    <div className="container auth-layout">
      <div className="auth-story">
        <p className="eyebrow">A space for your style</p>
        <h1>
          Your next favorite look
          <br />
          <em className="gradient-text">starts here.</em>
        </h1>
        <p>
          Create, compare, and collect looks that feel like you. Sign in to
          explore both studios and keep your favorites together.
        </p>
        <div className="auth-art">
          <Image
            src="/editorial/beauty-still-life.webp"
            alt="An editorial arrangement of lipstick, brushes, and eyeshadow"
            fill
            sizes="(max-width: 680px) 1px, 480px"
          />
        </div>
        <ul className="auth-benefits">
          <li>
            <FiCheck aria-hidden="true" /> Makeup and wardrobe in one account
          </li>
          <li>
            <FiLayers aria-hidden="true" /> Your original and your new look,
            together
          </li>
          <li>
            <FiLock aria-hidden="true" /> A private lookbook, synced to your
            account
          </li>
        </ul>
      </div>
      <AuthForm
        key={mode}
        mode={mode}
        next={next}
        configured={!!getSupabaseConfig()}
        initialError={
          params.error
            ? "This link has expired or could not be verified. Please request a new email."
            : ""
        }
      />
    </div>
  );
}
