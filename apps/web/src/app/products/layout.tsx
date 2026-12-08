import { type ReactNode } from "react";
import { getSiteUrl } from "@/shared/config";
import { ProductsLayoutShell } from "@/widgets/catalog-sidebar";
import {
  getCachedCatalogLabels,
  getCachedCatalogProducts,
} from "@/shared/api/server";

// Catalog data is fetched per request; block before streaming so missing routes
// return a real 404 instead of a soft 404 to search engines.
export const dynamic = "force-dynamic";

async function ProductsLayoutLoader({ children }: { children: ReactNode }) {
  const [initialLabels, firstPage] = await Promise.all([
    getCachedCatalogLabels(),
    getCachedCatalogProducts({ page: "1" }),
  ]);

  const initialMeta = firstPage?.isError ? undefined : firstPage?.meta;

  return (
    <ProductsLayoutShell
      initialLabels={initialLabels}
      initialMeta={initialMeta}
      siteUrl={getSiteUrl()}
    >
      {children}
    </ProductsLayoutShell>
  );
}

export default async function ProductsLayout({ children }: { children: ReactNode }) {
  return await ProductsLayoutLoader({ children });
}
