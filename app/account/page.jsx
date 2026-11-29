import CustomerDashboard from "../../src/CustomerDashboard.jsx";

export const metadata = {
  title: "My Account — Mitra Shop",
  description: "Manage your Mitra Shop orders, profile, delivery addresses, wishlist, and support requests.",
};

export default function AccountRoute() {
  return <CustomerDashboard />;
}
