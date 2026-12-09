import type { ProductDetail, ProductVariant } from "@/entities/product";

export const DEFAULT_PRODUCT_IMAGE = "/default-image.png";

/** Include every variant even if the product-level gallery is incomplete. */
export function collectProductGalleryImages(
  product: ProductDetail | null,
  currentVariant: ProductVariant | undefined,
  variants: ProductVariant[],
  hasSelectedVariant: boolean,
): string[] {
  const candidates = hasSelectedVariant
    ? [currentVariant?.previewImage, ...(currentVariant?.images ?? []), product?.previewImage, ...(product?.images ?? [])]
    : [product?.previewImage, currentVariant?.previewImage, ...(currentVariant?.images ?? []), ...(product?.images ?? [])];
  candidates.push(...variants.flatMap((variant) => [variant.previewImage, ...(variant.images ?? [])]));
  const unique = [...new Set(candidates.map((src) => src?.trim()).filter((src): src is string => Boolean(src)))];
  const realImages = unique.filter((src) => src !== DEFAULT_PRODUCT_IMAGE);
  return realImages.length ? realImages : [DEFAULT_PRODUCT_IMAGE];
}
