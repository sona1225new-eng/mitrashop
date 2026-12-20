export function normalizeSpecifications(value) {
  return String(value ?? "")
    .split(/\r\n?|\n/)
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

export function formatSpecifications(value) {
  if (Array.isArray(value)) {
    return normalizeSpecifications(value.map((row) => {
      if (row && typeof row === "object" && row.label) {
        return `${row.label}: ${row.value ?? ""}`;
      }
      return String(row ?? "");
    }).join("\n"));
  }
  if (value && typeof value === "object") {
    return normalizeSpecifications(Object.entries(value).map(([label, detail]) => `${label}: ${detail}`).join("\n"));
  }
  return normalizeSpecifications(value);
}

export function parseSpecifications(value) {
  return formatSpecifications(value).split("\n").filter(Boolean).map((text) => {
    const separator = text.indexOf(":");
    if (separator <= 0 || !text.slice(separator + 1).trim()) {
      return { text, label: "", value: "" };
    }
    return {
      text,
      label: text.slice(0, separator).trim(),
      value: text.slice(separator + 1).trim(),
    };
  });
}
