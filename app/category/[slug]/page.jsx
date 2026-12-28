import ShopPage from "../../../src/ShopPages.jsx";
import { findCategoryBySlug, pdfCategories } from "../../../src/categoriesData.js";
import { loadStorefrontCatalog } from "../../../src/lib/storefrontCatalog.js";
import { absoluteUrl, buildMetadata, getSeoSettings, serializeJsonLd } from "../../../src/lib/seo.js";

export const revalidate = 300;

function getCategoryPageData(slug) {
  const match = findCategoryBySlug(slug);
  const category = match?.category || pdfCategories[0];
  const pageCategory = match?.subcategory || category;
  const canonicalSlug = match?.subcategory?.slug || category.slug;
  const canonical = absoluteUrl(`/category/${canonicalSlug}`);

  return { match, category, pageCategory, canonical };
}

function findCategoryInTree(categories, slug) {
  for (const category of categories) {
    if (category.slug === slug || category.aliases?.includes(slug)) return { category, pageCategory: category };
    for (const subcategory of category.subcategories || []) {
      if (subcategory.slug === slug || subcategory.aliases?.includes(slug)) return { category, pageCategory: subcategory };
      for (const nested of subcategory.subcategories || []) {
        if (nested.slug === slug || nested.aliases?.includes(slug)) return { category, pageCategory: nested };
      }
    }
  }
  return null;
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const [catalog, settings] = await Promise.all([loadStorefrontCatalog(), getSeoSettings()]);
  const match = findCategoryInTree(catalog.categories, slug);
  const fallback = getCategoryPageData(slug);
  const category = match?.category || fallback.category;
  const pageCategory = match?.pageCategory || fallback.pageCategory;
  return buildMetadata({
    settings,
    path: `/category/${pageCategory.slug}`,
    title: pageCategory.name,
    description: category.description || settings.defaultDescription,
    image: pageCategory.image,
  });
}

export default async function CategoryPage({ params }) {
  const { slug } = await params;
  const catalog = await loadStorefrontCatalog();
  const match = findCategoryInTree(catalog.categories, slug);
  const fallback = getCategoryPageData(slug);
  const category = match?.category || fallback.category;
  const pageCategory = match?.pageCategory || fallback.pageCategory;
  const canonical = absoluteUrl(`/category/${pageCategory.slug}`);
  const isSubcategory = Boolean(match && match.pageCategory !== match.category) || Boolean(fallback.match?.subcategory);
  const breadcrumbItems = [
    { name: "Home", url: absoluteUrl("/landing-page-two") },
    { name: "Shop", url: absoluteUrl("/landing-page-two") },
  ];

  if (isSubcategory) {
    breadcrumbItems.push({ name: category.name, url: absoluteUrl(`/category/${category.slug}`) });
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
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />
      <ShopPage type="category" slug={slug} />
    </>
  );
}
