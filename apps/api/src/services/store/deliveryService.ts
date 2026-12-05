import db from "@/db/index";
import { productVariantsInProducts } from "@drizzle/schema";
import { inArray } from "drizzle-orm";

/**
 * Логика расчёта доставки, перенесённая из apps/shop (checkout-step2).
 * Источник тарифов — открытый API Почты России tariff.pochta.ru.
 */

export const POCHTA_FROM_INDEX = process.env.POCHTA_FROM_INDEX ?? "243020";
const POCHTA_TARIFF_API = "https://tariff.pochta.ru";

export type DeliveryCompany = "russian_post" | "cdek";

export interface PochtaTariffOption {
  /** Код объекта Почты России (4030, 47030, 7030) */
  object: string;
  label: string;
  price: number;
  delivery?: {
    min: number | null;
    max: number | null;
    deadline: string | null;
  };
}

interface PochtaTariffDefinition {
  object: string;
  label: string;
}

export interface DeliveryTariffsResult {
  company: DeliveryCompany;
  toIndex: string;
  weight: number;
  sumoc: number;
  /** Сроки доставки Почты России в нормализованном виде */
  delivery: {
    min: number | null;
    max: number | null;
    deadline: string | null;
  } | null;
  tariffs: PochtaTariffOption[];
}

interface PochtaCalculateResponse {
  ground?: { valnds?: number };
  delivery?: { min?: number; max?: number; deadline?: string };
  postoffice?: Array<{ index?: string | number; name?: string; address?: string }>;
  [key: string]: unknown;
}

function ceilRub(priceInKopecks: number): number {
  return Math.ceil(priceInKopecks / 100);
}

/** Нормализация сроков доставки из ответа API Почты России. */
export function extractPochtaDeliveryInfo(data: unknown) {
  const payload = (data ?? {}) as {
    delivery?: { min?: number | null; max?: number | null; deadline?: string | null };
    items?: Array<{
      delivery?: { min?: number | null; max?: number | null; deadline?: string | null };
    }>;
  };

  if (payload.delivery) {
    return {
      min: payload.delivery.min ?? null,
      max: payload.delivery.max ?? null,
      deadline: payload.delivery.deadline ?? null,
    };
  }

  const items = Array.isArray(payload.items) ? payload.items : [];
  const rangeItem = items.find(
    (item) =>
      item?.delivery &&
      (item.delivery.min != null || item.delivery.max != null),
  );
  const deadlineItem = items.find((item) => item?.delivery?.deadline);

  return {
    min: rangeItem?.delivery?.min ?? null,
    max: rangeItem?.delivery?.max ?? null,
    deadline: deadlineItem?.delivery?.deadline ?? null,
  };
}

async function calculatePochtaTariff(
  toIndex: string,
  weight: number,
  sumoc: number,
  tariff: PochtaTariffDefinition,
): Promise<PochtaTariffOption | null> {
  const params = new URLSearchParams({
    json: "",
    object: tariff.object,
    from: POCHTA_FROM_INDEX,
    to: String(toIndex),
    weight: String(weight),
    sumoc: String(sumoc),
  });

  const urlTariff = `${POCHTA_TARIFF_API}/tariff/v1/calculate?${params.toString()}`;
  const urlDelivery = `${POCHTA_TARIFF_API}/delivery/v1/calculate?${params.toString()}`;

  try {
    const [tariffResponse, deliveryResponse] = await Promise.all([
      fetch(urlTariff, { signal: AbortSignal.timeout(8000) }),
      fetch(urlDelivery, { signal: AbortSignal.timeout(8000) }),
    ]);

    if (!tariffResponse.ok) return null;

    const data = (await tariffResponse.json()) as PochtaCalculateResponse;
    const price = ceilRub(Number(data?.ground?.valnds ?? 0));
    if (!Number.isFinite(price) || price <= 0) return null;

    const deliveryData = deliveryResponse.ok
      ? await deliveryResponse.json()
      : null;

    return {
      object: tariff.object,
      label: tariff.label,
      price,
      delivery: deliveryData ? extractPochtaDeliveryInfo(deliveryData) : undefined,
    };
  } catch {
    return null;
  }
}

/** Проверка индекса получателя: 6 цифр. */
export function normalizePostalIndex(value: unknown): string | null {
  const digits = String(value ?? "").replace(/\D/g, "");
  return /^\d{6}$/.test(digits) ? digits : null;
}

/** Вес отправления по объёмам горшков (граммы) — как в apps/shop берём с запасом. */
export const DEFAULT_PARCEL_WEIGHT_GRAMS = 1000;
/**
 * Грубая оценка веса горшка с растением: ~40 г на 1 см диаметра.
 * Объём в справочнике задаётся как «D12», «D9» и т.п.
 */
const GRAMS_PER_CM_DIAMETER = 40;

function estimateVariantWeight(volume: string | null | undefined): number {
  const raw = String(volume ?? "");
  const match = raw.match(/d\s*(\d{1,2})/i) ?? raw.match(/(\d{1,2})\s*(?:см|cm)/i);
  if (!match) return 0;

  const diameter = Number(match[1]);
  if (!Number.isFinite(diameter) || diameter <= 0) return 0;

  return Math.round(diameter * GRAMS_PER_CM_DIAMETER);
}

/** Оценка веса посылки по количеству горшков в заказе. */
export function estimateParcelWeight(
  items: Array<{ volume?: string | null; quantity: number }>,
): number {
  const itemsWeight = items.reduce(
    (sum, item) =>
      sum + estimateVariantWeight(item.volume) * Math.max(0, item.quantity),
    0,
  );

  // Упаковка + минимальный вес для корректного расчёта Почты.
  return Math.max(DEFAULT_PARCEL_WEIGHT_GRAMS, itemsWeight + 300);
}

/** Оценка веса по артикулам вариантов (если фронтенд прислал только variantId). */
export async function estimateParcelWeightForVariants(
  variants: Array<{ variantId: string; quantity: number }>,
): Promise<number> {
  if (variants.length === 0) return DEFAULT_PARCEL_WEIGHT_GRAMS;

  const variantIds = Array.from(new Set(variants.map((item) => item.variantId)));
  let rows: Array<{ id: string; name: string | null }> = [];

  try {
    rows = await db
      .select({ id: productVariantsInProducts.id, name: productVariantsInProducts.name })
      .from(productVariantsInProducts)
      .where(inArray(productVariantsInProducts.id, variantIds));
  } catch {
    return DEFAULT_PARCEL_WEIGHT_GRAMS;
  }

  const volumeByVariant = new Map(rows.map((row) => [row.id, row.name]));

  return estimateParcelWeight(
    variants.map((item) => ({
      volume: volumeByVariant.get(item.variantId) ?? null,
      quantity: item.quantity,
    })),
  );
}

export type DeliveryTariffsResultState =
  | { ok: true; data: DeliveryTariffsResult }
  | { ok: false; status: 400 | 502; message: string };

/**
 * Расчёт вариантов доставки Почтой России до индекса получателя.
 * Возвращает готовые тарифы с ценой (руб.) и сроками.
 */
export async function calculatePochtaDelivery(params: {
  toIndex: unknown;
  weight?: unknown;
  declaredValue?: unknown;
  items?: Array<{ variantId: string; quantity: number }>;
}): Promise<DeliveryTariffsResultState> {
  const toIndex = normalizePostalIndex(params.toIndex);
  if (!toIndex) {
    return {
      ok: false,
      status: 400,
      message: "Укажите почтовый индекс получателя (6 цифр)",
    };
  }

  const rawWeight = Number(params.weight);
  const weight =
    Number.isFinite(rawWeight) && rawWeight >= 100
      ? Math.min(Math.round(rawWeight), 50000)
      : params.items && params.items.length > 0
        ? await estimateParcelWeightForVariants(params.items)
        : DEFAULT_PARCEL_WEIGHT_GRAMS;

  const rawDeclaredValue = Number(params.declaredValue);
  const declaredValue =
    Number.isFinite(rawDeclaredValue) && rawDeclaredValue >= 0
      ? Math.round(rawDeclaredValue)
      : 0;

  // sumoc в API Почты России передаётся в копейках.
  const sumocKopecks = Math.max(1, declaredValue) * 100;

  const tariffDefinitions: PochtaTariffDefinition[] = [
    { object: "4030", label: "Обычная посылка" },
    { object: "47030", label: "1 класс" },
    { object: "7030", label: "EMS" },
  ];

  const settlements = await Promise.allSettled(
    tariffDefinitions.map((tariff) =>
      calculatePochtaTariff(toIndex, weight, sumocKopecks, tariff),
    ),
  );

  const tariffs = settlements
    .filter(
      (item): item is PromiseFulfilledResult<PochtaTariffOption | null> =>
        item.status === "fulfilled",
    )
    .map((item) => item.value)
    .filter((item): item is PochtaTariffOption => Boolean(item))
    .sort((a, b) => a.price - b.price);

  if (tariffs.length === 0) {
    return {
      ok: false,
      status: 502,
      message: "Не удалось получить тарифы Почты России. Попробуйте позже.",
    };
  }

  const regularTariff = tariffs.find((tariff) => tariff.object !== "7030");

  return {
    ok: true,
    data: {
      company: "russian_post",
      toIndex,
      weight,
      sumoc: declaredValue,
      delivery: regularTariff?.delivery ?? tariffs[0]?.delivery ?? null,
      tariffs: tariffs.map((tariff) => ({
        object: tariff.object,
        label: tariff.label,
        price: tariff.price,
        delivery: tariff.delivery,
      })),
    },
  };
}
