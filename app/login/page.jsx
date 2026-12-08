import LoginPage from "../../src/LoginPage.jsx";
import { buildMetadata, getSeoSettings } from "../../src/lib/seo.js";

export async function generateMetadata() {
  const settings = await getSeoSettings();
  return buildMetadata({
    settings,
    path: "/login",
    title: "Login / Sign Up",
    description: "Sign in or create a Mitra Shop customer account to manage orders, addresses, and wishlist.",
  });
}

export default function LoginRoute() {
  return <LoginPage initialMode="login" />;
}
