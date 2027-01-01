import { cache } from "react";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const getCurrentUser = cache(async () => {
  const supabase = await createClient();
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getUser();
  return error ? null : data.user;
});

export async function requireApiUser() {
  const supabase = await createClient();
  if (!supabase) {
    return {
      response: NextResponse.json(
        { error: "Account service is not configured yet." },
        { status: 503 },
      ),
    };
  }
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) {
    return {
      response: NextResponse.json(
        { error: "Please sign in again to continue." },
        { status: 401 },
      ),
    };
  }
  return { user, supabase };
}
