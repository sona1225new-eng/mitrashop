import { BlogIndexPage } from "../../src/BlogPages.jsx";
import { buildMetadata, getSeoSettings } from "../../src/lib/seo.js";

export const revalidate = 300;

export async function generateMetadata() {
  const settings = await getSeoSettings();
  return buildMetadata({
    settings,
    path: "/blog",
    title: "Journal & Tutorials",
    description: "Explore maker stories, electronics guides, and step-by-step tutorials from Mitra Shop.",
  });
}

export default function BlogPage() {
  return <BlogIndexPage />;
}
