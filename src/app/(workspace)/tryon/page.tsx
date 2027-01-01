import type { Metadata } from "next";
import TryOnStudio from "@/components/tryon/TryOnStudio";
import { parseInitialSettings } from "@/lib/studio/catalog";

export const metadata: Metadata = { title: "Makeup studio" };

export default async function TryOnPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const initialSettings = parseInitialSettings("makeup", await searchParams);
  return <TryOnStudio initialSettings={initialSettings} />;
}
