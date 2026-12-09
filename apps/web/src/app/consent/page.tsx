import { pageMetadata } from "@/shared/lib/seo/page-metadata";
import { ConsentContent } from "@/pages-flat/legal";

export const metadata = pageMetadata({
  title: "Согласие на обработку персональных данных — Зеленые усы",
  description: "Согласие на обработку персональных данных пользователей сайта цветочной лавки «Зелёные усы».",
  path: "/consent",
  index: false,
});

export default function ConsentPage() {
  return <ConsentContent />;
}
