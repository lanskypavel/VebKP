from datetime import datetime
from pathlib import Path
from uuid import uuid4

from flask import Blueprint, current_app, jsonify, request, send_from_directory
from flask_login import current_user, login_required
from werkzeug.utils import secure_filename

from app import db
from app.models import (
    Project,
    Sprint,
    TASK_STATUSES,
    Task,
    TaskAttachment,
    user_dashboard_stats,
)

api_bp = Blueprint("api", __name__, url_prefix="/api")


def json_response(data=None, message="Готово", status_code=200):
    payload = {"success": True, "message": message}
    if data is not None:
        payload["data"] = data
    return jsonify(payload), status_code


def error_response(message, status_code=400):
    return jsonify({"success": False, "message": message}), status_code


def parse_date(value, field_name):
    try:
        return datetime.strptime(value, "%Y-%m-%d").date()
    except (TypeError, ValueError):
        raise ValueError(f"Поле {field_name} должно быть в формате YYYY-MM-DD.")


def has_project_access(project):
    return current_user.role == "admin" or project.user_id == current_user.id


def get_project_or_404(project_id):
    project = Project.query.get_or_404(project_id)
    if not has_project_access(project):
        return None
    return project


def get_task_or_404(task_id):
    task = Task.query.get_or_404(task_id)
    if not has_project_access(task.project):
        return None
    return task


def get_attachment_or_404(attachment_id):
    attachment = TaskAttachment.query.get_or_404(attachment_id)
    if not has_project_access(attachment.task.project):
        return None
    return attachment


def attachments_upload_dir():
    upload_dir = Path(current_app.config["UPLOAD_FOLDER"]) / "task_attachments"
    upload_dir.mkdir(parents=True, exist_ok=True)
    return upload_dir


def remove_attachment_file(attachment):
    target_path = attachments_upload_dir() / attachment.stored_filename
    if target_path.exists():
        target_path.unlink()


def get_sprint_or_404(sprint_id):
    sprint = Sprint.query.get_or_404(sprint_id)
    if not has_project_access(sprint.project):
        return None
    return sprint


def project_detail_payload(project):
    active_sprint = project.active_sprint()
    return {
        "project": project.to_dict(include_stats=True),
        "tasks": [task.to_dict() for task in project.tasks],
        "sprints": [sprint.to_dict(include_stats=True) for sprint in project.sprints],
        "active_sprint": active_sprint.to_dict(include_stats=True) if active_sprint else None,
    }


@api_bp.get("/stats/dashboard")
@login_required
def dashboard_stats():
    projects_query = Project.query
    recent_sprints_query = Sprint.query.join(Project)
    if current_user.role != "admin":
        projects_query = projects_query.filter_by(user_id=current_user.id)
        recent_sprints_query = recent_sprints_query.filter(Project.user_id == current_user.id)

    recent_projects = projects_query.order_by(Project.id.desc()).limit(5).all()
    recent_sprints = recent_sprints_query.order_by(Sprint.start_date.desc()).limit(5).all()

    return json_response(
        {
            "stats": user_dashboard_stats(current_user),
            "recent_projects": [
                project.to_dict(include_stats=True) for project in recent_projects
            ],
            "recent_sprints": [
                sprint.to_dict(include_stats=True) for sprint in recent_sprints
            ],
        }
    )


@api_bp.get("/profile")
@login_required
def profile():
    return json_response(
        {
            "user": current_user.to_dict(),
            "stats": user_dashboard_stats(current_user),
        }
    )


@api_bp.get("/projects")
@login_required
def list_projects():
    query = Project.query
    if current_user.role != "admin":
        query = query.filter_by(user_id=current_user.id)
    projects = query.order_by(Project.id.desc()).all()
    return json_response(
        {"projects": [project.to_dict(include_stats=True) for project in projects]}
    )


@api_bp.get("/tasks-sprints")
@login_required
def list_tasks_sprints():
    projects_query = Project.query
    tasks_query = Task.query.join(Project)
    sprints_query = Sprint.query.join(Project)

    if current_user.role != "admin":
        projects_query = projects_query.filter_by(user_id=current_user.id)
        tasks_query = tasks_query.filter(Project.user_id == current_user.id)
        sprints_query = sprints_query.filter(Project.user_id == current_user.id)

    projects = projects_query.order_by(Project.title.asc()).all()
    tasks = tasks_query.order_by(Task.id.desc()).all()
    sprints = sprints_query.order_by(Sprint.start_date.desc(), Sprint.id.desc()).all()

    return json_response(
        {
            "projects": [project.to_dict(include_stats=True) for project in projects],
            "tasks": [
                {
                    **task.to_dict(),
                    "project_title": task.project.title if task.project else None,
                    "sprint_title": task.sprint.title if task.sprint else None,
                }
                for task in tasks
            ],
            "sprints": [
                {
                    **sprint.to_dict(include_stats=True),
                    "project_title": sprint.project.title if sprint.project else None,
                }
                for sprint in sprints
            ],
        }
    )


@api_bp.post("/projects")
@login_required
def create_project():
    data = request.get_json(silent=True) or {}
    title = (data.get("title") or "").strip()
    description = (data.get("description") or "").strip()

    if not title:
        return error_response("Название проекта обязательно.")

    project = Project(title=title, description=description, user_id=current_user.id)
    db.session.add(project)
    db.session.commit()

    return json_response({"project": project.to_dict(include_stats=True)}, "Проект создан.", 201)


@api_bp.get("/projects/<int:project_id>")
@login_required
def get_project(project_id):
    project = get_project_or_404(project_id)
    if not project:
        return error_response("Проект не найден.", 403)
    return json_response(project_detail_payload(project))


@api_bp.put("/projects/<int:project_id>")
@login_required
def update_project(project_id):
    project = get_project_or_404(project_id)
    if not project:
        return error_response("Проект не найден.", 403)

    data = request.get_json(silent=True) or {}
    title = (data.get("title") or project.title).strip()
    description = (data.get("description") if "description" in data else project.description) or ""
    description = description.strip()

    if not title:
        return error_response("Название проекта обязательно.")

    project.title = title
    project.description = description
    db.session.commit()

    return json_response({"project": project.to_dict(include_stats=True)}, "Проект обновлен.")


@api_bp.delete("/projects/<int:project_id>")
@login_required
def delete_project(project_id):
    project = get_project_or_404(project_id)
    if not project:
        return error_response("Проект не найден.", 403)

    for task in project.tasks:
        for attachment in task.attachments:
            remove_attachment_file(attachment)

    db.session.delete(project)
    db.session.commit()
    return json_response(message="Проект удален.")


@api_bp.post("/projects/<int:project_id>/tasks")
@login_required
def create_task(project_id):
    project = get_project_or_404(project_id)
    if not project:
        return error_response("Проект не найден.", 403)

    data = request.get_json(silent=True) or {}
    title = (data.get("title") or "").strip()
    description = (data.get("description") or "").strip()
    status = (data.get("status") or "todo").strip().lower()

    if not title:
        return error_response("Название задачи обязательно.")
    if status not in TASK_STATUSES:
        return error_response("Недопустимый статус задачи.")

    task = Task(
        title=title,
        description=description,
        status=status,
        project_id=project.id,
    )
    db.session.add(task)
    db.session.commit()

    return json_response({"task": task.to_dict()}, "Задача создана.", 201)


@api_bp.put("/tasks/<int:task_id>")
@login_required
def update_task(task_id):
    task = get_task_or_404(task_id)
    if not task:
        return error_response("Задача не найдена.", 403)

    data = request.get_json(silent=True) or {}
    title = (data.get("title") or task.title).strip()
    description = (data.get("description") if "description" in data else task.description) or ""
    description = description.strip()
    status = (data.get("status") or task.status).strip().lower()

    if not title:
        return error_response("Название задачи обязательно.")
    if status not in TASK_STATUSES:
        return error_response("Недопустимый статус задачи.")

    task.title = title
    task.description = description
    task.status = status
    db.session.commit()

    return json_response({"task": task.to_dict()}, "Задача обновлена.")


@api_bp.delete("/tasks/<int:task_id>")
@login_required
def delete_task(task_id):
    task = get_task_or_404(task_id)
    if not task:
        return error_response("Задача не найдена.", 403)

    for attachment in task.attachments:
        remove_attachment_file(attachment)

    db.session.delete(task)
    db.session.commit()
    return json_response(message="Задача удалена.")


@api_bp.post("/tasks/<int:task_id>/attachments")
@login_required
def upload_task_attachment(task_id):
    task = get_task_or_404(task_id)
    if not task:
        return error_response("Задача не найдена.", 403)
    if task.status != "done":
        return error_response("Файлы можно прикреплять только к выполненной задаче.")

    uploaded_file = request.files.get("attachment")
    if not uploaded_file or not uploaded_file.filename:
        return error_response("Выберите файл для загрузки.")

    original_filename = uploaded_file.filename.strip()
    safe_filename = secure_filename(original_filename)
    if not original_filename:
        return error_response("Некорректное имя файла.")
    if not safe_filename:
        safe_filename = "attachment"

    stored_filename = f"{uuid4().hex}_{safe_filename}"
    target_path = attachments_upload_dir() / stored_filename
    uploaded_file.save(target_path)

    attachment = TaskAttachment(
        original_filename=original_filename,
        stored_filename=stored_filename,
        content_type=uploaded_file.content_type or "",
        file_size=target_path.stat().st_size,
        task_id=task.id,
        uploader_id=current_user.id,
    )
    db.session.add(attachment)
    db.session.commit()

    return json_response({"attachment": attachment.to_dict()}, "Файл прикреплен.", 201)


@api_bp.get("/task-attachments/<int:attachment_id>")
@login_required
def get_task_attachment(attachment_id):
    attachment = get_attachment_or_404(attachment_id)
    if not attachment:
        return error_response("Файл не найден.", 403)

    return send_from_directory(
        attachments_upload_dir(),
        attachment.stored_filename,
        as_attachment=request.args.get("download") == "1",
        download_name=attachment.original_filename,
        mimetype=attachment.content_type or None,
    )


@api_bp.delete("/task-attachments/<int:attachment_id>")
@login_required
def delete_task_attachment(attachment_id):
    attachment = get_attachment_or_404(attachment_id)
    if not attachment:
        return error_response("Файл не найден.", 403)

    remove_attachment_file(attachment)

    db.session.delete(attachment)
    db.session.commit()
    return json_response(message="Файл удален.")


@api_bp.get("/projects/<int:project_id>/sprints")
@login_required
def list_sprints(project_id):
    project = get_project_or_404(project_id)
    if not project:
        return error_response("Проект не найден.", 403)
    return json_response(
        {"sprints": [sprint.to_dict(include_stats=True) for sprint in project.sprints]}
    )


@api_bp.get("/projects/<int:project_id>/sprints/active")
@login_required
def active_sprint(project_id):
    project = get_project_or_404(project_id)
    if not project:
        return error_response("Проект не найден.", 403)

    sprint = project.active_sprint()
    return json_response({"sprint": sprint.to_dict(include_stats=True) if sprint else None})


@api_bp.post("/projects/<int:project_id>/sprints")
@login_required
def create_sprint(project_id):
    project = get_project_or_404(project_id)
    if not project:
        return error_response("Проект не найден.", 403)

    data = request.get_json(silent=True) or {}
    title = (data.get("title") or "").strip()

    if not title:
        return error_response("Название спринта обязательно.")

    try:
        start_date = parse_date(data.get("start_date"), "start_date")
        end_date = parse_date(data.get("end_date"), "end_date")
    except ValueError as exc:
        return error_response(str(exc))

    if end_date < start_date:
        return error_response("Дата окончания спринта должна быть не раньше даты начала.")

    sprint = Sprint(
        title=title,
        start_date=start_date,
        end_date=end_date,
        project_id=project.id,
    )
    db.session.add(sprint)
    db.session.commit()

    return json_response({"sprint": sprint.to_dict(include_stats=True)}, "Спринт создан.", 201)


@api_bp.get("/sprints/<int:sprint_id>")
@login_required
def get_sprint(sprint_id):
    sprint = get_sprint_or_404(sprint_id)
    if not sprint:
        return error_response("Спринт не найден.", 403)

    return json_response(
        {
            "sprint": sprint.to_dict(include_stats=True),
            "project": sprint.project.to_dict(include_stats=True),
            "tasks": [task.to_dict() for task in sprint.tasks],
            "backlog_tasks": [
                task.to_dict()
                for task in sprint.project.tasks
                if task.sprint_id is None or task.sprint_id == sprint.id
            ],
        }
    )


@api_bp.put("/sprints/<int:sprint_id>")
@login_required
def update_sprint(sprint_id):
    sprint = get_sprint_or_404(sprint_id)
    if not sprint:
        return error_response("Спринт не найден.", 403)

    data = request.get_json(silent=True) or {}
    title = (data.get("title") or sprint.title).strip()
    if not title:
        return error_response("Название спринта обязательно.")

    try:
        start_date = parse_date(data.get("start_date") or sprint.start_date.isoformat(), "start_date")
        end_date = parse_date(data.get("end_date") or sprint.end_date.isoformat(), "end_date")
    except ValueError as exc:
        return error_response(str(exc))

    if end_date < start_date:
        return error_response("Дата окончания спринта должна быть не раньше даты начала.")

    sprint.title = title
    sprint.start_date = start_date
    sprint.end_date = end_date
    db.session.commit()
    return json_response({"sprint": sprint.to_dict(include_stats=True)}, "Спринт обновлен.")


@api_bp.delete("/sprints/<int:sprint_id>")
@login_required
def delete_sprint(sprint_id):
    sprint = get_sprint_or_404(sprint_id)
    if not sprint:
        return error_response("Спринт не найден.", 403)

    for task in sprint.tasks:
        task.sprint_id = None

    db.session.delete(sprint)
    db.session.commit()
    return json_response(message="Спринт удален.")


@api_bp.post("/sprints/<int:sprint_id>/tasks")
@login_required
def add_task_to_sprint(sprint_id):
    sprint = get_sprint_or_404(sprint_id)
    if not sprint:
        return error_response("Спринт не найден.", 403)

    data = request.get_json(silent=True) or {}
    task_id = data.get("task_id")
    if not task_id:
        return error_response("task_id обязателен.")

    task = Task.query.get(task_id)
    if not task or task.project_id != sprint.project_id:
        return error_response("Задача не относится к проекту этого спринта.", 404)
    if task.sprint_id and task.sprint_id != sprint.id:
        return error_response("Задача уже назначена в другой спринт.")

    task.sprint_id = sprint.id
    db.session.commit()
    return json_response({"task": task.to_dict()}, "Задача добавлена в спринт.")


@api_bp.delete("/sprints/<int:sprint_id>/tasks/<int:task_id>")
@login_required
def remove_task_from_sprint(sprint_id, task_id):
    sprint = get_sprint_or_404(sprint_id)
    if not sprint:
        return error_response("Спринт не найден.", 403)

    task = Task.query.get_or_404(task_id)
    if task.project_id != sprint.project_id or task.sprint_id != sprint.id:
        return error_response("Задача не назначена в этот спринт.", 400)

    task.sprint_id = None
    db.session.commit()
    return json_response({"task": task.to_dict()}, "Задача убрана из спринта.")
