# Rent Control — Frontend (Vue 3 + TypeScript + Tailwind CSS)

Веб-интерфейс для локального приложения учета недвижимости, счетчиков, арендаторов и платежей.

## Команды
```bash
npm install
npm run dev      # режим разработки (http://localhost:5173, прокси /api -> localhost:8080)
npm run test     # unit-тесты (Vitest)
npm run build    # проверка типов vue-tsc и сборка production-бандла в dist/
```

Для упаковки фронтенда внутрь единого `rent-control.jar` запустите из бэкэнда:
```bash
../rent-control/scripts/build-single-jar.sh
```
