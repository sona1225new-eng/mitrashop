import { z } from "zod";

const optionalText = z.string().trim().optional().default("");
const imageList = z.array(z.string().trim().min(1).max(2048)).max(12).default([]);
const includedList = z.array(z.string().trim().min(1).max(120)).max(30).default([]);

export const adminLoginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(200),
});

export const productSchema = z.object({
  name: z.string().trim().min(2).max(180),
  slug: z.string().trim().min(2).max(180).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  description: optionalText,
  images: imageList,
  price: z.coerce.number().finite().min(0),
  mrp: z.preprocess(
    (value) => value === "" || value === undefined ? null : Number(value),
    z.number().finite().min(0).nullable(),
  ).default(null),
  stock: z.coerce.number().int().min(0),
  category: z.string().trim().min(1),
  brand: optionalText,
  type: z.enum(["product", "project"]),
  level: optionalText,
  included: includedList,
  featured: z.boolean().default(false),
  status: z.enum(["draft", "published"]),
  rating: z.coerce.number().min(0).max(5).default(0),
  reviews: z.coerce.number().int().min(0).default(0),
  badge: optionalText,
}).refine((value) => value.mrp === null || value.mrp >= value.price, {
  message: "MRP must be equal to or higher than price.",
  path: ["mrp"],
});

export const categorySchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().min(2).max(150).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  parent: z.union([z.string().trim().min(1), z.null()]).optional().default(null),
  image: z.string().trim().max(2048).default(""),
  description: optionalText,
  order: z.coerce.number().int().min(0).default(0),
  active: z.boolean().default(true),
});

export const articleSchema = z.object({
  title: z.string().trim().min(3).max(180),
  slug: z.string().trim().min(2).max(180).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  type: z.enum(["blog", "tutorial"]),
  excerpt: z.string().trim().max(600).default(""),
  content: z.string().trim().min(1).max(50000),
  coverImage: z.string().trim().max(2048).default(""),
  author: optionalText,
  status: z.enum(["draft", "published"]),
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
