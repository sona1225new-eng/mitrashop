"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useShopStore } from "./ShopStore.jsx";
import { useAuth } from "./AuthStore.jsx";
import { useStorefrontData, productImageUrl } from "./StorefrontData.jsx";
import { submitWithRecaptcha } from "./lib/useRecaptcha.js";
import { getProjectFromPrice } from "./lib/projectKitOptions.js";

const imageUrl = (image, width = 700) => productImageUrl(image, width, 82);

const rupees = (value) => `₹${value.toLocaleString("en-IN")}`;

const featuredBrands = [
  { name: "Bambu Lab", logo: "/assets/brands/bambu-lab.svg" },
  { name: "Sonoff", logo: "/assets/brands/sonoff-favicon.png" },
  { name: "RTL-SDR", logoText: "rtl-sdr.com" },
  { name: "Pro-Range", logo: "/assets/brands/pro-range.jpg" },
  { name: "SimpliFly", logo: "/assets/brands/simplifly.jpg" },
  { name: "WeAct Studio", logo: "/assets/brands/weact-studio.svg" },
  { name: "RunCam", logo: "/assets/brands/runcam.png" },
  { name: "VEGA Processor", logo: "/assets/brands/vega-processor.png" },
  {
    name: "Taparia",
    logo: "/assets/brands/taparia.png",
    logoClass: "l2-featured-brands__logo--light",
  },
  { name: "DWIN", logo: "/assets/brands/dwin.png" },
];

const featuredBrandRows = [featuredBrands.slice(0, 5), featuredBrands.slice(5)];

function scrollFeaturedBrandRail(rail, direction, brandCount) {
  const track = rail?.firstElementChild;
  const firstCard = track?.firstElementChild;
  if (!track || !firstCard || brandCount === 0) return;

  const cardStep = firstCard.getBoundingClientRect().width +
    (parseFloat(window.getComputedStyle(track).columnGap) || 0);
  const cycleWidth = cardStep * brandCount;
  const currentPosition = ((rail.scrollLeft % cycleWidth) + cycleWidth) % cycleWidth;
  const nextPosition = currentPosition + direction * cardStep;

  if (nextPosition < 0) {
    rail.scrollLeft = cycleWidth - cardStep;
  } else if (nextPosition >= cycleWidth) {
    rail.scrollLeft = 0;
  } else {
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    rail.scrollTo({ left: nextPosition, behavior });
  }
}

const categories = [
  ["Development Boards", "Arduino, ESP32, Raspberry Pi", "photo-1518770660439-4636190af475"],
  ["Robotics & IoT", "Sensors and smart modules", "photo-1485827404703-89b55fcc595e"],
  ["Electronic Components", "Resistors, LEDs and ICs", "photo-1553406830-ef2513450d76"],
  ["Sensors", "Environment and motion", "photo-1519389950473-47ba0277781c"],
  ["Motors & Actuators", "For machines and motion", "photo-1581092160562-40aa08e78837"],
  ["Tools & Equipment", "Build with confidence", "photo-1581092334651-ddf26d9a09d0"],
  ["Power & Batteries", "Reliable power solutions", "photo-1625842268584-8f3296236761"],
  ["Maker Kits", "Complete project bundles", "photo-1581091226825-a6a2a5aee158"],
];

const headerCategories = [
  ["Development Boards", "photo-1518770660439-4636190af475"],
  ["Drone Parts", "photo-1485827404703-89b55fcc595e"],
  ["Batteries, Power Supply and Accessories", "photo-1625842268584-8f3296236761"],
  ["3D Printers and Parts", "photo-1581092160562-40aa08e78837"],
  ["Sensors", "photo-1519389950473-47ba0277781c"],
  ["Electronic Components", "photo-1553406830-ef2513450d76"],
  ["Motors | Drivers | Pumps | Actuators", "photo-1581092334651-ddf26d9a09d0"],
  ["Electronic Modules and Displays", "photo-1597733336794-12d05021d510"],
  ["IoT and Wireless Modules", "photo-1558002038-1055907df827"],
  ["Mechanical Parts, Measurement & Workbench Tools", "photo-1581092160562-40aa08e78837"],
  ["DIY and Maker Kits", "photo-1581091226825-a6a2a5aee158"],
  ["Electric Vehicle Parts", "photo-1509391366360-2e959784a276"],
];

const categorySlugs = {
  "Development Boards": "development-boards",
  "Drone Parts": "drone-parts",
  "Batteries, Power Supply and Accessories": "batteries-power-supply-and-accessories",
  "3D Printers and Parts": "3d-printers-and-parts",
  Sensors: "sensors",
  "Electronic Components": "electronic-components",
  "Motors | Drivers | Pumps | Actuators": "motors-actuators",
  "Electronic Modules and Displays": "electronic-modules-and-displays",
  "IoT and Wireless Modules": "iot-and-wireless-modules",
  "Mechanical Parts, Measurement & Workbench Tools": "mechanical-parts-measurement-workbench-tools",
  "DIY and Maker Kits": "diy-maker-kits",
  "Electric Vehicle Parts": "electric-vehicle-parts",
};

const homeCategorySlugs = {
  "Development Boards": "development-boards",
  "Robotics & IoT": "robotics-iot",
  "Electronic Components": "electronic-components",
  Sensors: "sensors",
  "Motors & Actuators": "motors-actuators",
  "Tools & Equipment": "tools-equipment",
  "Power & Batteries": "batteries-power-supply-and-accessories",
  "Maker Kits": "diy-maker-kits",
};

const services = [
  ["01", "Fast Shipping", "Carefully packed orders dispatched across India."],
  ["02", "Secure Payments", "Multiple trusted payment options at checkout."],
  ["03", "Genuine Products", "Quality-tested components and electronics."],
  ["04", "Maker Support", "Help choosing parts for your next project."],
];

const serviceOffers = [
  ["Industrial 3D Printing", "photo-1581092160562-40aa08e78837"],
  ["Online FDM 3D Printing", "photo-1581092334651-ddf26d9a09d0"],
  ["Metal Laser Cutting", "photo-1581092160562-40aa08e78837"],
  ["Customized Lithium-ion Battery Pack", "photo-1625842268584-8f3296236761"],
  ["Non-Metal Laser Cutting", "photo-1581091226825-a6a2a5aee158"],
  ["PCB Manufacturing", "photo-1518770660439-4636190af475"],
];

const promotionalSlides = [
  {
    kicker: "WEEKEND BUILD",
    title: "Build smarter, from the first component",
    text: "Save on selected boards and maker essentials.",
    image: "photo-1581091226825-a6a2a5aee158",
  },
  {
    kicker: "SMARTER AUTOMATION",
    title: "Turn ideas into connected projects",
    text: "Explore sensors, controllers and IoT kits.",
    image: "photo-1558002038-1055907df827",
  },
];

const blogs = [
  ["Getting started with ESP32", "A practical guide to your first connected project.", "GUIDES", "photo-1518770660439-4636190af475"],
  ["Choosing the right sensor", "Match accuracy, range and power to your build.", "TIPS", "photo-1519389950473-47ba0277781c"],
  ["Your first Arduino project", "Learn the essentials with a simple step-by-step build.", "TUTORIAL", "photo-1581091226825-a6a2a5aee158"],
];

const tutorials = [
  {
    title: "Arduino: Build your first LED project",
    image: "photo-1581091226825-a6a2a5aee158",
    href: "https://docs.arduino.cc/built-in-examples/basics/Blink/",
  },
  {
    title: "Raspberry Pi: Explore beginner projects",
    image: "photo-1597733336794-12d05021d510",
    href: "https://projects.raspberrypi.org/en/projects",
  },
  {
    title: "ESP32: Get started with connected builds",
    image: "photo-1558002038-1055907df827",
    href: "https://docs.espressif.com/projects/esp-idf/en/stable/esp32/get-started/index.html",
  },
  {
    title: "IoT: Connect a sensor to Adafruit IO",
    image: "photo-1519389950473-47ba0277781c",
    href: "https://learn.adafruit.com/adafruit-io-basics-esp8266-arduino",
  },
];

function Icon({ name, size = 20 }) {
  const icons = {
    search: "⌕",
    user: "♙",
    heart: "♡",
    bag: "▢",
    menu: "☰",
    arrow: "→",
    chevron: "›",
    check: "✓",
    truck: "▰",
  };
  return <span className={`l2-icon l2-icon--${name}`} style={{ "--icon-size": `${size}px` }} aria-hidden="true">{icons[name]}</span>;
}

function HeaderIcon({ name, className = "" }) {
  const paths = {
    search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.2 4.2" /></>,
    location: <><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z" /><circle cx="12" cy="10" r="2" /></>,
    bell: <><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" /></>,
    heart: <path d="M20.2 8.8c0 4.5-8.2 10-8.2 10s-8.2-5.5-8.2-10a4.2 4.2 0 0 1 8.2-1.3 4.2 4.2 0 0 1 8.2 1.3Z" />,
    cart: <><path d="M3 4h2l2.2 11.1a2 2 0 0 0 2 1.6h8.9a2 2 0 0 0 1.9-1.4L22 8H6" /><circle cx="10" cy="20" r="1" /><circle cx="18" cy="20" r="1" /></>,
    user: <><circle cx="12" cy="8" r="3.5" /><path d="M5 21a7 7 0 0 1 14 0" /></>,
    chevron: <path d="m7 10 5 5 5-5" />,
    left: <><path d="m14 18-6-6 6-6" /><path d="M8 12h12" /></>,
    right: <><path d="m10 18 6-6-6-6" /><path d="M16 12H4" /></>,
    check: <><path d="M12 3 19 6v5c0 4.6-3 8-7 10-4-2-7-5.4-7-10V6l7-3Z" /><path d="m9 12 2 2 4-4" /></>,
    truck: <><path d="M3 6h11v11H3zM14 10h4l3 3v4h-7z" /><circle cx="7.5" cy="19" r="1.5" /><circle cx="17.5" cy="19" r="1.5" /></>,
    support: <><path d="M4 13v-2a8 8 0 0 1 16 0v2" /><path d="M4 13h3v6H6a2 2 0 0 1-2-2v-4ZM20 13h-3v6h1a2 2 0 0 0 2-2v-4ZM17 20c-1 1-2.5 1-4 1" /></>,
    package: <><path d="m3 7 9-4 9 4v10l-9 4-9-4V7Z" /><path d="m3 7 9 4 9-4M12 11v10M7.5 5l9 4" /></>,
    more: <><circle cx="5" cy="12" r="1.4" fill="currentColor" /><circle cx="12" cy="12" r="1.4" fill="currentColor" /><circle cx="19" cy="12" r="1.4" fill="currentColor" /></>,
  };
  return <svg className={`l2-header-icon${className ? ` ${className}` : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function Brand() {
  return (
    <a className="l2-brand" href="/landing-page-two" aria-label="Mitra Shop home">
      <span className="l2-brand__mark">M</span>
      <span className="l2-brand__text">mitra<span>shop</span><small>TECH FOR CURIOUS MINDS</small></span>
    </a>
  );
}

export function Header() {
  const { categories: catalogCategories } = useStorefrontData();
  const { user, isAuthenticated } = useAuth();
  const [moreOpen, setMoreOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifItems, setNotifItems] = useState([]);
  const [notifUnread, setNotifUnread] = useState(0);
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("");
  const [megaMenuOpen, setMegaMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [expandedMobileCat, setExpandedMobileCat] = useState(null);
  const categoriesRef = useRef(null);
  const megaMenuRef = useRef(null);
  const moreRef = useRef(null);
  const notifRef = useRef(null);
  const { cartCount, wishlistCount } = useShopStore();

  useEffect(() => {
    if (!isAuthenticated) {
      setNotifItems([]);
      setNotifUnread(0);
      return undefined;
    }
    let active = true;
    const loadNotifications = () => {
      fetch("/api/notifications", { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!active || !data) return;
          setNotifItems(Array.isArray(data.items) ? data.items.slice(0, 10) : []);
          setNotifUnread(Number(data.unreadCount) || 0);
        })
        .catch(() => {});
    };
    loadNotifications();
    const timer = window.setInterval(loadNotifications, 30000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [isAuthenticated]);

  async function markAllNotificationsRead() {
    if (!isAuthenticated) return;
    try {
      const res = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAll: true }),
      });
      if (res.ok) {
        setNotifItems((items) => items.map((item) => ({ ...item, isRead: true })));
        setNotifUnread(0);
      }
    } catch {}
  }

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (megaMenuRef.current && !megaMenuRef.current.contains(event.target)) {
        setMegaMenuOpen(false);
      }
      if (moreRef.current && !moreRef.current.contains(event.target)) {
        setMoreOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setNotifOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setMegaMenuOpen(false);
        setMobileMenuOpen(false);
        setMoreOpen(false);
        setNotifOpen(false);
      }
    };
    if (megaMenuOpen || mobileMenuOpen || moreOpen || notifOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [megaMenuOpen, mobileMenuOpen, moreOpen, notifOpen]);

  useEffect(() => {
    const handleOpenCategories = () => setMobileMenuOpen(true);
    window.addEventListener("mitra-open-categories", handleOpenCategories);
    return () => window.removeEventListener("mitra-open-categories", handleOpenCategories);
  }, []);

  return (
    <header className="l2-header">
      <div className="l2-utility">
        <div className="l2-shell l2-utility__inner">
          <strong>India&apos;s Trusted Electronics &amp; Maker Store</strong>
          <div className="l2-utility__trust">
            <span><HeaderIcon name="check" /> Verified Products</span>
            <span><HeaderIcon name="truck" /> PAN India Delivery</span>
            <a href="#support"><HeaderIcon name="support" /> 24x7 Support</a>
          </div>
        </div>
      </div>
      <div className="l2-shell l2-header__main">
        <Brand />
        <form className="l2-search" onSubmit={(event) => { event.preventDefault(); document.getElementById("products")?.scrollIntoView({ behavior: "smooth" }); }}>
          <HeaderIcon name="search" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search products, brands and more..." aria-label="Search products" />
          <button type="submit" aria-label="Submit search"><HeaderIcon name="search" /><span>Search</span></button>
        </form>
        <div className="l2-header__actions">
          <label className="l2-location"><HeaderIcon name="location" /><select aria-label="Select location" defaultValue=""><option value="" disabled>Select Location</option><option>Delhi NCR</option><option>Mumbai</option><option>Bengaluru</option><option>Other location</option></select><HeaderIcon name="chevron" /></label>
          <div className="l2-notif-wrap" ref={notifRef}>
            <button
              type="button"
              className="l2-header-action l2-notification"
              aria-label={`Notifications${notifUnread > 0 ? `, ${notifUnread} unread` : ""}`}
              aria-expanded={notifOpen}
              onClick={() => setNotifOpen((open) => !open)}
            >
              <HeaderIcon name="bell" />
              {notifUnread > 0 && <b className="l2-header-count">{notifUnread > 99 ? "99+" : notifUnread}</b>}
            </button>
            {notifOpen && (
              <div className="l2-notif-dropdown" role="dialog" aria-label="Notifications">
                <div className="l2-notif-dropdown__head">
                  <strong>Notifications</strong>
                  {isAuthenticated && notifUnread > 0 && (
                    <button type="button" onClick={markAllNotificationsRead}>Mark all read</button>
                  )}
                </div>
                {!isAuthenticated ? (
                  <div className="l2-notif-dropdown__empty">
                    <p>Sign in to view your order updates and alerts.</p>
                    <a href="/login?redirect=/account?tab=notifications" onClick={() => setNotifOpen(false)}>Sign in</a>
                  </div>
                ) : notifItems.length === 0 ? (
                  <div className="l2-notif-dropdown__empty">
                    <p>No notifications yet.</p>
                  </div>
                ) : (
                  <ul className="l2-notif-dropdown__list">
                    {notifItems.map((item) => (
                      <li key={item._id} className={item.isRead ? "" : "is-unread"}>
                        <a href={item.link || "/account?tab=notifications"} onClick={() => setNotifOpen(false)}>
                          <strong>{item.title}</strong>
                          <span>{item.message}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
                {isAuthenticated && (
                  <div className="l2-notif-dropdown__foot">
                    <a href="/account?tab=notifications" onClick={() => setNotifOpen(false)}>View all</a>
                  </div>
                )}
              </div>
            )}
          </div>
          <a className="l2-header-action" href="/wishlist" aria-label={`Wishlist, ${wishlistCount} ${wishlistCount === 1 ? "item" : "items"}`}><HeaderIcon name="heart" /><span>Wishlist</span>{wishlistCount > 0 && <b className="l2-header-count">{wishlistCount}</b>}</a>
          <a className="l2-header-action l2-cart" href="/cart" aria-label={`Cart, ${cartCount} ${cartCount === 1 ? "item" : "items"}`}><HeaderIcon name="cart" /><span>Cart</span>{cartCount > 0 && <b>{cartCount}</b>}</a>
          <div className="l2-more" ref={moreRef}>
            <button type="button" className="l2-header-action l2-more__toggle" aria-label="More" aria-expanded={moreOpen} onClick={() => setMoreOpen((open) => !open)}><span>More</span><HeaderIcon name="chevron" className="l2-more__icon-desktop" /><HeaderIcon name="more" className="l2-more__icon-mobile" /></button>
            {moreOpen && <div className="l2-more__menu"><a href="#categories" onClick={() => setMoreOpen(false)}>All categories</a><a href="/checkout" onClick={() => setMoreOpen(false)}>Checkout</a><a href="#products" onClick={() => setMoreOpen(false)}>Featured products</a><a href="#support" onClick={() => setMoreOpen(false)}>Customer support</a></div>}
          </div>
          <a className="l2-login" href={isAuthenticated ? "/account" : "/login"} aria-label={isAuthenticated ? "My Account" : "Login / Sign In"}><HeaderIcon name="user" /><span>{isAuthenticated ? user.fullName.split(" ")[0] : "Login / Sign In"}</span></a>
        </div>
      </div>

      {/* Image-Based Category Navigation Bar with Circular Images + All Categories Dropdown */}
      <nav className="l2-category-nav" aria-label="Product categories">
        <div className="l2-shell l2-category-nav__inner">
          {/* All Categories Mega Menu Trigger */}
          <div className="l2-mega-dropdown" ref={megaMenuRef}>
            <button
              type="button"
              className={`l2-all-categories-btn ${megaMenuOpen ? "is-open" : ""}`}
              onClick={() => {
                if (window.innerWidth <= 768) {
                  setMobileMenuOpen(true);
                } else {
                  setMegaMenuOpen((prev) => !prev);
                }
              }}
              aria-expanded={megaMenuOpen}
              aria-haspopup="true"
            >
              <span className="l2-all-categories-btn__icon">☰</span>
              <span className="l2-all-categories-btn__text">All Categories</span>
              <span className="l2-all-categories-btn__arrow">{megaMenuOpen ? "▴" : "▾"}</span>
            </button>

            {/* Desktop All Categories Dropdown */}
            {megaMenuOpen && (
              <div className="l2-mega-menu" role="menu">
                <div className="l2-mega-menu__header">
                  <div className="l2-mega-menu__header-title">
                    <strong>All Categories</strong>
                    <span>{catalogCategories.length} Departments</span>
                  </div>
                  <button
                    type="button"
                    className="l2-mega-menu__close"
                    onClick={() => setMegaMenuOpen(false)}
                    aria-label="Close menu"
                  >
                    ✕
                  </button>
                </div>
                <div className="l2-mega-menu__sidebar">
                  {catalogCategories.map((cat) => (
                    <a
                      key={cat.slug}
                      href={`/category/${cat.slug}`}
                      className="l2-mega-menu__side-item"
                      onClick={() => setMegaMenuOpen(false)}
                    >
                      <img
                        src={imageUrl(cat.image, 80)}
                        alt={cat.name}
                        className="l2-mega-menu__cat-thumb"
                      />
                      <span className="l2-mega-menu__cat-name">{cat.name}</span>
                      <span className="l2-mega-menu__side-arrow" aria-hidden="true">›</span>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Left Arrow for image scroller */}
          <button
            className="l2-category-nav__arrow"
            type="button"
            aria-label="Scroll categories left"
            onClick={() => categoriesRef.current?.scrollBy({ left: -360, behavior: "smooth" })}
          >
            <HeaderIcon name="left" />
          </button>

          {/* Preserved Image-Based Category Scroller (Circular Image + Name Below) */}
          <div className="l2-category-nav__scroller" ref={categoriesRef}>
            {catalogCategories.map((cat) => (
              <a
                className={`l2-category-item${activeCategory === cat.slug ? " is-active" : ""}`}
                href={`/category/${cat.slug}`}
                key={cat.slug}
                title={cat.name}
                aria-current={activeCategory === cat.slug ? "true" : undefined}
                onClick={() => setActiveCategory(cat.slug)}
              >
                <span className="l2-category-item__image">
                  <img src={imageUrl(cat.image, 160)} alt={cat.name} loading="lazy" />
                </span>
                <span className="l2-category-item__name">{cat.name}</span>
              </a>
            ))}
          </div>

          {/* Right Arrow for image scroller */}
          <button
            className="l2-category-nav__arrow"
            type="button"
            aria-label="Scroll categories right"
            onClick={() => categoriesRef.current?.scrollBy({ left: 360, behavior: "smooth" })}
          >
            <HeaderIcon name="right" />
          </button>
        </div>
      </nav>

      {/* Mobile Categories Slide-out Drawer */}
      {mobileMenuOpen && (
        <div className="l2-mobile-drawer-backdrop" onClick={() => setMobileMenuOpen(false)}>
          <div className="l2-mobile-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="l2-mobile-drawer__header">
              <h3>All Product Categories</h3>
              <button
                type="button"
                className="l2-mobile-drawer__close"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close categories menu"
              >
                ✕
              </button>
            </div>
            <div className="l2-mobile-drawer__content">
              {catalogCategories.map((cat) => {
                const isExpanded = expandedMobileCat === cat.slug;
                return (
                  <div className="l2-mobile-cat-group" key={cat.slug}>
                    <div className="l2-mobile-cat-header">
                      <a
                        href={`/category/${cat.slug}`}
                        className="l2-mobile-cat-link"
                        onClick={() => setMobileMenuOpen(false)}
                      >
                        <img src={imageUrl(cat.image, 60)} alt="" className="l2-mobile-cat-thumb" />
                        <span><b className="l2-mobile-cat-num">{cat.order + 1}.</b> {cat.name}</span>
                      </a>
                      {cat.subcategories.length > 0 && (
                        <button
                          type="button"
                          className="l2-mobile-expand-btn"
                          onClick={() => setExpandedMobileCat(isExpanded ? null : cat.slug)}
                          aria-label={isExpanded ? "Collapse" : "Expand"}
                        >
                          {isExpanded ? "−" : "+"}
                        </button>
                      )}
                    </div>
                    {isExpanded && cat.subcategories.length > 0 && (
                      <div className="l2-mobile-subcat-list">
                        {cat.subcategories.map((sub) => (
                          <div key={sub.slug}>
                            <a
                              href={`/category/${sub.slug}`}
                              className="l2-mobile-subcat-link"
                              onClick={() => setMobileMenuOpen(false)}
                            >
                              {sub.name}
                            </a>
                            {sub.subcategories && sub.subcategories.length > 0 && (
                              <div className="l2-mobile-subcat-nested">
                                {sub.subcategories.map((nested) => (
                                  <a
                                    key={nested.slug}
                                    href={`/category/${nested.slug}`}
                                    className="l2-mobile-subcat-link l2-mobile-subcat-link--nested"
                                    onClick={() => setMobileMenuOpen(false)}
                                  >
                                    ↳ {nested.name}
                                  </a>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

function Hero() {
  const [slide, setSlide] = useState(0);
  const heroSlides = [
    {
      kicker: "MITRA MAKER SPOTLIGHT",
      title: "Build your next big idea",
      text: "Discover development boards, components and tools for your next breakthrough.",
      image: "photo-1518770660439-4636190af475",
      action: "Explore components",
    },
    {
      kicker: "READY FOR YOUR NEXT PROJECT",
      title: "Smarter projects start here",
      text: "Find the sensors and wireless modules to connect your ideas to the world.",
      image: "photo-1558002038-1055907df827",
      action: "Shop smart modules",
    },
    {
      kicker: "TOOLS FOR REAL MAKERS",
      title: "Turn imagination into prototypes",
      text: "From first sketch to final build, get the essentials that keep you creating.",
      image: "photo-1581091226825-a6a2a5aee158",
      action: "Start building",
    },
    {
      kicker: "POWER EVERY BUILD",
      title: "The right parts make it possible",
      text: "Explore dependable electronics and maker essentials, all in one place.",
      image: "photo-1581092334651-ddf26d9a09d0",
      action: "Find your parts",
    },
  ];
  const promoCards = [
    ["Development boards", "Start with a solid foundation", "photo-1518770660439-4636190af475", "mint"],
    ["3D printing", "Make your ideas tangible", "photo-1581092160562-40aa08e78837", "lavender"],
    ["Power & batteries", "Reliable energy for every build", "photo-1625842268584-8f3296236761", "peach"],
    ["Sensors & modules", "Add intelligence to your project", "photo-1519389950473-47ba0277781c", "sage"],
  ];
  useEffect(() => {
    const timer = window.setInterval(() => setSlide((value) => (value + 1) % heroSlides.length), 6500);
    return () => window.clearInterval(timer);
  }, []);
  const current = heroSlides[slide];
  const moveSlide = (direction) => setSlide((value) => (value + direction + heroSlides.length) % heroSlides.length);

  return (
    <section className="l2-hero" aria-label="Featured promotions">
      <div className="l2-shell l2-hero__inner">
        <div className="l2-hero__promos" aria-label="Featured categories">
          {promoCards.map(([title, detail, image, tone]) => (
            <a className={`l2-hero-promo l2-hero-promo--${tone}`} href="#products" key={title}>
              <span className="l2-hero-promo__copy"><strong>{title}</strong><small>{detail}</small></span>
              <span className="l2-hero-promo__image"><img src={imageUrl(image, 180)} alt="" loading="lazy" /></span>
            </a>
          ))}
        </div>
        <div className="l2-hero__slider" aria-label="Featured offers">
          <div className="l2-hero__banner" aria-live="off">
            <img className="l2-hero__banner-image" key={current.image} src={imageUrl(current.image, 1600)} alt={current.title} fetchPriority="high" decoding="async" />
            <div className="l2-hero__banner-shade"></div>
            <div className="l2-hero__slide-copy">
              <p>{current.kicker}</p>
              <h1>{current.title}</h1>
              <span>{current.text}</span>
              <a className="l2-button l2-button--primary" href="#products">{current.action} <Icon name="arrow" /></a>
            </div>
            <button className="l2-hero__arrow l2-hero__arrow--previous" type="button" aria-label="Previous promotion" onClick={() => moveSlide(-1)}><HeaderIcon name="left" /></button>
            <button className="l2-hero__arrow l2-hero__arrow--next" type="button" aria-label="Next promotion" onClick={() => moveSlide(1)}><HeaderIcon name="right" /></button>
          </div>
          <div className="l2-hero__dots" aria-label="Choose a promotion">
            {heroSlides.map((item, index) => <button type="button" className={index === slide ? "is-active" : ""} onClick={() => setSlide(index)} aria-label={`Show promotion ${index + 1}: ${item.title}`} aria-pressed={index === slide} key={item.title} />)}
          </div>
        </div>
      </div>
    </section>
  );
}

function SectionHeading({ eyebrow, title, link = "View all", linkHref = "#products" }) {
  return (
    <div className="l2-section-heading">
      <div>{eyebrow && <p>{eyebrow}</p>}<h2>{title}</h2></div>
      <a href={linkHref}>{link} <Icon name="arrow" /></a>
    </div>
  );
}

function CategorySection() {
  const { categories: catalogCategories } = useStorefrontData();
  return (
    <section className="l2-section" id="categories">
      <div className="l2-shell">
        <SectionHeading eyebrow="SHOP BY CATEGORY" title="Everything you need to build" />
        <div className="l2-category-grid">
          {catalogCategories.slice(0, 8).map((category) => (
            <a className="l2-category-card" href={`/category/${category.slug}`} key={category.slug}>
              <div><img src={imageUrl(category.image, 480)} alt="" loading="lazy" /></div>
              <h3>{category.name}</h3>
              <p>{category.description}</p>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}

export function ProductCard({ product }) {
  const { addToCart, getCartQuantity, toggleWishlist, wishlist } = useShopStore();
  const isSaved = wishlist.some((item) => item.id === product.id);
  const cartQuantity = getCartQuantity(product.id);
  const inStock = Number.isFinite(product.stock) ? product.stock > 0 : product.inStock !== false;
  return (
    <article className="l2-product">
      <div className="l2-product__media">
        <Link href={`/product/${product.id}`} aria-label={`View ${product.name}`}><img src={imageUrl(product.image)} alt={product.name} loading="lazy" /></Link>
        {product.badge && <span>{product.badge}</span>}
        <button type="button" aria-label={`${isSaved ? "Remove" : "Add"} ${product.name} ${isSaved ? "from" : "to"} wishlist`} aria-pressed={isSaved} onClick={() => toggleWishlist(product)}>{isSaved ? "♥" : "♡"}</button>
      </div>
      <div className="l2-product__body">
        <p>{product.category}</p>
        <h3 title={product.name}><Link href={`/product/${product.id}`}>{(product.shortName && product.shortName.trim()) || product.name}</Link></h3>
        <div className="l2-product__rating"><span>★★★★★</span><small>{product.reviews} reviews</small></div>
        {cartQuantity > 0 && <small className="shop-in-cart-indicator">In cart: {cartQuantity}</small>}
        <div className="l2-product__buy">
          <div><strong>{rupees(product.price)}</strong>{product.oldPrice && <del>{rupees(product.oldPrice)}</del>}</div>
          <button type="button" disabled={!inStock} aria-label={`Add ${product.name} to cart`} onClick={() => addToCart(product)}>Add to cart</button>
        </div>
      </div>
    </article>
  );
}

function FeaturedProducts() {
  const { products } = useStorefrontData();
  const catalogProducts = products.filter((product) => product.type !== "project");
  const all = [
    ...catalogProducts.filter((product) => product.featured),
    ...catalogProducts.filter((product) => !product.featured),
  ].slice(0, 8);
  return (
    <section className="l2-section l2-section--soft" id="products">
      <div className="l2-shell">
        <SectionHeading eyebrow="CURATED FOR MAKERS" title="Featured products" />
        <div className="l2-product-grid">
          {all.map((product) => <ProductCard product={product} key={product.id} />)}
        </div>
      </div>
    </section>
  );
}

function OurServices() {
  return (
    <section className="l2-section l2-our-services" id="our-services">
      <div className="l2-shell">
        <div className="l2-section-heading">
          <div><p>MADE TO ORDER</p><h2>Our Services</h2></div>
        </div>
        <div className="l2-service-offerings">
          {serviceOffers.map(([title, image]) => (
            <article className="l2-service-offer" key={title}>
              <div className="l2-service-offer__content">
                <h3>{title}</h3>
                <a href="#support" aria-label={`Order ${title}`}>Order Now <Icon name="arrow" size={14} /></a>
              </div>
              <span className="l2-service-offer__image"><img src={imageUrl(image, 360)} alt="" loading="lazy" /></span>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function Services() {
  const [contact, setContact] = useState({ name: "", email: "", subject: "", message: "" });
  const [contactBusy, setContactBusy] = useState(false);
  const [contactStatus, setContactStatus] = useState({ type: "", text: "" });

  async function submitContact(event) {
    event.preventDefault();
    setContactBusy(true);
    setContactStatus({ type: "", text: "" });
    try {
      const { response, data: result } = await submitWithRecaptcha("contact", (recaptchaToken) => fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...contact, recaptchaToken }),
      }));
      if (!response.ok) throw new Error(result.error || "Could not send your message.");
      setContact({ name: "", email: "", subject: "", message: "" });
      setContactStatus({ type: "success", text: "Message sent! Our maker support team will reply soon." });
    } catch (err) {
      setContactStatus({ type: "error", text: err.message });
    } finally {
      setContactBusy(false);
    }
  }

  return (
    <section className="l2-services" id="support">
      <div className="l2-shell">
        <SectionHeading eyebrow="WHY MITRA SHOP" title="Built around your next build" />
        <div className="l2-services__grid">
          {services.map(([number, title, text]) => (
            <article key={number}><span>{number}</span><div><h3>{title}</h3><p>{text}</p></div></article>
          ))}
        </div>
        <form className="l2-contact-card" onSubmit={submitContact}>
          <div className="l2-contact-card__head">
            <h3>Contact maker support</h3>
            <p>Questions about components, kits, or bulk orders? Send us a note.</p>
          </div>
          {contactStatus.text && (
            <p className={`l2-contact-status l2-contact-status--${contactStatus.type}`} role="status">
              {contactStatus.text}
            </p>
          )}
          <div className="l2-contact-card__grid">
            <input type="text" placeholder="Your name" aria-label="Your name" value={contact.name} onChange={(e) => setContact((c) => ({ ...c, name: e.target.value }))} required minLength={2} />
            <input type="email" placeholder="Email address" aria-label="Email address" value={contact.email} onChange={(e) => setContact((c) => ({ ...c, email: e.target.value }))} required />
            <input type="text" placeholder="Subject" aria-label="Subject" value={contact.subject} onChange={(e) => setContact((c) => ({ ...c, subject: e.target.value }))} required minLength={2} />
          </div>
          <textarea rows={3} placeholder="How can we help with your build?" aria-label="Message" value={contact.message} onChange={(e) => setContact((c) => ({ ...c, message: e.target.value }))} required minLength={5} />
          <div className="l2-contact-card__foot">
            <button className="l2-button l2-button--primary" type="submit" disabled={contactBusy}>
              {contactBusy ? "Loading..." : "Send message"} <Icon name="arrow" />
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}

function GoogleReviews() {
  const [slide, setSlide] = useState(0);
  const reviewTopics = [
    ["Quality at every step", "Explore thoughtfully selected parts and components for dependable builds."],
    ["Delivery you can plan around", "Clear order updates and delivery options across supported locations."],
    ["Support for makers", "Find guidance and assistance when choosing components for a project."],
  ];
  return (
    <section className="l2-reviews">
      <div className="l2-shell l2-reviews__inner">
        <div className="l2-reviews__brand">
          <span className="l2-google">G</span>
          <div><small>GOOGLE REVIEWS</small><h2>Made for a better shopping experience</h2></div>
        </div>
        <div className="l2-review-card">
          <div className="l2-review-card__stars">★★★★★</div>
          <blockquote>{reviewTopics[slide][1]}</blockquote>
          <strong>{reviewTopics[slide][0]}</strong>
          <a href="https://www.google.com/search?q=Mitra+Shop" target="_blank" rel="noreferrer">View us on Google <Icon name="arrow" /></a>
          <div className="l2-review-card__controls">
            {reviewTopics.map((_, index) => <button type="button" className={slide === index ? "is-active" : ""} onClick={() => setSlide(index)} aria-label={`Show review topic ${index + 1}`} key={index} />)}
          </div>
        </div>
      </div>
    </section>
  );
}

function PromoSlider() {
  const [slide, setSlide] = useState(0);
  const current = promotionalSlides[slide];
  return (
    <section className="l2-section">
      <div className="l2-shell l2-promo-grid">
        {[0, 1].map((index) => {
          const item = promotionalSlides[index];
          return (
            <article className={`l2-promo-card${slide === index ? " is-active" : ""}`} key={item.title}>
              <img src={imageUrl(item.image, 900)} alt="" loading="lazy" />
              <div><p>{item.kicker}</p><h2>{item.title}</h2><span>{item.text}</span><a href="#products">Shop the collection <Icon name="arrow" /></a></div>
            </article>
          );
        })}
      </div>
      <div className="l2-promo-controls" aria-label="Promotional slideshow">
        {promotionalSlides.map((_, index) => <button type="button" className={slide === index ? "is-active" : ""} onClick={() => setSlide(index)} aria-label={`Show promotion ${index + 1}`} key={index} />)}
      </div>
    </section>
  );
}

function BlogsAndTutorials() {
  const [articles, setArticles] = useState(null);
  useEffect(() => {
    let active = true;
    fetch("/api/articles?limit=100", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || `Request failed (${response.status}).`);
        if (active) setArticles(result.items || []);
      })
      .catch((error) => console.warn("Could not load journal articles:", error.message));
    return () => { active = false; };
  }, []);
  const articleBlogs = articles?.filter((article) => article.type === "blog") || [];
  const articleTutorials = articles?.filter((article) => article.type === "tutorial") || [];
  const displayedBlogs = articleBlogs.length
    ? articleBlogs.slice(0, 3).map((article) => ({ ...article, tag: "BLOG" }))
    : blogs.map(([title, excerpt, tag, image]) => ({ title, excerpt, tag, image }));
  const displayedTutorials = articleTutorials.length
    ? articleTutorials.slice(0, 4)
    : tutorials;
  return (
    <>
      <section className="l2-section l2-blogs" id="blogs">
        <div className="l2-shell">
          <SectionHeading eyebrow="FROM THE JOURNAL" title="Latest blogs" link="All articles" linkHref="/blog" />
          <div className="l2-blog-grid">
            {displayedBlogs.map((article) => {
              const href = article.slug ? `/blog/${article.slug}` : "#tutorials";
              return (
                <article key={article.slug || article.title}><a href={href}><img src={article.coverImage || imageUrl(article.image || "photo-1518770660439-4636190af475", 800)} alt="" loading="lazy" /></a><div><span>{article.tag || "BLOG"}</span><h3><a href={href}>{article.title}</a></h3><p>{article.excerpt || article.text || article.content?.slice(0, 150)}</p><a href={href}>Read article <Icon name="arrow" /></a></div></article>
              );
            })}
          </div>
        </div>
      </section>
      <section className="l2-section l2-tutorials" id="tutorials">
        <div className="l2-shell">
          <div className="l2-tutorials__header">
            <div><p>LEARN &amp; MAKE</p><h2>Tutorials</h2></div>
            <a href={articleTutorials.length ? "/blog" : "https://learn.adafruit.com/"} target={articleTutorials.length ? undefined : "_blank"} rel={articleTutorials.length ? undefined : "noreferrer"}>View All <HeaderIcon name="right" /></a>
          </div>
          <div className="l2-tutorial-grid">
            {displayedTutorials.map((tutorial) => (
              <a className="l2-tutorial-card" href={tutorial.slug ? `/blog/${tutorial.slug}` : tutorial.href} target={tutorial.slug ? undefined : "_blank"} rel={tutorial.slug ? undefined : "noreferrer"} key={tutorial.slug || tutorial.title}>
                <span className="l2-tutorial-card__image"><img src={tutorial.coverImage || imageUrl(tutorial.image || "photo-1518770660439-4636190af475", 720)} alt="" loading="lazy" /></span>
                <h3>{tutorial.title}</h3>
              </a>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

export function Footer() {
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [newsletterBusy, setNewsletterBusy] = useState(false);
  const [newsletterStatus, setNewsletterStatus] = useState({ type: "", text: "" });
  const [openSections, setOpenSections] = useState({
    shop: true,
    help: false,
    company: false,
    newsletter: false,
  });

  const toggleSection = (key) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  async function submitNewsletter(event) {
    event.preventDefault();
    if (!newsletterEmail.trim()) return;
    setNewsletterBusy(true);
    setNewsletterStatus({ type: "", text: "" });
    try {
      const { response, data: result } = await submitWithRecaptcha("newsletter", (recaptchaToken) => fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: newsletterEmail.trim(), recaptchaToken }),
      }));
      if (!response.ok) throw new Error(result.error || "Could not subscribe.");
      setNewsletterEmail("");
      setNewsletterStatus({ type: "success", text: result.message || "Subscribed!" });
    } catch (err) {
      setNewsletterStatus({ type: "error", text: err.message });
    } finally {
      setNewsletterBusy(false);
    }
  }

  return (
    <footer className="l2-footer">
      <div className="l2-shell">
        <div className="l2-footer__top">
          <div className="l2-footer__brand"><Brand /><p>Technology, components and guidance for curious minds across India.</p><a href="mailto:hello@mitrashop.in">hello@mitrashop.in</a></div>
          <div className="l2-footer__section">
            <h3>
              <button type="button" className="l2-footer__accordion-btn" aria-expanded={openSections.shop} onClick={() => toggleSection("shop")}>
                <span>Shop</span>
                <span className="l2-footer__accordion-icon" aria-hidden="true">{openSections.shop ? "−" : "+"}</span>
              </button>
            </h3>
            <div className={`l2-footer__accordion-panel${openSections.shop ? " is-open" : ""}`}>
              <a href="#categories">Development Boards</a><a href="#categories">Components</a><a href="#categories">Sensors</a><a href="#categories">Robotics</a><a href="#categories">Tools & Equipment</a>
            </div>
          </div>
          <div className="l2-footer__section">
            <h3>
              <button type="button" className="l2-footer__accordion-btn" aria-expanded={openSections.help} onClick={() => toggleSection("help")}>
                <span>Help</span>
                <span className="l2-footer__accordion-icon" aria-hidden="true">{openSections.help ? "−" : "+"}</span>
              </button>
            </h3>
            <div className={`l2-footer__accordion-panel${openSections.help ? " is-open" : ""}`}>
              <a href="#support">Shipping</a><a href="#support">Returns</a><a href="#support">Track order</a><a href="#support">Contact us</a><a href="#support">FAQs</a>
            </div>
          </div>
          <div className="l2-footer__section">
            <h3>
              <button type="button" className="l2-footer__accordion-btn" aria-expanded={openSections.company} onClick={() => toggleSection("company")}>
                <span>Company</span>
                <span className="l2-footer__accordion-icon" aria-hidden="true">{openSections.company ? "−" : "+"}</span>
              </button>
            </h3>
            <div className={`l2-footer__accordion-panel${openSections.company ? " is-open" : ""}`}>
              <a href="#top">About Mitra Shop</a><a href="#tutorials">Project inspiration</a><a href="/blog">Journal</a><a href="#support">Privacy</a><a href="#support">Terms</a>
            </div>
          </div>
          <div className="l2-footer__section l2-footer__newsletter">
            <h3>
              <button type="button" className="l2-footer__accordion-btn" aria-expanded={openSections.newsletter} onClick={() => toggleSection("newsletter")}>
                <span>Stay curious</span>
                <span className="l2-footer__accordion-icon" aria-hidden="true">{openSections.newsletter ? "−" : "+"}</span>
              </button>
            </h3>
            <div className={`l2-footer__accordion-panel${openSections.newsletter ? " is-open" : ""}`}>
              <p>Get project ideas and occasional shop updates.</p><form onSubmit={submitNewsletter}><input type="email" placeholder="Email address" aria-label="Email address" value={newsletterEmail} onChange={(e) => setNewsletterEmail(e.target.value)} required /><button type="submit" aria-label={newsletterBusy ? "Loading..." : "Subscribe"} disabled={newsletterBusy}>{newsletterBusy ? "Loading..." : "→"}</button></form>{newsletterStatus.text && <small className={`l2-newsletter-msg l2-newsletter-msg--${newsletterStatus.type}`} role="status">{newsletterStatus.text}</small>}
            </div>
          </div>
        </div>
        <div className="l2-footer__bottom"><span>© {new Date().getFullYear()} Mitra Shop. All rights reserved.</span><div><a href="#top">Instagram</a><a href="#top">YouTube</a><a href="#top">LinkedIn</a></div></div>
      </div>
    </footer>
  );
}

function FeaturedBrands() {
  const railRefs = useRef([]);
  const [isPaused, setIsPaused] = useState(false);

  const scrollBrandRows = (direction) => {
    railRefs.current.forEach((rail, index) => {
      scrollFeaturedBrandRail(rail, direction, featuredBrandRows[index].length);
    });
  };

  useEffect(() => {
    if (isPaused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      railRefs.current.forEach((rail, index) => {
        scrollFeaturedBrandRail(rail, 1, featuredBrandRows[index].length);
      });
    }, 4000);
    return () => window.clearInterval(timer);
  }, [isPaused]);

  return (
    <section className="l2-featured-brands" id="featured-brands">
      <div className="l2-shell">
        <div className="l2-featured-brands__header">
          <div className="l2-featured-brands__title"><h2>Our Featured Brands</h2></div>
          <div className="l2-featured-brands__actions">
            <a className="l2-featured-brands__view-all" href="#products">View All <HeaderIcon name="right" /></a>
            <button type="button" onClick={() => scrollBrandRows(-1)} aria-label="Previous brands"><HeaderIcon name="left" /></button>
            <button type="button" onClick={() => scrollBrandRows(1)} aria-label="Next brands"><HeaderIcon name="right" /></button>
          </div>
        </div>
        <div
          className="l2-featured-brands__rows"
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          onFocusCapture={() => setIsPaused(true)}
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setIsPaused(false);
          }}
        >
          {featuredBrandRows.map((brands, rowIndex) => (
            <div
              className="l2-featured-brands__viewport"
              key={`featured-brands-row-${rowIndex}`}
              ref={(element) => { railRefs.current[rowIndex] = element; }}
              role="region"
              aria-label={`Featured brands row ${rowIndex + 1}`}
              tabIndex={0}
            >
              <div className="l2-featured-brands__track">
                {[...brands, ...brands].map(({ name, logo, logoClass, logoText }, index) => (
                  <article
                    className="l2-featured-brands__card"
                    key={`${name}-${index}`}
                    aria-hidden={index >= brands.length}
                  >
                    {logo ? (
                      <img
                        className={`l2-featured-brands__logo${logoClass ? ` ${logoClass}` : ""}`}
                        src={logo}
                        alt=""
                        aria-hidden="true"
                      />
                    ) : (
                      <span className="l2-featured-brands__wordmark" aria-hidden="true">{logoText}</span>
                    )}
                    <span className="l2-featured-brands__name">{name}</span>
                  </article>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function ShoppingBenefits() {
  const benefits = [
    ["truck", "Same Day Shipping"],
    ["support", "Dedicated Customer Service"],
    ["package", "140+ Brands"],
  ];

  return (
    <section className="l2-shopping-benefits" aria-label="Shopping benefits">
      <div className="l2-shell l2-shopping-benefits__grid">
        {benefits.map(([icon, title]) => (
          <article className="l2-shopping-benefit" key={title}>
            <HeaderIcon name={icon} />
            <h2>{title}</h2>
          </article>
        ))}
      </div>
    </section>
  );
}

function ReadyMadeProjects() {
  const { products } = useStorefrontData();
  const { addToCart, getCartQuantity } = useShopStore();
  const router = useRouter();
  const railRef = useRef(null);

  const readyMadeProjects = products.filter((product) => product.type === "project").slice(0, 8);

  if (readyMadeProjects.length === 0) return null;

  const scrollProjects = (direction) => {
    const rail = railRef.current;
    if (!rail) return;
    const firstCard = rail.querySelector(".l2-ready-card");
    const styles = window.getComputedStyle(rail);
    const gap = parseFloat(styles.columnGap || styles.gap) || 16;
    const step = firstCard ? firstCard.getBoundingClientRect().width + gap : rail.clientWidth * 0.75;
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    rail.scrollBy({ left: direction * step, behavior });
  };

  return (
    <section className="l2-ready-projects" id="ready-made-projects" aria-labelledby="ready-made-projects-heading">
      <div className="l2-shell">
        <div className="l2-featured-brands__header l2-ready-projects__header">
          <div className="l2-featured-brands__title">
            <h2 id="ready-made-projects-heading">Ready-made projects</h2>
          </div>
          <div className="l2-featured-brands__actions">
            <Link className="l2-featured-brands__view-all" href="/category/ready-made-projects">
              View All <HeaderIcon name="right" />
            </Link>
            <button
              type="button"
              className="l2-ready-projects__arrow"
              onClick={() => scrollProjects(-1)}
              aria-label="Previous ready-made projects"
            >
              <HeaderIcon name="left" />
            </button>
            <button
              type="button"
              className="l2-ready-projects__arrow"
              onClick={() => scrollProjects(1)}
              aria-label="Next ready-made projects"
            >
              <HeaderIcon name="right" />
            </button>
          </div>
        </div>

        <div
          className="l2-ready-projects__viewport"
          ref={railRef}
          role="region"
          aria-label="Ready-made projects carousel"
        >
          {readyMadeProjects.map((project) => {
            const slug = project.slug || project.id;
            const href = `/product/${slug}`;
            const level = project.level || "Beginner";
            const levelTone = level.toLowerCase();
            const cartQuantity = getCartQuantity(project.id);

            return (
              <article
                className="l2-ready-card"
                key={slug}
                onClick={() => router.push(href)}
              >
                <div className="l2-ready-card__media">
                  <img src={imageUrl(project.image, 640)} alt={project.name} loading="lazy" />
                  <span className={`l2-ready-card__level l2-ready-card__level--${levelTone}`}>
                    {level}
                  </span>
                </div>

                <div className="l2-ready-card__body">
                  <h3>
                    <Link href={href} onClick={(e) => e.stopPropagation()}>
                      {project.name}
                    </Link>
                  </h3>

                  {project.description && (
                    <p className="l2-ready-card__desc" title={project.description}>
                      {project.description}
                    </p>
                  )}

                  {Array.isArray(project.included) && project.included.length > 0 && (
                    <div className="l2-ready-card__includes" aria-label="Included in kit">
                      <span className="l2-ready-card__includes-label">Includes</span>
                      <div className="l2-ready-card__chips">
                        {project.included.map((item) => (
                          <span className="l2-ready-card__chip" key={item}>
                            {item}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="l2-ready-card__meta">
                    <div className="l2-ready-card__rating">
                      <span className="l2-ready-card__stars" aria-hidden="true">★</span>
                      <strong>{project.rating}</strong>
                      {project.reviews ? <small>({project.reviews})</small> : null}
                    </div>
                    <div className="l2-ready-card__price">
                      <strong>From {rupees(getProjectFromPrice(project))}</strong>
                    </div>
                  </div>
                  {cartQuantity > 0 && <small className="shop-in-cart-indicator">In cart: {cartQuantity}</small>}

                  <div className="l2-ready-card__actions">
                    <button
                      type="button"
                      className="l2-ready-card__atc"
                      disabled={Number.isFinite(project.stock) && project.stock <= 0}
                      onClick={(e) => {
                        e.stopPropagation();
                        addToCart(project);
                      }}
                    >
                      Add to Cart
                    </button>
                    <Link
                      href={href}
                      className="l2-ready-card__details"
                      onClick={(e) => e.stopPropagation()}
                    >
                      View Details
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export default function LandingPageTwo() {
  return (
    <div className="l2-page" id="top">
      <Header />
      <main>
        <Hero />
        <CategorySection />
        <ReadyMadeProjects />
        <PromoSlider />
        <FeaturedProducts />
        <OurServices />
        <Services />
        <BlogsAndTutorials />
        <ShoppingBenefits />
        <FeaturedBrands />
        <GoogleReviews />
      </main>
      <Footer />
    </div>
  );
}
