import { Suspense } from "react";
import { getCachedCatalogProducts } from "@/shared/api/server";
import { FeaturedProducts } from "./featured-products";

async function FeaturedProductsLoader() {
  const response = await getCachedCatalogProducts({ page: "1" });
  const products = Array.isArray(response?.data) ? response.data : [];

  return <FeaturedProducts products={products} />;
}

export default function FeaturedProd() {
  return (
    <Suspense fallback={<FeaturedProducts products={[]} isLoading />}>
      <FeaturedProductsLoader />
    </Suspense>
  );
}
