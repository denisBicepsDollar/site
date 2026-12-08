import { Suspense } from "react";
import { getCachedHeroData } from "@/shared/api/server";
import { HeroView } from "./hero-view";

async function HeroContent() {
  const { product, totalCount } = await getCachedHeroData();
  return <HeroView featuredProduct={product} totalCount={totalCount} />;
}

export function Hero() {
  return (
    <Suspense
      fallback={<div aria-hidden="true" className="min-h-[36rem]" />}
    >
      <HeroContent />
    </Suspense>
  );
}
