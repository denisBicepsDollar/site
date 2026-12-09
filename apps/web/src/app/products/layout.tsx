import { type ReactNode } from "react";
import { getSiteUrl } from "@/shared/config";
import { ProductsLayoutShell } from "@/widgets/catalog-sidebar";
import {
  getCachedCatalogLabels,
  getCachedCatalogProducts,
} from "@/shared/api/server";

// ISR: layout каталога (лейблы/счётчики сайдбара) кэшируется и ревалидируется
// по времени и по тегу "catalog" (on-demand после заказа).
export const revalidate = 60;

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
