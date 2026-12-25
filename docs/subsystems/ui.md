# Web UI

После R9, 2026-12-25: четыре прямых legacy JS зависимости перенесены в typed TS
модули React; Chat/RAG выводят Markdown через RichText без dangerouslySetInnerHTML.
Main import graph теперь замкнут на react/src. Legacy helper copies остаются только
для отдельного fallback; сведения R9 ниже отражают предыдущее состояние.

R9 (2026-12-25): owner chain — `main.tsx` → `App` → `useAppController` +
`ApplicationView` → `ApplicationWorkspace` / `ApplicationOverlays`.
`applicationActions.ts` создаёт callbacks без собственного state; controller
координирует state/effects и feature hooks. `useChat` владеет scope/tasks/recovery,
`useAttachments` — upload lifecycle. SettingsDialog компонует
`useSettingsInventory` (каталоги), `useSettingsDrafts` (профильные предпочтения),
`useSettingsModelDrafts` (model/pipeline drafts), `useSettingsTransfer` (import/export).
Save/export helpers — `useProfilePreferencesSave`, `settingsModelPersistence`,
`useModelExportTask`. Это существующая реализация A05/A06, а не новый перенос R9.

[Матрица legacy-действий и уровней исполнения](../memory/react-migration.md#карта-функциональности)
различает unit/hooks, synthetic API, actual-App browser с synthetic HTTP и
отдельный scoped live run R6. Реальные ASR/TTS/OCR, полный RAG, архивы моделей,
микрофон/звук, полная visual/keyboard/landscape/cross-browser parity остаются
отдельной runtime-очередью. Legacy сохраняется по явному решению A08 вместе
с четырьмя shared JS helpers, favicon и отдельным legacy CSS. Старые DOM
controllers не входят в main import graph. React global CSS — только tokens/base,
остальные стили принадлежат CSS Modules.

R8 (2026-12-25): владение CSS Modules экранов A01/A07 сохранено, global base/tokens
и legacy CSS consumers не менялись. Новые actual-App layout regressions проверяют
длинные записи ASR/TTS/RAG/Analytics и Chat/catalog, fullscreen/scroll/content bounds
и геометрию действий в light/dark desktop/mobile. Production CSS менять не
потребовалось; это ограниченная geometry-проверка с synthetic HTTP.

R7 (2026-12-25): разделение inventory → scoped drafts → transfer из A06
перепроверено tracked actual-App browser scenarios. Новых production изменений
не потребовалось. Profile PATCH, autosave, ошибки/retry/reopen, model reset/switch,
late responses и export preview scope проверены с synthetic HTTP; import/export
worker contracts дополнены focused hooks, а не проверкой реальных архивов.

R6 (2026-12-25): App остаётся композицией ApplicationView и useAppController;
useChat — единственный владелец chat task и scope. После успешного cancel он
сохраняет ownership/busy до reload истории; ошибка cancel POST не снимает watcher.
Temporary history failure после acceptance допускает старт SSE/poll; abort и
ошибки 4xx (кроме 429) не скрываются. Profile switch отсоединяет локальное наблюдение,
не отменяя серверную генерацию. Эти сценарии проверены tracked browser tests и
отдельно live qwen2.5:3b-instruct через backend с временной синтетической БД.
Drop/windows остаются в controller; dock содержит только посещённые ASR/TTS.

R5 (2026-12-24): Select popup остаётся portal в document.body с вычисляемой fixed
геометрией. Keyboard scroll меняет только список; Escape/выбор возвращает фокус,
Tab/outside сохраняет обычный переход. При disabled или исчезновении anchor меню
закрывается. Tracked browser contracts проверяют также actual Settings popup.
SidebarPanel tool-вариант владеет hidden/inert содержимого; main visibility/inert
и mobile opener принадлежат Sidebar/ChatHeader. WindowShell владеет presentation/
backdrop, а keyboard/task policy — consumer hooks. Их CSS Modules и явные shared
imports сохранены из A01/A07, новых globals нет; тесты используют synthetic HTTP.

R4 (2026-12-24): публичный Tabs/TabPanel подтверждён direct browser tests длинных
horizontal/vertical списков, aria links/roving/disabled/removal и local scroll без
перемещения внешнего контейнера. Actual Settings/Analytics/ASR сохраняют панели/
draft при refresh/filter/resize и minimize/reopen. Runtime реализации не менялись;
16 новых tracked cases используют synthetic HTTP, общий suite содержит 60 cases.
Controlled fallback selection остаётся политикой потребителя, не автоматической
мутацией value внутри Tabs.

R3 (2026-12-24): React Checkbox/Switch сохраняют отдельные native selection/boolean
контракты. Legacy switch стилизуется только под body[data-legacy-ui] по явному
legacy-switch/role=switch у preferences/plugins/MCP; export selection остаётся
checkbox. selection.css подключён legacy style.css, React его не импортирует.
Tracked browser cases проверяют React consumers и реальные legacy fragments/CSS
без legacy bootstrap; backend assembly проверяет markers. Детали — R3 карты аудита.

R2 (2026-12-24): WindowShell/FilePicker/Analytics повторно проверены как реальные
потребители Button в tracked browser suite (12 новых cases, всего 28). Actions
не submit, Save submit явный, pending задаёт consumer через disabled/aria-busy и
mutation lock. Button не управляет async task lifecycle; дополнительного loading
prop нет. Полный контракт — components/README.md, команды — docs/TESTING.md.

R1 (2026-12-24): [реестр CSS owners/consumers и каскада](../memory/react-style-ownership.md) фиксирует глобальные tokens/base, modules и явные compatibility imports. Legacy CSS обслуживает fallback и не входит в React cascade.

## Публичная библиотека (A10, 2026-12-24)

API и типы явно экспортируются components/index.ts; каталог, defaults и примеры —
components/README.md. Public entry рекомендуется, public leaf imports тоже
поддерживаются. Внутренние зависимости — sibling leaves; собственный barrel и
feature implementations не входят в библиотечную композицию. App Sidebar не
публичный primitive. Существующие CSS Modules layout imports остаются явными.

Toast/ToastTone/ToastStackProps/ToastsController доступны потребителям. Select
single-value: multiple/size исключены из Props; choose dispatch native change
вызывает настоящий React event, включая nativeEvent и стандартные методы.
FilePicker не добавляет legacy global class для selection.

`test:react:types` проверяет public props/refs/events и неверные варианты;
react_library_api.test.mjs — export registry/catalogue/import rules; A09 browser
suite — реальное событие и native consumers. A01–A10 структурно завершены;
remaining engine/parity gaps и R-пакеты остаются отдельной очередью миграции.


## Integration tests (A09, 2026-12-24)

`npm run test:react:browser` выполняет tracked tests/browser fixtures в настоящем
Chromium через Playwright/Vite. Public controls и actual main.tsx импортируются без
component/JSX/CSS подмен; HTTP synthetic, без пользовательской БД и движков.
16 cases покрывают primitive/native contracts и потребителей Settings/ChatComposer
в desktop/mobile light/dark. Нет браузера — команда завершается ошибкой.
Команды и границы доказательств — docs/TESTING.md. Bounded hook/transpile unit tests
остаются отдельным слоем; browser suite не подтверждает real generation/engine parity.

Select accessible name берётся из associated label (field span или plain text) без
контента выбранной опции; aria-labelledby передаётся trigger и portaled listbox.
Native disabled fieldset, focus и роли проверены реальными browser controls.


## Entry и граница legacy (A08, 2026-12-23)

Backend /ui/ и /ui/index.html, совместимый /ui/gui_html.html используют guarded
React document handler. /ui, /ui/react, /ui/react/ и /ui/react/index.html направляют
GET/HEAD на /ui/index.html (307), исключая прежний raw static index без проверки
свежести. Source checkout с missing/stale build даёт 503, не legacy; fresh build
отдаёт React. Без React sources допускается готовый dist без source manifest,
а при отсутствии dist — assembled legacy. /ui/legacy.html всегда явный fallback.
/ui/react/assets/* обслуживается specific mount раньше /ui; Vite dev URL не изменён.

Полный React local import graph допускает frontend/js/{markdown,chat_model_catalog,
ollama_install,runtime_diagnostics}.mjs. Их существующие legacy callers сохранены;
это DOM-независимые helpers, не controllers. shared/richText отображает formatter
classes в RichText.module.css, shared/diagnostics вызывает allowlisted diagnostics.
Shared favicon Vite включает в сборку. React не импортирует legacy styles/bootstrap.

Legacy frontend/index.html + partials/js/app.js/CSS/assets сохранены для fallback
и старых deployments; удаление frontend/ сломает и fallback, и shared helpers.
Наличие этих файлов не означает отсутствующие React-экраны. Текущие route/API
контракты и Chrome entry/asset проверки записаны в A08 карты аудита; настоящие
движки и все сценарии legacy этим структурным этапом не подтверждаются.


## Select и динамические стили (A07, 2026-12-23)

Select.module.css владеет trigger/listbox/option styles; глобально использует только
тему body, не host IDs/feature ancestors. Native props дополнены density=regular/
compact: минимум 44px или 36px/13px; compact в контейнере уже 800px возвращается к
44px. ASR задаёт compact явно; приоритет variant защищает высоту от Fields CSS.
SelectProps доступен из components/index. className — явный override потребителя.

Inline style остаётся для runtime popup geometry, процентов context/download и
числа/индекса Thinking-сегментов. Статические отступы/рамки/анимации принадлежат
modules; indeterminate download имеет собственные keyframes и reduced-motion.
ConfirmDialog комбинирует Controls row/end classes напрямую, без повторного lookup
hashed class в другом CSS Module.

Chrome проверил isolated Select с настоящими styles/tokens без feature/base CSS и
App consumers Chat/Settings/ASR/TTS в light/dark desktop/mobile, включая popup bounds,
keyboard/disabled/local scroll/focus, touch density и end alignment подтверждения.
HTTP в App-сценариях синтетический; двигатели и model downloads не запускались.


## Владение настройками (A06, 2026-12-23)

SettingsDialog координирует выбор раздела/профиля, form values, status/mutation lock,
callbacks панелей и runtime/storage/reset actions. Предметные состояния разделены:

- useSettingsInventory: профили, каталоги, голоса, downloads и request revisions.
- useSettingsDrafts: независимые dirty/scope owners profile/model/pipeline;
  useProfilePreferencesSave принимает только успешно сохранённые поля PATCH.
- useSettingsModelDrafts: model/pipeline loading, overrides, readiness, scoped
  hydrate/save/reset acceptance. settingsFormValues нормализует значения;
  settingsModelPersistence выполняет serialization/HTTP.
- useSettingsTransfer: preview/selection/create/import/cleanup и duplicate-operation
  lock; SettingsTransfer — UI selection и единственный import input. Наблюдение
  экспортной задачи и cancel/reopen принадлежат useModelExportTask.

Закрытие окна не отменяет export task: поздняя acceptance сохраняет task ID,
reopen возобновляет наблюдение. Устаревший import-inspect очищает upload; успешный
import обновляет Chat/ASR/TTS inventory даже при закрытом view. Поздние model/
pipeline ответы проверяют scope; статус import относится к исходной ревизии view.

Chrome в четырёх комбинациях темы/ширины проверил реальные profile/model_settings
API на временной синтетической SQLite: save/reset/switch/autosave/reopen/error retry.
Transfer lifecycle проверен с synthetic HTTP, включая refresh трёх каталогов.
Архивация настоящих моделей и движки этим результатом не подтверждаются.


## Корневая композиция (A05, 2026-12-23)

App вызывает useAppController и ApplicationView; ApplicationView соединяет
ApplicationWorkspace и ApplicationOverlays. В корневом JSX нет API, state/effects
или предметных inline handlers. Workspace отвечает за layout chat/sidebar/dock,
overlays — за composition settings/tools/confirmations/notifications. Они получают
typed ComponentProps группами и передают handlers как props. Styles —
ApplicationWorkspace.module.css. Эти app-specific композиции не UI primitives.

useAppController сохраняет shell state, effects, send/query assembly, reasoning,
model PATCH/preload и drop classification. applicationActions — stateless factory
именованных UI commands. useChat остаётся единственным владельцем task transport,
scoped messages/model/session state и reconnect/cancel; useAttachments — media state.
Scope keys MessageList/VoiceRecorder/ToolsWorkspace и profile key EmbeddingOffer
сохранены. Wait/opening tokens защищают новый draft/открытое окно от позднего ответа.

Проверки actual controller/action/wait machine с synthetic boundaries дополняются
настоящим Chrome App + synthetic HTTP/SSE: send/early cancel/stream/reconnect replay,
profile switch/resume, late tool acceptance и scoped model update (4 комбинации темы и ширины);
drop/dismiss (2 ширины). Реальные движки не запускались: Ollama не отвечает.
Это выполненный структурный A05, а не утверждение о полной live engine parity.


## Навигация вкладок (A04, 2026-12-22)

Общий `components/Tabs` с `TabPanel` используется SettingsDialog, ASR results и
детализацией Analytics. Action Button не используется для tab navigation.
Horizontal strips поддерживают Left/Right, vertical — Up/Down; Home/End,
wrap, disabled skipping, native Enter/Space и roving tabindex общие.
Focus preventScroll + локальный scroll tablist не перемещают страницу.
Неизвестный или disabled value оставляет первую доступную вкладку в Tab-порядке;
consumer отвечает за value/panel content, Tabs не выбирает значение сам.
`TabPanel` задаёт role/id/aria-labelledby/tabIndex=0 и сохраняет hidden children.

Settings и analytics используют один динамический panel host с актуальным
aria-labelledby. ASR — четыре смонтированные панели с useId IDs, скрытые через
native hidden; textarea/черновик сохраняются при переключениях. Analytics
использует vertical desktop sidebar и horizontal mobile tablist, синхронизируя
media-query с aria-orientation. Date/filter refresh не сбрасывает выбранный view.
Сценарии подтверждены Chrome с synthetic HTTP и отдельным real Tabs fixture;
интеграции движков этим не подтверждаются. Прямые контракты/consumer harness
проверяют дополнительное поведение при disabled/removal и inventory updates.


## Общие кнопки действий (A03, 2026-12-21)

`components/Button` — обычные save/reset/download/cancel и другие actions всех
React features. Native props и ref передаются одному button DOM-элементу;
по умолчанию type=button. Для отправки формы обязателен type=submit.
Варианты primary/ghost/danger, размеры regular/compact/icon, fullWidth и className
позволяют задавать назначение и layout. Busy controllers передают disabled и
свой текст/status; отдельный loading prop не вводился.
Base/variants/theme/focus — Button.module.css. Controls.module.css хранит rows,
status badges и только временные CSS aliases на Button для semantic anchors. ASR view navigation использует Tabs (A04). Специализированные Select/menu/radio/history/
sidebar handle/microphone/dock controls сохраняют собственные native реализации;
Markdown code-copy остаётся HTML из formatter с отдельным scoped оформлением.

Chat/RAG/MCP submit и non-submit actions проверены с настоящим React DOM в Chrome
и synthetic HTTP (light/dark,1200px/390px); дополнительно SSR тесты реальных форм
исполняют реальный Button. Native form validation, Enter/Space, disabled и
отмена MCP edit без отправки сохранены. Это не проверка реальных движков.


## Checkbox и Switch (A02, 2026-12-20)

Выбор нескольких моделей для экспорта использует `components/Checkbox`:
оборачивающая label, native checkbox и ref для indeterminate select-all.
В select-all учитываются только selectable модели; disabled позиции не попадают
в выбранный набор. Пустой preview не считается выбранным целиком.
Boolean preferences LLM/Vision/ASR/pipeline/plugins/RAG используют `Switch`:
native checkbox с role=switch; consumer обязан связать label. Native Space,
checked и disabled сохраняются, включая disabled от родительского fieldset.
Оба компонента имеют собственную focus-visible рамку в CSS Module, независимо
от theme/checked box-shadow. Checkbox визуально остаётся native квадратом.

Chrome со synthetic services подтвердил selection/indeterminate/keyboard/labels,
export payload и блокировку повторного переключения во время pending save,
light/dark на 1200px/390px. Это не проверка archive engine или реальных профилей.


## Владение стилями React (2026-12-20)

`react/src/main.tsx` подключает только глобальные `styles/tokens.css`
(переменные и theme tokens) и `styles/base.css` (reset, document, native defaults).
Компоненты и feature screens импортируют соседние `*.module.css`;
`shared/Controls.module.css` и `Typography.module.css` задают общие правила,
`components/Fields.module.css` — поля. Cross-module классы импортируются через
`@value`; контекст контейнера задают явные data attributes и стабильные host IDs.
`:global` разрешён для document theme и host IDs, не для legacy class names.
`react/src/styles.css` удалён, `frontend/css/style.css` React не импортирует.
Legacy assets обслуживают отдельный fallback и не определяют React cascade.
A03 завершён: обычные actions используют Button; специализированные native
controls и CSS aliases перечислены в контракте A03 выше.
`shared/richText.ts` адаптирует классы HTML из formatter к `RichText.module.css`
для чата и результатов RAG; formatter по-прежнему экранирует пользовательский текст
и регистрирует code blocks для копирования.
Динамические style props (popup position, progress, вычисленная геометрия)
не относятся к статическому CSS и остаются в контроллерах компонентов.

`react_style_ownership.test.mjs` компилирует реальные CSS Modules и проверяет
ссылки JSX на классы, разрешённые global boundaries и импорты stylesheet.
Это дополняет браузерные проверки и не подтверждает работу реальных движков.

Analytics filters: «Сбросить фильтры» очищает выбранный профиль и обе даты,
возвращает область «Всё приложение»/«За весь период» и запускает загрузку без
profile/date query parameters. Кнопка неактивна, если фильтры уже пусты.
Выбранный раздел детализации при сбросе сохраняется.

UI-библиотека (2026-12-19): public exports в react/src/components/index.ts,
каталог, контракты и примеры — react/src/components/README.md. WindowShell
подключён к Dialog (ASR/TTS) и SettingsDialog; SidebarPanel — к главному sidebar
и ASR history. Feature composition не считается универсальным UI примитивом.
ASR/TTS и настройки открываются на весь viewport (включая mobile); app header
содержит только «Свернуть»/«Закрыть», Settings — только «Закрыть». Resize handle,
drag и maximize actions не используются. WindowShell задаёт presentation,
keyboard/focus и task lifecycle принадлежат вызывающим контроллерам. Обе app
кнопки пока вызывают прежний onClose: workspace сохраняет visited mount/dock;
это не отмена фоновой задачи и не отдельная семантика выгрузки приложения.
ASR workflow-полоса удалена полностью по пользовательскому уточнению; режимы
анализа и серверный pipeline сохранены. Старый useToolWindow.ts больше не
импортируется рабочей оболочкой; legacy CSS не удалён из fallback.

Общий SidebarPanel (2026-12-19): controlled shell используется основным
sidebar и ASR history. Variant main сохраняет прежние layout/classes и
выносит handle за inert aside; variant tool содержит title→search→actions→list
и боковой handle вне скрываемого content. Collapsed content hidden+inert;
handle имеет aria-controls/expanded и остаётся доступным клавиатуре.
История ASR больше не имеет текстовой кнопки «Скрыть/Показать», desktop actions
30px с короткими подписями, search над actions. Collapsed desktop width28px
(вместо прежних110), mobile — полоса44px высотой. Сохраняются auto-open и
collapse on successful selection; API/history данные не менялись.

ASR Studio layout/history/modes (2026-12-19): логика сверена с dev
asr-tool.js/asr-output.js/profile-preferences.js. История открывается при каждом
показе Studio (это имеет приоритет над прежним collapsed preference), успешный
выбор записи открывает Text и сворачивает историю. Запоздалый history GET не
заменяет более новый выбор/редактирование. TTS history preference не меняется.
Full analysis при выключенном gate нормализуется в smart_summary; mode selector
блокируется во время операции. Summary → action summary/preset fast,
smart summary → action smart_summary/preset balanced. Full по-прежнему требует
настройки и подтверждения нагрузки.
Расположение ASR определяется шириной окна через inline container, не всей
страницы: от 800px — 3 панели с отдельной прокруткой, без общего
скролла; ниже — последовательная раскладка с доступным общим скроллом. Compact
desktop controls 36px, mobile44px. Полоса этапов workflow удалена.
Неготовая модель блокирует mic в Studio и показывает объяснение подготовки.

Предпочтения Studio (2026-12-19): React восстанавливает и сохраняет старые
localStorage keys каталогов chat/asr/tts (*_library_open), раскрытия pipeline
(localcortex_simple_asr_pipeline_settings_open), а также localcortex_simple_asr_history_collapsed,
localcortex_simple_tts_history_collapsed ("1"/пустая строка) и
localcortex_simple_asr_analysis_mode (summary/smart_summary/full). Неизвестный
режим анализа нормализуется в smart_summary. Проверка готовности моделей и
полного анализа продолжает действовать независимо от сохранённого режима.

Карточки загрузок (2026-12-19): SettingsDownloads отображает одну карточку
на source+model/voice, независимо от числа task IDs в inventory. Активная
попытка имеет приоритет, иначе выбирается последняя по started_at/created_at.
React key стабилен по source+target: retry обновляет существующий DOM-элемент,
а cancel/retry используют данные выбранной текущей попытки. Это действует
также в compact views и после восстановления inventory. Сырые задачи остаются
в mergeDownloads для polling и guards; серверная история не удаляется и
разные providers/tags/voices не объединяются.

Диктовка (2026-12-19): перед отправкой аудио VoiceRecorder проверяет readiness
выбранной модели через /whisper/models. Неготовая модель не получает upload;
ошибки записи/распознавания передаются через onError в видимую ошибку чата,
а не только title/screen-reader status. Completed с пустым text не считается
успехом; нормальный result.text дописывается в draft. Failed — terminal state.
ASR preparation с unknown percent показывается indeterminate; error task
не показывает 100%, оставшихся от загрузки файлов.

RAG/аналитика (2026-12-19): RAG actions имеют одинаковую высоту 44px,
FilePicker не добавляет отдельную подпись, растягивающую flex row. Поиск и
найденные фрагменты раскрываются через native details; длинные фрагменты
форматируются shared safe Markdown helper и прокручиваются внутри 360px region.
Analytics breakdowns — навигация «Модели / Инструменты / Даты / Профили /
Все разделы» и одна область отчёта постоянной высоты: 420px desktop, 360px
при ширине до 700px. Выбор раздела не сдвигает соседние блоки, таблицы
с sticky headers и переносом названий прокручиваются внутри общей области.
«Все разделы» показывает четыре таблицы по тем же фильтрам. Без дат запрос
не ограничивает период, UI подписывает «За весь период»; частичные границы
и UTC также отображаются явно. При смене фильтра старые totals
очищаются до ответа. Browser timeout в shared API получает понятный русский
текст, Settings metadata errors подписаны источником; это не устранение причины
server timeout. Проверки/границы browser fixture — в карте миграции.

React composer follow-up (2026-12-19): статистика контекста загружается при
выборе чата и начале/окончании операции независимо от popup. Во время busy
ChatUsage делает refresh раз в 5s без параллельных запросов; scope cleanup
abort-ит старый fetch. Context — used/limit из provider metadata; input/output
— накопленные counters, без знаменателя. Thinking — totals.thinking_tokens,
только при capability в metadata выбранной модели. Данные не оцениваются
локально, неизвестные counters остаются «Нет данных». State ChatUsage обновляет
сам индикатор, без изменения состояния App при получении статистики.
Dock содержит только ASR/TTS; RAG/OCR/Vision остаются диалогами. Popup ChatUsage — portal в body с visualViewport positioning и ограничением
высоты, чтобы не обрезаться composer или краями мобильного окна. Compact
диктовка: SVG mic, recording glow, transcribing spinner + stop-square.

Запуск React (2026-12-17): `npm run dev` из корня запускает launcher
`--react-dev`, backend и Vite с фактическим API-портом и совместным lifecycle.
Для готовой сборки: `python3 run_localcortex.py --no-reload` (`npm start`).
Launcher проверяет content hashes `react/dist/source-files.json` и автоматически
пересобирает устаревший UI; ошибка сборки прекращает запуск. Совпадающая сборка
не требует npm. Direct backend UI route в source checkout возвращает HTTP 503
при missing/stale build; fallback остаётся явным `/ui/legacy.html`. React HTML
имеет Cache-Control no-store. Изменения `dist` не нужны в режиме Vite/HMR.
Повторная отправка чата до React rerender блокируется по operation ref.

Селекты и меню React (2026-12-14): `Select` использует button-combobox и
portal-listbox; скрытый native select сохраняет контракт controlled onChange.
Стрелки/Home/End пропускают disabled options, Enter/Space подтверждают выбор,
набор текста ищет по префиксу, Ctrl/Cmd-комбинации не меняют значение.
Escape закрывает только popup; Tab закрывает его и продолжает обход формы.
Обновление inventory сохраняет активную опцию по value, если она доступна.

Меню действий композера, диктовки и диалога используют роли menu/menuitem,
стрелки/Home/End, Escape с возвратом фокуса и Tab к соседнему контролу.
Контекстное меню диалога и выбор модели диктовки доступны через Shift+F10.
Меню закрываются при клике/переходе фокуса наружу и потере фокуса окна.
Escape всплывающего меню не закрывает родительские Settings/sidebar; после
закрытия мобильной sidebar фокус возвращается на её кнопку.
Вкладки Settings поддерживают стрелки/Home/End и один tab stop; активный
tabpanel связан с выбранной вкладкой.

`shared/popupPosition.ts` ограничивает fixed popup по visualViewport,
выбирает открытие вверх/вниз и доступную высоту со скроллом. Composer/Select
пересчитывают позицию при resize/scroll; Select закрывается при уходе trigger
из области видимости. Context/voice menu закрываются при внешнем scroll/resize.
Длинные названия options переносятся, строки Select/composer/voice имеют
минимальную высоту 44px. Проверки Chrome с синтетическим API, viewport и
границы покрытия перечислены в карте миграции; реальные устройства и
экранная клавиатура этим не подтверждены.

Каталоги/загрузки React (2026-12-14): принятая задача остаётся в локальном
списке до появления в server inventory. Poll работает при закрытых Settings,
не перекрывает собственные запросы, повторяет временные ошибки с backoff;
metadata requests имеют timeout 15s. Ошибка обновления видна и не превращает
последний подтверждённый inventory в пустой список. Это относится также к
HTTP 200 `/models` с `error=model_runtime_unavailable`. Потерянный ответ mutation
вызывает перечитывание inventory, без автоматического повторения POST.

Изменение установленного inventory уведомляет App: чат перечитывает LLM,
ASR/TTS Studio получают inventoryRevision и обновляют свои списки, сохраняя
редактируемый текст. Refresh голосов не отменяет текущую synthesis. Удалённая
LLM заменяется доступной либо пустым выбором; пустой selectedModel передаётся
в Settings, где save/delete недоступны. Custom Ollama model tag используется
вместо digest, включая поиск Thinking metadata. Установленная Vision-only
модель остаётся в Vision и не добавляется в обычный chat picker.

Карточки различают наличие файлов и готовность runtime. Whisper с весами без
готового runtime предлагает подготовку; неготовая модель отмечена в Settings
и Studio, её нельзя выбрать из библиотеки или отправить manual transcription.
Недоступный локальный голос нельзя выбрать из каталога. Повторные download,
update, delete и retry блокируются для цели с активной загрузкой. Progress
показан на вкладках LLM, Vision, ASR, TTS и в System: числовой процент только
если сервер передал его/счётчики байтов; Piper без процента — indeterminate.

Server cancel существует только для Ollama (`/models/pull/{task_id}/cancel`).
Whisper prepare и Piper download не предоставляют cancel API: UI явно сообщает
об этом, не посылает выдуманный endpoint и не выдаёт закрытие окна за отмену.
Cancelled/error задачи допускают retry; запуск установки Ollama требует
подтверждения. Ручной установщик использует общий `ollama_install.mjs`: из
pull/run извлекается только model ref, run не выполняется, shell input
отклоняется до HTTP. Ручной refresh Piper catalog передаёт force_refresh=true.

Подтверждение: browser production build и actual HTTP routers с synthetic
inventory/worker services, temporary SQLite. Проверены install/progress/cancel/
retry/update/delete, background completion и reload, согласование picker и
mounted Studio, ошибки/recovery и потерянный ответ POST. Настоящие модели не
загружались и не удалялись; остановка реального worker/качество inference и
mobile/dev HMR этим стендом не подтверждаются. Подробности — в карте миграции.

Настройки ASR/TTS в React (2026-12-14): pipeline имеет отдельный SettingsDraft
по профилю и открытию окна. Переход на другую вкладку и refresh после autosave
сохраняют изменённые стадии и Thinking. Save/reset применяют возвращённый API
snapshot только к исходному scope. Во время загрузки/после её ошибки stage
controls, Thinking, save и reset заблокированы; неверные temperature/max tokens
дают ошибку без записи. Без сохранённого pipeline override Thinking показывается
как Off, как в actual ASR `_resolve_settings`; явно сохранённый Auto сохраняется.
Boolean/legacy aliases приводятся к On/Off.

TTS settings обновляют локальные голоса независимо от удалённого каталога:
ошибка каталога видна, но не мешает выбрать локальный голос. Ошибка списка
локальных голосов блокирует его stale selection и сохранение до refresh.
Отсутствующий сохранённый voice_id виден как недоступный; TTS Studio не
подменяет его другим голосом и блокирует generate. Кроме autosave есть
«Сохранить параметры TTS» для повторной попытки после ошибки. Изменение голоса
в Settings передаётся уже смонтированному TTS Studio через обновление профиля.
Скорость профиля читается из строкового API значения как number для UI,
а в preferences PATCH отправляется строкой; `/tts/process-speed` сохраняет
числовой контракт. ASR Studio использует сохраняемые диапазоны beam 1–10,
threads 0–32 и те же fallback defaults, что настройки (ru, beam 5, threads 4).

Подтверждение: browser production build, два synthetic профиля/голоса,
реальные profile/model-settings routes и временная SQLite. Проверены сохранение,
переключение, reopen, pipeline reset/Thinking, ошибки/retry и поздний reset
после смены профиля. Multipart ASR request использует сохранённые model,
prompt_preset, beam и threads; TTS generate/process-speed — voice/provider/speed.
Тестовые speech endpoints записывают запросы и возвращают synthetic completion:
настоящие Whisper/Piper/Ollama, качество речи, длительная inference и загрузки
не запускались. ASR diagnostics directory callback на стенде подменён; работа
с файловой системой diagnostics не подтверждена. Дополнительные детали
и границы проверок находятся в карте миграции.

Черновики React SettingsDialog разделены на профильные поля (включая Vision,
ASR/TTS и residency) и overrides выбранной LLM. SettingsDraft отмечает поля,
которые пользователь изменил: refresh после автосохранения соседнего toggle
обновляет только чистые поля. Успешное сохранение снимает отметки только с
отправленных полей. Profile hydration не сбрасывает LLM overrides, а обычный
refresh профилей не запускает повторную загрузку model settings. Save/reset
модели применяет возвращённый API snapshot к соответствующему model scope.
Сброс LLM не сбрасывает Vision или черновик описания/персоны профиля.

При смене профиля, смене модели или повторном открытии соответствующий
черновик начинается с сохранённых значений; закрытие не сохраняет правки
автоматически. Повторное открытие незавершённого создания возвращает активный
профиль. До свежей загрузки профилей текущего открытия редактирование
блокируется; save/reset LLM требуют успешной загрузки текущей модели.
Ошибки остаются видимыми, не очищают черновик и позволяют исправить/retry.

Проверка 2026-12-14: браузер Chrome, production React build, два синтетических
профиля и две модели; реальные FastAPI profile/model-settings routes и
временная SQLite. Подтверждены autosave/draft isolation, сохранение единиц
Vision (MB/megapixels), переключение, reset, reopen, ошибки валидации 422 и
Thinking On/Auto с синхронизацией header. Остальные сервисы стенда — stubs,
модели не запускались. Ошибки загрузки profiles/model settings и записи
профиля дополнительно подменены через fetch в браузере: ошибка видна,
соответствующие записи заблокированы, после восстановления/reopen/retry
читаются сохранённые значения. Это не проверка полного server middleware,
dev StrictMode, медиа, всех числовых границ или остальных разделов настроек.

React SettingsDialog блокирует повторную операцию синхронным ref до первого
await, не ожидая render состояния busy. Блокировка освобождается и при ошибке;
завершение старой операции не показывает «Готово» в повторно открытом окне.
Проверены actual coordinator и loading effects с отложенным mock HTTP:
готовность scope появляется после успешной загрузки, ошибка оставляет scope
неготовым, отменённый ответ другого профиля не заменяет текущие LLM/pipeline.
Это проверки callback/effect, без React DOM, browser и настоящего API.

Каталоги React настроек защищены от ответов не по порядку: profiles, models,
ASR и TTS имеют независимые счётчики запросов; применяется только последний
snapshot. Для TTS успешные части library/voices/downloads применяются независимо
в рамках актуального refresh; ошибки оставшихся частей показываются явно.
Обратный порядок ответов покрыт проверками actual callbacks с mock HTTP.

React разрешает сохранить LLM/pipeline только после успешной загрузки
настроек текущего scope. Ошибка загрузки оставляет сохранение недоступным;
смена профиля/модели требует нового успешного ответа. Проверка scope есть
и в обработчике сохранения. Для LLM и ASR pipeline browser failure scenarios
подтверждены на описанных выше изолированных стендах.

В React значения профильных настроек ASR, TTS и общих переключателей имеют
явные defaults: отсутствующее значение при смене профиля не наследуется от
ранее открытого профиля. Проверка преобразования выполнена на синтетических
данных; браузерное переключение неполных профилей остаётся непроверенным.

React использует общий `canSend` для composer и отправки из OCR/ASR:
busy, отсутствие профиля/модели и image upload/error запрещают отправку.
Общий send дополнительно проверяет uploads. Инструмент закрывается только
после принятия запроса; повторное открытие защищено revision от позднего
accepted callback. На synthetic browser стенде подтверждены upload gating,
передача attachment_ids и сохранение повторно открытого OCR; настоящее
хранение изображений и media engines не участвовали.

Сохранение/сброс model settings из React SettingsDialog уведомляет App;
revision передаётся в ThinkingControl через props. Контрол перечитывает
overrides, обновляет выбранный режим и использует свежий snapshot при
следующем toggle. Это устраняет рассинхронизацию шапки и откат других
model overrides после сохранения полной формы. Browser mock и component
regression проверяют Thinking и сохранность output_tokens; реальный
Ollama worker не использовался.

React настройки профилей различают edit/create, как legacy: selector
«Создать новый профиль» открывает пустой черновик, не меняя активный профиль
чата. До создания нужен непустой name; save/delete существующего профиля
в create mode отсутствуют и запрещены обработчиком. Выбор существующего
профиля возвращает его поля. Последний профиль удалить из UI нельзя.
Создание и переключение проверены в synthetic browser smoke; реальная DB
не участвовала, подробности и границы доказательств — в карте миграции.

React ранний Stop до получения task id проверен в mock browser сценарии
с задержкой task create 4 секунды: клиент отменяет полученную задачу scoped
POST, не открывает позднюю session автоматически и сохраняет prompt.
Серверный model worker этим сценарием не проверен.

React ASR/TTS используют переносимую шапку с общей группой window actions;
малый viewport автоматически разворачивает окно и скрывает ручной toggle.
Select ограничены шириной поля. При открытии/смене инструмента scroll тела
сбрасывается, редакторы посещённых инструментов сохраняются. На mock browser
стенде 320×740 подтверждены доступность кнопок, отсутствие пересечения ASR
Select, вставка ASR editor в composer и переход из прокрученного ASR в TTS
с scrollTop=0. Media engines этим smoke не проверены.

React header на мобильных viewport размещает selector модели под строкой
заголовка и action buttons; thinking получает отдельную строку, если доступен.
Это предотвращает перекрытие selector с RAG/theme/settings. На synthetic
browser стенде проверены 320px/390px portrait, 844×390 landscape и 1200×900
desktop; детали сборки и границы проверки — в карте миграции.

В отдельном mock SSE browser сценарии первый поток принудительно закрыт после
трёх событий, второй повторил события с начала. Два network GET подтверждены;
итог содержит 12 строк без повторов и завершённый UI. Проверка не использует
реальный model worker; промежуточный replay DOM не измерялся.

Mock browser offline smoke подтвердил, что poll переживает краткий
ERR_INTERNET_DISCONNECTED и после восстановления сети доводит ответ до конца
без повторной line0. Отдельное SSE переподключение этим не доказано.

На mock browser стенде проверены focus настроек, первый Tab, Escape открытого
Select без закрытия настроек, второй Escape с возвратом focus к trigger.
Reload активного чата восстановил prompt/Stop и завершился ответом без
повторной line0 в итоговой карточке. Полный сценарий реального worker и
сетевого reconnect остаётся pending.

Browser smoke React 2026-12-13 на изолированном mock HTTP/SSE подтвердил
отправку, видимый поток, scoped Stop и очистку UI при смене профиля во время
генерации. Это не подтверждает настоящие workers и reconnect; детали среды
и ограничения записаны в [карте миграции](../memory/react-migration.md).

React Dialog и настройки используют общий `useDialogKeyboard`: начальный
focus, возврат к прежнему подключённому элементу, Tab внутри modal и Escape
только верхнего видимого dialog. Плавающие студии не ограничивают Tab.
Проверено mock DOM/hook сценарием; реальный browser focus остаётся pending.

React Select учитывает disabled fieldset при обработке клавиатуры и начинает
ArrowUp с последнего enabled пункта при пустом выборе. Синтетически проверены
также пропуск disabled options и Escape для dropdown; browser keyboard/focus
остаётся pending (`tests/frontend/react_select_keyboard.test.mjs`).

React предлагает настройку семантического поиска, когда composer пуст и нет
других окон/операции чата. Отметка предложения использует legacy ключ
`localcortex-semantic-setup:<profile>:<model>`. Установка требует подтверждения;
после принятия install-запроса открывается RAG. Поведение проверено synthetic
hook-тестами; реальная загрузка embedding и browser pending.

React analytics игнорирует ответы отменённых загрузок при смене фильтра.
Порядок ответов проверяет `tests/frontend/react_analytics_scope.test.mjs`
с mock hooks/HTTP. Vision cache summary отменяется при смене вкладки/profile,
а ASR pipeline не применяет отменённую загрузку; эти два пути пока проверены
только по коду и сборкой.

React usage popover игнорирует ответы отменённых запросов после смены сессии
или закрытия окна. Обратный порядок ответов проверен синтетическим hook-тестом
`tests/frontend/react_chat_usage_scope.test.mjs`; браузерная проверка pending.
Загрузка overrides модели также проверяет abort перед изменением формы;
для этого пути пока подтверждены только код и сборка.

## React в текущей ветке миграции

При наличии `react/dist/index.html` маршруты `/ui/`, `/ui/index.html` и
`/ui/gui_html.html` отдают React-сборку; `/ui/legacy.html` открывает прежний
интерфейс. В source checkout без актуальной сборки эти маршруты возвращают HTTP 503 с командами запуска; legacy доступен явно.
Сборка React: `npm run react:build`. В изолированной проверке маршрутизатора
подтверждены GET и HEAD для обоих вариантов, alias, redirect `/ui` и раздача
синтетического asset. Это не подтверждает пользовательские сценарии React.
Состояние миграции и границы проверок — в [карте](../memory/react-migration.md).
React transport (`react/src/features/chat/taskClient.ts`) сохраняет SSE-соединение
при нативном сетевом `error`, позволяя EventSource восстановиться; sequence
отдельно фильтрует повторные delta и reasoning. Poll повторяет сетевые ошибки,
HTTP 5xx и 429 до общего deadline. HTTP 4xx (кроме 429) и payload `error`
завершают ожидание. Deadline и внешний abort закрывают SSE, таймеры и текущий
poll-запрос. Это отмена клиентского наблюдения; серверную отмену выполняет
`useChat` отдельным scoped POST `/cancel`.

Семь синтетических unit-проверок actual React transport проходят командой
`node --test tests/frontend/react_chat_task_transport.test.mjs`; HTTP helper и
EventSource замоканы. Браузерный reconnect и server cancel этим не доказаны.

«Новый чат» очищает локальный экран без POST `/sessions`: session создаётся
backend при первом принятом prompt без session_id. Повторный клик очищает draft
и вложения даже при уже пустом чате. Позднее принятие предыдущего запроса не
открывает оставленную session. Асинхронное delete сессии проверяет текущий
profile/session перед выбором следующего чата; удаление context дополнительно
сверяет id текущего транскрипта. Результат task-bound загрузки сообщений применяется только пока
наблюдается та же операция. Поздний ответ cancel не сбрасывает busy нового
запроса. `react_chat_scope.test.mjs` проверяет эти пять сценариев на actual hook с
заменой hooks/HTTP и отключёнными effects; это не browser/mount lifecycle test.

В React восстановлено контекстное меню истории: правый клик открывает
«Переименовать»; Escape возвращает фокус, клик снаружи, scroll/resize и смена
scope закрывают меню. Его визуальное и keyboard-поведение пока не проверено.

React chat drop принимает batch images либо один audio/video файл,
отклоняет directories и смешанные наборы. MIME и расширения классифицируются
в `features/chat/fileDrop.ts`, его синтетические unit-проверки проходят;
браузерный DataTransfer/drop и downstream ASR ещё не подтверждены.

React отображает streaming через отдельную адаптивную typewriter-очередь,
сохраняя полный текст сообщения источником истины. При отмене/ошибке и
prefers-reduced-motion очередь сбрасывается сразу; размонтирование очищает
таймер. `MessageList` учитывает wheel/touch/keyboard intent: вверх отключает
follow, вниз у края включает; End/jump возвращает вниз. ResizeObserver следует
за изменением высоты typewriter только при pinned. Queue unit tests проходят,
длинный streaming/scroll в браузере ещё не проверен.

Синтетический `test_react_chat_route_contracts.py` проверяет actual FastAPI
router с TestClient и mock storage/tasks: scope обязателен для poll/events/cancel,
чужой profile/session получает 404, SSE reconnect повторяет sequence с offset 0,
missing task меняет persisted message только при совпадении scope. Проверка
реальных worker cancellation, БД и browser transport остаётся отдельной.

Подтверждённый chat media drop передаётся в ASR `initialFile` и запускается
автоматически. При отмене до ответа POST клиент сохраняет возможность получить
task id и остановить поздно принятую задачу; upload может продолжаться до
принятия. Runtime ASR/StrictMode и фактическая остановка worker ещё не проверены.

Диктовка React освобождает поздний microphone stream после отмены ожидания
разрешения и tracks при unmount. Позднее принятие транскрипции после Stop
вызывает cancel без добавления текста к новому composer. Compact microphone
позволяет остановить ожидание разрешения; загрузка до acceptance может ещё
продолжаться. Три `react_voice_lifecycle.test.mjs` проверки используют только
mock media/HTTP/hooks; реальное разрешение/запись/worker требуют browser check.

Три `react_asr_lifecycle.test.mjs` сценария с actual TSX и mock hook effects
проверяют single-start после имитации StrictMode probe и Stop до принятия task.
Drop непосредственно в ASR принимает один media с подтверждением, отклоняет
image/mixed и не даёт browser открыть файл вместо приложения. Эмуляция callbacks
и lifecycle не заменяет браузерную проверку React/ASR.

React image attachment policy принимает MIME image/jpg наряду с image/jpeg,
PNG/WebP; count приводится к целому и ограничивается 1–10, невалидные byte
limits используют legacy defaults. Четыре unit-сценария проверяют эту политику
и поздний accepted upload после remove/profile change с mock hooks/HTTP;
браузерный upload/delete требует отдельной проверки.

React RAG context deletion очищает attached context индикатор только для того
же transcript id; API требует активную session, без неё действие отключено.
Chat/Vision export editors имеют разные React keys даже при одном source id.
Эти callback corrections подтверждены кодом/сборкой, browser сценарии pending.

Chat/Vision → RAG save прерывает клиентский запрос при unmount и не вызывает
completion callback после смены source/profile/session. Это не отмена уже
принятого сервером индексирования. Три mock component проверки подтверждают
endpoint/scoped edited payload и stale completion guards; synthetic TestClient
подтверждает обязательный session_id и передачу scope обоими API routes.
Live export/index и browser lifecycle всё ещё требуют отдельной проверки.

React OCR позволяет прекратить локальное ожидание и выбрать другое изображение;
late response остановленного запроса не заменяет новый редактор. Серверный
`/ocr/extract` не предоставляет task cancel, поэтому статус предупреждает о
возможном продолжении обработки. Insert/send передают trimmed edited text.
Два synthetic component tests подтверждают lifecycle/callbacks без OCR engine;
browser upload и распознавание изображения ещё не проверены.

React model-transfer preview показывает inventory model_id/family/size.
Экспорт сохраняет id при сбое наблюдения; network/5xx/429 автоматически
повторяются, close/reopen восстанавливает мониторинг. Cancel сначала прекращает
локальное наблюдение, затем вызывает существующий server endpoint; ошибка
cancel восстанавливает poll. Новый export/import заблокирован при активном
экспорте. Поздний inspect после закрытия Settings удаляет staged upload без
нового confirm; начатый apply import не объявляется отменённым.
Четыре unit monitor tests и три isolated router contracts проходят, но Settings
DOM/confirm/native download, valid bundle import и реальные модели не проверены.

React Plugins/MCP ограничивает открытый action preview текущим profile/session.
Смена scope очищает pending selection и старую busy state; request/operation
revisions блокируют late action snapshots и completion старой операции.
Stale confirm callback не отправляет privileged action в другом scope.
Два synthetic component tests проходят; реальные token/403/MCP approval и
исполнение tools требуют отдельной проверки на изолированном сервере.

Refresh profiles/models и scoped session lists в React используют request
revisions: поздний ответ старого refresh не перезаписывает новый inventory.
Синтетические hook tests проверяют обратный порядок завершения запросов;
браузерная гонка с реальным HTTP пока не подтверждена.

В React RAG/TTS доступно «Прекратить ожидание»: это прекращение локального
HTTP/poll, серверная индексация/генерация может продолжаться. API reindex/TTS
generate не имеет cancel endpoint; отдельная отмена download использует реальный
`/models/pull/{id}/cancel`. RAG «Обновить статус» возобновляет наблюдение;
TTS «Обновить голоса и историю» получает поздние server results. Scope/revision
и abort guards блокируют stale responses. Семь component unit-сценариев с
mock hooks/HTTP/player проходят; browser/media/index runtime остаётся pending.

Окно ожидания React knowledge-search принадлежит generation token конкретного
поиска. Completion/cancel старого поиска не закрывает новое окно и не меняет
новый draft; смена profile/session/new chat освобождает pending decision.
Stop до получения id удаляет optimistic query и отменяет поздно принятую
server task. Эти пути покрыты coordinator/mock-hook unit tests, browser/live
knowledge-search подтверждения пока нет.

RAG API reindex poll/profile status и обязательный session_id context delete
подтверждены synthetic TestClient contracts. TTS generate/history также
проверены с mock service; history endpoint текущего backend глобален и не
принимает profile scope. Это существующий контракт, не browser/live synthesis.

Описание ниже относится к legacy-интерфейсу.

## Legacy frontend (историческая структура)

FastAPI отдаёт статические assets из `frontend/`.

- HTML: `frontend/gui_html.html` и тематические фрагменты `frontend/partials/`;
- CSS entry: `frontend/css/style.css`;
- JavaScript entry: `frontend/js/app.js`;
- Markdown renderer: `frontend/js/markdown.mjs`;
- иконки: `frontend/assets/icons/`, включая `favicon.svg`;
- изображения: `frontend/assets/images/`, флаги — в `images/flags/`.


## Организация исходников

`backend/api/ui.py` собирает HTML из доверенных `<!-- include: partials/...html -->` перед отправкой `/ui/gui_html.html`. В браузер приходит полный документ, поэтому DOM существует до загрузки ES modules. Сборка не принимает пути от клиента; включения ограничены HTML-файлами внутри `frontend/partials/`, циклы запрещены. Для просмотра нужен штатный backend: обычный file:// или простой статический сервер эти включения не собирает.

`js/app.js` собирает приложение и запускает bootstrap. Отдельные ES modules отвечают за API, state/storage, чат и сообщения, профили/историю, модели, RAG, ASR, TTS, OCR, настройки и общие компоненты. `js/events/` связывает обработчики по тем же направлениям. Зависимости передаются обычными статическими import/export; framework и сборщик не нужны.

`css/style.css` содержит упорядоченные imports из `css/components/`: базовые правила, компоненты, light theme и responsive overrides. Порядок импортов сохраняет каскад.

Quality-команды запускаются из корня: `npm ci`, `npm run lint`, `npm run format:check`; применение форматирования — `npm run format`. Эти инструменты нужны при разработке, обычный запуск не требует Node.js или сборки frontend.

## Layout

Основные зоны:

- sidebar и chat/session navigation;
- floating topbar;
- message scroll/list и scroll-to-latest;
- composer с `+` actions, image picker и attachment strip;
- settings/modal surfaces;
- ASR, TTS и OCR tool docks;
- RAG и plugin/network panels;
- toast layer.

State частично хранится в profile preferences/backend, частично — в `localStorage` для чисто UI-настроек.

`ADMIN_TOKEN` не относится к обычному UI state: privileged action запрашивает его интерактивно, передаёт через `X-LocalCortex-Admin-Token` и хранит только в `sessionStorage`. Не переносите token в `localStorage`, URL или persisted profile preferences.

## Component conventions

### Buttons

- текстовое действие — обычная кнопка с понятным label;
- icon-only действие обязано иметь `aria-label` и `title`, если hover-help полезен;
- toggle синхронизирует `aria-pressed`, `aria-expanded`, `aria-selected` или `aria-checked`.

### Select

Видимый select использует `AppSelect`/custom picker. Native `<select>` может оставаться скрытым backing state, но не должен давать второй видимый control.

### Toast

Системные уведомления показываются под topbar. Normal chat lifecycle и download progress не должны спамить success/progress toast; ошибки, отмена и degraded recovery остаются заметными.

### Chat messages

Assistant card рендерится из persisted `message.status`. Optimistic placeholder не является источником истины. Markdown проходит через `markdown.mjs`; raw model HTML не вставляется напрямую.

После первого reasoning chunk у генерируемого assistant message появляется keyboard-accessible terminal icon `>_`. Read-only dialog сразу показывает накопленный reasoning и обновляется по SSE без повторного открытия; close/reopen сохраняет текущий live snapshot. После terminal state тот же dialog лениво загружает persisted reasoning. Escape/backdrop/close возвращают focus на исходную кнопку, а reasoning никогда не вставляется в body ответа.

Каждое непустое user message и completed assistant message имеет действие `Добавить в RAG`. Оно открывает общий editable title/text dialog; cancel ничего не индексирует, confirm отправляет только отредактированный текст. Vision export использует тот же dialog pattern.

Каждое непустое user и assistant message имеет действие `Скопировать`: общий clipboard path получает raw `message.content` выбранной карточки без Markdown-нормализации и показывает существующее подтверждение результата. User `Добавить в RAG` остаётся независимым действием.

RAG panel показывает безопасное состояние configured embedding generation: готовность, необходимость обычного ingest, необходимость semantic reindex, ошибку конфигурации или активную/failed operation. Переиндексация доступна только для `reindex_required`, требует отдельного подтверждения с названием модели и количеством chunks и блокирует конкурирующие source actions. Прогресс восстанавливается при повторном открытии/refresh, пока process-local task существует; после backend restart UI пересчитывает состояние через `/rag/status`, не показывает raw backend error и не запускает операцию автоматически.

Image composer принимает PNG/JPEG/WebP через picker, paste и multi-file drop. До отправки карточка показывает thumbnail, upload/error state и отдельную keyboard-accessible кнопку удаления. Обычная text paste не перехватывается, а backend settings остаются источником истины для count/byte/pixel/side limits. История загружает attachment metadata отдельно и рендерит ownership-checked thumbnail/media URLs, не binary data URI.

### Model state

Если chat-модель отсутствует, composer остаётся доступным для ввода, но отправка блокируется с понятным сообщением. Загрузка модели требует явного подтверждения.

В Settings → Chat / LLM `Thinking tokens` имеет default 4096, minimum 2048 и ручной диапазон до 32768; меньшие старые per-model overrides отображаются как минимум без изменения SQLite до сохранения. `Output tokens` остаётся независимым budget финального ответа.

Внизу Settings → Chat / LLM находится Ollama installer: достаточно указать модель или вставить команду `ollama pull <model>`; `ollama run` добавлять не нужно. Если в двухстрочном блоке есть точная matching `ollama run <model>`, она распознаётся, но игнорируется и не запускается. Другие команды, аргументы, shell chaining/substitution и лишние строки отклоняются до запроса к backend. Pull progress, состояние и остановка показываются рядом с installer; после завершения списка моделей перечитывается, и установленная chat-модель вне встроенного каталога тоже появляется в выборе. Модель не выбирается и не запускается автоматически — её нужно выбрать отдельно. Подтверждённые embedding-only модели не попадают в chat-выбор; это не интерфейс установки Vision/ASR/TTS/embedding runtime.

`Библиотека загрузки LLM` группирует модели по состоянию: установленные в Ollama и доступные для установки. Каждая модель показана компактной строкой с кратким статусом и одной основной кнопкой выбора/загрузки; обновление, удаление и сведения находятся в отдельном раскрываемом меню действий.

Settings tab `Vision` не смешан с обычной chat library. Он показывает cards `qwen2.5vl:3b`, `qwen2.5vl:7b`, `gemma3:4b`, отдельно declared и runtime-confirmed capabilities, а также явные download/update/delete/primary actions. В этом tab находятся:

- enable image chat и primary model/auto;
- text-model fallback (`vision_context` или error);
- Vision context size в токенах (4096–131072, default 8192);
- Vision output tokens (128–8192, default/reset 1024); UI рекомендует не снижать лимит ниже 1024 из-за риска обрыва текста/таблицы, но сохраняет явно выбранные меньшие значения. Старое `0` отображается и сохраняется как 1024, без наследования обычного text budget; для больших таблиц может понадобиться больше;
- OCR assist/language;
- max images, file/total bytes, pixels и side;
- attachment cache statistics и cleanup.

После завершённого анализа действие Vision → RAG открывает dialog с редактируемым title/text. Export выполняется только после подтверждения пользователя и не переносит image binary.

Settings → Chat / LLM показывает отдельные `Output tokens`, `Thinking tokens` и динамический `Thinking — режим / уровень`. Последний строится только по фактическому Ollama metadata выбранной установленной модели: named levels показываются без переименования, boolean-only модели сохраняют ON/OFF, `Auto` использует Ollama default, а отсутствующая/явно unsupported metadata не порождает выдуманный control. Кастомные installed Ollama-модели используют ту же схему. Desktop/mobile header menu синхронизируется с Settings; quick model picker используется только для выбора модели. Управление размышлением находится в кнопке Thinking рядом с моделью: она показывает Auto / On / Off или точное имя уровня и на desktop, и на mobile. Auto использует настройку модели по умолчанию и не получает подсветку включённого режима. Сохранение thinking choice не сбрасывает output/thinking budget overrides. Для Auto-router остаётся отдельная profile preference. Выбор reasoning effort не меняет видимость trace: её можно просматривать отдельно у ответа через `>_`.

Там же `История чата, пар сообщений` задаёт profile default 6 в диапазоне 0–100. Один turn — завершённая пара `user + assistant` только текущего chat; `0` отключает short history. Setting сохраняется в profile preferences и применяется ко всем chat-моделям, но не смешивает sessions.

## Themes

Dark/light theme переключается topbar control и сохраняется в `localStorage`. Новые компоненты должны использовать существующие CSS tokens и проверяться в обеих темах, включая hover, focus, disabled, warning и overlay states.

## Responsive strategy

CSS содержит отдельные ranges для узких телефонов, 391–430, 431–480, tablet/mobile до 768, landscape-height и более широких layout transitions. Не добавляйте breakpoint только под один screenshot; сначала используйте общие mobile constraints.

В mobile/short-landscape media range session open/delete и message `Добавить в RAG`/`Скопировать` имеют минимум 44 px по высоте; круглые session actions также 44×44 px.

Проверять:

- composer и клавиатуру;
- safe-area/viewport height;
- sidebar/drawers;
- settings forms;
- tool docks/history;
- menus у краёв экрана;
- длинные сообщения и streaming;
- touch targets.

## Model transfer

Settings → System содержит компактные соседние действия `Экспорт моделей` и `Импорт моделей`. Экспорт открывает отдельную модалку со списком complete units, выбором всех/отдельных моделей, количеством выбранных и unique size полного набора; только подтверждение в этой модалке запускает задачу, отображающую progress и скачивающую `.localcortex-models`. Import использует file picker, checksum preview и отдельный confirmation dialog; success report разделяет опубликованные и уже идентичные файлы. Успешный импорт автоматически удаляет его временный upload-archive. Рядом System показывает число и размер оставшихся временных архивов и предлагает подтверждённую очистку, которая не затрагивает установленные модели или экспортированные пользователем файлы.

## Navigation и state

- sidebar open state — `sidebar_open`;
- theme, active profile/session, tool panels и selected settings сохраняются под `localcortex_simple_*` keys;
- backend остаётся source of truth для profiles, sessions, messages, model settings и task states;
- refresh должен восстановить active assistant task по persisted `task_id`.

## Accessibility

Текущий UI использует aria labels/states, menu roles и keyboard-friendly buttons, но изменения требуют ручной проверки:

- focus visibility и order;
- Escape/close behavior;
- dialog/menu expanded states;
- icon labels;
- color contrast в обеих темах;
- keyboard-only navigation;
- reduced motion и streaming readability.

Не скрывайте интерактивный элемент только визуально без корректного `hidden`, focus или aria state.

## Regression considerations

- SSE `delta` дедуплицируется по sequence; pagehide/close переходит к polling fallback.
- task status/events/cancel URL всегда несёт active `profile_id` и `session_id`; 429 на SSE connection limit должен перейти в существующий polling/error recovery без reconnect storm.
- Scroll-to-latest не должен ломать auto-scroll пользователя, который читает историю.
- RAG indicator отражает active profile.
- ASR full analysis остаётся явно разрешаемым и предупреждает о нагрузке.
- Удаление ASR context должно синхронно обновлять RAG section.
- Image-only message, mixed text+image paste и multi-image drop используют один upload flow; отправка ждёт завершения uploads.
- Refresh восстанавливает history thumbnails и persisted vision task state без повторного user message.
- Attachment remove target и Vision tab controls проверяются с клавиатуры, в обеих темах и на mobile viewport.

Матрица проверок: [TESTING.md](../TESTING.md).


### Адаптивный переключатель Thinking и загрузка истории

Quick Thinking использует единый сегментный ряд: Auto / On / Off для boolean-моделей или Auto плюс все объявленные именованные уровни, например low/medium/high. Auto — полноценная первая позиция индикатора; поддерживаемые runtime-значения и их регистр не изменяются. Индикатор сдвигается между положениями; точный регистр и число named values сохраняются. ArrowLeft/ArrowRight меняют выбранный сегмент, обычное меню сохраняет управление Up/Down/Home/End. Предусмотрены focus state, reduced motion, размер touch target44px и ограничение popup границами viewport. Сегментный выбор не перекрывается success toast; ошибки сохранения продолжают показываться.

История запрашивается независимо от необязательных вложений/транскриптов. Сбой вспомогательного endpoint не скрывает успешно полученные сообщения. Запоздалые ответы другого session/profile не изменяют активную историю. При подготовке chat task UI сразу показывает временное сообщение пользователя; после подтверждения оно заменяется серверной записью без дубля. При ошибке отправки очищенный composer восстанавливается. Загрузка истории при старте не ждёт необязательных ASR/TTS/storage сервисов. Временное сообщение до принятия backend не считается сохранённой записью; данные уже принятого запроса остаются в SQLite.


### Прокрутка во время генерации

Перерисовка сообщений сохраняет scrollTop, если пользователь читает выше конца чата. При закреплении у низа список следует за увеличением ответа без smooth-анимации на каждом токене; кнопка перехода вниз включает следование снова. Отложенная автоматическая прокрутка повторно проверяет закрепление перед выполнением. Обновление уже открытой сессии и завершение восстановленной задачи не должны принудительно возвращать читателя вниз. Browser scroll anchoring для контейнера отключён, позицию сохраняет приложение.

Если в сохранённом или поступающем assistant-ответе обнаружен LOCALCORTEX_DATA_ENVELOPE, вместо содержимого показывается ошибка служебного формата с возможностью повторить запрос. Копирование и экспорт этого ответа недоступны; сама запись в базе не переписывается. Backend отдельно блокирует такой формат в новых генерациях. После frontend-изменений страницу необходимо обновить; перезапуск backend не заменяет загрузку нового JavaScript браузером.

### Smart search controls

The right-click RAG menu contains independent switches for RAG context and knowledge search. A compact question mark offers hover/focus help. The former large composer button/status is removed; status remains in an aria-live region and in the input indicator tooltip. Only when search is active, a small search indicator appears to the right of the dictation microphone; clicking it opens the RAG menu. Input padding and mobile hit targets prevent icon/text overlap.

The UI labels the path as plan, search, then citations. It reports when semantic embeddings or the local planner are unavailable instead of claiming a full smart search. Results use the author label `База знаний`; requested links are clickable, safe HTTPS or scoped local evidence links, while URLs inside quoted source code remain inert. Available search does not require a loaded answer-generation model; the selected local chat model improves planning when installed. The existing cancellation/session race guards remain in force.


### Waiting dots and long-search confirmation

Three CSS-animated dots appear immediately after submission, before a slow start request returns. The temporary assistant row is render-only: it is never placed into stored messages, copied or exported. When the exact assistant/task placeholder appears, the dots move into that card without duplication. Actual answer content, available reasoning, completion, failure or cancellation hide the dots; On/Off/Auto settings alone do not decide visibility. Existing reasoning access remains available through the answer button. Recovery uses the same indicator. The scope includes profile, chat and request mode, so old answers or stale operations cannot suppress/reveal another request's loader.

A stable screen-reader status announces the operation once; the animated dots are aria-hidden and respect reduced motion. The renderer preserves the existing reading position and bottom-follow behavior. Search mode shows the same waiting indicator while planning/retrieval run, plus a Continue/Cancel dialog after the interval configured in System settings (1–86400 seconds, default 30; applied to the next search). Background progress remains independent of the dialog, and the dialog is closed automatically on completion. Client start obtains the task ID even after an early cancellation so the server job can still be cancelled.

### Manual scroll intent during streaming

Upward wheel/touch/keyboard input pauses following before the native scroll event, including small movements within the former96px proximity threshold. Repaint/programmatic events no longer infer following from proximity alone. Scrollbar movement is detected before DOM replacement; only actual bottom position or a deliberate downward input reaching the end resumes following. Queued jumps carry a revision token so upward input can invalidate them. End and the latest-message button intentionally jump to the current growing end.

Completion, cancellation and same-session refresh preserve the reading position. Navigating to a different session/profile or a new empty chat resets following, so a paused old chat does not affect the next conversation. No backend behavior or stored message content changes.


### Guided semantic setup

The Knowledge panel contains an embedding-model setup card with metadata availability, download progress/cancel, refresh, activation and lexical rollback. Installation is offered once on startup or after an unconfigured search warning, with a Later choice. Activation explains that only the selected profile is reindexed, sources stay local and the old index remains active until success. Profile/session changes cannot apply late setup responses to another screen. The .env instructions are replaced by UI actions; model-install readiness is distinct from LLM planner JSON availability.


### User message compositing

User message cards no longer apply backdrop-filter blur inside the masked scrolling container. Their purple gradient, shadow, theme colors and the scroll fade remain. This avoids the blur/mask compositing combination implicated by a reported transient vertical tint split. The exact hardware artifact was not reproduced in headless Chrome; validation covered computed styles and synthetic screenshots in dark/light themes at multiple scroll positions and mobile width. Assistant card styling remains unchanged.

В «Система» доступен тайм-аут ожидания поиска в базе: целое число секунд от1 до86400, по умолчанию30. Сохраняется автоматически в localStorage браузера и применяется при следующем поиске. Это интервал подтверждения продолжения, а не автоматической отмены: открытое окно не останавливает поиск.

Для структурированного планировщика поиска native think=false применяется независимо от режима Thinking обычного чата. Требуется полный JSON по схеме; незавершённый ответ не принимается. Диагностика planner.reason различает incomplete, invalid_plan и timeout без публикации запроса или сырого ответа. Установка embedding-модели сама по себе не включает существующий профиль: требуется успешная переиндексация, после которой профиль атомарно переключается на семантический индекс.


DevTools Console logs structured JSON snapshots with prefix `[localCortex diagnostics]`: search start/completion/degraded/failure, HTTP errors for chat/RAG/models, terminal chat tasks, stream failures and blocked service-format replies. Fields include profile/session/task IDs, model, requested versus reported effective Thinking, configured output/thinking/combined provider budgets, available completion reason/count, planner status/reason, embedding provider/model/status and retrieval limits. Unreported values are null: Auto is not evidence of actual reasoning, and a combined token limit is not split into invented thinking/output usage. Known server budget failures are classified as before-final-answer or incomplete-answer. HTTP payloads, prompts, message bodies, evidence quotes, raw exception messages and hidden reasoning are never serialized. Service-format warnings are deduplicated with a bounded in-memory set. Snapshots are console-only and not saved to localStorage or sent to telemetry. Refresh the page to load the diagnostics; backend restart is not needed.


Diagnostic review: operation metadata is captured before asynchronous poll/SSE waits. A task from another profile/model cannot inherit the currently visible model budgets or RAG preferences; unknown fields remain null. Reported task settings remain distinct from requested UI settings. Search logs include server-created session and task IDs. A failing console sink cannot alter chat/search outcomes.

Auto planner selection uses bounded loopback Ollama /api/tags and /api/show metadata: prefer the installed dedicated router when it supports completion, otherwise select the smallest installed completion-capable model. Embedding-only and unknown-capability models are excluded; no model is downloaded automatically. A timeout wrapped in urllib.error.URLError is classified as timeout. Remaining planner limitation: its direct-JSON thinking policy and30-second/1000-token budget are fixed, independently of the configurable frontend confirmation interval. Separate planner model/reasoning/budget controls remain future work; the current native Off workaround does not change ordinary chat Thinking. Preserve source-only answer validation when changing these policies.

## Границы библиотек моделей

`js/model-catalog.js` загружает общий инвентарь Ollama и координирует представления. `js/llm-models.js` отвечает за выбор текстовой LLM и thinking, `js/vision-models.js` — за Vision-каталог, `js/model-runtime.js` — за общие runtime-метаданные. ASR-модели остаются в `js/asr-models.js`, TTS-голоса — в `js/tts-library.js`. Настройки имеют отдельные HTML-фрагменты `settings-llm.html`, `settings-vision.html`, `settings-asr.html`, `settings-tts.html` в `frontend/partials/`.

Это разделение ответственности в коде и интерфейсе; физическое хранилище Ollama для LLM и Vision остаётся общим.

Исторический снимок раннего A03–A07 ниже; текущие результаты A10/R1–R8 и R9 выше имеют приоритет. Эти старые pending-формулировки не являются текущим статусом.

Shared React Button использует собственный Button.module.css без legacy button-классов. Остальные потребители native кнопок ещё переводятся; это не завершение миграции контролов.

Boolean preferences React используют общий Switch (native checkbox с role=switch); выбор элементов — Checkbox. Глобальное legacy-правило switch для всех checkbox удалено. Browser-проверка этого этапа пока не завершена.

A05, первый этап: App.tsx компонует useAppController и ApplicationView. State/effects/API actions перенесены в controller без изменения последовательности hooks. В ApplicationView пока остаются inline event callbacks; дальнейшее разделение продолжается. Build passed, React130/130; реальные generation/reconnect/profile-switch сценарии после переноса не проверены. Chrome DevTools недоступен: macOS EPERM при чтении DevToolsActivePort.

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

WindowShell fullscreen geometry вынесена в WindowShell.module.css, прежние ui-window--fullscreen правила и статический inline style удалены. Browser-проверка после этого переноса остаётся pending.
