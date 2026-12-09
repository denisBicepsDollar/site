import { pageMetadata } from "@/shared/lib/seo/page-metadata";
import { PrivacyPolicyContent } from "@/pages-flat/legal";

export const metadata = pageMetadata({
  title: "Политика конфиденциальности — Зеленые усы",
  description: "Политика обработки и защиты персональных данных цветочной лавки «Зелёные усы».",
  path: "/privacy",
  index: false,
});

export default function PrivacyPage() {
  return <PrivacyPolicyContent />;
}
