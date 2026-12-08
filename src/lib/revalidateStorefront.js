import { revalidatePath } from "next/cache";
import { SEO_PAGE_DEFINITIONS } from "./seoDefaults.js";

export function revalidateStorefront() {
  for (const { path } of SEO_PAGE_DEFINITIONS) revalidatePath(path);
  revalidatePath("/account");
  revalidatePath("/wishlist");
  revalidatePath("/blog/[slug]", "page");
  revalidatePath("/category/[slug]", "page");
  revalidatePath("/product/[slug]", "page");
  revalidatePath("/sitemap.xml");
}
