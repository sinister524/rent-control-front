# Rent Control — Frontend (Vue 3 + TypeScript + Tailwind CSS)

Веб-интерфейс для локального приложения учета недвижимости, счетчиков, арендаторов и платежей.

## Команды
```bash
nvm use v22.22.1 && npm install
nvm use v22.22.1 && npm run dev      # режим разработки (http://localhost:5173, прокси /api -> localhost:8080)
nvm use v22.22.1 && npm run test     # unit-тесты (Vitest)
nvm use v22.22.1 && npm run build    # проверка типов vue-tsc и сборка production-бандла в dist/
```

Для упаковки фронтенда внутрь единого `rent-control.jar` запустите из бэкэнда:
```bash
../rent-control/scripts/build-single-jar.sh
```
