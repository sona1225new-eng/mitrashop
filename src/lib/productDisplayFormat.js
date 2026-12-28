import React from "react";

const LEADING_BULLET_RE = /^[\s\u2022\u2013\u2014\-*]+/;
const BULLET_LINE_RE = /^(?:[–\-•*]|\u2022|\u2013)\s+(.+)$/;
const NUMBERED_LINE_RE = /^\d+\.\s+(.+)$/;
const URL_SPLIT_RE = /(https?:\/\/[^\s<>"')]+|www\.[^\s<>"')]+)/gi;

export function cleanSpecificationItem(row) {
  const cleanLabel = String(row?.label || "").replace(LEADING_BULLET_RE, "").replace(/\s+/g, " ").trim();
  const cleanValue = String(row?.value || "").replace(/\s+/g, " ").trim();
  const cleanText = String(row?.text || "").replace(LEADING_BULLET_RE, "").replace(/\s+/g, " ").trim();
  return {
    text: cleanText,
    label: cleanLabel,
    value: cleanValue,
  };
}

function renderTextWithLinks(text, keyPrefix) {
  const parts = String(text || "").split(URL_SPLIT_RE);
  return parts.map((part, index) => {
    if (!part) return null;
    if (/^(https?:\/\/|www\.)/i.test(part)) {
      const href = part.startsWith("http") ? part : `https://${part}`;
      return (
        <a key={`${keyPrefix}-link-${index}`} href={href} target="_blank" rel="noopener noreferrer">
          {part}
        </a>
      );
    }
    return <React.Fragment key={`${keyPrefix}-txt-${index}`}>{part}</React.Fragment>;
  });
}

function isHeadingCandidate(line, nextNonEmptyLine) {
  if (!line || !nextNonEmptyLine) return false;
  if (line.length >= 60) return false;
  if (/[.!?।]$/.test(line)) return false;
  if (BULLET_LINE_RE.test(line) || NUMBERED_LINE_RE.test(line)) return false;
  if (/^https?:\/\//i.test(line)) return false;
  if (line.includes(":") && !line.endsWith(":")) return false;
  return true;
}

function normalizeForMatch(line) {
  return String(line || "")
    .replace(LEADING_BULLET_RE, "")
    .replace(/^\d+\.\s+/, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function stripDuplicateSpecsSection(lines, cleanedSpecs) {
  if (!cleanedSpecs.length) return lines;
  const specSet = new Set();
  for (const spec of cleanedSpecs) {
    if (spec.text) specSet.add(normalizeForMatch(spec.text));
    if (spec.label && spec.value) specSet.add(normalizeForMatch(`${spec.label}: ${spec.value}`));
  }

  const out = [];
  for (let i = 0; i < lines.length; i += 1) {
    const trimmed = lines[i].trim();
    if (/^(?:technical\s+)?specifications\s*:?$/i.test(trimmed)) {
      let j = i + 1;
      const sectionLines = [];
      while (j < lines.length) {
        const nextLine = lines[j].trim();
        if (!nextLine) {
          // Stop if blank line followed by a non-spec heading/paragraph
          const afterBlank = lines.slice(j + 1).find((l) => l.trim());
          if (!afterBlank || !specSet.has(normalizeForMatch(afterBlank))) break;
          j += 1;
          continue;
        }
        if (specSet.has(normalizeForMatch(nextLine))) {
          sectionLines.push(nextLine);
          j += 1;
        } else {
          break;
        }
      }
      if (sectionLines.length > 0) {
        i = j - 1;
        continue;
      }
    }
    out.push(lines[i]);
  }
  return out;
}

export function renderPlainDescription(rawText, cleanedSpecs = []) {
  const rawLines = String(rawText || "").replace(/\r\n?/g, "\n").split("\n");
  const lines = stripDuplicateSpecsSection(rawLines, cleanedSpecs);

  const blocks = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) {
      i += 1;
      continue;
    }

    const bulletMatch = line.match(BULLET_LINE_RE);
    if (bulletMatch) {
      const items = [];
      while (i < lines.length) {
        const m = lines[i].trim().match(BULLET_LINE_RE);
        if (!m) break;
        items.push(m[1].trim());
        i += 1;
      }
      blocks.push(
        <ul key={`ul-${i}`}>
          {items.map((item, idx) => (
            <li key={`uli-${idx}`}>{renderTextWithLinks(item, `ul-${i}-${idx}`)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    const numMatch = line.match(NUMBERED_LINE_RE);
    if (numMatch) {
      const items = [];
      while (i < lines.length) {
        const m = lines[i].trim().match(NUMBERED_LINE_RE);
        if (!m) break;
        items.push(m[1].trim());
        i += 1;
      }
      blocks.push(
        <ol key={`ol-${i}`}>
          {items.map((item, idx) => (
            <li key={`oli-${idx}`}>{renderTextWithLinks(item, `ol-${i}-${idx}`)}</li>
          ))}
        </ol>,
      );
      continue;
    }

    const nextNonEmpty = lines.slice(i + 1).find((l) => l.trim())?.trim() || "";
    if (isHeadingCandidate(line, nextNonEmpty)) {
      blocks.push(<h3 key={`h3-${i}`}>{line.replace(/:$/, "")}</h3>);
      i += 1;
      continue;
    }

    const paraLines = [];
    while (i < lines.length) {
      const cur = lines[i].trim();
      if (!cur || BULLET_LINE_RE.test(cur) || NUMBERED_LINE_RE.test(cur)) break;
      const upcoming = lines.slice(i + 1).find((l) => l.trim())?.trim() || "";
      if (paraLines.length > 0 && isHeadingCandidate(cur, upcoming)) break;
      paraLines.push(cur);
      i += 1;
    }
    blocks.push(
      <p key={`p-${i}`}>
        {paraLines.map((pLine, idx) => (
          <React.Fragment key={`pl-${idx}`}>
            {idx > 0 && <br />}
            {renderTextWithLinks(pLine, `p-${i}-${idx}`)}
          </React.Fragment>
        ))}
      </p>,
    );
  }

  return blocks;
}
