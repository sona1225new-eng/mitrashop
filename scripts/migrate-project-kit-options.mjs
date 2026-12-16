import mongoose from "mongoose";
import { connectToDatabase } from "../src/lib/db.js";
import Product from "../src/models/Product.js";

try {
  await connectToDatabase();
  const legacyProjects = await Product.find({
    type: "project",
    $or: [{ kitOptions: { $exists: false } }, { kitOptions: { $size: 0 } }],
  }).select("_id price mrp stock sku included").lean();

  let migrated = 0;
  for (const project of legacyProjects) {
    const result = await Product.updateOne(
      {
        _id: project._id,
        type: "project",
        $or: [{ kitOptions: { $exists: false } }, { kitOptions: { $size: 0 } }],
      },
      {
        $set: {
          kitOptions: [{
            name: "Standard",
            description: "",
            price: project.price,
            mrp: project.mrp ?? null,
            stock: project.stock ?? 0,
            sku: project.sku || "",
            includes: project.included || [],
            enabled: true,
            isDefault: true,
            recommended: false,
          }],
        },
      },
    );
    migrated += result.modifiedCount;
  }
  console.log(`Migrated ${migrated} legacy project(s) to a Standard kit option.`);
} finally {
  await mongoose.disconnect();
}
