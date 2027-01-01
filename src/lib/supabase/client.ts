"use client";

import { createBrowserClient } from "@supabase/ssr";
import { getSupabaseConfig } from "./config";
import type { Database } from "./database";

export function createClient() {
  const config = getSupabaseConfig();
  if (!config) throw new Error("Account service is not configured yet.");
  return createBrowserClient<Database>(config.url, config.key);
}
