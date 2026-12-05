import type { Metadata } from "next";
import { UserAgreementContent } from "@/pages-flat/legal";

export const metadata: Metadata = {
  title: "Пользовательское соглашение — Зеленые усы",
  description:
    "Условия использования сайта и оформления заказов в интернет-магазине растений «Зеленые усы»: заказы, доставка, оплата, возврат и персональные данные.",
  robots: { index: false, follow: true },
};

export default function TermsPage() {
  return <UserAgreementContent />;
}
