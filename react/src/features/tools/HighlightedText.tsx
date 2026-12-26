export function HighlightedText({ text, query }: { text: string; query: string }) {
  if (!query.trim()) return <>{text}</>;
  const parts: { text: string; match: boolean }[] = [],
    search = query.toLowerCase(),
    value = text.toLowerCase();
  let start = 0;
  while (start < text.length) {
    const index = value.indexOf(search, start);
    if (index < 0) {
      parts.push({ text: text.slice(start), match: false });
      break;
    }
    if (index > start) parts.push({ text: text.slice(start, index), match: false });
    parts.push({ text: text.slice(index, index + search.length), match: true });
    start = index + search.length;
  }
  return (
    <>
      {parts.map((part, index) => (part.match ? <mark key={index}>{part.text}</mark> : part.text))}
    </>
  );
}
