import { isIP } from "node:net";
import type { NextRequest } from "next/server";

// Only safe behind the configured edge nginx, which overwrites X-Forwarded-For.
// API and Next must not be directly exposed to untrusted clients.
export function forwardedClient(request: NextRequest): Record<string, string> {
  const address = request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim();
  return address && isIP(address) ? { "X-Forwarded-For": address } : {};
}
