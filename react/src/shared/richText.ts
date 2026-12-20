import { formatRichMessage as formatLegacyMessage } from "../../../frontend/js/markdown.mjs";
import styles from "./RichText.module.css";

/** The formatter escapes user input; only its generated class attributes are remapped. */
export function formatRichMessage(
  value: string,
  options?: { registerCodeBlock?: (code: string) => number },
): string {
  return formatLegacyMessage(value, options).replace(/class="([^"]*)"/g, (_, classes: string) => {
    const scoped = classes
      .split(/\s+/)
      .map((name) => styles[name])
      .filter(Boolean);
    return scoped.length ? `class="${scoped.join(" ")}"` : "";
  });
}
