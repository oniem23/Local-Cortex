import typography from "../../shared/Typography.module.css";
import type { RagAudit } from "./ragTypes";
export function RagAuditPanel({ audit }: { audit: RagAudit }) {
  const groups: [string, string[] | undefined][] = [
    ["Повторяющийся шаблонный текст", audit.boilerplate_sources],
    ["Большие источники", audit.oversized_sources],
    ["Нет заголовков", audit.missing_heading_sources],
    ["Возможно устаревшие источники", audit.stale_sources],
    ["Возможные противоречия", audit.potential_conflict_sources],
    ["Подозрительные инструкции в источниках", audit.suspicious_instruction_sources],
  ];
  const duplicates: [string, string[][] | undefined][] = [
    ["Точные дубликаты", audit.exact_duplicate_groups],
    ["Похожие источники", audit.near_duplicate_pairs],
  ];
  return (
    <section>
      <h4>Качество источников</h4>
      <p>
        Источников: {audit.source_count || 0}; доля дубликатов и шаблонного текста:{" "}
        {Math.round((audit.duplicate_ratio || 0) * 100)}%.
      </p>
      <p className={typography["subtle"]}>Это предварительный отчёт. Источники не изменены.</p>
      {duplicates.map(([label, values]) => (
        <details key={label}>
          <summary>
            {label} ({values?.length || 0})
          </summary>
          {values?.map((group, index) => (
            <p key={index}>{group.join(" • ")}</p>
          ))}
        </details>
      ))}
      {groups.map(([label, values]) => (
        <details key={label}>
          <summary>
            {label} ({values?.length || 0})
          </summary>
          {values?.map((value) => (
            <p key={value}>{value}</p>
          ))}
        </details>
      ))}
    </section>
  );
}
