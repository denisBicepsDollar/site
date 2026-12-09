import { pageMetadata } from "@/shared/lib/seo/page-metadata";
import { Hero } from "@/pages-flat/home";
import { Marquee } from "@/widgets/marquee";
import { FeaturedProd } from "@/widgets/featured-products";
import { Faq } from "@/widgets/faq";

// ISR: регенерация главной в фоне; мгновенная инвалидация — через revalidateTag("catalog").
export const revalidate = 60;

export const metadata = pageMetadata({
  title: "Каталог комнатных и садовых растений — Зеленые усы",
  description: "Комнатные и садовые растения собственного выращивания. Подберём растение, бережно упакуем и поможем с уходом. Самовывоз и доставка по России.",
  path: "/",
});

export default function Home() {
  return (
    <main className="flex flex-col gap-16 md:gap-24">
      <Hero />
      <Marquee />
      <FeaturedProd />
      <Faq />
    </main>
  );
}
