import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { isProtectedPath } from "@/lib/auth/redirect";

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const protectedRoute = isProtectedPath(pathname);
  const authRoute =
    pathname === "/loginsignup" || pathname.startsWith("/auth/");
  const hasCookies = request.cookies.getAll().length > 0;

  // Cookieless visits to public pages do not hold a session and can remain cacheable.
  if (!protectedRoute && !authRoute && !hasCookies) {
    return NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });
  const config = getSupabaseConfig();
  let authenticated = false;

  if (config && hasCookies) {
    const supabase = createServerClient(config.url, config.key, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (values, headers) => {
          values.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          values.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          Object.entries(headers).forEach(([name, value]) =>
            response.headers.set(name, value),
          );
        },
      },
    });
    const { data, error } = await supabase.auth.getClaims();
    authenticated = !error && !!data?.claims.sub;
  }

  if (protectedRoute && !authenticated) {
    const url = request.nextUrl.clone();
    url.pathname = "/loginsignup";
    url.search = "";
    url.searchParams.set("next", pathname);
    const redirect = NextResponse.redirect(url);
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    redirect.headers.set("Cache-Control", "private, no-store");
    return redirect;
  }

  // Authenticated HTML and refreshed cookies must not enter shared caches.
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
