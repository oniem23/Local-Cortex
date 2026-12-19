function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
function useful(value: unknown) {
  return (
    value != null &&
    ![
      "",
      "none",
      "n/a",
      "not specified",
      "не указано",
      "не зафиксировано",
      "requires clarification",
      "no specific agreement found",
    ].includes(String(value).trim().toLowerCase())
  );
}
function text(value: unknown): string {
  if (typeof value === "string" || typeof value === "number") return String(value);
  return JSON.stringify(value);
}
function section(title: string, value: unknown, tasks = false) {
  const values = Array.isArray(value) ? value : useful(value) ? [value] : [];
  const lines = values.flatMap((item) => {
    if (typeof item === "string") return useful(item) ? [`- ${item}`] : [];
    const data = object(item),
      name = data.task || data.title || data.name || data.text || data.value;
    if (!useful(name)) return [];
    const details: [string, unknown][] = [
      ["Контекст", data.context || data.details || data.description || data.evidence],
      ["Ответственный", data.responsible || data.owner],
      ["Статус", data.status],
      ["Срок", data.deadline],
    ];
    return [
      `- ${text(name)}`,
      ...details
        .filter(([, entry]) => useful(entry))
        .map(([label, entry]) =>
          tasks ? `  ${label}: ${text(entry)}` : `  ${label}: ${text(entry)}`,
        ),
    ];
  });
  return lines.length ? `## ${title}\n${lines.join("\n")}` : "";
}
export function formatAsrStructured(value: unknown, tasksOnly = false) {
  const data = object(value);
  const parts: string[] = [];
  if (!tasksOnly) {
    if (useful(data.topic || data.theme)) parts.push(`## Тема\n${text(data.topic || data.theme)}`);
    if (useful(data.summary)) parts.push(`## Суть\n${text(data.summary)}`);
  }
  const sections: [string, unknown, boolean?][] = [
    ["Задачи", data.tasks, true],
    ["Предложения / варианты", data.proposals || data.solutions],
    ["Подтверждённые решения", data.decisions],
    ["Риски", data.risks],
    ["Открытые вопросы", data.open_questions],
    ["Следующие действия", data.next_steps],
  ];
  if (!tasksOnly)
    sections.push(
      ["Договорённости", data.agreements],
      ["Ответственные", data.owners || data.responsible],
      ["Сроки", data.deadlines || data.schedules],
    );
  return [...parts, ...sections.map(([title, values, tasks]) => section(title, values, tasks))]
    .filter(Boolean)
    .join("\n\n");
}
