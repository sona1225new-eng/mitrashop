import LandingPageTwo from "../../src/LandingPageTwo.jsx";
import { buildMetadata, getSeoSettings } from "../../src/lib/seo.js";

export async function generateMetadata() {
  const settings = await getSeoSettings();
  return buildMetadata({
    settings,
    path: "/landing-page-two",
    description: settings.defaultDescription,
  });
}

export default function LandingPageTwoPage() {
  return <LandingPageTwo />;
}
