import { Studio } from "@/components/studio/Studio";
import type { StudioSettings } from "@/lib/studio/types";

export default function ClothesStudio({
  initialSettings,
}: {
  initialSettings?: StudioSettings;
}) {
  return <Studio kind="clothes" initialSettings={initialSettings} />;
}
