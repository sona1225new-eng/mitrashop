import CustomerDashboard from "../../src/CustomerDashboard.jsx";
import { buildMetadata, getSeoSettings } from "../../src/lib/seo.js";

export async function generateMetadata() {
  const settings = await getSeoSettings();
  return {
    ...buildMetadata({
      settings,
      path: "/account",
      title: "My Account",
      description: "Manage your Mitra Shop orders, profile, delivery addresses, wishlist, and support requests.",
    }),
    robots: { index: false, follow: false },
  };
}

export default function AccountRoute() {
  return <CustomerDashboard />;
}
