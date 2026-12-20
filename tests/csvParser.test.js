import test from "node:test";
import assert from "node:assert/strict";
import { bulkImportRowSchema } from "../src/lib/adminSchemas.js";
import { createSampleCsv, parseCsv, PRODUCT_CSV_HEADERS, REQUIRED_PRODUCT_IMPORT_HEADERS, serializeCsv } from "../src/lib/csvParser.js";

test("parses BOM, quoted commas, escaped quotes, and embedded newlines", () => {
  const parsed = parseCsv('\uFEFFname,description\r\n"Kit, A","First line\r\nSecond line with ""quotes"""\r\n');

  assert.deepEqual(parsed.headers, ["name", "description"]);
  assert.deepEqual(parsed.rows[0], {
    rowNumber: 2,
    values: { name: "Kit, A", description: 'First line\r\nSecond line with "quotes"' },
    hasExtraCells: false,
  });
});

test("reports extra columns and rejects malformed quoting and duplicate headers", () => {
  assert.equal(parseCsv("name,slug\nKit,kit,extra").rows[0].hasExtraCells, true);
  assert.throws(() => parseCsv('name,slug\nKit,"unfinished'), /unclosed quoted field/i);
  assert.throws(() => parseCsv('name,slug\n"Kit"tail,kit'), /after a quoted CSV field/i);
  assert.throws(() => parseCsv("name,NAME\nKit,kit"), /duplicate headers/i);
});

test("sample CSV uses an actual category ID, export-compatible headers, and a UTF-8 BOM", () => {
  const category = { _id: "65f000000000000000000001", name: "हिंदी, Parts" };
  const subcategory = { _id: "65f000000000000000000002", name: "Sensors" };
  const sample = createSampleCsv(category, subcategory);
  const parsed = parseCsv(sample);
  assert.equal(sample.charCodeAt(0), 0xfeff);
  assert.deepEqual(parsed.headers, PRODUCT_CSV_HEADERS.map((header) => header.toLowerCase()));
  assert.ok(REQUIRED_PRODUCT_IMPORT_HEADERS.every((header) => parsed.headers.includes(header)));
  assert.equal(parsed.rows.length, 1);
  assert.equal(parsed.rows[0].values.name, "Sample LED Kit");
  assert.equal(parsed.rows[0].values.categoryid, category._id);
  assert.equal(parsed.rows[0].values.categoryname, category.name);
  assert.equal(parsed.rows[0].values.subcategoryid, subcategory._id);
  assert.equal(parsed.rows[0].values.subcategoryname, subcategory.name);
  assert.equal(parsed.rows[0].values.specifications, "Operating Voltage (Logic Level): 5V\nInterface: I2C");
  assert.equal(parsed.rows[0].values.status, "draft");
  assert.equal(parsed.rows[0].values.description, "A compact starter kit, ideal for a first project.");
});

test("CSV output safely quotes Hindi, commas, quotes, and embedded newlines", () => {
  assert.equal(
    serializeCsv([["description"], ['हिंदी, "special"\nline 2']], { includeBom: true }),
    '\uFEFFdescription\r\n"हिंदी, ""special""\nline 2"\r\n',
  );
});

test("bulk import rows validate required numeric fields and MRP", () => {
  const row = {
    name: "LED Kit",
    slug: "led-kit",
    category: "electronics",
    price: "499.50",
    mrp: "",
    stock: "0",
    sku: "",
    description: "",
    imageUrl: "",
  };
  const parsed = bulkImportRowSchema.safeParse(row);
  assert.equal(parsed.success, true);
  assert.equal(parsed.data.mrp, null);
  assert.equal(parsed.data.stock, 0);
  const specifications = bulkImportRowSchema.safeParse({ ...row, specifications: "  Voltage: 5V  \n\n  Connector: USB-C " });
  assert.equal(specifications.success, true);
  assert.equal(specifications.data.specifications, "Voltage: 5V\nConnector: USB-C");
  const exportRow = bulkImportRowSchema.safeParse({ ...row, category: "", categoryId: "65f000000000000000000001", categoryName: "Parts", status: "published" });
  assert.equal(exportRow.success, true);
  assert.equal(exportRow.data.status, "published");
  assert.equal(bulkImportRowSchema.safeParse({ ...row, category: "", categoryId: "", categoryName: "" }).success, true);
  assert.equal(bulkImportRowSchema.safeParse({ ...row, status: "queued" }).success, false);
  assert.equal(bulkImportRowSchema.safeParse({ ...row, price: "" }).success, false);
  assert.equal(bulkImportRowSchema.safeParse({ ...row, mrp: "400" }).success, false);
  assert.equal(bulkImportRowSchema.safeParse({ ...row, category: "", status: "published" }).success, false);
  assert.equal(bulkImportRowSchema.safeParse({ ...row, category: "", subcategory: "sensor", status: "published" }).success, true);
  assert.equal(bulkImportRowSchema.safeParse({
    ...row,
    specifications: [{ label: "Voltage", value: "5V" }],
  }).data.specifications, "Voltage: 5V");
});
