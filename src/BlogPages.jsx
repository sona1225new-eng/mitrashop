"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Footer, Header } from "./LandingPageTwo.jsx";

const fallbackImage = "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1000&q=85";
const dateText = (value) => value
  ? new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
  : "";

async function getArticle(path) {
  const response = await fetch(path, { cache: "no-store" });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || `Request failed (${response.status}).`);
  return result;
}

function ArticleCard({ article }) {
  return (
    <article className="journal-card">
      <Link href={`/blog/${article.slug}`} className="journal-card__image">
        <img src={article.coverImage || fallbackImage} alt="" loading="lazy" />
      </Link>
      <div className="journal-card__body">
        <span className="journal-card__type">{article.type === "tutorial" ? "TUTORIAL" : "BLOG"}</span>
        <h2><Link href={`/blog/${article.slug}`}>{article.title}</Link></h2>
        <p>{article.excerpt || article.content?.slice(0, 180)}</p>
        <div><small>{dateText(article.createdAt)}</small><Link href={`/blog/${article.slug}`}>Read article →</Link></div>
      </div>
    </article>
  );
}

export function BlogIndexPage() {
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    getArticle("/api/articles?limit=100")
      .then((result) => { if (active) setArticles(result.items || []); })
      .catch((err) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  const blogs = articles.filter((article) => article.type === "blog");
  const tutorials = articles.filter((article) => article.type === "tutorial");
  return (
    <div className="shop-page-frame">
      <Header />
      <main className="shop-main">
        <div className="shop-container journal-page">
          <nav className="shop-breadcrumbs" aria-label="Breadcrumb"><Link href="/landing-page-two">Home</Link><span><i>/</i><strong>Journal &amp; tutorials</strong></span></nav>
          <div className="shop-page-title"><div><p className="shop-eyebrow">IDEAS INTO REALITY</p><h1>Journal &amp; tutorials</h1><p>Stories, guides, and practical projects for curious makers.</p></div></div>
          {error ? <p className="journal-notice" role="alert">{error}</p> : loading ? <p className="journal-message" role="status">Loading articles…</p> : !articles.length ? <div className="journal-message">New articles and tutorials are coming soon.</div> : (
            <>
              {blogs.length > 0 && <section className="journal-section"><h2>Latest blogs</h2><div className="journal-grid">{blogs.map((article) => <ArticleCard key={article._id} article={article} />)}</div></section>}
              {tutorials.length > 0 && <section className="journal-section"><h2>Tutorials</h2><div className="journal-grid">{tutorials.map((article) => <ArticleCard key={article._id} article={article} />)}</div></section>}
            </>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}

export function BlogArticlePage({ slug }) {
  const [article, setArticle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    getArticle(`/api/articles/${encodeURIComponent(slug)}`)
      .then((result) => { if (active) setArticle(result.item); })
      .catch((err) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [slug]);
  return (
    <div className="shop-page-frame">
      <Header />
      <main className="shop-main">
        <div className="shop-container journal-page">
          <nav className="shop-breadcrumbs" aria-label="Breadcrumb"><Link href="/landing-page-two">Home</Link><span><i>/</i><Link href="/blog">Journal &amp; tutorials</Link></span>{article && <span><i>/</i><strong>{article.title}</strong></span>}</nav>
          {loading ? <p className="journal-message" role="status">Loading article…</p> : error || !article ? (
            <div className="journal-message" role="alert"><h1>Article unavailable</h1><p>{error || "This article could not be found."}</p><Link href="/blog">Browse all articles</Link></div>
          ) : (
            <article className="journal-article">
              <header><span className="journal-card__type">{article.type === "tutorial" ? "TUTORIAL" : "BLOG"}</span><h1>{article.title}</h1>{article.excerpt && <p>{article.excerpt}</p>}<small>By {article.author || "Mitra Shop"}{article.createdAt ? ` · ${dateText(article.createdAt)}` : ""}</small></header>
              {article.coverImage && <img className="journal-article__cover" src={article.coverImage} alt="" />}
              <div className="journal-article__content">{article.content.split(/\n\s*\n/).map((paragraph, index) => paragraph.trim() && <p key={index}>{paragraph.trim()}</p>)}</div>
              <Link className="journal-back-link" href="/blog">← Back to all articles</Link>
            </article>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
