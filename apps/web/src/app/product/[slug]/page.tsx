import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getProductBreadcrumbs, ProductScreen } from "@/pages-flat/product";
import { sortVariants } from "@/entities/product/lib/sort-variants";
import {
  getCachedCatalogLabels,
  getCachedCatalogProducts,
  getCachedProductBySlug,
} from "@/shared/api/server";
import { DEFAULT_OG_IMAGE, getSiteUrl, SITE_NAME } from "@/shared/config";

// ISR: карточка товара ревалидируется по времени и по тегу "catalog".
export const revalidate = 60;

type PageProps = {
  params: Promise<{ slug: string }>;
};

function decodeSlugParam(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const decodedSlug = decodeSlugParam(slug);
  const { data: product, isError } = await getCachedProductBySlug(decodedSlug);

  if (isError) {
    throw new Error("Product service unavailable");
  }

  if (!isError && !product) {
    notFound();
  }

  const title = `${product.name} — купить в ${SITE_NAME}`;
  const description =
    product.shortDescription ||
    product.description ||
    `${product.name} в интернет-магазине «${SITE_NAME}».`;
  const canonical = `/product/${encodeURIComponent(product.slug || decodedSlug)}`;
  const image = product.previewImage || DEFAULT_OG_IMAGE;

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      type: "website",
      locale: "ru_RU",
      title,
      description,
      url: canonical,
      siteName: SITE_NAME,
      images: [{ url: image, alt: product.name }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}

async function ProductLoader({ params }: PageProps) {
  const { slug } = await params;
  const decodedSlug = decodeSlugParam(slug);

  const { data: product, isError } = await getCachedProductBySlug(decodedSlug);

  if (isError) throw new Error("Product service unavailable");
  if (!product) notFound();

  const [{ data: relatedProducts, meta }, fallbackLabels] = await Promise.all([
    product.type?.trim()
      ? getCachedCatalogProducts({ type: product.type.trim(), page: "1" })
      : Promise.resolve({ data: [], meta: undefined }),
    getCachedCatalogLabels(),
  ]);

  const labels = meta?.labels ?? fallbackLabels;

  const siteUrl = getSiteUrl();
  const productUrl = `${siteUrl}/product/${encodeURIComponent(product.slug || decodedSlug)}`;
  const rawImage = product.previewImage || DEFAULT_OG_IMAGE;
  const imageUrl = /^https?:\/\//i.test(rawImage)
    ? rawImage
    : `${siteUrl}${rawImage.startsWith("/") ? rawImage : `/${rawImage}`}`;
  const variants = Array.isArray(product.variants) ? product.variants : [];
  const defaultVariant = sortVariants(variants)[0];
  const hasStock = Boolean(defaultVariant?.id) && Number(defaultVariant?.stock) > 0;
  const effectivePrice = Number(defaultVariant?.price ?? product.price ?? 0);

  const breadcrumbItems = getProductBreadcrumbs(product, labels).map((crumb) => ({
    name: crumb.label,
    item: `${siteUrl}${crumb.href ?? `/product/${encodeURIComponent(product.slug || decodedSlug)}`}`,
  }));

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: breadcrumbItems.map((entry, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: entry.name,
        item: entry.item,
      })),
    },
    {
      "@context": "https://schema.org",
      "@type": "Product",
      name: product.name,
      description:
        product.shortDescription ||
        product.description ||
        `${product.name} в интернет-магазине «${SITE_NAME}».`,
      image: imageUrl,
      sku: product.sku || undefined,
      url: productUrl,
      ...(Number.isFinite(effectivePrice) && effectivePrice > 0 ? { offers: {
        "@type": "Offer",
        url: productUrl,
        priceCurrency: "RUB",
        price: effectivePrice,
        availability: hasStock
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
      } } : {}),
    },
  ];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\u003c"),
        }}
      />
      <ProductScreen
        key={product.id ?? decodedSlug}
        product={product}
        products={relatedProducts ?? []}
        labels={labels}
      />
    </>
  );
}

export default async function ProductPage(props: PageProps) {
  return await ProductLoader(props);
}
