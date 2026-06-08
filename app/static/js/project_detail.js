const projectState = {
    project: null,
    tasks: [],
    sprints: [],
    activeSprint: null,
};

document.addEventListener("DOMContentLoaded", () => {
    document
        .getElementById("project-update-form")
        .addEventListener("submit", handleProjectUpdate);
    document.getElementById("task-form").addEventListener("submit", handleTaskCreate);
    document.getElementById("sprint-form").addEventListener("submit", handleSprintCreate);
    document
        .getElementById("delete-project-button")
        .addEventListener("click", handleProjectDelete);

    loadProject();
});

async function loadProject() {
    try {
        const data = await App.apiRequest(`/api/projects/${window.PROJECT_PAGE_CONFIG.projectId}`);
        projectState.project = data.project;
        projectState.tasks = data.tasks || [];
        projectState.sprints = data.sprints || [];
        projectState.activeSprint = data.active_sprint;

        renderProjectHeader();
        renderProjectForm();
        renderTaskList();
        renderSprintList();
    } catch (error) {
        App.showAlert(error.message, "error");
    }
}

function renderProjectHeader() {
    document.getElementById("project-title").textContent = projectState.project.title;
    document.getElementById("project-description").textContent =
        projectState.project.description || "Описание проекта не указано.";

    const activeSprintBanner = document.getElementById("active-sprint-banner");
    if (!projectState.activeSprint) {
        activeSprintBanner.innerHTML = "";
        return;
    }

    activeSprintBanner.innerHTML = `
        <article class="resource-card">
            <h3>Активный спринт: ${App.escapeHtml(projectState.activeSprint.title)}</h3>
            <p class="meta-text">${App.formatDate(projectState.activeSprint.start_date)} - ${App.formatDate(projectState.activeSprint.end_date)}</p>
            <a class="text-link" href="/projects/${projectState.project.id}/sprints/${projectState.activeSprint.id}">Открыть страницу спринта</a>
        </article>
    `;
}

function renderProjectForm() {
    const form = document.getElementById("project-update-form");
    form.elements.title.value = projectState.project.title;
    form.elements.description.value = projectState.project.description || "";
}

function renderTaskList() {
    const container = document.getElementById("task-list");
    if (!projectState.tasks.length) {
        container.innerHTML = App.renderEmptyState("Задач пока нет.");
        return;
    }

    const sprintOptions = projectState.sprints
        .map(
            (sprint) => `
                <option value="${sprint.id}">${App.escapeHtml(sprint.title)}</option>
            `
        )
        .join("");

    container.innerHTML = projectState.tasks
        .map(
            (task) => `
                <article class="task-card">
                    <div class="stack-form">
                        <label>
                            Название
                            <input type="text" data-task-title="${task.id}" value="${App.escapeHtml(task.title)}">
                        </label>
                        <label>
                            Описание
                            <textarea rows="3" data-task-description="${task.id}">${App.escapeHtml(task.description || "")}</textarea>
                        </label>
                        <div class="inline-grid">
                            <label>
                                Статус
                                <select data-task-status="${task.id}">
                                    <option value="todo" ${task.status === "todo" ? "selected" : ""}>К выполнению</option>
                                    <option value="in progress" ${task.status === "in progress" ? "selected" : ""}>В работе</option>
                                    <option value="done" ${task.status === "done" ? "selected" : ""}>Готово</option>
                                </select>
                            </label>
                            <label>
                                Спринт
                                <select data-task-sprint="${task.id}">
                                    <option value="">Только бэклог</option>
                                    ${sprintOptions}
                                </select>
                            </label>
                        </div>
                    </div>
                    ${App.renderTaskAttachments(task)}
                    <footer>
                        <span class="badge ${App.badgeClass(task.status)}">${App.escapeHtml(App.statusLabel(task.status))}</span>
                        <div class="button-row">
                            <button type="button" class="secondary-button" data-save-task="${task.id}">Сохранить задачу</button>
                            <button type="button" class="danger-button" data-delete-task="${task.id}">Удалить</button>
                        </div>
                    </footer>
                </article>
            `
        )
        .join("");

    projectState.tasks.forEach((task) => {
        const select = container.querySelector(`[data-task-sprint="${task.id}"]`);
        if (select) {
            select.value = task.sprint_id || "";
        }
    });

    container.querySelectorAll("[data-save-task]").forEach((button) => {
        button.addEventListener("click", () => handleTaskSave(Number(button.dataset.saveTask)));
    });

    container.querySelectorAll("[data-delete-task]").forEach((button) => {
        button.addEventListener("click", () => handleTaskDelete(Number(button.dataset.deleteTask)));
    });

    App.bindTaskAttachmentControls(container, loadProject);
}

function renderSprintList() {
    const container = document.getElementById("sprint-list");
    if (!projectState.sprints.length) {
        container.innerHTML = App.renderEmptyState("Спринтов пока нет.");
        return;
    }

    container.innerHTML = projectState.sprints
        .map(
            (sprint) => `
                <article class="resource-card">
                    <h3>${App.escapeHtml(sprint.title)}</h3>
                    <p class="meta-text">${App.formatDate(sprint.start_date)} - ${App.formatDate(sprint.end_date)}</p>
                    <div class="status-row">
                        <span class="badge">Задачи: ${sprint.stats.total_tasks}</span>
                        <span class="badge">Готово: ${sprint.stats.done_tasks}</span>
                    </div>
                    <footer>
                        <a class="text-link" href="/projects/${projectState.project.id}/sprints/${sprint.id}">Открыть спринт</a>
                        <button type="button" class="danger-button" data-delete-sprint="${sprint.id}">Удалить</button>
                    </footer>
                </article>
            `
        )
        .join("");

    container.querySelectorAll("[data-delete-sprint]").forEach((button) => {
        button.addEventListener("click", async () => {
            const confirmed = window.confirm("Удалить этот спринт? Задачи вернутся в бэклог.");
            if (!confirmed) {
                return;
            }

            try {
                await App.apiRequest(`/api/sprints/${button.dataset.deleteSprint}`, {
                    method: "DELETE",
                });
                App.showAlert("Спринт удален.");
                await loadProject();
            } catch (error) {
                App.showAlert(error.message, "error");
            }
        });
    });
}

async function handleProjectUpdate(event) {
    event.preventDefault();
    const form = event.currentTarget;

    try {
        await App.apiRequest(`/api/projects/${projectState.project.id}`, {
            method: "PUT",
            body: {
                title: form.elements.title.value,
                description: form.elements.description.value,
            },
        });
        App.showAlert("Проект обновлен.");
        await loadProject();
    } catch (error) {
        App.showAlert(error.message, "error");
    }
}

async function handleProjectDelete() {
    const confirmed = window.confirm("Удалить этот проект со всеми задачами и спринтами?");
    if (!confirmed) {
        return;
    }

    try {
        await App.apiRequest(`/api/projects/${projectState.project.id}`, { method: "DELETE" });
        window.location.href = "/projects";
    } catch (error) {
        App.showAlert(error.message, "error");
    }
}

async function handleTaskCreate(event) {
    event.preventDefault();
    const form = event.currentTarget;

    try {
        await App.apiRequest(`/api/projects/${projectState.project.id}/tasks`, {
            method: "POST",
            body: {
                title: form.elements.title.value,
                description: form.elements.description.value,
                status: form.elements.status.value,
            },
        });
        form.reset();
        form.elements.status.value = "todo";
        App.showAlert("Задача создана.");
        await loadProject();
    } catch (error) {
        App.showAlert(error.message, "error");
    }
}

async function handleTaskSave(taskId) {
    const task = projectState.tasks.find((item) => item.id === taskId);
    const title = document.querySelector(`[data-task-title="${taskId}"]`).value;
    const description = document.querySelector(`[data-task-description="${taskId}"]`).value;
    const status = document.querySelector(`[data-task-status="${taskId}"]`).value;
    const selectedSprintId = document.querySelector(`[data-task-sprint="${taskId}"]`).value;

    try {
        await App.apiRequest(`/api/tasks/${taskId}`, {
            method: "PUT",
            body: { title, description, status },
        });

        if (!selectedSprintId && task.sprint_id) {
            await App.apiRequest(`/api/sprints/${task.sprint_id}/tasks/${taskId}`, {
                method: "DELETE",
            });
        }

        if (selectedSprintId && Number(selectedSprintId) !== task.sprint_id) {
            if (task.sprint_id) {
                await App.apiRequest(`/api/sprints/${task.sprint_id}/tasks/${taskId}`, {
                    method: "DELETE",
                });
            }
            await App.apiRequest(`/api/sprints/${selectedSprintId}/tasks`, {
                method: "POST",
                body: { task_id: taskId },
            });
        }

        App.showAlert("Задача обновлена.");
        await loadProject();
    } catch (error) {
        App.showAlert(error.message, "error");
    }
}

async function handleTaskDelete(taskId) {
    const confirmed = window.confirm("Удалить эту задачу?");
    if (!confirmed) {
        return;
    }

    try {
        await App.apiRequest(`/api/tasks/${taskId}`, { method: "DELETE" });
        App.showAlert("Задача удалена.");
        await loadProject();
    } catch (error) {
        App.showAlert(error.message, "error");
    }
}

async function handleSprintCreate(event) {
    event.preventDefault();
    const form = event.currentTarget;

    try {
        await App.apiRequest(`/api/projects/${projectState.project.id}/sprints`, {
            method: "POST",
            body: {
                title: form.elements.title.value,
                start_date: form.elements.start_date.value,
                end_date: form.elements.end_date.value,
            },
        });
        form.reset();
        App.showAlert("Спринт создан.");
        await loadProject();
    } catch (error) {
        App.showAlert(error.message, "error");
    }
}
