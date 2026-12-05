import type { Metadata } from "next";
import { PrivacyPolicyContent } from "@/pages-flat/legal";

export const metadata: Metadata = {
  title: "Политика конфиденциальности — Зеленые усы",
  description:
    "Политика конфиденциальности персональных данных интернет-магазина растений «Зеленые усы»: какие данные мы собираем, зачем и как их защищаем.",
  robots: { index: false, follow: true },
};

export default function PrivacyPage() {
  return <PrivacyPolicyContent />;
}
