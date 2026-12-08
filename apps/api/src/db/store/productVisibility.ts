import {eq} from "drizzle-orm";
import {productsInProducts} from "@drizzle/schema";

/** Public storefront queries must not expose drafts, archived or null-status products. */
export function activeProduct(product: typeof productsInProducts = productsInProducts) {
  return eq(product.status, "active");
}
