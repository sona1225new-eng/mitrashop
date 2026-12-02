import "../styles.css";
import "../landing-page-two.css";
import "../shop-pages.css";
import "../account-pages.css";
import { ShopStoreProvider } from "../src/ShopStore.jsx";
import { AuthProvider } from "../src/AuthStore.jsx";
import { StorefrontDataProvider } from "../src/StorefrontData.jsx";

export const metadata = {
  title: "Mitra Shop — Ideas into reality",
  description: "Discover thoughtfully selected electronics, maker kits, and components at Mitra Shop.",
};

export const viewport = {
  themeColor: "#f8f6ff",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
      </head>
      <body id="top"><ShopStoreProvider><AuthProvider><StorefrontDataProvider value={{ categories: [], products: [], error: "", loading: true }}>{children}</StorefrontDataProvider></AuthProvider></ShopStoreProvider></body>
    </html>
  );
}
