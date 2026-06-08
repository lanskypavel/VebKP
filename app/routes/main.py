from flask import Blueprint, redirect, render_template, url_for
from flask_login import current_user, login_required

main_bp = Blueprint("main", __name__)


@main_bp.get("/")
def index():
    if current_user.is_authenticated:
        return redirect(url_for("main.dashboard_page"))
    return redirect(url_for("main.login_page"))


@main_bp.get("/login")
def login_page():
    if current_user.is_authenticated:
        return redirect(url_for("main.dashboard_page"))
    return render_template("login.html", page_title="Вход")


@main_bp.get("/register")
def register_page():
    if current_user.is_authenticated:
        return redirect(url_for("main.dashboard_page"))
    return render_template("register.html", page_title="Регистрация")


@main_bp.get("/dashboard")
@login_required
def dashboard_page():
    return render_template("dashboard.html", page_title="Панель")


@main_bp.get("/projects")
@login_required
def projects_page():
    return render_template("projects.html", page_title="Проекты")


@main_bp.get("/tasks-sprints")
@login_required
def tasks_sprints_page():
    return render_template("tasks_sprints.html", page_title="Задачи и спринты")


@main_bp.get("/projects/<int:project_id>")
@login_required
def project_detail_page(project_id):
    return render_template(
        "project_detail.html",
        page_title="Детали проекта",
        project_id=project_id,
    )


@main_bp.get("/projects/<int:project_id>/sprints/<int:sprint_id>")
@login_required
def sprint_page(project_id, sprint_id):
    return render_template(
        "sprint.html",
        page_title="Спринт",
        project_id=project_id,
        sprint_id=sprint_id,
    )


@main_bp.get("/profile")
@login_required
def profile_page():
    return render_template("profile.html", page_title="Профиль")
