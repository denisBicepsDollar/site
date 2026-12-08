import { pageMetadata } from "@/shared/lib/seo/page-metadata";
import { CartScreen } from "@/pages-flat/cart";

export const metadata = pageMetadata({
  title: "Корзина — Зеленые усы",
  description: "Ваша корзина растений в магазине «Зелёные усы».",
  path: "/cart",
  index: false,
});

export default function CartPage() {
  return <CartScreen />;
}
