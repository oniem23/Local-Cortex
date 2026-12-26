/** Model text stays text: no HTML parser or trusted HTML is involved. */
export type RichInline =
  { kind: "text" | "strong" | "code"; text: string } | { kind: "link"; text: string; href: string };
export type RichBlock =
  | { kind: "paragraph"; lines: RichInline[][] }
  | { kind: "heading"; level: number; content: RichInline[] }
  | { kind: "list"; ordered: boolean; start: number; items: RichInline[][] }
  | { kind: "code"; language: string; text: string };
function safeLink(href: string): boolean {
  try {
    const url = new URL(href, "http://local.invalid");
    return (
      !url.username &&
      !url.password &&
      !/[\\\u0000-\u0020]/.test(href) &&
      (url.protocol === "https:" ||
        (url.origin === "http://local.invalid" && /^\/rag\/evidence\/[1-9]\d*\?/.test(href)))
    );
  } catch {
    return false;
  }
}
function inline(value: string): RichInline[] {
  const result: RichInline[] = [];
  function plain(text: string) {
    let cursor = 0;
    for (const match of text.matchAll(/\*\*([^*\n](?:[\s\S]*?[^*\n])?)\*\*/g)) {
      result.push(
        { kind: "text", text: text.slice(cursor, match.index) },
        { kind: "strong", text: match[1] },
      );
      cursor = match.index + match[0].length;
    }
    result.push({ kind: "text", text: text.slice(cursor) });
  }
  const pattern =
    /`([^`\n]+)`|\[([^\]\n]{1,200})\]\((https:\/\/[^\s)]+|\/rag\/evidence\/[1-9]\d*\?[^\s)]+)\)/g;
  let cursor = 0;
  for (const match of value.matchAll(pattern)) {
    plain(value.slice(cursor, match.index));
    if (match[1] !== undefined) result.push({ kind: "code", text: match[1] });
    else if (safeLink(match[3])) result.push({ kind: "link", text: match[2], href: match[3] });
    else plain(match[0]);
    cursor = match.index + match[0].length;
  }
  plain(value.slice(cursor));
  return result;
}
export function parseRichText(value: string): RichBlock[] {
  const source = value.replace(/\r\n?/g, "\n");
  if (!source.trim()) return [];
  const result: RichBlock[] = [];
  let paragraph: string[] = [];
  let list: Extract<RichBlock, { kind: "list" }> | undefined;
  let code: { language: string; fence: number; lines: string[] } | undefined;
  function flushParagraph() {
    if (paragraph.length) result.push({ kind: "paragraph", lines: paragraph.map(inline) });
    paragraph = [];
  }
  function flushCode() {
    if (!code) return;
    result.push({
      kind: "code",
      language: code.language.replace(/[^a-zA-Z0-9#+._-]/g, "") || "code",
      text: code.lines.join("\n").replace(/\n+$/, ""),
    });
    code = undefined;
  }
  for (const rawLine of source.split("\n")) {
    const trimmed = rawLine.trim();
    if (code) {
      if (/^`{3,}\s*$/.test(trimmed) && trimmed.length >= code.fence) flushCode();
      else code.lines.push(rawLine);
      continue;
    }
    if (trimmed.startsWith("```")) {
      flushParagraph();
      list = undefined;
      const fence = trimmed.match(/^`+/)![0].length;
      code = { fence, language: trimmed.slice(fence).trim(), lines: [] };
      continue;
    }
    if (!trimmed) {
      flushParagraph();
      list = undefined;
      continue;
    }
    const heading = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (heading) {
      flushParagraph();
      list = undefined;
      result.push({
        kind: "heading",
        level: Math.min(4, heading[1].length),
        content: inline(heading[2]),
      });
      continue;
    }
    const ordered = trimmed.match(/^(\d+)\.\s+(.+)$/);
    const unordered = trimmed.match(/^[-*•]\s+(.+)$/);
    if (ordered || unordered) {
      flushParagraph();
      if (!list || list.ordered !== Boolean(ordered)) {
        const start = Number(ordered?.[1] ?? 1);
        list = {
          kind: "list",
          ordered: Boolean(ordered),
          start: Number.isFinite(start) ? Math.max(1, Math.trunc(start)) : 1,
          items: [],
        };
        result.push(list);
      }
      list.items.push(inline(ordered ? ordered[2] : unordered![1]));
      continue;
    }
    list = undefined;
    paragraph.push(trimmed);
  }
  flushCode();
  flushParagraph();
  return result;
}
