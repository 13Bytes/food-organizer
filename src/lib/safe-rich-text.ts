import sanitizeHtml from "sanitize-html"

export function safeRichText(value: string): string {
  return sanitizeHtml(value, {
    allowedTags: [
      "b",
      "strong",
      "i",
      "em",
      "u",
      "s",
      "strike",
      "del",
      "br",
      "code",
      "mark",
      "sub",
      "sup",
      "a",
    ],
    allowedAttributes: { a: ["href", "title", "rel"] },
    allowedSchemes: ["http", "https"],
    allowProtocolRelative: false,
    // No style attributes are allowed; avoid invoking the CSS parser in browsers.
    parseStyleAttributes: false,
    transformTags: {
      a: sanitizeHtml.simpleTransform("a", { rel: "noopener noreferrer" }),
    },
  })
}
