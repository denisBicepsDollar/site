import {
  getCategoryLabel,
  getSubcategoryLabel,
  getTypeLabel,
  type CatalogLabels,
  type ProductDetail,
} from "@/entities/product";

export type ProductBreadcrumb = { label: string; href?: string };

export function getTypeCatalogHref(type: string): string {
  return `/products?type=${encodeURIComponent(type.trim())}`;
}

export function getProductBreadcrumbs(
  product: ProductDetail,
  labels?: CatalogLabels,
): ProductBreadcrumb[] {
  const category = product.category?.trim();
  const subcategory = product.subcategory?.trim();
  const type = product.type?.trim();
  const breadcrumbs: ProductBreadcrumb[] = [
    {label: "Главная", href: "/"},
    {label: "Каталог", href: "/products"},
  ];
  if (category) {
    breadcrumbs.push({label: getCategoryLabel(category, labels), href: `/products/${encodeURIComponent(category)}`});
  }
  // If legacy data uses the same code for both, the type crumb already represents it.
  if (category && subcategory && subcategory.toLowerCase() !== type?.toLowerCase()) {
    breadcrumbs.push({
      label: getSubcategoryLabel(subcategory, labels),
      href: `/products/${encodeURIComponent(category)}/${encodeURIComponent(subcategory)}`,
    });
  }
  if (type) breadcrumbs.push({label: getTypeLabel(type, labels), href: getTypeCatalogHref(type)});
  breadcrumbs.push({label: product.name});
  return breadcrumbs;
}

export function getRelatedProducts<T extends {id?: string | null; type?: string | null}>(
  product: Pick<ProductDetail, "id" | "type">,
  products: T[],
): T[] {
  const type = product.type?.trim().toLowerCase();
  if (!type) return [];
  return products
    .filter((item) => item && item.id !== product.id && item.type?.trim().toLowerCase() === type)
    .slice(0, 6);
}
