# Sprint Planner

Учебное веб-приложение на Flask для управления проектами, задачами и спринтами.

## Возможности

- регистрация, вход и выход пользователя
- роли `admin` и `user`
- создание, редактирование и удаление проектов
- создание, редактирование и удаление задач внутри проекта
- статусы задач: `todo`, `in progress`, `done`
- создание спринтов внутри проекта
- добавление задач в спринт и удаление из спринта
- просмотр активного спринта
- dashboard со статистикой по задачам и спринтам
- профиль пользователя

## Стек

- Python 3
- Flask
- Flask-Login
- Flask-Migrate
- Flask-SQLAlchemy
- SQLite по умолчанию
- PostgreSQL через переменную окружения `DATABASE_URL`
- HTML, CSS, Vanilla JavaScript

## Структура проекта

```text
app/
  models/
  routes/
  static/
    css/
    js/
  templates/
  __init__.py
  config.py
run.py
requirements.txt
README.md
```

## Быстрый запуск

1. Создайте и активируйте виртуальное окружение.

```powershell
python -m venv venv
venv\Scripts\activate
```

2. Установите зависимости.

```powershell
pip install -r requirements.txt
```

3. Запустите приложение.

```powershell
python run.py
```

4. Откройте в браузере:

```text
http://127.0.0.1:5000
```

## Работа с ролями

- первый зарегистрированный пользователь автоматически получает роль `admin`
- все следующие пользователи получают роль `user`

## Настройка PostgreSQL

Для перехода с SQLite на PostgreSQL задайте переменную окружения:

```powershell
$env:DATABASE_URL="postgresql://postgres:password@localhost:5432/sprint_planner"
```

После этого запустите приложение снова.

## Миграции

В проект уже подключен `Flask-Migrate`. При необходимости можно использовать миграции:

```powershell
$env:FLASK_APP="run.py"
flask db init
flask db migrate -m "Initial migration"
flask db upgrade
```

## Основные маршруты

### HTML страницы

- `/login`
- `/register`
- `/dashboard`
- `/projects`
- `/projects/<project_id>`
- `/projects/<project_id>/sprints/<sprint_id>`
- `/profile`

### API

- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`
- `GET /api/stats/dashboard`
- `GET /api/profile`
- `GET/POST /api/projects`
- `GET/PUT/DELETE /api/projects/<id>`
- `POST /api/projects/<id>/tasks`
- `PUT/DELETE /api/tasks/<id>`
- `GET/POST /api/projects/<id>/sprints`
- `GET /api/projects/<id>/sprints/active`
- `GET/PUT/DELETE /api/sprints/<id>`
- `POST /api/sprints/<id>/tasks`
- `DELETE /api/sprints/<id>/tasks/<task_id>`

## Примечания

- приложение использует JSON API и `fetch`
- для учебного проекта включено автоматическое создание таблиц при запуске
- интерфейс адаптивный и работает без frontend-фреймворков
