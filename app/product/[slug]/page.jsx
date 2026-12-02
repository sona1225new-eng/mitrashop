import ShopPage from "../../../src/ShopPages.jsx";
import { loadStorefrontCatalog } from "../../../src/lib/storefrontCatalog.js";

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const catalog = await loadStorefrontCatalog();
  const product = catalog.products.find((item) => item.id === slug);
  return { title: `${product?.name || slug.replaceAll("-", " ")} — Mitra Shop`, description: product?.description || undefined };
}

export default async function ProductPage({ params }) {
  const { slug } = await params;
  return <ShopPage type="product" slug={slug} />;
}
