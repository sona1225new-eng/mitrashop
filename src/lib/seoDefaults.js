export const SEO_PAGE_DEFINITIONS = [
  { path: "/", label: "Home" },
  { path: "/landing-page-two", label: "Landing page" },
  { path: "/blog", label: "Blog" },
  { path: "/cart", label: "Cart" },
  { path: "/checkout", label: "Checkout" },
  { path: "/login", label: "Login" },
  { path: "/signup", label: "Sign up" },
];

export const SEO_PAGE_PATHS = SEO_PAGE_DEFINITIONS.map((page) => page.path);

export function createDefaultSeoSettings() {
  return {
    siteTitle: "Mitra Shop — Ideas into reality",
    defaultDescription: "Discover thoughtfully selected electronics, maker kits, and components at Mitra Shop.",
    defaultShareImage: "",
    googleAnalyticsId: "",
    googleAnalyticsEnabled: true,
    googleSearchConsoleCode: "",
    googleSearchConsoleEnabled: true,
    pages: SEO_PAGE_DEFINITIONS.map((page) => ({ ...page, metaTitle: "", metaDescription: "" })),
  };
}
