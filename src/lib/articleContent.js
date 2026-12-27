import sanitizeHtml from "sanitize-html";

const richHtmlOptions = {
  allowedTags: [
    "a", "b", "blockquote", "br", "button", "caption", "code", "del", "div", "em", "figcaption", "figure",
    "h1", "h2", "h3", "h4", "h5", "h6", "hr", "i", "img", "li", "ol", "p", "pre", "s", "span",
    "strong", "sub", "sup", "table", "tbody", "td", "tfoot", "th", "thead", "tr", "u", "ul",
  ],
  allowedAttributes: {
    a: ["href", "name", "target", "rel", "title"],
    blockquote: ["style"],
    button: ["class", "type"],
    code: ["class"],
    div: ["class", "style"],
    h1: ["style", "id"],
    h2: ["style", "id"],
    h3: ["style", "id"],
    h4: ["style", "id"],
    h5: ["style", "id"],
    h6: ["style", "id"],
    img: ["src", "alt", "title", "width", "height"],
    p: ["style"],
    pre: ["class"],
    span: ["class", "style"],
    table: ["style"],
    td: ["colspan", "rowspan", "style"],
    th: ["colspan", "rowspan", "scope", "style"],
  },
  allowedStyles: {
    blockquote: { "text-align": [/^(left|center|right|justify)$/] },
    div: { "text-align": [/^(left|center|right|justify)$/] },
    h1: { "text-align": [/^(left|center|right|justify)$/] },
    h2: { "text-align": [/^(left|center|right|justify)$/] },
    h3: { "text-align": [/^(left|center|right|justify)$/] },
    h4: { "text-align": [/^(left|center|right|justify)$/] },
    h5: { "text-align": [/^(left|center|right|justify)$/] },
    h6: { "text-align": [/^(left|center|right|justify)$/] },
    p: { "text-align": [/^(left|center|right|justify)$/] },
    td: { "text-align": [/^(left|center|right|justify)$/] },
    th: { "text-align": [/^(left|center|right|justify)$/] },
  },
  allowedClasses: {
    button: ["article-code-block__copy"],
    code: ["language-*"],
    pre: ["language-*"],
    div: ["article-code-block", "article-code-block__header"],
    span: ["article-code-block__language", "token", "*"],
  },
  allowedSchemes: ["http", "https", "mailto"],
  allowedSchemesByTag: { img: ["http", "https"] },
  transformTags: {
    a: sanitizeHtml.simpleTransform("a", { rel: "noopener noreferrer", target: "_blank" }),
  },
};

function escapeHtml(value) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function plainTextToHtml(content) {
  const source = String(content || "");
  if (!source.trim()) return "";
  const hasMarkup = /<\/?(?:a|b|blockquote|br|button|caption|code|del|div|em|figcaption|figure|h[1-6]|hr|i|img|li|ol|p|pre|s|span|strong|sub|sup|table|tbody|td|tfoot|th|thead|tr|u|ul)(?:\s|>|\/)/i.test(source);
  if (hasMarkup) return source;
  return source
    .split(/\n\s*\n/)
    .map((paragraph) => `<p>${escapeHtml(paragraph).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

export function sanitizeRichHtml(content) {
  const html = plainTextToHtml(content);
  if (!html) return "";
  return sanitizeHtml(html, richHtmlOptions);
}

export const sanitizeArticleContent = sanitizeRichHtml;
