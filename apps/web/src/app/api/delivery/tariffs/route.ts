import { forwardedClient } from "@/shared/api/forwarded-client";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { code: "INVALID_PAYLOAD", message: "Некорректный формат запроса" },
        { status: 400 },
      );
    }

    const backendUrl = process.env.BACKEND_URL || "http://localhost:3000";
    const res = await fetch(`${backendUrl}/api/v1/delivery/tariffs`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...forwardedClient(request) },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    });

    const data = await res.json().catch(() => null);
    if (!data) {
      return NextResponse.json(
        { code: "BAD_GATEWAY", message: "Некорректный ответ сервера" },
        { status: res.status || 502 },
      );
    }

    return NextResponse.json(data, { status: res.status });
  } catch (error) {
    const isTimeout =
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError");

    return NextResponse.json(
      {
        code: isTimeout ? "TIMEOUT" : "BACKEND_UNAVAILABLE",
        message: isTimeout
          ? "Превышено время ожидания ответа от сервера"
          : "Сервер расчёта доставки недоступен",
      },
      { status: isTimeout ? 504 : 500 },
    );
  }
}
