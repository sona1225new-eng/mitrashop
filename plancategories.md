# Categories page plan

1. Inspect the Admin Categories page, its category APIs/data model, product-category dropdown ordering, and existing admin UI patterns.
2. Implement the requested category management UI and behaviors: safe two-level parent selection, search/filters/summaries, expandable ordered rows, CRUD/status actions, and explicit delete confirmation/reassignment.
3. Keep changes confined to Admin → Categories and only directly required category API/dropdown behavior; preserve admin authorization, existing data, URLs, and avoid Public site, Header, and Footer changes.
4. Add focused tests for the changed category behaviors, run relevant checks and `npm run build`, then report manual test steps.
