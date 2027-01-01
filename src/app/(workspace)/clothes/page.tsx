import type { Metadata } from "next";
import ClothesStudio from "@/components/clothes/ClothesStudio";
import { parseInitialSettings } from "@/lib/studio/catalog";

export const metadata: Metadata = { title: "Wardrobe studio" };

export default async function ClothesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const initialSettings = parseInitialSettings("clothes", await searchParams);
  return <ClothesStudio initialSettings={initialSettings} />;
}
