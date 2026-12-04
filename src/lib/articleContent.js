import sanitizeHtml from "sanitize-html";

const articleHtmlOptions = {
  allowedTags: [
    "a", "blockquote", "br", "button", "caption", "code", "del", "div", "em", "h1", "h2", "h3", "h4", "h5", "h6", "hr", "img",
    "li", "ol", "p", "pre", "s", "span", "strong", "table", "tbody", "td", "tfoot", "th", "thead", "tr", "u", "ul",
  ],
  allowedAttributes: {
    a: ["href", "name", "target", "rel"],
    blockquote: ["style"],
    button: ["class", "type"],
    code: ["class"],
    div: ["class", "style"],
    h1: ["style"],
    h2: ["style"],
    h3: ["style"],
    h4: ["style"],
    h5: ["style"],
    h6: ["style"],
    img: ["src", "alt", "title"],
    p: ["style"],
    span: ["class"],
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
  },
  allowedClasses: {
    button: ["article-code-block__copy"],
    code: ["language-*"],
    div: ["article-code-block", "article-code-block__header"],
    span: ["article-code-block__language"],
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

export function sanitizeArticleContent(content) {
  const source = String(content || "");
  const hasArticleMarkup = /<\/?(?:a|blockquote|br|button|caption|code|del|div|em|h[1-6]|hr|img|li|ol|p|pre|s|span|strong|table|tbody|td|tfoot|th|thead|tr|u|ul)(?:\s|>|\/)/i.test(source);
  const html = hasArticleMarkup
    ? source
    : source.split(/\n\s*\n/).map((paragraph) => `<p>${escapeHtml(paragraph).replace(/\n/g, "<br>")}</p>`).join("");
  return sanitizeHtml(html, articleHtmlOptions);
}
