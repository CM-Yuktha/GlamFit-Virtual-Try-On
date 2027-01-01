const destinations = new Set(["/select", "/tryon", "/clothes", "/looks"]);

export function safeDestination(value: unknown): string {
  return typeof value === "string" && destinations.has(value)
    ? value
    : "/select";
}

export function isProtectedPath(path: string): boolean {
  return [...destinations].some(
    (route) => path === route || path.startsWith(`${route}/`),
  );
}
