import type { Request, Response } from "express";
import * as deliveryService from "@/services/store/deliveryService";

interface DeliveryTariffsPayload {
  company?: string;
  toIndex?: string;
  weight?: number;
  declaredValue?: number;
  items?: Array<{ variantId?: string; quantity?: number }>;
}

export async function calculateTariffs(req: Request, res: Response) {
  const payload = (req.body ?? {}) as DeliveryTariffsPayload;
  const company = String(payload.company ?? "russian_post").trim();

  if (company !== "russian_post" && company !== "cdek") {
    return res.status(400).json({
      code: "INVALID_DELIVERY_COMPANY",
      message: "Неизвестная служба доставки",
    });
  }

  if (company === "cdek") {
    return res.status(501).json({
      code: "CDEK_NOT_CONFIGURED",
      message:
        "Расчёт СДЭК временно недоступен: не настроены ключи API. Стоимость уточнит менеджер после подтверждения заказа.",
    });
  }

  const items = Array.isArray(payload.items)
    ? payload.items
        .map((item) => ({
          variantId: String(item?.variantId ?? "").trim(),
          quantity: Number(item?.quantity),
        }))
        .filter(
          (item) =>
            item.variantId &&
            Number.isInteger(item.quantity) &&
            item.quantity > 0,
        )
    : [];

  const result = await deliveryService.calculatePochtaDelivery({
    toIndex: payload.toIndex,
    weight: payload.weight,
    declaredValue: payload.declaredValue,
    items,
  });

  if (!result.ok) {
    return res.status(result.status).json({
      code: "DELIVERY_CALCULATION_FAILED",
      message: result.message,
    });
  }

  return res.status(200).json(result.data);
}
