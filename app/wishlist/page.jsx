import ShopPage from "../../src/ShopPages.jsx";
import { buildMetadata, getSeoSettings } from "../../src/lib/seo.js";

export async function generateMetadata() {
  const settings = await getSeoSettings();
  return buildMetadata({ settings, path: "/wishlist", title: "Your Wishlist" });
}

export default function WishlistPage() {
  return <ShopPage type="wishlist" />;
}
