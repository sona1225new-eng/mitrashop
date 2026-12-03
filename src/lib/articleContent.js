import sanitizeHtml from "sanitize-html";

const articleHtmlOptions = {
  allowedTags: [
    "a", "blockquote", "br", "code", "del", "em", "h2", "h3", "h4", "hr",
    "li", "ol", "p", "pre", "s", "strong", "u", "ul",
  ],
  allowedAttributes: {
    a: ["href", "name", "target", "rel"],
    code: ["class"],
  },
  allowedClasses: {
    code: ["language-*"],
  },
  allowedSchemes: ["http", "https", "mailto"],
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
  const hasArticleMarkup = /<\/?(?:a|blockquote|br|code|del|em|h[2-4]|hr|li|ol|p|pre|s|strong|u|ul)(?:\s|>|\/)/i.test(source);
  const html = hasArticleMarkup
    ? source
    : source.split(/\n\s*\n/).map((paragraph) => `<p>${escapeHtml(paragraph).replace(/\n/g, "<br>")}</p>`).join("");
  return sanitizeHtml(html, articleHtmlOptions);
}
