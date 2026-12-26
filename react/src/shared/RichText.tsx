import { Fragment } from "react";
import { copyText } from "./clipboard";
import { parseRichText, type RichInline } from "./markdown";
import styles from "./RichText.module.css";
function Inline({ content }: { content: RichInline[] }) {
  return content.map((part, index) => {
    switch (part.kind) {
      case "strong":
        return <strong key={index}>{part.text}</strong>;
      case "code":
        return <code key={index}>{part.text}</code>;
      case "link":
        return (
          <a key={index} href={part.href} target="_blank" rel="noopener noreferrer">
            {part.text}
          </a>
        );
      default:
        return <Fragment key={index}>{part.text}</Fragment>;
    }
  });
}
export function RichText({ text, onCopyError }: { text: string; onCopyError: () => void }) {
  return parseRichText(text).map((block, index) => {
    switch (block.kind) {
      case "paragraph":
        return (
          <p key={index} className={styles["message-md-paragraph"]}>
            {block.lines.map((line, i) => (
              <Fragment key={i}>
                {i > 0 && <br />}
                <Inline content={line} />
              </Fragment>
            ))}
          </p>
        );
      case "heading":
        return (
          <div
            key={index}
            className={
              styles["message-md-heading"] + " " + styles[`message-md-heading--${block.level}`]
            }
          >
            <Inline content={block.content} />
          </div>
        );
      case "list": {
        const Tag = block.ordered ? "ol" : "ul";
        return (
          <Tag
            key={index}
            start={block.ordered && block.start > 1 ? block.start : undefined}
            className={[
              styles["message-md-list"],
              styles[block.ordered ? "message-md-list--ordered" : "message-md-list--unordered"],
            ]
              .filter(Boolean)
              .join(" ")}
          >
            {block.items.map((item, i) => (
              <li key={i}>
                <Inline content={item} />
              </li>
            ))}
          </Tag>
        );
      }
      case "code":
        return (
          <div key={index} className={styles["message-md-codeblock"]}>
            <div className={styles["message-md-codeblock__toolbar"]}>
              <span className={styles["message-md-codeblock__lang"]}>{block.language}</span>
              <button
                type="button"
                className={styles["message-md-codeblock__copy"]}
                onClick={() => void copyText(block.text).catch(() => onCopyError())}
              >
                Копировать код
              </button>
            </div>
            <pre className={styles["message-md-codeblock__pre"]}>
              <code>{block.text}</code>
            </pre>
          </div>
        );
    }
  });
}
