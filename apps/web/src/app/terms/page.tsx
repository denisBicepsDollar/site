import { pageMetadata } from "@/shared/lib/seo/page-metadata";
import { UserAgreementContent } from "@/pages-flat/legal";

export const metadata = pageMetadata({
  title: "Пользовательское соглашение и Публичная оферта — Зеленые усы",
  description: "Условия заказа, оплаты, доставки и возврата растений в цветочной лавке «Зелёные усы».",
  path: "/terms",
  index: false,
});

export default function TermsPage() {
  return <UserAgreementContent />;
}
