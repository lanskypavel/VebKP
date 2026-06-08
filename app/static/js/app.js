const App = {
    async apiRequest(url, options = {}) {
        const config = { ...options };
        config.headers = {
            "Content-Type": "application/json",
            ...(options.headers || {}),
        };

        if (config.body && typeof config.body !== "string") {
            config.body = JSON.stringify(config.body);
        }

        const response = await fetch(url, config);
        let payload = {};

        try {
            payload = await response.json();
        } catch (error) {
            payload = {};
        }

        if (!response.ok || payload.success === false) {
            const message = payload.message || "Запрос не выполнен.";
            throw new Error(message);
        }

        return payload.data || {};
    },

    async apiUpload(url, formData, options = {}) {
        const response = await fetch(url, {
            ...options,
            body: formData,
        });
        let payload = {};

        try {
            payload = await response.json();
        } catch (error) {
            payload = {};
        }

        if (!response.ok || payload.success === false) {
            const message = payload.message || "Запрос не выполнен.";
            throw new Error(message);
        }

        return payload.data || {};
    },

    showAlert(message, type = "success") {
        const alertBox = document.getElementById("page-alert");
        if (!alertBox) {
            return;
        }
        alertBox.textContent = message;
        alertBox.className = `alert ${type}`;
        alertBox.classList.remove("hidden");
    },

    clearAlert() {
        const alertBox = document.getElementById("page-alert");
        if (!alertBox) {
            return;
        }
        alertBox.textContent = "";
        alertBox.className = "alert hidden";
    },

    escapeHtml(value = "") {
        return value
            .replaceAll("&", "&amp;")
            .replaceAll("<", "&lt;")
            .replaceAll(">", "&gt;")
            .replaceAll('"', "&quot;")
            .replaceAll("'", "&#39;");
    },

    formatDate(value) {
        if (!value) {
            return "Не указано";
        }
        return new Date(value).toLocaleDateString();
    },

    badgeClass(status) {
        return String(status).replace(" ", "-");
    },

    statusLabel(status) {
        const labels = {
            todo: "К выполнению",
            "in progress": "В работе",
            done: "Готово",
        };
        return labels[status] || status;
    },

    roleLabel(role) {
        const labels = {
            admin: "Администратор",
            user: "Пользователь",
        };
        return labels[role] || role;
    },

    renderEmptyState(message) {
        return `<div class="empty-state">${this.escapeHtml(message)}</div>`;
    },

    formatFileSize(bytes = 0) {
        if (!bytes) {
            return "0 KB";
        }
        const units = ["B", "KB", "MB", "GB"];
        let size = bytes;
        let unitIndex = 0;
        while (size >= 1024 && unitIndex < units.length - 1) {
            size /= 1024;
            unitIndex += 1;
        }
        return `${size.toFixed(unitIndex ? 1 : 0)} ${units[unitIndex]}`;
    },

    renderTaskAttachments(task, options = {}) {
        const attachments = task.attachments || [];
        const showUpload = options.showUpload !== false;
        const showDelete = options.showDelete !== false;
        const canUpload = task.status === "done" && showUpload;
        const uploadForm = canUpload
            ? `
                <form class="attachment-upload-form" data-attachment-form="${task.id}">
                    <input type="file" name="attachment" required>
                    <button type="submit" class="secondary-button">Прикрепить</button>
                </form>
            `
            : showUpload
              ? `<p class="meta-text">Прикрепить файлы можно после выполнения задачи.</p>`
              : "";
        const files = attachments.length
            ? attachments
                  .map(
                      (attachment) => `
                        <li>
                            <span>
                                ${this.escapeHtml(attachment.filename)}
                                <small>${this.formatFileSize(attachment.file_size)}</small>
                            </span>
                            <span class="attachment-actions">
                                <a class="text-link" href="${attachment.view_url}" target="_blank" rel="noopener">Просмотр</a>
                                <a class="text-link" href="${attachment.download_url}">Скачать</a>
                                ${
                                    showDelete
                                        ? `<button type="button" class="danger-button compact-button" data-delete-attachment="${attachment.id}">Удалить</button>`
                                        : ""
                                }
                            </span>
                        </li>
                    `
                  )
                  .join("")
            : `<li class="muted-text">Файлы пока не прикреплены.</li>`;

        return `
            <div class="attachment-panel">
                <div class="attachment-heading">Материалы по задаче</div>
                <ul class="attachment-list">${files}</ul>
                ${uploadForm}
            </div>
        `;
    },

    bindTaskAttachmentControls(container, onChanged) {
        container.querySelectorAll("[data-attachment-form]").forEach((form) => {
            form.addEventListener("submit", async (event) => {
                event.preventDefault();
                const taskId = form.dataset.attachmentForm;
                const formData = new FormData(form);

                try {
                    await App.apiUpload(`/api/tasks/${taskId}/attachments`, formData, { method: "POST" });
                    form.reset();
                    App.showAlert("Файл прикреплен.");
                    await onChanged();
                } catch (error) {
                    App.showAlert(error.message, "error");
                }
            });
        });

        container.querySelectorAll("[data-delete-attachment]").forEach((button) => {
            button.addEventListener("click", async () => {
                const confirmed = window.confirm("Удалить этот файл?");
                if (!confirmed) {
                    return;
                }

                try {
                    await App.apiRequest(`/api/task-attachments/${button.dataset.deleteAttachment}`, {
                        method: "DELETE",
                    });
                    App.showAlert("Файл удален.");
                    await onChanged();
                } catch (error) {
                    App.showAlert(error.message, "error");
                }
            });
        });
    },

    async logout() {
        await this.apiRequest("/api/auth/logout", { method: "POST" });
        window.location.href = "/login";
    },
};

window.App = App;

document.addEventListener("DOMContentLoaded", () => {
    const logoutButton = document.getElementById("logout-button");
    if (logoutButton) {
        logoutButton.addEventListener("click", async () => {
            try {
                await App.logout();
            } catch (error) {
                App.showAlert(error.message, "error");
            }
        });
    }
});
