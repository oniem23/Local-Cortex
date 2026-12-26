# Владение стилями React — R1

Актуализация 2026-12-26: legacy stylesheets удалены вместе с `frontend/`;
владение React-стилями ниже сохраняется. Проверено 2026-12-24. Пути ниже относительно `react/src/`.

## Глобальная база и каскад

`main.tsx` импортирует сначала `styles/tokens.css`, затем `styles/base.css`.
Tokens задаёт переменные, тему и общие значения; base — document/reset, наследуемый
font, box sizing и native hidden semantics. Это единственные глобальные stylesheet
imports React. `styles.css` удалён в A01; `frontend/css/style.css` не импортируется.

Компоненты явно импортируют CSS Modules. Порядок загрузки разных modules не является
API: вариант/состояние принадлежат владельцу, className — явное дополнение потребителя.
Не исправлять коллизии перестановкой imports; проверять specificity и контракт props.
Пример: compact Select сохраняет 36px/44px независимо от Fields cascade (A07).
Глобальный body theme и существующие host IDs в scoped module rules — явные
compatibility boundaries, не разрешение добавлять новые глобальные feature-классы.

## Реестр модулей и прямых потребителей

Владельцем считается модуль по месту расположения. Shared modules оформляют
общие layout/типографику; отдельные потребители перечислены явно. Переиспользование
CSS не означает владение состоянием или предметной логикой.

| CSS Module | Прямые потребители |
| --- | --- |
| `ApplicationWorkspace.module.css` | `ApplicationWorkspace.tsx` |
| `components/Button.module.css` | `components/Button.tsx`, `shared/Controls.module.css` |
| `components/Checkbox.module.css` | `components/Checkbox.tsx` |
| `components/Fields.module.css` | `components/Sidebar.tsx`, `features/chat/ChatHeader.tsx`, `features/model-library/ModelLibrary.tsx`, `features/settings/AnalyticsSettings.tsx`, `features/settings/AsrSettings.tsx`, `features/settings/LlmSettings.tsx`, `features/settings/PluginSettings.tsx`, `features/settings/ProfileSettings.tsx`, `features/settings/SettingsDialog.tsx`, `features/settings/SystemSettings.tsx`, `features/settings/TtsSettings.tsx`, `features/settings/VisionSettings.tsx`, `features/tools/AsrTool.tsx`, `features/tools/OcrTool.tsx`, `features/tools/RagTool.tsx`, `features/tools/TtsTool.tsx`, `features/tools/VisionRagTool.tsx`, `shared/Controls.module.css` |
| `components/FilePicker.module.css` | `components/FilePicker.tsx` |
| `components/Select.module.css` | `components/Select.tsx` |
| `components/Sidebar.module.css` | `components/Sidebar.tsx`, `components/SidebarPanel.tsx` |
| `components/SidebarPanel.module.css` | `components/SidebarPanel.tsx` |
| `components/Switch.module.css` | `components/Switch.tsx` |
| `components/Tabs.module.css` | `components/Tabs.tsx` |
| `components/ToastStack.module.css` | `components/ToastStack.tsx` |
| `components/WindowShell.module.css` | `components/WindowShell.tsx`, `features/tools/Dialog.tsx` |
| `features/chat/ChatComposer.module.css` | `features/chat/ChatComposer.tsx` |
| `features/chat/ChatHeader.module.css` | `features/chat/ChatHeader.tsx` |
| `features/chat/ChatUsage.module.css` | `features/chat/ChatUsage.tsx` |
| `features/chat/MessageList.module.css` | `features/chat/MessageList.tsx` |
| `features/chat/ThinkingControl.module.css` | `features/chat/ThinkingControl.tsx` |
| `features/model-library/ModelLibrary.module.css` | `features/model-library/ModelLibrary.tsx`, `features/settings/AsrSettings.tsx`, `features/settings/LlmSettings.tsx`, `features/settings/TtsSettings.tsx`, `features/settings/VisionSettings.tsx` |
| `features/settings/AnalyticsSettings.module.css` | `features/settings/AnalyticsSettings.tsx` |
| `features/settings/AsrSettings.module.css` | `features/settings/AsrSettings.tsx`, `features/settings/SettingsDialog.tsx` |
| `features/settings/KeepAlive.module.css` | `features/settings/LlmSettings.tsx` |
| `features/settings/LibraryControls.module.css` | `features/settings/AsrSettings.tsx`, `features/settings/LlmSettings.tsx`, `features/settings/TtsSettings.tsx` |
| `features/settings/Maintenance.module.css` | `features/settings/SystemSettings.tsx` |
| `features/settings/OllamaInstaller.module.css` | `features/settings/LlmSettings.tsx`, `features/settings/SettingsDownloads.tsx` |
| `features/settings/PluginSettings.module.css` | `features/settings/PluginSettings.tsx` |
| `features/settings/SettingsCards.module.css` | `features/settings/AsrSettings.tsx`, `features/settings/LlmSettings.tsx`, `features/settings/PluginSettings.tsx`, `features/settings/ProfileSettings.tsx`, `features/settings/SettingsDialog.tsx`, `features/settings/SettingsTransfer.tsx`, `features/settings/VisionSettings.tsx` |
| `features/settings/SettingsDownloads.module.css` | `features/settings/AsrSettings.tsx`, `features/settings/LlmSettings.tsx`, `features/settings/SettingsDownloads.tsx`, `features/settings/SystemSettings.tsx`, `features/settings/TtsSettings.tsx`, `features/settings/VisionSettings.tsx` |
| `features/settings/SettingsExtras.module.css` | `features/settings/LlmSettings.tsx`, `features/settings/McpTechnicalDetails.tsx`, `features/settings/PluginSettings.tsx` |
| `features/settings/SettingsGrid.module.css` | `features/settings/AsrSettings.tsx`, `features/settings/LlmSettings.tsx`, `features/settings/VisionSettings.tsx` |
| `features/settings/SettingsGroup.module.css` | `features/settings/AnalyticsSettings.tsx`, `features/settings/AsrSettings.tsx`, `features/settings/LlmSettings.tsx`, `features/settings/PluginSettings.tsx`, `features/settings/ProfileSettings.tsx`, `features/settings/SystemSettings.tsx`, `features/settings/TtsSettings.tsx`, `features/settings/VisionSettings.tsx` |
| `features/settings/SettingsPanel.module.css` | `components/WindowShell.tsx`, `features/settings/SettingsDialog.tsx`, `features/tools/Dialog.tsx` |
| `features/settings/SettingsTabs.module.css` | `features/settings/SettingsDialog.tsx` |
| `features/tools/AsrHistory.module.css` | `features/tools/AsrHistory.tsx` |
| `features/tools/OcrTool.module.css` | `features/tools/OcrTool.tsx` |
| `features/tools/RagTools.module.css` | `features/tools/RagGeneration.tsx`, `features/tools/RagTool.tsx`, `features/tools/VisionRagTool.tsx` |
| `features/tools/Studio.module.css` | `features/tools/AsrHistory.tsx`, `features/tools/AsrTool.tsx`, `features/tools/TtsTool.tsx` |
| `features/tools/ToolDialogs.module.css` | `features/tools/ConfirmDialog.tsx`, `features/tools/ReasoningDialog.tsx`, `features/tools/ToolsWorkspace.tsx` |
| `features/tools/ToolDock.module.css` | `features/tools/ToolDock.tsx` |
| `features/tools/ToolsWorkspace.module.css` | `features/tools/ToolsWorkspace.tsx` |
| `features/tools/VoiceModelMenu.module.css` | `features/tools/VoiceModelMenu.tsx` |
| `features/tools/VoiceRecorder.module.css` | `features/tools/VoiceRecorder.tsx` |
| `shared/Controls.module.css` | `features/model-library/ModelLibrary.module.css`, `features/model-library/ModelLibrary.tsx`, `features/settings/AnalyticsSettings.tsx`, `features/settings/AsrSettings.tsx`, `features/settings/LlmSettings.tsx`, `features/settings/PluginSettings.tsx`, `features/settings/ProfileSettings.tsx`, `features/settings/SettingsDialog.tsx`, `features/settings/SettingsDownloads.tsx`, `features/settings/SettingsTransfer.tsx`, `features/settings/SystemSettings.tsx`, `features/settings/TtsSettings.tsx`, `features/settings/VisionSettings.tsx`, `features/tools/AsrHistory.tsx`, `features/tools/AsrTool.tsx`, `features/tools/ConfirmDialog.tsx`, `features/tools/OcrTool.tsx`, `features/tools/RagTool.tsx`, `features/tools/TtsTool.tsx`, `features/tools/VoiceRecorder.tsx` |
| `shared/RichText.module.css` | `shared/RichText.tsx` |
| `shared/Typography.module.css` | `components/Sidebar.tsx`, `components/WindowShell.tsx`, `features/chat/MessageList.tsx`, `features/chat/ThinkingControl.tsx`, `features/model-library/ModelLibrary.tsx`, `features/settings/AnalyticsSettings.tsx`, `features/settings/AsrSettings.tsx`, `features/settings/LlmSettings.tsx`, `features/settings/PluginSettings.tsx`, `features/settings/ProfileSettings.tsx`, `features/settings/SettingsDialog.tsx`, `features/settings/SettingsDownloads.tsx`, `features/settings/SettingsTransfer.tsx`, `features/settings/SystemSettings.tsx`, `features/settings/TtsSettings.tsx`, `features/settings/VisionSettings.tsx`, `features/tools/AsrHistory.tsx`, `features/tools/AsrTool.tsx`, `features/tools/OcrTool.tsx`, `features/tools/RagAuditPanel.tsx`, `features/tools/RagGeneration.tsx`, `features/tools/RagTool.tsx`, `features/tools/RagTools.module.css`, `features/tools/ReasoningDialog.tsx`, `features/tools/TtsTool.tsx`, `features/tools/VisionRagTool.tsx`, `features/tools/VoiceModelMenu.tsx`, `features/tools/VoiceRecorder.tsx` |

## Явные исключения и legacy

WindowShell использует SettingsPanel.module.css для modal presentation; Dialog —
WindowShell.module.css для body layout; SidebarPanel — Sidebar.module.css для main
handle. Это существующие явные связи: не считать их физически изолированными
packages и не удалять stylesheet по одному совпадающему имени компонента.
Controls.module.css содержит aliases Button/Fields; их потребители также учитываются.

Legacy `frontend/index.html` по-прежнему подключает `frontend/css/style.css` и его
imports для `/ui/legacy.html` и source-free fallback. Эти файлы не участвуют в React
cascade, но имеют legacy-потребителей; R1 их не удаляет. Четыре общих JS helpers и
favicon также сохраняются по A08. Новые стили добавлять рядом с владельцем, globals
оставлять только для документной базы/tokens.

## Проверки и сопровождение

`react_style_ownership.test.mjs` компилирует реальные module exports, проверяет JSX
ссылки, запрещает legacy/global imports и потерянные keyframes. A09 browser suite
проверяет реальные компоненты/App в light/dark × 1200/390, native focus/keyboard,
disabled, popup, tabs и отсутствие horizontal overflow. Сборка проверяется отдельно.
Это не pixel-perfect сверка каждого экрана и не engine parity. При переносе правил
обновить этот реестр, canonical UI docs и memory map; повторить затронутые browser
сценарии. Полный CI/отложенные secret candidates R1 не затрагивает.

R3 (2026-12-24): legacy `frontend/css/components/selection.css` восстановлен как
явная compatibility-граница: только body[data-legacy-ui] .legacy-switch, без blanket
checkbox selector. Он импортируется legacy style.css после controls; React modules
и export native checkbox не зависят от него.

R5 (2026-12-24): Select/SidebarPanel/WindowShell imports сохранены без повторного
переноса CSS. Tracked select/shell browser fixtures проверяют module isolation
unscoped sentinels и вычисляемую portal geometry отдельно от статического
оформления; две темы и 1200/390px. Explicit cross-module связи выше сохранены.

R8 (2026-12-25): карта владельцев не изменилась. Browser layout suites screen_layout
и chat_layout проверяют длинное содержимое и границы экранов с реальными modules.
Ни одно legacy/global правило не удалялось: legacy entry сохраняет своих
потребителей. Динамические геометрии и shared tokens сохранены.
