export function slugifyProjectTitle(value) {
  const slug = String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  if (slug.length >= 2) return slug;
  return slug ? `${slug}-project` : "ready-made-project";
}

export function chooseUniqueProjectSlug(value, takenSlugs = new Set()) {
  const baseSlug = slugifyProjectTitle(value);
  if (!takenSlugs.has(baseSlug)) return baseSlug;
  let suffix = 2;
  while (takenSlugs.has(`${baseSlug}-${suffix}`)) suffix += 1;
  return `${baseSlug}-${suffix}`;
}
