import { BlogArticlePage } from "../../../src/BlogPages.jsx";

export default async function BlogPostPage({ params }) {
  const { slug } = await params;
  return <BlogArticlePage slug={slug} />;
}
