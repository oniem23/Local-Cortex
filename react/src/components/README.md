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

Реализация каждого элемента находится в одноимённом `.tsx`; общие стили пока
в `react/src/styles.css` и импортируемых shared CSS. Изменения компонента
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
  <div className="react-tool-body">{/* Содержимое */}</div>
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
