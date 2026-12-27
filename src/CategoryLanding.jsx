"use client";

import { useState } from "react";
import Link from "next/link";
import { productImageUrl } from "./StorefrontData.jsx";

const CATEGORY_TRUST_BADGES = [
  {
    label: "Genuine Tested Hardware",
    icon: (
      <svg viewBox="0 0 72 72" aria-hidden="true" focusable="false">
        <path d="M36 8 58 16v18c0 14-9 24-22 30C23 58 14 48 14 34V16z" />
        <path d="m25 34 8 8 17-18" />
      </svg>
    ),
  },
  {
    label: "Fast PAN-India Dispatch",
    icon: (
      <svg viewBox="0 0 72 72" aria-hidden="true" focusable="false">
        <path d="M8 18h36v31H8zM44 29h12l9 11v9H44z" />
        <circle cx="21" cy="51" r="6" />
        <circle cx="54" cy="51" r="6" />
        <path d="M15 27h14m-14 8h10" />
      </svg>
    ),
  },
  {
    label: "Maker Technical Support",
    icon: (
      <svg viewBox="0 0 72 72" aria-hidden="true" focusable="false">
        <path d="M14 39v-6a22 22 0 0 1 44 0v6" />
        <rect x="10" y="36" width="12" height="20" rx="6" />
        <rect x="50" y="36" width="12" height="20" rx="6" />
        <path d="M56 54c-2 7-8 10-17 10h-6" />
      </svg>
    ),
  },
];

function CategoryTile({ subcategory }) {
  const [imageUnavailable, setImageUnavailable] = useState(!subcategory.image);

  return (
    <Link className="shop-category-landing__tile" href={`/category/${subcategory.slug}`}>
      <span className="shop-category-landing__media">
        <span className="shop-category-landing__shadow" aria-hidden="true" />
        {imageUnavailable ? (
          <svg className="shop-category-landing__fallback" viewBox="0 0 64 64" aria-hidden="true">
            <rect x="14" y="14" width="36" height="36" rx="5" />
            <path d="M24 24h16v16H24zM8 23h6m-6 9h6m-6 9h6m36-18h6m-6 9h6m-6 9h6M23 8v6m9-6v6m9-6v6m-18 36v6m9-6v6m9-6v6" />
          </svg>
        ) : (
          <img
            src={productImageUrl(subcategory.image, 560, 85)}
            alt=""
            loading="lazy"
            onError={() => setImageUnavailable(true)}
          />
        )}
      </span>
      <span className="shop-category-landing__name">{subcategory.name}</span>
    </Link>
  );
}

export default function CategoryLanding({ categoryName, description, subCategories, breadcrumb }) {
  return (
    <section className="shop-container shop-category-landing">
      <nav className="shop-category-landing__breadcrumb" aria-label="Breadcrumb">
        {breadcrumb.map((item, index) => (
          <span className="shop-category-landing__breadcrumb-item" key={`${item.name}-${index}`}>
            {item.href
              ? <Link href={item.href}>{item.name}</Link>
              : <span aria-current="page">{item.name}</span>}
            {index < breadcrumb.length - 1 && <span aria-hidden="true">→</span>}
          </span>
        ))}
      </nav>

      <h1 className="shop-category-landing__title">{categoryName}</h1>
      {/<\/?[a-z][\s\S]*>/i.test(String(description || "")) ? (
        <div className="shop-category-landing__description rich-html-content" dangerouslySetInnerHTML={{ __html: description }} />
      ) : (
        <p className="shop-category-landing__description">
          <strong>{categoryName}</strong> — {description}
        </p>
      )}

      <div className="shop-category-landing__trust" aria-label="Store assurances">
        {CATEGORY_TRUST_BADGES.map((badge) => (
          <div className="shop-category-landing__trust-item" key={badge.label}>
            {badge.icon}
            <span>{badge.label}</span>
          </div>
        ))}
      </div>

      {subCategories.length > 0 && (
        <nav className="shop-category-landing__grid" aria-label={`${categoryName} subcategories`}>
          {subCategories.map((subcategory) => (
            <CategoryTile key={subcategory.slug} subcategory={subcategory} />
          ))}
        </nav>
      )}
    </section>
  );
}
