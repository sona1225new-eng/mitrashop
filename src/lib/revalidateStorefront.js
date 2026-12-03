import { revalidatePath } from "next/cache";

export function revalidateStorefront() {
  revalidatePath("/landing-page-two");
  revalidatePath("/blog");
  revalidatePath("/blog/[slug]", "page");
  revalidatePath("/category/[slug]", "page");
  revalidatePath("/product/[slug]", "page");
}
