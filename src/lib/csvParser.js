export const PRODUCT_CSV_HEADERS = [
  "name",
  "shortName",
  "slug",
  "categoryId",
  "categoryName",
  "subcategoryId",
  "subcategoryName",
  "price",
  "mrp",
  "stock",
  "sku",
  "status",
  "description",
  "specifications",
  "imageUrl",
  "createdAt",
];

export const REQUIRED_PRODUCT_IMPORT_HEADERS = [
  "name",
  "slug",
  "price",
  "mrp",
  "stock",
  "sku",
  "description",
  "imageurl",
];

export function encodeCsvCell(value) {
  const text = String(value ?? "");
  return /[",\r\n]/.test(text) || /^\s|\s$/.test(text)
    ? `"${text.replace(/"/g, '""')}"`
    : text;
}

export function serializeCsv(rows, { includeBom = false } = {}) {
  const csv = rows.map((row) => row.map(encodeCsvCell).join(",")).join("\r\n") + "\r\n";
  return includeBom ? `\uFEFF${csv}` : csv;
}

export function createSampleCsv(category = null, subcategory = null) {
  const sample = [
    "Sample LED Kit",
    "Sample LED Kit",
    "sample-led-kit",
    category?._id ? String(category._id) : "",
    category?.name || "",
    subcategory?._id ? String(subcategory._id) : "",
    subcategory?.name || "",
    "499",
    "599",
    "10",
    "SAMPLE-001",
    "draft",
    "A compact starter kit, ideal for a first project.",
    "Operating Voltage (Logic Level): 5V\nInterface: I2C",
    "https://example.com/sample-led-kit.jpg",
    "",
  ];
  return serializeCsv([PRODUCT_CSV_HEADERS, sample], { includeBom: true });
}

export function parseCsv(input) {
  if (typeof input !== "string" || !input.trim()) {
    throw new Error("CSV file is empty.");
  }

  const source = input.replace(/^\uFEFF/, "");
  const records = [];
  let record = [];
  let field = "";
  let quoted = false;
  let quoteClosed = false;

  function finishRecord() {
    record.push(field);
    if (record.some((value) => value.trim() !== "")) records.push(record);
    record = [];
    field = "";
    quoteClosed = false;
  }

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (quoted) {
      if (character === '"') {
        if (source[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          quoted = false;
          quoteClosed = true;
        }
      } else {
        field += character;
      }
      continue;
    }

    if (quoteClosed) {
      if (character === ",") {
        record.push(field);
        field = "";
        quoteClosed = false;
      } else if (character === "\r" || character === "\n") {
        finishRecord();
        if (character === "\r" && source[index + 1] === "\n") index += 1;
      } else {
        throw new Error(`Unexpected character after a quoted CSV field at position ${index + 1}.`);
      }
      continue;
    }

    if (character === '"') {
      if (field.length) throw new Error(`Unexpected quote in an unquoted CSV field at position ${index + 1}.`);
      quoted = true;
    } else if (character === ",") {
      record.push(field);
      field = "";
    } else if (character === "\r" || character === "\n") {
      finishRecord();
      if (character === "\r" && source[index + 1] === "\n") index += 1;
    } else {
      field += character;
    }
  }

  if (quoted) throw new Error("CSV has an unclosed quoted field.");
  if (record.length || field.length || quoteClosed) finishRecord();
  if (!records.length) throw new Error("CSV file has no header row.");

  const headers = records[0].map((header) => header.trim().toLowerCase());
  if (headers.some((header) => !header)) throw new Error("CSV headers cannot be blank.");
  if (new Set(headers).size !== headers.length) throw new Error("CSV contains duplicate headers.");

  const rows = records.slice(1).map((cells, index) => ({
    rowNumber: index + 2,
    values: Object.fromEntries(headers.map((header, cellIndex) => [header, cells[cellIndex] ?? ""])),
    hasExtraCells: cells.length > headers.length,
  }));
  return { headers, rows };
}
