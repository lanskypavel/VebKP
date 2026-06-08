from flask import Blueprint, jsonify, request
from flask_login import current_user, login_required, login_user, logout_user

from app import db
from app.models import User, user_dashboard_stats

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


def error_response(message, status_code=400):
    return jsonify({"success": False, "message": message}), status_code


@auth_bp.post("/register")
def register():
    data = request.get_json(silent=True) or {}
    username = (data.get("username") or "").strip()
    password = data.get("password") or ""

    if len(username) < 3:
        return error_response("Имя пользователя должно быть не короче 3 символов.")
    if len(password) < 6:
        return error_response("Пароль должен быть не короче 6 символов.")
    if User.query.filter_by(username=username).first():
        return error_response("Это имя пользователя уже занято.")

    role = "admin" if User.query.count() == 0 else "user"
    user = User(username=username, role=role)
    user.set_password(password)

    db.session.add(user)
    db.session.commit()
    login_user(user)

    return (
        jsonify(
            {
                "success": True,
                "message": "Регистрация выполнена.",
                "data": {
                    "user": user.to_dict(),
                    "stats": user_dashboard_stats(user),
                },
            }
        ),
        201,
    )


@auth_bp.post("/login")
def login():
    if current_user.is_authenticated:
        return jsonify(
            {
                "success": True,
                "message": "Вы уже вошли в систему.",
                "data": {"user": current_user.to_dict()},
            }
        )

    data = request.get_json(silent=True) or {}
    username = (data.get("username") or "").strip()
    password = data.get("password") or ""

    user = User.query.filter_by(username=username).first()
    if not user or not user.check_password(password):
        return error_response("Неверное имя пользователя или пароль.", 401)

    login_user(user)
    return jsonify(
        {
            "success": True,
            "message": "Вход выполнен.",
            "data": {"user": user.to_dict(), "stats": user_dashboard_stats(user)},
        }
    )


@auth_bp.post("/logout")
@login_required
def logout():
    logout_user()
    return jsonify({"success": True, "message": "Вы вышли из системы."})


@auth_bp.get("/me")
@login_required
def get_me():
    return jsonify(
        {
            "success": True,
            "data": {
                "user": current_user.to_dict(),
                "stats": user_dashboard_stats(current_user),
            },
        }
    )
