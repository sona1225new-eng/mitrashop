import { Footer, Header } from "../../../src/LandingPageTwo.jsx";

export default function ProductLoading() {
  return (
    <div className="shop-page-frame">
      <Header />
      <main className="shop-main">
        <div className="shop-container shop-product-loading" aria-label="Loading product details" role="status">
          <div className="shop-product-loading__image" />
          <div className="shop-product-loading__details">
            <span />
            <span />
            <span />
            <span />
            <span />
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
