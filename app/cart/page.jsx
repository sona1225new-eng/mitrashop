import ShopPage from "../../src/ShopPages.jsx";
import { buildMetadata, getSeoSettings } from "../../src/lib/seo.js";

export async function generateMetadata() {
  const settings = await getSeoSettings();
  return buildMetadata({ settings, path: "/cart", title: "Your Cart" });
}

export default function CartPage() {
  return <ShopPage type="cart" />;
}
