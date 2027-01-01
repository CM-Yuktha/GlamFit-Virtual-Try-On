import { Studio } from "@/components/studio/Studio";
import type { StudioSettings } from "@/lib/studio/types";

export default function TryOnStudio({
  initialSettings,
}: {
  initialSettings?: StudioSettings;
}) {
  return <Studio kind="makeup" initialSettings={initialSettings} />;
}
