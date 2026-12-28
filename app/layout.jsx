import "../styles.css";
import "../landing-page-two.css";
import "../shop-pages.css";
import "../account-pages.css";
import Script from "next/script";
import { DM_Sans, Manrope } from "next/font/google";
import { buildMetadata, getSeoSettings } from "../src/lib/seo.js";

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-dm-sans",
});
const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
  variable: "--font-manrope",
});
import { ShopStoreProvider } from "../src/ShopStore.jsx";
import { AuthProvider } from "../src/AuthStore.jsx";
import { StorefrontDataProvider } from "../src/StorefrontData.jsx";
import MobileBottomNav from "../src/MobileBottomNav.jsx";

export async function generateMetadata() {
  const settings = await getSeoSettings();
  return buildMetadata({ settings, path: "/", description: settings.defaultDescription });
}

export const viewport = {
  themeColor: "#f8f6ff",
  viewportFit: "cover",
};

export default async function RootLayout({ children }) {
  const settings = await getSeoSettings();
  const analyticsId = settings.googleAnalyticsEnabled ? settings.googleAnalyticsId : "";
  return (
    <html lang="en" className={`${dmSans.variable} ${manrope.variable}`}>
      <body id="top" className={dmSans.className}>
        <ShopStoreProvider><AuthProvider><StorefrontDataProvider value={{ categories: [], products: [], error: "", loading: true }}>{children}<MobileBottomNav /></StorefrontDataProvider></AuthProvider></ShopStoreProvider>
        {analyticsId && (
          <>
            <Script src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(analyticsId)}`} strategy="afterInteractive" />
            <Script id="google-analytics" strategy="afterInteractive">
              {`window.dataLayer = window.dataLayer || []; function gtag(){window.dataLayer.push(arguments);} gtag('js', new Date()); gtag('config', ${JSON.stringify(analyticsId)});`}
            </Script>
          </>
        )}
      </body>
    </html>
  );
}
