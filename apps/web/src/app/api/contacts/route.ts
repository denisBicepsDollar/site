import { forwardedClient } from "@/shared/api/forwarded-client";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        {
          code: "VALIDATION_ERROR",
          message: "Некорректный формат данных обращения",
        },
        { status: 400 },
      );
    }

    const backendUrl = process.env.BACKEND_URL || "http://localhost:3000";
    const res = await fetch(`${backendUrl}/api/v1/contacts`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...forwardedClient(request) },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });

    const data = await res.json().catch(() => null);
    if (!data) {
      return NextResponse.json(
        { code: "BAD_GATEWAY", message: "Некорректный ответ сервера" },
        { status: res.ok ? 502 : res.status },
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
          ? "Сервер не ответил вовремя. Возможно, сообщение уже доставлено; проверьте перед повторной отправкой."
          : "Сервер обращений недоступен",
      },
      { status: isTimeout ? 504 : 500 },
    );
  }
}
