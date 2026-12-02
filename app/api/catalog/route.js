import { loadStorefrontCatalog } from "../../../src/lib/storefrontCatalog.js";

export async function GET() {
  const catalog = await loadStorefrontCatalog();
  if (catalog.error) return Response.json({ error: catalog.error }, { status: 503 });
  return Response.json(catalog, {
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}
