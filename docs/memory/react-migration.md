# React-only переход — 2026-12-26

Решение пользователя заменить legacy fallback принято. Перед удалением восстановлены
подробные token metrics всех групп аналитики и reported/unreported requests;
ASR получил отдельную проверку обновлений с условной prepare(force:false),
индикацией статуса/ревизий и защитой от позднего ответа. Новые browser parity
checks 12/12 и React tests 197/197 прошли до удаления.

`frontend/` удалён целиком: HTML/partials, DOM-контроллеры, CSS и копии helpers.
Основной и единственный UI — React/TypeScript с CSS Modules; favicon принадлежит
`react/public/`. Старые URL `/ui/legacy.html` и `/ui/gui_html.html` перенаправляют
на React, fallback отсутствует. Сервер отдаёт 503 для отсутствующей/устаревшей
сборки; launcher обновляет её, а source-free дистрибутив использует готовый dist.
Release packaging запрещает legacy-файлы. Правила запуска — в корневом README.

Тесты удалённых DOM-контроллеров выведены; pure helper контракты переведены на TS.
Безопасная Markdown-разметка и allowlist диагностики закреплены синтетическими
golden fixtures. Текущие проверки и границы доказательств — в
[TESTING.md](../TESTING.md#react-only-переход--2026-12-26).
Все разделы ниже — датированная история миграции: утверждения о сохранённом
legacy/fallback относятся к состоянию до 26 декабря, а не к текущему runtime.
Это не подтверждение полной проверки всех реальных движков.

# Остаток legacy — 2026-12-25

Прямые зависимости React от четырёх legacy helpers устранены: каталог моделей,
парсер установки Ollama и allowlist диагностики имеют typed TS реализации в
`react/src/shared/`; Markdown разбирается в typed blocks (`markdown.ts`) и
выводится React-компонентом `RichText.tsx` в Chat/RAG без HTML injection.
Граница imports теперь требует ноль файлов за пределами `react/src/`.
Legacy copies сохранены для fallback и его потребителей; это не оставшиеся
imperative controllers в основном React entry.

Сверены конкретные различия действий/preferences: четыре expanded keys каталогов
и ASR pipeline сохранены в SettingsDialog; jump control по-прежнему прокручивает
вниз; legacy TTS provider selector был disabled/Piper-only. ASR history при открытии
показывается и сворачивается после выбора по явному решению пользователя; TTS
имеет другое начальное состояние history. В этой bounded сверке новых отсутствующих
UI actions не подтверждено; полная engine/visual parity остаётся pending.

Focused проверки: 23/23 (16 typed helpers, import boundary, 4 RAG lifecycle,
2 actual React rich-text/security/copy cases). Rich text сравнивается с legacy
на синтетических headings/lists/start numbers, CRLF, fences/unclosed streaming code,
HTML, безопасных и опасных ссылках. Copy success/error проверяет React callbacks.
RAG теперь также связывает code copy с React callback и выводит ошибку clipboard
в существующий status; прежняя HTML-кнопка в React RAG не имела обработчика.
Финальная интеграция: весь frontend Node suite 361/361 (включая legacy),
176/176 прежних + 8/8 новых browser cases, UI backend contracts 12/12;
types/build/fingerprint, memory map и форматирование проходят.

# R9 — текущая сверка, 2026-12-25

Текущие владельцы и уровни свидетельств сведены в [матрицу действий](#карта-функциональности).
R9 закрывает сверку документации и границы legacy; полнота engine/visual parity
не объявляется. Проверки R1–R8 ниже остаются датированными свидетельствами.

# React migration: карта и границы доказательств

R8, 2026-12-25: существующие CSS Modules экранов сверены с владением R1;
tracked actual-App synthetic HTTP подтверждает ограниченные layout-сценарии
ASR/TTS/RAG/Settings/Analytics и Chat/каталога в Chrome desktop/mobile и
light/dark. Legacy CSS и общие tokens сохранены. [Границы R8](react-structure-audit.md#r8--css-modules-экранов-по-разделам).
Это не полная визуальная или engine parity.

R7 settings regression, 2026-12-25: существующее разделение A06 сверено по
inventory → scoped drafts → transfer без повторного переноса. Новый tracked
`tests/browser/settings_lifecycle.test.mjs` выполняет actual App с synthetic HTTP:
16/16 Chrome cases (1200/390, light/dark), profile save/autosave/error/reopen,
late inventory/profile-model responses, model switch/reset и export preview
scope/error/retry/selection. Focused hooks 36/36 и synthetic SQLite settings API
5/5 дополняют browser evidence. Реальные архивы/движки этим не подтверждены.
[Результат R7](react-structure-audit.md#r7--разделить-контроллер-настроек).

R6, 2026-12-25: композиция App из A05 сохранена; исправлены cancellation history
race и потеря наблюдения при temporary history failure сразу после acceptance.
Tracked browser lifecycle/drop и scoped live qwen2.5:3b-instruct generation/
offline recovery/profile return/cancel — [границы R6](react-structure-audit.md#r6--app-как-композиция).
Live run использовал отдельную Ollama и временную синтетическую БД; ASR/TTS worker
responses в browser suite по-прежнему synthetic. Это не полная engine parity.

R5, 2026-12-24: существующие Select/SidebarPanel/WindowShell CSS Modules из A01/A07
подтверждены 32 новыми browser cases: portal/focus/scroll/disabled/geometry,
Settings popup и sidebar/window visibility contracts. Runtime/CSS не менялись.
[Границы R5](react-structure-audit.md#r5--select-и-статические-стили-примитивов).
Actual App использует synthetic HTTP; это не engine parity.

R4, 2026-12-24: Tabs из A04 перепроверен tracked browser cases: local scroll,
disabled/removal, aria/roving и сохранность панелей/draft в Settings/Analytics/ASR.
16 новых cases, общий browser suite — 60. [Критерии R4](react-structure-audit.md#r4--tabs-как-отдельный-элемент-навигации).
Runtime реализация Tabs не менялась, HTTP synthetic; engine parity отдельно.

R3, 2026-12-24: Checkbox/Switch перепроверены с export/settings consumers; исправлено
потерянное legacy switch-оформление отдельным scoped stylesheet и semantic markers.
Native model selection не затронут, React не загружает legacy CSS. [Критерии R3](react-structure-audit.md#r3--checkbox-и-switch).
Добавлены 16 browser cases, общий suite — 44; это не engine/полный legacy parity.

R2, 2026-12-24: внедрение Button из A03/A10 перепроверено для WindowShell/FilePicker/
Analytics. Добавлены 12 воспроизводимых browser cases; loading остаётся consumer
pending/disabled/aria-busy. [Критерии R2](react-structure-audit.md#r2--общая-кнопка-и-явная-семантика-действий).
Это не повторный перенос экранов и не engine parity.

R1, 2026-12-24: CSS ownership из A01/A07 перепроверен; [реестр всех modules и прямых потребителей](react-style-ownership.md) закрепляет базу, каскад и legacy boundaries. Это не новый перенос всех экранов и не engine parity.

A10 public UI API, 2026-12-24: полный каталог/index/types/import policy согласованы;
добавлены TypeScript positive/negative contracts и registry/import checks.
Select теперь передаёт настоящий React change event. A01–A10 структурно закрыты;
177 React tests, 16 browser cases и public types/build проходят. [Свидетельства A10](react-structure-audit.md#a10--завершено-2026-12-24).
Это не завершение engine/parity проверки; legacy и отложенная очередь R сохранены.

A09 integration coverage, 2026-12-24: `npm run test:react:browser` запускает tracked
fixtures с настоящими React/public primitives/CSS и App; подменяется только HTTP.
16 browser cases дополняют 175 bounded React tests. Исправлен plain-text label и
aria-labelledby Select. [Границы A09](react-structure-audit.md#a09--завершено-2026-12-24),
[запуск и setup](../TESTING.md#react-browser-integration-a09).

A08 entrypoints/legacy boundary, 2026-12-23: React graph использует только четыре
общих DOM-независимых JS helpers из frontend; legacy bootstrap/CSS не загружает.
Legacy явно сохранён с учётом потребителей. Backend direct React HTML aliases
перенаправляются на guarded /ui/index.html, закрывая отдачу stale dist через static
index. API/Chrome проверки entrypoints и границы — [A08](react-structure-audit.md#a08--завершено-2026-12-23).

A07 Select/CSS boundaries, 2026-12-23: Select больше не зависит от feature host
selectors, плотность ASR передаётся явно через density. Исправлены indeterminate
keyframes и CSS class composition подтверждения; runtime popup/progress inline
сохранены. Chrome проверил изолированный Select и App consumers в четырёх
комбинациях темы/ширины. [Свидетельства A07](react-structure-audit.md#a07--завершено-2026-12-23).

A06 settings ownership, 2026-12-23: завершены scoped model/pipeline hydration и
transfer lifecycle. SettingsDialog подключает useSettingsInventory/useSettingsDrafts,
useSettingsModelDrafts и useSettingsTransfer; selection/import UI — SettingsTransfer.
Реальные profile/model API на временной синтетической SQLite и Chrome проверили
save/reset/profile/model switch/autosave/reopen; transfer проверен с mock transport.
[Границы и свидетельства A06](react-structure-audit.md#a06--завершено-2026-12-23).

A05 composition, 2026-12-23: App/ApplicationView компонуют типизированные
ApplicationWorkspace/ApplicationOverlays; UI-команды из JSX принадлежат
applicationActions и useAppController. useChat/attachments сохраняют единственное
состояние задач/медиа и прежние scope guards. Проверены synthetic HTTP/SSE
send/cancel/reconnect/profile-switch, late tool acceptance и drop; live Ollama
недоступна, проверка движка не заявляется. [Свидетельства A05](react-structure-audit.md#a05--завершено-2026-12-23).


A04 tabs, 2026-12-22: общий Tabs/TabPanel подключён к настройкам, ASR results и
аналитике. Проверены keyboard/roving/aria-панели, сохранение ASR draft и выбора
аналитики, desktop/mobile orientation и локальная прокрутка. A03 перепроверен:
блокирующих пропусков в bounded review нет; feature visual overrides уточнены.
[Контракт и границы проверок A04](react-structure-audit.md#a04--завершено-2026-12-22).


A03 action Button, 2026-12-21: обычные actions переведены на общий Button с native
props/ref, variant и regular/compact/icon. Submit Chat/RAG/MCP форм явный;
отдельно проверены click/Enter/Space/disabled и отсутствие лишних запросов.
Сохранён список специализированных native controls; ASR view tabs ждут A04.
[Критерии и проверки A03](react-structure-audit.md#a03--завершено-2026-12-21).


A02 selection controls, 2026-12-20: Checkbox и Switch разделены по назначению;
проверены actual browser select-all/indeterminate/disabled/Space/labels и mocked
export payload/preferences saves в light/dark и desktop/mobile. Focus-visible
получил независимую от checked/theme shadow рамку. Критерии и границы доказательств
— [A02 в аудите](react-structure-audit.md#a02--завершено-2026-12-20).


A01 CSS ownership, 2026-12-20: выполнен перенос статического оформления React
в 44 CSS Modules. `main.tsx` глобально импортирует только `styles/tokens.css`
и `styles/base.css`; `styles.css` удалён, legacy CSS больше не влияет на React.
Shared controls/typography/fields остаются module-owned, а не глобальными.
Реальные module exports и JSX references проверяет `react_style_ownership.test.mjs`.
Проверки и ограничения — в [аудите структуры](react-structure-audit.md#a01--завершено-2026-12-20).
Предыдущие записи ниже описывают свои исторические срезы, а не текущую CSS-границу.


Срез: 2026-12-13. Это рабочая память для продолжения миграции, а не утверждение о полной функциональной эквивалентности или готовности релиза.

Структурный аудит от 2026-12-19 и пакеты будущих работ: [React structure audit](react-structure-audit.md). В нём отдельно отмечены незавершённые черновики библиотеки и границы проверок.

## Исходная точка

Сброс фильтров аналитики, 2026-12-19, после e12d63b:
AnalyticsSettings получил кнопку «Сбросить фильтры» под profile/date controls.
Очищает все три значения, запрос возвращается к /analytics/usage без фильтров,
подпись — «За весь период». Disabled при пустых фильтрах, view не меняется.
Targeted React analytics scope tests4/4 passed; reset regression проверяет
очистку контролов и query после выбранного profile+двух дат. Build passed.
Это hook/JSX+build, отдельный browser reset сценарий не запускался.

Восстановление после вылета/UI library/fullscreen, 2026-12-19:

- Проверены сохранённые незакоммиченные правки: WindowShell, public components
  barrel и README были созданы до вылета, но canonical docs/map и окончательная
  проверка mobile не завершились. Рабочее дерево сохранено, branch не менялся.
- Общая WindowShell используется ASR/TTS через Dialog и SettingsDialog; header,
  fullscreen geometry/backdrop/actions находятся в библиотеке. Settings tabs и
  focus refs сохранены. API components/index.ts экспортирует Select, FilePicker,
  SidebarPanel, WindowShell, ToastStack/useToasts и props types; README содержит
  каталог/примеры/границы. Feature-specific Sidebar не экспортируется как UI.
- ASR/TTS fullscreen без resize/drag/maximize. App actions только minimize/close
  вызывают прежний onClose, не worker cancel; visited workspace/dock сохраняется.
  Settings fullscreen close-only. Scoped CSS override устраняет legacy mobile
  important inset10px: теперь actual bbox0/0/viewport width/height.
- Последнее уточнение пользователя: полностью удалена полоса ASR workflow,
  её импорт/компонент и React-specific CSS. Grid row стала одной minmax row;
  runtime analysis/pipeline controls не удалены. Устранена build ошибка unused
  activity после удаления полосы.
- **Browser production actual App + synthetic services:**1200×900 ASR/TTS/
  Settings bbox0,0,1200,900; ASR workflowPresent=false,resize=false,actions
  только Свернуть/Закрыть; body835=835. Minimize hidden/reopen fullscreen.
 390×844 все три bbox0,0,390,844, ASR workflow отсутствует; vertical scroll
  intentional, body width388. Settings имеет8 tabs и close-only header.
- **Checks:** React125/125 passed (3 SidebarPanel/2 WindowShell contracts,
  ASR no-workflow+analysis-present regression). Build85 modules passed после
  удаления компонента: JS index-BPc5wd_t.js, CSS index-DdIEyMkm.css.
  Format/map/diff passed.
  Реальные движки/ASR runtime readiness и отдельная close-vs-minimize unload
  semantics этой UI-проверкой не подтверждались и не менялись.

SidebarPanel/ASR history, 2026-12-19, незакоммиченное дерево:

- Вынесен react/src/components/SidebarPanel.tsx: controlled collapsed/onToggle,
  main/tool variants, title/search/actions/list slots, edge handle, hidden/inert,
  aria-controls/expanded. Main Sidebar использует shell без изменения внешнего
  DOM/layout; duplicate handle из App удалён. ASR sidebar использует тот же
  shell, search стоит над компактными Обновить/Очистить. Текстового Hide нет.
- ASR collapsed column28px вместо110; expanded210, действия30px desktop/36mobile,
  aside content скрывается целиком, handle остаётся снаружи hidden content.
  TTS history пока не переводилась на sidebar shell, поскольку сейчас это
  отдельный блок истории; общий компонент доступен для следующих consumers.
- **Browser production actual App + synthetic history HTTP:**1200×900,
  body799=799/1162=1162, selection collapsed width28 и text loaded, reopen
  expanded=true. Search bottom < actions top, обе action height30, Hide button
  отсутствует. Main handle единственный и вне inert aside; main collapse
  отработал. Trusted Space на ASR handle сворачивает, focus остаётся на handle.
 390×844 sidebar width=scrollWidth368 и searchAbove=true; body vertical scroll
  intentional. Desktop screenshot просмотрен. Физические engines не запускались.
- **Checks:** React122/122 passed, в том числе 3 новых SidebarPanel contracts
  (slot order, inert/handle, main outside handle). ASR lifecycle adapter обновлён
  для нового компонента. Build85 modules passed, JS index-BNoXPDb9.js,
  CSS index-DUpzraR3.css. Format/map/diff checks passed.

ASR Studio screenshot follow-up, 2026-12-19, незакоммиченное дерево:

- Сверены dev:frontend/js/asr-tool.js (выбор/auto-collapse), asr-output.js
  (маршруты/preset), profile-preferences.js (Full gate) и constants.js.
  История теперь видна при каждом открытии; успешный selection открывает Text,
  сворачивает sidebar; stale selection GET игнорируется по selectionVersion.
  Это намеренно переопределяет восстановление ASR collapsed preference из
  предыдущего дополнения; TTS preference сохраняет прежнюю семантику.
- Убрано переполнение maximize text из квадратной кнопки: SVG+title/aria-label.
  ASR panels/layout зависят от ширины tool container; >=800px три колонки,
  height100%, workflow auto и scrolling отдельно в editor/history/controls.
  Collapsed history шириной110 вместо210. Отступы12, buttons36 desktop/44mobile,
  длинное название истории ellipsis+title. Неготовая модель блокирует Studio mic
  и имеет видимое объяснение; runtime/download исправления предыдущих этапов
  не объявляются завершённым live распознаванием.
- Найдены/исправлены invalid saved Full при disabled gate и изменение mode
  во время busy. Нормализация Full→smart_summary, selector disabled при busy.
  Не утверждается, что это исчерпывает неизвестный historical «баг с режимом».
- **Browser:** production App + synthetic transcript HTTP fixture,1200×900:
  body clientHeight=scrollHeight799, width=scrollWidth1162; history initially
  «Скрыть», select→collapsed=true/text loaded/historyWidth110; reopen→«Скрыть».
  840×740 body639=639,width802=802, grid.390×844 flex/mobile, width368=368,
  vertical scrolling остаётся намеренно. Screenshot desktop просмотрен.
- **Tests:** React suite119/119 passed; ASR lifecycle6/6, включая opens-history,
  saved Summary, disabled Full fallback/busy lock и request action/preset
  Summary→fast, Smart→balanced. Эти pipeline calls mocked. Build84 modules
  passed, JS index-B8a8TPLx.js, CSS index-D2wnC_h3.css. Format/map/diff passed.
- **Не проверено:** реальные ASR/TTS engines, physical drag/resize во всех
  браузерах и длинный live pipeline; fixture latest pipeline404 ожидаем.

Реальные движки + preferences, 2026-12-19, незакоммиченное дерево:

- Для live checks запущен отдельный uvicorn8140 с TemporaryDirectory для DATA,
  DB, RAG sources и logs. Оба профиля/все сообщения синтетические. Installed
  Ollama/Whisper models читаются из существующего inventory; пользовательская
  БД, источники, настройки и диалоги не использовались.
- **Actual chat API/worker/Ollama qwen2.5:3b-instruct:** start→SSE status/model/
  delta/done→completed, непустой assistant сохранён. Следующая длинная задача
  отменена API до state=cancelled. Provider context recorded 1511/32768.
  Отдельное SSE соединение закрыто после первого delta(sequence1), новый GET
  подтвердил replay(sequence1) и done с работающим настоящим worker.
- **Actual React browser + real isolated backend:** отправка создала busy и
  поток; offline/online cycle закончился непустым ответом без UI error, но
  задача успела завершиться, поэтому длительный offline reconnect это не
  доказывает. Отдельная отправка: wasBusy=true → выбор второго профиля →
  busy=false, leaked prompt=false. Поздний текст первого профиля не показан.
- **Actual OCR:** синтетическое PNG с Arial/text→/ocr/extract→HTTP200,
  Tesseract распознал контрольную строку 12345.
- **Actual RAG:** synthetic .md upload/ingest, activation установленной
  embeddinggemma через Ollama, status ready, search HTTP200/results1 по
  синтетическому факту. Неподдерживаемый .txt при первой пробе вернул per-file
  ошибку и не был проиндексирован; это ожидаемый контракт .md/.html.
- **Actual model transfer:** whisper-cpp:tiny export completed; скачан архив
  94164762 bytes во временную папку, import-inspect200, import200/status imported,
  published_files0/skipped_files6 (все файлы уже совпадают). Upload удалён.
  Это реальный archive/manifest/checksum/idempotent import, не проверка установки
  на чистой машине; исходные model files не изменились.
- **Fix:** найдены отсутствующие legacy preferences истории ASR/TTS и режима
  анализа ASR; read/write восстановлены с прежними keys и значениями.
  Lifecycle adapters импортируют actual storage helper, regressions проверяют
  restore/toggle persistence. SettingsDialog также восстанавливает четыре
  legacy keys каталогов chat/asr/tts и pipeline settings (код/build; отдельный
  browser reload test этих переключателей pending).
- **Checks:** React117/117 passed; build84 modules, JS index-BcviQDVb.js,
  CSS index-B9h10O6n.css; format/map/diff passed. Actual work scripts/logs
  находятся в ignored .temporary/react-smoke, не являются committed fixtures.
- **Blocked/pending:** live ASR ready list пуст, Piper health unavailable/0 voices;
  микрофон→реальный ASR и TTS playback/длительная synthesis пока не подтверждены.
  Длительный offline/restart backend во время генерации, чистый model import,
  полная визуальная сверка всех экранов и оставшихся persistence keys pending.
  Эта итерация не объявляет всю миграцию/все перечисленные пользовательские
  сценарии завершёнными. Перед остановкой проверены активные synthetic tasks;
  сервер и временные DB/RAG/archive data убираются, release не публиковался.

Аналитика: фиксированная область отчёта, 2026-12-19, незакоммиченное дерево:

- Вместо независимых details/grid: слева nav buttons с aria-pressed и counts,
  справа выбранная таблица. Все разделы показывает 4 таблицы в том же scroll
  container; высота 420px desktop/360px <=700px не зависит от rows/view.
  Mobile navigation переносится над отчётом, клавиатура — native buttons.
  При переключении создаётся новый scroll panel key=view, scroll начинается
  сверху, фокус остаётся на выбранной кнопке. Summary metrics выше сохраняются.
- Явный period label «За весь период» при пустых датах; partial date bounds
  и UTC подписаны. API query semantics не менялись; Все разделы сохраняет
  текущий profile/date scope и не суммирует одни события повторно.
- **Tests:** React suite 115/115 passed, Analytics scope suite 3/3. Новый
  regression проверяет single view/all sections, period label и date_from.
  Build passed84 modules JS index-B2vtWgiK.js, CSS index-B9h10O6n.css;
  React formatting/memory map/diff checks passed.
- **Browser:** actual AnalyticsSettings с synthetic40 rows/group: desktop
  panel top=615,bottom=1035,height=420 одинаковы для Models/Tools/All;
  All содержит 4 секции, single view1. Mobile390×844 height360, tables
  clientWidth=scrollWidth=314, horizontal page overflow=false. Trusted Enter
  активировал Dates. Desktop screenshot просмотрен. Дополнительно actual
  App→Settings→Analytics на synthetic service + mocked analytics HTTP:
  single→All сохранил top/height360, 4 секции; внешний settings content
  прокручивается, внутренний report остаётся фиксированным. Backend events/
  пользовательские данные не менялись, real totals correctness здесь не
  перепроверялась (API contract проверен ранее).

Контроль завершения 2026-12-19: повторно прошли React suite 114/114,
`test_react_*.py` 30/30 и `test_whisper*_*.py` 11/11. Build84 modules,
react format, memory map и git diff --check passed. Повторный live inventory
ASR: ready models отсутствуют, files присутствуют у tiny/large-v3-turbo.
Таким образом UI исправления подтверждены в указанных границах, но реальная
диктовка/ASR readiness и byte resume загрузок остаются неподтверждёнными.
Публикация и общий CI не выполнялись; существующая deferred secret-scan
проблема не затрагивалась. Изменения остаются в dirty feature/react-frontend.

Повторные загрузки, 2026-12-19, незакоммиченное дерево:

- Причина дублей: SettingsDownloads показывал каждую серверную попытку по
  task_id. Новый downloadCards projection группирует source+target; active
  task имеет приоритет, иначе latest timestamp. Stable card key сохраняет
  прежний DOM при retry; callback Stop получает новый task ID. Новая попытка
  заменяет объект целиком, не наследует старые error/progress/log fields.
- Raw mergeDownloads и серверные задачи сохранены для polling/concurrency
  guards; история не удаляется, backend IDs повторных попыток не меняются.
  Compact limit применяется после группировки. Ранее накопленные дубли также
  сворачиваются в одну карточку при получении inventory. Providers и targets
  не смешиваются; отсутствующая дата нормализуется в 0, не Date.parse("0").
- **Tests:** React suite 114/114 passed. Targeted catalog suite 10/10 passed
  после уточнения absent timestamp. Добавлены retry identity/current cancel,
  latest terminal после восстановления списка, provider isolation и active
  priority без timestamp. Старый test ожидания disabled stale Retry заменён
  на отсутствие stale Retry и единственную active карточку.
- **Browser:** actual SettingsDownloads в isolated Vite probe: cancelled old →
  pending new дал cards=1, sameNode=true, callback cancelled=new-task; далее
  running progress=42 и completed=100 сохранили node/cards=1. Remount с обеими
  terminal attempts оставил cards=1; добавление ASR retry рядом с Ollama
  дало ровно 2 карточки. Это synthetic inventory/callbacks, не actual download
  workers, byte resume или cancel процесса; пользовательские загрузки не
  запускались и не останавливались.
- **Build:** npm run react:build passed, 84 modules, JS index-GY4uFCYy.js,
  CSS index-BkqSJ6m3.css. Format и memory map checks passed.

Диктовка/ошибка runtime, 2026-12-19, незакоммиченное дерево:

- Live GET /health ответил OK. /whisper/models: tiny/large-v3-turbo files
  присутствуют, ready=false; сначала отсутствовали CLI и Silero VAD.
  Screenshot preparation подтвердил failure git pull: could not resolve GitHub.
  Независимые curl probes GitHub/Hugging Face завершились DNS resolving timeout.
- Setup больше не требует git pull при существующем checkout. Явный
  WHISPER_CPP_UPDATE_SOURCE=1 (также force preparation) сохраняет fail-closed
  update. Runtime task compile stage percent=null; frontend не подменяет его
  file-byte percentage. Failed ASR task не показывает старые 100%.
- **Actual local build:** WHISPER_CPP_DOWNLOAD_MODEL=0 WHISPER_CPP_DOWNLOAD_VAD=0
  bash setup/internal/setup_whisper_cpp_macos.sh tiny — exit0, CLI собран и
  установлен через symlink. Model/VAD downloads сознательно не запускались.
  Следующий live inventory оставил только warning missing Silero VAD; ready
  остаётся false (runtime_installed также учитывает VAD). Системный DNS не менялся.
- VoiceRecorder получил onError → App chat error, readiness check до upload,
  empty text rejection, failed terminal, empty-audio error. Раньше ошибка могла
  быть только в title/hidden status, а completed empty text назывался успехом.
  Причина конкретного отсутствия результата согласуется с live unready runtime;
  успешная реальная транскрибация всё ещё не подтверждена.
- **Validation:** React suite 111/111 passed (successful text callback,
  unready no-upload, completed empty error, early cancel after readiness,
  ASR indeterminate/error progress). Build84 modules passed, JS index-JhuVc4_s.js,
  CSS index-BkqSJ6m3.css. Backend test_whisper_cpp_backend.py 10/10 passed;
  test_whisper_setup_offline.py 1/1 confirms default local build reaches cmake
  without git and explicit update propagates Git failure. bash syntax passed.
- **Remaining:** DNS/network access to Hugging Face for missing Silero VAD,
  completion of normal preparation and ready model selection for chat mic,
  actual voice → transcription → composer test. Build-only completion не
  объявляется готовым распознаванием; модели/пользовательские записи не удалялись.

RAG/аналитика по screenshot feedback, 2026-12-19, незакоммиченное дерево:

- RAG actions: убрана дополнительная подпись над FilePicker, которая делала
  flex row выше и растягивала соседние buttons. Scoped rag-actions задаёт
  одинаковые 44px для всех пяти действий; mobile — full-width rows.
- Поиск RAG — native details, форма input+button, результаты — отдельные
  collapsed details с source/rounded score и ссылкой evidence внутри.
  Длинный fragment имеет scroll height limit 360px, keyboard focus region
  и shared safe Markdown formatter; результат не заполняет весь диалог.
- Analytics breakdowns: четыре details (models открыта изначально), count,
  адаптивная сетка, таблицы с border/zebra, numeric alignment, wrapping names,
  sticky header и scroll max-height 360px. При смене фильтра старые totals
  очищаются сразу, чтобы не показывать их под новым scope.
- Shared errorMessage переводит browser TimeoutError/signal timed out в
  русское объяснение с повторной загрузкой. Settings bootstrap ошибки
  подписаны источником: profiles/LLM/ASR/TTS. Timeout не является доказательством
  ошибки analytics endpoint: screenshot status находится над его панелью,
  а bootstrap параллельно загружает metadata других сервисов. Network/server
  причина задержки не установлена и не объявляется исправленной.
- **Checks:** React build passed, 84 modules, JS index-DFAfyV0K.js,
  CSS index-BkqSJ6m3.css. `node --test tests/frontend/react_*.test.mjs` —
  107/107 passed, включая friendly timeout и очистку stale filter totals.
  Rag lifecycle adapter теперь импортирует actual Markdown helper.
- **Browser:** actual components в изолированном Vite probe, synthetic fetch
  и полностью синтетические имена/контент. Все 5 RAG actions height=44.
  Search дал 5 collapsed results; Space раскрыл первый, text clientHeight=360,
  scrollHeight=2606. Analytics содержит 40 rows в каждой из 4 секций, первая
  clientHeight=360/scrollHeight=1681; Space сворачивает секцию. При 390×844
  horizontal overflow=false, table clientWidth=scrollWidth=314. Desktop и
  mobile screenshots просмотрены. Полный production App lifecycle, реальные
  источники и причина backend timeout этой проверкой не охвачены.

UI follow-up 2, 2026-12-19, текущее незакоммиченное дерево:

- Проверка размеров выявила usage trigger 32×36, profile picker height 40 и
  desktop theme button height 36. Теперь picker minimum height 44; composer
  usage/mic, topbar icon/theme и expand buttons 44×44. Message-copy/session
  title actions имеют minimum height 44. Textarea padding учитывает два
  соседних контрола и knowledge-search indicator.
- Browser mobile обнаружил popup left=-5 при 320/390px. ChatUsage popup теперь
  body portal с shared popupPosition/visualViewport, ограниченной высотой и
  скроллом; пересчитывается при resize/scroll. Popup соответствует теме body.
- **Browser production:** 320×568, 390×844, 844×390, 1200×900 DPR1: popup
  полностью внутри viewport с 8px отступом, usage/mic не пересекаются,
  page horizontal overflow отсутствует; theme height=44. Screenshot 320×568
  просмотрен. Это isolated synthetic fixture, не пользовательская БД.
- **React Profiler (development Vite):** actual ChatUsage в отдельном probe root,
  synthetic fetch, busy=true. Через 5s polling chart изменился 25%→50% без hover;
  parent render counter остался 1, Profiler зарегистрировал mount + 4 update
  commits (включая открытие popup), суммарная actualDuration около 19.3ms в
  этой среде. Это подтверждает локальность обновления ChatUsage в probe,
  не является полным профилированием App или benchmark всех сценариев.
- **API:** `venv/bin/python -m unittest discover -s tests/backend -p test_react_usage_contracts.py`
  — 2/2 passed actual analytics router + token_usage.record + temporary SQLite.
  Input/output totals аккумулируются, context берётся из последнего chat prompt,
  ASR event не заменяет context, foreign profile/session возвращает 404.
  Unknown input/output/thinking/context остаются NULL, не подменяются нулями.
  Текущий Ollama recorder не получает отдельный Thinking counter: UI честно
  показывает «Нет данных» у поддерживаемой модели вместо вычитания из output.
- **Build:** `npm run react:build` passed, 84 modules, JS index-ChslQnsf.js,
  CSS index-CwV6djw9.css. React suite — 105/105 passed; format/map checks passed.
- **Live limitation:** HTTP probes 127.0.0.1:8000/health и 11434/api/tags не
  подключились (connection refused). Реальная запись/ASR, model cancellation
  и provider metrics на настоящей генерации не подтверждены. Модели/сервисы
  не скачивались и пользовательские данные не менялись.

UI follow-up 2026-12-19, текущее незакоммиченное дерево:

- Dock хранит только ASR/TTS: RAG, Vision и OCR больше не создают карточку
  в нижней части sidebar после открытия/закрытия.
- Compact VoiceRecorder использует SVG микрофона вместо emoji, recording glow,
  transcribing spinner и stop-square с прежним cancel lifecycle. Общие .button
  получили minimum height 44px, единые padding/font/line-height; специальные
  icon/message controls сохраняют собственную геометрию.
- ChatUsage запрашивает статистику при смене profile/session и busy, без hover.
  Во время busy обновляет её каждые 5s без overlapping requests; закрытие
  попапа не очищает chart data, scope cleanup abort-ит старый запрос. Только
  context показывает used/limit, input/output — фактические counters без
  выдуманных лимитов. Thinking counter берётся из totals.thinking_tokens и
  показывается при поддержке в metadata выбранной модели. Explicit thinking
  null не заменяется runtime fallback. Это provider-reported counters, не
  локальный токенизатор и не посимвольная оценка во время генерации.
- **Checks:** `node --test tests/frontend/react_*.test.mjs` — 105/105 passed;
  usage regressions: загрузка chart без hover, stale session response,
  plain counts и capability gate Thinking. `npm run react:build` passed,
  84 modules, JS index-DMpJyBDR.js, CSS index-fhNHEbrc.css.
- **Browser:** Chrome на isolated synthetic fixture 8139: вход в существующий
  чат дал --context-progress:1.220703125% при закрытом popup (50/4096), SVG
  присутствует, emoji отсутствует; открытие RAG оставило dock пустым.
  Fake MediaRecorder/getUserMedia + synthetic fetch подтвердили recording glow,
  animationName mic-transcribing, stop-square и ровно один cancel после Stop.
  Screenshot desktop просмотрен. Физический микрофон, настоящий ASR engine,
  screen reader и все возможные кнопки/мобильные экраны этой проверкой не
  подтверждены. API/schema token counters не менялись.

Блок 5 — чат и запуск, 2026-12-17, текущее незакоммиченное дерево:

- Воспроизведены два POST `/chat/tasks` при двух send callbacks до rerender
  (`2 !== 1` в новом regression). `useChat.send` теперь проверяет operation ref
  вместе с busy, блокируя повторную отправку синхронно. Добавлен отдельный
  early Stop regression: позднее принятие отменяется в исходном scope без
  открытия оставленного draft и без optimistic message.
- `npm run dev` запускает `python3 run_localcortex.py --react-dev`: backend
  и Vite/HMR вместе. API URL учитывает фактически выбранный backend port;
  Vite port строгий (`--ui-port`, default 5173). При выходе одного сервиса
  второй завершается, Ctrl+C очищает оба. `--exec-backend` несовместим с dev.
- Готовый UI: `python3 run_localcortex.py --no-reload` / `npm start`.
  `scripts/react_runtime.py` сравнивает хеши исходников и build manifest;
  stale/missing build пересобирается до запуска. Fresh build не требует npm.
  Vite фиксирует fingerprint в buildStart и отклоняет изменение исходников
  во время сборки. Source checkout с stale/missing build при direct backend
  GET/HEAD получает HTTP 503 с командами запуска, без молчаливого fallback.
  `/ui/legacy.html` остаётся явным; React HTML имеет Cache-Control no-store.
- **Build:** `npm run react:build` passed, 84 modules, JS `index-CeDTF2Z1.js`,
  CSS `index-CuoyeYrk.css`, `source-files.json`; format check passed.
  `prepare_ui(Path.cwd())` подтвердил совпадение source manifest без rebuild.
- **Frontend:** `node --test tests/frontend/react_*.test.mjs` — 103/103 passed.
  Transport unit coverage: retry network/503/429, SSE replay filtering,
  abort/deadline и application error. Hook coverage не заменяет React DOM.
- **API/launcher:** `venv/bin/python -m unittest discover -s tests/backend -p test_react_chat_route_contracts.py`
  — 7/7 passed actual chat router с synthetic services/process simulator.
  `test_react_runtime.py` — 5/5: content change/add/delete, no npm + stale fail,
  supervisor failure cleanup, main dev API-port wiring, actual UI router
  GET/HEAD stale rejection/fresh acceptance/legacy/no-store (temporary source
  tree). `test_ui_document.py` — 4/4 legacy regressions. Runtime helper checks
  используют mocks; полный root bootstrap с пользовательской БД не запускался.
- **Browser:** Chrome production build на loopback synthetic fixture 8138:
  задержка task acceptance 2s; Stop до id дал ровно один поздний cancel, busy
  очистился, draft не переключился на session. Второй send дал поток; fixture
  многократно обрывал SSE и replay-ил события с sequence=1 (43 connections к
  контрольной точке), line0 оставался один. Переход Alpha→Beta при генерации
  очистил busy/text; через 4s Beta оставался пустым. Возврат Alpha/session
  возобновил наблюдение, Stop отменил исходную задачу (61 connections/2 cancels).
- **Dev browser:** Vite 5178 с proxy на fixture 8138, виден @vite/client;
  health proxy HTTP 200. Генерация streamed/busy=true; reload во время
  генерации восстановил busy=true; после completion busy=false, последняя
  assistant card содержит line0 ровно один раз и line89. Проверено в dev
  StrictMode. Browser использовал DOM input/click, реальный EventSource и
  повторные HTTP connections; не actual inference/router worker.
- **Остаётся:** live Ollama streaming/cancellation/process shutdown, настоящее
  падение и восстановление backend, offline/cold bootstrap с реальными
  сервисами, реальная HMR правка компонента и platform launcher smoke вне
  подготовленного окружения. Здесь HMR runtime/исходники и API proxy проверены,
  но пользовательский backend и модели не запускались. Memory/map/architecture
  и README обновлены; deferred secret scan не затрагивался, публикации не было.

Селекты/меню, блок 4, дополнение 2026-12-14, текущее незакоммиченное дерево:

- Реализованы общий visualViewport positioning, ограничение высоты и скролл,
  перенос длинных options, combobox/listbox semantics, keyboard prefix search,
  disabled-skip и устойчивый active value при обновлении options. Ctrl/Cmd
  не перехватываются; Escape не закрывает родительский диалог/sidebar.
- Composer/voice/session menus: стрелки/Home/End, Enter/Space через button,
  Tab с выходом к соседнему контролу, Escape и возврат фокуса, outside
  pointer/focus/blur close. Shift+F10 открывает voice/session context menu.
  Settings tabs получили roving tabindex, клавиатурное переключение и связь
  с tabpanel; убрана стандартная рамка фокуса контейнера диалога, фокус
  интерактивных контролов остаётся видимым.
- **Build:** `npm run react:build` passed, 84 modules, JS `index-DeYR6yUS.js`,
  CSS `index-CuoyeYrk.css`; `npm run react:format:check` passed.
- **Frontend:** `node --test tests/frontend/react_*.test.mjs` — 101/101 passed.
  Новые popup geometry проверки включают смещённый visualViewport; Select
  regressions проверяют prefix/Ctrl/Tab. Это unit/hook/source проверки.
- **API:** блок 4 не меняет backend. Новые API-тесты не запускались; результаты
  блока 3 ниже относятся к его предыдущему срезу, не к новому browser coverage.
- **Browser:** production build в HeadlessChrome 159, изолированный loopback
  fixture с synthetic sessions/catalog и actual profile/model routers через
  TestClient/temporary SQLite. Trusted CDP key presses подтвердили Composer
  ArrowDown/Up, Home/End, Enter для OCR, Space для search toggle, Escape с
  возвратом фокуса, Tab в поле сообщения, пропуск disabled Image при search.
  Pointer click Settings снаружи меню закрывает его и открывает Settings.
  Profile Select End/Enter выбрал synthetic Beta, popup Escape оставил Settings
  открытым, следующий Escape закрыл Settings. Settings End/Home переключили
  вкладки и соответствующий aria-labelledby. Voice Shift+F10/End/Escape вернул
  фокус на микрофон; session Shift+F10/Escape закрыл context menu и оставил
  sidebar открытой, следующий Escape закрыл sidebar и вернул toggle focus.
- **Viewport:** Composer bbox и отсутствие horizontal page overflow проверены
  при 320×320, 320×568, 390×844, 844×390, 1200×900 DPR1. До исправления
  top=-41.5 при 320×320; после top=8, bottom=247.5 в актуальной сборке.
  Select при 320×568 целиком внутри окна; длинная русская option переносится
  (83px height, scrollWidth=clientWidth). Screenshots просмотрены при 320×568:
  тёмный Select и Composer, светлый Composer с непрозрачным белым фоном.
- **Не проверено:** реальные устройства/экранная клавиатура, screen reader,
  native file chooser, запуск записи микрофона и реальные speech/download
  workers. UI-проверка меню не подтверждает эти операции или всю миграцию.

Каталоги/загрузки, дополнение 2026-12-14, текущее незакоммиченное дерево:

- Принятые задачи удерживаются до появления в server inventory; progress виден
  на профильных вкладках, не только в System/закрытом installer. Poll продолжает
  работу при закрытых Settings, выполняется без overlapping requests, временные
  ошибки повторяются с backoff, metadata GET ограничены 15s. Ошибки видны;
  HTTP 200 Ollama `error` сохраняет последний подтверждённый inventory. Lost
  mutation response вызывает refresh без автоматического повторения POST.
- Изменения installed/readiness уведомляют App: LLM перечитываются в чате,
  mounted ASR/TTS Studio получают inventoryRevision. Refresh голосов не abort-ит
  текущую synthesis. Пустой selectedModel синхронизируется в Settings; удаление
  последней LLM очищает оба picker и блокирует stale save/delete. Восстановление
  session model не возвращает заведомо удалённый tag при готовом inventory.
- Ollama tags не смешиваются с digest, включая custom Thinking. Whisper files
  без runtime readiness требуют подготовки; ASR dropdown/Studio показывают
  неготовность, manual transcription блокируется. Piper catalog key преобразуется
  в installed voice_id; недоступный voice нельзя выбрать из библиотеки.
- Активная задача блокирует повторные install/update/delete/retry для той же
  цели. Подтверждение установки Ollama можно отменить без POST. Cancel принятых
  задач поддерживает только Ollama: Whisper/Piper cancel endpoint отсутствует,
  что явно показано пользователю. Unknown Piper progress — indeterminate,
  процент не выдумывается. Explicit Piper catalog refresh использует force_refresh.
- Ручной installer использует shared `frontend/js/ollama_install.mjs`: pull/run
  разбираются без shell, run игнорируется. Backend `DELETE /models/{model_name:path}`
  теперь принимает namespaced tag с `/`; service удаления не менялся.

Проверки:

- **Build:** `npm run react:build` passed, 82 modules, JS `index-CytyIvwD.js`,
  CSS `index-KpPiWsD1.css`; `npm run react:format:check` passed.
- **Frontend:** `node --test tests/frontend/react_*.test.mjs` — 96/96 passed.
  Новый `react_catalog_downloads.test.mjs`: readiness vs files, active guards,
  accepted/observed merge, source identity, unknown/byte progress, retry,
  unavailable voice. Расширены inventory/chat/TTS regressions: HTTP 200 error,
  empty installed selection, force refresh, inventory refresh во время synthesis.
  Это mock hooks/callback/JSX проверки, не полный React DOM.
- **API:** `PYTHONPYCACHEPREFIX="$PWD/.temporary/pycache" venv/bin/python -m unittest discover -s tests/backend -p test_react_model_inventory_contracts.py`
  — 4/4 passed actual routers с synthetic service mocks: pull/progress/cancel,
  namespaced delete, Whisper/Piper force/update/delete, voice key/id и conflict
  409. Отсутствие Whisper/Piper cancel route подтверждено 404. Actual download
  workers/сеть/файлы не запускались. Regression `test_react_settings_contracts.py`
  — 5/5 passed с actual profile/model-settings routes и temporary SQLite.
- **Browser:** HeadlessChrome 159, 1200×2029 DPR 1, production build. Actual
  model/Whisper/Piper/profile routers через TestClient, synthetic mutable
  service inventory/tasks, temporary SQLite, workers/storage/downloads подменены.
  Через UI подтверждены: custom tag/digest/Thinking; LLM start, 50% progress,
  cancel/retry/duplicate guards; completion при закрытых Settings обновляет
  chat; update сохраняет выбор; delete выбранной/последней модели согласует
  оба picker. Whisper prepare (files без runtime), 70%, install/update(force)/
  delete обновляют Settings и уже mounted ASR Studio. Piper indeterminate,
  install/update(force)/delete согласуют catalog key, saved voice_id и mounted
  Studio availability; после удаления голос явно недоступен, generate disabled.
  Vision install/delete обновляют свою вкладку и не добавляют Vision-only tag
  в обычный chat picker. Forced Piper catalog refresh подтверждён query string.
- **Browser failures/reload:** HTTP 200 runtime error виден без потери valid
  selection; accepted task не исчезает при GET 503, background recovery
  обновляет chat после закрытия Settings. Lost POST response перечитывается,
  без дублирующего POST. Reload при pending task восстанавливает наблюдение и
  completion в chat. Parser принимает pull + matching run, передаёт только ref,
  запрещённый shell input не создаёт POST; dismiss confirmation также без POST.

Ignored стенд `.temporary/react-smoke/model_inventory.py`, browser сценарии
`catalog_*checks.js`. Это не доказательство реального скачивания, проверки
обновлений у провайдера, остановки worker/процесса или удаления model files;
ASR/Piper server cancel не реализован. Mobile, cold offline bootstrap и dev
StrictMode/HMR в этом дополнении не проверялись. Пользовательские модели,
данные и deferred secret-scan проблема не затрагивались.

ASR/TTS settings, дополнение 2026-12-14, текущее незакоммиченное дерево:

- В Chrome воспроизведена потеря pipeline draft при переходе ASR → TTS → ASR:
  summary max_tokens 4321 → 7000. Pipeline теперь имеет отдельный dirty tracker;
  повторная загрузка не стирает edits/Thinking. Save/reset принимает canonical
  response только для исходного scope. Load failure запрещает stage editing,
  save/reset; UI проверяет temperature 0–2 и положительный целый max_tokens.
- Thinking без override теперь Off, в соответствии с actual ASR runtime
  `_resolve_settings`, даже если generic `/model_settings` effective показывает
  Auto. Явный Auto сохраняется. Boolean true/false нормализуются в on/off.
- TTS local voices применяются при ошибке remote catalog/download inventory;
  partial failure остаётся видимой. Ошибка local list инвалидирует readiness,
  чтобы нельзя было сохранять stale selection. Добавлена явная кнопка retry
  «Сохранить параметры TTS». Missing/unavailable saved voice не подменяется
  первым голосом, TTS Studio запрещает генерацию до корректного выбора.
- В actual API подтверждена ошибка TTS Studio: preferences speed ожидался как
  string, но клиент отправлял number и получал 422. Save теперь отправляет
  строку; UI преобразует сохранённую строку в number до проверки speed options,
  поэтому 1.5× не откатывается на 1×. ASR Studio defaults/ranges согласованы с
  preferences API: ru, beam 5 (1–10), threads 4 (0–32); late aborted inventory
  не применяется.

Проверки этого дополнения:

- **Build:** `npm run react:build` passed, 80 modules, JS `index-DbHnifos.js`;
  `npm run react:format:check` passed.
- **Frontend:** `node --test tests/frontend/react_*.test.mjs` — 85/85 passed.
  Обновлены loading/inventory adapters и regression cases: dirty pipeline при
  возврате на вкладку, boolean/default-Off Thinking, partial TTS failure и
  readiness, string speed restore/save и missing-voice generate guard.
- **API:** `PYTHONPYCACHEPREFIX="$PWD/.temporary/pycache" venv/bin/python -m unittest discover -s tests/backend -p test_react_settings_contracts.py`
  — 5/5 passed, actual profile/model-settings router + temporary SQLite.
  Новые cases проверяют ASR/TTS preferences по профилям, string speed, invalid
  beam/threads/provider без изменения DB; pipeline fields и Thinking читаются
  actual `_stage_settings`/`_resolve_settings`/`_pipeline_ollama_think`, reset
  возвращает DEFAULT_PIPELINE и Off. Inference/model metadata не запускается.
- **Browser:** HeadlessChrome 159, 1200×2029, DPR 1, production React build.
  Изолированный loopback стенд с actual profile/model-settings routes через
  TestClient и temporary SQLite; ASR diagnostics directory callback заглушен.
  Подтверждены ASR model/language/beam 7/threads 0/context, TTS voice, stages и
  Thinking On; dirty values переживают соседний autosave/вкладки; invalid stage
  не сохраняется; reset возвращает defaults/Off без сброса recognition prefs;
  два профиля изолированы, reopen возвращает persisted values.
- **Browser wiring tools:** ASR Studio получает сохранённые small/en/7/0 и
  передаёт их в multipart `/transcribe/tasks` с profile_id. Передан только
  synthetic WAV (0.1s silence). TTS Studio получает voice-b, сохраняет speed
  как `"1.5"`, после reload показывает 1.5×; `/tts/generate` использует voice-b
  и piper, `/tts/process-speed` — numeric 1.5. Эти speech endpoints — stubs,
  записывающие body и возвращающие synthetic completion; аудио/распознавание
  настоящими engines не подтверждены. Missing saved voice виден, generate
  disabled; смена голоса из Settings обновляет уже mounted TTS Studio,
  сохраняя скорость.
- **Browser failure/lifecycle:** fetch-injected 503 remote catalog не блокирует
  локальные голоса; 503 local voices блокирует stale selection/save до refresh.
  Ошибка autosave голоса и POST pipeline оставляет draft и допускает explicit
  retry. Actual 422 beam=0 видна, corrected retry проходит. Pipeline GET 503
  блокирует save/reset; возврат на вкладку восстанавливает readiness.
  Задержанный ответ reset Alpha после close → выбор Beta → reopen не меняет
  Beta max_tokens=8888/Thinking Auto и не выводит stale success.

Стенд и сценарии лежат в ignored `.temporary/react-smoke/speech_*` и
`tts_*`; пользовательские данные не использовались. Эти результаты
не подтверждают model download/update/delete, microphone permission, audio
quality/playback, реальные тяжёлые pipeline jobs, diagnostics FS, mobile или
dev StrictMode/HMR; это отдельные сценарии за пределами выбранного пункта 2.

Настройки профиля/LLM/Vision, дополнение 2026-12-14:
в браузере воспроизведена потеря несохранённого description и output_tokens
2048 → 512 после autosave диагностики. Исправление: SettingsDraft хранит dirty
поля отдельно для profile и model scope. Profile refresh не затирает edits,
не сбрасывает model defaults и не перечитывает model settings. Save/reset
модели применяет API response, а успешный preferences PATCH подтверждает
только отправленные поля. Закрытие/смена scope отбрасывает соответствующий
несохранённый черновик; reopen загружает сохранённое. Отменённый create mode
при reopen возвращается к текущему профилю. До свежего inventory profiles
редактирование запрещено; save и reset LLM запрещены до успешной model load.

Доказательства для этого дополнения, текущее незакоммиченное дерево:

- **Build:** `npm run react:build` passed, 80 модулей, JS `index-HzEkGV_Q.js`;
  `npm run react:format:check` passed.
- **Frontend:** `node --test tests/frontend/react_*.test.mjs` — 78/78 passed;
  добавлен `react_settings_draft.test.mjs`, loaders harness адаптирован к
  разделению scope. Эти unit/callback проверки не заменяют browser evidence.
- **API:** `PYTHONPYCACHEPREFIX="$PWD/.temporary/pycache" venv/bin/python -m unittest discover -s tests/backend -p test_react_settings_contracts.py`
  — 3/3 passed. Actual FastAPI profiles router и actual storage с изолированной
  temporary SQLite, синтетические записи; profile partial PATCH, Vision units,
  model save/reset по двум профилям и двум моделям, 422 без изменения БД.
- **Browser:** HeadlessChrome 159, viewport 1200×2029, DPR 1, production build,
  loopback стенд с actual profile/model-settings routes через TestClient и
  temporary SQLite. Остальные APIs — inert stubs; app server middleware и
  inference не запускались. Через UI подтверждены: черновики profile, LLM,
  memory/keep-alive и Vision переживают autosave/сохранение соседней формы;
  данные и MB/megapixel conversions сохранены; переключение двух профилей и
  двух моделей восстанавливает правильные значения; invalid model budget и
  Vision limits дают видимую 422, сохраняют черновик и допускают corrected
  retry; reset затрагивает нужные поля, сохраняет другие модели/профили и
  несвязанные drafts; reopen читает persisted values и отбрасывает unsaved
  edits. Thinking On сохраняется в actual API и header, reset возвращает Auto.
- **Browser injected failures:** fetch-подмена 503 на загрузке profiles,
  model settings и сохранении профиля. Сообщения видны, stale inventory не
  разрешает редактирование, model save/reset disabled; recovery/reopen/retry
  успешны. Незавершённый create mode после reopen возвращает активный профиль.
  В happy-path Console только ожидаемые два 422 от invalid-input сценариев,
  без JS exceptions. Синтетические стенды/скрипты находятся в ignored
  `.temporary/react-smoke/`; пользовательские данные не использовались.

Ограничения: не подтверждены browser dev StrictMode/HMR, mobile layout этого
блока, все числовые границы, привилегированные middleware и остальные settings
tabs. У старых записей ниже сохраняется их исторический статус проверки;
новое дополнение повышает статус только перечисленных сценариев.

Дополнение 2026-12-14, текущее незакоммиченное дерево: устранён повторный
запуск SettingsDialog.run до commit busy-render. Синхронный operationRunning
ref блокирует второй callback и освобождается в finally. Проверка сначала
воспроизвела два вызова вместо одного, после исправления проходит.
`node --test tests/frontend/react_settings_operations.test.mjs tests/frontend/react_settings_loading.test.mjs tests/frontend/react_settings_inventory.test.mjs tests/frontend/react_thinking_refresh.test.mjs`
— 11/11 passed. Новые проверки исполняют actual coordinator/loading effects
из SettingsDialog с синтетическими state/HTTP adapters: duplicate mutation,
retry после ошибки, отсутствие success старой операции в reopened dialog,
готовность model/pipeline только после успешного ответа, failure и late response
после смены профиля. Это не React renderer; DOM disabled кнопок, настоящий API
и browser профильное переключение этими проверками не подтверждаются.
`npm run react:build` прошёл, 79 модулей. API и браузер в этом дополнении не
запускались.

- Legacy изучен из локальной ветки `dev`, commit `e486dab787c474ed81713ec0874dd4014d648c68` (`Improve chat usage and analytics UI`), командами `git show dev:<path>`. Ветка не переключалась; удалённая актуальность `dev` не проверялась.
- React изучен в текущем рабочем дереве: каталог `react/` ещё не отслеживался Git на момент исследования. Есть сопутствующие незакоммиченные изменения маршрутов UI, launcher, зависимостей, документации и упаковки. Этот документ не фиксирует их как принятые или опубликованные.
- Legacy entry в `dev`: `frontend/gui_html.html`. В текущем дереве он удалён, fallback entry — `frontend/index.html`. Контроллеры `frontend/js/` и фрагменты `frontend/partials/` сохранены.
- Исследовались исходники приложения и тестов. Пользовательские документы, экспорты, базы и runtime-каталоги не использовались как доказательства и не копировались.

## Как читать статусы

- **Код подтверждён**: прочитан entry, обработчик или API-вызов по указанному пути. Это подтверждает наличие реализации, но не её работу в браузере.
- **Различие подтверждено по коду**: в прочитанных реализациях видны разные условия, состояние или взаимодействие. Это не автоматически дефект; требуется решение о желаемом поведении.
- **Не проверено**: нет воспроизводимого результата выполнения соответствующего сценария в этом исследовании. Наличие компонента, README или старого теста не повышает статус до runtime parity.

Матрица сверена в R9 (2026-12-25): реализация подтверждена по текущему коду; уровень исполнения указан в последнем столбце. Legacy paths — исторический `dev:<path>` (текущий fallback entry — `frontend/index.html`), React paths — текущее дерево. Исторические результаты выше сохраняют дату и границы, а не задают текущий blanket-статус.

Уровни: **C** — чтение кода; **U** — bounded unit/hook tests с mocks; **H** — API/router с synthetic storage/tasks; **B** — настоящий React DOM/CSS/App в Chrome, HTTP synthetic; **L** — отдельно записанный live-engine сценарий. B подтверждает только перечисленные взаимодействия. Только R6 содержит scoped L для qwen2.5:3b-instruct generation/offline recovery/profile return/cancel; это не подтверждает остальные модели или инструменты.

Текущая композиция: `main.tsx` → `App` → `useAppController` + `ApplicationView` → `ApplicationWorkspace` / `ApplicationOverlays`. `applicationActions.ts` создаёт callbacks без собственного state. Controller в строке ниже обозначает wiring; feature-компоненты и hooks остаются владельцами исполнения. SettingsDialog делегирует inventory в `useSettingsInventory`, профильные drafts в `useSettingsDrafts`, model/pipeline drafts в `useSettingsModelDrafts`, import/export в `useSettingsTransfer`; save/export helpers — `useProfilePreferencesSave`, `settingsModelPersistence`, `useModelExportTask`.

## Карта функциональности

| Область и пользовательский сценарий | Legacy в `dev` | Текущая React-реализация | Контракт / что проверить | Уровень и остающиеся пробелы |
| --- | --- | --- | --- | --- |
| Загрузка, композиция страницы, health | `frontend/gui_html.html`, `frontend/js/app.js`, `frontend/js/health.js`, `frontend/js/state.js` | `react/index.html`, `react/src/main.tsx`, `react/src/useAppController.ts`, `react/src/applicationActions.ts`, `react/src/features/chat/useChat.ts` | `createRoot` + `StrictMode`; `/profiles`, `/models`, `/health`, health poll 30 секунд. Проверить холодный старт, недоступные дополнительные сервисы и двойной mount в dev. | C; H entry routing A08; B startup A09. Offline services: частично R6 L. |
| Sidebar, мобильное закрытие, тема | `frontend/partials/sidebar.html`, `frontend/js/layout.js`, `frontend/js/theme.js`, `frontend/js/events/navigation.js` | `react/src/components/Sidebar.tsx`, `react/src/useAppController.ts`, `react/src/applicationActions.ts`, `react/src/shared/storage.ts` | Переключение sidebar, backdrop, Ctrl/Cmd+B, theme, media query. Проверить portrait/landscape, клавиатуру и восстановление предпочтений. | C; B shells/sidebar/theme/geometry R5/R8. Landscape/full keyboard matrix pending. |
| Профили, выбор чата, создание, rename/delete, история | `frontend/js/profiles.js`, `frontend/js/sessions.js`, `frontend/js/events/navigation.js` | `react/src/components/Sidebar.tsx`, `react/src/features/chat/useChat.ts`, `react/src/features/settings/ProfileSettings.tsx`, `react/src/features/settings/SettingsDialog.tsx` | `/profiles`, `/profiles/{id}/preferences`, `/sessions`, `/sessions/{id}/messages`. Проверить изоляцию двух синтетических профилей и быстрые переходы при незавершённых запросах. | C; U scope guards; B profile return R6, settings lifecycle R7; L только R6 subset. |
| Composer, Enter/Shift+Enter, отмена | `frontend/partials/chat-composer.html`, `frontend/js/composer.js`, `frontend/js/chat-send.js`, `frontend/js/events/composer.js` | `react/src/features/chat/ChatComposer.tsx`, `react/src/useAppController.ts`, `react/src/applicationActions.ts`, `react/src/features/chat/useChat.ts` | Controlled draft; блокировки busy/upload; `/chat/tasks`, scoped cancel. Проверить stop до получения task id и создание первого чата. | C; U scope/tasks; B lifecycle/early cancel R6; L только R6 subset. |
| Поток ответа, восстановление незавершённой задачи, reasoning | `frontend/js/chat-tasks.js`, `frontend/js/messages.js`, `frontend/js/message-dialogs.js` | `react/src/features/chat/taskClient.ts`, `react/src/features/chat/useChat.ts`, `react/src/features/chat/MessageList.tsx`, `react/src/features/tools/ReasoningDialog.tsx` | SSE `status/model_selected/delta/reasoning/done/cancelled/error` вместе с poll; sequence и replay handling; повторная загрузка persisted messages. Проверить reconnect, дубликаты событий, reload и смену scope. | C; U transport/replay; B SSE/history/recovery R6; L только R6 subset. Full real-network reconnect pending. |
| Markdown, code copy, ссылки доказательств, retry, scroll, waiting | `frontend/js/markdown.mjs`, `frontend/js/messages.js`, `frontend/js/layout.js`, `frontend/js/events/composer.js` | `react/src/features/chat/MessageList.tsx`, `react/src/shared/clipboard.ts` | Typed `shared/markdown.ts` и React `shared/RichText.tsx`; message/code copy, retry callback, jump вниз, waiting dots, блокировка служебного envelope. Проверить опасную разметку синтетическими строками, ошибки clipboard и scroll при streaming. | C; U rich text/typewriter; B layout R8. Clipboard failures/long-stream scroll matrix pending. |
| Выбор модели, Auto Router, Local Calculator, thinking | `frontend/js/model-catalog.js`, `frontend/js/model-picker.js`, `frontend/js/model_thinking.mjs`, `frontend/js/chat_model_catalog.mjs` | `react/src/features/chat/ChatHeader.tsx`, `react/src/features/chat/ThinkingControl.tsx`, `react/src/features/chat/useChat.ts`, `react/src/useAppController.ts`, `react/src/applicationActions.ts` | Общий `buildSelectableChatModels`; `/models`, `/model_settings`, сохранение модели сессии, условный `/models/preload`. Проверить отсутствие установленной LLM, специальные модели и overrides thinking. | C; U catalog/settings; B drafts R7/catalog layout R8. Real Auto Router/thinking matrix pending. |
| Изображения: picker, paste/drop, preview, upload/remove, Vision | `frontend/js/chat-attachments.js`, `frontend/js/file-drop.js`, `frontend/js/events/composer.js` | `react/src/features/chat/useAttachments.ts`, `react/src/features/chat/ChatComposer.tsx`, `react/src/useAppController.ts`, `react/src/applicationActions.ts` | `/chat/attachments`, attachment ids в task; PNG/JPEG/WebP, профильные лимиты, abort/object URL cleanup. Проверить удаление во время upload и смену профиля/сессии. | C; U attachment policy; B actual App drop R6. Real upload/Vision/paste matrix pending. |
| Поиск в базе через composer и ожидание/отмена | `frontend/js/knowledge-search.js`, `frontend/js/knowledge_search_client.mjs`, `frontend/js/knowledge_search_wait.mjs` | `react/src/useAppController.ts`, `react/src/applicationActions.ts`, `react/src/features/chat/useChat.ts`, `react/src/features/tools/ConfirmDialog.tsx` | `/chat/knowledge-search/tasks`, scoped poll/cancel, лимит 4000 символов, текст без изображений, восстановление запроса при отмене. Проверить завершение задачи при открытом окне ожидания. | C; U search wait/scope. Live search/wait/cancel browser parity pending. |
| RAG: статус, загрузка, ingest, search, embedding setup/reindex, audit, удаление | `frontend/partials/rag-dialog.html`, `frontend/js/rag.js`, `frontend/js/rag_upload.mjs` | `react/src/features/tools/RagTool.tsx`, `react/src/features/tools/ragUpload.ts`, `react/src/features/tools/RagGeneration.tsx`, `react/src/features/tools/RagAuditPanel.tsx` | `/rag/status`, `/rag/files`, `/rag/search`, `/rag/ingest`, `/rag/reindex`, `/rag/embedding-setup`, `/rag/audit`; профильное включение. Проверить партии файлов, частичные ошибки и возобновление операции. | C; U lifecycle/upload; B RAG layout R8. Real ingest/index/retrieval/reindex/audit pending. |
| Сохранение сообщения/результата Vision в RAG | `frontend/js/message-dialogs.js`, `frontend/partials/vision-rag-dialog.html` | `react/src/useAppController.ts`, `react/src/applicationActions.ts`, `react/src/features/tools/VisionRagTool.tsx` | `/rag/chat-contexts` и `/rag/vision-contexts`; выбор source message и title. Проверить последующее обновление списка и правильную привязку изображения. | C; callbacks/session ownership. Full browser export/delete/retrieval round trip pending. |
| OCR: изображение в редактируемый текст, вставка/отправка | `frontend/js/ocr.js`, `frontend/js/events/ocr.js`, `frontend/partials/ocr-dialog.html` | `react/src/features/tools/OcrTool.tsx`, `react/src/components/FilePicker.tsx` | `/ocr/extract`, callbacks в composer/chat. Проверить поддерживаемые форматы и ошибки пустого результата. | C; abort/empty result guards. Real OCR engine and full browser insert/send pending. |
| Диктовка: microphone, модель, транскрипция, отмена | `frontend/js/voice-recording.js`, `frontend/js/events/composer.js` | `react/src/features/tools/VoiceRecorder.tsx`, `react/src/features/tools/VoiceModelMenu.tsx` | `MediaRecorder`, `/transcribe/tasks`, `/whisper/models`, profile dictation preference; освобождение tracks и cancel. Нужны браузерное разрешение микрофона и синтетическая запись. | C; U recording lifecycle. Microphone permission/device/real ASR pending. |
| ASR Studio: файл, история, редактор, поиск, экспорт, rename/delete, чат/context | `frontend/partials/asr-studio.html`, `frontend/js/asr-tool.js`, `frontend/js/asr-history.js`, `frontend/js/asr-output.js` | `react/src/features/tools/AsrTool.tsx`, `react/src/features/tools/AsrHistory.tsx`, `react/src/features/tools/HighlightedText.tsx`, `react/src/features/tools/asrFormat.ts` | `/transcribe/tasks`, `/transcripts`, сохранение и отправка текста, attached context. Проверить длинные файлы, save/edit/reselect, scoped историю и повторную транскрипцию. | C; U ASR lifecycle/drop; B accepted media drop/window/layout R6/R8 (synthetic responses). Full real transcription/history/export pending. |
| ASR pipeline: анализ, summary, роли говорящих, context | `frontend/js/asr-tool.js`, `frontend/js/asr-settings.js`, `frontend/partials/settings-asr.html` | `react/src/features/tools/AsrTool.tsx`, `react/src/features/tools/AsrWorkflow.tsx`, `react/src/features/settings/AsrSettings.tsx`, `react/src/features/settings/settingsFields.ts` | `/transcripts/{id}/pipeline`, `/pipeline/latest`, speakers/summary; full-analysis gate, профильные предпочтения. Проверить отмену, незавершённый pipeline и соответствие результата выбранной вкладке. | C; pipeline/settings wiring. Real analysis/speakers/summary/cancel pending. |
| TTS Studio: голоса, история, generate, speed, play/download/delete | `frontend/partials/tts-studio.html`, `frontend/js/tts-tool.js`, `frontend/js/tts-playback.js`, `frontend/js/tts-library.js` | `react/src/features/tools/TtsTool.tsx`, `react/src/features/settings/TtsSettings.tsx` | `/tts/voices`, `/tts/health`, `/tts/history`, `/tts/generate`, `/tts/process-speed`; последняя реплика ассистента, audio playback. Проверить долгую генерацию, смену записи, скорость и очистку истории. | C; U TTS lifecycle; B TTS layout R8 (synthetic responses). Live synthesis/audio/speed/history pending. |
| Окна инструментов: dock, свернуть, fullscreen/close | `frontend/js/tool-dock.js`, `frontend/js/asr-window.js`, `frontend/js/tts-window.js` | `react/src/features/tools/ToolsWorkspace.tsx`, `react/src/features/tools/Dialog.tsx`, `react/src/useAppController.ts`, `react/src/applicationActions.ts` | ASR/TTS используют windowKey, прочие инструменты — modal; посещённые инструменты сохраняют mount в текущем workspace. Проверить фоновые операции, фокус и маленький экран. | C; B shells R5/tab persistence R4/layout R8. Drag/resize ASR/TTS намеренно удалены по решению пользователя; full focus matrix pending. |
| Вкладки настроек LLM/Vision/ASR/TTS, настройки моделей и downloads | `frontend/js/settings.js`, `frontend/js/model-settings.js`, `frontend/js/vision-settings.js`, `frontend/js/asr-settings.js`, `frontend/js/downloads.js`, соответствующие `frontend/partials/settings-*.html` | `react/src/features/settings/SettingsDialog.tsx`, `LlmSettings.tsx`, `VisionSettings.tsx`, `AsrSettings.tsx`, `TtsSettings.tsx`, `SettingsDownloads.tsx`, `settingsFields.ts` в той же директории | `/model_settings`, defaults/reset, profile preferences, cache, install/delete/cancel LLM/Whisper/voices. Проверить read/save/reset каждого типа и ошибки загрузки. | C; U hooks; H synthetic settings API; B tabs/drafts/save/error/reset R4/R7. Real downloads/cache/model execution pending. |
| Каталог моделей: поиск, фильтры, варианты, установка | `frontend/js/model-library.js`, `frontend/js/events/model-library.js`, `frontend/js/llm-models.js`, `frontend/js/vision-models.js`, `frontend/js/asr-models.js` | `react/src/features/model-library/ModelLibrary.tsx`, `react/src/features/settings/SettingsDialog.tsx` | Источники моделей различаются по LLM/ASR/TTS; контролы получают typed callbacks. Проверить readiness, download progress и блокировки конфликтующих действий. | C; U catalog; B catalog geometry R8. Real installation/download readiness pending. |
| Перенос моделей: preview/import/export/cancel/download | `frontend/js/model-transfer.js`, `frontend/partials/model-export-dialog.html` | `react/src/features/settings/useSettingsTransfer.ts`, `react/src/features/settings/SettingsTransfer.tsx`, `react/src/features/settings/useModelExportTask.ts`, `react/src/components/FilePicker.tsx` | `/model-transfer/uploads`, `/import-inspect`, `/imports`, `/export-preview`, `/exports`, `/tasks/{id}`. Проверить только синтетический/тестовый пакет, частичную загрузку и отмену. | C; U transfer; B export selection/pending/error/preview scope A09/R3/R7. Real archive import/export/cancel/download pending. |
| Plugins и MCP: список, trust, server CRUD/check/tools, действия | `frontend/js/plugins.js`, `frontend/js/mcp_settings.mjs`, `frontend/partials/settings-plugins.html` | `react/src/features/settings/PluginSettings.tsx`, `react/src/features/settings/McpTechnicalDetails.tsx`, `react/src/shared/api.ts` | `/plugins`, privileged `/mcp/servers`, scoped `/mcp/actions`; `/mcp` открывает вкладку. Проверить 403/token retry и approval/cancel на безопасном mock-сервере. | C; U scoped MCP actions; B selection controls R3. Real MCP trust/server/approval round trip pending. |
| Usage и аналитика | `frontend/js/analytics.js`, `frontend/partials/settings-analytics.html` | `react/src/features/chat/ChatUsage.tsx`, `react/src/features/settings/AnalyticsSettings.tsx` | `/analytics/usage` со scope/фильтрами; контекст, токены и группировки. Проверить null/unknown, нулевые значения и stale responses при смене чата. | C; U stale/scope; B analytics layout/tabs R4/R8. Full real usage/aggregation parity pending. |
| Системные действия и диагностика | `frontend/js/maintenance.js`, `frontend/js/diagnostics.js`, `frontend/js/runtime_diagnostics.mjs`, `frontend/partials/settings-system.html` | `react/src/features/settings/SystemSettings.tsx`, `react/src/features/settings/runtimeMaintenance.ts`, `react/src/shared/diagnostics.ts`, `react/src/features/settings/SettingsDialog.tsx` | Привилегированные storage/cleanup/reset/restart/shutdown, restart polling. Проверять опасные действия только с изолированной временной конфигурацией; наличие confirm не является проверкой результата. | C; maintenance/diagnostics guards. Real cleanup/reset/restart/shutdown not executed by R9. |

## Архитектурные границы и наблюдаемые различия

- React entry импортирует глобально только `react/src/styles/tokens.css` и `react/src/styles/base.css`; стили экранов и компонентов находятся в `*.module.css`. Все локальные runtime imports остаются в `react/src/`; typed helpers и React RichText заменили четыре прежних прямых импорта frontend helpers. `frontend/` сохраняется для явного fallback, сборки legacy и legacy tests; удалять его без удаления этих потребителей нельзя.
- Основное React-состояние находится в `useAppController.ts`, `useChat.ts`, feature hooks и компонентах; App только компонует интерфейс; Redux в текущей композиции не используется. `shared/types.ts` описывает границу данных; `shared/api.ts` выполняет fetch/JSON/FormData и передаёт `AbortSignal`.
- `shared/storage.ts` сохраняет старые ключи profile/session/model/theme; sidebar использует `sidebar_open`, настройки — `localcortex_simple_settings_tab`. `SettingsDialog.tsx` хранит четыре expanded keys chat/asr/tts library и ASR pipeline. ASR history намеренно открывается при показе инструмента, сворачивается после выбора; TTS history читает сохранённый ключ, но initial default отличается от legacy. Полная storage/browser matrix не объявляется.
- Admin token кешируется в `sessionStorage` под `localcortex_admin_token`; privileged helper добавляет `X-LocalCortex-Admin-Token` и после первого 403 может запросить token заново. Реальные значения токенов в документ не включать.
- Legacy `app.js` вызывает `offerEmbeddingSetup()` при bootstrap. React `EmbeddingSetupOffer.tsx` теперь предлагает настройку при пустом composer и отсутствии других окон, сохраняет старый ключ profile/model и запускает install только после подтверждения. Панель RAG открывается после принятия запроса установки; реальный download и браузерное предложение pending.
- React `typewriter.ts`/`useTypewriter.ts` теперь отделяют authoritative text от отображаемой очереди: cadence 28ms, Unicode-aware adaptive chunks и final flush; reduced-motion/cancel/error показывают текст сразу. Очередь имеет unit-проверки; визуальное совпадение streaming ещё не подтверждено.
- React `MessageList.tsx` теперь отслеживает wheel/touch/keyboard upward intent, не repin при расстоянии `<100` px, использует прямой scroll контейнера и ResizeObserver для typewriter resize. End/jump принудительно возвращают вниз. Длинный streaming-чат требует браузерной проверки.
- React `Sidebar.tsx` теперь открывает контекстное меню «Переименовать» из `onContextMenu` вместо немедленного prompt; отдельная кнопка rename сохранена. Код перенесён, browser/focus parity ещё не проверена.
- React `features/chat/fileDrop.ts` теперь классифицирует image/media по MIME и полному legacy списку расширений, отклоняет directories и смешанные/несколько media файлы. Несколько images отправляются в attachment hook. Pure helper покрыт синтетическими unit tests; actual-App drop/accepted synthetic ASR подтверждены R6; реальный media worker остаётся pending.
- `ToolsWorkspace.tsx` показывает activeTool и удерживает посещённые компоненты смонтированными; `ApplicationOverlays` пересоздаёт workspace через `scopeKey`, предоставленный controller. ASR/TTS используют Dialog/WindowShell с minimize/fullscreen/close. Drag/resize намеренно удалены по решению пользователя; `useToolWindow.ts` не является владельцем текущей композиции. Ограниченные lifecycle/visibility/layout проверки — R4–R8, полная runtime parity инструментов не объявляется.

## Раздача UI и доставка сборки

Текущий контракт A08 подтверждён route/entry проверками; выпуск release-архива
и все deployment environments этими проверками не подтверждаются.

1. `react/vite.config.ts`: Vite root `react/`, base `/ui/react/`, output `react/dist/`, API proxy по умолчанию `http://127.0.0.1:8000`; override — `LOCALCORTEX_API_URL`.
2. `package.json`: `react:dev`, `react:build` (`tsc -p react/tsconfig.json && vite build --config react/vite.config.ts`), `react:format:check`. Обычный Python launcher сверяет content hashes и пересобирает missing/stale frontend перед запуском; актуальная сборка не требует npm.
3. `backend/api/ui.py`: `/ui/`, `/ui/index.html`, совместимый `/ui/gui_html.html` используют guarded handler. В source checkout React dist должен совпадать с исходниками по `source-files.json`; missing/stale build даёт HTTP 503 с командами запуска. Без React sources допускается готовый dist без source manifest; без dist — assembled legacy. `/ui/legacy.html` явно возвращает fallback независимо от React build. `/ui`, `/ui/react`, `/ui/react/`, `/ui/react/index.html` перенаправляют GET/HEAD на guarded `/ui/index.html` (307).
4. `backend/server.py`: specific mount `/ui/react` стоит перед static `/ui`, root redirect ведёт на `/ui/index.html`; assets доступны по `/ui/react/assets/*`, raw static index не обходит freshness guard. UI cache отключён middleware. `backend/api/meta.py` формирует LAN-ссылку на основной entry.
5. `react/README.md` описывает `.github/workflows/release.yml` и `scripts/package_release.py`. `react/dist/` — generated output; наличие файла само по себе не доказывает актуальность или выпуск. R9 не запускает release job и не объявляет deployment verified.

## Проверки и остающиеся обязательства

Каталоги настроек 2026-12-13: callbacks loadProfiles/loadModels/loadAsr/loadTts
применяют ответ только последнего начатого запроса соответствующего типа.
Запоздалый poll/первичная загрузка не заменяет более свежий snapshot после
refresh или установки. TTS применяет каталог/voices/downloads одной группой.
`react_settings_inventory.test.mjs` — 4/4 passed: actual loader callback
source исполняется с HTTP/state adapters, ответы возвращаются в обратном
порядке. Это ограниченная проверка callbacks, не полный mount SettingsDialog
и не browser test. `npm run react:build` passed (`index-DkJHwBFf.js`).

Готовность формы настроек 2026-12-13: SettingsDialog хранит scope успешной
загрузки LLM (`profile:model`) и profile успешной загрузки ASR pipeline.
Сохранение отключено до успешного ответа текущего scope; обработчики также
проверяют scope. После ошибки/смены профиля нельзя записать оставшийся
snapshot предыдущей модели или pipeline. `npm run react:build` passed
(JS `index-DJnVb_0M.js`). Связанные Thinking/ASR/analytics component suites
прошли (5 tests); они не проверяют новый SettingsDialog guard. Сам guard
подтверждён кодом и сборкой, browser/network failure сценарий pending.

Настройки профиля 2026-12-13: `settingsFields.ts` задаёт значения по
умолчанию для всех полей `profileFields`, `asrFields` и `ttsFields`.
При переходе на профиль с отсутствующими предпочтениями форма больше не
наследует voice, ASR prompt/diagnostics и переключатели предыдущего профиля.
Сборка `npm run react:build` прошла; synthetic проверка defaults/valuesFrom
подтвердила сброс этих полей при переходе Alpha → Beta. Это проверка
преобразования данных, не браузерный сценарий и не проверка реальной БД.

Отправка из инструментов 2026-12-13: общий App `send` теперь запрещает
отправку при незавершённых/ошибочных image uploads; единый `canSend`
отключает отправку и composer, и OCR/ASR (через отсутствие callback).
Tool закрывается из accepted callback, а не до ответа POST. Revision открытия
не позволяет позднему accepted закрыть повторно открытый инструмент.
Сборка: `npm run react:build` passed, JS `index-BYC5pmI8.js`.
Component checks: attachment/OCR/chat-scope suites — 16/16 passed;
они сами по себе не проверяют App wiring, оно проверено отдельно в browser.
Browser/API: synthetic handler `.temporary/react-smoke/attachments.py`,
порт8132, HeadlessChrome159/desktop, upload задержан на20s, task create на4s.
PNG1×1 создан в памяти и передан DOM input через DataTransfer/change;
native file picker, настоящий upload storage и OCR engine не проверены.
На предыдущей сборке этого же изменения `index-yFucA0rR.js`: во время upload
OCR send disabled, editor сохранён; после ready send доступен. После click
OCR остаётся open/disabled до acceptance, attachment остаётся ready;
затем окно закрывается и composer attachment очищается. Network POST15
содержит synthetic-image в attachment_ids. В финальной сборке на existing
session отправлен editor text → окно закрыто вручную и открыто через taskbar
до acceptance: после POST длительностью4017ms окно остаётся открытым,
editor сохраняет текст. Отображение изображения в persisted message пока
не проверено: fixture messages не сохраняют attachment metadata.

Model settings 2026-12-13: найден и воспроизведён stale snapshot между
SettingsDialog и ThinkingControl. В mock browser сохранены Thinking=on и
output_tokens=2048, шапка оставалась Auto; следующий Off отправил старый
output_tokens=1024 (network POST36), затерев сохранённый override.
Исправление: SettingsDialog вызывает `onModelSettingsChanged` сразу после
успешного save/reset модели; App увеличивает revision, передаваемый через
props `refreshKey` в ThinkingControl для перечитывания overrides.
Сборка: `npm run react:build` passed, JS `index-BK9f0KgZ.js`.
Component: `react_thinking_refresh.test.mjs` — 1/1 passed, actual TSX с mock
hooks/HTTP, после внешнего сохранения следующий toggle сохраняет 2048.
После интеграции `node --test tests/frontend/react_*.test.mjs` — 65/65 passed,
без skips; это synthetic component/helper checks, не полный browser e2e.
API/browser: отдельный synthetic handler `.temporary/react-smoke/model_settings.py`,
порт8131, HeadlessChrome159/desktop, процессная память без app DB/Ollama.
После правки save on/2048 отражается в шапке; следующий Off оставляет 2048
в GET overrides. Reset возвращает output512 и Auto в шапке. До правки на
том же стенде проверено model1(output1024)→model2(output512)→model1(output1024).
Download и реальные model settings routes здесь не исполнялись. Канонический
`docs/ARCHITECTURE.md` обновлён для React entry/Vite/fallback и текущих границ.

Профили 2026-12-13: `ProfileSettings.tsx`/`SettingsDialog.tsx` восстановили
legacy режим «Создать новый профиль» через пункт selector. В этом режиме
summary явно говорит о создании, поля пустые, «Создать» отключена до имени,
«Сохранить текущий»/«Удалить» не рендерятся, active chat profile не меняется
до успешного создания. Guard обработчика также запрещает save/delete из
create mode; удаление последнего профиля отключено. Возврат к существующему
профилю восстанавливает его поля даже при выборе того же id; обновление
inventory профилей во время create не перезаписывает черновик.
Сборка: `npm run react:build` passed, JS `index-B1El1TGr.js`.
API: отдельный synthetic handler `.temporary/react-smoke/settings.py`,
порт8130, процессная память; GET/PATCH/POST повторяют форму прочитанных
profile routes, настоящая DB и backend router в этом smoke не запускались.
Browser: HeadlessChrome159, desktop. До правки сохранены описание/persona
Alpha, Alpha→Beta→Alpha показал раздельные и сохранённые значения (старый
bundle); после правки create mode не содержит save/delete, кнопка disabled
до имени, sidebar остаётся на Gamma. Создание Delta вернуло POST200,
выбрало новый профиль и в sidebar, и в настройках, сохранило его description
и persona; create исчезла, save доступна. Native delete/last-profile guard
подтверждены только кодом, не browser/API execution. Пользовательские данные
не использовались. Это не подтверждает все вкладки настроек и real storage.

Ранняя отмена 2026-12-13: отдельный synthetic-only handler
`.temporary/react-smoke/delayed_start.py`, порт8129, задерживает ответ
POST `/chat/tasks` на 4 секунды. Throwaway HeadlessChrome159, desktop:
отправлен synthetic prompt, до task id видны busy/«Стоп»; сразу нажат Stop.
Network timing POST start19145ms/duration4015ms; после получения id клиент
отправил scoped cancel (start23162ms, 200, state=cancelled). Итог: Stop
отсутствует, composer редактируется и сохраняет исходный prompt, новый чат
не открыт автоматически, созданная сервером session появилась в sidebar.
Это browser wiring ранней отмены с mock сервером, не проверка cancel worker.
Проверка выполнена на bundle `index-kaK_aoSt.js`.

Студии 2026-12-13: общий `Dialog.tsx` группирует window actions, разрешает
перенос шапки и сбрасывает scroll тела при открытии/смене инструмента, сохраняя
смонтированные редакторы. `styles.css` ограничивает ширину studio Select
шириной поля; при автоматически развёрнутом малом viewport кнопка ручного
разворачивания скрыта. До исправления на 320×740 «Закрыть» выходила за правую
границу ASR, а Select модели пересекался с Select языка. После исправления
throwaway HeadlessChrome159/mock8128: ASR и TTS шапки целиком внутри окна,
ASR Select имеют ширину 126px с зазором 10px, scrollWidth=innerWidth=320.
Ввод synthetic текста в ASR → «Вставить в чат» закрывает студию и заполняет
composer. Дополнительно ASR editor прокручен вводом до scrollTop=974,
«Свернуть» → TTS открывает тело с scrollTop=0, скрытый ASR editor сохраняет
введённый текст. Screenshots обеих студий просмотрены. API fixtures не
поддерживают media engines (404); transcription/synthesis этим не проверены.
`npm run react:build` passed (JS `index-kaK_aoSt.js`, CSS `index-DT_nzb-j.css`);
`react_dialog_keyboard.test.mjs` — 1/1 passed (mock DOM).

Мобильный header 2026-12-13: `ChatHeader.tsx`/`styles.css` используют
React-scoped grid при ширине ≤768px или landscape ≤960×480. Выбор модели
перенесён на отдельную строку, thinking при наличии — на следующую;
кнопки sidebar/RAG/theme/settings сохраняют отдельные места. Это устраняет
измеренное перекрытие selector и RAG/theme на 390px. `npm run react:build`
успешен (JS `index-SGgWeuyO.js`, CSS `index-DiUze7af.css`). Browser smoke:
throwaway HeadlessChrome159, synthetic HTTP8128, viewport 390×844 и 320×740;
список моделей открыт и остаётся внутри экрана на 320px. Настройки открыты
на 320px, проверен screenshot; сохранение не проверено (mock даёт 404).
В финальной сборке измерены 844×390 и 1200×900: scrollWidth равен innerWidth,
selector и action buttons не пересекаются; в landscape touch targets 44px.
Thinking в этих fixtures отсутствует, его mobile layout требует проверки.

Browser SSE replay 2026-12-13: отдельный synthetic-only endpoint
`.temporary/react-smoke/sse_reconnect.py` на 127.0.0.1:8128 импортирует
stdlib fixture server, без app backend/DB/models. Первый SSE отправляет
sequences1–3 и закрывается; второй воспроизводит sequences1–12, затем done.
HeadlessChrome159, тот же React bundle `index-rXfNBrsE.js`: network req17 и
req18 подтверждают два GET одного scoped `/events` (200). Итоговая assistant
card содержит каждую из 12 fixture-строк ровно один раз, Stop отсутствует.
Это browser reconnect + финальный результат при replay; промежуточный DOM
на втором соединении до done отдельно не измерялся, настоящий worker не
использовался. Mock scripts находятся в ignored `.temporary`, не поставляются.

Browser offline smoke 2026-12-13, throwaway HeadlessChrome159/mock8127/bundle
`index-rXfNBrsE.js`: открыт sidebar, click «Новый чат» показал пустой composer;
в последующих fetch до отправки не появилось POST session/task. Отправлен
`Synthetic network reconnect`; CLI `emulate ... --networkConditions Offline`
подтвердил navigator.onLine=false и Stop. Network req125–127 poll завершились
ERR_INTERNET_DISCONNECTED; после `emulate 2` req128 и последующие — 200.
Итог: online=true, Stop отсутствует, в последней card одна line0 и присутствует
line89. Это browser recovery poll после краткого offline с mock сервером.
SSE req122 оставался 200, нового SSE request не зафиксировано: отдельный
SSE disconnect/reconnect остаётся pending, как и настоящий worker.

Дополнительный browser smoke 2026-12-13, тот же throwaway Chrome/mock8127
и bundle `index-rXfNBrsE.js`: открытие настроек фокусирует section; Tab фокусирует
«Закрыть»; Escape при открытом profile Select оставляет настройки открытыми,
закрывает список и удерживает focus на trigger; следующий Escape закрывает
настройки и возвращает focus на «Открыть настройки». API settings в mock
неполон (видно Not Found), сохранение не проверялось.
Также отправлен `Synthetic reload recovery`, выполнен reload во время задачи:
после reload видны исходный prompt и Stop, затем завершается ответ; в последней
assistant card ровно один `Synthetic line 0` и финальная `line 89`.
Это восстановление через mock SSE/poll, не настоящий worker/reconnect.
Попытка click «Новый чат» в этом цикле не удалась из-за скрытого sidebar;
последующая отправка была в существующую session, lazy creation не проверена.

Browser smoke 2026-12-13: Chrome через IDE `chrome-devtools` CLI, временный
профиль, viewport 1200×2029, React bundle `index-rXfNBrsE.js`, isolated
stdlib mock server `.temporary/react-smoke/server.py` на 127.0.0.1:8127.
Фактически выполнены fill/Enter и click Stop: виден поток fixture-текста,
POST scoped `/chat/tasks/.../cancel` → 200, статус «Остановлено», composer
снова доступен. Затем отправка в Synthetic Beta, переключение через Select
в Synthetic Alpha при видимой генерации: Beta-текст отсутствует, Stop отсутствует.
Доказательства — CLI snapshots, network list и DOM read. Это browser wiring
с синтетическим HTTP/SSE сервером, а не работа настоящего backend/model worker;
реальный reconnect, ранняя отмена до task id и длительная изоляция pending.
Optional `/rag/embedding-setup` на этом mock даёт 404: bootstrap prompt не
проверялся. Рабочий сервер 8000 и пользовательские данные не использовались.

Модальные окна, 2026-12-13: общий `useDialogKeyboard` подключён к Dialog и
SettingsDialog. Начальный focus на panel, Tab удерживается в modal, Escape
обрабатывает только последний видимый dialog в DOM, consumed event игнорируется.
Floating ASR/TTS сохраняют свободный Tab. `node --test
tests/frontend/react_dialog_keyboard.test.mjs` — 1/1 passed (actual hook,
mock DOM/hooks, без браузера). `npm run react:build` passed, 79 модулей.
Реальная геометрия stacked windows, native dialog и focus с portal Select
по-прежнему требуют браузерного подтверждения.

Клавиатура Select, 2026-12-13: запрещено открытие обработчиком клавиатуры
в disabled fieldset; ArrowUp без выбранного значения начинает с последнего
доступного пункта. `tests/frontend/react_select_keyboard.test.mjs` — 3/3
passed (actual TSX, mock native options/layout/hooks; browser focus не проверен).
Hook harness дополнен поддержкой effect без dependency array. После этого
`node --test tests/frontend/react_*.test.mjs` — 63/63 passed, без skips;
`npm run react:build` passed, 78 модулей.

Предложение настройки embedding, 2026-12-13: добавлен React
`EmbeddingSetupOffer.tsx`, подключён из App. `node --test
tests/frontend/react_embedding_offer.test.mjs` — 2/2 passed: поздний ответ
после cleanup не открывает предложение; install требует approval и отметка
profile/model предотвращает повторный показ. Actual TSX + mock hooks/HTTP/storage;
реального download, индексации и browser не было. `npm run react:build`
прошёл (78 модулей).

Дополнение настроек 2026-12-13: AnalyticsSettings проверяет abort перед
применением результата фильтра; Vision cache summary отменяет запрос при
смене вкладки/profile/закрытии, ASR pipeline игнорирует отменённую загрузку.
`node --test tests/frontend/react_analytics_scope.test.mjs` — 1/1 passed
(actual TSX, mock hooks/HTTP, старый фильтр отвечает последним).
`npm run react:build` — passed, 77 модулей. Для Vision/ASR эта правка
подтверждена только кодом/сборкой; браузерная проверка всех трёх путей pending.

Дополнение 2026-12-13: ChatUsage игнорирует поздний ответ отменённого запроса,
а SettingsDialog не применяет отменённую загрузку overrides к новой модели.
`node --test tests/frontend/react_chat_usage_scope.test.mjs` — 1/1 passed
(actual TSX, mock hooks/HTTP, ответы двух сессий в обратном порядке).
`npm run react:build` прошёл, 77 модулей. Это не браузерное доказательство;
переход между моделями в форме настроек проверен только по коду и сборке.

Проверка текущего незакоммиченного дерева, 2026-12-13:
`node --test tests/frontend/react_*.test.mjs` — 56 прошли, пропусков нет;
`venv/bin/python -m unittest discover -s tests/backend -p 'test_react*contracts.py'`
— 14 прошли. Это синтетические проверки с mock/stub, а не проверка браузера,
реальных медиа, моделей, сетевых сбоев или production worker.

Plugins/MCP scope дополнение 2026-12-13:
`react_plugins_scope.test.mjs` — 2/2 passed actual TSX с mock hooks/HTTP.
Выбранный action preview/result скрывается немедленно при смене profile/session,
scope effect очищает actions/selection/status и освобождает busy старой операции.
Revision guards не дают late action inventory/finally заменить новый snapshot
или снять busy новой операции; stale confirm callback не отправляет запрос.
Реальный privileged token, 403 retry, MCP transport/approval/tools не выполнялись;
текущие unit tests подтверждают только изоляцию frontend, не MCP integration.

Model transfer дополнение 2026-12-13:
`react_model_transfer.test.mjs` — 4/4 passed для actual export monitor с mock
HTTP/timers: temporary 503 retry, late completion после stop игнорируется,
permanent 404 не создаёт fake completion, cancelled прекращает poll. Settings
сохраняет task id при ошибке наблюдения; close/reopen возобновляет poll.
Перед cancel синхронно прекращается poll, чтобы late completion не запустил
download; при ошибке server cancel мониторинг восстанавливается. Второй
export/import отключён до завершения/отмены текущего экспорта. Preview
использует actual inventory поля model_id/family/size вместо opaque id.
`test_react_model_transfer_contracts.py` — 3/3 passed actual FastAPI router с
mock export/import services и temporary staging с synthetic bytes: preview,
start/poll/cancel/download readiness, inspect/discard exact upload id, cleanup
невалидного upload, import conflict 409. Valid archive/model import не запускался.
Settings import после close/unmount отбрасывает поздний inspected upload без
confirmation; уже подтверждённый import может завершиться на сервере. Этот
view guard и wiring cancel/reopen подтверждены кодом/сборкой, не component DOM
или browser test. Native download/confirm и partial network upload pending.

OCR lifecycle дополнение 2026-12-13:
`react_ocr_lifecycle.test.mjs` — 2/2 passed actual TSX с mock hooks/HTTP.
Локальное «Прекратить ожидание» позволяет выбрать новое изображение, late
response не меняет новый текст/busy; unmount aborts request. Insert/send
передают отредактированный trimmed text, как legacy. `/ocr/extract` — sync
endpoint без task/cancel API; UI явно сообщает, что серверная работа может
продолжаться. Реальные OCR engine/browser/upload не запускались.

Chat/Vision → RAG export дополнение 2026-12-13:
`react_context_export.test.mjs` — 3/3 passed actual TSX с mock hooks/HTTP:
matching endpoint получает edited text и точные profile/session/message ids;
после unmount либо смены scope late response не вызывает onSaved.
Unmount abort прекращает клиентское ожидание, уже принятое сервером сохранение
может завершиться. `test_react_tool_route_contracts.py` теперь 4/4: actual
FastAPI routers требуют session_id и передают payload mock service без потери
scope для обоих export endpoint. Реальное индексирование/browser не проверены.

Диктовка lifecycle дополнение 2026-12-13:
`node --test tests/frontend/react_voice_lifecycle.test.mjs` — 3/3 passed.
Actual VoiceRecorder TSX с mock hooks, getUserMedia/MediaRecorder и HTTP:
отмена ожидания разрешения в compact composer останавливает поздний stream;
отмена до acceptance отменяет поздно принятый task без добавления текста;
unmount прекращает запись и освобождает tracks без upload. Серверный cancel
пока описан как запрос, а upload до acceptance может продолжиться.
Реальный микрофон, браузерное разрешение и worker не запускались.
`npm run react:build` passed; это не подтверждение media runtime в браузере.

Tool API contracts 2026-12-13:
`PYTHONPYCACHEPREFIX="$PWD/.temporary/pycache" venv/bin/python -m unittest discover -s tests/backend -p test_react_tool_route_contracts.py`
— 4/4 passed. Actual RAG/TTS routers/TestClient: reindex poll требует owner
profile и status возвращает resumable task только ему (actual in-memory task
lookup); context delete требует session_id и передаёт точный scope сервису;
TTS generate возвращает 202/id, completed result доступен через history.
Сервисы storage/embedding/TTS замоканы, реальные индексы/аудио/БД не читаются.
TTS history в текущем API глобальна, profile_id не принимает; frontend не
объявляется изолирующим этот shared history. Это контракт существующего API,
не проверка live synthesis и не изменение privacy-модели.

Knowledge-search wait/cancel дополнение 2026-12-13:
`react_search_wait.test.mjs` — 3/3 passed для generation coordinator: старый
completion не закрывает новое окно, stale ask не открывает его после смены
scope/new chat, повторный ask разделяет текущий decision без зависших promises.
`react_chat_scope.test.mjs` теперь 10/10: Stop до acceptance knowledge-search
удаляет optimistic query и отменяет поздний task; server-cancelled search в
пустом чате не оставляет неперсистентное сообщение. App token guards также
защищают восстановление draft от старого cancel callback. Это unit/coordinator
и mock hooks/HTTP, не browser wait-dialog/live search.

RAG/TTS lifecycle дополнение 2026-12-13:
`node --test tests/frontend/react_rag_lifecycle.test.mjs tests/frontend/react_tts_lifecycle.test.mjs`
— 7/7 passed. Actual TSX через Vite/Oxc с shared минимальным mock hook/effect
harness, HTTP и дочерними компонентами. RAG: late status другого profile
отклоняется, остановка локального reindex poll не вызывает несуществующий cancel,
«Обновить статус» возобновляет наблюдение, stopped search не заменяет новые
результаты. TTS: stopped wait игнорирует late result и допускает новый generate,
hide/unmount останавливает mock player без удаления истории, unmount прекращает
poll поздно принятого результата. Браузер/звук/worker/реальные индексы не
использовались.

RAG reindex и TTS generate API не предоставляют server cancel endpoint.
Добавлен явный UI «Прекратить ожидание» с предупреждением, что серверная работа
может продолжаться. Это abort клиентского запроса/наблюдения, а не утверждение
об остановке серверной обработки. RAG status refresh включает наблюдение снова,
TTS обновление голосов/истории позволяет увидеть готовый server result позже.
Download cancel остаётся отдельной реальной операцией `/models/pull/{id}/cancel`.
RAG load использует scope/request revision, late responses проверяют abort;
cleanup старых RAG/TTS операций не сбрасывает новую busy state.

Дополнение vision task states 2026-12-13 (код/сборка): `MessageList` считает
queued/preparing/analyzing/loading_model/cancelling активными стадиями наряду с
generating/streaming и показывает русские labels. Это соответствует стадиям
backend chat tasks; медленный Vision/модельный загрузчик в browser не запускался.

Дополнение refresh ordering 2026-12-13:
`node --test tests/frontend/react_chat_scope.test.mjs` — 8/8 passed. Новые
три сценария завершают requests в обратном порядке: stale session list не
возвращает удалённый chat, stale profiles/models не перезаписывают новый
snapshot/selection. `useChat` хранит request revision по inventory и profile
scope для sessions, а mutation callbacks получают свежий session snapshot.
Это тот же mock hook harness без effects, не browser race proof.
`npm run react:build` прошёл (75 модулей).

Дополнение RAG callbacks 2026-12-13 (код/сборка, browser pending):
`App` теперь передаёт `onContextDeleted` в workspace и очищает attached
transcript только при совпадении `transcript:<id>`. До этого успешное удаление
ASR context могло оставлять старый индикатор в chat header. Удаление context
без активной session блокируется согласно обязательному API session_id.
`VisionRagTool` keyed по kind + messageId: Chat и Vision exports одного source
message больше не переиспользуют редактируемый текст друг друга. Отдельный
браузерный сценарий delete/export пока не выполнен; новые unit-тесты на это
wiring не добавлялись.

Attachments unit-проверка 2026-12-13:
`node --test tests/frontend/react_attachments_policy.test.mjs` — 4/4 passed.
Actual `useAttachments.ts`, mock hooks/HTTP, effects отключены: image/jpg MIME,
legacy integer count и fallback отрицательных byte limits, удаление во время
upload с cleanup позднего accepted attachment, запрет commit ответа другому
профилю. Браузерный paste/drop, actual backend upload/delete и cleanup effects
не подтверждены. Исправлены нормализация лимитов и alias image/jpg в React.

ASR lifecycle unit-проверка 2026-12-13:
`node --test tests/frontend/react_asr_lifecycle.test.mjs` — 3/3 passed.
Actual `AsrTool.tsx` преобразуется установленным Vite/Oxc; JSX/hook effects,
HTTP и дочерние компоненты подменены. Эмуляция StrictMode setup/cleanup probe
проверяет один POST после accepted initialFile и profile studio model; cleanup
и Stop до принятия проверяют cancel позднего task id. Это не React renderer,
browser MediaRecorder, upload по сети или работа ASR модели. Для исполнения
нужны установленные dev dependencies Vite; реальные медиа не используются.
Третий сценарий вызывает actual React drop callback: image/mixed отклоняются,
media без подтверждения не запускается, подтверждённый одиночный media создаёт
один POST. Drop непосредственно в ASR Studio теперь перенесён с подавлением
browser navigation; native DataTransfer и визуальная overlay ещё не проверены.

Дополнение ASR drop 2026-12-13 (код/сборка, media runtime pending):
`AsrTool.initialFile` теперь запускает транскрибацию после подтверждённого
chat drop, а не только предлагает вручную нажать кнопку. Microtask отменяется
cleanup-ом StrictMode probe; выбранная studio model берётся из preferences
с первого render. При Stop/unmount во время POST `/transcribe/tasks` клиент
дожидается принятого id и отправляет cancel поздно принятой задаче; передача
POST-файла при этом может продолжаться до ответа. Наблюдение/poll прерывается,
busy освобождается, cleanup старой операции не сбрасывает новую. Поведение
повторного drop, браузерного StrictMode, медленной загрузки, ASR worker cancel
и смены профиля требует отдельной проверки с синтетическим media.

API-contract проверка 2026-12-13:
`PYTHONPYCACHEPREFIX="$PWD/.temporary/pycache" venv/bin/python -m unittest discover -s tests/backend -p test_react_chat_route_contracts.py`
— 7/7 passed. Actual FastAPI chat router через TestClient, task/storage
подменены синтетическими mocks: обязательный scope, foreign profile/session
404 для poll/events/cancel без вызова cancel, owned poll/cancel, повторный SSE
с одинаковыми sequence и terminal done, восстановление missing task только для
owned message. Actual `_prepare_chat_request` также создаёт session при первом
prompt без session_id. Model inference, фоновые worker cancellation, настоящая
БД и browser reconnect не запускались. TestClient печатает deprecation warning
httpx; это не ошибка тестов. Ruff в venv отсутствует, format не выполнялся.
Седьмой сценарий использует actual `chat.tasks.cancel_chat_task` и финализацию
с изолированным in-memory task registry, временными synthetic artifacts и
симулятором process (реальный OS process не создаётся): cancel меняет только
выбранную задачу/сообщение, закрывает её artifacts и оставляет другую задачу
нетронутой. Это не доказательство SIGTERM/SIGKILL реального worker.

Дополнение typewriter/scroll 2026-12-13: `node --test tests/frontend/react_typewriter.test.mjs tests/frontend/react_chat_scope.test.mjs tests/frontend/react_chat_task_transport.test.mjs tests/frontend/react_file_drop.test.mjs`
— 19/19 passed. Три typewriter unit-проверки охватывают Unicode и appended
chunks, terminal drain, immediate interruption/replacement и dispose timers.
`npm run react:build` прошёл (75 модулей). Scroll intent и ResizeObserver
проверены по коду/сборке, не браузером: long-stream wheel/touch/End, focus,
начальная загрузка истории и пользовательская прокрутка остаются pending.

Дополнение drop 2026-12-13: `node --test tests/frontend/react_file_drop.test.mjs`
— 4/4 passed для actual React pure helper (image batches, mixed/multiple media,
legacy media extensions без MIME, directories/unsupported). Это не browser
DataTransfer/drag UI проверка. В `App.tsx` mixed payload больше не частично
обрабатывается как media + ошибочные images.

Дополнение lazy creation 2026-12-13: по чтению реального backend
`backend/apps/chat/routes.py::_prepare_chat_request` создаёт session при
отсутствии session_id; knowledge-search `_persist_knowledge_search` создаёт её
при сохранении результата. React кнопка «Новый чат» теперь следует этому
контракту. API execution/live inference не выполнялись.

Дополнение изоляции 2026-12-13, текущее незакоммиченное дерево:
`node --test tests/frontend/react_chat_scope.test.mjs tests/frontend/react_chat_task_transport.test.mjs`
— 12/12 passed; `npm run react:build` прошёл (72 модуля).
Пять scope-проверок исполняют actual `useChat.ts` с минимальным mock hook
harness и подменёнными HTTP/task/storage. Effects отключены: проверяются
отложенные mutation callbacks, а не React mount/unmount. Новый чат очищает
локальное состояние без POST, поздний first-task acceptance не открывает
оставленный draft; delete session после переключения не
заменяет новый chat; delete context не очищает новый transcript; поздний cancel
не сбрасывает busy следующей задачи. Task-bound `loadMessages` также сверяет
идентичность операции. Проверки реального browser lifecycle, backend requests,
Stop до task id и смены профиля во время live streaming остаются pending.

Проверка транспорта 2026-12-13, текущее незакоммиченное дерево:
`node --test tests/frontend/react_chat_task_transport.test.mjs` — 7/7 passed
(Node v26.11.1). Тесты загружают actual `taskClient.ts` через встроенный
TypeScript stripping Node, подменяют HTTP helper/EventSource и время.
Подтверждены retry после network/503/429, сохранение SSE на transport error,
фильтрация replay sequence для текста/reasoning, abort во время retry и
in-flight poll, deadline зависшего poll, terminal 404 и SSE application error.
Добавлен независимый deadline timer и AbortController текущего poll; нативная
SSE-ошибка больше не закрывает EventSource, поэтому браузер может reconnect.
`npm run react:build` прошёл (72 модуля). Это unit/build, не API smoke и не
браузерная проверка: реальный reconnect, нажатие Stop до task id, смена scope и
подтверждение серверной отмены остаются pending.

Дополнение к снимку, 2026-12-13: в текущем незакоммиченном дереве
`npm run react:build` и `npm run react:format:check` завершились успешно.
В `RagTool.tsx` отменённая пакетная загрузка больше не обновляет отчёт и не
выводит «Готово» после отмены. Этот путь подтверждён только чтением кода и
сборкой; API и браузерный сценарий отмены и смены профиля не проверялись.
OCR в React теперь не сообщает об успехе при пустом тексте и игнорирует ответ
после отмены запроса при размонтировании. `npm run react:build` прошёл после
этого изменения; реальные запросы OCR и браузерное поведение не проверены.

Проверка 2026-12-13: `venv/bin/python` с FastAPI `TestClient`, временной
синтетической директорией и router `backend.api.ui` подтвердила GET/HEAD
основных адресов при наличии и отсутствии сборки, `/ui/legacy.html`, redirect
`/ui` и выдачу синтетического JS asset через mount `/ui/react`. Полный server
middleware, реальные assets и браузерные сценарии этой проверкой не охвачены.

В рамках подготовки этой памяти выполнялись чтение исходников, `git show`, targeted `rg` и сверка существования путей. Build, браузер, API smoke, медиа-задачи, сетевые/привилегированные действия и публикация **не выполнялись**. Ни один сценарий карты не отмечен как runtime verified. Чужие результаты проверок нужно добавлять с точной командой, результатом и соответствующим commit/состоянием дерева.

Существующие тесты не следует принимать за React-покрытие:

- `tests/helpers/frontend_source.mjs` читает `frontend/js/`, CSS и собранный `frontend/index.html`, а не `react/src/`.
- Например, `tests/frontend/chat_usage_ui.test.mjs` импортирует `frontend/js/analytics.js` и `frontend/js/state.js` с DOM/fetch mocks. Большинство старых UI-контрактов относятся к fallback; shared helper tests полезны в пределах импортируемого helper.
- `tests/backend/test_ui_document.py` проверяет fragment assembly, fallback DOM ids и bootstrap `js/app.js`. Прочитанный файл не доказывает выбор/раздачу production React build и его assets.
- Backend tests (`tests/backend/test_chat_transport_recovery.py`, `test_chat_attachments.py`, `test_asr_tasks.py`, `test_tts_routes.py`, `test_model_transfer_import.py`, `test_model_transfer_export.py`) полезны для API-контрактов, но их наличие не подтверждает wiring React callbacks.

Следующая проверка должна фиксировать результат отдельно для build, API routing и браузерной функциональности:

1. В установленном окружении: `npm run react:build`, `npm run react:format:check`. Успешная сборка подтверждает типы/бандлинг, но не пользовательские сценарии. Общий `npm run check` на текущих scripts проверяет `frontend/`, не React TSX.
2. Запустить существующие контракты: `node --test tests/frontend/*.test.mjs` и backend UI test через принятый в проекте Python runner, например `python -m unittest discover -s tests/backend -p 'test_ui_document.py'`. Записать доступность зависимостей и фактический результат, не интерпретировать пропуск как успех.
3. В изолированной временной конфигурации проверить GET/HEAD и assets для React-present и React-absent случаев, aliases и `/ui/legacy.html`; не удалять чужой `react/dist/` ради проверки.
4. В браузере сравнить legacy и React на синтетических профилях: история → чат/stream/reasoning → cancel/reload/reconnect → attachments → поиск и wait dialog → RAG → OCR/ASR/TTS → настройки/model transfer → mock MCP → аналитика. Для каждого записать expected, actual, viewport и scope; при неизвестном результате оставить pending.
5. Отдельно проверить мобильные viewport, длинные русские подписи, keyboard/focus/Escape, clipboard, browser storage disabled и недоступные модели/сервисы. Общий CSS не гарантирует совпадение layout или accessibility.

Изменения реализации, исправления найденных расхождений и решение о переключении выпуска на React выходят за пределы этой памяти. Перед commit/push/PR применяются проверки и ручной просмотр добавлений из `AGENTS.md`; runtime-данные и реальные экспорты не становятся fixtures.
