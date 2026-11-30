import ShopPage from "../../../src/ShopPages.jsx";
import { findCategoryBySlug, pdfCategories } from "../../../src/categoriesData.js";

const SITE_ORIGIN = "https://mitrashop-sigma.vercel.app";

function getCategoryPageData(slug) {
  const match = findCategoryBySlug(slug);
  const category = match?.category || pdfCategories[0];
  const pageCategory = match?.subcategory || category;
  const canonicalSlug = match?.subcategory?.slug || category.slug;
  const canonical = `${SITE_ORIGIN}/category/${canonicalSlug}`;

  return { match, category, pageCategory, canonical };
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const { category, pageCategory, canonical } = getCategoryPageData(slug);
  return {
    title: `${pageCategory.name} — Mitra Shop`,
    description: category.description,
    alternates: { canonical },
  };
}

export default async function CategoryPage({ params }) {
  const { slug } = await params;
  const { match, category, pageCategory, canonical } = getCategoryPageData(slug);
  const breadcrumbItems = [
    { name: "Home", url: `${SITE_ORIGIN}/landing-page-two` },
    { name: "Shop", url: `${SITE_ORIGIN}/landing-page-two` },
  ];

  if (match?.subcategory) {
    breadcrumbItems.push({ name: category.name, url: `${SITE_ORIGIN}/category/${category.slug}` });
  }
  breadcrumbItems.push({ name: pageCategory.name, url: canonical });

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: pageCategory.name,
    description: category.description,
    url: canonical,
    breadcrumb: {
      "@type": "BreadcrumbList",
      itemListElement: breadcrumbItems.map((item, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: item.name,
        item: item.url,
      })),
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }}
      />
      <ShopPage type="category" slug={slug} />
    </>
  );
}
