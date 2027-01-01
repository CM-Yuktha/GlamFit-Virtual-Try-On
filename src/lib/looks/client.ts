"use client";

import { createClient } from "@/lib/supabase/client";
import { serializeSettings } from "@/lib/studio/catalog";
import { preparePhoto } from "@/lib/studio/images";
import type { GeneratedLook, Photo } from "@/lib/studio/types";

export async function saveLook(photo: Photo, result: GeneratedLook) {
  const supabase = createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user)
    throw new Error(
      "Your session expired. Please sign in again before saving.",
    );
  const { data: existing, error: lookupError } = await supabase
    .from("looks")
    .select("id")
    .eq("id", result.id)
    .maybeSingle();
  if (lookupError)
    throw new Error(
      "Couldn’t access your lookbook. Check that the database setup is complete and try again.",
    );
  if (existing) return;

  const folder = `${user.id}/${result.id}`;
  const sourcePath = `${folder}/original.jpg`;
  const resultPath = `${folder}/result.jpg`;
  const response = await fetch(result.image);
  if (!response.ok) throw new Error("Couldn’t prepare this look for saving.");
  const blob = await response.blob();
  const resultFile = await preparePhoto(
    new File([blob], "result.jpg", { type: blob.type }),
  );
  const uploaded: string[] = [];
  try {
    for (const [path, file] of [
      [sourcePath, photo.file],
      [resultPath, resultFile],
    ] as const) {
      const { error } = await supabase.storage
        .from("looks")
        .upload(path, file, { contentType: "image/jpeg", upsert: false });
      if (error) throw error;
      uploaded.push(path);
    }
    const { error } = await supabase.from("looks").insert({
      id: result.id,
      user_id: user.id,
      title: result.title,
      kind: result.settings.kind,
      settings: serializeSettings(result.settings),
      source_path: sourcePath,
      result_path: resultPath,
    });
    if (error) throw error;
  } catch {
    if (uploaded.length) await supabase.storage.from("looks").remove(uploaded);
    throw new Error(
      "This look wasn’t saved. Please check your connection and the Supabase storage setup, then try again.",
    );
  }
}

export async function deleteLook(id: string) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Please sign in again to manage your looks.");
  const { data: look, error } = await supabase
    .from("looks")
    .select("source_path,result_path")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();
  if (error || !look)
    throw new Error(
      "This look couldn’t be found. Refresh the page and try again.",
    );
  const { error: storageError } = await supabase.storage
    .from("looks")
    .remove([look.source_path, look.result_path]);
  if (storageError)
    throw new Error("Couldn’t remove the images. Please try again.");
  const { error: deleteError } = await supabase
    .from("looks")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);
  if (deleteError)
    throw new Error(
      "The images were removed, but the look could not be deleted. Please retry.",
    );
}
