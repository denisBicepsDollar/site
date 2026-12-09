import { pageMetadata } from "@/shared/lib/seo/page-metadata";
import { AboutScreen } from "@/pages-flat/about";

export const metadata = pageMetadata({
  title: "О магазине — Зеленые усы",
  description: "Узнайте о цветочной лавке «Зелёные усы», выращивании растений, бережной упаковке и помощи с уходом.",
  path: "/about",
});

export default function AboutPage() {
  return <main><AboutScreen /></main>;
}
