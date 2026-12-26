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
Это не подтверждение полной проверки всех реальных движков.


## Текущая структура

`App.tsx` связывает `useAppController` и `ApplicationView`; рабочая область и окна
разделены между `ApplicationWorkspace` и `ApplicationOverlays`. Предметная логика
находится в feature hooks, общие элементы — в `react/src/components/`.
Локальные runtime imports не выходят за `react/src/`. Общая глобальная база —
`styles/tokens.css` и `styles/base.css`, остальные стили принадлежат CSS Modules.
Справочник: [владение стилями](react-style-ownership.md).

В ASR и TTS кнопка «Свернуть» сохраняет окно и его состояние в сайдбаре;
«Закрыть» удаляет окно из сайдбара и завершает его текущий сеанс.

Разработка: `npm run dev`. Запуск с проверкой свежести сборки:
`python3 run_localcortex.py`. Готовый дистрибутив содержит `react/dist`.

## Границы проверки

Перенос исходников завершён. Браузерные synthetic API regression tests покрывают
состояния чата, отмену/reconnect, настройки, каталоги и layout desktop/mobile.
Они не заменяют интеграционную проверку всех настоящих ASR/TTS/OCR/RAG engines,
импорта/экспорта и длительных операций. Полный backend/security CI с ранее
отложенными кандидатами secrets review не объявляется пройденным.
Подробные команды проверок — в [TESTING.md](../TESTING.md).
