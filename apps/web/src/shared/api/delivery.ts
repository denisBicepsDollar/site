const getBackendUrl = () =>
  process.env.BACKEND_URL || "http://localhost:3000";

export interface DeliveryTariff {
  object: string;
  label: string;
  price: number;
  delivery?: {
    min: number | null;
    max: number | null;
    deadline: string | null;
  };
}

export interface DeliveryTariffsResponse {
  company: "russian_post" | "cdek";
  toIndex: string;
  weight: number;
  sumoc: number;
  delivery: DeliveryTariff["delivery"] | null;
  tariffs: DeliveryTariff[];
}

export type DeliveryTariffsResult =
  | { ok: true; data: DeliveryTariffsResponse }
  | { ok: false; status: number; message: string };

export async function calculateDeliveryTariffs(payload: {
  company?: "russian_post" | "cdek";
  toIndex?: string;
  weight?: number;
  declaredValue?: number;
  items?: Array<{ variantId: string; quantity: number }>;
}): Promise<DeliveryTariffsResult> {
  try {
    // В браузере идём через route handler приложения, чтобы не зависеть от CORS.
    const isBrowser = typeof window !== "undefined";
    const url = isBrowser
      ? "/api/delivery/tariffs"
      : `${getBackendUrl()}/api/v1/delivery/tariffs`;

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ company: "russian_post", ...payload }),
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    });

    const data = await res.json().catch(() => null);

    if (!res.ok || !data) {
      return {
        ok: false,
        status: res.status,
        message:
          typeof data?.message === "string"
            ? data.message
            : "Не удалось рассчитать доставку",
      };
    }

    return { ok: true, data: data as DeliveryTariffsResponse };
  } catch (error) {
    const isTimeout =
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError");

    return {
      ok: false,
      status: isTimeout ? 504 : 500,
      message: isTimeout
        ? "Сервис расчёта доставки не ответил вовремя"
        : "Не удалось соединиться с сервисом расчёта доставки",
    };
  }
}
