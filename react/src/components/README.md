# UI-библиотека Local-Cortex

Публичные экспорты — `react/src/components/index.ts`:

```tsx
import {
  Button,
  Tabs,
  TabPanel,
  WindowShell,
  SidebarPanel,
  Select,
  FilePicker,
} from "../../components";
```

| Компонент                  | Назначение                      | Основной контракт                                                                           |
| -------------------------- | ------------------------------- | ------------------------------------------------------------------------------------------- |
| `Tabs` / `TabPanel`        | Навигация и связанная панель    | Controlled items/value/onChange, label, orientation, idPrefix; panel id/labelledBy/hidden   |
| `Button`                   | Обычное действие                | Native props/ref, `type`, `variant`, `size`, `fullWidth`, `className`                       |
| `WindowShell`              | Оболочка приложения или диалога | `title`, `titleId`, `open`, `onClose`, `onMinimize?`, `fullscreen`, `app`, `children`       |
| `SidebarPanel`             | Боковая панель с ярлычком       | `id`, `title`, `collapsed`, `onToggle`, `search?`, `actions?`, `children`, `variant`        |
| `Select`                   | Выбор с клавиатурой и popup     | Native select props: `value`, `onChange`, `disabled`, `option` children; `density="regular" | "compact"` |
| `FilePicker`               | Кнопка выбора файлов            | `buttonLabel`, `accept`, `multiple`, `disabled`, `onChange`                                 |
| `ToastStack` / `useToasts` | Уведомления                     | `useToasts()` возвращает `items`, `notify`, `dismiss`; stack получает `items`/`onDismiss`   |

Реализация каждого элемента находится в одноимённом `.tsx`, оформление —
в соседнем `*.module.css`. Общие поля оформлены в `Fields.module.css`,
rows/status badges/typography — в `../shared/*.module.css`, кнопки действий —
в `Button.module.css`. Controls хранит лишь CSS aliases для semantic anchors; ASR view navigation
использует Tabs (A04), обычные actions — Button. Глобально подключены только
`styles/tokens.css` и `styles/base.css`; legacy CSS React не импортирует. Изменения компонента
затрагивают всех его потребителей. Перед добавлением нового элемента проверьте
эту таблицу, экспортируйте его из `index.ts` и добавьте пример/контракт здесь.

## Окно

```tsx
<WindowShell
  title="ASR Studio"
  titleId="asr-title"
  open={open}
  fullscreen
  app
  onClose={close}
  onMinimize={minimize}
>
  <div>{/* Содержимое со стилями модуля вызывающего компонента */}</div>
</WindowShell>
```

`WindowShell` отвечает за заголовок, полноэкранную геометрию, backdrop и кнопки.
Он не запускает/останавливает задачи и не хранит данные приложения. Обработчики
закрытия/сворачивания и keyboard/focus policy принадлежат вызывающему компоненту.
`panelRef` позволяет подключить `useDialogKeyboard`. Настройки используют эту
же оболочку с close-only actions, своим tab navigation и content panel.
ASR/TTS используют fullscreen shell без drag, resize и переключения размера.

## Боковая панель

```tsx
<SidebarPanel
  id="history"
  title="История"
  collapsed={collapsed}
  onToggle={() => setCollapsed((value) => !value)}
  search={<input aria-label="Поиск в истории" />}
  actions={<Button onClick={refresh}>Обновить</Button>}
>
  {/* Список */}
</SidebarPanel>
```

Поиск расположен над действиями. Скрывается содержимое, ярлычок остаётся
доступным. `variant="main"` сохраняет основной sidebar layout и выводит handle
за пределы inert aside. Подключено к главному sidebar и истории ASR.

## Границы

`Sidebar.tsx` — композиция конкретного sidebar чата, а не универсальный UI
примитив; он не экспортируется из библиотечного `index.ts`. Модельные каталоги и settings panels остаются в `features/`: у них предметная
логика. Не переносите в UI-библиотеку API-запросы, работу с профилями и движками.

Проверки контрактов: `tests/frontend/react_sidebar_panel.test.mjs`,
`react_select_keyboard.test.mjs`, `react_dialog_keyboard.test.mjs`,
`react_window_shell.test.mjs`.

## Элементы действий и выбора

`Button` экспортируется через `components/index.ts`. Props: native button props,
`variant="primary|ghost|danger"`, `size="regular|compact|icon"`, `fullWidth`.
Native props/ref React19, aria/data, disabled, form/name/value передаются button.
Regular min44px, compact min32px, icon min36px square; mobile compact/icon min44px.
Feature className может дополнять layout. Busy/текст состояния принадлежат consumer.
По умолчанию `type="button"`; для отправки формы явно задайте `type="submit"`.
Оформление принадлежит Button.module.css и не использует legacy button-классы.
Внедрение обычных actions завершено в A03; tabs/menu/radio/selection controls
не подменяются action-кнопками. Пример:

```tsx
<Button variant="primary" type="submit" disabled={saving}>Сохранить</Button>
<Button size="compact" onClick={reset}>Сбросить</Button>
<Button size="icon" aria-label="Закрыть" onClick={close}>×</Button>
```

Проверки: `react_button.test.mjs`, `react_action_forms.test.mjs`; реальные формы
и действия также проверены Chrome с synthetic HTTP (см. A03 в аудите).
Checkbox и Switch внедрены и проверены в браузере на synthetic services (A02):
Checkbox — выбор элементов, обязательная оборачивающая label и native ref для
indeterminate; Switch — native input props, role=switch, внешняя или оборачивающая
label. checked/disabled/Space сохраняют native semantics; focus-visible оформлен
в module.css независимо от theme/checked shadow.
Tabs/TabPanel внедрены и проверены в settings, ASR results и Analytics (A04).

Tabs: controlled `items/value/onChange`, `label`, `idPrefix`, `orientation`
(horizontal по умолчанию, vertical для бокового списка). Item: стабильный `id`,
ReactNode `label`, `disabled`, `panelId`. Left/Right либо Up/Down, Home/End активируют
доступную вкладку и прокручивают только tablist. При отсутствующей/disabled выбранной
вкладке первая доступная остаётся в Tab-порядке без смены controlled value.

`TabPanel` принимает `id`, `labelledBy`, `hidden` и native div props; focusable
role=tabpanel связывается с id вкладки. Скрытые children сохраняются смонтированными.

```tsx
<Tabs label="Результаты" idPrefix="results-tab" value={view} onChange={setView}
  items={[{ id: "text", label: "Текст", panelId: "results-text" }]} />
<TabPanel id="results-text" labelledBy="results-tab-text" hidden={view !== "text"}>
  {/* Содержимое панели */}
</TabPanel>
```

Проверки `react_tabs.test.mjs`, ASR/analytics consumer tests и Chrome synthetic UI
описаны в A04. IdPrefix должен быть уникальным; без него используется React useId.

Select владеет стилями trigger и portal/listbox в `Select.module.css`; нужны общие
токены темы, feature CSS для базового отображения не требуется. Размер задаётся
через `density`: regular — минимум 44px, compact — 36px/13px (в контейнере уже 800px
минимум 44px для touch). ASR явно использует compact; идентификаторы host и
`data-asr-layout` не переключают стили Select. `className` остаётся явным override
trigger/native select. Динамические координаты popup вычисляет общий popupPosition;
padding/border/радиусы/состояния принадлежат CSS Module.
