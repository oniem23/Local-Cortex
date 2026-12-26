import { Tabs, TabPanel } from "../../components/Tabs";
import typography from "./../../shared/Typography.module.css";
import controls from "../../shared/Controls.module.css";
import analyticsStyles from "./AnalyticsSettings.module.css";
import fields from "../../components/Fields.module.css";
import settingsGroup from "./SettingsGroup.module.css";
import { Button } from "../../components/Button";
import { Select } from "../../components/Select";
import { useEffect, useId, useState } from "react";
import { errorMessage, request } from "../../shared/api";
interface UsageRow {
  [key: string]: string | number | null;
}
interface Usage {
  totals?: UsageRow;
  by_model?: UsageRow[];
  by_tool?: UsageRow[];
  by_date?: UsageRow[];
  by_profile?: UsageRow[];
  tracked_since?: string;
}
interface AnalyticsSettingsProps {
  profiles: { id: number; name: string }[];
}
const metrics: [string, string][] = [
  ["requests", "Вызовы"],
  ["input_tokens", "Входные токены"],
  ["output_tokens", "Выходные токены"],
  ["total_tokens", "Всего токенов"],
  ["cached_tokens", "Кэш"],
  ["thinking_tokens", "Thinking"],
];
export function AnalyticsSettings({ profiles }: AnalyticsSettingsProps) {
  const tabsId = useId();
  const [vertical, setVertical] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(min-width: 701px)").matches,
  );
  useEffect(() => {
    if (typeof window === "undefined") return;
    const media = window.matchMedia("(min-width: 701px)");
    const update = () => setVertical(media.matches);
    media.addEventListener("change", update);
    update();
    return () => media.removeEventListener("change", update);
  }, []);
  const [profile, setProfile] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [usage, setUsage] = useState<Usage>({});
  const [status, setStatus] = useState("");
  const [view, setView] = useState("models");
  useEffect(() => {
    setUsage({});
    if (from && to && from > to) {
      setStatus("Начальная дата должна быть не позже конечной.");
      return;
    }
    const controller = new AbortController();
    const query = new URLSearchParams();
    if (profile) query.set("profile_id", profile);
    if (from) query.set("date_from", from);
    if (to) query.set("date_to", to);
    setStatus("Загрузка аналитики…");
    void request<Usage>(`/analytics/usage?${query}`, { signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return;
        setUsage(data);
        setStatus(
          data.tracked_since
            ? `Учёт с ${new Date(data.tracked_since).toLocaleString("ru-RU")}.`
            : "Аналитика обновлена.",
        );
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setStatus(errorMessage(error));
      });
    return () => controller.abort();
  }, [profile, from, to, refresh]);
  const format = (value: string | number | null | undefined) =>
    value == null
      ? "Нет данных"
      : typeof value === "number"
        ? value.toLocaleString("ru-RU")
        : value;
  const groups = [
    { id: "models", title: "Модели", rows: usage.by_model, key: "model" },
    { id: "tools", title: "Инструменты", rows: usage.by_tool, key: "tool" },
    { id: "dates", title: "Даты (UTC)", rows: usage.by_date, key: "date" },
    { id: "profiles", title: "Профили", rows: usage.by_profile, key: "profile_name" },
  ];
  const dateLabel = (value: string) => value.split("-").reverse().join(".");
  const period =
    !from && !to
      ? "За весь период"
      : from && to
        ? `С ${dateLabel(from)} по ${dateLabel(to)} (UTC)`
        : from
          ? `С ${dateLabel(from)} (UTC)`
          : `По ${dateLabel(to)} (UTC)`;
  return (
    <section className={[settingsGroup["settings-group"]].join(" ")}>
      <div className={[settingsGroup["settings-group__header"]].join(" ")}>
        <div>
          <p className={[typography["eyebrow"]].join(" ")}>Использование моделей</p>
          <h4>Токены</h4>
        </div>
        <Button onClick={() => setRefresh((value) => value + 1)}>Обновить</Button>
      </div>
      <div className={[analyticsStyles["analytics-filters"]].join(" ")}>
        <label className={[fields["field"]].join(" ")}>
          <span className={[fields["field__label"]].join(" ")}>Область</span>
          <Select
            className={[fields["field__control"]].join(" ")}
            value={profile}
            onChange={(event) => setProfile(event.target.value)}
          >
            <option value="">Всё приложение</option>
            {profiles.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </Select>
        </label>
        <label className={[fields["field"]].join(" ")}>
          <span className={[fields["field__label"]].join(" ")}>С даты</span>
          <input
            type="date"
            className={[fields["field__control"]].join(" ")}
            value={from}
            onChange={(event) => setFrom(event.target.value)}
          />
        </label>
        <label className={[fields["field"]].join(" ")}>
          <span className={[fields["field__label"]].join(" ")}>По дату</span>
          <input
            type="date"
            className={[fields["field__control"]].join(" ")}
            value={to}
            onChange={(event) => setTo(event.target.value)}
          />
        </label>
      </div>
      <div data-control="button-row" className={[controls["button-row"]].join(" ")}>
        <Button
          disabled={!profile && !from && !to}
          onClick={() => {
            setProfile("");
            setFrom("");
            setTo("");
          }}
        >
          Сбросить фильтры
        </Button>
      </div>
      <p className={[typography["inline-status"]].join(" ")} role="status">
        {status}
      </p>
      <p className={typography["subtle"]}>
        Вызовов: {format(usage.totals?.requests)}. С данными:{" "}
        {format(usage.totals?.reported_requests)}; без счётчика:{" "}
        {format(usage.totals?.unreported_requests)}.
      </p>
      <div className={[analyticsStyles["analytics-metrics"]].join(" ")}>
        {metrics.map(([key, title]) => (
          <div className={[analyticsStyles["analytics-metric"]].join(" ")} key={key}>
            <span>{title}</span>
            <strong>{format(usage.totals?.[key])}</strong>
          </div>
        ))}
      </div>
      <p className={[typography["subtle"]].join(" ")}>
        Показываются данные, сообщённые движком. Кэш входит во входные токены, thinking может
        входить в выходные; они не прибавляются повторно.
      </p>
      <div className={[analyticsStyles["analytics-report-heading"]].join(" ")}>
        <h4 id="analytics-report-title">Детализация</h4>
        <span className={[typography["subtle"]].join(" ")}>{period}</span>
      </div>
      <div className={[analyticsStyles["analytics-explorer"]].join(" ")}>
        <Tabs
          className={analyticsStyles["analytics-view-nav"]}
          label="Разделы аналитики"
          idPrefix={`${tabsId}-tab`}
          orientation={vertical ? "vertical" : "horizontal"}
          value={view}
          onChange={setView}
          items={[...groups, { id: "all", title: "Все разделы", rows: undefined, key: "" }].map(
            (group) => ({
              id: group.id,
              panelId: `${tabsId}-report`,
              label: (
                <>
                  <span>{group.title}</span>
                  {group.rows && (
                    <span className={analyticsStyles["analytics-view-count"]}>
                      {group.rows.length}
                    </span>
                  )}
                </>
              ),
            }),
          )}
        />
        <TabPanel
          className={analyticsStyles["analytics-report-panel"]}
          id={`${tabsId}-report`}
          labelledBy={`${tabsId}-tab-${view}`}
          key={view}
        >
          {groups
            .filter((group) => view === "all" || group.id === view)
            .map((group) => (
              <section
                className={[analyticsStyles["analytics-breakdown"]].join(" ")}
                key={group.id}
              >
                <div className={[analyticsStyles["analytics-breakdown-heading"]].join(" ")}>
                  <h5>{group.title}</h5>
                  <span className={[typography["subtle"]].join(" ")}>
                    Записей: {group.rows?.length ?? 0}
                  </span>
                </div>
                {group.rows?.length ? (
                  <div
                    className={analyticsStyles["analytics-table-wrap"]}
                    tabIndex={0}
                    role="region"
                    aria-label={`Таблица: ${group.title}`}
                  >
                    <table className={[analyticsStyles["analytics-table"]].join(" ")}>
                      <thead>
                        <tr>
                          <th scope="col">Название</th>
                          {metrics.map(([key, title]) => (
                            <th scope="col" key={key}>
                              {title}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {group.rows.map((row, index) => (
                          <tr key={index}>
                            <th scope="row">{format(row[group.key])}</th>
                            {metrics.map(([key]) => (
                              <td key={key}>{format(row[key])}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p
                    className={[typography["subtle"], analyticsStyles["analytics-empty"]].join(" ")}
                  >
                    За выбранный период данных нет.
                  </p>
                )}
              </section>
            ))}
        </TabPanel>
      </div>
    </section>
  );
}
