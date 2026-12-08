import LoginPage from "../../src/LoginPage.jsx";
import { buildMetadata, getSeoSettings } from "../../src/lib/seo.js";

export async function generateMetadata() {
  const settings = await getSeoSettings();
  return buildMetadata({
    settings,
    path: "/signup",
    title: "Create Account",
    description: "Create a Mitra Shop customer account.",
  });
}

export default function SignupRoute() {
  return <LoginPage initialMode="signup" />;
}
