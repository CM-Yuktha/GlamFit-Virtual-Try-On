import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeDestination } from "@/lib/auth/redirect";

// Token-hash email links also work when opened in a different browser/device.
export async function GET(request: NextRequest) {
  const token_hash = request.nextUrl.searchParams.get("token_hash");
  const type = request.nextUrl.searchParams.get("type");
  const supabase = await createClient();
  if (
    supabase &&
    token_hash &&
    (type === "signup" || type === "recovery" || type === "email")
  ) {
    const { error } = await supabase.auth.verifyOtp({ token_hash, type });
    if (!error) {
      const next =
        type === "recovery"
          ? "/loginsignup?mode=update"
          : safeDestination(request.nextUrl.searchParams.get("next"));
      return NextResponse.redirect(new URL(next, request.url));
    }
  }
  return NextResponse.redirect(
    new URL(
      `/loginsignup?${type === "recovery" ? "mode=forgot&" : ""}error=expired`,
      request.url,
    ),
  );
}
