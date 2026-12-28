import { BlogArticlePage } from "../../../src/BlogPages.jsx";
import { absoluteUrl, buildMetadata, getPublishedArticle, getSeoSettings, serializeJsonLd } from "../../../src/lib/seo.js";
import { sanitizeArticleContent } from "../../../src/lib/articleContent.js";

export const revalidate = 300;

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const [article, settings] = await Promise.all([getPublishedArticle(slug), getSeoSettings()]);
  return buildMetadata({
    settings,
    path: `/blog/${slug}`,
    title: article?.metaTitle || article?.title || "Article",
    titleIsExact: Boolean(article?.metaTitle),
    description: article?.metaDescription || article?.excerpt || settings.defaultDescription,
    image: article?.shareImage || article?.coverImage,
    type: "article",
  });
}

export default async function BlogPostPage({ params }) {
  const { slug } = await params;
  const article = await getPublishedArticle(slug);
  const text = article ? sanitizeArticleContent(article.content).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim() : "";
  const structuredData = article ? {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.metaTitle || article.title,
    description: article.metaDescription || article.excerpt || text.slice(0, 300),
    image: article.shareImage || article.coverImage ? absoluteUrl(article.shareImage || article.coverImage) : undefined,
    author: { "@type": "Person", name: article.author || "Mitra Shop" },
    publisher: { "@type": "Organization", name: "Mitra Shop" },
    datePublished: article.createdAt,
    dateModified: article.updatedAt || article.createdAt,
    mainEntityOfPage: absoluteUrl(`/blog/${slug}`),
  } : null;
  return (
    <>
      {structuredData && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }} />}
      <BlogArticlePage slug={slug} />
    </>
  );
}
