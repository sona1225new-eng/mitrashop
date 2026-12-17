import { getAdminSession, requireAdminApi } from "../../../../src/lib/adminAuth.js";
import { logAdminAudit, verifyAdminPassword } from "../../../../src/lib/adminAudit.js";
import { buildBackupZipBuffer } from "../../../../src/lib/backupData.js";
import { connectToDatabase } from "../../../../src/lib/db.js";
import { databaseError, readJson } from "../../../../src/lib/http.js";
import { revalidateStorefront } from "../../../../src/lib/revalidateStorefront.js";
import { pdfCategories, readyMadeProjectsCategory } from "../../../../src/categoriesData.js";
import { products as seedCatalog } from "../../../../src/catalogData.js";
import Product from "../../../../src/models/Product.js";
import Category from "../../../../src/models/Category.js";
import Article from "../../../../src/models/Article.js";
import Order from "../../../../src/models/Order.js";
import Customer from "../../../../src/models/Customer.js";
import Media from "../../../../src/models/Media.js";
import Notification from "../../../../src/models/Notification.js";
import EmailLog from "../../../../src/models/EmailLog.js";

const BATCH_SIZE = 500;

const CLEARABLE_COLLECTIONS = [
  { key: "products", label: "Products", supportsDemo: true },
  { key: "projects", label: "Ready-made projects", supportsDemo: true },
  { key: "categories", label: "Categories", supportsDemo: true },
  { key: "blogs", label: "Blogs & tutorials", supportsDemo: true },
  { key: "orders", label: "Orders", supportsDemo: true },
  { key: "customers", label: "Customers", supportsDemo: true },
  { key: "media", label: "Media library", supportsDemo: false },
  { key: "notifications", label: "Notifications", supportsDemo: false },
  { key: "emailLogs", label: "Email logs", supportsDemo: false },
];

function collectSeedCategorySlugs(nodes, acc = []) {
  for (const node of nodes || []) {
    if (node?.slug) acc.push(node.slug);
    if (node?.subcategories?.length) collectSeedCategorySlugs(node.subcategories, acc);
  }
  return acc;
}

function collectSeedProductSlugs() {
  const all = [
    ...(seedCatalog.featured || []),
    ...(seedCatalog.recommended || []),
    ...(seedCatalog.latest || []),
    ...(seedCatalog.readyMadeProjects || []),
  ];
  return [...new Set(all.map((item) => item.slug || item.id).filter(Boolean))];
}

async function deleteInBatches(Model, filter) {
  let deletedTotal = 0;
  while (true) {
    const batch = await Model.find(filter).select("_id").limit(BATCH_SIZE).lean();
    if (!batch.length) break;
    const ids = batch.map((doc) => doc._id);
    const result = await Model.deleteMany({ _id: { $in: ids } });
    deletedTotal += Number(result.deletedCount) || 0;
    if (batch.length < BATCH_SIZE) break;
  }
  return deletedTotal;
}

async function getCollectionStats() {
  const [
    productsTotal,
    productsDemo,
    projectsTotal,
    projectsDemo,
    categoriesTotal,
    categoriesDemo,
    blogsTotal,
    blogsDemo,
    ordersTotal,
    ordersDemo,
    customersTotal,
    customersDemo,
    mediaTotal,
    notificationsTotal,
    emailLogsTotal,
  ] = await Promise.all([
    Product.countDocuments({ type: "product" }),
    Product.countDocuments({ type: "product", isDemo: true }),
    Product.countDocuments({ type: "project" }),
    Product.countDocuments({ type: "project", isDemo: true }),
    Category.countDocuments(),
    Category.countDocuments({ isDemo: true }),
    Article.countDocuments(),
    Article.countDocuments({ isDemo: true }),
    Order.countDocuments(),
    Order.countDocuments({ isDemo: true }),
    Customer.countDocuments(),
    Customer.countDocuments({ isDemo: true }),
    Media.countDocuments(),
    Notification.countDocuments(),
    EmailLog.countDocuments(),
  ]);

  return [
    { key: "products", label: "Products", total: productsTotal, demoCount: productsDemo, supportsDemo: true },
    { key: "projects", label: "Ready-made projects", total: projectsTotal, demoCount: projectsDemo, supportsDemo: true },
    { key: "categories", label: "Categories", total: categoriesTotal, demoCount: categoriesDemo, supportsDemo: true },
    { key: "blogs", label: "Blogs & tutorials", total: blogsTotal, demoCount: blogsDemo, supportsDemo: true },
    { key: "orders", label: "Orders", total: ordersTotal, demoCount: ordersDemo, supportsDemo: true },
    { key: "customers", label: "Customers", total: customersTotal, demoCount: customersDemo, supportsDemo: true },
    { key: "media", label: "Media library", total: mediaTotal, demoCount: 0, supportsDemo: false },
    { key: "notifications", label: "Notifications", total: notificationsTotal, demoCount: 0, supportsDemo: false },
    { key: "emailLogs", label: "Email logs", total: emailLogsTotal, demoCount: 0, supportsDemo: false },
  ];
}

export async function GET() {
  const authError = await requireAdminApi();
  if (authError) return authError;
  try {
    await connectToDatabase();
    const collections = await getCollectionStats();
    return Response.json({ collections });
  } catch (error) {
    return databaseError(error);
  }
}

export async function POST(request) {
  const authError = await requireAdminApi();
  if (authError) return authError;

  const action = new URL(request.url).searchParams.get("action");
  const session = await getAdminSession();
  const actorEmail = session?.email || "admin";

  try {
    await connectToDatabase();

    if (action === "migrate-demo") {
      const catSlugs = collectSeedCategorySlugs([...pdfCategories, readyMadeProjectsCategory]);
      const prodSlugs = collectSeedProductSlugs();
      const [catRes, prodRes] = await Promise.all([
        Category.updateMany({ slug: { $in: catSlugs }, isDemo: { $ne: true } }, { $set: { isDemo: true } }),
        Product.updateMany({ slug: { $in: prodSlugs }, isDemo: { $ne: true } }, { $set: { isDemo: true } }),
      ]);
      await logAdminAudit({
        action: "demo_migration",
        actorEmail,
        details: {
          migratedCategories: catRes.modifiedCount || 0,
          migratedProducts: prodRes.modifiedCount || 0,
        },
      });
      const collections = await getCollectionStats();
      return Response.json({
        migratedCategories: catRes.modifiedCount || 0,
        migratedProducts: prodRes.modifiedCount || 0,
        collections,
      });
    }

    const { data: body, error: bodyError } = await readJson(request);
    if (bodyError) return Response.json({ error: bodyError }, { status: 400 });

    if (String(body.confirmText || "").trim() !== "DELETE") {
      return Response.json({ error: 'Type "DELETE" to confirm clearing data.' }, { status: 400 });
    }
    const auth = await verifyAdminPassword(body.password);
    if (!auth.ok) {
      return Response.json({ error: auth.error }, { status: 403 });
    }

    const validKeys = (Array.isArray(body.collections) ? body.collections : [])
      .filter((key) => CLEARABLE_COLLECTIONS.some((c) => c.key === key));
    if (!validKeys.length) {
      return Response.json({ error: "Select at least one collection to clear." }, { status: 400 });
    }
    const scope = body.scope === "demo" ? "demo" : "all";

    // Always create safety backup before clearing data
    const safety = await buildBackupZipBuffer({
      collections: ["everything"],
      actorEmail,
    });
    const safetyBackupBase64 = safety.buffer.toString("base64");

    const summary = {};
    for (const key of validKeys) {
      if (key === "products") {
        summary.products = await deleteInBatches(Product, { type: "product", ...(scope === "demo" ? { isDemo: true } : {}) });
      } else if (key === "projects") {
        summary.projects = await deleteInBatches(Product, { type: "project", ...(scope === "demo" ? { isDemo: true } : {}) });
      } else if (key === "categories") {
        summary.categories = await deleteInBatches(Category, scope === "demo" ? { isDemo: true } : {});
      } else if (key === "blogs") {
        summary.blogs = await deleteInBatches(Article, scope === "demo" ? { isDemo: true } : {});
      } else if (key === "orders") {
        summary.orders = await deleteInBatches(Order, scope === "demo" ? { isDemo: true } : {});
      } else if (key === "customers") {
        summary.customers = await deleteInBatches(Customer, scope === "demo" ? { isDemo: true } : {});
      } else if (key === "media") {
        summary.media = scope === "demo" ? 0 : await deleteInBatches(Media, {});
      } else if (key === "notifications") {
        summary.notifications = scope === "demo" ? 0 : await deleteInBatches(Notification, {});
      } else if (key === "emailLogs") {
        summary.emailLogs = scope === "demo" ? 0 : await deleteInBatches(EmailLog, {});
      }
    }

    revalidateStorefront();
    await logAdminAudit({
      action: "clear_data",
      actorEmail,
      details: { scope, collections: validKeys, summary },
    });

    const collections = await getCollectionStats();
    return Response.json({
      cleared: true,
      scope,
      summary,
      collections,
      safetyBackupFilename: `mitra-shop-pre-clear-backup-${new Date().toISOString().slice(0, 10)}.zip`,
      safetyBackupBase64,
    });
  } catch (error) {
    return databaseError(error);
  }
}
