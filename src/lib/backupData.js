import JSZip from "jszip";
import Product from "../models/Product.js";
import Category from "../models/Category.js";
import Article from "../models/Article.js";
import Order from "../models/Order.js";
import Customer from "../models/Customer.js";
import StoreProfile from "../models/StoreProfile.js";
import NotificationSettings from "../models/NotificationSettings.js";
import SeoSettings from "../models/SeoSettings.js";

export const BACKUP_COLLECTIONS = [
  { key: "products", label: "Products", description: "Storefront products (excluding projects)" },
  { key: "projects", label: "Ready-made projects", description: "Project kits & kit options" },
  { key: "categories", label: "Categories", description: "Category hierarchy & order" },
  { key: "blogs", label: "Blogs", description: "Blogs & tutorials" },
  { key: "orders", label: "Orders", description: "Customer orders & timelines" },
  { key: "customers", label: "Customers", description: "Customer profiles (passwords excluded)" },
  { key: "settings", label: "Settings", description: "Store profile & notification preferences (API keys excluded)" },
  { key: "seo", label: "SEO", description: "Global & per-page SEO metadata" },
];

export const BACKUP_COLLECTION_KEYS = BACKUP_COLLECTIONS.map((entry) => entry.key);

function sanitizeCustomerForBackup(doc) {
  const copy = { ...doc };
  delete copy.passwordHash;
  delete copy.password;
  delete copy.resetToken;
  delete copy.resetTokenHash;
  return copy;
}

export async function exportBackupCollections(selectedKeys) {
  const keys = (selectedKeys || []).includes("everything")
    ? BACKUP_COLLECTION_KEYS
    : BACKUP_COLLECTION_KEYS.filter((key) => (selectedKeys || []).includes(key));

  const data = {};
  for (const key of keys) {
    if (key === "products") {
      data.products = await Product.find({ type: "product" }).lean();
    } else if (key === "projects") {
      data.projects = await Product.find({ type: "project" }).lean();
    } else if (key === "categories") {
      data.categories = await Category.find().lean();
    } else if (key === "blogs") {
      data.blogs = await Article.find().lean();
    } else if (key === "orders") {
      data.orders = await Order.find().lean();
    } else if (key === "customers") {
      const customers = await Customer.find().lean();
      data.customers = customers.map(sanitizeCustomerForBackup);
    } else if (key === "settings") {
      const [storeProfiles, notificationSettings] = await Promise.all([
        StoreProfile.find().lean(),
        NotificationSettings.find().lean(),
      ]);
      data.settings = { storeProfiles, notificationSettings };
    } else if (key === "seo") {
      data.seo = await SeoSettings.find().lean();
    }
  }
  return { keys, data };
}

export async function buildBackupZipBuffer({ collections, actorEmail = "admin" }) {
  const { keys, data } = await exportBackupCollections(collections);
  const counts = {};
  const zip = new JSZip();

  for (const key of keys) {
    const value = data[key];
    if (key === "settings") {
      counts[key] = (value?.storeProfiles?.length || 0) + (value?.notificationSettings?.length || 0);
    } else {
      counts[key] = Array.isArray(value) ? value.length : 0;
    }
    zip.file(`${key}.json`, JSON.stringify(value, null, 2));
  }

  const manifest = {
    app: "Mitra Shop",
    version: 1,
    createdAt: new Date().toISOString(),
    createdBy: actorEmail,
    excludedSecrets: true,
    collections: keys,
    counts,
  };
  zip.file("manifest.json", JSON.stringify(manifest, null, 2));

  const buffer = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE", compressionOptions: { level: 6 } });
  return { buffer, manifest };
}

export async function parseAndValidateBackupZip(arrayBuffer) {
  let zip;
  try {
    zip = await JSZip.loadAsync(arrayBuffer);
  } catch {
    throw new Error("Invalid or corrupted .zip file.");
  }

  const manifestFile = zip.file("manifest.json");
  if (!manifestFile) {
    throw new Error("Backup manifest.json is missing from this archive.");
  }

  let manifest;
  try {
    manifest = JSON.parse(await manifestFile.async("string"));
  } catch {
    throw new Error("Backup manifest.json is corrupted.");
  }

  if (!manifest || !Array.isArray(manifest.collections)) {
    throw new Error("Unsupported backup manifest format.");
  }

  const collections = {};
  for (const key of BACKUP_COLLECTION_KEYS) {
    const entry = zip.file(`${key}.json`);
    if (!entry) continue;
    let parsed;
    try {
      parsed = JSON.parse(await entry.async("string"));
    } catch {
      throw new Error(`Collection file "${key}.json" contains invalid JSON.`);
    }
    if (key === "settings") {
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error(`Collection file "settings.json" has an invalid structure.`);
      }
      collections.settings = {
        storeProfiles: Array.isArray(parsed.storeProfiles) ? parsed.storeProfiles : [],
        notificationSettings: Array.isArray(parsed.notificationSettings) ? parsed.notificationSettings : [],
      };
    } else {
      if (!Array.isArray(parsed)) {
        throw new Error(`Collection file "${key}.json" must be an array.`);
      }
      collections[key] = parsed;
    }
  }

  if (Object.keys(collections).length === 0) {
    throw new Error("No valid collection files were found inside the backup archive.");
  }

  return { manifest, collections };
}

export async function previewBackupCollections(collections) {
  const preview = [];
  for (const key of Object.keys(collections)) {
    const meta = BACKUP_COLLECTIONS.find((c) => c.key === key);
    if (key === "products") {
      const incoming = collections.products;
      const existingCount = await Product.countDocuments({ type: "product" });
      const ids = incoming.map((d) => d._id).filter(Boolean);
      const slugs = incoming.map((d) => d.slug).filter(Boolean);
      const existingMatches = ids.length || slugs.length
        ? await Product.countDocuments({ $or: [...(ids.length ? [{ _id: { $in: ids } }] : []), ...(slugs.length ? [{ slug: { $in: slugs } }] : [])] })
        : 0;
      preview.push({ key, label: meta?.label || key, incomingCount: incoming.length, existingCount, existingMatches, newCount: Math.max(0, incoming.length - existingMatches) });
    } else if (key === "projects") {
      const incoming = collections.projects;
      const existingCount = await Product.countDocuments({ type: "project" });
      const ids = incoming.map((d) => d._id).filter(Boolean);
      const slugs = incoming.map((d) => d.slug).filter(Boolean);
      const existingMatches = ids.length || slugs.length
        ? await Product.countDocuments({ $or: [...(ids.length ? [{ _id: { $in: ids } }] : []), ...(slugs.length ? [{ slug: { $in: slugs } }] : [])] })
        : 0;
      preview.push({ key, label: meta?.label || key, incomingCount: incoming.length, existingCount, existingMatches, newCount: Math.max(0, incoming.length - existingMatches) });
    } else if (key === "categories") {
      const incoming = collections.categories;
      const existingCount = await Category.countDocuments();
      const slugs = incoming.map((d) => d.slug).filter(Boolean);
      const existingMatches = slugs.length ? await Category.countDocuments({ slug: { $in: slugs } }) : 0;
      preview.push({ key, label: meta?.label || key, incomingCount: incoming.length, existingCount, existingMatches, newCount: Math.max(0, incoming.length - existingMatches) });
    } else if (key === "blogs") {
      const incoming = collections.blogs;
      const existingCount = await Article.countDocuments();
      const slugs = incoming.map((d) => d.slug).filter(Boolean);
      const existingMatches = slugs.length ? await Article.countDocuments({ slug: { $in: slugs } }) : 0;
      preview.push({ key, label: meta?.label || key, incomingCount: incoming.length, existingCount, existingMatches, newCount: Math.max(0, incoming.length - existingMatches) });
    } else if (key === "orders") {
      const incoming = collections.orders;
      const existingCount = await Order.countDocuments();
      const orderIds = incoming.map((d) => d.orderId).filter(Boolean);
      const existingMatches = orderIds.length ? await Order.countDocuments({ orderId: { $in: orderIds } }) : 0;
      preview.push({ key, label: meta?.label || key, incomingCount: incoming.length, existingCount, existingMatches, newCount: Math.max(0, incoming.length - existingMatches) });
    } else if (key === "customers") {
      const incoming = collections.customers;
      const existingCount = await Customer.countDocuments();
      const emails = incoming.map((d) => d.email).filter(Boolean);
      const existingMatches = emails.length ? await Customer.countDocuments({ email: { $in: emails } }) : 0;
      preview.push({ key, label: meta?.label || key, incomingCount: incoming.length, existingCount, existingMatches, newCount: Math.max(0, incoming.length - existingMatches) });
    } else if (key === "settings") {
      const incoming = collections.settings;
      const incomingCount = (incoming.storeProfiles?.length || 0) + (incoming.notificationSettings?.length || 0);
      const existingCount = (await StoreProfile.countDocuments()) + (await NotificationSettings.countDocuments());
      preview.push({ key, label: meta?.label || key, incomingCount, existingCount, existingMatches: Math.min(incomingCount, existingCount), newCount: Math.max(0, incomingCount - existingCount) });
    } else if (key === "seo") {
      const incoming = collections.seo;
      const existingCount = await SeoSettings.countDocuments();
      preview.push({ key, label: meta?.label || key, incomingCount: incoming.length, existingCount, existingMatches: Math.min(incoming.length, existingCount), newCount: Math.max(0, incoming.length - existingCount) });
    }
  }
  return preview;
}

function stripTimestamps(doc) {
  const copy = { ...doc };
  delete copy.__v;
  return copy;
}

export async function applyRestoreCollections({ collections, selectedKeys, mode }) {
  const summary = {};
  const keys = Object.keys(collections).filter((k) => !selectedKeys?.length || selectedKeys.includes(k));

  for (const key of keys) {
    if (key === "categories") {
      const docs = collections.categories.map(stripTimestamps);
      if (mode === "replace") await Category.deleteMany({});
      let count = 0;
      for (const doc of docs) {
        const filter = doc._id ? { _id: doc._id } : { slug: doc.slug };
        await Category.findOneAndUpdate(filter, { $set: doc }, { upsert: true });
        count += 1;
      }
      summary.categories = count;
    } else if (key === "products" || key === "projects") {
      const productType = key === "projects" ? "project" : "product";
      const docs = collections[key].map((d) => stripTimestamps({ ...d, type: productType }));
      if (mode === "replace") await Product.deleteMany({ type: productType });
      let count = 0;
      for (const doc of docs) {
        const filter = doc._id ? { _id: doc._id } : { slug: doc.slug };
        await Product.findOneAndUpdate(filter, { $set: doc }, { upsert: true });
        count += 1;
      }
      summary[key] = count;
    } else if (key === "blogs") {
      const docs = collections.blogs.map(stripTimestamps);
      if (mode === "replace") await Article.deleteMany({});
      let count = 0;
      for (const doc of docs) {
        const filter = doc._id ? { _id: doc._id } : { slug: doc.slug };
        await Article.findOneAndUpdate(filter, { $set: doc }, { upsert: true });
        count += 1;
      }
      summary.blogs = count;
    } else if (key === "orders") {
      const docs = collections.orders.map(stripTimestamps);
      if (mode === "replace") await Order.deleteMany({});
      let count = 0;
      for (const doc of docs) {
        const filter = doc._id ? { _id: doc._id } : { orderId: doc.orderId };
        await Order.findOneAndUpdate(filter, { $set: doc }, { upsert: true });
        count += 1;
      }
      summary.orders = count;
    } else if (key === "customers") {
      const docs = collections.customers.map((d) => {
        const clean = stripTimestamps(d);
        delete clean.passwordHash;
        return clean;
      });
      if (mode === "replace") await Customer.deleteMany({});
      let count = 0;
      for (const doc of docs) {
        if (!doc.email) continue;
        const existing = await Customer.findOne({ email: doc.email }).select("_id").lean();
        if (existing) {
          const { _id, ...rest } = doc;
          await Customer.updateOne({ _id: existing._id }, { $set: rest });
        } else {
          await Customer.create({ ...doc, passwordHash: doc.passwordHash || "" });
        }
        count += 1;
      }
      summary.customers = count;
    } else if (key === "settings") {
      const { storeProfiles = [], notificationSettings = [] } = collections.settings || {};
      if (mode === "replace") {
        await Promise.all([StoreProfile.deleteMany({}), NotificationSettings.deleteMany({})]);
      }
      let count = 0;
      for (const doc of storeProfiles.map(stripTimestamps)) {
        await StoreProfile.findOneAndUpdate({ key: doc.key || "default" }, { $set: doc }, { upsert: true });
        count += 1;
      }
      for (const doc of notificationSettings.map(stripTimestamps)) {
        await NotificationSettings.findOneAndUpdate({ key: doc.key || "default" }, { $set: doc }, { upsert: true });
        count += 1;
      }
      summary.settings = count;
    } else if (key === "seo") {
      const docs = collections.seo.map(stripTimestamps);
      if (mode === "replace") await SeoSettings.deleteMany({});
      let count = 0;
      for (const doc of docs) {
        await SeoSettings.findOneAndUpdate({ key: doc.key || "default" }, { $set: doc }, { upsert: true });
        count += 1;
      }
      summary.seo = count;
    }
  }
  return summary;
}
