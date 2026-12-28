import ShopPage from "../../../src/ShopPages.jsx";
import { permanentRedirect } from "next/navigation";
import { resolveProjectSlugRedirect } from "../../../src/lib/projectSlugAvailability.js";
import { loadStorefrontCatalog } from "../../../src/lib/storefrontCatalog.js";
import { absoluteUrl, buildMetadata, getSeoSettings, serializeJsonLd } from "../../../src/lib/seo.js";
import { getProjectKitOptions, getProjectFromPrice } from "../../../src/lib/projectKitOptions.js";

export const revalidate = 300;

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const [catalog, settings] = await Promise.all([loadStorefrontCatalog(), getSeoSettings()]);
  const product = catalog.products.find((item) => item.slug === slug);
  return buildMetadata({
    settings,
    path: `/product/${slug}`,
    title: product?.name || slug.replaceAll("-", " "),
    description: product?.description || settings.defaultDescription,
    image: product?.image,
  });
}

export default async function ProductPage({ params }) {
  const { slug } = await params;
  const catalog = await loadStorefrontCatalog();
  const product = catalog.products.find((item) => item.slug === slug);
  if (!product && !catalog.error) {
    const redirectSlug = await resolveProjectSlugRedirect(slug);
    if (redirectSlug) permanentRedirect(`/product/${redirectSlug}`);
  }
  const structuredData = product ? {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description,
    image: (product.images?.length ? product.images : [product.image]).filter(Boolean).map(absoluteUrl),
    ...(product.sku ? { sku: product.sku } : {}),
    category: product.category,
    offers: product.type === "project" ? {
      "@type": "AggregateOffer",
      url: absoluteUrl(`/product/${product.slug}`),
      priceCurrency: "INR",
      lowPrice: getProjectFromPrice(product),
      highPrice: Math.max(getProjectFromPrice(product), ...getProjectKitOptions(product).filter((option) => option.enabled !== false).map((option) => Number(option.price))),
      offerCount: getProjectKitOptions(product).length,
      offers: getProjectKitOptions(product).map((option) => ({
        "@type": "Offer",
        name: option.name,
        url: absoluteUrl(`/product/${product.slug}`),
        priceCurrency: "INR",
        price: option.price,
        ...(option.sku ? { sku: option.sku } : {}),
        availability: option.enabled !== false && (option.stock === null || option.stock === undefined || option.stock > 0)
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
        itemCondition: "https://schema.org/NewCondition",
      })),
    } : {
      "@type": "Offer",
      url: absoluteUrl(`/product/${product.slug}`),
      priceCurrency: "INR",
      price: product.price,
      availability: product.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
    },
  } : null;
  return (
    <>
      {structuredData && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }} />}
      <ShopPage type="product" slug={slug} />
    </>
  );
}
