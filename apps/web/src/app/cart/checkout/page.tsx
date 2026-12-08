import { pageMetadata } from "@/shared/lib/seo/page-metadata";
import { CheckoutScreen } from "@/pages-flat/checkout";

export const metadata = pageMetadata({
  title: "Оформление заказа — Зеленые усы",
  description: "Оформление заказа растений в магазине «Зелёные усы».",
  path: "/cart/checkout",
  index: false,
});

export default function CheckoutPage() {
  return <CheckoutScreen />;
}
