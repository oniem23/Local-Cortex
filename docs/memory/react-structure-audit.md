# Аудит структуры React и план работ

Дата: 2026-12-19. Ветка: `feature/react-frontend`, базовый коммит: `e12d63b`.
Область: стили, разделение компонентов, библиотека элементов и границы legacy.
Это статический аудит и очередь работ для последующего выбора пользователем.
Пользователь разрешил реализацию всех A01–A10 по приоритету и удаление заменённого legacy; пакеты ниже задают границы этапов. Проверка реальных движков и полный
визуальный аудит всех экранов в этот срез не входят.

## Текущий порядок исполнения

A01–A10 завершены. Пользователь начал R-пакеты с R1 (2026-12-24).
R0 не запускался отдельным повторным переносом: принятие primitives, потребителей
и contracts подтверждено A01–A10. Подтверждённый структурный объём R1–R9
завершён; runtime-пробелы перечислены в матрице миграции. Решение A08 о
сохранении fallback отменено пользователем: 2026-12-26 `frontend/` удалён после
устранения найденных различий аналитики и ASR update-check. Текущий контракт и
проверки — в [карте миграции](react-migration.md) и [TESTING.md](../TESTING.md).
Разделы ниже сохраняют датированную историю, включая прежние решения о fallback.

## Остаток legacy — прямые React dependencies устранены, 2026-12-25

Последующая сверка подтвердила четыре прямых импорта pure JS helpers из frontend,
а не четыре отсутствующих React экрана. Они заменены typed shared TS modules:
`chatModelCatalog.ts`, `ollamaInstall.ts`, `runtimeDiagnostics.ts`, `markdown.ts`.
`RichText.tsx` выводит текст/списки/код/разрешённые ссылки через React и владеет
scoped CSS и copy callbacks; Chat/RAG больше не используют HTML injection.
Удалены HTML adapter `richText.ts` и broad `*.mjs` declaration `markdown.d.ts`.
Entry boundary теперь запрещает любой local import вне React sources.

23 focused tests прошли (helpers/security/render/copy/boundary/RAG lifecycle).
Legacy helpers и controllers остаются для fallback и существующих legacy tests;
историческая таблица A08 ниже описывает состояние до этого follow-up.
Action/preference сверка и ограничения parity — в текущем начале react-migration.md.

## A01 — завершено, 2026-12-20

React больше не импортирует `frontend/css/style.css`; глобальный React stylesheet
`react/src/styles.css` удалён. Глобально остались только tokens/theme variables
и document/reset в `react/src/styles/{tokens,base}.css`. Статическое оформление
чатов, settings, каталогов, ASR/TTS, OCR/RAG, popup, sidebar и UI primitives
принадлежит 44 CSS Modules рядом с владельцами. Общие native actions/typography
и поля имеют собственные modules; это не завершение замены всех кнопок (A03).
Динамические popup/progress styles сохранены как вычисленные значения.
Shared richText adapter переводит классы HTML из чистого Markdown formatter
в module exports для чата и RAG; escaping и code-copy registration сохранены.
Оформление заголовков, списков, code toolbar и code blocks проверено отдельно.

Удалены зависимости модулей от legacy class names: общие классы импортируются
через `@value`, контейнерный контекст обозначен data attributes/host IDs.
Исправлены несуществующие ссылки на классы, сломанная specificity fullscreen
и локально хешировавшиеся host ID selectors; удалены мёртвые контекстные правила
и неиспользуемые animation definitions. Legacy CSS остаётся для отдельного fallback.

Проверки: TypeScript/Vite build; 144 React tests, включая компиляцию реальных
CSS Modules, сверку JSX class references и запрет legacy/global stylesheet imports.
Браузер: настоящий headless Chrome с synthetic HTTP services, light/dark,
1200×900 и 390×900; чат + 8 вкладок settings, Select keyboard/Escape/outside/focus,
ASR/TTS fullscreen/minimize/dock restore/close и sidebar toggle;
дополнительно 12 layout-сценариев OCR/RAG/context export (включая viewport подложки)
и 4 сценария Markdown/code blocks в тех же темах/размерах.
Полноэкранная геометрия ASR/TTS — 0/0/viewport width/height во всех 8 комбинациях.
Браузерные проверки не подтверждают API реальных движков, генерацию или ASR/TTS.
Все A02–A10 и R-пакеты этой отметкой не закрываются.

## A02 — завершено, 2026-12-20

Множественный выбор моделей использует native Checkbox, boolean preferences —
Switch с native checkbox input и role=switch. В React не осталось прямых native
checkbox consumers вне этих двух компонентов. Checkbox сохраняет native ref для
select-all indeterminate; label, checked и disabled передаются через native input.
Общее глобальное оформление всех checkbox как switch удалено в предыдущем этапе.

Для обоих компонентов задана явная module-owned focus-visible рамка 2px/offset3px.
Она не зависит от theme/checked box-shadow: ранее эти правила перекрывали
focus shadow Switch, а outline оставался none. Checkbox сохраняет квадратный
native вид (18×18), Switch — отдельное оформление boolean preference.

Браузерные проверки actual App + synthetic HTTP, Chrome: 1200×900/390×900,
light/dark (4 набора). Подтверждены:

- Экспорт: начальный select-all, отдельный выбор Space/label, mixed/indeterminate,
  полный выбор и очистка, disabled модели/пропуск Tab, пустой preview и недоступный
  «Создать архив» при пустом выборе. Mock POST получает только выбранный model ID.
- Streaming preference: Space и label, один PATCH выбранного synthetic профиля,
  native disabled на время ожидающего сохранения, отсутствие повторного запроса
  от label/Space в disabled состоянии и применение ответа.
- Pipeline stage: controlled Space/label без самовольного сохранения; label association
  у 18 переключателей LLM/Vision/ASR/Plugins (включая synthetic MCP permissions).
- Trusted plugin и RAG: Space меняет checked и передаёт ожидаемый mock request;
  untrusted plugin и disconnected MCP permissions остаются disabled.
- Focus-visible: actual computed solid 2px outline у Checkbox и Switch во всех
  четырёх комбинациях; визуально проверен native checkbox в светлой mobile теме.

Build TypeScript/Vite и 144 React tests прошли. API-проверки здесь синтетические:
реальный export/archive, настройки реальных профилей и движки не запускались.
A03–A10 и пакеты R не закрыты этим результатом.

## A03 — завершено, 2026-12-21

Обычные actions настроек, каталогов, чата, ASR/TTS/OCR/RAG, toast и оболочек
используют общий `components/Button` (136 JSX sites в этом срезе).
Props: native button props/ref React19, variant=primary/ghost/danger,
size=regular/compact/icon, fullWidth. Default type=button; submit задаётся явно.
Размеры: regular min44px, compact min32px, icon min36px; mobile compact/icon
имеют min44px. Button.module.css задаёт общие defaults/variants/theme/focus; feature classes
могут намеренно уточнять layout и оформление (например, composer send). ASR actions явно выбирают compact.

`Controls.module.css` больше не определяет оформление кнопок: только @value
aliases на Button для оставшихся специальных ASR view controls (A04) и двух
semantic anchors (скачивание TTS, открытие RAG evidence). Rows/status badges
остаются в Controls; контекст рядов обозначен data-control=button-row.

Native специализированные кнопки сохранены намеренно: Select combobox/options,
Tabs, radio segments Thinking, composer/sidebar menus, edge sidebar handle,
usage popover, history/session selection, model options, compact microphone,
ToolDock app cards и временная навигация результатов ASR. Это не обычные actions.
Code-copy из чистого Markdown formatter остаётся native HTML с explicit
button type, scoped RichText CSS и delegated handler; formatter не переписан.

Формы: ChatComposer отправка/поиск/стоп, RAG поиск и MCP Add/Save явно submit;
отмена редактирования, кнопки вложений и соседние actions не отправляют форму.
На mobile CSS pseudo-content менял доступное имя submit-кнопки: теперь aria-label
и подпись задаются одним submitLabel для Send/Search/Stop.

Проверки: TypeScript/Vite build, 149 React tests (actual Button native/ref
contract и SSR реальных форм с реальным Button; API/feature helpers синтетические).
Chrome actual App + synthetic HTTP, light/dark, 1200×900/390×900:

- Chat submit click/Enter: по одному ожидаемому POST; draft menu не отправляет чат.
- RAG submit click/Enter/Space: по одному POST; pending disables Find, повторный
  Space не создаёт запрос. Empty query disabled.
- MCP native required/url validation, Add click/Enter и Cancel edit без POST/PATCH.
- 36 chat/settings observations без pageerrors/горизонтального overflow,
  8 ASR/TTS minimize/restore/close + Select keyboard сценариев; повторён A02
  selection/preferences сценарий в 4 комбинациях. Desktop ASR и mobile LLM
  просмотрены визуально после согласования compact/regular размеров.

Реальные генерация, поиск движком, установка MCP-сервера или создание архива
не проверялись: HTTP responses синтетические (chat acceptance специально ошибочный,
чтобы проверить только submit, без запуска worker). A04–A10 и R не закрыты.

## A04 — завершено, 2026-12-22

Общие `Tabs` и `TabPanel` используются settings host, ASR results и детализацией
аналитики. Tabs не использует action Button; ASR output navigation больше не
зависит от Controls button aliases. Settings/analytics сохраняют один динамический
panel host: все controls указывают на существующий host, а aria-labelledby
соответствует выбранной вкладке. ASR имеет четыре постоянных hidden panels с
уникальными useId-based IDs; текст и результаты не теряются при переключении.
TabPanel — focusable div с role=tabpanel, id/labelledBy и native hidden semantics.

Контракт: controlled items/value/onChange, ReactNode label, optional panelId,
idPrefix и horizontal/vertical orientation. Один доступный tabIndex=0, остальные
-1; disabled пропускаются и не вызывают callback. ArrowLeft/Right для horizontal,
ArrowUp/Down для vertical, Home/End и wrap; focus preventScroll, прокрутка только
своей полосы. При исчезнувшем/disabled value первая доступная вкладка остаётся
в Tab-порядке, без самовольной смены value; нормализация value принадлежит consumer.
Чужой keyboard target не активирует вкладку. Enter/Space используют native click.

Analytics сохраняет desktop sidebar и mobile горизонтальную полосу; media query
синхронизирует направление с aria-orientation/keyboard, без замены выбранного view.
Выбор остаётся при смене дат и refresh. «Все разделы» остаётся отдельной вкладкой.
ASR panel wrappers сохраняют desktop flex editor и отдельную прокрутку; при
сворачивании/reopen сохраняются выбранный tab и IDs. Expected explicit transitions
после выбора транскрипта/операции анализа сохранены.

Проверки: TypeScript/Vite build; 153 React tests. Расширены прямые контракты Tabs
(включая vertical/disabled/foreign target/TabPanel) и ASR draft+inventory update.
Consumer harness исполняет реальные Tabs/TabPanel с synthetic JSX; не React DOM.
Chrome actual App + synthetic HTTP: light/dark, 1200×900/390×900, settings/analytics/
ASR keyboard, aria links, panel focus, hidden panels и draft DOM identity,
analytics filter/refresh preservation и смена orientation при resize без сброса view,
ASR minimize/reopen. Отдельный браузерный
fixture с настоящим React/Tabs подтвердил disabled skipping, removal fallback,
Space/Enter и contained horizontal/vertical scroll. Это не реальные ASR/LLM/API.

A03 повторно проверен отдельным read-only High review на 2549305: блокирующих
пропусков обычных actions или submit/ref контрактов не найдено. Уточнено описание
намеренных feature visual overrides и пример README обновлён на Button.
Формы A03 повторно прошли browser click/Enter/Space/disabled в 4 комбинациях;
отдельный mounted fixture подтвердил передачу Button ref на DOM/focus.
A05–A10 и R-пакеты не закрыты этим результатом.

## A05 — завершено, 2026-12-23

`App.tsx` вызывает useAppController и ApplicationView; ApplicationView компонует
ApplicationWorkspace и ApplicationOverlays. Эти presentation-композиции получают
типизированные props, не обращаются к API, не владеют состоянием и не исполняют
предметные действия во время render. Workspace — sidebar/dock/header/messages/
composer/usage/voice; overlays — settings/tools/confirmations/toasts/embedding/reasoning.
Стили оболочки переименованы в ApplicationWorkspace.module.css без изменения правил.

Владение состоянием не продублировано:

- useChat: профили/сессии/messages/model, task generation/cancel/reconnect и guards.
- useAttachments: media upload/state/scope; примитивы и feature hooks — своё локальное UI.
- useAppController: shell state/effects, send assembly, search wait, reasoning/API,
  выбор модели/preload, drop classification; возвращает только workspace/overlays props.
- applicationActions: именованные команды без собственного состояния; new/retry/
  cancel, confirmations, tool acceptance, refresh/revisions, drag handlers. Старые
  inline callbacks из JSX перенесены с теми же scope/wait/opening token guards.

Ключи MessageList/VoiceRecorder/ToolsWorkspace по profile+session и EmbeddingOffer
по profile сохранены. Позднее принятие отправки закрывает только исходное открытие
инструмента; отмена старого поиска не восстанавливает query поверх нового draft.
Закрытие окна не превращено в неявную отмену серверной задачи. Backend protocol
и feature controller useChat не изменены. Перенос не оценивается числом строк hook:
ApplicationView — 12 строк, workspace — 72, overlays — 35 — композиции; команды имеют явного владельца.

Проверки: TypeScript/Vite build, 163 React tests. Новые 8 тестов выполняют настоящие
useAppController/applicationActions/searchWait с synthetic service/DOM boundaries:
new-chat reset, error, retry, wait-token cancellation races, tool opening acceptance,
transcript-source deletion, confirm vs dismiss. Ещё 2 теста проверяют forwarding props/
handlers/scope keys и отсутствие команд при render presentation (synthetic JSX).

Chrome actual App + synthetic HTTP/SSE: light/dark, 1200×900/390×900 (4 набора).
В каждом: cancel до delayed task acceptance, completed streamed response, deliberate
SSE disconnect/replay без duplicated sequence, смена профиля во время генерации без
старого текста в новом профиле, resume/cancel исходной задачи, late ASR acceptance
не закрывает открытый TTS, minimize/dock restore, scoped model PATCH. Runtime errors
и горизонтального overflow не найдено. Отдельно real DOM drag/drop synthetic media
и dismiss confirmation проверены на desktop/mobile.

Это проверка React и транспортных контрактов с mock worker, не LLM engine.
Локальная Ollama на порту 11434 недоступна; настоящий engine generation/cancel/reconnect
в этом этапе не подтверждён и не заявляется. Структурный критерий A05 выполнен;
полная engine parity остаётся отдельной интеграционной проверкой миграции.
A06–A10 и R-пакеты не закрыты этим результатом.

## A06 — завершено, 2026-12-23

Завершено разделение inventory → scoped drafts → model transfer, начатое в
предыдущих черновиках. Состояние каталогов/профилей/голосов и revisions остаётся
в useSettingsInventory; useSettingsDrafts сохраняет независимые profile/model/
pipeline scopes, useProfilePreferencesSave принимает только сохранённые поля.

useSettingsModelDrafts владеет загрузкой, overrides, readiness и применением
save/reset ответов модели и ASR pipeline. Abort и проверки scope не позволяют
позднему ответу старого профиля/модели гидратировать текущие поля. Нормализация
значений и pipeline defaults вынесена в settingsFormValues; HTTP serialization
остаётся в settingsModelPersistence. Thinking без override по-прежнему Off.

useSettingsTransfer владеет preview/selection, созданием экспорта, import inspect/
confirm/apply/cleanup и блокировкой повторных операций до следующего render.
Он использует существующий useModelExportTask для observation/cancel/reopen.
Принятый сервером export task сохраняется даже после закрытия настроек; preview
закрывается, а повторное открытие возобновляет наблюдение. Закрытие окна не отменяет
экспорт. Поздний inspect удаляет временный upload; ошибка применения также пытается
очистить upload, сохраняя исходную ошибку. Успешный импорт обновляет Chat/ASR/TTS
каталоги даже при закрытом окне и не пишет статус в другую ревизию view.
SettingsTransfer отображает selection и единственное поле importModelsInput;
дублирующий неработающий input SystemSettings удалён.

SettingsDialog остаётся координатором UI: выбранный раздел/профиль, общие form values,
статус и mutation lock, callbacks панелей, runtime/storage/reset actions и slots.
Это не заявление о превращении всего host в чистую композицию: предметное состояние
inventory, scope guards, model/pipeline persistence и transfer имеет отдельных
владельцев; массовое переписывание других действий не включено в A06.

Проверки:

- TypeScript/Vite build и 172 React tests. Loading tests теперь выполняют настоящий
  useSettingsModelDrafts, SettingsDraft и serializers вместо извлечения effects из JSX.
  Проверены readiness/error, abort/late profile/model responses, dirty pipeline,
  Thinking default, save/reset target и поздний reset старого профиля, reopen.
- 6 новых transfer hook tests: selectable preview, поздний/dismissed preview,
  duplicate export submission, early-close acceptance, import cleanup при dismiss/
  close/error, обновление inventory после закрытия без устаревшего success.
- Настоящий Chrome App, light/dark × 1200×900/390×900: реальные FastAPI profile/
  model_settings routes с отдельной временной синтетической SQLite. Сохранение и
  повторное чтение profile description, LLM и Vision; переключение двух профилей
  и моделей; сохранность LLM/profile/Vision draft при соседнем toggle autosave;
  видимая synthetic HTTP 503 и успешный retry; model reset; pipeline save/tab return.
- В тех же 4 наборах transfer endpoints синтетические: выбор export IDs, закрытие
  до acceptance, reopen/наблюдение/cancel, cleanup позднего inspect, успешный import
  с обновлением всех трёх каталогов. JS ошибок и horizontal overflow нет.

Реальные model archives, downloads и движки в этом этапе не запускались. Проверка
transfer HTTP здесь синтетическая; profile/model persistence проверена реальными
API handlers на изолированных данных. A07–A10 и R-пакеты не закрыты этим результатом.

## A07 — завершено, 2026-12-23

Перепроверены границы Select/CSS после A01. Select.module.css больше не зависит
от #settingsBackdrop, data-asr-layout, keep-alive/pipeline/window/model-switch
предков. Повторяющиеся CSS fragments объединены в собственные правила trigger,
portal/listbox/options/caret/help. Единственный глобальный контекст — тема body;
legacy CSS не загружается. Базовые font/box-sizing/border/geometry принадлежат
компоненту, className остаётся явным override потребителя.

SelectProps экспортирован библиотекой; density=regular (по умолчанию) задаёт минимум
44px, density=compact — 36px/13px и минимум 44px в контейнере уже 800px. Пять Select
в ASR используют compact явно. Проверка actual App выявила коллизию с общим Fields:
его ancestor rule возвращал 36px на узком экране; variant selector теперь имеет
достаточный приоритет, не зависит от порядка CSS imports и сохраняет touch height.
Light-theme keyboard-active и disabled hover стилизуются внутри Select module.

В исходниках остаются 8 inline style sites, все с runtime значениями:

| Владелец | Значение |
| --- | --- |
| Select | рассчитанная геометрия portal |
| Sidebar | координаты context menu |
| ChatUsage (2) | процент context и геометрия popup |
| VoiceModelMenu | геометрия popup модели диктовки |
| ChatComposer | геометрия меню приложений |
| ThinkingControl | число сегментов и индекс выбранного |
| SettingsDownloads | процент, полученный из текущего прогресса |

Константный thinking selection flag удалён: CSS уже имеет fallback 1. Начальная
ширина неизвестного progress (30%) принадлежит CSS, не inline. Найден и исправлен
отсутствующий module-local keyframes для indeterminate progress; reduced-motion
отключает анимацию. Исправлена ещё одна ошибка CSS Modules: ConfirmDialog пытался
использовать хеш класса Controls как ключ другого module, теряя end alignment.
Теперь row комбинирует два класса Controls напрямую.

Проверки: TypeScript/Vite build, 173 React tests, CSS module exports/import boundaries.
Style ownership test дополнен запретом nested hash lookup, проверкой локальных
keyframes и отсутствия feature host dependencies в Select.

Настоящий Chrome, light/dark × 1200×900/390×900:

- Изолированные Select с настоящими modules и tokens, без feature/base CSS:
  standalone/host одинаковы, compact 36/44, portal в body, long text без overflow,
  End прокручивает только список; disabled skip/hover, Home/Enter/Escape/Space/Tab,
  outside click/disable, focus restore, popup над нижним trigger в viewport.
  CSS animation действительно запущена и отключается при reduced-motion.
- Actual App с synthetic HTTP: Chat model, Settings model/pipeline, ASR language и
  TTS voice popup; Escape/Tab/outside закрытие, bounds, fullscreen consumers.
  ASR фактически 36px desktop / 44px mobile. Подтверждение удаления открыто и
  отменено без мутации; row end alignment и отсутствие undefined class проверены.
  Во всех четырёх наборах нет JS errors и horizontal overflow.

Визуально просмотрен mobile light ASR. Настоящие движки/загрузки не запускались:
A07 касается CSS/контролов и не доказывает runtime parity. A08–A10 и R-пакеты не закрыты.

## A08 — завершено, 2026-12-23

Проверены React/legacy entrypoints и полный локальный import graph от main.tsx,
включая re-exports и literal dynamic imports. Старый DOM bootstrap app.js и legacy
stylesheets не входят в React graph. Разрешено повторное использование четырёх
DOM-независимых модулей; это не оставшиеся неперенесённые экраны:

| Общий модуль frontend/js | React-потребитель | Legacy-потребитель |
| --- | --- | --- |
| markdown.mjs | shared/richText → MessageList/RagTool; remap CSS classes | text-format.js |
| chat_model_catalog.mjs | useChat, SettingsDialog | llm-models.js |
| ollama_install.mjs | SettingsDialog (парсинг, не запуск shell) | events/model-library.js |
| runtime_diagnostics.mjs | shared/diagnostics → useChat | diagnostics.js |

Все четыре импортируются и выполняются в тесте без document/window и DOM
bootstrap. Favicon frontend/assets/icons/favicon.svg — отдельный разрешённый
asset: Vite включает его в dist. JSX/поведение живут в react/src; стили глобально
ограничены tokens/base, остальные принадлежат CSS Modules.

Решение A08: legacy сохранён явно. frontend/index.html собирает partials и запускает
js/app.js только при открытии fallback. Его controllers/styles/assets и перечисленные
shared helpers всё ещё имеют потребителей; удаления frontend/ или fallback нет.
Это не решение о завершении parity или о выпуске React вместо released UI.

Исправлено реальное расхождение маршрутов: /ui/react/index.html через StaticFiles
мог отдавать старый dist в обход freshness check. Backend /ui/react, /ui/react/ и
/ui/react/index.html теперь перенаправляют GET/HEAD на /ui/index.html (307).
/ui/, /ui/index.html и совместимый /ui/gui_html.html используют общий guarded
handler. Source checkout с missing/stale build отвечает 503 без тихого legacy
fallback. Fresh dist — React; install без React sources/dist — assembled legacy;
source-free dist — React без требования исходного manifest. /ui/legacy.html всегда
явно собирает fallback. React asset mount остаётся раньше legacy mount. Vite dev
URL на другом порту и /ui/react/assets/* не изменены.

Проверки:

- TypeScript/Vite build; 193 frontend tests (все 175 React и 18 shared-helper tests).
  Новый AST import-graph test разрешает только четыре shared modules; отдельный
  тест импортирует и вызывает настоящие helpers без browser globals.
- 16 backend tests: 7 новых contracts плюс UI assembly/runtime regressions.
  Реальные FastAPI handlers/StaticFiles и временные synthetic UI trees проверяют
  GET/HEAD, redirect/content-length/cache, fresh/missing/stale, legacy-only/gui filename
  fallback, dist-only, relative JS/CSS assets и приоритет mounts при конфликте путей.
- Chrome actual UI router/static mounts + synthetic worker APIs: 8 fresh URL aliases
  (включая /) загружают React bundle и не запрашивают legacy app.js; те же 8 aliases
  с fault-injected freshness дают 503. Actual source freshness отдельно проверена
  backend tests. /ui/legacy.html загружен при stale state на 1200/390: assembled DOM,
  legacy bootstrap и 97 JS/CSS ресурсов доступны, без React bundle, JS errors и
  failed script/stylesheet responses. Это 18 browser cases, не проверка всех legacy
  действий или настоящих движков.

Обновлены канонические архитектура/UI/README и карта; прежнее утверждение React
README о повторном использовании общего CSS исправлено. A09–A10 и R-пакеты не закрыты.

## A09 — завершено, 2026-12-24

Добавлен воспроизводимый browser integration suite в tests/browser, запускаемый
`npm run test:react:browser`. Playwright закреплён как devDependency; используется
установленный Chrome либо явно установленный Chromium/указанный executable.
Нет hardcoded OS paths или зависимости от ignored .temporary fixtures. Отсутствие
браузера — ошибка, не skip. Временный Vite server и browser contexts закрываются
после проверки; automatic browser download и изменения CI отсутствуют.

В fixture controls настоящие React/ReactDOM/public components/CSS Modules. App
fixture импортирует настоящий main.tsx и весь application graph. Подменяются только
HTTP ответы: synthetic profiles/models/messages; неизвестные fetch/xhr блокируются
и проверяются как ошибка. Старые bounded transpile/hook suites сохранены; новые
тесты не заменяют component imports, JSX runtime или CSS exports строками/адаптерами.

Новые проверки нашли реальный дефект: plain-text native label Select ошибочно
получал имя выбранной опции из внутреннего span. Select теперь читает associated
label без содержимого select/button/listbox, сохраняя field span или plain text;
aria-labelledby передаётся trigger и portal. Fixture проверяет стабильное имя поля
после выбора и имя listbox по внешней aria-связи.

Результат: 16 browser cases = 4 сценария × 1200/390 × light/dark:

- Public primitives: Button action не submit, ref.focus, required form validation,
  Enter submit и disabled; Checkbox select-all/indeterminate/labels, Switch/disabled
  fieldset; Select plain label/aria-labelledby/Arrow/Enter/Escape/disabled; Tabs
  disabled skip/keyboard/focus/tabpanel и сохранение mounted draft.
- Actual Settings: export checkbox selection и exact selected-ID POST; задержанный
  ответ сохраняет disabled fieldset, не допускает повторной native activation.
- Actual Settings: Tabs keyboard/focus и соседний toggle autosave не теряют profile
  prompt draft; последующий save отправляет правильный PATCH.
- Actual ChatComposer: click/Enter отправляют ровно по одному запросу; menu actions
  не submit, Escape возвращает focus и сохраняет draft. Synthetic HTTP 400 намеренно
  проверяет submit/error recovery, не выдаётся за generation/SSE.

Нет uncaught JS errors и horizontal document overflow. Быстрая React suite —
175/175; TypeScript/Vite build проходит. Команды, browser setup, границы bounded
unit/browser/API/engine доказательств описаны в docs/TESTING.md. Предыдущие ручные
сценарии A01–A08 остаются историческими свидетельствами, не объявляются целиком
перенесёнными в новый suite. Движки и полный UI parity этим этапом не закрываются.
A10 и R-пакеты не закрыты этим результатом.

## A10 — завершено, 2026-12-24

Публичная библиотека согласована с components/index.ts и полным README-каталогом:
Button, Checkbox, Switch, Select, FilePicker, Tabs/TabPanel, WindowShell,
SidebarPanel, ToastStack/useToasts и связанные Props/TabItem типы. Добавлены
публичные Toast/ToastTone/ToastStackProps/ToastsController вместо неименованного
внешнего shape. Runtime поведение уведомлений не изменено.

Правила imports закреплены без массовой перестановки потребителей: public index
рекомендуется для обнаружения API, явный public leaf также поддерживается.
Внутри библиотеки — sibling leaf imports, без собственного barrel. Feature
implementations не импортируются/не экспортируются как primitives; Sidebar —
явная app-specific композиция, не публичный элемент. Существующие прямые CSS
Modules для layout разрешены и не выдаются за отсутствие style coupling.
README описывает реальные defaults, refs, controlled/uncontrolled, labels,
window/sidebar keyboard/task responsibilities и точные семантические различия.
Неверно размеченная Markdown-таблица с union pipes исправлена.

Найден и исправлен API mismatch Select: onChange был ChangeEvent по типу, но
choose передавал ручной объект только с target/currentTarget. Выбор теперь
порождает native bubbling change; React вызывает настоящий SyntheticEvent.
Browser regression проверяет currentTarget/nativeEvent/preventDefault/
stopPropagation. SelectProps исключает multiple/size: popup single-select не
поддерживает multi/listbox semantics. У FilePicker удалён бессмысленный глобальный
класс subtle; selection остаётся module-owned, поведение выбора не менялось.

Добавлена команда `npm run test:react:types` с полноценным потребителем всех
публичных компонентов/типов, refs/events и negative @ts-expect-error contracts.
Новый react_library_api.test.mjs проверяет явный export registry/документацию,
допустимые entry/leaf imports и отсутствие self-barrel/feature implementation
imports. Ранее существующие bounded fixtures не ослаблены: Select unit adapter
теперь моделирует границу native dispatch; настоящий event проверяется браузером.

Проверки: TypeScript public API fixture, TypeScript/Vite build, 177 React tests,
16 actual browser cases в light/dark × 1200/390. Полная UI/architecture/map/testing
документация обновлена. Это закрывает A01–A10; live engine gaps, полный визуальный
паритет и отложенные R-пакеты остаются в существующей карте миграции/очереди.
Legacy не удалялся, общий CI/отложенные secret candidates не изменены.

## Результат исходного аудита (до реализации)

- **Все стили в CSS Modules не перенесены.** Название формата — `*.module.css`.
- Основные экраны представлены React-компонентами. Это не доказывает полную
  эквивалентность старому интерфейсу или проверку каждого действия в браузере.
- **App пока не ограничен композицией:** в нём остаются состояние, эффекты и
  обработчики предметных действий. SettingsDialog также требует разделения.
- Библиотека уже находится в `react/src/components/`, но общие кнопки, табы и
  checkbox/switch ещё не имеют завершённого согласованного внедрения.

## Подтверждённые находки

Цифры исходного среза относятся к состоянию до описанных ниже черновиков.
Размер файла — ориентир для навигации, а не самостоятельное доказательство бага.

| ID | Приоритет | Факт и свидетельство | Последствие / необходимая работа |
| --- | --- | --- | --- |
| A01 | P1 | `main.tsx` импортирует `frontend/css/style.css` и `react/src/styles.css`; legacy entry подключает 21 глобальный stylesheet; React stylesheet содержит 857 строк. В начале аудита CSS Modules отсутствовали. | Владение стилями не изолировано. Сначала отделить общие tokens/theme/reset от компонентных правил, затем переносить по потребителям. |
| A02 | P1 | `frontend/css/components/controls.css` оформляет все checkbox как переключатели, включая множественный выбор моделей в SettingsDialog. | Разделить Checkbox и Switch по смыслу и стилям. Проверить select-all, отдельные позиции, focus и disabled. |
| A03 | P1 | В исходном срезе 154 native button, 16 checkbox и 29 использований общего Select. Одинаковые CSS-классы не обеспечивают общего контракта. | Нужен Button с native props, явным submit, вариантами и размерами; массовая замена без проверки форм опасна. Save/reset — действия Button, Tab — отдельный компонент. |
| A04 | P1 | SettingsDialog имеет собственную реализацию tabs с Arrow/Home/End, roving tabindex, стабильными id и aria-связями. | При выделении общего Tabs сохранить поведение и focus; не заменять доступность только внешним видом. |
| A05 | P1 | App до черновика — 574 строки, сейчас 546: состояния/эффекты, отправка, reasoning, смена модели, drop и управление окнами остаются в App. | Выделить controller/hooks и связанные shell-компоненты. App должен компоновать их без API и предметных обработчиков. |
| A06 | P1 | SettingsDialog до черновика — 1855 строк, сейчас 1815; около 26 state hooks, inventory, drafts, reset, transfer и pipeline в одном host. | Отделять inventory/draft/transfer постепенно. Сохранить привязку к профилю и защиту от устаревших async-ответов. |
| A07 | P2 | Select уже переиспользуется, но стили зависят от глобального каскада; в исходном React-срезе 24 inline style sites. | Проверить границы Select и CSS. Динамические координаты popup/progress допустимы inline; статические отступы/рамки перенести. Нулевое число inline styles не является целью. |
| A08 | P2 | `react/index.html` — React entry; `/ui/legacy.html` сохранён отдельно; Markdown и каталог используют общие чистые JS-помощники. | Это допустимое переиспользование, а не доказательство отсутствующего React-экрана. Удалять legacy только отдельным решением после проверки потребителей. |
| A09 | P1 | Часть тестов transpile-ит компонент в data URL и подменяет зависимости; новые импорты потребовали адаптации fixtures. | Такие тесты не проверяют реальную связку новых примитивов. Нужны прямые проверки их контрактов и браузерные сценарии потребителей. |
| A10 | P2 | `components/index.ts` и README уже задают каталог, но README не описывает новые черновики Button/Tabs/Checkbox. | Согласовать API, документацию и правила imports при принятии примитивов. Feature-specific компоненты оставить в features. |

P1 — до объявления структурной миграции завершённой; P2 — последующее упорядочивание.
Аудит не выявил по рассмотренным точкам входа большого экрана, который нужно
написать заново. Полнота всех менее заметных действий этим не установлена.

## Очередь небольших пакетов

Для каждого пакета: отдельный reviewable diff и checkpoint после проверок и
safety gates. Пакеты не подразумевают одновременную переработку всего интерфейса.

### R0 — Разобрать и принять существующие черновики

- Область: новые Button/Tabs/Checkbox, ToolDock, их подключения и тестовые adapters.
- Действия: проверить diff относительно e12d63b, отделить прежний сброс фильтров;
  определить, какие части готовы войти в следующие пакеты. Не считать WIP внедрённой библиотекой.
- Готовность: у каждого черновика известны контракт, потребители и пакет-владелец;
  существующее поведение сохранено. Проверки: build, React suite; браузерная
  проверка изменённых потребителей, если принимается исходный код.
- Зависимости: нет. Предлагаемый commit принятого кода: `refactor(ui): establish shared control contracts`.

### R1 — Карта владения CSS и общая база

Статус: завершено, 2026-12-24. Основной перенос выполнен A01/A07; R1 закрепляет
[полный реестр владельцев и потребителей](react-style-ownership.md), глобальную
базу и правила каскада. Повторного переноса или удаления legacy нет. Проверки:
реальные CSS module contracts, TypeScript/Vite build и 16 browser cases в четырёх
комбинациях темы/ширины. Это проверка затронутой базы, не всего visual/engine parity.


- Область: main.tsx, styles.css, frontend/css, components README.
- Действия: перечислить theme/tokens/reset и потребителей feature-правил;
  зафиксировать, что остаётся глобальным. Не удалять legacy imports до переноса потребителей.
- Готовность: у каждого переносимого блока есть владелец, известен порядок каскада;
  light/dark, focus, desktop/mobile не регрессировали в затронутой базе.
- Проверки: build, темы и узкий экран. Зависимости: R0 для согласования черновиков.
- Commit: `refactor(ui): define shared stylesheet boundaries`.

### R2 — Общая кнопка и явная семантика действий

Статус: завершено, 2026-12-24. Общая кнопка и первая группа уже перенесены в A03,
API закреплён A10. Повторного search/replace или изменения runtime компонентов
не потребовалось. Необязательный loading не добавлен: pending/disabled/aria-busy
и защита async mutation принадлежат потребителю; Button остаётся native action.

Добавлены tracked tests/browser/button_consumers.test.mjs + синтетическая fixture:
12 случаев light/dark × 1200/390 проверяют реальный WindowShell/FilePicker внутри
формы (нет submit, разные callbacks close/minimize, chooser/change ровно один раз),
native ref/keyboard/focus, disabled/pending, regular/compact/icon размеры и touch
минимум; actual App Analytics refresh click/Enter/Space и reset дают по одному
HTTP запросу. Save явно submit, repeated native activation при pending не submit.
HTTP и файлы синтетические. Browser suite теперь 28/28; React 177/177, public types
и TypeScript/Vite build проходят. R3 и дальнейшие R этим результатом не закрыты.


- Область: Button и небольшая первая группа потребителей WindowShell/FilePicker/Analytics.
- Props: variant, size, disabled, native type, aria, className/ref по потребности;
  необязательный loading с понятным поведением. Save/reset остаются действиями.
- Готовность: submit вызывается только явно, размеры согласованы, native props
  доходят до элемента, нет двойных обработчиков. API и примеры в каталоге.
- Проверки: контракт Button, формы, keyboard/focus, disabled/loading и браузер потребителей.
- Зависимости: R0/R1. Commit: `refactor(ui): adopt reusable action buttons`.
- Остальные экраны переводить отдельными небольшими продолжениями, без общего search/replace.

### R3 — Checkbox и Switch

Статус: завершено, 2026-12-24. React primitives внедрены A02 и сохранены без
повторной замены. Найдена compatibility-регрессия: после A01 в legacy отсутствовало
switch-оформление, хотя composer/model-picker использовали switch variables.
Восстановлен отдельный selection.css, только для body[data-legacy-ui] .legacy-switch.
Static boolean inputs, plugins и MCP permissions явно отмечены классом/role=switch;
select-all и динамические export items не менялись и остаются native checkbox.
Blanket input[type=checkbox] правило не возвращалось. Defaults низкой specificity
сохраняют прежние scoped quick-picker размеры; темы/focus/disabled/reduced-motion
принадлежат legacy stylesheet и не загружаются React.

16 новых tracked browser cases проверяют React shape/label/Space/indeterminate/
checked focus/disabled, пустой export и pending settings PATCH. Legacy iframe
исполняет реальные fragments+CSS, без bootstrap: preference switch, export checkbox
и body-marker isolation проверены в четырёх комбинациях темы/ширины. Это проверка
markup/styles/native controls, не всех legacy event handlers. Assembled backend
source отдельно проверяет семантическую разметку и исключение model select-all.

Проверки: 341 frontend tests, 44 browser cases, 12 backend UI/entry tests, public
TypeScript contracts, TypeScript/Vite build; focused ESLint/Stylelint/html-validate
изменённых legacy файлов проходят. Реальные движки/общий CI не запускались.
R4 и последующие пакеты этим результатом не закрыты.


- Область: компоненты, глобальный checkbox selector, модельный export и settings toggles.
- Готовность: множественный выбор выглядит как checkbox, boolean preference — как
  Switch; label, checked, disabled, keyboard Space и select-all работают. Удаление
  общего CSS не ломает legacy fallback: ограничить правила нужным интерфейсом.
- Проверки: реальные примитивы + export/settings consumers, light/dark/mobile.
- Зависимости: R1. Commit: `refactor(ui): separate checkboxes and switches`.

### R4 — Tabs как отдельный элемент навигации

Статус: завершено, 2026-12-24. Общий Tabs/TabPanel внедрён A04; R4 не меняет
работающую реализацию, а переводит оставшиеся проверки в tracked browser suite.
Прямой fixture проверяет реальные компоненты внутри формы и внешнего scroll
container: Arrow/Home/End, horizontal/vertical local scrolling, disabled skip,
связи id/aria-controls/labelledBy, один roving entry, сохранность draft/DOM и refresh.
Disable/remove выбранной вкладки не меняет controlled value неявно; первая
доступная получает tabindex=0, Space/Enter выбирают её. All-disabled не оставляет
keyboard entry. Никакого submit формы при навигации нет.

Consumer scenarios проверяют настоящий App Settings/Analytics/ASR: keyboard/focus/
aria, локальный mobile scroll; Analytics сохраняет выбор при refresh/filter и
смене viewport orientation; ASR сохраняет editor DOM/draft и выбранную панель/
стабильные ids при minimize/reopen. Подменён только HTTP, не components/styles.
16 новых cases проходят в light/dark × 1200/390; полный browser suite 60/60,
React 177/177, public types и TypeScript/Vite build проходят. Это не полная проверка
всех screen readers/RTL или engine parity. R5 и следующие R не закрыты.


- Область: Tabs, SettingsDialog, затем ASR и остальные подходящие tab-панели.
- Готовность: Arrow/Home/End, пропуск disabled, корректные ids/aria-controls,
  roving tabindex; горизонтальная прокрутка не перемещает страницу. Нет смешения
  tabs с кнопками действий. Сохранён выбор панели при ожидаемых обновлениях.
- Проверки: прямой контракт + браузер settings tabs desktop/mobile/keyboard.
- Зависимости: R0/R1. Commit: `refactor(ui): share accessible tab navigation`.

### R5 — Select и статические стили примитивов

Статус: завершено, 2026-12-24. CSS Modules уже внедрены A01/A07; повторного
переноса и перестановки каскада нет. Select/SidebarPanel/WindowShell сохраняют
явные imports и документную базу tokens/base, cross-module связи перечислены в
[реестре стилей](react-style-ownership.md). Runtime source/CSS в R5 не менялись.

`tests/browser/select.test.mjs`: 16 cases реальных компонентов в Chrome,
light/dark × 1200/390. Проверены portal links, выбор один раз без form submit,
Escape/возврат фокуса, Tab/outside без перехвата фокуса, disabled/fieldset/optgroup/
all-disabled, удаление активной option, local list scroll, открытие вверх и bounds,
пересчёт при scroll/resize, закрытие при уходе anchor из scroll viewport. Actual
Settings/Analytics подтверждает portal вне dialog DOM, Escape не закрывает окно,
выбор фильтра и focus/outside при synthetic HTTP. Геометрия остаётся вычисляемой.

`tests/browser/shells.test.mjs`: 16 cases SidebarPanel/WindowShell и actual App.
Tool search/actions/list, hidden/inert, reachable handle и draft; main edge handle
на desktop, внешний ChatHeader opener/inert main sidebar на mobile/desktop;
fullscreen bounds modal/app, backdrop policy, minimize/reopen retention. Unscoped
CSS sentinels не получают module-оформление. Shell не присваивает себе keyboard
policy/lifetime: они принадлежат consumer hooks.

Полный browser suite 92/92, React tests 177/177, public types и TypeScript/Vite
build проходят; build fingerprint соответствует текущим исходникам.
Это не pixel-perfect всех экранов, screen-reader/real device или engine parity.
R6 и следующие пакеты этим этапом не закрываются.

- Область: Select, его popup, SidebarPanel, WindowShell и их CSS; по одному компоненту.
- Готовность: CSS Modules изолируют оформление; глобальная база используется явно;
  меню закрывается по Escape/outside, focus возвращается, disabled и небольшой экран
  работают. Динамическая геометрия остаётся вычисляемой.
- Проверки: существующие keyboard tests + реальный popup/focus/scroll в браузере.
- Зависимости: R1. Commit первого этапа: `refactor(ui): scope select styles with CSS modules`.

### R6 — App как композиция

Статус: завершено, 2026-12-25. Композиция App/useAppController/ApplicationView/
Workspace/Overlays и именованные applicationActions уже выделены A05. R6 сохраняет
их владельцев: useChat — task/profile/session/model, useAttachments — upload/scope,
controller — composer/drop/windows, actions — команды без второго task state.
ToolDock отражает посещённые ASR/TTS; служебные окна не становятся dock apps.
Backend protocol не менялся.

Исправлены два подтверждённых сбоя useChat:

- Успешная отмена владеет операцией до применения итоговой истории. Abort watcher
  больше не снимает operation/busy раньше cancellation reload; поздняя отмена не
  очищает новую задачу. Ошибка cancel POST оставляет наблюдение и повторную отмену.
- Временная ошибка первого history GET после принятия задачи (network/5xx/429)
  больше не мешает старту SSE/poll. Abort и прочие 4xx остаются ошибками.

Tracked actual App browser cases: `chat_lifecycle.test.mjs` + synthetic HTTP/SSE
helper — streaming/final history, Stop/ошибка/retry, resume Stop, native EventSource
reconnect с replay/dedup, polling fallback, late old-profile response/return и
session-scoped model PATCH. `application_drop.test.mjs` — реальные DOM DataTransfer,
scoped image upload/remove, mixed rejection, media confirmation/dismiss, ASR draft
minimize/reopen и dock membership. Worker responses здесь синтетические.

Отдельно 2026-12-25 Chrome 1200×900/dark с настоящим backend и установленной
qwen2.5:3b-instruct: completed generation с непустой persisted history;
offline/online после acceptance восстанавливает completed task; profile switch не
отменяет серверную задачу и не показывает её в другом профиле, return возобновляет
наблюдение, Stop завершает cancelled. Page errors отсутствуют. Ollama запущена на
отдельном loopback порту, БД/данные/логи временные синтетические, рабочая БД не
использовалась. Это scoped live LLM evidence, не проверка всех движков/ASR/TTS/устройств.

Полный browser suite 136/136; React tests 180/180, включая три новые регрессии
cancellation reload, network recovery и сохранение 403/404 ошибок. Public types,
TypeScript/Vite build, source fingerprint и memory map проходят; backend route
contracts 7/7. Commit safety gate проходит. R7+ не закрыты.

- Область: App, ToolDock и hooks/controller чата и окон. Не менять backend protocol.
- Готовность: App содержит сборку связанных компонентов; отправка, cancel,
  reconnect, профиль/модель и drop имеют явных владельцев и не дублируют состояние.
- Проверки: реальные generation/cancel/reconnect, смена профиля во время генерации,
  minimize/reopen. Раздельно отметить синтетические и настоящие движки.
- Зависимости: R0; остальные UI-пакеты не обязательны.
- Commit: `refactor(react): extract application controller from shell`.

### R7 — Разделить контроллер настроек

Статус: завершено, 2026-12-25. Перенос уже выполнен A06; повторная
перезапись контроллера не потребовалась. R7 закрепляет проверяемые контракты
tracked browser regression, а не объявляет готовность по наличию hooks.

1. Inventory: useSettingsInventory владеет профилями/каталогами и revisions.
   Новый actual-App browser case удерживает GET profiles, закрывает/открывает
   настройки и принимает новый ответ раньше старого; текущий draft сохраняется.
2. Scoped drafts: useSettingsDrafts + useSettingsModelDrafts +
   useProfilePreferencesSave сохраняют profile/model/pipeline boundaries.
   Chrome подтверждает PATCH выбранного второго профиля, autosave соседнего
   toggle без потери profile draft, видимую ошибку и retry, сохранённый prompt
   после reopen, reset выбранной модели/профиля и model switch без старого edit.
   Отложенный model_settings предыдущего профиля не заменяет активный draft.
3. Transfer: useSettingsTransfer остаётся владельцем preview/selection/import
   и использует useModelExportTask. Chrome проверяет stale preview после reopen,
   ошибку preview и повтор, POST только выбранных готовых synthetic моделей.
   Inspect/import cleanup и export task observation/cancel дополнены focused
   hook contracts; новый browser suite не проверяет реальные архивы/runtime.

Проверки текущего дерева: `node --test tests/browser/settings_lifecycle.test.mjs`
— 16/16, actual App + synthetic HTTP, Chrome 1200×900/390×900 light/dark.
Focused settings/preferences/export hooks — 36/36; backend settings contracts
на временной synthetic SQLite — 5/5. Реальные модели, пользовательские данные,
архивы и полный визуальный аудит не использовались. Production source не изменён:
новых подтверждённых дефектов R7 в этих сценариях не обнаружено.
Общий browser suite — 152/152, React — 180/180; public types, build, source
fingerprint, memory map, форматирование и commit safety gates проходят.

- Область: SettingsDialog, hooks inventory/drafts/model transfer и существующие панели.
- Этапы отдельно: inventory → scoped drafts → transfer. Не выделять только JSX
  ради уменьшения файла, оставляя прежнее переплетение состояния.
- Готовность: сохранение относится к выбранному профилю; autosave соседнего toggle
  не стирает draft; поздний ответ старого профиля игнорируется; ошибки видны;
  reopen показывает сохранённое; reset и переключение модели проверены.
- Проверки: focused scope/race tests, API и браузер. Зависимости: R0.
- Commit первого этапа: `refactor(settings): extract scoped settings inventory`.

### R8 — CSS Modules экранов по разделам

Статус: завершено по указанным сценариям, 2026-12-25. Существующее владение A01/A07 и
[реестр R1](react-style-ownership.md) сохранены: ASR/TTS/RAG, Settings/Analytics,
Chat и каталог уже используют CSS Modules; повторный перенос не потребовался.
Глобальными остаются tokens/base, legacy CSS сохранён для legacy entry A08.

Tracked actual App + synthetic HTTP: `screen_layout.test.mjs` — 16 случаев
Chrome, 1200×900/390×900 и light/dark. По 30 длинных синтетических записей
истории ASR/TTS, RAG contexts и строк аналитики, включая непрерывные токены;
проверены полноэкранные размеры студий, прокрутка внутри диалога, горизонтальные
границы содержимого и геометрия кнопок (включая равную высоту действий окна).
`chat_layout.test.mjs` — 8 случаев тех же размеров/тем: длинные модели, сессии,
непрерывный текст и fenced code с внутренней прокруткой, история/jump/composer,
18 строк каталога и границы кнопок. Pipe-table проверяется как обычный текст,
поддержка Markdown-таблиц не заявлена. Вместе с R2 это ограниченная проверка
размеров, не попиксельное подтверждение каждой кнопки или полной parity.
Внешние движки, пользовательские данные и реальные модели не использованы.
Полный browser suite 176/176, React 180/180; types/build/fingerprint, memory map
и commit safety gates проходят. R9 остаётся отдельным этапом.

- Область: отдельные пакеты ASR, TTS, RAG, Settings/Analytics, Chat/каталоги.
- Готовность каждого: статические стили принадлежат компонентам; obsolete global
  правила удалены только после проверки всех потребителей; размеры кнопок, длинные
  списки, overflow, fullscreen и узкий экран проверены. Shared tokens остаются общими.
- Проверки: build, соответствующие React tests, браузер light/dark desktop/mobile.
- Зависимости: R1 и используемые R2–R5. Commit по разделу: `refactor(asr): scope studio styles`.

### R9 — Финальная сверка и legacy-границы

Статус: завершено, 2026-12-25. Canonical architecture/UI/migration согласованы
с main/App/controller/ApplicationView и Settings hooks. Матрица 23 действий теперь
указывает границы C/U/H/B/L вместо устаревшего blanket runtime-pending.
Исторические ранние pending-записи сохранены с явной датированной оговоркой.
A08 остаётся решением сохранить fallback: четыре DOM-free JS helpers и favicon
разрешены, legacy controllers/bootstrap/CSS не входят в React graph; global CSS
React ограничен tokens/base, остальное — modules. Это завершение сверки
подтверждённого структурного объёма, а не заявление полной legacy parity.

Остаются: реальные ASR/TTS/OCR, полный RAG ingest/index/retrieval/reindex/audit,
полный import/export архивов, реальные microphone/audio/download сценарии,
полная visual/keyboard/landscape и cross-browser parity. Единственный отдельный
scoped live-engine результат — R6; остальные browser результаты используют
synthetic HTTP. Финальные проверки R9: browser 176/176, React 180/180,
backend UI/document/entry contracts 12/12; public types, TypeScript/Vite build,
source fingerprint и memory map проходят. Полный CI и отложенные кандидаты
secret scan не запускались и не обходились.

- Область: docs/ARCHITECTURE.md, docs/subsystems/ui.md, карта миграции, imports/entrypoints.
- Готовность: отражены реальные React-владельцы и разрешённые общие CSS/JS;
  старые DOM-контроллеры не запускаются основным entry. Сверена матрица действий
  с legacy, отдельно отмечены runtime-пробелы. Сохранение legacy-страницы — явное решение.
- Проверки: build, React suite, memory map; браузерные сценарии по затронутым
  функциям. Полный CI и отложенные secret candidates не обходить.
- Зависимости: завершённые выбранные структурные пакеты и сценарная проверка.
- Commit: `docs(ui): record verified React ownership and remaining parity gaps`.

Рекомендуемый старт: R0 → R1 → R2/R3/R4 → R5. R6 и R7 брать отдельно от массовых
замен компонентов; R8 переносить экран за экраном. R9 завершает подтверждённый объём.

## Состояние дерева и доказательства

До уточнения «сначала подготовить аудит» были начаты черновики:

- Button, Tabs, Checkbox и три module.css; экспорт из components/index.ts.
- ToolDock вынесен из App; Button подключён к WindowShell/FilePicker/аналитике;
  Tabs и часть Checkbox — к SettingsDialog. Другие native controls ещё остаются.
- Button всё ещё использует legacy CSS-классы вместе с module.css. Это гибрид,
  а не завершённый перенос стилей. Отдельный Switch пока отсутствует.
- Независимая ранее начатая кнопка сброса фильтров аналитики сохранена вместе с её тестом и документацией.

После уточнения rollout остановлен. Исправлены только два synthetic test adapter,
которые сломались из-за нового Button import: analytics scope и window shell.
Это были новые регрессии черновика, а не старые ошибки. Подстановка Button в этих
adapters не проверяет реализацию самого Button.

Проверки текущего дерева: `npm run react:build` — успешно, 92 modules;
`node --test tests/frontend/react_*.test.mjs` — **126 passed, 0 failed**.
Браузерная проверка новых примитивов, API и реальных движков в рамках этого аудита
не проводилась. Ранее описанные проверки относятся к своим срезам, не к новым черновикам.
Исходный код и аудит пока не закоммичены; публикация не выполнялась.


## Продолжение после разрыва

Проверено рабочее дерево после прерываний: HEAD e12d63b, прежние изменения
сохранены. Новых завершённых A-пунктов на момент восстановления не было.
A03 начат: Button больше не добавляет legacy `.button`/`.button--*`, оформление
вариантов перенесено в Button.module.css. Добавлены прямые проверки реального
Button (подменяется только CSS import и JSX runtime): default type=button,
explicit submit, variants/size, native disabled/aria и передача handler.
React suite 128/128, build успешно. Browser ещё не проверен; остальные
native button consumers пока не перенесены, поэтому A03 целиком не завершён.
A01/A02/A04–A10 также остаются незавершёнными.


A02 — код разделён: preferences LLM/Vision/ASR/plugins/pipeline/RAG используют
Switch с role=switch и Switch.module.css; выбор export-моделей, включая select-all,
использует Checkbox. Удалён глобальный switch-style для input[type=checkbox]
из controls.css. Legacy fallback этим намеренно затронут: пользователь разрешил
удалять заменённый legacy. Checkbox и Switch сохраняют native ref; select-all
сохраняет indeterminate. Прямые контракты проверяют реальные компоненты с
подменой CSS/JSX runtime. React130/130 passed; build passed. Браузер ещё не
проверен; A02 остаётся in_progress до проверки клавиатуры, тем и потребителей.

A05, первый этап: App.tsx компонует useAppController и ApplicationView. State/effects/API actions перенесены в controller без изменения последовательности hooks. В ApplicationView пока остаются inline event callbacks; дальнейшее разделение продолжается. Build passed, React130/130; реальные generation/reconnect/profile-switch сценарии после переноса не проверены. Chrome DevTools недоступен: macOS EPERM при чтении DevToolsActivePort.


A04 — прямые тесты общего Tabs: stable ids/aria-controls, roving tabindex,
Arrow/Home/End, disabled skipping, wrap, локальная горизонтальная прокрутка.
Исправлен keyboard entry при исчезнувшей/disabled выбранной вкладке: первая
доступная вкладка остаётся в Tab-порядке без самовольной смены value.
Tests 133/133, build passed после extraction drop handler в controller.
A04 остаётся in_progress: браузер и остальные tab consumers ещё не проверены.
A05: drop validation/ASR offer теперь принадлежат useAppController.handleDrop;
ApplicationView вызывает handler через props. Остальные callbacks ещё разделяются.

A01/A07 — Select: 52 selector rules перенесены из frontend/css и React styles.css
в components/Select.module.css; native, trigger, menu, options/caret/help получают
module-классы. Старые app-select selectors удалены из глобального каскада.
Сохранены media wrappers и theme/context rules; внешние контейнеры пока явно
обозначены :global, их перенос принадлежит будущим feature modules.
React133/133, build index-CoEZWA04.js passed; browser не проверен.

A06, 2026-12-20: useSettingsInventory теперь владеет состоянием профилей,
каталогов Chat/ASR/TTS, голосов и downloads, загрузчиками loadProfiles/loadModels/
loadAsr/loadTts, revision guards и дедупликацией уведомлений. SettingsDialog
передаёт стабильный transferView ref и onModelsChanged; draft/save/transfer
остаются в host. Существующие loader race-тесты читают функции из нового hook;
loading-effects tests сохраняют проверку эффектов host. React133/133, build98
modules passed. Это не браузерное подтверждение и не завершение всего A06.

A06 hook-level validation: react_settings_inventory_hook.test.mjs исполняет
реальный useSettingsInventory с синтетическим HTTP и synchronous hook harness.
Проверены revisions между render, latest callback ref, дедупликация notification,
сохранение прежнего каталога при ошибке и profilesView при reopen. Это не React DOM.
React135/135 passed; исходный код с последней build-проверки не менялся.

A06 preferences save: useProfilePreferencesSave владеет PATCH preferences,
определением сохранённых полей, accept(scope), refresh и уведомлением host.
Каждый вызов сохраняет profileId/scope своего render. При ошибке dirty fields
не принимаются; старый scope не очищает новый draft. Host по-прежнему отвечает
за формирование patch и отображение ошибок через run. Добавлены два контракта
с синтетическим HTTP; browser не проверен.

A06 scoped drafts: useSettingsDrafts владеет тремя стабильными SettingsDraft и
их областями view/profile/model/create. Смена модели очищает dirty только model;
смена create mode — profile; новый view/profile меняет соответствующие scope.
Прямой hook-harness тест подтверждает identity, независимость dirty и отклонение
старого scope. Сохранение и pipeline/transfer всё ещё разделяются; A06 не закрыт.

A06 model/pipeline persistence: settingsModelPersistence.ts владеет serialization
POST model settings, reset endpoint и проверкой pipeline temperature/max_tokens.
Host сохраняет UI confirmation, draft scope guards, применение ответа и последующее
сохранение profile preferences. Прямые synthetic HTTP tests проверяют profile/model
target, empty→null, unsupported thinking→null, explicit off pipeline, validation
до запроса и передачу ошибок. Build101 modules passed, React140/140. Browser пока
не проверен; импорт/экспорт и оставшийся controller ещё не выделены.

A06 export observation: useModelExportTask владеет task id, watcher, stop ref,
retry revision и cancel request. Закрытие окна останавливает только observation;
reopen продолжает наблюдение. Неудачный cancel возобновляет watcher и передаёт
ошибку host. Прямой hook-harness тест подтверждает эти переходы (synthetic watcher/HTTP).
Build102 modules passed; browser не проверен. Выбор export-моделей, создание
архива и import handler пока остаются в SettingsDialog.

A01/A07 WindowShell: статическая fullscreen geometry вынесена из inline style
в WindowShell.module.css; соответствующие ui-window--fullscreen global rules
удалены. Сохранены header/content flex и адаптивные geometry overrides.
Остальные legacy-классы оболочки ещё используются; полный перенос не заявлен.
Build passed; React141/141. Визуальная desktop/mobile проверка ещё не выполнена.
