import Link from "next/link";
import { Header, Footer } from "../../LandingPageTwo.jsx";
import { serializeJsonLd } from "../../lib/seo.js";

export default function CalculatorShell({ title, description, breadcrumbCurrent, faqs = [], children }) {
  const faqJsonLd = faqs.length > 0
    ? {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faqs.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: item.answer,
        },
      })),
    }
    : null;

  return (
    <div className="shop-page-frame l2-page">
      <Header />
      <main className="shop-main calc-main">
        <div className="shop-container">
          <nav className="shop-breadcrumbs" aria-label="Breadcrumb">
            <Link href="/">Home</Link>
            <span>
              <i aria-hidden="true">/</i>
              {breadcrumbCurrent ? <Link href="/calculators">Calculators</Link> : <strong>Calculators</strong>}
            </span>
            {breadcrumbCurrent && (
              <span>
                <i aria-hidden="true">/</i>
                <strong>{breadcrumbCurrent}</strong>
              </span>
            )}
          </nav>

          <section className="calc-hero">
            <h1>{title}</h1>
            <p>{description}</p>
          </section>

          {children}
        </div>
      </main>
      <Footer />
      {faqJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(faqJsonLd) }}
        />
      )}
    </div>
  );
}
