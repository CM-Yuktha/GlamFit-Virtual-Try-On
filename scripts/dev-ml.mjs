import { existsSync } from "node:fs";
import { spawn } from "node:child_process";
import { join } from "node:path";
import nextEnv from "@next/env";

// Resolve the same development URL and service key as the Next.js API route.
nextEnv.loadEnvConfig(process.cwd(), true);
const url = process.env.ML_SERVICE_URL || "http://127.0.0.1:8000";
const local = /^http:\/\/(?:127\.0\.0\.1|localhost):(\d+)\/?$/i.exec(url);
const automatic = process.argv.includes("--if-needed");

if (automatic) {
  if (!local) {
    console.log("Using the configured external makeup service.");
    process.exit(0);
  }
  const health = await fetch(new URL("/health", url), {
    signal: AbortSignal.timeout(1500),
    redirect: "error",
  })
    .then((response) => (response.ok ? response.json() : null))
    .catch(() => null);
  if (health?.service === "GlamFit ML" && health.status === "ok") {
    console.log("Using the running GlamFit makeup service.");
    process.exit(0);
  }
}

const localPython = join(
  "venv",
  process.platform === "win32" ? "Scripts/python.exe" : "bin/python",
);
const python =
  process.env.PYTHON_PATH || (existsSync(localPython) ? localPython : "python");
const args = [
  "-m",
  "uvicorn",
  "app:app",
  "--reload",
  "--reload-dir",
  "ml-service",
  "--host",
  "127.0.0.1",
  "--port",
  local?.[1] ?? "8000",
  "--app-dir",
  "ml-service",
];
const child = spawn(python, args, { stdio: "inherit" });
child.on("error", () => {
  console.error(
    "Could not start Python. Create venv and install ml-service/requirements.txt; see docs/SETUP.md.",
  );
  process.exitCode = 1;
});
child.on("exit", (code) => {
  if (code && automatic) {
    console.error(
      "Makeup previews are offline. Check the Python setup in docs/SETUP.md, then run npm run dev:ml.",
    );
  }
  process.exitCode = code ?? 1;
});
process.on("SIGINT", () => child.kill("SIGINT"));
process.on("SIGTERM", () => child.kill("SIGTERM"));
