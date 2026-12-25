# Мысль - как устроено

Русская версия — `/mind/`, английская (Mind) — `/mind/en/`. У каждого понятия свой адрес: `/mind/galton/`, `/mind/en/galton/`. Старые ссылки `/mind/#t/galton` переводятся на него сами.

## Тексты — таблицы JSON в `data/`

| Файл | Что внутри |
| --- | --- |
| `terms.json` | схемы: id, область, движок и его параметры, одна строка — одно понятие; порядок строк — номера |
| `ru/terms.json`, `en/terms.json` | название, справка и подписи внутри схемы (`labels`) |
| `ru/whatif.json`, `en/whatif.json` | «что если»: системы с вопросами и носители |
| `ru/ui.json`, `en/ui.json` | кнопки, подписи, описание для поиска, список изменений |
| `ru/theories.json` | тезисы «теорий», сняты с публикации (`js/config.js`) |

Новое понятие: строка в `terms.json` и тексты в `ru/terms.json` и `en/terms.json`, затем `node mind/og.mjs <id>` и сборка.

## Сборка и проверка

- `node mind/build.mjs` — после любой правки в `mind/`: собирает 250 страниц из `page.html` и `/sitemap.xml`. Файлы `index.html` руками не правим.
- `node mind/og.mjs [id …]` — превью ссылок в `og/` (нужны playwright и Pillow). На картинке только схема.
- `node mind/check.mjs` — таблицы, страницы, разметка и работа обоих языков в браузере. Живой сайт: `BASE=https://create.kirmesch.ru node mind/check.mjs`.

## Важно

- `js/engines/` и `js/core/rng.js`, `js/core/draw.js` загружает кейс «Мысль» на kirmesch.ru (`js/fx/mindlive.js`): пути и `createVisual`, `drawVisual`, `hashStr` не менять.
- В готовом HTML уже есть текст, описание, превью, пара на другом языке и микроразметка (`DefinedTerm`, `DefinedTermSet`, путь). Скрипт только оживляет страницу.
