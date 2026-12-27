import { z } from "zod";
import { SEO_PAGE_PATHS } from "./seoDefaults.js";
import { formatSpecifications } from "./productSpecifications.js";

const optionalText = z.string().trim().optional().default("");
const optionalNullableNumber = z.preprocess(
  (value) => value === "" || value === undefined || value === null ? null : Number(value),
  z.number().finite().min(0).nullable(),
).default(null);
const optionalNullableInt = z.preprocess(
  (value) => value === "" || value === undefined || value === null ? null : Number(value),
  z.number().finite().int().min(0).nullable(),
).default(null);
const imageList = z.array(z.string().trim().min(1).max(2048)).max(12).default([]);
const includedList = z.array(z.string().trim().min(1).max(120)).max(30).default([]);
const tagList = z.array(z.string().trim().min(1).max(60)).max(30).default([]);
const categoryReference = z.preprocess(
  (value) => value === undefined || value === null
    ? ""
    : typeof value === "object"
      ? String(value._id || value.toString?.() || "")
      : String(value).trim(),
  z.string(),
).default("");
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const slugifyValue = (value) => String(value || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const kitOptionSchema = z.object({
  _id: z.string().optional(),
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(300).optional().default(""),
  price: z.coerce.number().finite().min(0),
  mrp: z.preprocess(
    (value) => value === "" || value === undefined ? null : Number(value),
    z.number().finite().min(0).nullable(),
  ).default(null),
  stock: z.preprocess(
    (value) => value === "" || value === undefined || value === null || String(value).trim().toLowerCase() === "unlimited"
      ? null
      : Number(value),
    z.number().finite().int().min(0).max(1000000).nullable(),
  ),
  sku: z.string().trim().max(100).optional().default(""),
  includes: includedList,
  enabled: z.boolean().default(true),
  isDefault: z.boolean().default(false),
  recommended: z.boolean().default(false),
}).refine((value) => value.mrp === null || value.mrp >= value.price, {
  message: "Kit option MRP must be equal to or higher than its price.",
  path: ["mrp"],
});

export const adminLoginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(200),
  recaptchaToken: z.string().nullable().optional(),
});

export const productSchema = z.object({
  name: z.string().trim().min(2, "Name is required.").max(180),
  shortName: z.string().trim().max(60).optional().default(""),
  slug: z.string().trim().max(180).optional().default(""),
  description: optionalText,
  images: imageList,
  price: optionalNullableNumber,
  mrp: optionalNullableNumber,
  stock: optionalNullableInt,
  lowStockThreshold: z.preprocess(
    (value) => value === "" || value === undefined || value === null ? 5 : Number(value),
    z.number().finite().int().min(0).max(10000),
  ).default(5),
  sku: z.string().trim().max(100).optional().default(""),
  category: categoryReference,
  subcategory: categoryReference,
  brand: optionalText,
  weight: z.string().trim().max(80).optional().default(""),
  tags: tagList,
  specifications: z.preprocess(formatSpecifications, z.string().max(20000)).default(""),
  metaTitle: z.string().trim().max(60).optional().default(""),
  metaDescription: z.string().trim().max(160).optional().default(""),
  focusKeyword: z.string().trim().max(100).optional().default(""),
  shareImage: z.string().trim().max(2048).optional().default(""),
  type: z.enum(["product", "project"]).default("product"),
  level: optionalText,
  included: includedList,
  kitOptions: z.array(kitOptionSchema).max(6).optional().default([]),
  featured: z.boolean().default(false),
  status: z.enum(["draft", "published"]).default("draft"),
  rating: z.coerce.number().min(0).max(5).default(0),
  reviews: z.coerce.number().int().min(0).default(0),
  badge: optionalText,
}).transform((value) => ({
  ...value,
  slug: slugifyValue(value.slug) || slugifyValue(value.name),
  category: value.category || null,
  subcategory: value.subcategory || null,
})).superRefine((value, context) => {
  if (!value.slug || !slugPattern.test(value.slug)) {
    context.addIssue({ code: "custom", path: ["slug"], message: "Enter a valid slug or product name." });
  }
  if (value.mrp !== null && value.price !== null && value.mrp < value.price) {
    context.addIssue({ code: "custom", path: ["mrp"], message: "MRP must be equal to or higher than price." });
  }
  if (value.subcategory && !value.category) {
    context.addIssue({ code: "custom", path: ["subcategory"], message: "Choose a category before selecting a subcategory." });
  }
  if (value.type === "project" && value.kitOptions.length > 0 && !value.kitOptions.some((option) => option.enabled)) {
    context.addIssue({ code: "custom", path: ["kitOptions"], message: "At least one kit option must be enabled." });
  }
  if (value.status === "draft") {
    if (value.type === "project" && value.kitOptions.length > 0) {
      if (value.kitOptions.filter((option) => option.isDefault).length > 1) {
        context.addIssue({ code: "custom", path: ["kitOptions"], message: "Only one kit option can be default." });
      }
      if (value.kitOptions.filter((option) => option.recommended).length > 1) {
        context.addIssue({ code: "custom", path: ["kitOptions"], message: "Only one kit option can be recommended." });
      }
    }
    return;
  }

  if (value.type === "product") {
    if (value.price === null || !Number.isFinite(value.price)) {
      context.addIssue({ code: "custom", path: ["price"], message: "Price is required to publish." });
    }
    if (!value.category) {
      context.addIssue({ code: "custom", path: ["category"], message: "Category is required to publish." });
    }
    if (value.stock === null || !Number.isInteger(value.stock)) {
      context.addIssue({ code: "custom", path: ["stock"], message: "Stock is required to publish." });
    }
    return;
  }

  if (!value.category) {
    context.addIssue({ code: "custom", path: ["category"], message: "Category is required to publish." });
  }
  if (value.kitOptions.length < 1) {
    context.addIssue({ code: "custom", path: ["kitOptions"], message: "Add at least one kit option to publish." });
    return;
  }
  if (!value.kitOptions.some((option) => option.enabled)) {
    context.addIssue({ code: "custom", path: ["kitOptions"], message: "At least one kit option must be enabled." });
  }
  if (!value.kitOptions.some((option) => option.isDefault)) {
    context.addIssue({ code: "custom", path: ["kitOptions"], message: "Choose a default kit option." });
  }
  if (value.kitOptions.filter((option) => option.isDefault).length > 1) {
    context.addIssue({ code: "custom", path: ["kitOptions"], message: "Only one kit option can be default." });
  }
  if (value.kitOptions.some((option) => option.isDefault && !option.enabled)) {
    context.addIssue({ code: "custom", path: ["kitOptions"], message: "The default kit option must be enabled." });
  }
  if (value.kitOptions.filter((option) => option.recommended).length > 1) {
    context.addIssue({ code: "custom", path: ["kitOptions"], message: "Only one kit option can be recommended." });
  }
});

export const bulkImportRowSchema = z.object({
  name: z.string().trim().min(2).max(180),
  shortName: z.string().trim().max(60).optional().default(""),
  slug: z.string().trim().min(2).max(180).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  categoryId: z.string().trim().max(64).optional().default(""),
  categoryName: z.string().trim().max(180).optional().default(""),
  category: z.string().trim().max(180).optional().default(""),
  subcategoryId: z.string().trim().max(64).optional().default(""),
  subcategoryName: z.string().trim().max(180).optional().default(""),
  subcategory: z.string().trim().max(180).optional().default(""),
  price: z.preprocess(
    (value) => typeof value === "string" && !value.trim() ? Number.NaN : value,
    z.coerce.number().finite().min(0),
  ),
  mrp: z.preprocess(
    (value) => value === "" || value === undefined ? null : Number(value),
    z.number().finite().min(0).nullable(),
  ).default(null),
  stock: z.preprocess(
    (value) => typeof value === "string" && !value.trim() ? Number.NaN : value,
    z.coerce.number().int().min(0).max(1000000),
  ),
  sku: z.string().trim().max(100).optional().default(""),
  status: z.preprocess(
    (value) => value === "" || value === undefined ? undefined : value,
    z.enum(["draft", "published"]).optional(),
  ),
  description: z.string().trim().max(50000).optional().default(""),
  specifications: z.preprocess(formatSpecifications, z.string().max(20000)).default(""),
  imageUrl: z.string().trim().max(2048).optional().default(""),
}).superRefine((value, context) => {
  if (value.mrp !== null && value.mrp < value.price) {
    context.addIssue({ code: "custom", path: ["mrp"], message: "MRP must be equal to or higher than price." });
  }
  if (value.status === "published" && ![value.categoryId, value.categoryName, value.category, value.subcategoryId, value.subcategoryName, value.subcategory].some(Boolean)) {
    context.addIssue({ code: "custom", path: ["categoryId"], message: "Category is required to publish." });
  }
});

export const categorySchema = z.object({
  name: z.string().trim().min(2, "Category name is required.").max(120),
  slug: z.string().trim().max(150).optional().default(""),
  categoryType: z.enum(["main", "subcategory"]).optional(),
  parent: z.union([z.string().trim().min(1), z.null()]).optional().default(null),
  image: z.string().trim().max(2048).default(""),
  description: optionalText,
  metaTitle: z.string().trim().max(60).optional().default(""),
  metaDescription: z.string().trim().max(160).optional().default(""),
  order: z.preprocess(
    (value) => value === "" || value === undefined || value === null ? 0 : Number(value),
    z.number().finite().int().min(0),
  ).default(0),
  active: z.boolean().default(true),
  status: z.enum(["draft", "published"]).default("published"),
}).transform((value) => ({
  ...value,
  slug: slugifyValue(value.slug) || slugifyValue(value.name),
  active: value.status === "draft" ? false : value.active,
})).superRefine((value, context) => {
  if (!value.slug || !slugPattern.test(value.slug)) {
    context.addIssue({ code: "custom", path: ["slug"], message: "Enter a valid category slug or name." });
  }
  if (value.categoryType === "subcategory" && !value.parent) {
    context.addIssue({ code: "custom", path: ["parent"], message: "Choose a main category for this subcategory." });
  }
  if (value.categoryType === "main" && value.parent) {
    context.addIssue({ code: "custom", path: ["parent"], message: "Main categories cannot have a parent." });
  }
});

export const articleSchema = z.object({
  title: z.string().trim().min(3, "Article title is required.").max(180),
  slug: z.string().trim().max(180).optional().default(""),
  type: z.enum(["blog", "tutorial"]).default("blog"),
  excerpt: z.string().trim().max(600).default(""),
  content: z.string().trim().max(50000).optional().default(""),
  coverImage: z.string().trim().max(2048).default(""),
  metaTitle: z.string().trim().max(60).optional().default(""),
  metaDescription: z.string().trim().max(160).optional().default(""),
  focusKeyword: z.string().trim().max(100).optional().default(""),
  shareImage: z.string().trim().max(2048).refine((value) => !value || /^(https?:\/\/|\/(?!\/))/i.test(value), "Use an absolute image URL or a site-relative path.").optional().default(""),
  coverImageAlt: z.string().trim().max(200).optional().default(""),
  author: optionalText,
  status: z.enum(["draft", "published"]).default("draft"),
}).transform((value) => ({
  ...value,
  slug: slugifyValue(value.slug) || slugifyValue(value.title),
})).superRefine((value, context) => {
  if (!value.slug || !slugPattern.test(value.slug)) {
    context.addIssue({ code: "custom", path: ["slug"], message: "Enter a valid slug or article title." });
  }
  if (value.status === "published" && !value.content.replace(/<[^>]*>/g, "").trim()) {
    context.addIssue({ code: "custom", path: ["content"], message: "Content is required to publish." });
  }
});

const seoPageSchema = z.object({
  path: z.enum(SEO_PAGE_PATHS),
  label: z.string().trim().min(1).max(60),
  metaTitle: z.string().trim().max(60).optional().default(""),
  metaDescription: z.string().trim().max(160).optional().default(""),
});

export const seoSettingsSchema = z.object({
  siteTitle: z.string().trim().min(2).max(120),
  defaultDescription: z.string().trim().max(320).default(""),
  defaultShareImage: z.string().trim().max(2048).refine((value) => !value || /^(https?:\/\/|\/(?!\/))/i.test(value), "Use an absolute image URL or a site-relative path.").default(""),
  googleAnalyticsId: z.string().trim().max(30).regex(/^(?:|G-[A-Z0-9]{6,20})$/i, "Enter a valid GA4 Measurement ID.").default(""),
  googleSearchConsoleCode: z.string().trim().max(256).default(""),
  pages: z.array(seoPageSchema).max(SEO_PAGE_PATHS.length).default([]),
}).superRefine((settings, context) => {
  const paths = settings.pages.map((page) => page.path);
  if (new Set(paths).size !== paths.length) {
    context.addIssue({ code: "custom", path: ["pages"], message: "Each page can only appear once." });
  }
});

export const orderStatusSchema = z.object({
  status: z.enum(["Placed", "Packed", "Shipped", "Out for delivery", "Delivered", "Cancelled"]),
  note: z.string().trim().max(300).optional().default(""),
}).refine((value) => value.status !== "Cancelled" || value.note.length >= 3, {
  message: "Add a short cancellation reason.",
  path: ["note"],
});

export const stockAdjustmentSchema = z.object({
  quantity: z.coerce.number().int().min(0).max(1000000),
  reason: z.string().trim().min(3).max(300),
});
