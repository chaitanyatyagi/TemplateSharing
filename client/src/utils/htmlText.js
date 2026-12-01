// Helpers for admin-authored rich HTML (blog content).
//
// Pasted content (Google Docs, Word, Notion…) often joins words with
// non-breaking / exotic spaces, which prevent line wrapping and blow the layout
// wide on mobile. Normalize them to regular spaces so text wraps cleanly.
// Non-destructive — applied only at render time; the stored content is untouched.
// 0xA0 nbsp, 0x202F narrow-nbsp, 0x2007 figure-space -> regular space;
// 0x200B zero-width space, 0xFEFF BOM -> removed.
export const normalizeHtml = (html) => {
  let s = html || "";
  // Entity forms (what editors most often store): &nbsp; &#160; &#xa0; narrow-nbsp, figure-space
  s = s
    .replace(/&nbsp;/gi, " ")
    .replace(/&#160;/g, " ")
    .replace(/&#xa0;/gi, " ")
    .replace(/&#8239;/g, " ")
    .replace(/&#8199;/g, " ");
  // Literal-character forms
  for (const code of [0xa0, 0x202f, 0x2007]) s = s.split(String.fromCharCode(code)).join(" ");
  for (const code of [0x200b, 0xfeff]) s = s.split(String.fromCharCode(code)).join("");
  // Drop blank paragraphs (editor "empty lines" like <p><br></p> or <p> </p>):
  // paragraphs already have their own spacing, so these only create uneven gaps.
  s = s.replace(/<p[^>]*>(?:\s|<br\s*\/?>|<(span|strong|em|b|i|u)[^>]*>(?:\s|<br\s*\/?>)*<\/\1>)*<\/p>/gi, "");
  return s;
};

// Decode the remaining HTML entities (&amp; &#39; &quot; …) into plain text.
const decodeEntities = (s) => {
  if (typeof document === "undefined" || !s.includes("&")) return s;
  const el = document.createElement("textarea");
  el.innerHTML = s;
  return el.value;
};

// Plain-text excerpt of rich HTML, for card/list previews.
export const htmlToText = (html) =>
  decodeEntities(normalizeHtml(html).replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
