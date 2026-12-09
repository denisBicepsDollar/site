import type { MetadataRoute } from "next";
import { getCachedCatalogProducts } from "@/shared/api/server";
import { getSiteUrl } from "@/shared/config";

// Sitemap зависит от живого каталога (API). Во время docker build API недоступен,
// поэтому оставляем динамическую генерацию на запросе.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  const entries: MetadataRoute.Sitemap = [
    {
      url: `${siteUrl}/`,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${siteUrl}/products`,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${siteUrl}/about`,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${siteUrl}/contact`,
      changeFrequency: "monthly",
      priority: 0.5,
    },
  ];

  const firstPage = await getCachedCatalogProducts({ page: "1" });
  if (firstPage.isError) throw new Error("Catalog unavailable while generating sitemap");
  const counts = firstPage?.meta?.counts;

  const categories = Object.keys(counts?.categories ?? {});
  for (const cat of categories) {
    if (!Number(counts?.categories?.[cat])) continue;
    const encodedCat = encodeURIComponent(cat);
    entries.push({
      url: `${siteUrl}/products/${encodedCat}`,
      changeFrequency: "daily",
      priority: 0.8,
    });

    const subs = Object.keys(counts?.byCategory?.[cat] ?? {});
    for (const sub of subs) {
      if (!Number(counts?.byCategory?.[cat]?.[sub])) continue;
      const encodedSub = encodeURIComponent(sub);
      entries.push({
        url: `${siteUrl}/products/${encodedCat}/${encodedSub}`,
        changeFrequency: "daily",
        priority: 0.8,
      });

      const types = Object.keys(counts?.typesByCategory?.[cat]?.[sub] ?? {});
      for (const type of types) {
        if (!Number(counts?.typesByCategory?.[cat]?.[sub]?.[type])) continue;
        entries.push({
          url: `${siteUrl}/products/${encodedCat}/${encodedSub}/${encodeURIComponent(type)}`,
          changeFrequency: "daily",
          priority: 0.7,
        });
      }
    }
  }

  const seenSlugs = new Set<string>();
  const addProductsFromPage = (items: any[] | undefined) => {
    for (const product of items ?? []) {
      const slug = product?.slug?.trim();
      if (!slug || seenSlugs.has(slug)) continue;
      seenSlugs.add(slug);
      entries.push({
        url: `${siteUrl}/product/${encodeURIComponent(slug)}`,
        changeFrequency: "weekly",
        priority: 0.7,
      });
    }
  };

  addProductsFromPage(firstPage?.data);

  let currentPage = 1;
  let hasMore = Boolean(firstPage?.meta?.hasMore);
  while (hasMore && currentPage < 200) {
    currentPage += 1;
    const nextPage = await getCachedCatalogProducts({
      page: String(currentPage),
    });
    if (nextPage?.isError) throw new Error("Catalog unavailable while generating sitemap");
    addProductsFromPage(nextPage?.data);
    hasMore = Boolean(nextPage?.meta?.hasMore);
  }

  if (hasMore) throw new Error("Catalog exceeds the sitemap page limit");
  return entries;
}
