#!/usr/bin/env node
/**
 * Точка входа для stdio-транспорта.
 *
 * Апстрим пишет диагностику через console.log (lib/logger.js на уровне info,
 * lib/oauth-helper.js, каждый tool). В stdio-режиме stdout принадлежит
 * JSON-RPC, и любая такая строка ломает протокол: клиент получает
 * невалидный кадр вместо ответа.
 *
 * Переопределяем console.log ДО загрузки mcpServer.js и его зависимостей —
 * модули apstream'а выполняют код на этапе импорта (например,
 * `new TokenManager()` на верхнем уровне oauth-helper.js уже печатает).
 * Динамический import гарантирует нужный порядок: статические импорты
 * ESM подняты выше любого кода в модуле.
 */
console.log = (...args) => console.error(...args);
console.info = (...args) => console.error(...args);
console.debug = (...args) => console.error(...args);

await import('./mcpServer.js');
