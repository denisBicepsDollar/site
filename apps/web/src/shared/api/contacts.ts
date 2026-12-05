const getBackendUrl = () =>
  process.env.BACKEND_URL || "http://localhost:3000";

export interface ContactMessagePayload {
  name: string;
  email: string;
  phone: string;
  message: string;
}

export type ContactMessageResult =
  | {
      ok: true;
      data: { id: number; createdAt: string | null };
    }
  | {
      ok: false;
      status: number;
      code?: string;
      message: string;
      fields?: Record<string, string>;
    };

export async function sendContactMessage(
  payload: ContactMessagePayload,
): Promise<ContactMessageResult> {
  try {
    // В браузере идём через route handler /api/contacts (без CORS).
    const isBrowser = typeof window !== "undefined";
    const url = isBrowser
      ? "/api/contacts"
      : `${getBackendUrl()}/api/v1/contacts`;

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });

    const data = await res.json().catch(() => null);

    if (!res.ok || !data) {
      return {
        ok: false,
        status: res.status,
        code: typeof data?.code === "string" ? data.code : undefined,
        message:
          typeof data?.message === "string"
            ? data.message
            : "Не удалось отправить сообщение",
        fields:
          data?.fields && typeof data.fields === "object"
            ? (data.fields as Record<string, string>)
            : undefined,
      };
    }

    return {
      ok: true,
      data: {
        id: Number(data?.data?.id ?? 0),
        createdAt:
          typeof data?.data?.createdAt === "string"
            ? data.data.createdAt
            : null,
      },
    };
  } catch (error) {
    const isTimeout =
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError");

    return {
      ok: false,
      status: isTimeout ? 504 : 500,
      message: isTimeout
        ? "Сервер не ответил вовремя. Попробуйте ещё раз."
        : "Не удалось соединиться с сервером. Попробуйте ещё раз.",
    };
  }
}
