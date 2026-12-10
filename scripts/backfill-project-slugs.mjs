import mongoose from "mongoose";
import { readyMadeProjectsCategory } from "../src/categoriesData.js";
import { connectToDatabase } from "../src/lib/db.js";
import { getAvailableProjectSlug } from "../src/lib/projectSlugAvailability.js";
import Category from "../src/models/Category.js";
import Product from "../src/models/Product.js";

const applyChanges = process.argv.includes("--apply");
const reservedSlugs = new Set();

try {
  await connectToDatabase();
  const projectCategory = await Category.findOne({ slug: readyMadeProjectsCategory.slug }).select("_id").lean();
  const classification = [{ type: "project" }];
  if (projectCategory) classification.push({ category: projectCategory._id });
  const missingSlug = [{ slug: { $exists: false } }, { slug: null }, { slug: "" }];
  const projects = await Product.find({
    $and: [
      { $or: classification },
      { $or: missingSlug },
    ],
  }).select("_id name").sort({ createdAt: 1, _id: 1 }).lean();

  if (!projects.length) {
    console.log("No ready-made projects with empty slugs were found.");
  }

  for (const project of projects) {
    const slug = await getAvailableProjectSlug(project.name, project._id, reservedSlugs);
    reservedSlugs.add(slug);
    if (!applyChanges) {
      console.log(JSON.stringify({ id: String(project._id), name: project.name, proposedSlug: slug }));
      continue;
    }

    const result = await Product.updateOne(
      { _id: project._id, type: "project", $or: missingSlug },
      { $set: { slug } },
      { runValidators: true },
    );
    if (!result.matchedCount) {
      const categorizedProject = projectCategory
        ? await Product.updateOne(
          { _id: project._id, category: projectCategory._id, $or: missingSlug },
          { $set: { slug } },
          { runValidators: true },
        )
        : { matchedCount: 0 };
      if (!categorizedProject.matchedCount) {
        throw new Error(`Project ${project._id} changed before its slug could be updated.`);
      }
    }
    console.log(JSON.stringify({ id: String(project._id), name: project.name, slug }));
  }

  console.log(applyChanges
    ? `Updated ${projects.length} ready-made project slug(s).`
    : `Dry run only: ${projects.length} slug(s) would be updated. Re-run with --apply to write changes.`);
} finally {
  await mongoose.disconnect();
}
