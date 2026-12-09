import type { ShippingConfigNode } from "../model/order-store";

/**
 * Почтовые тарифы Почты России (коды объектов API tariff.pochta.ru).
 * Значения совпадают с apps/shop/cart/checkout-step2/constants.js.
 */
export const POCHTA_TARIFFS = [
  { object: "4030", label: "Обычная посылка" },
  { object: "47030", label: "1 класс" },
  { object: "7030", label: "EMS" },
] as const;

export const DEFAULT_PARCEL_WEIGHT_GRAMS = 1000;

export const shippingMethodsConfig: ShippingConfigNode[] = [
  {
    id: "pickup",
    name: "Самовывоз",
    price: 0,
    description:
      "Адрес: Брянская обл. Новозыбков. После оформления мы свяжемся с вами.",
    time: "0-1 день",
  },
  {
    id: "delivery",
    name: "Доставка",
    description: "СДЭК, Почта России",
    variants: [
      {
        id: "russian_post",
        name: "Почта России",
        description: "Стоимость и сроки считаем по тарифам Почты России",
        variants: [
          {
            id: "pickup_post_office",
            name: "В отделение",
            description: "Доступные тарифы: посылка, 1 класс",
          },
          {
            id: "courier",
            name: "Курьером до двери (EMS)",
            description: "Доставка экспресс-почтой по адресу",
          },
        ],
      },
      {
        id: "cdek",
        name: "СДЭК",
        description: "Стоимость уточняется после подтверждения",
        time: "2-4 рабочих дня",
      },
    ],
  },
];

/** Human-readable delivery label for the order confirmation, including older records. */
export function getOrderDeliveryTitle(order: {
  deliveryMethod: string;
  deliveryCompany: string | null;
  deliveryType: string | null;
  pochtaTariffName: string | null;
  cdekTariffName: string | null;
}): string {
  if (order.deliveryMethod === "pickup") return "Самовывоз";
  const company = order.deliveryCompany === "russian_post"
    ? "Почта России"
    : order.deliveryCompany === "cdek" ? "СДЭК" : "Доставка";
  const method = order.deliveryType === "pickup_post_office"
    ? "В отделение"
    : order.deliveryType === "courier" ? "Курьером до двери" : null;
  const rawTariff = (order.pochtaTariffName || order.cdekTariffName)?.trim();
  // Stored names may be internal IDs in older records, rather than labels.
  const tariff = rawTariff && !/^(pickup|delivery|pickup_post_office|courier|russian_post|cdek)$/i.test(rawTariff)
    ? rawTariff : null;
  return [company, method, tariff].filter((part, index, parts) => part && parts.indexOf(part) === index).join(" · ");
}
