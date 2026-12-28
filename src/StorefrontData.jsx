"use client";

import { createContext, useContext } from "react";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { products as staticProducts } from "./catalogData.js";
import { pdfCategories, readyMadeProjectsCategory } from "./categoriesData.js";

const StorefrontDataContext = createContext({ categories: [], products: [], error: "", loading: true });

const staticCategories = [...pdfCategories, readyMadeProjectsCategory];
const productCategories = new Map();

function collectProductCategories(categories, depth = 0) {
  for (const category of categories) {
    for (const productId of category.productIds || []) {
      const current = productCategories.get(productId);
      if (!current || depth > current.depth) {
        productCategories.set(productId, { category, depth });
      }
    }
    collectProductCategories(category.subcategories || [], depth + 1);
  }
}

collectProductCategories(staticCategories);

function findStaticCategoryTrail(target, categories = staticCategories, root = null) {
  for (const category of categories) {
    const rootCategory = root || category;
    if (category.slug === target?.slug) {
      return {
        category: rootCategory,
        subcategory: category.slug === rootCategory.slug ? null : category,
      };
    }
    const nested = findStaticCategoryTrail(target, category.subcategories || [], rootCategory);
    if (nested) return nested;
  }
  return null;
}

const staticProductItems = [
  ...staticProducts.featured.map((product) => ({ ...product, featured: true })),
  ...staticProducts.recommended,
  ...staticProducts.latest,
  ...staticProducts.readyMadeProjects.map((product) => ({ ...product, category: "Ready-made Projects" })),
];

const staticCatalog = {
  categories: staticCategories,
  products: staticProductItems.map((product) => {
    const assignedCategory = product.category === "Ready-made Projects"
      ? readyMadeProjectsCategory
      : productCategories.get(product.id)?.category;
    const categoryTrail = findStaticCategoryTrail(assignedCategory);
    const category = categoryTrail?.category || assignedCategory;
    const subcategory = categoryTrail?.subcategory;
    const image = product.image || "";
    return {
      ...product,
      slug: product.slug || product.id,
      category: category?.name || product.category || "Shop",
      categoryId: category?.slug || "",
      categorySlug: category?.slug || "",
      subcategory: subcategory?.name || "",
      subcategoryId: subcategory?.slug || "",
      subcategorySlug: subcategory?.slug || "",
      image,
      images: image ? [image] : [],
      mrp: product.mrp ?? product.oldPrice,
      stock: product.inStock === false ? 0 : 10,
      inStock: product.inStock !== false,
      type: product.category === "Ready-made Projects" ? "project" : "product",
      status: "published",
    };
  }),
};

export function StorefrontDataProvider({ value, children }) {
  const [catalog, setCatalog] = useState({
    ...value,
    ...staticCatalog,
    error: "",
    isFallback: false,
    loading: true,
  });
  const pathname = usePathname();
  useEffect(() => {
    if (pathname.startsWith("/admin")) return;
    let active = true;
    const applyFallback = (error) => {
      const message = typeof error === "string" ? error : error?.message || "Catalog request failed.";
      console.warn("Could not load storefront catalog; using static catalog:", message);
      if (active) {
        setCatalog({
          ...staticCatalog,
          error: message,
          isFallback: true,
          loading: false,
        });
      }
    };

    fetch("/api/catalog", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) {
          applyFallback(result.error || "Catalog request failed.");
          return;
        }
        if (active) setCatalog({ ...result, error: "", isFallback: false, loading: false });
      })
      .catch(applyFallback);
    return () => { active = false; };
  }, [pathname]);
  return (
    <StorefrontDataContext.Provider value={catalog}>
      {catalog.isFallback && process.env.NODE_ENV === "development" && !pathname.startsWith("/admin") && (
        <div
          role="alert"
          style={{ padding: "10px 20px", background: "#fff1f0", color: "#8a1f17", textAlign: "center", fontSize: 14 }}
        >
          Store catalog is unavailable: {catalog.error}
        </div>
      )}
      {children}
    </StorefrontDataContext.Provider>
  );
}

export function useStorefrontData() {
  return useContext(StorefrontDataContext);
}

export function findCatalogCategoryMatch(categories, slug) {
  const normalized = String(slug || "").toLowerCase().trim();
  for (const category of categories) {
    if (category.slug === normalized || category.aliases?.includes(normalized)) {
      return { category, subcategory: null };
    }
    for (const subcategory of category.subcategories || []) {
      if (subcategory.slug === normalized || subcategory.aliases?.includes(normalized)) {
        return { category, subcategory };
      }
      for (const nested of subcategory.subcategories || []) {
        if (nested.slug === normalized || nested.aliases?.includes(normalized)) {
          return { category, subcategory: nested, parentSubcategory: subcategory };
        }
      }
    }
  }
  return null;
}

export function productImageUrl(image, width = 900, quality = 85) {
  if (!image) return "";
  const raw = String(image).trim();
  if (/^https?:\/\//i.test(raw)) {
    if (raw.includes("res.cloudinary.com/") && raw.includes("/image/upload/")) {
      const [prefix, rest] = raw.split("/image/upload/");
      if (rest && !/^(?:f_|q_|w_|c_)/.test(rest)) {
        const w = Math.max(120, Math.min(1800, Number(width) || 900));
        return `${prefix}/image/upload/f_auto,q_auto,w_${w},c_limit/${rest}`;
      }
    }
    return raw;
  }
  const photoId = raw.replace(/^photo:/, "").replace(/\s+/g, "");
  return `https://images.unsplash.com/${photoId}?auto=format&fit=crop&w=${width}&q=${quality}`;
}
