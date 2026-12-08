import { notFound } from "next/navigation";
import { buildCatalogMetadata, ProductsScreen } from "@/pages-flat/products";
import {
  isUnknownEmptyCatalogRoute,
  normalizeCatalogFilters,
} from "@/entities/product";
import { fetchCatalogPageData } from "@/shared/api/server";

type PageProps = {
  params: Promise<{ category: string; subcategory: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params, searchParams }: PageProps) {
  const { category, subcategory } = await params;
  return buildCatalogMetadata({ category, subcategory, searchParams });
}

async function SubcategoryCatalogLoader({ params, searchParams }: PageProps) {
  const [resolvedSearch, resolvedRoute] = await Promise.all([
    searchParams,
    params,
  ]);

  const initialFilters = normalizeCatalogFilters(resolvedSearch, resolvedRoute);
  const data = await fetchCatalogPageData(initialFilters);

  // A query-string type is a filter, not part of this route's identity.
  const { type: _typeFilter, ...routeFilters } = initialFilters;
  if (isUnknownEmptyCatalogRoute(data, routeFilters)) {
    notFound();
  }

  return <ProductsScreen initialData={data} initialFilters={initialFilters} />;
}

export default async function ProductsSubcategoryPage(props: PageProps) {
  return await SubcategoryCatalogLoader(props);
}
