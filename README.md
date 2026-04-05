# Google Docs MCP Server

MCP-сервер для интеграции Claude Code с Google Docs. Позволяет читать, создавать, редактировать и искать документы в Google Docs.

## Возможности (Tools)

| Tool | Описание |
|------|----------|
| `list_documents` | Список последних документов |
| `read_document` | Чтение содержимого документа |
| `create_document` | Создание нового документа |
| `append_text` | Добавление текста в конец документа |
| `replace_text` | Поиск и замена текста в документе |
| `search_documents` | Поиск документов по содержимому |

## Установка

### 1. Создайте OAuth2 credentials

1. Откройте [Google Cloud Console](https://console.cloud.google.com/apis/credentials)
2. Создайте проект (или выберите существующий)
3. Включите **Google Docs API** и **Google Drive API**
4. Создайте OAuth 2.0 Client ID (тип: Desktop app)
5. Сохраните `Client ID` и `Client Secret`

### 2. Установите зависимости

```bash
npm install
npm run build
```

### 3. Получите refresh token

```bash
GOOGLE_CLIENT_ID=your_client_id \
GOOGLE_CLIENT_SECRET=your_client_secret \
npm run auth
```

Откроется браузер для авторизации. После успешной авторизации вы получите `GOOGLE_REFRESH_TOKEN`.

### 4. Настройте Claude Code

Добавьте в `.claude/settings.json` (или в настройках проекта):

```json
{
  "mcpServers": {
    "google-docs": {
      "command": "node",
      "args": ["/path/to/google-docs-mcp-server/dist/index.js"],
      "env": {
        "GOOGLE_CLIENT_ID": "your_client_id",
        "GOOGLE_CLIENT_SECRET": "your_client_secret",
        "GOOGLE_REFRESH_TOKEN": "your_refresh_token"
      }
    }
  }
}
```

Или используйте `npx`:

```json
{
  "mcpServers": {
    "google-docs": {
      "command": "npx",
      "args": ["-y", "/path/to/google-docs-mcp-server"],
      "env": {
        "GOOGLE_CLIENT_ID": "your_client_id",
        "GOOGLE_CLIENT_SECRET": "your_client_secret",
        "GOOGLE_REFRESH_TOKEN": "your_refresh_token"
      }
    }
  }
}
```

## Использование

После настройки Claude Code автоматически получит доступ к инструментам Google Docs:

```
> Покажи мои последние документы
> Прочитай документ с ID abc123
> Создай новый документ "Заметки к встрече" с текстом "..."
> Найди документы про "quarterly report"
> Замени "старый текст" на "новый текст" в документе xyz789
```

## Разработка

```bash
npm run dev    # Запуск в режиме разработки
npm run build  # Сборка
npm start      # Запуск собранной версии
```
