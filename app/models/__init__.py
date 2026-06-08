from datetime import date, datetime

from flask_login import UserMixin
from sqlalchemy import func
from werkzeug.security import check_password_hash, generate_password_hash

from app import db

TASK_STATUSES = ("todo", "in progress", "done")


class User(UserMixin, db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(80), unique=True, nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(20), nullable=False, default="user")

    projects = db.relationship(
        "Project", back_populates="owner", cascade="all, delete-orphan", lazy=True
    )

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)

    def check_password(self, password):
        return check_password_hash(self.password_hash, password)

    def to_dict(self):
        return {
            "id": self.id,
            "username": self.username,
            "role": self.role,
        }


class Project(db.Model):
    __tablename__ = "projects"

    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(150), nullable=False)
    description = db.Column(db.Text, default="")
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)

    owner = db.relationship("User", back_populates="projects")
    tasks = db.relationship(
        "Task",
        back_populates="project",
        cascade="all, delete-orphan",
        lazy=True,
        order_by="Task.id.desc()",
    )
    sprints = db.relationship(
        "Sprint",
        back_populates="project",
        cascade="all, delete-orphan",
        lazy=True,
        order_by="Sprint.start_date.desc()",
    )

    def task_counts(self):
        counts = {status: 0 for status in TASK_STATUSES}
        for task in self.tasks:
            if task.status in counts:
                counts[task.status] += 1
        counts["total"] = len(self.tasks)
        return counts

    def active_sprint(self):
        today = date.today()
        return next(
            (
                sprint
                for sprint in self.sprints
                if sprint.start_date <= today <= sprint.end_date
            ),
            None,
        )

    def sprint_stats(self):
        completed = 0
        pending = 0
        for sprint in self.sprints:
            for task in sprint.tasks:
                if task.status == "done":
                    completed += 1
                else:
                    pending += 1
        return {
            "total_sprints": len(self.sprints),
            "completed_tasks": completed,
            "incomplete_tasks": pending,
        }

    def to_dict(self, include_stats=False):
        payload = {
            "id": self.id,
            "title": self.title,
            "description": self.description,
            "user_id": self.user_id,
            "owner_username": self.owner.username if self.owner else None,
        }
        if include_stats:
            payload["task_counts"] = self.task_counts()
            payload["sprint_stats"] = self.sprint_stats()
            payload["active_sprint"] = (
                self.active_sprint().to_dict() if self.active_sprint() else None
            )
        return payload


class Sprint(db.Model):
    __tablename__ = "sprints"

    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(150), nullable=False)
    start_date = db.Column(db.Date, nullable=False)
    end_date = db.Column(db.Date, nullable=False)
    project_id = db.Column(db.Integer, db.ForeignKey("projects.id"), nullable=False)

    project = db.relationship("Project", back_populates="sprints")
    tasks = db.relationship("Task", back_populates="sprint", lazy=True)

    def progress(self):
        total = len(self.tasks)
        done = len([task for task in self.tasks if task.status == "done"])
        return {"total_tasks": total, "done_tasks": done, "open_tasks": total - done}

    def to_dict(self, include_stats=False):
        payload = {
            "id": self.id,
            "title": self.title,
            "start_date": self.start_date.isoformat(),
            "end_date": self.end_date.isoformat(),
            "project_id": self.project_id,
        }
        if include_stats:
            payload["stats"] = self.progress()
        return payload


class Task(db.Model):
    __tablename__ = "tasks"

    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(150), nullable=False)
    description = db.Column(db.Text, default="")
    status = db.Column(db.String(20), nullable=False, default="todo")
    project_id = db.Column(db.Integer, db.ForeignKey("projects.id"), nullable=False)
    sprint_id = db.Column(db.Integer, db.ForeignKey("sprints.id"), nullable=True)

    project = db.relationship("Project", back_populates="tasks")
    sprint = db.relationship("Sprint", back_populates="tasks")
    attachments = db.relationship(
        "TaskAttachment",
        back_populates="task",
        cascade="all, delete-orphan",
        lazy=True,
        order_by="TaskAttachment.uploaded_at.desc()",
    )

    def to_dict(self):
        return {
            "id": self.id,
            "title": self.title,
            "description": self.description,
            "status": self.status,
            "project_id": self.project_id,
            "sprint_id": self.sprint_id,
            "attachments": [attachment.to_dict() for attachment in self.attachments],
        }


class TaskAttachment(db.Model):
    __tablename__ = "task_attachments"

    id = db.Column(db.Integer, primary_key=True)
    original_filename = db.Column(db.String(255), nullable=False)
    stored_filename = db.Column(db.String(255), nullable=False, unique=True)
    content_type = db.Column(db.String(120), default="")
    file_size = db.Column(db.Integer, default=0)
    uploaded_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
    task_id = db.Column(db.Integer, db.ForeignKey("tasks.id"), nullable=False)
    uploader_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)

    task = db.relationship("Task", back_populates="attachments")
    uploader = db.relationship("User")

    def to_dict(self):
        return {
            "id": self.id,
            "filename": self.original_filename,
            "content_type": self.content_type,
            "file_size": self.file_size,
            "uploaded_at": self.uploaded_at.isoformat(),
            "uploader_username": self.uploader.username if self.uploader else None,
            "view_url": f"/api/task-attachments/{self.id}",
            "download_url": f"/api/task-attachments/{self.id}?download=1",
        }


def user_dashboard_stats(user):
    project_query = Project.query
    task_query = Task.query
    sprint_query = Sprint.query

    if user.role != "admin":
        project_query = project_query.filter_by(user_id=user.id)
        task_query = task_query.join(Project).filter(Project.user_id == user.id)
        sprint_query = sprint_query.join(Project).filter(Project.user_id == user.id)

    tasks = task_query.all()
    status_counts = {status: 0 for status in TASK_STATUSES}
    for task in tasks:
        if task.status in status_counts:
            status_counts[task.status] += 1

    completed_sprint_tasks = (
        db.session.query(func.count(Task.id))
        .join(Sprint, Sprint.id == Task.sprint_id)
        .join(Project, Project.id == Sprint.project_id)
        .filter(Task.status == "done")
    )
    pending_sprint_tasks = (
        db.session.query(func.count(Task.id))
        .join(Sprint, Sprint.id == Task.sprint_id)
        .join(Project, Project.id == Sprint.project_id)
        .filter(Task.status != "done")
    )

    if user.role != "admin":
        completed_sprint_tasks = completed_sprint_tasks.filter(Project.user_id == user.id)
        pending_sprint_tasks = pending_sprint_tasks.filter(Project.user_id == user.id)

    return {
        "projects_total": project_query.count(),
        "tasks_total": len(tasks),
        "tasks_by_status": status_counts,
        "sprints_total": sprint_query.count(),
        "sprint_task_stats": {
            "completed": completed_sprint_tasks.scalar() or 0,
            "incomplete": pending_sprint_tasks.scalar() or 0,
        },
    }
