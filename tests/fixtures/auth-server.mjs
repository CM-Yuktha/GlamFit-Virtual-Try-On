// Isolated protocol fixture for browser tests. The application has no auth bypass.
// No real Supabase project, email, or inference provider is contacted by these tests.
import { createServer } from "node:http";
import { createHmac } from "node:crypto";

const user = {
  id: "00000000-0000-4000-8000-000000000001",
  aud: "authenticated",
  role: "authenticated",
  email: "portfolio@example.test",
  email_confirmed_at: new Date().toISOString(),
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  user_metadata: { full_name: "Portfolio Tester" },
  app_metadata: { provider: "email", providers: ["email"] },
  identities: [],
};
const encode = (value) =>
  Buffer.from(JSON.stringify(value)).toString("base64url");
const expires = Math.floor(Date.now() / 1000) + 3600;
const payload = `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ sub: user.id, aud: "authenticated", role: "authenticated", email: user.email, exp: expires, iat: expires - 3600 })}`;
const token = `${payload}.${createHmac("sha256", "local-test-fixture-only").update(payload).digest("base64url")}`;
const session = {
  access_token: token,
  refresh_token: "fixture-refresh-token",
  token_type: "bearer",
  expires_in: 3600,
  expires_at: expires,
  user,
};

// In-memory store for PostgREST + Storage lookbook E2E verification.
const looks = new Map();
const objects = new Map();

async function readBodyBuffer(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  return Buffer.concat(chunks);
}

createServer(async (request, response) => {
  response.setHeader("Access-Control-Allow-Origin", "http://127.0.0.1:3100");
  response.setHeader(
    "Access-Control-Allow-Headers",
    "apikey, authorization, content-type, x-client-info, x-supabase-api-version, accept, prefer, range, x-upsert, cache-control",
  );
  response.setHeader(
    "Access-Control-Expose-Headers",
    "content-range, content-type",
  );
  response.setHeader(
    "Access-Control-Allow-Methods",
    "GET, POST, PUT, DELETE, PATCH, OPTIONS",
  );

  function send(status, value, extraHeaders = {}) {
    response.writeHead(status, {
      "Content-Type": "application/json",
      ...extraHeaders,
    });
    response.end(status === 204 ? undefined : JSON.stringify(value));
  }

  if (request.method === "OPTIONS") {
    send(204);
    return;
  }

  const url = new URL(request.url, "http://127.0.0.1:54329");

  if (url.pathname === "/health") {
    send(200, { status: "ok" });
    return;
  }

  // Signed Storage object fetch (browser <img> requests carry token query param, not Auth header).
  if (
    request.method === "GET" &&
    url.pathname.startsWith("/storage/v1/object/sign/looks/")
  ) {
    const key = decodeURIComponent(
      url.pathname.slice("/storage/v1/object/sign/looks/".length),
    );
    const entry = objects.get(key);
    if (!entry) {
      send(404, { error: "Not found" });
      return;
    }
    response.writeHead(200, {
      "Content-Type": entry.contentType || "image/jpeg",
      "Cache-Control": "no-store",
    });
    response.end(entry.buffer);
    return;
  }

  if (url.pathname === "/auth/v1/token") {
    const body = JSON.parse((await readBodyBuffer(request)).toString() || "{}");
    if (
      (body.email === user.email &&
        body.password === "glamfit-test-password") ||
      body.refresh_token === session.refresh_token
    ) {
      send(200, session);
      return;
    }
    send(400, {
      code: "invalid_credentials",
      msg: "Invalid login credentials",
    });
    return;
  }

  if (request.headers.authorization !== `Bearer ${token}`) {
    send(401, { code: "bad_jwt", msg: "Invalid token" });
    return;
  }

  if (url.pathname === "/auth/v1/user") {
    send(200, user);
    return;
  }
  if (url.pathname === "/auth/v1/logout") {
    send(204);
    return;
  }

  // Storage upload: POST /storage/v1/object/looks/<path>
  if (
    (request.method === "POST" || request.method === "PUT") &&
    url.pathname.startsWith("/storage/v1/object/looks/")
  ) {
    const key = decodeURIComponent(
      url.pathname.slice("/storage/v1/object/looks/".length),
    );
    const buffer = await readBodyBuffer(request);
    objects.set(key, {
      buffer,
      contentType: request.headers["content-type"] || "image/jpeg",
    });
    send(200, { Key: `looks/${key}`, Id: key });
    return;
  }

  // Storage batch signed URLs: POST /storage/v1/object/sign/looks
  if (
    request.method === "POST" &&
    url.pathname === "/storage/v1/object/sign/looks"
  ) {
    const body = JSON.parse((await readBodyBuffer(request)).toString() || "{}");
    const paths = Array.isArray(body.paths) ? body.paths : [];
    const results = paths.map((p) => ({
      error: null,
      path: p,
      signedURL: `/object/sign/looks/${p.split("/").map(encodeURIComponent).join("/")}?token=fixture`,
    }));
    send(200, results);
    return;
  }

  // Storage delete: DELETE /storage/v1/object/looks
  if (
    request.method === "DELETE" &&
    url.pathname === "/storage/v1/object/looks"
  ) {
    const body = JSON.parse((await readBodyBuffer(request)).toString() || "{}");
    const prefixes = Array.isArray(body.prefixes) ? body.prefixes : [];
    for (const prefix of prefixes) objects.delete(prefix);
    send(200, []);
    return;
  }

  // PostgREST table: /rest/v1/looks
  if (url.pathname === "/rest/v1/looks") {
    if (request.method === "POST") {
      const body = JSON.parse(
        (await readBodyBuffer(request)).toString() || "{}",
      );
      const rows = Array.isArray(body) ? body : [body];
      for (const row of rows) {
        looks.set(row.id, {
          ...row,
          created_at: row.created_at || new Date().toISOString(),
        });
      }
      send(201, rows);
      return;
    }

    if (request.method === "GET") {
      let rows = [...looks.values()].sort((a, b) =>
        b.created_at.localeCompare(a.created_at),
      );
      const idParam = url.searchParams.get("id");
      const userParam = url.searchParams.get("user_id");
      const kindParam = url.searchParams.get("kind");
      if (idParam?.startsWith("eq.")) {
        rows = rows.filter((r) => r.id === idParam.slice(3));
      }
      if (userParam?.startsWith("eq.")) {
        rows = rows.filter((r) => r.user_id === userParam.slice(3));
      }
      if (kindParam?.startsWith("eq.")) {
        rows = rows.filter((r) => r.kind === kindParam.slice(3));
      }

      const accept = String(request.headers.accept || "");
      if (accept.includes("application/vnd.pgrst.object+json")) {
        if (rows.length === 0) {
          send(406, {
            code: "PGRST116",
            details: "The result contains 0 rows",
            message: "JSON object requested, multiple (or no) rows returned",
          });
          return;
        }
        send(200, rows[0]);
        return;
      }

      const total = rows.length;
      const rangeHeader = request.headers.range;
      let start = 0;
      let end = Math.max(0, total - 1);
      if (typeof rangeHeader === "string" && /^\d+-\d+$/.test(rangeHeader)) {
        const [a, b] = rangeHeader.split("-").map(Number);
        start = a;
        end = Math.min(b, Math.max(0, total - 1));
        rows = rows.slice(a, b + 1);
      }
      const contentRange =
        total === 0 ? "*/0" : `${start}-${Math.min(end, total - 1)}/${total}`;
      send(200, rows, { "Content-Range": contentRange });
      return;
    }

    if (request.method === "DELETE") {
      const idParam = url.searchParams.get("id");
      if (idParam?.startsWith("eq.")) {
        looks.delete(idParam.slice(3));
      }
      send(204);
      return;
    }
  }

  send(404, { message: "Not implemented by the browser-test fixture" });
}).listen(54329, "127.0.0.1");
