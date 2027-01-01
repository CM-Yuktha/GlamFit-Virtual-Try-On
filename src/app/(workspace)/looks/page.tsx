import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FiArrowLeft, FiArrowRight, FiBookmark } from "react-icons/fi";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/server";
import { LookCard } from "@/components/looks/LookCard";

export const metadata: Metadata = { title: "My lookbook" };
const PAGE_SIZE = 12;

type FilterKind = "all" | "makeup" | "clothes";

function buildLooksHref(kind: FilterKind, page: number) {
  const params = new URLSearchParams();
  if (kind !== "all") params.set("kind", kind);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/looks?${query}` : "/looks";
}

export default async function LooksPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; kind?: string }>;
}) {
  const user = await getCurrentUser();
  const supabase = await createClient();
  if (!user || !supabase) redirect("/loginsignup?next=/looks");

  const resolvedParams = await searchParams;
  const kind: FilterKind =
    resolvedParams.kind === "makeup" || resolvedParams.kind === "clothes"
      ? resolvedParams.kind
      : "all";
  const rawPage = Number(resolvedParams.page || 1);
  const page =
    Number.isInteger(rawPage) && rawPage > 0 && rawPage < 10_000 ? rawPage : 1;

  let query = supabase
    .from("looks")
    .select("*", { count: "exact" })
    .eq("user_id", user.id);
  if (kind !== "all") {
    query = query.eq("kind", kind);
  }
  const { data, error, count } = await query
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  if (error)
    throw new Error(
      "Could not load saved looks. Check the Supabase migration and connection.",
    );
  const looks = data || [];
  if (!looks.length && page > 1) redirect(buildLooksHref(kind, 1));
  const paths = looks.flatMap((look) => [look.source_path, look.result_path]);
  const signed = paths.length
    ? await supabase.storage.from("looks").createSignedUrls(paths, 3600)
    : null;
  if (signed?.error) throw new Error("Could not load lookbook images.");
  const urls = new Map(
    signed?.data?.map((item) => [item.path, item.signedUrl]) || [],
  );

  return (
    <div className="container page-section">
      <Link className="back-link" href="/select">
        <FiArrowLeft aria-hidden="true" /> All studios
      </Link>
      <div className="page-heading">
        <p className="eyebrow">Collected by you</p>
        <h1>A lookbook, all your own.</h1>
        <p>
          Your favorite experiments, saved to your account. Compare, download,
          reopen in a studio, or make room for something new.
        </p>
      </div>

      <div className="lookbook-toolbar">
        <nav
          className="segmented lookbook-filters"
          aria-label="Filter saved looks"
        >
          {(
            [
              ["all", "All looks"],
              ["makeup", "Makeup"],
              ["clothes", "Wardrobe"],
            ] as const
          ).map(([value, label]) => (
            <Link
              key={value}
              href={buildLooksHref(value, 1)}
              className="segment"
              aria-current={kind === value ? "page" : undefined}
            >
              {label}
            </Link>
          ))}
        </nav>
        {looks.length > 0 && (
          <p className="muted text-xs">
            {count} saved {count === 1 ? "look" : "looks"} · Only visible to you
          </p>
        )}
      </div>

      {looks.length ? (
        <>
          <div className="looks-grid">
            {looks.map((look) => (
              <LookCard
                key={look.id}
                look={look}
                source={urls.get(look.source_path) || ""}
                result={urls.get(look.result_path) || ""}
              />
            ))}
          </div>
          <nav
            className="button-row justify-between"
            aria-label="Lookbook pages"
          >
            {page > 1 ? (
              <Link
                className="button button-secondary"
                href={buildLooksHref(kind, page - 1)}
              >
                ← Previous
              </Link>
            ) : (
              <span />
            )}
            <span className="muted text-xs">
              Page {page} of {Math.max(1, Math.ceil((count || 0) / PAGE_SIZE))}
            </span>
            {page * PAGE_SIZE < (count || 0) ? (
              <Link
                className="button button-secondary"
                href={buildLooksHref(kind, page + 1)}
              >
                Next →
              </Link>
            ) : (
              <span />
            )}
          </nav>
        </>
      ) : (
        <div className="panel empty-state">
          <div className="mode-icon">
            <FiBookmark aria-hidden="true" />
          </div>
          <h2>
            {kind === "all"
              ? "Your next favorite belongs here."
              : `No saved ${kind === "makeup" ? "makeup" : "wardrobe"} looks yet.`}
          </h2>
          <p className="panel-copy">
            {kind === "all"
              ? "Create your first look in a studio, then choose “Save to my looks.”"
              : "Switch back to all looks or create a new one in the studio."}
          </p>
          <div className="button-row">
            {kind !== "all" && (
              <Link href="/looks" className="button button-secondary">
                Show all looks
              </Link>
            )}
            <Link href="/tryon" className="button button-primary">
              Try makeup <FiArrowRight aria-hidden="true" />
            </Link>
            <Link href="/clothes" className="button button-secondary">
              Explore the wardrobe
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
