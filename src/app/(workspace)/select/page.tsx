import type { Metadata } from "next";
import Link from "next/link";
import { FiArrowRight, FiBookmark } from "react-icons/fi";
import { ModeCards } from "@/components/studio/ModeCards";
import { getCurrentUser } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Choose your studio" };

export default async function SelectPage() {
  const user = await getCurrentUser();
  const name =
    typeof user?.user_metadata.full_name === "string"
      ? user.user_metadata.full_name.trim().split(/\s+/)[0]
      : "";
  return (
    <div className="container page-section">
      <div className="page-heading">
        <p className="eyebrow">Your creative space</p>
        <h1>
          {name
            ? `A little inspiration, ${name}?`
            : "What feels like you today?"}
        </h1>
        <p>
          Pick a studio, add your photo, and try something new. Your next
          favorite look is a few steps away.
        </p>
      </div>
      <ModeCards />
      <div className="panel mt-7 flex items-center justify-between gap-5 flex-wrap">
        <div>
          <h2 className="flex items-center gap-3">
            <FiBookmark
              style={{ color: "var(--champagne)" }}
              aria-hidden="true"
            />{" "}
            Your personal lookbook
          </h2>
          <p className="panel-copy">
            All the looks you’ve saved, ready for another look.
          </p>
        </div>
        <Link className="button button-secondary" href="/looks">
          View my looks <FiArrowRight aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
