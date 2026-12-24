# UI-библиотека Local-Cortex

Каталог публичного API: [`index.ts`](index.ts). Для поиска и новых потребителей
рекомендуется импорт из `components`; явный импорт из публичного leaf-модуля
тоже поддерживается, когда нужны узкие зависимости (в том числе в тестах):

```tsx
import { Button, Checkbox, Select, useToasts, ToastStack } from "../../components";
import type { ButtonProps, ToastTone } from "../../components";
// Поддерживаемая альтернатива:
import { Tabs, TabPanel } from "../../components/Tabs";
```

Внутри `components/` импортируйте соседей напрямую (`./Button`), а не через свой
`index.ts`: это исключает циклы через barrel. `Sidebar.tsx` — композиция чата,
не публичный примитив. Предметные панели, запросы API, профили и управление
движками остаются в `features/`.

## Каталог

| Экспорт        | Публичные типы                          | Контракт и значения по умолчанию                                                                                                                                                                 |
| -------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Button`       | `ButtonProps`                           | Native button props/ref; `variant`: `primary` \| `ghost` \| `danger` (default `ghost`), `size`: `regular` \| `compact` \| `icon` (default `regular`), `fullWidth=false`, `type="button"`.        |
| `Checkbox`     | `CheckboxProps`                         | Обязательный `label: ReactNode`; native input props/ref без `type`/`size`, type фиксирован `checkbox`. `className` относится к оборачивающей label.                                              |
| `Switch`       | `SwitchProps`                           | Native input props/ref без `type`/`role`; фиксированы `type="checkbox"`, `role="switch"`. `className` относится к input. Label задаёт вызывающий компонент.                                      |
| `Select`       | `SelectProps`                           | Native select attributes, `option`/`optgroup` children и `onChange`; `density`: `regular` \| `compact` (default `regular`). Внешнего ref API нет.                                                |
| `FilePicker`   | `FilePickerProps`                       | Обязательный `buttonLabel`; остальные native input attributes без `type` относятся к скрытому file input, включая `accept`, `multiple`, `disabled`, `onChange`. Внешнего input ref API нет.      |
| `Tabs`         | `TabsProps`, `TabItem`                  | Controlled `items`, `value`, `onChange(value)`; обязательный `label`, опциональные `idPrefix`, `className`, `orientation`: `horizontal` \| `vertical` (default `horizontal`).                    |
| `TabPanel`     | `TabPanelProps`                         | Обязательные `id`, `labelledBy`, `children`; native div attributes, включая `hidden`; role фиксирован `tabpanel`, `tabIndex=0`.                                                                  |
| `WindowShell`  | `WindowShellProps`                      | Обязательные `title`, `titleId`, `onClose`, `children`; `open=true`, `fullscreen=false`, `app=false`; опциональные `eyebrow`, `windowKind`, `backdropId`, `className`, `panelRef`, `onMinimize`. |
| `SidebarPanel` | `SidebarPanelProps`                     | Controlled `collapsed`/`onToggle`; обязательные `id`, `title`; `search`, `actions`, children и native HTMLElement attributes; `variant`: `main` \| `tool` (default `tool`).                      |
| `ToastStack`   | `ToastStackProps`, `Toast`, `ToastTone` | Обязательные `items: Toast[]`, `onDismiss(id)`; polite live region и кнопки закрытия.                                                                                                            |
| `useToasts`    | `ToastsController`                      | Возвращает `items`, `notify(message, tone?)`, `dismiss(id)`; default tone `info`.                                                                                                                |

`ToastTone` — `info` / `success` / `warning` / `error`. `Toast` содержит
`id: number`, `message: string`, `tone: ToastTone`, `title: string`.
`ToastsController` содержит `items: Toast[]`, `notify(message: string, tone?: ToastTone): void`
и `dismiss(id: number): void`. Каждый компонентный `*Props` в таблице
экспортируется из публичного index; `TabItem` содержит `id: string`,
`label: ReactNode`, `disabled?: boolean`, `panelId?: string`.

## Действия и поля

`Button` передаёт native props/ref React 19, включая `disabled`, aria/data,
`form`, `name`, `value`. Для отправки формы явно задайте `type="submit"`.
Busy state и текст статуса задаёт потребитель. Размеры: regular минимум 44px,
compact 32px, icon 36px square; mobile compact/icon минимум 44px.

```tsx
<Button type="submit" variant="primary" disabled={saving}>Сохранить</Button>
<Button size="compact" onClick={reset}>Сбросить</Button>
<Button size="icon" aria-label="Закрыть" onClick={close}>×</Button>
```

`Checkbox` и `Switch` сохраняют native checked/disabled/Space и могут быть
controlled (`checked` + `onChange`) или uncontrolled (`defaultChecked`).
Checkbox сам оборачивает input в label; его native ref позволяет выставить
`indeterminate`. Switch требует внешнюю label с `htmlFor`/`id`, оборачивающую
label или доступное имя через aria. Уникальность id обеспечивает потребитель.

```tsx
<Checkbox label="Выбрать пример" checked={selected}
  onChange={(event) => setSelected(event.currentTarget.checked)} />
<label>
  <Switch defaultChecked /> Показывать подсказки
</label>
```

Select использует скрытый native select, видимый combobox trigger и portal
listbox. Рекомендуется controlled `value` + `onChange`; native `defaultValue`
также задаёт начальное uncontrolled значение. Передача native attributes не
означает поддержку произвольного native режима: popup предназначен для выбора
одного значения, не для multi-select/listbox через `multiple`/`size`.
`onChange` получает React `ChangeEvent<HTMLSelectElement>` от native change
события; значение читайте из `event.currentTarget.value` в обработчике.

Задайте доступное имя через label, `aria-label` или `aria-labelledby`.
Стрелки/Home/End открывают popup и перемещают активный вариант, Enter/Space
подтверждают; поиск по префиксу пропускает disabled options. Escape закрывает
popup и возвращает фокус trigger, Tab закрывает его с обычным переходом фокуса.
Hidden options исключаются, disabled optgroup учитывается, `data-help` у option
даёт дополнительную подсказку. Regular минимум 44px; compact 36px/13px,
при ширине query-контейнера до 799px минимум 44px. `className` добавляется trigger и native select.

```tsx
<label>
  <span>Формат примера</span>
  <Select value={format} onChange={(event) => setFormat(event.currentTarget.value)}>
    <option value="text">Текст</option>
    <option value="json">JSON</option>
  </Select>
</label>
<FilePicker buttonLabel="Выбрать пример" accept=".txt" multiple
  onChange={(event) => handleFiles(Array.from(event.currentTarget.files ?? []))} />
```

FilePicker открывает chooser через Button, показывает имя выбранного файла или
количество файлов в polite region и передаёт исходный selection change event.
Отмена chooser и повторный выбор того же файла следуют native поведению;
сброс input после callback не гарантируется. `className` и прочие input props
передаются скрытому input, не видимой кнопке или оболочке.

## Вкладки

Tabs управляется вызывающим компонентом. Стрелки по orientation, Home/End
активируют доступную вкладку и прокручивают только tablist. Если `value`
отсутствует среди доступных items, первая доступная остаётся в Tab-порядке
без изменения controlled value. `TabPanel hidden` сохраняет children смонтированными.

```tsx
<Tabs label="Результаты примера" idPrefix="example-results-tab"
  value={view} onChange={setView}
  items={[{ id: "text", label: "Текст", panelId: "example-results-text" }]} />
<TabPanel id="example-results-text" labelledBy="example-results-tab-text"
  hidden={view !== "text"}>
  Содержимое примера
</TabPanel>
```

`TabItem.id` должен быть стабильным и уникальным внутри списка. `idPrefix`
должен быть уникальным в документе; без него используется React `useId`.
Для связанных панелей удобнее задать prefix явно. `panelId` и panel `id`,
а также `labelledBy` и `${idPrefix}-${item.id}` должны совпадать.

## Окна и боковые панели

```tsx
<WindowShell title="Пример" titleId="example-window-title" open={open}
  fullscreen app onClose={close} onMinimize={minimize} panelRef={panelRef}>
  <div>Содержимое примера</div>
</WindowShell>
<SidebarPanel id="example-history" title="История примеров"
  collapsed={collapsed} onToggle={() => setCollapsed((value) => !value)}
  search={<input aria-label="Поиск примера" />}
  actions={<Button onClick={refresh}>Обновить</Button>}>
  <p>Список примеров</p>
</SidebarPanel>
```

WindowShell задаёт заголовок, backdrop, fullscreen geometry и действия.
`open=false` скрывает оболочку, сохраняя children. При `app=false` это modal
presentation (`aria-modal=true`), клик по самому backdrop вызывает `onClose`.
При `app=true` backdrop не закрывает окно, `aria-modal=false`. Кнопка свернуть
появляется только при `onMinimize`. `titleId` и опциональный `backdropId` должны
быть уникальными в документе. Focus trapping, Escape, начальный/возвращаемый
фокус подключает вызывающий компонент, например через `useDialogKeyboard`
и `panelRef`. Закрытие/сворачивание само по себе не отменяет задачи; данные и
lifecycle приложения принадлежат потребителю. Shell не реализует drag/resize.

SidebarPanel не хранит collapsed state. В `variant="tool"` содержимое получает
`hidden` и `inert`, а handle остаётся доступным; поиск расположен над actions.
В `variant="main"` handle вынесен за aside, children выводятся напрямую;
скрытие, inert и layout aside при collapse обеспечивает вызывающий компонент.
`id` должен быть уникальным: handle связывается с aside через `aria-controls`.

## Уведомления

```tsx
function ExampleNotice() {
  const { items, notify, dismiss } = useToasts();
  return (
    <>
      <Button onClick={() => notify("Пример сохранён", "success")}>Показать</Button>
      <ToastStack items={items} onDismiss={dismiss} />
    </>
  );
}
```

Hook показывает максимум два последних уведомления. Пустое сообщение игнорируется;
повтор последнего сочетания tone/message подавляется на 8 секунд. Автозакрытие:
info/success 2800ms, warning 3400ms, error 4200ms. Timers очищаются при unmount.
ToastStack сам не управляет временем и состоянием: его можно использовать с
собственными `Toast[]` и dismiss handler. Заголовки hook выбирает по tone.

## Стили и проверки

Оформление принадлежит соседним CSS Modules. Общие поля находятся в
`Fields.module.css`, rows/status/typography — в `../shared/*.module.css`.
Разрешены явные CSS Module imports для layout (включая существующие
Fields/WindowShell modules); используйте module mappings вместо глобальных
class strings. `className` дополняет обозначенный выше элемент, не заменяя
семантику примитива. Глобально подключаются `styles/tokens.css` и `styles/base.css`,
legacy CSS не импортируется. Popup coordinates — вычисляемые inline styles.
Не добавляйте несуществующие универсальные `size` или ref props.

Bounded contracts: `tests/frontend/react_button.test.mjs`,
`react_selection_controls.test.mjs`, `react_tabs.test.mjs`,
`react_select_keyboard.test.mjs`, `react_sidebar_panel.test.mjs`,
`react_window_shell.test.mjs`, `react_dialog_keyboard.test.mjs`.
Они проверяют отдельные контракты с ограниченными harness/mocks.
A09 browser fixtures (`tests/browser/controls.test.mjs`, `application.test.mjs`)
используют настоящие React primitives/CSS и App с synthetic HTTP:
`npm run test:react:browser`. Это выбранные integration сценарии, а не
подтверждение всех комбинаций props, live engines или полной доступности UI.
Границы и запуск: [A09](../../../docs/memory/react-structure-audit.md#a09--завершено-2026-12-24),
[TESTING](../../../docs/TESTING.md#react-browser-integration-a09).
При добавлении публичного API обновите index, эту таблицу, примеры и связанные
контракты; затронутые маршруты памяти ведёт `docs/memory/feature-map.json`.

## Первая группа потребителей Button — R2

WindowShell, FilePicker и Analytics используют Button. Loading prop не добавлен:
потребитель задаёт `disabled={pending}`, при необходимости `aria-busy={pending}` и
текст состояния. Для асинхронных мутаций потребитель также защищает саму операцию
от повторного запуска; Button не владеет task/request lifecycle. Закрытие окна
не считается submit или отменой фоновой задачи.

`tests/browser/button_consumers.test.mjs` проверяет реальные оболочку/chooser и
App Analytics: действия внутри формы не submit, keyboard/ref/focus, disabled,
pending, размеры regular/compact/icon и одиночные refresh/reset запросы.
Все случаи запускаются общей командой `npm run test:react:browser`.

## Selection compatibility — R3

React Checkbox остаётся нативным квадратным input с indeterminate/select-all;
Switch — boolean preference с собственной module-геометрией. Checked, label,
Space, disabled fieldset и focus-visible проверяются реальным браузером.
При временном native disabled во время сохранения фокус может уйти; автоматическое
восстановление — отдельная политика потребителя, а не обещание примитива.

Legacy fallback использует отдельный `frontend/css/components/selection.css`:
только `body[data-legacy-ui] .legacy-switch`. Model export не получает этот класс,
его checkbox остаётся нативным. React этот stylesheet не импортирует.

## Навигация и потребители Tabs — R4

`tests/browser/tabs.test.mjs` проверяет длинные horizontal/vertical списки, связи
панелей, один keyboard entry, disabled/removal/all-disabled и отсутствие неявного
изменения controlled value. Arrow/Home/End прокручивают только tablist, не внешний
контейнер; panel draft сохраняется при переключениях и refresh. Tabs внутри формы
не вызывают submit.

`tests/browser/tab_consumers.test.mjs` проверяет реальные Settings/Analytics/ASR:
keyboard/focus/ids, сохранение выбора при filter/refresh/resize и DOM draft при
minimize/reopen. Это scoped browser contracts с synthetic HTTP, не гарантия всех
вариантов screen reader/RTL или полного runtime parity. Автоматический выбор
нового value при удалении/disable — политика потребителя; Tabs лишь оставляет
первую доступную вкладку в Tab-порядке, если она существует.

## Popup и оболочки — R5

`tests/browser/select.test.mjs` закрепляет portal/focus/disabled/list scroll и
динамическую геометрию, включая actual Settings. Escape/выбор возвращает фокус
trigger; Tab/outside не возвращает его принудительно. Статические стили принадлежат
Select.module.css; position/viewport bounds вычисляются popupPosition.

`tests/browser/shells.test.mjs` проверяет slot order/hidden/inert tool sidebar,
main edge handle desktop и consumer opener/inert mobile, modal/app fullscreen и
controlled minimize/reopen. Main visibility и keyboard/task lifetime не переносятся
в presentation shell. SidebarPanel явно переиспользует Sidebar.module.css для main
handle, WindowShell — SettingsPanel.module.css для modal presentation. Глобальны
только tokens/base; unscoped sentinels не получают module-оформление. Это bounded
browser contracts с synthetic HTTP, не полный engine/visual parity.
