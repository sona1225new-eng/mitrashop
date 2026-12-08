import CheckoutPage from "../../src/CheckoutPage.jsx";
import { buildMetadata, getSeoSettings } from "../../src/lib/seo.js";

export async function generateMetadata() {
  const settings = await getSeoSettings();
  return buildMetadata({
    settings,
    path: "/checkout",
    title: "Checkout",
    description: "Complete your order with secure delivery and flexible payment options on Mitra Shop.",
  });
}

export default function Checkout() {
  return <CheckoutPage />;
}
