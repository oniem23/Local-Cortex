# UI-библиотека Local-Cortex

Единая точка импорта — `react/src/components/index.ts`:

```tsx
import { WindowShell, SidebarPanel, Select, FilePicker } from "../../components";
```

| Компонент                  | Назначение                      | Основной контракт                                                                         |
| -------------------------- | ------------------------------- | ----------------------------------------------------------------------------------------- |
| `WindowShell`              | Оболочка приложения или диалога | `title`, `titleId`, `open`, `onClose`, `onMinimize?`, `fullscreen`, `app`, `children`     |
| `SidebarPanel`             | Боковая панель с ярлычком       | `id`, `title`, `collapsed`, `onToggle`, `search?`, `actions?`, `children`, `variant`      |
| `Select`                   | Выбор с клавиатурой и popup     | Native select props: `value`, `onChange`, `disabled`, `option` children                   |
| `FilePicker`               | Кнопка выбора файлов            | `buttonLabel`, `accept`, `multiple`, `disabled`, `onChange`                               |
| `ToastStack` / `useToasts` | Уведомления                     | `useToasts()` возвращает `items`, `notify`, `dismiss`; stack получает `items`/`onDismiss` |

Реализация каждого элемента находится в одноимённом `.tsx`, оформление —
в соседнем `*.module.css`. Общие поля оформлены в `Fields.module.css`, временно
общие стили native actions и typography — в `../shared/*.module.css` (замена
всех потребителей на Button относится к A03). Глобально подключены только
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
  actions={<button>Обновить</button>}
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


## Новые элементы (внедрение продолжается)

`Button` экспортируется через `components/index.ts`. Props: native button props,
`variant="primary|ghost|danger"`, `size="regular|compact"`, `fullWidth`.
По умолчанию `type="button"`; для отправки формы явно задайте `type="submit"`.
Оформление принадлежит Button.module.css и не использует legacy button-классы.
Checkbox и Switch внедрены и проверены в браузере на synthetic services (A02):
Checkbox — выбор элементов, обязательная оборачивающая label и native ref для
indeterminate; Switch — native input props, role=switch, внешняя или оборачивающая
label. checked/disabled/Space сохраняют native semantics; focus-visible оформлен
в module.css независимо от theme/checked shadow.
Tabs также экспортирован; его внедрение и браузерная проверка относятся к A04.

Tabs: controlled `items/value/onChange`, `label`, `idPrefix`; item поддерживает
`disabled` и `panelId`. Стрелки/Home/End активируют доступную вкладку; если
текущий value отсутствует или disabled, первая доступная остаётся Tab-entry.
Содержимое panel и его aria-labelledby задаёт потребитель. Direct contracts:
`react_tabs.test.mjs`, `react_button.test.mjs`, `react_selection_controls.test.mjs`.

Select теперь владеет Select.module.css: trigger/menu/options, темы и responsive overrides. Динамические координаты portal остаются inline; feature-контейнеры пока заданы через :global.

WindowShell: fullscreen geometry принадлежит WindowShell.module.css; inline geometry удалена. Остальной каскад оболочки пока мигрирует.
