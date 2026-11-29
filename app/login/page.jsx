import LoginPage from "../../src/LoginPage.jsx";

export const metadata = {
  title: "Login / Sign Up — Mitra Shop",
  description: "Sign in or create a Mitra Shop customer account to manage orders, addresses, and wishlist.",
};

export default function LoginRoute() {
  return <LoginPage initialMode="login" />;
}
